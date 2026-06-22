# MCP para desarrollo (revisión asistida del sistema)

> Solo **desarrollo/pruebas**. MCP y Playwright **no** son dependencias de producción ni se ejecutan
> en producción. Nunca se exponen contraseñas reales, cookies de producción, tokens ni secretos.

## Qué es

Configuración de [Model Context Protocol](https://modelcontextprotocol.io) para que Claude Code pueda
**ejecutar el sistema en un navegador** y revisarlo: navegar entre módulos, observar errores de
consola y solicitudes fallidas, validar formularios, probar permisos por rol, detectar botones que no
funcionan y comprobar el diseño responsive.

Se usa el servidor oficial **Playwright MCP de Microsoft** (`@playwright/mcp`).

## Configuración

El proyecto incluye `.mcp.json` (en la raíz, versionado, sin secretos):

```json
{
  "mcpServers": {
    "playwright": { "command": "npx", "args": ["-y", "@playwright/mcp@latest", "--isolated"] }
  }
}
```

- Se obtiene **bajo demanda con `npx`**: no se añade a `package.json` ni al bundle de producción.
- `--isolated`: cada sesión arranca con un perfil de navegador limpio (sin estado persistente).
- Claude Code pedirá **aprobar** el servidor la primera vez (los servidores MCP no se habilitan solos).
- Revisa la documentación oficial de Claude Code sobre MCP antes de cambiar esta configuración. No
  agregues servidores MCP desconocidos o no confiables.

## Requisitos para una sesión de revisión

1. Levantar la app en desarrollo: `npm run dev` (en `http://localhost:3000`).
2. Disponer de un **usuario de pruebas** (nunca credenciales reales). Opciones:
   - Crear un admin de pruebas con `npm run create:admin` apuntando a una base de **desarrollo/pruebas**.
   - Para E2E, usar la base dedicada `sistema_colegios_e2e` y `E2E_ADMIN_USERNAME` / `E2E_ADMIN_PASSWORD`.
3. No pegar contraseñas en el chat: usar variables de entorno locales.

## Flujos críticos a comprobar

login · dashboard · colegios · creación de colegio · **importación masiva** · asignación de asesor ·
recuperación · **cambio entre inducciones sin volver arriba (scroll)** · reporte de inducción · tickets ·
**autoasignación** de tickets · permisos por rol · alertas · configuración · **vista móvil**.

## Cuando el navegador encuentra un problema

1. Registrar la **ruta** y la **acción** ejecutada.
2. Recoger el **mensaje de consola** y la **respuesta HTTP** relevante.
3. Identificar el **componente, servicio o Route Handler** responsable.
4. Corregir, **repetir la prueba** y, si el error puede regresar, **añadir una prueba automatizada**
   (unitaria/integración en Vitest o un spec de Playwright en `e2e/`).

No se corrigen errores ocultando warnings. Diferenciar: funcionales · de permisos · de renderizado ·
de red · de rendimiento · visuales · de accesibilidad.

## Pruebas automatizadas relacionadas

- E2E con Playwright (`npm run test:e2e`) sobre `e2e/` y la base `sistema_colegios_e2e` (protegida).
- Unitarias e integración: `npm run test` y `npm run test:integration`.
