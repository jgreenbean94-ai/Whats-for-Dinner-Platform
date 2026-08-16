import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { verifyPasscode } from '@/lib/session';

describe('verifyPasscode', () => {
  const originalEnv = process.env.HOUSEHOLD_PASSCODE;

  beforeEach(() => {
    process.env.HOUSEHOLD_PASSCODE = 'test-passcode-123';
  });

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.HOUSEHOLD_PASSCODE;
    } else {
      process.env.HOUSEHOLD_PASSCODE = originalEnv;
    }
  });

  it('returns true for the correct passcode', () => {
    expect(verifyPasscode('test-passcode-123')).toBe(true);
  });

  it('returns false for an incorrect passcode', () => {
    expect(verifyPasscode('wrong')).toBe(false);
  });

  it('throws if HOUSEHOLD_PASSCODE is not configured', () => {
    delete process.env.HOUSEHOLD_PASSCODE;
    expect(() => verifyPasscode('anything')).toThrow('HOUSEHOLD_PASSCODE');
  });
});
