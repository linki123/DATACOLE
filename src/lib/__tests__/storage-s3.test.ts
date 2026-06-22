import { describe, expect, it, vi } from "vitest";
import { S3StorageProvider, type S3Like } from "@/lib/storage";

type FakeCmd = { constructor: { name: string }; input: Record<string, unknown> };

function fakeClient() {
  const calls: FakeCmd[] = [];
  const send = vi.fn(async (cmd: FakeCmd) => {
    calls.push(cmd);
    const name = cmd.constructor.name;
    if (name === "GetObjectCommand") {
      return { Body: { transformToByteArray: async () => new Uint8Array([1, 2, 3]) } };
    }
    if (name === "HeadObjectCommand") {
      if (String(cmd.input.Key).includes("missing")) throw new Error("NotFound");
      return {};
    }
    return {};
  });
  return { client: { send } as unknown as S3Like, calls, send };
}

describe("S3StorageProvider (cliente simulado)", () => {
  it("put usa PutObjectCommand con bucket/clave prefijada y tipo", async () => {
    const { client, calls } = fakeClient();
    const provider = new S3StorageProvider({ client, bucket: "mi-bucket", prefix: "uploads/" });
    await provider.put("abc.bin", Buffer.from("x"), "application/octet-stream");
    const cmd = calls.at(-1)!;
    expect(cmd.constructor.name).toBe("PutObjectCommand");
    expect(cmd.input.Bucket).toBe("mi-bucket");
    expect(cmd.input.Key).toBe("uploads/abc.bin");
    expect(cmd.input.ContentType).toBe("application/octet-stream");
  });

  it("get recupera el objeto por GetObject y devuelve un Buffer", async () => {
    const { client } = fakeClient();
    const provider = new S3StorageProvider({ client, bucket: "b", prefix: "" });
    const buf = await provider.get("abc.bin");
    expect(Buffer.isBuffer(buf)).toBe(true);
    expect([...buf]).toEqual([1, 2, 3]);
  });

  it("exists devuelve true/false según HeadObject", async () => {
    const { client } = fakeClient();
    const provider = new S3StorageProvider({ client, bucket: "b", prefix: "" });
    expect(await provider.exists("abc.bin")).toBe(true);
    expect(await provider.exists("missing.bin")).toBe(false);
  });

  it("rechaza claves con traversal o separadores", async () => {
    const { client } = fakeClient();
    const provider = new S3StorageProvider({ client, bucket: "b", prefix: "uploads/" });
    await expect(provider.put("../evil", Buffer.from("x"), "text/plain")).rejects.toThrow();
    await expect(provider.get("a/b")).rejects.toThrow();
  });
});
