'use server';

import { redirect } from 'next/navigation';
import { verifyPasscode, getSession } from '@/lib/session';

export interface LoginState {
  error?: string;
}

export async function login(_prevState: LoginState, formData: FormData): Promise<LoginState> {
  const passcode = String(formData.get('passcode') ?? '');

  if (!verifyPasscode(passcode)) {
    return { error: 'Incorrect passcode' };
  }

  const session = await getSession();
  session.authenticated = true;
  await session.save();

  redirect('/inventory');
}
