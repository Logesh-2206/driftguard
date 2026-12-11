import { EnvConfig } from '../models/EnvConfig.js';
import { ConfigRevision } from '../models/ConfigRevision.js';
import { AppError } from '../utils/AppError.js';
import { getProjectOrThrow } from './projectService.js';
import {
  analyzeProjectDrift,
  computeRevisionChanges,
  entriesToMap,
  maskSecretValue,
  normalizeEntries,
  redactChanges,
} from './driftEngine.js';
import { parseEnvText, serializeEnvEntries } from './envParser.js';

function getSecretKeySet(project) {
  return new Set(project.schemaKeys.filter((k) => k.isSecret).map((k) => k.key));
}

function assertValidEnvironment(project, environment) {
  if (!project.environments.includes(environment)) {
    throw new AppError(
      `Environment "${environment}" does not exist in project "${project.name}"`,
      400,
      'INVALID_ENVIRONMENT'
    );
  }
}

async function getOrCreateEnvConfig(projectId, environment, userId) {
  let config = await EnvConfig.findOne({ projectId, environment });
  if (!config) {
    config = await EnvConfig.create({
      projectId,
      environment,
      entries: [],
      currentVersion: 1,
      updatedBy: userId,
    });
  }
  return config;
}

export async function getProjectMatrix(ownerId, projectId, { revealSecrets = false } = {}) {
  const project = await getProjectOrThrow(ownerId, projectId);
  const envConfigs = await EnvConfig.find({ projectId: project._id }).lean();

  const analysis = analyzeProjectDrift({
    environments: project.environments,
    schemaKeys: project.schemaKeys,
    envConfigs,
    revealSecrets,
  });

  return {
    project: {
      id: project._id.toString(),
      name: project.name,
      slug: project.slug,
      description: project.description,
      environments: project.environments,
      schemaKeys: project.schemaKeys,
      updatedAt: project.updatedAt,
    },
    ...analysis,
  };
}

export async function updateEnvironmentConfig(
  ownerId,
  projectId,
  environment,
  { entries, note = 'Manual update', expectedVersion }
) {
  const project = await getProjectOrThrow(ownerId, projectId);
  assertValidEnvironment(project, environment);

  const envConfig = await getOrCreateEnvConfig(project._id, environment, ownerId);

  if (expectedVersion !== undefined && envConfig.currentVersion !== expectedVersion) {
    throw new AppError(
      `Version conflict on "${environment}": expected v${expectedVersion}, but latest is v${envConfig.currentVersion}. Refresh and try again.`,
      409,
      'VERSION_CONFLICT'
    );
  }

  const normalizedNext = normalizeEntries(entries);
  const changes = computeRevisionChanges(envConfig.entries, normalizedNext);

  if (changes.length === 0) {
    return {
      environment,
      version: envConfig.currentVersion,
      changesCount: 0,
      unchanged: true,
    };
  }

  const nextVersion = envConfig.currentVersion + 1;
  envConfig.entries = normalizedNext;
  envConfig.currentVersion = nextVersion;
  envConfig.updatedBy = ownerId;
  await envConfig.save();

  await ConfigRevision.create({
    projectId: project._id,
    environment,
    version: nextVersion,
    entries: normalizedNext,
    changes,
    note,
    createdBy: ownerId,
  });

  project.updatedAt = new Date();
  await project.save();

  return {
    environment,
    version: nextVersion,
    changesCount: changes.length,
    unchanged: false,
  };
}

export async function importEnvConfig(
  ownerId,
  projectId,
  environment,
  { rawText, mode = 'merge', note = 'Imported from .env' }
) {
  const project = await getProjectOrThrow(ownerId, projectId);
  assertValidEnvironment(project, environment);

  const { entries: parsedEntries, warnings } = parseEnvText(rawText);
  if (parsedEntries.length === 0) {
    throw new AppError(
      'No valid KEY=VALUE pairs were found in the submitted text',
      400,
      'EMPTY_ENV_IMPORT',
      warnings
    );
  }

  const envConfig = await getOrCreateEnvConfig(project._id, environment, ownerId);
  let nextEntries = parsedEntries;

  if (mode === 'merge') {
    const mergedMap = entriesToMap(envConfig.entries);
    for (const item of parsedEntries) {
      mergedMap.set(item.key, item.value);
    }
    nextEntries = Array.from(mergedMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => ({ key, value }));
  }

  const result = await updateEnvironmentConfig(ownerId, projectId, environment, {
    entries: nextEntries,
    note: note || `Imported (${mode})`,
  });

  return {
    ...result,
    importedCount: parsedEntries.length,
    warnings,
  };
}

export async function exportEnvConfig(
  ownerId,
  projectId,
  environment,
  { redactSecrets = true } = {}
) {
  const project = await getProjectOrThrow(ownerId, projectId);
  assertValidEnvironment(project, environment);

  const envConfig = await EnvConfig.findOne({ projectId: project._id, environment }).lean();
  const secretKeys = getSecretKeySet(project);
  const content = serializeEnvEntries(envConfig?.entries ?? [], {
    secretKeys,
    redactSecrets,
    headerComment: `${project.name} (${environment}) v${envConfig?.currentVersion ?? 1} - exported by DriftGuard`,
  });

  return {
    filename: `${project.slug}.${environment}.env`,
    environment,
    version: envConfig?.currentVersion ?? 1,
    redacted: redactSecrets,
    content,
  };
}

export async function listRevisions(
  ownerId,
  projectId,
  environment,
  { revealSecrets = false } = {}
) {
  const project = await getProjectOrThrow(ownerId, projectId);
  assertValidEnvironment(project, environment);

  const secretKeys = getSecretKeySet(project);
  const revisions = await ConfigRevision.find({ projectId: project._id, environment })
    .sort({ version: -1 })
    .limit(50)
    .lean();

  return revisions.map((rev) => ({
    id: rev._id.toString(),
    environment: rev.environment,
    version: rev.version,
    note: rev.note,
    entryCount: rev.entries.length,
    changes: redactChanges(rev.changes, secretKeys, revealSecrets),
    entries: rev.entries.map((entry) => ({
      key: entry.key,
      value:
        !revealSecrets && secretKeys.has(entry.key) && entry.value
          ? maskSecretValue(entry.value)
          : entry.value,
    })),
    createdAt: rev.createdAt,
  }));
}

export async function rollbackEnvironment(ownerId, projectId, environment, targetVersion) {
  const project = await getProjectOrThrow(ownerId, projectId);
  assertValidEnvironment(project, environment);

  const targetRevision = await ConfigRevision.findOne({
    projectId: project._id,
    environment,
    version: targetVersion,
  }).lean();

  if (!targetRevision) {
    throw new AppError(
      `Revision v${targetVersion} not found for environment "${environment}"`,
      404,
      'REVISION_NOT_FOUND'
    );
  }

  return updateEnvironmentConfig(ownerId, projectId, environment, {
    entries: targetRevision.entries,
    note: `Rollback to v${targetVersion}`,
  });
}
