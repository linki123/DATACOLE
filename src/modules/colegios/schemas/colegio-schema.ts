import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max).optional();

// Schema único para creación y edición (la edición reemplaza todos los campos).
export const colegioSchema = z.object({
  // Identificador institucional estable (clave de idempotencia para la importación).
  codigo: z.string().trim().min(1).max(50).optional(),
  nombre: z.string().trim().min(1, "El nombre es obligatorio.").max(200),
  urlInstancia: z.string().trim().url("URL inválida.").optional(),
  estadoId: z.string().trim().min(1).optional(),
  contactoPrincipal: optionalText(200),
  telefono: optionalText(50),
  email: z.string().trim().toLowerCase().pipe(z.email("Correo inválido.")).optional(),
  ciudad: optionalText(120),
  distrito: optionalText(120),
  observaciones: optionalText(2000),
});

export type ColegioInput = z.infer<typeof colegioSchema>;
