/** Validated environment. The app refuses to start when a required value is missing or invalid. */
export interface Env {
  NODE_ENV: 'development' | 'production' | 'test';
  PORT: number;
  DATABASE_URL: string;
  JWT_ACCESS_SECRET: string;
  JWT_REFRESH_SECRET: string;
  FRONTEND_URL: string;
  /** Optional: Resend API key for password-reset emails. Without it, reset links are logged. */
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
  /** How many days ahead recurring activities are generated (rolling window). */
  GENERATION_WINDOW_DAYS: number;
}

const NODE_ENVS = ['development', 'production', 'test'] as const;

function isNodeEnv(v: string): v is Env['NODE_ENV'] {
  return (NODE_ENVS as readonly string[]).includes(v);
}

export function validateEnv(raw: Record<string, unknown>): Env {
  const errors: string[] = [];
  const str = (key: string): string => {
    const v = raw[key];
    if (typeof v !== 'string' || v.trim() === '') {
      errors.push(`${key} is required`);
      return '';
    }
    return v.trim();
  };

  const opt = (key: string): string | undefined => {
    const v = raw[key];
    return typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined;
  };

  // Vercel sets VERCEL=1. NODE_ENV must not be set as a project variable there: it would also
  // apply to `npm install`, which then skips the dev dependencies the build needs.
  const defaultNodeEnv = raw.VERCEL === '1' ? 'production' : 'development';
  const nodeEnv = typeof raw.NODE_ENV === 'string' ? raw.NODE_ENV : defaultNodeEnv;
  if (!isNodeEnv(nodeEnv)) errors.push(`NODE_ENV must be one of ${NODE_ENVS.join(', ')}`);

  const port = Number(raw.PORT ?? 4000);
  if (!Number.isInteger(port) || port <= 0) errors.push('PORT must be a positive integer');

  const windowDays = Number(raw.GENERATION_WINDOW_DAYS ?? 90);
  if (!Number.isInteger(windowDays) || windowDays < 7 || windowDays > 366) {
    errors.push('GENERATION_WINDOW_DAYS must be an integer between 7 and 366');
  }

  const env: Env = {
    NODE_ENV: isNodeEnv(nodeEnv) ? nodeEnv : 'development',
    PORT: port,
    DATABASE_URL: str('DATABASE_URL'),
    JWT_ACCESS_SECRET: str('JWT_ACCESS_SECRET'),
    JWT_REFRESH_SECRET: str('JWT_REFRESH_SECRET'),
    FRONTEND_URL: str('FRONTEND_URL'),
    RESEND_API_KEY: opt('RESEND_API_KEY'),
    MAIL_FROM: opt('MAIL_FROM'),
    GENERATION_WINDOW_DAYS: windowDays,
  };

  for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'] as const) {
    if (env[key] && env[key].length < 32) errors.push(`${key} must be at least 32 characters`);
  }
  if (env.DATABASE_URL) {
    try {
      new URL(env.DATABASE_URL);
    } catch {
      errors.push('DATABASE_URL must be a valid URL');
    }
  }

  if (errors.length > 0) {
    throw new Error(`Invalid environment configuration:\n - ${errors.join('\n - ')}`);
  }
  return env;
}
