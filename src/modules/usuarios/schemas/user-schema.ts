import { z } from "zod";

const username = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "El usuario debe tener al menos 3 caracteres.")
  .max(50, "El usuario es demasiado largo.")
  .regex(/^[a-z0-9._-]+$/, "Solo minúsculas, números y . _ -");

const password = z.string().min(12, "La contraseña debe tener al menos 12 caracteres.");

const name = z.string().trim().min(1, "El nombre es obligatorio.").max(120);

export const createUserSchema = z.object({
  username,
  name,
  email: z.string().trim().toLowerCase().pipe(z.email("Correo inválido.")).optional(),
  roleCode: z.string().trim().min(1, "El rol es obligatorio."),
  password,
});

export const updateUserSchema = z.object({
  name,
  email: z.string().trim().toLowerCase().pipe(z.email("Correo inválido.")).optional(),
});

export const assignRoleSchema = z.object({
  roleCode: z.string().trim().min(1, "El rol es obligatorio."),
});

export const resetPasswordSchema = z.object({
  password,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Ingresa tu contraseña actual."),
    newPassword: password,
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "La nueva contraseña debe ser distinta de la actual.",
    path: ["newPassword"],
  });

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type AssignRoleInput = z.infer<typeof assignRoleSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
