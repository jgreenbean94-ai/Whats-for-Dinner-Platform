import { getIronSession, type IronSession, type SessionOptions } from 'iron-session';
import { cookies } from 'next/headers';

export interface SessionData {
  authenticated: boolean;
}

function resolveSessionSecret(): string {
  if (process.env.SESSION_SECRET) {
    return process.env.SESSION_SECRET;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('SESSION_SECRET environment variable is not set');
  }
  return 'dev-only-fallback-secret-change-me-32chars';
}

export const sessionOptions: SessionOptions = {
  password: resolveSessionSecret(),
  cookieName: 'household_session',
  cookieOptions: {
    secure: process.env.NODE_ENV === 'production',
  },
};

export function verifyPasscode(input: string): boolean {
  const expected = process.env.HOUSEHOLD_PASSCODE;
  if (!expected) {
    throw new Error('HOUSEHOLD_PASSCODE environment variable is not set');
  }
  return input === expected;
}

export async function getSession(): Promise<IronSession<SessionData>> {
  return getIronSession<SessionData>(await cookies(), sessionOptions);
}
