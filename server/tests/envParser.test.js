import { parseEnvText, serializeEnvEntries } from '../src/services/envParser.js';

describe('envParser', () => {
  test('parses comments, export statements, quoted values, and inline comments', () => {
    const sample = `
      # Database settings
      export DATABASE_URL="mongodb://127.0.0.1:27017/app?authSource=admin"
      PORT=5000 # default port
      GREETING='hello world'
      INVALID LINE WITHOUT EQUALS
    `;

    const { entries, warnings } = parseEnvText(sample);

    expect(entries).toEqual([
      { key: 'DATABASE_URL', value: 'mongodb://127.0.0.1:27017/app?authSource=admin' },
      { key: 'GREETING', value: 'hello world' },
      { key: 'PORT', value: '5000' },
    ]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0].message).toContain('missing "="');
  });

  test('serializes entries and redacts secrets when requested', () => {
    const entries = [
      { key: 'JWT_SECRET', value: 'top-secret-token' },
      { key: 'APP_NAME', value: 'Drift Guard' },
    ];

    const redacted = serializeEnvEntries(entries, {
      secretKeys: new Set(['JWT_SECRET']),
      redactSecrets: true,
      headerComment: 'Exported test',
    });

    expect(redacted).toContain('# Exported test');
    expect(redacted).toContain('APP_NAME="Drift Guard"');
    expect(redacted).toContain('JWT_SECRET=<REDACTED>');
  });
});
