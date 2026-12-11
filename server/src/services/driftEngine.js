const ALLOWED_URL_PROTOCOLS = new Set([
  'http:',
  'https:',
  'mongodb:',
  'mongodb+srv:',
  'postgres:',
  'postgresql:',
  'redis:',
  'rediss:',
  'amqp:',
  'amqps:',
  'ws:',
  'wss:',
]);

export function validateTypedValue(value, type) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    return { valid: true };
  }

  switch (type) {
    case 'string':
      return { valid: true };
    case 'number': {
      const parsed = Number(trimmed);
      return Number.isFinite(parsed)
        ? { valid: true }
        : { valid: false, reason: `Expected a finite number, got "${trimmed}"` };
    }
    case 'boolean': {
      const lower = trimmed.toLowerCase();
      return lower === 'true' || lower === 'false'
        ? { valid: true }
        : { valid: false, reason: `Expected "true" or "false", got "${trimmed}"` };
    }
    case 'url': {
      try {
        const parsed = new URL(trimmed);
        if (!ALLOWED_URL_PROTOCOLS.has(parsed.protocol)) {
          return { valid: false, reason: `Unsupported URL protocol "${parsed.protocol}"` };
        }
        return { valid: true };
      } catch {
        return { valid: false, reason: 'Expected a valid URL with protocol (e.g. https://...)' };
      }
    }
    case 'json': {
      try {
        JSON.parse(trimmed);
        return { valid: true };
      } catch {
        return { valid: false, reason: 'Expected valid JSON syntax' };
      }
    }
    default:
      return { valid: true };
  }
}

export function maskSecretValue(value) {
  if (!value) return '';
  if (value.length <= 6) return '••••••••';
  return `••••••${value.slice(-3)}`;
}

export function entriesToMap(entries = []) {
  const map = new Map();
  for (const item of entries) {
    if (item && typeof item.key === 'string' && item.key.trim()) {
      map.set(item.key.trim(), String(item.value ?? ''));
    }
  }
  return map;
}

export function normalizeEntries(entries = []) {
  const map = entriesToMap(entries);
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => ({ key, value }));
}

export function computeRevisionChanges(previousEntries = [], nextEntries = []) {
  const prevMap = entriesToMap(previousEntries);
  const nextMap = entriesToMap(nextEntries);
  const allKeys = Array.from(new Set([...prevMap.keys(), ...nextMap.keys()])).sort();
  const changes = [];

  for (const key of allKeys) {
    const hadPrev = prevMap.has(key);
    const hasNext = nextMap.has(key);
    const prevVal = prevMap.get(key) ?? '';
    const nextVal = nextMap.get(key) ?? '';

    if (!hadPrev && hasNext) {
      changes.push({ key, action: 'added', previousValue: '', nextValue: nextVal });
    } else if (hadPrev && !hasNext) {
      changes.push({ key, action: 'removed', previousValue: prevVal, nextValue: '' });
    } else if (prevVal !== nextVal) {
      changes.push({ key, action: 'updated', previousValue: prevVal, nextValue: nextVal });
    }
  }

  return changes;
}

export function redactChanges(changes = [], secretKeys = new Set(), revealSecrets = false) {
  if (revealSecrets) return changes;
  return changes.map((c) => {
    if (!secretKeys.has(c.key)) return c;
    return {
      ...c,
      previousValue: c.previousValue ? maskSecretValue(c.previousValue) : '',
      nextValue: c.nextValue ? maskSecretValue(c.nextValue) : '',
    };
  });
}

export function compareEnvironments(baseEntries, targetEntries, secretKeys, revealSecrets) {
  const changes = computeRevisionChanges(baseEntries, targetEntries);
  const redacted = redactChanges(changes, secretKeys, revealSecrets);

  const added = redacted.filter((c) => c.action === 'added');
  const removed = redacted.filter((c) => c.action === 'removed');
  const updated = redacted.filter((c) => c.action === 'updated');

  return {
    added,
    removed,
    updated,
    totalChanges: redacted.length,
    revealSecrets,
  };
}

export function analyzeProjectDrift({
  environments = ['development', 'staging', 'production'],
  schemaKeys = [],
  envConfigs = [],
  revealSecrets = false,
}) {
  const schemaMap = new Map();
  const secretKeys = new Set();

  for (const def of schemaKeys) {
    schemaMap.set(def.key, def);
    if (def.isSecret) secretKeys.add(def.key);
  }

  const configByEnv = new Map();
  for (const envName of environments) {
    const found = envConfigs.find((c) => c.environment === envName);
    configByEnv.set(envName, {
      version: found?.currentVersion ?? 1,
      updatedAt: found?.updatedAt ?? null,
      map: entriesToMap(found?.entries ?? []),
    });
  }

  const envReports = {};
  const allIssues = [];
  const allKeySet = new Set(schemaKeys.map((k) => k.key));

  for (const envName of environments) {
    const { map, version, updatedAt } = configByEnv.get(envName);
    for (const k of map.keys()) {
      allKeySet.add(k);
    }

    const envIssues = [];
    let criticalCount = 0;
    let warningCount = 0;

    for (const def of schemaKeys) {
      const rawValue = map.get(def.key);
      const isEmpty = rawValue === undefined || rawValue.trim() === '';

      if (def.required && isEmpty) {
        criticalCount += 1;
        envIssues.push({
          code: 'MISSING_REQUIRED',
          severity: 'critical',
          environment: envName,
          key: def.key,
          message: `Required ${def.type} key "${def.key}" is missing in ${envName}.`,
        });
        continue;
      }

      if (!isEmpty) {
        const check = validateTypedValue(rawValue, def.type);
        if (!check.valid) {
          criticalCount += 1;
          envIssues.push({
            code: 'TYPE_MISMATCH',
            severity: 'critical',
            environment: envName,
            key: def.key,
            message: `${envName}: ${check.reason}`,
          });
        }
      }
    }

    for (const key of map.keys()) {
      if (!schemaMap.has(key)) {
        warningCount += 1;
        envIssues.push({
          code: 'UNDECLARED_KEY',
          severity: 'warning',
          environment: envName,
          key,
          message: `"${key}" exists in ${envName} but is not declared in the project schema.`,
        });
      }
    }

    const criticalPenalty =
      schemaKeys.length > 0
        ? Math.round((criticalCount / schemaKeys.length) * 85)
        : Math.min(85, criticalCount * 20);
    const warningPenalty = Math.min(20, warningCount * 5);
    const readinessScore = Math.max(0, 100 - criticalPenalty - warningPenalty);

    const status =
      criticalCount > 0 ? 'critical' : warningCount > 0 ? 'warning' : 'healthy';

    envReports[envName] = {
      environment: envName,
      version,
      updatedAt,
      keyCount: map.size,
      readinessScore,
      status,
      criticalCount,
      warningCount,
      issues: envIssues,
    };

    allIssues.push(...envIssues);
  }

  const crossEnvIssues = [];

  // Flag identical secret values reused across environments (e.g. dev secret copied to prod)
  for (const key of secretKeys) {
    const valueToEnvs = new Map();
    for (const envName of environments) {
      const val = configByEnv.get(envName).map.get(key)?.trim();
      if (!val) continue;
      const list = valueToEnvs.get(val) ?? [];
      list.push(envName);
      valueToEnvs.set(val, list);
    }

    for (const sharedEnvs of valueToEnvs.values()) {
      if (sharedEnvs.length > 1) {
        const involvesProd = sharedEnvs.some((e) => e.includes('prod'));
        crossEnvIssues.push({
          code: 'SHARED_SECRET_WARNING',
          severity: involvesProd ? 'critical' : 'warning',
          environment: sharedEnvs.join(', '),
          environments: sharedEnvs,
          key,
          message: `Secret "${key}" has the exact same value in ${sharedEnvs.join(' and ')}.`,
        });
      }
    }
  }

  // Flag keys present in baseline environment that are missing from target environments
  const baselineEnv = environments[0];
  if (baselineEnv && environments.length > 1) {
    const baselineMap = configByEnv.get(baselineEnv).map;
    for (const targetEnv of environments.slice(1)) {
      const targetMap = configByEnv.get(targetEnv).map;
      for (const key of baselineMap.keys()) {
        if (!targetMap.has(key) && !schemaMap.get(key)?.required) {
          crossEnvIssues.push({
            code: 'ENV_KEY_DRIFT',
            severity: 'info',
            environment: targetEnv,
            key,
            message: `"${key}" is defined in ${baselineEnv} but absent in ${targetEnv}.`,
          });
        }
      }
    }
  }

  allIssues.push(...crossEnvIssues);

  const sortedKeys = Array.from(allKeySet).sort((a, b) => {
    const aDeclared = schemaMap.has(a) ? 0 : 1;
    const bDeclared = schemaMap.has(b) ? 0 : 1;
    if (aDeclared !== bDeclared) return aDeclared - bDeclared;
    return a.localeCompare(b);
  });

  const matrix = sortedKeys.map((key) => {
    const def = schemaMap.get(key);
    const values = {};

    for (const envName of environments) {
      const map = configByEnv.get(envName).map;
      const hasKey = map.has(key);
      const rawValue = map.get(key) ?? '';
      const isEmpty = !hasKey || rawValue.trim() === '';

      let cellStatus = 'ok';
      let error = null;

      if (!def) {
        cellStatus = hasKey ? 'undeclared' : 'absent';
      } else if (isEmpty) {
        cellStatus = def.required ? 'missing' : 'optional_empty';
        if (def.required) error = 'Missing required value';
      } else {
        const check = validateTypedValue(rawValue, def.type);
        if (!check.valid) {
          cellStatus = 'invalid';
          error = check.reason;
        }
      }

      const masked = Boolean(def?.isSecret && !revealSecrets && rawValue);
      values[envName] = {
        value: masked ? maskSecretValue(rawValue) : rawValue,
        hasValue: !isEmpty,
        isMasked: masked,
        status: cellStatus,
        error,
      };
    }

    return {
      key,
      declared: Boolean(def),
      type: def?.type ?? 'string',
      required: def?.required ?? false,
      isSecret: def?.isSecret ?? false,
      description: def?.description ?? '',
      values,
    };
  });

  const envScores = Object.values(envReports).map((r) => r.readinessScore);
  const averageReadiness = envScores.length
    ? Math.round(envScores.reduce((sum, n) => sum + n, 0) / envScores.length)
    : 100;

  const summary = {
    averageReadiness,
    totalKeys: sortedKeys.length,
    declaredKeys: schemaKeys.length,
    criticalCount: allIssues.filter((i) => i.severity === 'critical').length,
    warningCount: allIssues.filter((i) => i.severity === 'warning').length,
    sharedSecretCount: crossEnvIssues.filter((i) => i.code === 'SHARED_SECRET_WARNING').length,
  };

  return {
    summary,
    environments: envReports,
    crossEnvIssues,
    issues: allIssues,
    matrix,
  };
}
