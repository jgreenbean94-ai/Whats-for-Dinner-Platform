import { describe, it, expect } from 'vitest';
import { isPublicPath } from '@/lib/auth-check';

describe('isPublicPath', () => {
  it('treats /login as public', () => {
    expect(isPublicPath('/login')).toBe(true);
  });

  it('treats /inventory as protected', () => {
    expect(isPublicPath('/inventory')).toBe(false);
  });

  it('treats the root path as protected', () => {
    expect(isPublicPath('/')).toBe(false);
  });
});
