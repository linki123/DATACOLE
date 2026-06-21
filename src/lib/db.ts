import type { PrismaClient } from "@/generated/prisma/client";

/**
 * Cliente Prisma o cliente de transacción. Los repositorios aceptan `DbClient`
 * para poder ejecutarse dentro de `prisma.$transaction` (donde reciben `tx`) o
 * con el cliente global. Se excluyen los métodos de nivel superior (`$...`).
 */
export type DbClient = Omit<PrismaClient, `$${string}`>;
