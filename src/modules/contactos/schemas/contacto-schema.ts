import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max).optional();

// Correo y teléfono son opcionales; se validan solo si vienen.
export const contactoSchema = z.object({
  nombres: z.string().trim().min(1, "Los nombres son obligatorios.").max(120),
  apellidos: z.string().trim().min(1, "Los apellidos son obligatorios.").max(120),
  cargo: optionalText(120),
  telefono: z
    .string()
    .trim()
    .max(50)
    .regex(/^[0-9+()\-\s]{6,}$/, "Teléfono inválido.")
    .optional(),
  email: z.string().trim().toLowerCase().pipe(z.email("Correo inválido.")).optional(),
  tipoContactoId: z.string().trim().min(1).optional(),
  esPrincipal: z.coerce.boolean(),
  observaciones: optionalText(2000),
  activo: z.coerce.boolean(),
});
export type ContactoInput = z.infer<typeof contactoSchema>;
