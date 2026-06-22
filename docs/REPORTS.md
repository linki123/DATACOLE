# Guía de reportes

Exportaciones en **PDF** (pdfkit) y **Excel/XLSX** (exceljs), generadas en memoria/streaming (no se
escriben en disco). Acceso: permiso `reportes.exportar`; pantalla `/reportes`.

## Reportes disponibles

| Tipo | Contenido |
|---|---|
| **Colegios** | Datos generales, asesor actual, ciudad/estado, último diagnóstico, plan activo + progreso, tickets abiertos, alertas activas. |
| **Diagnósticos** | Resumen (colegio, fecha, nivel, %, nº criterios) + detalle por criterio (módulo, criterio, respuesta, valor) **desde los snapshots inmutables**. |
| **Recuperación** | Planes (origen, estado, progreso, inducciones, fechas, responsable), tareas (estado/avance/próxima/responsable) y evidencias como **metadatos + enlace protegido** (sin incrustar archivos). |
| **CRM** | Contactos, reuniones y acuerdos con responsables, fechas y estados. |
| **Tickets y SLA** | Ticket, colegio, categoría, prioridad, responsable, estado, 1.ª respuesta y resolución con su cumplimiento de SLA, e historial resumido (nº de eventos). |
| **Ejecutivo** | Indicadores del dashboard, distribución de salud, tickets por estado, colegios por estado y carga por asesor. |

## Reglas

- **Mismos filtros y alcance del dashboard**: fechas (periodo), y para usuarios globales asesor /
  ciudad / estado. La resolución de alcance se **reutiliza** del dashboard (no se duplican cálculos);
  un asesor solo exporta sus colegios y los filtros **no amplían** el alcance.
- **Autorización en servidor** (`reportes.exportar`) en el Route Handler `/api/reportes/[tipo]`
  (runtime Node.js).
- **Límite de filas**: `REPORTES_MAX_FILAS` (def. 5000). Si una exportación lo excede, se **rechaza**
  con un mensaje pidiendo reducir los filtros (no se trunca en silencio ni se carga sin límite).
- **Seguridad Excel**: las celdas de texto que empiezan por `= + - @` (o control inicial), considerando
  espacios iniciales, se neutralizan con un apóstrofo. exceljs escribe cadenas como texto.
- **Archivos**: nombre seguro fijado por el servidor (`reporte_<tipo>_<fecha>.pdf|xlsx`), `Content-Type`
  correcto, `Content-Disposition` saneado. Sin datos personales innecesarios; las evidencias son solo
  metadatos + enlace protegido.
- **Auditoría**: la exportación se registra **después** de generar el archivo con éxito (no se audita
  una exportación si la generación falla).
- **Rendimiento**: consultas acotadas por alcance y límite; nombres de responsables resueltos en lote
  (sin N+1).

## Uso

1. Entra en `/reportes`, ajusta los filtros y pulsa «Aplicar filtros».
2. En cada tarjeta de reporte, descarga en **PDF** o **Excel**.

> El PDF puede truncar columnas muy anchas (formato de página); el **Excel es la versión completa**.
