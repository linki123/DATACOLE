import { describe, expect, it, vi } from "vitest";
import { recordAudit } from "@/modules/auditoria/services/audit-service";
import type { DbClient } from "@/lib/db";

function fakeDb() {
  const create = vi.fn().mockResolvedValue(undefined);
  const db = { auditLog: { create } } as unknown as DbClient;
  return { db, create };
}

describe("recordAudit", () => {
  it("escribe en auditLog dentro del cliente recibido", async () => {
    const { db, create } = fakeDb();
    await recordAudit(db, { action: "INSERT", entity: "User", entityId: "u1", after: { name: "Ana" } });
    expect(create).toHaveBeenCalledTimes(1);
    const arg = create.mock.calls[0][0];
    expect(arg.data.entity).toBe("User");
    expect(arg.data.afterJson).toEqual({ name: "Ana" });
  });

  it("redacta claves sensibles en los snapshots", async () => {
    const { db, create } = fakeDb();
    await recordAudit(db, {
      action: "UPDATE",
      entity: "User",
      entityId: "u1",
      before: { name: "Ana", passwordHash: "x", token: "y", secret: "z", password: "p" },
      after: { name: "Ana", passwordUpdated: true },
    });
    const data = create.mock.calls[0][0].data;
    expect(data.beforeJson).toEqual({
      name: "Ana",
      passwordHash: "[REDACTED]",
      token: "[REDACTED]",
      secret: "[REDACTED]",
      password: "[REDACTED]",
    });
    expect(data.afterJson).toEqual({ name: "Ana", passwordUpdated: true });
  });
});
