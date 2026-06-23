# Sistema de diseño DATACOLE

Modernización visual del sistema (UX/UI y frontend). **No** cambia reglas de negocio, permisos,
seguridad, cálculos, base de datos, servicios, repositorios ni Server Actions.

## Identidad y paleta

Tokens definidos en `src/app/globals.css` (Tailwind v4, `@theme`). Fuente única de color: no se
repiten valores arbitrarios por componente.

| Rol | Token / utilidades | Uso |
|---|---|---|
| Azul petróleo (marca, estructural) | `brand-50…900` | Barra lateral, login, encabezados de marca |
| Turquesa (primario, acción/info) | `primary-50…900` | Botón primario, KPIs, foco, enlaces |
| Naranja (acento) | `accent-400/500/600` | Acentos puntuales, badges de novedad |
| Verde | `emerald-*` | Éxito, completado, saludable |
| Ámbar | `amber-*` | Advertencia, próximo, en progreso |
| Rojo | `red-*` | Error, vencido, crítico, destructivo |
| Superficies | `bg-surface`, `bg-surface-muted`, `bg-background` | Tarjetas y fondo de app |
| Bordes / texto | `border-app-border`, `text-foreground`, `text-muted` | Contenedores y jerarquía de texto |
| Sombras | `shadow-card`, `shadow-pop` | Tarjetas y elementos emergentes |
| Radios / transición | `--radius*`, `--transition*` | Consistencia de formas y animación |

Clase utilitaria `surface-card` (fondo + borde + radio + sombra) y `focus-ring` (anillo de foco
accesible con color primario). Animaciones suaves: `animate-fade-in`, `animate-slide-in` (150–200 ms) y
`datacole-shimmer` (skeletons). Todo respeta `prefers-reduced-motion` (regla global en `globals.css`).

## Componentes compartidos (`src/components/ui` y `layout`)

- **Navegación**: `AppChrome` (barra lateral colapsable + drawer móvil + topbar, identidad DATACOLE,
  usuario/rol/logout), `nav-items` (grupos por permisos, **solo datos serializables `iconKey`**).
- **Estructura**: `PageHeader`, `SectionCard`, `Breadcrumbs`, `ActionCard`.
- **Datos**: `StatCard` (KPI con tono semántico + icono + enlace), `DataTable`, `Pagination`,
  `ProgressStatus`, `StatusBadge`, `DeadlineBadge`, `InduccionEstadoBadge`.
- **Acción/feedback**: `Button` (`primary/secondary/danger/ghost/accent`), `SubmitButton`,
  `ConfirmSubmit`, `Alert`, **`Toast`** (`ToastProvider`/`useToast`, montado app-wide en `AppChrome`).
- **Estados**: `EmptyState`, `ErrorState`, `LoadingState`, `NotFoundState`, `AccessDenied`,
  **`Skeleton`/`SkeletonTable`**.
- **Formularios**: `FormField` (+ `fieldControlClass`).
- **Interacción**: **`Tabs`** (accesible, teclado), `ConfigTabs`.

Color semántico centralizado en `src/lib/ui/tono.ts` (`TONO_SOFT/TEXT/BORDER/PILL`); `azul` = turquesa
de marca.

## Patrones

- **Encabezado de página**: `PageHeader` con título + descripción + acción principal (primario) y
  secundarias (secondary). Ej.: Colegios, Dashboard, Configuración.
- **Tablas**: en escritorio `DataTable`; en móvil se recomienda transformar a tarjetas
  (`MobileDataCard`, pendiente de extender a todas las tablas). Filtros en `SectionCard`/barra compacta.
- **Formularios**: agrupar en secciones; una columna en móvil; etiquetas visibles; errores junto al
  campo; no recargar ni perder la sección al guardar; botón deshabilitado mientras procesa.
- **Gráficos (Recharts)**: contenedor con **altura explícita + `min-w-0`**, `ResponsiveContainer 100%`,
  **guarda de datos vacíos** (no renderiza el gráfico sin datos → sin avisos de tamaño negativo),
  leyenda/tooltip y **alternativa textual** accesible. Paleta de marca.

## Accesibilidad

Contraste suficiente, foco visible (`focus-ring`), navegación por teclado (sidebar, tabs), `aria-*` en
controles, iconos con `aria-hidden` + texto/`aria-label`, no depender solo del color (texto + icono +
%), `aria-live` en toasts, soporte de reducción de movimiento.

## Rendimiento

Server Components por defecto; Client Components solo para interacción (sidebar, tabs, toasts, drawers,
gráficos). Los grupos de navegación se calculan en servidor (permisos) y se pasan como datos
serializables.

## Limitaciones / pendientes

La QA visual con navegador (MCP/Playwright) requiere entorno con navegador + `npm run dev`; aquí se
dejó preparada (specs E2E existentes). El rediseño profundo de algunas pantallas (tickets, alertas y
formularios largos) y la transformación tabla→tarjeta en móvil en todos los listados son extensiones
naturales sobre estos componentes.
