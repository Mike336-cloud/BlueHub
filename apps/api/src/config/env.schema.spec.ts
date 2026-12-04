import { validateEnv } from './env.schema';

describe('validateEnv', () => {
  it('accepts valid environment configuration', () => {
    const parsed = validateEnv({
      NODE_ENV: 'test',
      PORT: '4000',
      DATABASE_URL: 'postgresql://bluehub:pass@localhost:5433/bluehub',
      JWT_ACCESS_SECRET: 'super-secret-access-key-1234',
      JWT_REFRESH_SECRET: 'super-secret-refresh-key-1234',
    });

    expect(parsed.PORT).toBe(4000);
    expect(parsed.NODE_ENV).toBe('test');
  });

  it('throws when required secrets are missing or too short', () => {
    expect(() =>
      validateEnv({
        DATABASE_URL: 'postgresql://bluehub:pass@localhost:5433/bluehub',
        JWT_ACCESS_SECRET: 'short',
        JWT_REFRESH_SECRET: 'short',
      }),
    ).toThrow(/Invalid environment configuration/);
  });

  it('rejects placeholder secrets and wildcard CORS in production', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://bluehub:pass@localhost:5433/bluehub',
        CORS_ORIGIN: '*',
        JWT_ACCESS_SECRET: 'change-me-dev-access-secret-min-32-chars',
        JWT_REFRESH_SECRET: 'change-me-dev-refresh-secret-min-32-chars',
      }),
    ).toThrow(/Invalid environment configuration/);
  });

  it('parses optional COOKIE_SECURE flag when set', () => {
    const parsed = validateEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://bluehub:pass@localhost:5433/bluehub',
      CORS_ORIGIN: 'https://bluehub.example',
      JWT_ACCESS_SECRET: 'prod-access-secret-with-at-least-32-characters',
      JWT_REFRESH_SECRET: 'prod-refresh-secret-with-at-least-32-characters',
      COOKIE_SECURE: 'false',
    });

    expect(parsed.COOKIE_SECURE).toBe('false');
  });
});
