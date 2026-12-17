import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
const result = await build({
  entryPoints: ["app/gift.tsx"],
  bundle: true,
  write: false,
  minify: true,
  define: { "process.env.NODE_ENV": '"production"' },
  jsx: "automatic",
});
writeFileSync("runtime.js", result.outputFiles[0].text);
writeFileSync("runtime.css", readFileSync("app/story.css"));
