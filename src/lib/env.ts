import { z } from 'zod';

const emptyToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const baseSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_ENV: z.enum(['development', 'test', 'preview', 'production']).default('development'),
  SITE_URL: z.string().url().default('http://localhost:3000'),
  SITE_TIMEZONE: z.string().min(1).default('UTC'),
  MONGODB_URI: z
    .string()
    .optional()
    .transform((value) => {
      const trimmed = value?.trim();
      return trimmed ? trimmed : undefined;
    }),
  MONGODB_DB: z.string().min(1).default('epsilon_dev'),
  // Opcional: versión que expone `/api/health`; por defecto, la de package.json.
  APP_VERSION: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  // Sin valores por defecto: la identidad del administrador solo vive en el entorno.
  ADMIN_EMAIL: z.preprocess(emptyToUndefined, z.string().email().optional()),
  ADMIN_PASSWORD: z.preprocess(emptyToUndefined, z.string().optional()),
  // Sentry es opcional: sin DSN el SDK queda desactivado y no envía nada.
  SENTRY_DSN: z.preprocess(emptyToUndefined, z.string().url().optional()),
  SENTRY_ENVIRONMENT: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  SENTRY_RELEASE: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  // Correo transaccional (Resend). Sin las dos variables, el enlace de
  // verificación solo se imprime en la consola fuera de producción.
  RESEND_API_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  EMAIL_FROM: z.preprocess(emptyToUndefined, z.string().min(3).optional()),
  // Cloudflare Turnstile es opcional; si se configura, exige las dos claves.
  TURNSTILE_SITE_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
  TURNSTILE_SECRET_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
});

export const envSchema = baseSchema.superRefine((value, ctx) => {
  if (Boolean(value.RESEND_API_KEY) !== Boolean(value.EMAIL_FROM)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['RESEND_API_KEY'],
      message: 'RESEND_API_KEY y EMAIL_FROM deben configurarse juntas',
    });
  }

  if (Boolean(value.TURNSTILE_SITE_KEY) !== Boolean(value.TURNSTILE_SECRET_KEY)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['TURNSTILE_SITE_KEY'],
      message: 'TURNSTILE_SITE_KEY y TURNSTILE_SECRET_KEY deben configurarse juntas',
    });
  }

  if (value.APP_ENV !== 'production') {
    return;
  }

  if (!value.MONGODB_URI) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['MONGODB_URI'],
      message: 'MONGODB_URI es obligatoria en producción',
    });
  }

  if (!value.RESEND_API_KEY || !value.EMAIL_FROM) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['RESEND_API_KEY'],
      message: 'El correo transaccional es obligatorio en producción para verificar cuentas',
    });
  }

  if (!value.ADMIN_PASSWORD) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['ADMIN_PASSWORD'],
      message: 'ADMIN_PASSWORD es obligatoria en producción',
    });
    return;
  }

  // La contraseña de prueba histórica tiene 8 caracteres, así que esta regla la
  // rechaza sin necesidad de nombrarla en el código.
  if (value.ADMIN_PASSWORD.length < 12) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['ADMIN_PASSWORD'],
      message: 'La contraseña de producción debe tener al menos 12 caracteres',
    });
  }
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined> = process.env): Env {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'entorno'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Configuración de entorno inválida: ${details}`);
  }

  return result.data;
}

let cached: Env | undefined;

export function getEnv(): Env {
  cached ??= parseEnv();
  return cached;
}
