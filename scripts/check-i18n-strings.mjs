import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceRoot = path.join(root, "src");
const allowedText = new Set(["N"]);
const findings = [];

function walk(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else if (entry.name.endsWith(".tsx")) files.push(full);
  }
  return files;
}

for (const file of walk(sourceRoot)) {
  const source = fs.readFileSync(file, "utf8");
  const relative = path.relative(root, file);

  const textNode = />\s*([A-Za-z][A-Za-z0-9 ,.!?&/'’:+-]{1,120})\s*</g;
  for (const match of source.matchAll(textNode)) {
    const value = match[1].trim();
    if (!allowedText.has(value)) findings.push(`${relative}: JSX text: ${value}`);
  }

  const publicProp = /\b(?:aria-label|placeholder|title)="([A-Za-z][^"]+)"/g;
  for (const match of source.matchAll(publicProp)) {
    findings.push(`${relative}: public prop: ${match[1]}`);
  }
}

if (findings.length) {
  console.error("Hardcoded public UI strings found:\n" + findings.join("\n"));
  process.exit(1);
}

console.log("i18n public-string scan passed.");
