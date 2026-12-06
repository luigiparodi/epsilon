'use server';

import {
  login as loginAction,
  type LoginState,
} from '@/modules/auth/form-actions';

export type { LoginState };

/** Envuelve la acción compartida para que la página mantenga su propia entrada. */
export async function login(
  state: LoginState | undefined,
  formData: FormData,
): Promise<LoginState> {
  return loginAction(state, formData);
}
