import { z } from "zod";

// Username normalizado (trim + minúsculas) antes de validar.
export const loginSchema = z.object({
  username: z.string().trim().toLowerCase().min(3, "El usuario es obligatorio."),
  password: z.string().min(1, "La contraseña es obligatoria."),
});

export type LoginInput = z.infer<typeof loginSchema>;
