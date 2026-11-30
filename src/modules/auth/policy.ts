export const MIN_PASSWORD_LENGTH = 12;

export function isStrongPassword(password: string): boolean {
  return password.length >= MIN_PASSWORD_LENGTH;
}
