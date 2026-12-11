import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import * as configService from '../services/configService.js';

export const getMatrix = asyncHandler(async (req, res) => {
  const revealSecrets = req.query.revealSecrets === 'true';
  const payload = await configService.getProjectMatrix(req.user.id, req.params.projectId, {
    revealSecrets,
  });
  res.status(200).json(payload);
});

export const updateEnvironment = asyncHandler(async (req, res) => {
  const result = await configService.updateEnvironmentConfig(
    req.user.id,
    req.params.projectId,
    req.params.env.toLowerCase(),
    req.body
  );
  res.status(200).json(result);
});

export const importEnvironment = asyncHandler(async (req, res) => {
  const result = await configService.importEnvConfig(
    req.user.id,
    req.params.projectId,
    req.params.env.toLowerCase(),
    req.body
  );
  res.status(200).json(result);
});

export const exportEnvironment = asyncHandler(async (req, res) => {
  const redactSecrets = req.query.redactSecrets !== 'false';
  const result = await configService.exportEnvConfig(
    req.user.id,
    req.params.projectId,
    req.params.env.toLowerCase(),
    { redactSecrets }
  );
  res.status(200).json(result);
});

export const listRevisions = asyncHandler(async (req, res) => {
  const revealSecrets = req.query.revealSecrets === 'true';
  const revisions = await configService.listRevisions(
    req.user.id,
    req.params.projectId,
    req.params.env.toLowerCase(),
    { revealSecrets }
  );
  res.status(200).json({ revisions });
});

export const rollback = asyncHandler(async (req, res) => {
  const targetVersion = Number(req.params.version);
  if (!Number.isInteger(targetVersion) || targetVersion < 1) {
    throw new AppError('Version must be a positive integer', 400, 'INVALID_VERSION');
  }

  const result = await configService.rollbackEnvironment(
    req.user.id,
    req.params.projectId,
    req.params.env.toLowerCase(),
    targetVersion
  );
  res.status(200).json(result);
});
