import { validateEnv } from './env.validation';

describe('validateEnv', () => {
  it('validates minimal required env config', () => {
    const parsed = validateEnv({
      DATABASE_URL: 'mysql://user:pass@127.0.0.1:3306/ecommerce_db',
      JWT_SECRET: 'a'.repeat(32),
      JWT_REFRESH_SECRET: 'b'.repeat(32),
      SESSION_SECRET: 'c'.repeat(32),
      OTP_SECRET: 'd'.repeat(32),
      MFA_ENCRYPTION_KEY: 'e'.repeat(32),
    });

    expect(parsed.PORT).toBe(4000);
    expect(parsed.API_PREFIX).toBe('api/v1');
  });
});
