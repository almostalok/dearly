import { readFileSync } from "node:fs";
import {
  randomBytes,
  scryptSync,
  createCipheriv,
  createDecipheriv,
  createHmac,
} from "node:crypto";
import sharp from "sharp";
import type { Doc } from "../app/model";
export const random = () => randomBytes(32).toString("hex");
function key() {
  const k = process.env.DEARLY_KEY;
  if (!k || !/^[0-9a-f]{64}$/.test(k)) throw Error("Check DEARLY_KEY");
  return k;
}
export const sign = (value: string) =>
  createHmac("sha256", key()).update(value).digest("hex");
function encrypt(input: Buffer, k: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", Buffer.from(k, "hex"), iv);
  const data = Buffer.concat([cipher.update(input), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]);
}
export const seal = (data: object) =>
  encrypt(Buffer.from(JSON.stringify(data)), key()).toString("base64");
export function unseal(value: string) {
  const data = Buffer.from(value, "base64"),
    cipher = createDecipheriv(
      "aes-256-gcm",
      Buffer.from(key(), "hex"),
      data.subarray(0, 12),
    );
  cipher.setAuthTag(data.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([
      cipher.update(data.subarray(28)),
      cipher.final(),
    ]).toString(),
  );
}
export async function generate(
  original: Doc,
  pass: string,
  download: (src: string) => Promise<Blob>,
  origin: string,
) {
  const doc = structuredClone(original);
  const files: Record<string, Buffer> = {},
    env: Record<string, string> = {};
  const refs = new Map<string, string>();
  if (pass) {
    env.GIFT_KEY = random();
    env.GIFT_SALT = random();
    env.GIFT_HASH = scryptSync(pass, env.GIFT_SALT, 32).toString("hex");
    env.GIFT_LIMIT = origin + "/api/limit";
    env.GIFT_TOKEN = doc.id + "." + sign("rate:" + doc.id);
    files["api/gift.js"] = readFileSync("server/gate.cjs");
  }
  function put(name: string, data: Buffer) {
    if (pass) files["vault/" + name + ".bin"] = encrypt(data, env.GIFT_KEY);
    else files["public/" + name] = data;
  }
  async function asset(src: string, music = false) {
    const cached = refs.get(src);
    if (cached) return cached;
    let data: Buffer,
      ext = "webp";
    if (/^\/a([0-9]|1[012])\.webp$/.test(src))
      data = readFileSync("public" + src);
    else {
      const file = await download(src);
      if (pass && file.size > 4000000)
        throw Error("Protected files must be under 4 MB");
      data = Buffer.from(await file.arrayBuffer());
      if (music) {
        if (!/^audio\/[\w.+-]+$/.test(file.type)) throw Error("Invalid audio");
        env.GIFT_AUDIO = file.type;
        ext = pass ? "audio" : file.type.split("/")[1].replace("mpeg", "mp3");
      } else
        data = await sharp(data, { limitInputPixels: 25000000 })
          .rotate()
          .resize(1500, 1500, { fit: "inside", withoutEnlargement: true })
          .webp()
          .toBuffer();
    }
    const name = "asset" + refs.size + "." + ext;
    put(name, data);
    const url = pass ? "/api/gift?file=" + name : "/" + name;
    refs.set(src, url);
    return url;
  }
  for (const i of doc.sections.flatMap((s) => s.items))
    if (i.src) i.src = await asset(i.src);
  if (doc.music) doc.music = await asset(doc.music, true);
  for (let n = 0; n < 5; n++) {
    const f = "f" + n + ".woff2";
    files["public/" + f] = readFileSync("public/" + f);
  }
  for (const font of ["dm-sans", "caveat", "fraunces", "instrument-serif"])
    files["public/" + font + ".txt"] = readFileSync("public/" + font + ".txt");
  files["public/runtime.js"] = readFileSync("runtime.js");
  files["public/story.css"] = readFileSync("runtime.css");
  const html =
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>A gift for you</title><link rel="stylesheet" href="/story.css"><div id="root" style="height:100dvh"></div><script id="data" type="application/json">' +
    JSON.stringify(doc).replaceAll("<", "\\u003c") +
    '</script><script src="/runtime.js"></script>';
  put("index.html", Buffer.from(html));
  files["vercel.json"] = Buffer.from(
    JSON.stringify({
      outputDirectory: "public",
      ...(pass
        ? {
            functions: { "api/gift.js": { includeFiles: "vault/**" } },
            rewrites: [{ source: "/", destination: "/api/gift" }],
          }
        : {}),
    }),
  );
  return { files, env };
}
