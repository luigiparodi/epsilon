'use server';

import {
  changePasswordForCurrentAccount,
  type PasswordState,
} from '@/modules/auth/change-password';

export type { PasswordState };

export async function changePassword(
  _state: PasswordState | undefined,
  formData: FormData,
): Promise<PasswordState> {
  return changePasswordForCurrentAccount(formData, '/account/security?cambiada=1');
}
