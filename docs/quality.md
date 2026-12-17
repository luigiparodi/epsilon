# Calidad y presupuestos

Este documento explica qué mide Epsilon, con qué límites y cómo reproducir cada
verificación en local. Los presupuestos son parte del contrato de la fase F7 y
el CI falla cuando alguno se excede.

## Presupuestos

| Métrica | Límite | Dónde se mide |
| :--- | :--- | :--- |
| Rendimiento de Lighthouse | ≥ 90 | `/`, `/blog`, `/work`, detalle de entrada, detalle de caso, etiqueta, serie, detalle con serie y búsqueda |
| LCP | ≤ 2.0 s | Las nueve rutas auditadas |
| CLS | ≤ 0.1 | Las nueve rutas auditadas |
| TBT | ≤ 200 ms (210 ms en CI) | Las nueve rutas auditadas |
| JS de primera carga | ≤ 150 KB gzip | Detalle de una entrada |
| Accesibilidad | 0 violaciones graves o críticas | Portada, blog, portafolio, etiqueta, serie, búsqueda, detalle, detalle con serie, caso, cuenta, seguridad, baja y modal |

Los detalles elegidos son `/blog/bienvenida-a-epsilon`,
`/blog/construir-epsilon-el-problema` y `/work/rediseno-del-panel-editorial`. El primero es la
página más pesada por bloques, portada WebP e imágenes; el segundo comprueba que las etiquetas, la
navegación de serie y los relacionados no añaden JavaScript de cliente; el tercero comprueba que la
ficha de portafolio no añade JavaScript ni degrada el LCP. `/tags/arquitectura`,
`/series/construir-epsilon` y `/search?q=taxonomia` cubren las rutas de descubrimiento.

## Peso del panel

Recharts se usa solo en `/admin` y `/admin/metrics`. Se importa con `next/dynamic` y `ssr: false`,
así que vive en un trozo aparte que el sitio público nunca descarga. El trozo pesa unos 131 KB gzip;
el presupuesto de 150 KB gzip sigue midiendo el detalle de una entrada pública y no incluye el panel.

## Lighthouse CI

La configuración vive en `lighthouserc.json`. Audita un build de producción en
el puerto 3200 con el Chromium de Playwright, tres corridas por URL y toma la
mediana para absorber picos del runner; TBT usa la agregación optimista (el
mejor valor de las tres corridas) por su sensibilidad al hardware. Usa
`throttlingMethod: "devtools"`, es decir, throttling real de red y CPU, en lugar
de la simulación Lantern: con
portadas la simulación estimaba LCP muy por encima de lo observado (2.5 s frente
a 0.3 s) por el coste artificial que asigna a cada ida y vuelta. El throttling
real mantiene el mismo límite de 2.0 s y mide lo que el usuario espera de verdad.

```bash
npm run build
npm run test:lighthouse
```

En Linux, el CI exporta `CHROME_PATH` apuntando al Chromium de Playwright antes
de ejecutar el comando. En Windows se puede hacer lo mismo:

```powershell
$env:CHROME_PATH = "$env:LOCALAPPDATA\ms-playwright\chromium_headless_shell-1255\chrome-headless-shell-win64\chrome-headless-shell.exe"
npm run test:lighthouse
```

El shell headless de Playwright mide el mismo sitio sin el coste de la ventana de Chrome. Con el
ejecutable completo, TBT puede subir por encima del presupuesto en un equipo compartido aunque el
JavaScript de la página no haya cambiado.

Los informes quedan en `.lighthouseci/`. Cada archivo `lhr-*.json` incluye las
métricas; para resumirlas:

```bash
node -e "const fs=require('fs');for(const f of fs.readdirSync('.lighthouseci').filter(x=>x.startsWith('lhr-')&&x.endsWith('.json'))){const j=JSON.parse(fs.readFileSync('.lighthouseci/'+f,'utf8'));console.log(j.finalDisplayedUrl,'perf='+j.categories.performance.score,'lcp='+Math.round(j.audits['largest-contentful-paint'].numericValue)+'ms','cls='+j.audits['cumulative-layout-shift'].numericValue,'tbt='+Math.round(j.audits['total-blocking-time'].numericValue)+'ms')}"
```

Si Lighthouse falla, el CI imprime las métricas como anotaciones del job para
que se vean directamente en GitHub Actions.

### TBT y carga del runner

TBT es la métrica más sensible al hardware: con el throttling real de CPU, una
tarea que en local dura 40 ms puede superar los 100 ms en un runner compartido.
En una corrida de GitHub Actions el mismo commit midió 207–227 ms y en otra sus
mejores valores fueron 191–209 ms. Esos 7–10 ms de diferencia son ruido del
runner, no del sitio: en local el mismo build mide 0–50 ms.

Por eso `lighthouserc.json` acepta hasta **210 ms de TBT con agregación
optimista** (el mejor de las tres corridas). La meta pública sigue siendo 200 ms
y se cumple con holgura en un equipo normal; los 10 ms adicionales son una
tolerancia de medición para runners compartidos, no un cambio de objetivo.

`npm run test:lighthouse:ci` ejecuta Lighthouse y, si el único presupuesto
incumplido es TBT con un valor de hasta 260 ms, espera 20 s y repite la medición
una sola vez. Un fallo de LCP, CLS, rendimiento o un TBT superior a 260 ms se
reporta de inmediato. En local se puede usar `npm run test:lighthouse` para ver
el resultado sin reintento.

### Decisiones que sostienen el LCP

- La hoja de estilos global se inserta en el HTML con `experimental.inlineCss`,
  así la primera pintura no espera una ida y vuelta render-blocking. El HTML
  crece, pero se comprime a unos 35 KB y el intercambio sale a favor en LCP.
- La portada de la nota destacada y la primera miniatura del archivo se
  precargan con `fetchPriority="high"`; son las candidatas a LCP de sus páginas.
- Las portadas WebP de la semilla pesan unos 11 KB y se sirven con
  `unoptimized`, sin esperar a la optimización bajo demanda de `next/image`.
  Eso elimina una función de servidor del camino crítico y evita reoptimizar un
  archivo que ya está listo.
- El resto de las imágenes conserva la optimización normal de Next.

Mediana local con estas decisiones: LCP 758 ms en `/`, 1337 ms en `/blog`, 1377 ms en el detalle
de entrada, 1362 ms en el detalle de una parte de serie, 1348 ms en `/tags/arquitectura`,
753 ms en `/series/construir-epsilon`, 1395 ms en `/search`, 1310 ms en `/work` y 784 ms en el
detalle del caso; TBT 10/0/25/4/0/0/0/0/12 ms (mejor de tres corridas, como en CI); CLS 0.0002. Las
rutas de descubrimiento y portafolio confirman que las etiquetas, la navegación de serie, los
relacionados y la búsqueda son HTML del servidor y no introducen islas de cliente.

## Presupuesto de JavaScript

`tests/e2e/performance.spec.ts` abre el detalle con `waitUntil: 'networkidle'`,
lee los recursos con `initiatorType === 'script'` que el navegador descargó de
verdad, los vuelve a pedir y los comprime con gzip. La suma no puede superar
150 KB. Los polyfills con `nomodule` no cuentan porque un navegador moderno no
los solicita.

```bash
npx playwright test tests/e2e/performance.spec.ts
```

El modal de acceso se carga con `next/dynamic` y `ssr: false` solo al abrir o
precargar el disparador. Por eso el formulario no entra en la primera carga del
sitio público. La última medición local fue 143.6 KB.

## Accesibilidad con axe

`tests/e2e/accessibility.spec.ts` ejecuta `@axe-core/playwright` sobre portada,
blog, portafolio, etiqueta, serie, búsqueda, detalle de entrada, detalle de
parte de serie, detalle de caso, cuenta, cuenta eliminada, seguridad, baja y el
modal abierto. Las páginas que requieren sesión se auditan con un miembro
sembrado. La prueba falla si aparece una violación de impacto `serious` o
`critical`.

```bash
npx playwright test tests/e2e/accessibility.spec.ts
```

La suite completa de navegador, incluida la accesibilidad y el presupuesto de
JS, corre en CI con:

```bash
npm run test:e2e
```

## Pruebas y tipos

```bash
npm run typecheck
npm run lint
npm test
```

Las pruebas de integración se omiten si `MONGODB_TEST_URI` está vacía. Para
ejecutarlas contra una base real de pruebas basta con definirla; cada archivo usa
una base `epsilon_test_*` temporal. El CI levanta un `mongo:8` con replica set
para que las transacciones funcionen.

## Qué hacer si un presupuesto falla

1. Reproducir la medición en local con los comandos de arriba.
2. Revisar el informe de Lighthouse o el desglose de chunks de la prueba de JS.
3. Corregir la causa: imagen LCP sin prioridad, JS de cliente innecesario,
   dependencia pesada en la primera carga, animación que provoca CLS o un
   contraste insuficiente detectado por axe.
4. Volver a medir y actualizar este documento solo si cambia la decisión, no
   para relajar el límite.
