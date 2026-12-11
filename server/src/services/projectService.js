import { Project } from '../models/Project.js';
import { EnvConfig } from '../models/EnvConfig.js';
import { ConfigRevision } from '../models/ConfigRevision.js';
import { AppError } from '../utils/AppError.js';
import { analyzeProjectDrift } from './driftEngine.js';

function toSlug(name) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'project'
  );
}

async function generateUniqueSlug(ownerId, baseName) {
  const base = toSlug(baseName);
  let candidate = base;
  let counter = 2;

  while (await Project.exists({ ownerId, slug: candidate })) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

export async function getProjectOrThrow(ownerId, projectId) {
  const project = await Project.findOne({ _id: projectId, ownerId });
  if (!project) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }
  return project;
}

export async function listProjects(ownerId) {
  const projects = await Project.find({ ownerId }).sort({ updatedAt: -1 }).lean();
  if (projects.length === 0) return [];

  const projectIds = projects.map((p) => p._id);
  const allConfigs = await EnvConfig.find({ projectId: { $in: projectIds } }).lean();

  const configsByProject = new Map();
  for (const cfg of allConfigs) {
    const id = cfg.projectId.toString();
    const list = configsByProject.get(id) ?? [];
    list.push(cfg);
    configsByProject.set(id, list);
  }

  return projects.map((project) => {
    const envConfigs = configsByProject.get(project._id.toString()) ?? [];
    const analysis = analyzeProjectDrift({
      environments: project.environments,
      schemaKeys: project.schemaKeys,
      envConfigs,
      revealSecrets: false,
    });

    const environmentScores = project.environments.map((envName) => ({
      environment: envName,
      readinessScore: analysis.environments[envName]?.readinessScore ?? 100,
      status: analysis.environments[envName]?.status ?? 'healthy',
      keyCount: analysis.environments[envName]?.keyCount ?? 0,
    }));

    return {
      id: project._id.toString(),
      name: project.name,
      slug: project.slug,
      description: project.description,
      environments: project.environments,
      schemaKeyCount: project.schemaKeys.length,
      summary: analysis.summary,
      environmentScores,
      updatedAt: project.updatedAt,
      createdAt: project.createdAt,
    };
  });
}

export async function createProject(ownerId, { name, description, environments, schemaKeys }) {
  const uniqueEnvs = Array.from(new Set(environments));
  const slug = await generateUniqueSlug(ownerId, name);

  const project = await Project.create({
    ownerId,
    name,
    slug,
    description,
    environments: uniqueEnvs,
    schemaKeys,
  });

  const envDocs = uniqueEnvs.map((environment) => ({
    projectId: project._id,
    environment,
    entries: [],
    currentVersion: 1,
    updatedBy: ownerId,
  }));

  await EnvConfig.insertMany(envDocs);

  const revisionDocs = uniqueEnvs.map((environment) => ({
    projectId: project._id,
    environment,
    version: 1,
    entries: [],
    changes: [],
    note: 'Initial environment setup',
    createdBy: ownerId,
  }));

  await ConfigRevision.insertMany(revisionDocs);

  return project;
}

export async function updateProject(ownerId, projectId, { name, description, environments }) {
  const project = await getProjectOrThrow(ownerId, projectId);

  if (name !== undefined) project.name = name;
  if (description !== undefined) project.description = description;

  if (environments !== undefined) {
    const uniqueEnvs = Array.from(new Set(environments));
    const newlyAdded = uniqueEnvs.filter((e) => !project.environments.includes(e));
    project.environments = uniqueEnvs;

    for (const envName of newlyAdded) {
      const exists = await EnvConfig.exists({ projectId: project._id, environment: envName });
      if (!exists) {
        await EnvConfig.create({
          projectId: project._id,
          environment: envName,
          entries: [],
          currentVersion: 1,
          updatedBy: ownerId,
        });
        await ConfigRevision.create({
          projectId: project._id,
          environment: envName,
          version: 1,
          entries: [],
          changes: [],
          note: 'Environment initialized',
          createdBy: ownerId,
        });
      }
    }
  }

  await project.save();
  return project;
}

export async function updateSchemaKeys(ownerId, projectId, schemaKeys) {
  const project = await getProjectOrThrow(ownerId, projectId);
  project.schemaKeys = schemaKeys;
  await project.save();
  return project;
}

export async function deleteProject(ownerId, projectId) {
  const project = await getProjectOrThrow(ownerId, projectId);
  await Promise.all([
    EnvConfig.deleteMany({ projectId: project._id }),
    ConfigRevision.deleteMany({ projectId: project._id }),
    Project.deleteOne({ _id: project._id }),
  ]);
}
