import { describe, expect, it, vi } from "vitest";
import { prepararArchivo, subirEvidenciaCore, type ArchivoEntrada } from "@/modules/evidencias/upload-core";
import type { StorageProvider } from "@/lib/storage";

function fakeStorage(): StorageProvider {
  return {
    put: vi.fn().mockResolvedValue(undefined),
    get: vi.fn().mockResolvedValue(Buffer.from("x")),
    delete: vi.fn().mockResolvedValue(undefined),
    exists: vi.fn().mockResolvedValue(true),
  };
}

const validFile: ArchivoEntrada = {
  nombre: "evidencia.pdf",
  tipoMime: "application/pdf",
  tamanoBytes: 1234,
  buffer: Buffer.from("contenido"),
};

describe("prepararArchivo", () => {
  it("acepta un PDF válido y devuelve nombre saneado y extensión", () => {
    expect(prepararArchivo(validFile)).toEqual({ safeNombre: "evidencia.pdf", ext: ".pdf" });
  });
  it("rechaza un MIME no permitido", () => {
    expect(() => prepararArchivo({ ...validFile, tipoMime: "application/zip", nombre: "x.zip" })).toThrow();
  });
  it("rechaza una extensión que no coincide con el MIME", () => {
    expect(() => prepararArchivo({ ...validFile, nombre: "malicioso.exe" })).toThrow();
  });
  it("rechaza un archivo vacío", () => {
    expect(() => prepararArchivo({ ...validFile, tamanoBytes: 0, buffer: Buffer.alloc(0) })).toThrow();
  });
});

describe("subirEvidenciaCore (compensación)", () => {
  it("persiste y NO borra el archivo cuando la BD responde bien", async () => {
    const storage = fakeStorage();
    const persistir = vi.fn().mockResolvedValue({ id: "ev1" });
    const res = await subirEvidenciaCore(storage, persistir, validFile);
    expect(res.id).toBe("ev1");
    expect(storage.put).toHaveBeenCalledTimes(1);
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it("borra el archivo recién guardado si falla la persistencia de metadatos", async () => {
    const storage = fakeStorage();
    const persistir = vi.fn().mockRejectedValue(new Error("db fail"));
    await expect(subirEvidenciaCore(storage, persistir, validFile)).rejects.toThrow();
    expect(storage.put).toHaveBeenCalledTimes(1);
    expect(storage.delete).toHaveBeenCalledTimes(1);
  });

  it("no guarda binario alguno si la validación falla", async () => {
    const storage = fakeStorage();
    const persistir = vi.fn();
    await expect(
      subirEvidenciaCore(storage, persistir, { ...validFile, tipoMime: "text/plain", nombre: "x.txt" }),
    ).rejects.toThrow();
    expect(storage.put).not.toHaveBeenCalled();
    expect(persistir).not.toHaveBeenCalled();
  });
});
