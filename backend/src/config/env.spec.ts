import { validateEnv } from './env.js';

const valid = {
  DATABASE_URL: 'postgres://u@localhost:5432/db',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
  FRONTEND_URL: 'http://localhost:3000',
};

describe('validateEnv', () => {
  it('accepts a valid config and applies defaults', () => {
    const env = validateEnv(valid);
    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe('development');
  });

  it('defaults to production on Vercel', () => {
    expect(validateEnv({ ...valid, VERCEL: '1' }).NODE_ENV).toBe('production');
    expect(validateEnv({ ...valid, VERCEL: '1', NODE_ENV: 'test' }).NODE_ENV).toBe('test');
  });

  it('rejects missing secrets', () => {
    expect(() => validateEnv({ ...valid, JWT_ACCESS_SECRET: '' })).toThrow(
      /JWT_ACCESS_SECRET is required/,
    );
  });

  it('rejects short secrets', () => {
    expect(() => validateEnv({ ...valid, JWT_REFRESH_SECRET: 'short' })).toThrow(
      /at least 32 characters/,
    );
  });

  it('rejects an invalid database URL and port', () => {
    expect(() => validateEnv({ ...valid, DATABASE_URL: 'nope', PORT: 'x' })).toThrow(
      /PORT must be a positive integer[\s\S]*DATABASE_URL must be a valid URL/,
    );
  });
});
