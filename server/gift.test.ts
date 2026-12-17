import { it, expect, vi, afterEach } from "vitest";
import { generate, seal, unseal } from "./export";
import { createDoc, copyItems, geometry } from "../app/model";
import { check, connect, authorize } from "./providers";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const gate = createRequire(import.meta.url)("./gate.cjs");
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
function setup() {
  vi.stubEnv("DEARLY_KEY", "ab".repeat(32));
  vi.stubEnv("APP_ORIGIN", "https://example.org");
}
it("generates twelve independent, self-contained websites", async () => {
  for (let n = 0; n < 12; n++) {
    const doc = createDoc(n);
    expect(doc.sections).toHaveLength(6);
    expect(doc.sections[3].secret).toBe(true);
    expect(
      doc.sections[2].items.filter((a) => a.action === "Memory" && a.target),
    ).toHaveLength(3);
    doc.sections[0].items[0].text = "</script><script>alert(1)</script>";
    const { files } = await generate(doc, "", vi.fn(), "");
    const html = files["public/index.html"].toString();
    expect(html).not.toContain("</script><script>alert");
    expect(files["public/runtime.js"].length).toBeGreaterThan(10000);
    expect(html).not.toContain('"/a0.webp"');
    expect(html).toContain("noindex");
  }
});
it("remaps duplicate layer targets and supports separate desktop positions", () => {
  const [a, b] = createDoc(1).sections[0].items;
  a.target = b.id;
  a.desktop = { ...a, x: 200 };
  expect(geometry(a, true).x).toBe(200);
  expect(geometry(a, false).x).not.toBe(200);
  const [c, d] = copyItems([a, b]);
  expect(c.target).toBe(d.id);
  expect(d.id).not.toBe(b.id);
});
it("encrypts credentials and checks OAuth state", async () => {
  setup();
  const token = seal({ key: "private" });
  expect(unseal(token).key).toBe("private");
  expect(token).not.toContain("private");
  const { cookie } = authorize("github", "user");
  await expect(
    connect({} as any, "github", cookie, "wrong", "code"),
  ).rejects.toThrow();
});
it("keeps messages and assets behind signed sessions, rejects invalid codes and throttles attempts", async () => {
  setup();
  const doc = createDoc(0);
  doc.sections[0].items[0].text = "Private Birthday Note";
  const pass = "secret-password";
  const { files, env } = await generate(
    doc,
    pass,
    vi.fn(),
    "https://example.org",
  );
  for (const b of Object.values(files)) {
    expect(b.includes("Private Birthday Note")).toBe(false);
    expect(b.includes(pass)).toBe(false);
  }
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  const request = async (method = "GET", code = "", cookie = "", file = "") => {
    const headers: Record<string, string> = {};
    const res: any = {
      statusCode: 200,
      status(n: number) {
        this.statusCode = n;
        return this;
      },
      setHeader(k: string, v: string) {
        headers[k] = v;
      },
      send(v: string) {
        this.body = v;
      },
      writeHead(n: number) {
        this.statusCode = n;
      },
      end(b: Buffer) {
        this.body = b;
      },
    };
    await gate(
      { headers: { cookie }, body: { pass: code }, query: { file }, method },
      res,
    );
    return {
      status: res.statusCode,
      body: res.body,
      cookie: headers["Set-Cookie"],
    };
  };
  expect((await request()).status).toBe(401);
  expect(
    (await request("GET", "", "dearly=9999999999999.abc", "asset0.webp"))
      .status,
  ).toBe(401);
  vi.stubGlobal("fetch", async () => ({ ok: false }));
  expect((await request("POST", pass)).status).toBe(429);
  vi.stubGlobal("fetch", async () => ({ ok: true }));
  expect((await request("POST", "wrong")).status).toBe(401);
  const { cookie } = await request("POST", pass);
  expect(cookie).toContain("HttpOnly");
  const read = fs.readFileSync;
  vi.spyOn(fs, "readFileSync").mockImplementation(
    ((f: string) => files["vault/" + path.basename(f)] || read(f)) as any,
  );
  expect((await request("GET", "", cookie)).body.toString()).toContain(
    "Private Birthday Note",
  );
  expect((await request("GET", "", cookie, "asset0.webp")).body).toEqual(
    read("public/a4.webp"),
  );
});
it("polls Vercel, retaining the stable URL on republish", async () => {
  setup();
  const api = vi.fn(async () => ({
    ok: true,
    json: async () => ({ readyState: "READY", url: "different.vercel.app" }),
  }));
  vi.stubGlobal("fetch", api);
  const db: any = {
    from: (name: string) => {
      const q: any = {
        select: () => q,
        match: () => q,
        single: () => q,
        update: () => q,
        eq: () => q,
        throwOnError: () => ({
          data:
            name === "connections"
              ? { secret: seal({ token: "test" }) }
              : { provider_id: "deployment", status: "building" },
        }),
      };
      return q;
    },
  };
  expect(
    (await check(db, { live: "https://original.vercel.app" }, "job")).url,
  ).toBe("https://original.vercel.app");
  expect(api).toHaveBeenCalledOnce();
});
