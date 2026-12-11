import { Router } from 'express';
import * as projectController from '../controllers/projectController.js';
import * as configController from '../controllers/configController.js';
import { requireAuth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  createProjectSchema,
  importEnvSchema,
  updateEnvConfigSchema,
  updateProjectSchema,
  updateSchemaKeysSchema,
} from '../validators/schemas.js';

const router = Router();

router.use(requireAuth);

router.get('/', projectController.list);
router.post('/', validate(createProjectSchema), projectController.create);
router.get('/:projectId', projectController.getOne);
router.patch('/:projectId', validate(updateProjectSchema), projectController.update);
router.delete('/:projectId', projectController.remove);
router.put('/:projectId/schema', validate(updateSchemaKeysSchema), projectController.updateSchema);

router.get('/:projectId/matrix', configController.getMatrix);
router.put(
  '/:projectId/environments/:env',
  validate(updateEnvConfigSchema),
  configController.updateEnvironment
);
router.post(
  '/:projectId/environments/:env/import',
  validate(importEnvSchema),
  configController.importEnvironment
);
router.get('/:projectId/environments/:env/export', configController.exportEnvironment);
router.get('/:projectId/environments/:env/revisions', configController.listRevisions);
router.post('/:projectId/environments/:env/rollback/:version', configController.rollback);

export default router;
