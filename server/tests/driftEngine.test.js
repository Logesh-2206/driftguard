import {
  analyzeProjectDrift,
  compareEnvironments,
  computeRevisionChanges,
  maskSecretValue,
  validateTypedValue,
} from '../src/services/driftEngine.js';

describe('driftEngine', () => {
  describe('validateTypedValue', () => {
    test('validates numbers, booleans, URLs, and JSON accurately', () => {
      expect(validateTypedValue('8080', 'number').valid).toBe(true);
      expect(validateTypedValue('abc', 'number').valid).toBe(false);

      expect(validateTypedValue('true', 'boolean').valid).toBe(true);
      expect(validateTypedValue('yes', 'boolean').valid).toBe(false);

      expect(validateTypedValue('mongodb+srv://host/db', 'url').valid).toBe(true);
      expect(validateTypedValue('ftp://host/file', 'url').valid).toBe(false);
      expect(validateTypedValue('not-a-url', 'url').valid).toBe(false);

      expect(validateTypedValue('{"retries":3}', 'json').valid).toBe(true);
      expect(validateTypedValue('{broken}', 'json').valid).toBe(false);
    });
  });

  describe('computeRevisionChanges', () => {
    test('detects added, updated, and removed keys deterministically', () => {
      const prev = [
        { key: 'PORT', value: '3000' },
        { key: 'OLD_KEY', value: '1' },
      ];
      const next = [
        { key: 'PORT', value: '8080' },
        { key: 'NEW_KEY', value: 'abc' },
      ];

      expect(computeRevisionChanges(prev, next)).toEqual([
        { key: 'NEW_KEY', action: 'added', previousValue: '', nextValue: 'abc' },
        { key: 'OLD_KEY', action: 'removed', previousValue: '1', nextValue: '' },
        { key: 'PORT', action: 'updated', previousValue: '3000', nextValue: '8080' },
      ]);
    });
  });

  describe('analyzeProjectDrift', () => {
    const schemaKeys = [
      { key: 'PORT', type: 'number', required: true, isSecret: false },
      { key: 'JWT_SECRET', type: 'string', required: true, isSecret: true },
      { key: 'WEBHOOK_URL', type: 'url', required: false, isSecret: false },
    ];

    test('flags missing required keys, type mismatches, undeclared keys, and shared secrets', () => {
      const result = analyzeProjectDrift({
        environments: ['development', 'production'],
        schemaKeys,
        envConfigs: [
          {
            environment: 'development',
            currentVersion: 1,
            entries: [
              { key: 'PORT', value: '5000' },
              { key: 'JWT_SECRET', value: 'super-secret-value-123' },
              { key: 'TYPO_KEY', value: 'oops' },
            ],
          },
          {
            environment: 'production',
            currentVersion: 2,
            entries: [
              { key: 'PORT', value: 'not-a-number' },
              { key: 'JWT_SECRET', value: 'super-secret-value-123' },
            ],
          },
        ],
        revealSecrets: false,
      });

      expect(result.environments.development.warningCount).toBe(1);
      expect(result.environments.production.criticalCount).toBe(1);
      expect(result.environments.production.readinessScore).toBeLessThan(100);

      const codes = result.issues.map((i) => i.code);
      expect(codes).toContain('UNDECLARED_KEY');
      expect(codes).toContain('TYPE_MISMATCH');
      expect(codes).toContain('SHARED_SECRET_WARNING');

      const secretRow = result.matrix.find((r) => r.key === 'JWT_SECRET');
      expect(secretRow.values.production.isMasked).toBe(true);
      expect(secretRow.values.production.value).toBe(maskSecretValue('super-secret-value-123'));
    });

    test('returns 100 readiness when all environments match schema cleanly', () => {
      const result = analyzeProjectDrift({
        environments: ['development', 'production'],
        schemaKeys,
        envConfigs: [
          {
            environment: 'development',
            currentVersion: 1,
            entries: [
              { key: 'PORT', value: '5000' },
              { key: 'JWT_SECRET', value: 'dev-secret-aaa' },
            ],
          },
          {
            environment: 'production',
            currentVersion: 1,
            entries: [
              { key: 'PORT', value: '8080' },
              { key: 'JWT_SECRET', value: 'prod-secret-zzz' },
              { key: 'WEBHOOK_URL', value: 'https://hooks.example.com/events' },
            ],
          },
        ],
        revealSecrets: true,
      });

      expect(result.summary.averageReadiness).toBe(100);
      expect(result.summary.criticalCount).toBe(0);
      expect(result.summary.sharedSecretCount).toBe(0);
    });

    test('compareEnvironments detects added, removed, updated and applies secret masking', () => {
      const baseEntries = [
        { key: 'PORT', value: '3000' },
        { key: 'JWT_SECRET', value: 'super-secret-value-123' },
        { key: 'OLD_KEY', value: 'old' },
        { key: 'UNUSED', value: 'value' },
        { key: 'SECRET_CHANGE', value: 'oldSecret' },
      ];

      const targetEntries = [
        { key: 'PORT', value: '8080' }, // updated
        { key: 'NEW_KEY', value: 'new' }, // added
        { key: 'UNUSED', value: 'changed' }, // updated
        // OLD_KEY removed
        { key: 'SECRET_CHANGE', value: 'newSecret' }, // updated secret
      ];

      const secretKeys = new Set(['JWT_SECRET', 'SECRET_CHANGE']);
      const result = compareEnvironments(baseEntries, targetEntries, secretKeys, false);

      // added
      expect(result.added).toEqual([
        { key: 'NEW_KEY', action: 'added', previousValue: '', nextValue: 'new' },
      ]);

      // removed - JWT_SECRET not in target either, gets masked
      expect(result.removed).toEqual([
        { key: 'JWT_SECRET', action: 'removed', previousValue: maskSecretValue('super-secret-value-123'), nextValue: '' },
        { key: 'OLD_KEY', action: 'removed', previousValue: 'old', nextValue: '' },
      ]);

      // updated - includes action field from computeRevisionChanges
      expect(result.updated).toEqual([
        { key: 'PORT', action: 'updated', previousValue: '3000', nextValue: '8080' },
        { key: 'SECRET_CHANGE', action: 'updated', previousValue: maskSecretValue('oldSecret'), nextValue: maskSecretValue('newSecret') },
        { key: 'UNUSED', action: 'updated', previousValue: 'value', nextValue: 'changed' },
      ]);

      // totalChanges
      expect(result.totalChanges).toBe(6);

      // masking verification for secret key
      const secretMaskedPrevious = maskSecretValue('oldSecret');
      const secretMaskedNext = maskSecretValue('newSecret');
      const secretUpdate = result.updated.find((u) => u.key === 'SECRET_CHANGE');
      expect(secretUpdate).toBeDefined();
      expect(secretUpdate.previousValue).toBe(secretMaskedPrevious);
      expect(secretUpdate.nextValue).toBe(secretMaskedNext);
    });
  });
});
