'use server';

import {
  register as registerAction,
  type RegisterState,
} from '@/modules/auth/form-actions';

export type { RegisterState };

/** Envuelve la acción compartida para que la página mantenga su propia entrada. */
export async function register(
  state: RegisterState | undefined,
  formData: FormData,
): Promise<RegisterState> {
  return registerAction(state, formData);
}
