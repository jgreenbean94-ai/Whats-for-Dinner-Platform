'use client';

import { useFormState } from 'react-dom';
import { login, type LoginState } from './actions';

const initialState: LoginState = {};

export default function LoginPage() {
  const [state, formAction] = useFormState(login, initialState);

  return (
    <main className="flex min-h-screen items-center justify-center">
      <form action={formAction} className="w-full max-w-sm space-y-4 rounded border bg-white p-6 shadow">
        <h1 className="text-xl font-semibold">Household Platform</h1>
        <input
          type="password"
          name="passcode"
          placeholder="Household passcode"
          required
          className="w-full rounded border px-3 py-2"
        />
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
        <button type="submit" className="w-full rounded bg-blue-600 px-4 py-2 text-white">
          Enter
        </button>
      </form>
    </main>
  );
}
