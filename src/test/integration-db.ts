import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Harness de pruebas de integración. Protección obligatoria: solo opera contra
 * una base llamada EXACTAMENTE `sistema_colegios_test`. Aborta si el nombre no
 * coincide y nunca limpia nada si `TEST_DATABASE_URL` falta.
 */
export const TEST_DB_NAME = "sistema_colegios_test";

const url = process.env.TEST_DATABASE_URL;
export const hasTestDb = Boolean(url);

function dbNameFrom(connectionString: string): string | undefined {
  return connectionString.match(/\/([^/?]+)(?:\?|$)/)?.[1];
}

function assertTestDb(connectionString: string | undefined): asserts connectionString is string {
  if (!connectionString) {
    throw new Error("TEST_DATABASE_URL no está definida; no se ejecuta ninguna limpieza.");
  }
  const name = dbNameFrom(connectionString);
  if (name !== TEST_DB_NAME) {
    throw new Error(
      `Protección: TEST_DATABASE_URL no apunta a "${TEST_DB_NAME}" (detectado: "${name ?? "?"}"). Operación abortada.`,
    );
  }
}

let client: PrismaClient | null = null;

export function getTestPrisma(): PrismaClient {
  assertTestDb(url);
  if (!client) {
    client = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  }
  return client;
}

/** Limpia las tablas del esquema (solo en la base de pruebas verificada). */
export async function truncateAll(): Promise<void> {
  assertTestDb(url);
  const db = getTestPrisma();
  await db.$executeRawUnsafe(
    'TRUNCATE TABLE ' +
      '"ActividadInduccion","ActividadAsignacion","ActividadPendiente","ConfiguracionCumplimiento",' +
      '"DiagnosticoEvolucionLog","DiagnosticoVigenteDetalle","DiagnosticoVigente","CriterioEvolucionRegla","CriterioInduccionVinculo",' +
      '"ImportacionUsoError","ImportacionUsoModulo","UsoModuloPeriodo","ConfiguracionUsoModulo",' +
      '"EntregableRevision","Entregable",' +
      '"MetaPeriodoSnapshot","Meta","ReunionReprogramacion",' +
      '"RateLimit","ConfiguracionSemaforo",' +
      '"AlertaDestinatario","Alerta","ReglaAlerta","JobExecution","JobLock",' +
      '"Acuerdo","ReunionInduccion","ReunionContacto","ReunionUsuario","Reunion","Contacto","TipoContacto","ModalidadReunion","Prioridad",' +
      '"ReporteInduccion","EvidenciaPlan","TareaPlan","PlanInduccion","PlanRecuperacion",' +
      '"RevisionColegio","DiagnosticoDetalle","Diagnostico",' +
      '"TareaInduccion","Induccion","EstadoTarea",' +
      '"CriterioDiagnostico","ModuloDiagnostico","Calificacion","RangoSalud",' +
      '"AuditLog","AsignacionColegio","Colegio","EstadoColegio","AsesorProfile","User","RolePermission","Permission","Role" ' +
      'RESTART IDENTITY CASCADE;',
  );
}

export async function disconnectTestPrisma(): Promise<void> {
  if (client) {
    await client.$disconnect();
    client = null;
  }
}
