import { asyncHandler } from '../utils/asyncHandler.js';
import * as projectService from '../services/projectService.js';

export const list = asyncHandler(async (req, res) => {
  const projects = await projectService.listProjects(req.user.id);
  res.status(200).json({ projects });
});

export const create = asyncHandler(async (req, res) => {
  const project = await projectService.createProject(req.user.id, req.body);
  res.status(201).json({
    project: {
      id: project._id.toString(),
      name: project.name,
      slug: project.slug,
      description: project.description,
      environments: project.environments,
      schemaKeys: project.schemaKeys,
      createdAt: project.createdAt,
    },
  });
});

export const getOne = asyncHandler(async (req, res) => {
  const project = await projectService.getProjectOrThrow(req.user.id, req.params.projectId);
  res.status(200).json({
    project: {
      id: project._id.toString(),
      name: project.name,
      slug: project.slug,
      description: project.description,
      environments: project.environments,
      schemaKeys: project.schemaKeys,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    },
  });
});

export const update = asyncHandler(async (req, res) => {
  const project = await projectService.updateProject(req.user.id, req.params.projectId, req.body);
  res.status(200).json({
    project: {
      id: project._id.toString(),
      name: project.name,
      slug: project.slug,
      description: project.description,
      environments: project.environments,
      schemaKeys: project.schemaKeys,
      updatedAt: project.updatedAt,
    },
  });
});

export const updateSchema = asyncHandler(async (req, res) => {
  const project = await projectService.updateSchemaKeys(
    req.user.id,
    req.params.projectId,
    req.body.schemaKeys
  );
  res.status(200).json({
    schemaKeys: project.schemaKeys,
    updatedAt: project.updatedAt,
  });
});

export const remove = asyncHandler(async (req, res) => {
  await projectService.deleteProject(req.user.id, req.params.projectId);
  res.status(204).send();
});
