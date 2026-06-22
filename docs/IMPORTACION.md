# Importación masiva de colegios

Permite crear (y opcionalmente actualizar) colegios desde un archivo **CSV** o **XLSX**, asignando su
asesor en la misma operación. Cada colegio nuevo recibe automáticamente su **plan de recuperación** con
las inducciones y tareas oficiales vigentes.

- **Ruta**: `/colegios/importar`
- **Permiso**: `colegios.importar` (jefatura/administración).
- **Flujo**: subir archivo → validar → **vista previa** → confirmar → importar → **resultado descargable**.
- El archivo **no se almacena**: se procesa en memoria. Se audita el resumen de la importación.

## Plantilla

Descárgala desde la página (XLSX o CSV). Columnas (la cabecera admite acentos y algunos sinónimos):

| Columna | Obligatoria | Descripción |
|---|---|---|
| `codigo` | No (recomendada) | Identificador institucional **estable y único**. Clave de idempotencia. |
| `nombre` | **Sí** | Nombre del colegio. |
| `ciudad` | No | Ciudad. |
| `distrito` | No | Distrito (acepta el alias `direccion`). |
| `telefono` | No | Teléfono. |
| `email` | No | Correo (formato válido). Alias: `correo`. |
| `url` | No | URL de instancia (formato válido). |
| `estado` | No | **Código** del estado operativo (p. ej. `ACTIVO`). Si no existe, se importa sin estado (advertencia). |
| `activo` | No | `si/no`, `true/false`, `1/0` (por defecto activo). |
| `asesor` | No | **username o correo** del asesor a asignar. |
| `contacto` | No | Contacto principal. |
| `observaciones` | No | Observaciones. |

> No existe un campo de «dirección» (calle) separado en el modelo; use `distrito` u `observaciones`.

## Estrategia de duplicados (idempotencia)

La identidad se determina por `codigo`. Al detectar un colegio existente con ese código, según la opción:

- **Rechazar**: la fila se marca como **error** (no se sobrescribe nada).
- **Omitir**: la fila se **omite**.
- **Actualizar**: actualiza **solo campos permitidos** del colegio (nombre, ciudad, distrito, teléfono,
  correo, URL, estado, observaciones, contacto). **Nunca** toca progreso, diagnósticos, planes,
  asignaciones ni históricos. En modo actualizar **no se cambia la asignación** de asesor.

Además: un `codigo` repetido **dentro del mismo archivo** marca la segunda fila como error. Reimportar
el mismo archivo no produce duplicados.

## Asesor

Se resuelve por `username` o `correo`. Debe **existir**, estar **activo**, tener **rol de asesor**, un
**perfil activo** y no superar su **máximo de colegios** (`maxColegios`, por defecto 50). No se duplica
una asignación activa. Si el asesor no es válido (o superaría el límite), la fila es **error**.

## Modos de importación

- **Parcial** (por defecto): importa las filas válidas y reporta las fallidas. Cada fila es
  transaccional (colegio + plan + asignación atómicos): una fila inválida **no deja datos parciales** ni
  detiene a las demás.
- **Todo o nada**: si alguna fila tiene errores, **no se importa ninguna** (rollback total).

## Resultado

Al finalizar se muestran: total procesado, creados, actualizados, omitidos, fallidos, asignaciones y
planes creados, y el detalle por fila (estado y mensaje). Puedes **descargar el resultado en CSV**.

## Seguridad

- Límites: tamaño máximo 2 MiB y 1000 filas; validación de extensión y MIME.
- Las fórmulas de las celdas **no se ejecutan** (se leen como texto); la plantilla generada neutraliza
  fórmulas. No se ejecutan macros, no se confía en el nombre del archivo ni en rutas arbitrarias.
- La autorización se verifica en el servidor; los errores no exponen detalles internos.

## Errores comunes

- *"Formato no soportado"*: usa `.csv` o `.xlsx`.
- *"El nombre es obligatorio"*: completa la columna `nombre`.
- *"Estado … no existe"*: usa un **código** de estado válido (ver Configuración › Estados de colegio) o
  deja la columna vacía.
- *"Asesor … no encontrado / inactivo / no tiene rol de asesor"*: revisa el `username`/`correo` y que el
  usuario sea un asesor activo con perfil.
- *"… superaría su máximo de N colegios"*: el asesor llegó a su límite; asigna a otro o aumenta su
  `maxColegios`.
