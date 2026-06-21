import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcrypt";
import { verifyCredentials } from "@/modules/usuarios/services/auth-service";
import {
  findByUsernameForAuth,
  type AuthUserRecord,
} from "@/modules/usuarios/repositories/user-repository";

vi.mock("@/modules/usuarios/repositories/user-repository", () => ({
  findByUsernameForAuth: vi.fn(),
}));
vi.mock("bcrypt", () => ({ default: { compare: vi.fn() } }));

const mockedFind = vi.mocked(findByUsernameForAuth);
const mockedCompare = vi.mocked(bcrypt.compare);

function record(overrides: Partial<AuthUserRecord> = {}): AuthUserRecord {
  return {
    id: "u1",
    username: "alexis",
    name: "Alexis",
    passwordHash: "hash",
    isActive: true,
    deletedAt: null,
    roleId: "r1",
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("verifyCredentials", () => {
  it("devuelve null si el usuario no existe", async () => {
    mockedFind.mockResolvedValue(null);
    expect(await verifyCredentials("alexis", "secret")).toBeNull();
  });

  it("devuelve null con contraseña inválida", async () => {
    mockedFind.mockResolvedValue(record());
    mockedCompare.mockResolvedValue(false as never);
    expect(await verifyCredentials("alexis", "wrong")).toBeNull();
  });

  it("devuelve null si el usuario está inactivo", async () => {
    mockedFind.mockResolvedValue(record({ isActive: false }));
    expect(await verifyCredentials("alexis", "secret")).toBeNull();
    expect(mockedCompare).not.toHaveBeenCalled();
  });

  it("devuelve null si el usuario está eliminado lógicamente", async () => {
    mockedFind.mockResolvedValue(record({ deletedAt: new Date() }));
    expect(await verifyCredentials("alexis", "secret")).toBeNull();
    expect(mockedCompare).not.toHaveBeenCalled();
  });

  it("normaliza el username y devuelve el usuario con credenciales válidas", async () => {
    mockedFind.mockResolvedValue(record());
    mockedCompare.mockResolvedValue(true as never);
    const result = await verifyCredentials("  Alexis  ", "secret");
    expect(mockedFind).toHaveBeenCalledWith("alexis");
    expect(result).toEqual({ id: "u1", username: "alexis", name: "Alexis", roleId: "r1" });
  });
});
