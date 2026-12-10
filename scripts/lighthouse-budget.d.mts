export interface LighthouseAssertionFailure {
  auditId?: string;
  actual?: number;
}

export function shouldRetry(
  failures: LighthouseAssertionFailure[] | null,
  ceiling?: number,
): boolean;
