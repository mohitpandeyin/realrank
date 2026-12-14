// Export only the pre-rendered coming-soon page for a separate static host.
// Run after pnpm build. Do not upload the parent Next.js application or .next directory.
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const output = resolve(process.argv[2] ?? "out/coming-soon-static");
const html = await readFile(".next/server/app/coming-soon.html", "utf8");

const styles = [
  ...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="(\/_next\/static\/[^"]+\.css)"[^>]*>/g),
];
if (!styles.length) throw new Error("Missing compiled coming-soon CSS; run pnpm build.");
const css = await Promise.all(
  styles.map(([, href]) => readFile(join(".next", href.slice("/_next/".length)), "utf8")),
);
const body = html
  .match(/<body>([\s\S]*?)<script\b/)?.[1]
  ?.replace(/<div hidden="">[\s\S]*?<\/div>/, "")
  .replace(/<!--[\s\S]*?-->/g, "");
if (!body || !body.includes("Currently in development") || !body.includes("Coming <em>soon.")) {
  throw new Error("Could not isolate the approved teaser markup.");
}
const metadata = html
  .match(/<head>([\s\S]*?)<\/head>/)?.[1]
  ?.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "")
  .replace(/<link\b[^>]*>/g, "");
if (!metadata) throw new Error("Missing page metadata.");
await mkdir(join(output, "brand"), { recursive: true });
await writeFile(join(output, "styles.css"), css.join("\n"));
await copyFile(
  "public/brand/realrank-logo-horizontal.svg",
  join(output, "brand", "realrank-logo-horizontal.svg"),
);
await copyFile("src/app/icon.svg", join(output, "icon.svg"));
await writeFile(
  join(output, "index.html"),
  `<!doctype html><html lang="en"><head>${metadata}<link rel="canonical" href="https://realrank.in/"><link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/styles.css"></head><body>${body}</body></html>\n`,
);
console.log(`Standalone page: ${output}`);
