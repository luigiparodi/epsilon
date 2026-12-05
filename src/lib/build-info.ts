import packageJson from '../../package.json';

export interface BuildInfo {
  version: string;
  commit: string;
}

/**
 * SHA del despliegue. Se acepta un valor explícito y, si falta, el que exponen
 * Vercel y GitHub Actions. Es el mismo orden que usa Sentry para el `release`.
 */
export function getCommitSha(
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  for (const candidate of [env.SENTRY_RELEASE, env.VERCEL_GIT_COMMIT_SHA, env.GITHUB_SHA]) {
    const value = candidate?.trim();

    if (value) {
      return value;
    }
  }

  return undefined;
}

/** Versión y commit que expone `/api/health`. */
export function getBuildInfo(env: Record<string, string | undefined> = process.env): BuildInfo {
  return {
    version: env.APP_VERSION?.trim() || packageJson.version,
    commit: getCommitSha(env) ?? 'desconocido',
  };
}
