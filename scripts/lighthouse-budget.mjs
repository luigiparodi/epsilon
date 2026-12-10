#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const RESULTS_PATH = path.join('.lighthouseci', 'assertion-results.json');
const TBT_BUDGET_MS = 210;
/** Margen que se acepta para repetir una corrida afectada por carga del runner. */
const RETRY_CEILING_MS = 260;
const RETRY_DELAY_MS = 20_000;

function runLighthouse() {
  return new Promise((resolve) => {
    const child = spawn('npx', ['lhci', 'autorun'], {
      stdio: 'inherit',
      shell: process.platform === 'win32',
      env: process.env,
    });

    child.on('error', (error) => {
      console.error('No se pudo ejecutar Lighthouse CI.', error);
      resolve(1);
    });
    child.on('exit', (code, signal) => {
      resolve(signal ? 1 : (code ?? 1));
    });
  });
}

async function readFailedAssertions() {
  try {
    const raw = await readFile(RESULTS_PATH, 'utf8');
    const results = JSON.parse(raw);

    return Array.isArray(results)
      ? results.filter((result) => result.passed === false && result.level === 'error')
      : null;
  } catch {
    return null;
  }
}

/**
 * Solo se repite cuando el único presupuesto incumplido es TBT y el exceso es
 * pequeño. Un fallo de LCP, CLS, rendimiento o una regresión clara de TBT se
 * reporta de inmediato.
 */
export function shouldRetry(failures, ceiling = RETRY_CEILING_MS) {
  if (!failures || failures.length === 0) {
    return false;
  }

  return failures.every(
    (failure) =>
      failure.auditId === 'total-blocking-time' &&
      Number.isFinite(failure.actual) &&
      failure.actual > TBT_BUDGET_MS &&
      failure.actual <= ceiling,
  );
}

function describeFailures(failures) {
  return failures
    .map((failure) => `${failure.auditId} ${Math.round(failure.actual)} ms (${failure.url})`)
    .join(', ');
}

async function checkOnly() {
  const failures = await readFailedAssertions();

  if (!failures) {
    console.log('No hay resultados de aserciones para revisar.');
    return 1;
  }

  const retry = shouldRetry(failures);
  console.log(`${retry ? 'Reintentable' : 'No reintentable'}: ${describeFailures(failures)}`);

  return retry ? 0 : 1;
}

async function main() {
  if (process.argv.includes('--check-only')) {
    process.exitCode = await checkOnly();
    return;
  }

  // Evita leer aserciones de una corrida anterior si la recolección falla.
  await rm(RESULTS_PATH, { force: true });

  const first = await runLighthouse();
  if (first === 0) {
    return;
  }

  const failures = await readFailedAssertions();
  if (!shouldRetry(failures)) {
    process.exitCode = first;
    return;
  }

  console.warn(
    `\nSolo TBT superó el presupuesto (${describeFailures(failures)}). ` +
      `Se repite Lighthouse una vez en ${RETRY_DELAY_MS / 1_000} s para descartar ` +
      'carga puntual del runner.\n',
  );

  await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));

  const second = await runLighthouse();
  if (second !== 0) {
    console.error('Lighthouse volvió a superar el presupuesto tras el reintento.');
  }
  process.exitCode = second;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await main();
}
