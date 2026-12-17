const {
  createHmac,
  createDecipheriv,
  scryptSync,
  timingSafeEqual,
} = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const sign = (value) =>
  createHmac("sha256", process.env.GIFT_KEY).update(value).digest("hex");
const eq = (a, b) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
module.exports = async function (req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const [expiry = "", mac = ""] = (
    req.headers.cookie?.match(/(?:^|; *)dearly=([0-9a-f.]+)/)?.[1] || ""
  ).split(".");
  const authorized = Number(expiry) > Date.now() && eq(sign(expiry), mac);
  if (!authorized) {
    if (req.method === "POST") {
      const ip = String(
        req.headers["x-real-ip"] ||
          req.headers["x-vercel-forwarded-for"] ||
          "unknown",
      );
      const limit = await fetch(process.env.GIFT_LIMIT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: process.env.GIFT_TOKEN,
          visitor: sign(ip),
        }),
      });
      if (!limit.ok)
        return res
          .status(429)
          .send("Too many attempts. Please wait and try again.");
      const pass = String(req.body?.pass || "").slice(0, 256);
      if (
        eq(
          scryptSync(pass, process.env.GIFT_SALT, 32).toString("hex"),
          process.env.GIFT_HASH,
        )
      ) {
        const time = String(Date.now() + 86400000);
        res.setHeader(
          "Set-Cookie",
          "dearly=" +
            time +
            "." +
            sign(time) +
            "; Path=/; Max-Age=86400; Secure; HttpOnly; SameSite=Lax",
        );
        res.writeHead(303, { Location: "/" });
        return res.end();
      }
    }
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res
      .status(401)
      .send(
        '<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{display:grid;place-items:center;text-align:center;background:#fff6ee;color:#a02334;font:24px Georgia}input,button{padding:14px;border-radius:25px;border:1px solid pink}button{background:#af2338;color:white}</style><form action="/" method="post"><p>♡ A gift for you</p><input name="pass" type="password" placeholder="Passcode" required><button>Open</button><p>' +
          (req.method === "POST" ? "Please try again." : "") +
          "</p></form>",
      );
  }
  let file = String(req.query.file || "index.html");
  if (!/^(index.html|asset[0-9]+\.(webp|audio))$/.test(file))
    return res.status(404).end();
  const data = fs.readFileSync(
    path.join(process.cwd(), "vault", file + ".bin"),
  );
  const decipher = createDecipheriv(
    "aes-256-gcm",
    Buffer.from(process.env.GIFT_KEY, "hex"),
    data.subarray(0, 12),
  );
  decipher.setAuthTag(data.subarray(12, 28));
  const body = Buffer.concat([
    decipher.update(data.subarray(28)),
    decipher.final(),
  ]);
  res.setHeader(
    "Content-Type",
    file === "index.html"
      ? "text/html; charset=utf-8"
      : file.endsWith("webp")
        ? "image/webp"
        : process.env.GIFT_AUDIO,
  );
  return res.end(body);
};
