const KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_.-]*$/;

export function parseEnvText(rawText = '') {
  const lines = String(rawText).split(/\r?\n/);
  const map = new Map();
  const warnings = [];

  lines.forEach((rawLine, index) => {
    const lineNumber = index + 1;
    let line = rawLine.trim();

    if (!line || line.startsWith('#')) {
      return;
    }

    if (line.startsWith('export ')) {
      line = line.slice(7).trim();
    }

    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) {
      warnings.push({ line: lineNumber, message: 'Skipped malformed line (missing "=")' });
      return;
    }

    const key = line.slice(0, eqIndex).trim();
    if (!KEY_PATTERN.test(key)) {
      warnings.push({ line: lineNumber, message: `Invalid key name "${key}"` });
      return;
    }

    let value = line.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      const quote = value[0];
      value = value.slice(1, -1);
      if (quote === '"') {
        value = value.replace(/\\n/g, '\n').replace(/\\"/g, '"');
      }
    } else {
      const inlineCommentIndex = value.indexOf(' #');
      if (inlineCommentIndex !== -1) {
        value = value.slice(0, inlineCommentIndex).trim();
      }
    }

    map.set(key, value);
  });

  const entries = Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => ({ key, value }));

  return { entries, warnings };
}

function formatEnvValue(value) {
  const str = String(value ?? '');
  if (str === '') return '';
  if (/[\s#"'\n=]/.test(str)) {
    const escaped = str.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
    return `"${escaped}"`;
  }
  return str;
}

export function serializeEnvEntries(
  entries = [],
  { secretKeys = new Set(), redactSecrets = false, headerComment = '' } = {}
) {
  const lines = [];
  if (headerComment) {
    lines.push(`# ${headerComment}`);
  }

  const sorted = [...entries].sort((a, b) => a.key.localeCompare(b.key));
  for (const { key, value } of sorted) {
    if (redactSecrets && secretKeys.has(key)) {
      lines.push(`${key}=<REDACTED>`);
    } else {
      lines.push(`${key}=${formatEnvValue(value)}`);
    }
  }

  return `${lines.join('\n')}\n`;
}
