import { z } from 'zod';
import { SCHEMA_TYPES } from '../models/Project.js';

const envNameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9_-]{1,23}$/, 'Environment name must be 2-24 lowercase letters, numbers, - or _');

const keyNameSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z_][A-Za-z0-9_.-]{0,79}$/, 'Key must start with a letter or underscore (max 80 chars)');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const schemaKeyItemSchema = z.object({
  key: keyNameSchema,
  type: z.enum(SCHEMA_TYPES).default('string'),
  required: z.boolean().default(true),
  isSecret: z.boolean().default(false),
  description: z.string().trim().max(240).optional().default(''),
  defaultValue: z.string().max(500).optional().default(''),
});

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(60),
  description: z.string().trim().max(300).optional().default(''),
  environments: z
    .array(envNameSchema)
    .min(1, 'Include at least one environment')
    .max(6, 'Maximum 6 environments allowed')
    .optional()
    .default(['development', 'staging', 'production']),
  schemaKeys: z.array(schemaKeyItemSchema).max(100).optional().default([]),
});

export const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(300).optional(),
  environments: z.array(envNameSchema).min(1).max(6).optional(),
});

export const updateSchemaKeysSchema = z.object({
  schemaKeys: z
    .array(schemaKeyItemSchema)
    .max(100)
    .refine(
      (items) => new Set(items.map((i) => i.key)).size === items.length,
      'Duplicate keys are not allowed in the schema contract'
    ),
});

export const updateEnvConfigSchema = z.object({
  entries: z
    .array(
      z.object({
        key: keyNameSchema,
        value: z.string().max(4000).default(''),
      })
    )
    .max(200),
  note: z.string().trim().max(200).optional().default('Manual update'),
  expectedVersion: z.number().int().positive().optional(),
});

export const importEnvSchema = z.object({
  rawText: z.string().min(1, 'Paste at least one KEY=VALUE line').max(50000),
  mode: z.enum(['merge', 'replace']).default('merge'),
  note: z.string().trim().max(200).optional().default('Imported from .env'),
});
