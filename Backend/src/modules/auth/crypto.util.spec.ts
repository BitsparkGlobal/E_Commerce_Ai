import {
  decryptSecret,
  encryptSecret,
  generateNumericOtp,
  generateRecoveryCodes,
  hashPassword,
  hmacOtp,
  isCommonPassword,
  safeCompareHex,
  verifyPassword,
} from './crypto.util';

describe('Auth crypto utilities', () => {
  it('hashes and verifies passwords with Argon2id', async () => {
    const pw = 'CorrectHorseBatteryStaple!2026';
    const hash = await hashPassword(pw);
    expect(hash).toContain('$argon2id$');
    expect(await verifyPassword(hash, pw)).toBe(true);
    expect(await verifyPassword(hash, 'wrong-password-12345')).toBe(false);
  });

  it('generates 6-digit OTPs and verifies via keyed HMAC', () => {
    const secret = 'a'.repeat(64);
    const otp = generateNumericOtp(6);
    expect(otp).toMatch(/^\d{6}$/);
    const hash = hmacOtp(secret, 'challenge-1', otp);
    expect(safeCompareHex(hash, hmacOtp(secret, 'challenge-1', otp))).toBe(true);
    expect(safeCompareHex(hash, hmacOtp(secret, 'challenge-2', otp))).toBe(false);
  });

  it('encrypts and decrypts TOTP secrets with AES-256-GCM', () => {
    const key = 'k'.repeat(64);
    const secret = 'JBSWY3DPEHPK3PXP';
    const enc = encryptSecret(secret, key);
    expect(enc).not.toContain(secret);
    expect(decryptSecret(enc, key)).toBe(secret);
  });

  it('generates formatted one-time recovery codes', () => {
    const codes = generateRecoveryCodes(10);
    expect(codes).toHaveLength(10);
    expect(codes[0]).toMatch(/^[A-F0-9]{5}-[A-F0-9]{5}$/);
  });

  it('rejects common passwords', () => {
    expect(isCommonPassword('password1234567')).toBe(true);
    expect(isCommonPassword('UniquePassphraseForForme#99')).toBe(false);
  });
});
