/**
 * Datos deterministas de la suite de navegador. La contraseña inicial tiene
 * menos de 12 caracteres a propósito: activa el cambio obligatorio de T050.
 */
export const E2E_MONGODB_DB = process.env.E2E_MONGODB_DB ?? 'epsilon_e2e';
export const E2E_ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? 'admin@epsilon.test';
export const E2E_ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? 'dev-pass';
export const E2E_NEW_PASSWORD = process.env.E2E_NEW_PASSWORD ?? 'clave-nueva-epsilon-2026';
/** Miembro verificado y estable para las pruebas de comentarios. */
export const E2E_MEMBER_EMAIL = process.env.E2E_MEMBER_EMAIL ?? 'miembro@epsilon.test';
export const E2E_MEMBER_PASSWORD =
  process.env.E2E_MEMBER_PASSWORD ?? 'clave-miembro-epsilon-2026';
