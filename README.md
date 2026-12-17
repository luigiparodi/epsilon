<div align="center">

# Epsilon

**Ingeniería de software y producto, sin ruido.**

Un blog personal, un portafolio de casos de estudio y su panel editorial.
Rápido por diseño, verificado en cada cambio y construido con IA como parte del equipo.

Por [Luigi Parodi](https://github.com/luigiparodi), AI engineer.

`Next.js` · `TypeScript` · `MongoDB Atlas` · `Vercel`

[Arquitectura](docs/architecture.md) · [Instalación](docs/setup.md) · [Calidad](docs/quality.md) · [Runbook](docs/runbook.md) · [v0.4.0](RELEASE.md)

</div>

<img src="docs/screenshots/home.webp" alt="Portada de Epsilon con la entrada destacada y las últimas publicaciones" width="100%">

## El producto

Un blog que se administra como un producto, no como una colección de páginas.

- **Lectura sin fricción.** HTML renderizado en el servidor; leer una entrada no exige JavaScript.
- **Portafolio con criterio.** Casos de estudio con rol, año, stack, resultados y enlaces en `/work`.
- **Descubrimiento.** Etiquetas, series por partes, contenido relacionado y búsqueda en el servidor; la búsqueda no usa JavaScript de cliente ni servicios externos.
- **Panel editorial.** Borradores, programación, publicación, archivo, etiquetas, series y moderación en un solo lugar.
- **Vistas previas privadas.** Enlaces con token, expiración y revocación para revisar sin publicar.
- **Comunidad.** Registro abierto, sesiones, comentarios y respuestas para miembros.
- **Métricas propias.** Contenido y conversación medidos en el servidor, sin analítica de terceros.
- **Cuentas completas.** Perfil, cambio de contraseña, cierre de sesiones y baja irreversible.
- **Operación incluida.** Salud del despliegue, sitemap, metadatos, Sentry opcional y runbook.

<p align="center">
  <img src="docs/screenshots/admin.webp" alt="Panel editorial de Epsilon" width="49%">
  <img src="docs/screenshots/metrics.webp" alt="Métricas internas de contenido y comunidad" width="49%">
</p>

## Arquitectura

Tres capas, una sola dirección: el navegador recibe HTML, Next.js orquesta las rutas y el dominio
decide; MongoDB guarda la verdad.

![Arquitectura de Epsilon](docs/screenshots/architecture.svg)

- **Server-first.** Server Components y Server Actions. Las islas de cliente se reservan para
  sesión, comentarios y acceso.
- **Dominio aislado.** `src/modules` concentra autenticación, contenido, comentarios y métricas.
  Las rutas solo orquestan.
- **Datos como frontera.** La autorización se evalúa en el servidor; los índices y las
  transacciones sostienen las reglas de negocio.
- **Contenido canónico.** Bloques JSON versionados. El HTML es un artefacto derivado.

El detalle de rutas, colecciones, sesiones, caché y seguridad está en
[Arquitectura](docs/architecture.md).

## Orquestación con IA

El proyecto se construyó con un flujo _spec-driven_: primero las reglas, después el código.

1. **Constitución.** Reglas verificables sobre contenido, rendimiento, SEO, accesibilidad y
   autorización.
2. **Decisiones de producto.** Cada elección queda registrada con su motivo y sus implicaciones.
3. **Spec, plan y tareas.** Cada funcionalidad define qué, por qué, cómo y qué unidades la
   verifican antes de implementarse.
4. **Agentes con contexto.** La implementación avanza en unidades pequeñas, con el repositorio y
   las reglas como contexto, y revisión humana en cada decisión.
5. **Verificación automática.** ESLint, TypeScript, Vitest, Playwright con axe, Lighthouse CI y
   `npm audit` cierran el ciclo.

Como AI engineer, mi trabajo fue diseñar el sistema de restricciones: qué se decide una vez, qué
se verifica solo y qué necesita criterio humano. La IA aceleró la ejecución; la arquitectura, el
producto y la calidad siguieron siendo decisiones del autor.

## Calidad

Los presupuestos son parte del contrato, no una intención.

| Métrica                | Límite                          |
| :--------------------- | :------------------------------ |
| Lighthouse Performance | ≥ 90                            |
| LCP                    | ≤ 2.0 s                         |
| CLS                    | ≤ 0.1                           |
| TBT                    | ≤ 200 ms                        |
| JavaScript inicial     | ≤ 150 KB gzip                   |
| Accesibilidad          | 0 violaciones graves o críticas |

El CI audita `/`, `/blog`, `/work`, `/tags/arquitectura`, `/series/construir-epsilon`, `/search`, el
detalle de una entrada, el de una parte de serie y el de un caso de estudio con throttling real de
red y CPU. La metodología y los comandos están en [Calidad y presupuestos](docs/quality.md).

## Empezar

```bash
git clone https://github.com/luigiparodi/epsilon.git
cd epsilon
npm install
cp .env.example .env   # completar MONGODB_URI, ADMIN_EMAIL y ADMIN_PASSWORD
npm run db:seed
npm run dev
```

El blog queda en `http://localhost:3000`, el portafolio en `/work` y el panel en `/admin/login`.
Las etiquetas y las series publicadas se descubren en `/tags/[slug]` y `/series/[slug]`, y la
búsqueda en `/search`. La configuración de Atlas, las variables de entorno y el despliegue están en
[Instalación y despliegue](docs/setup.md).

## Documentación

| Documento                                 | Contenido                                                    |
| :---------------------------------------- | :----------------------------------------------------------- |
| [Arquitectura](docs/architecture.md)      | Capas, rutas, portafolio, datos, sesiones y decisiones técnicas |
| [Instalación y despliegue](docs/setup.md) | Requisitos, Atlas, variables, semilla, Vercel y VPS          |
| [Calidad](docs/quality.md)                | Presupuestos, Lighthouse CI y metodología de medición        |
| [Runbook](docs/runbook.md)                | Despliegue, reversión, migración fallida y credenciales      |
| [Release](RELEASE.md)                     | Notas de la versión actual                                   |
| [Changelog](CHANGELOG.md)                 | Historial de cambios                                         |

## Licencia

Distribuido bajo la licencia **MIT**. Consulta [LICENSE](LICENSE).

Copyright (c) 2026 Luigi Parodi.
