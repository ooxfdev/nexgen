import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const root = path.resolve("src");
const exts = [".ts", ".tsx"];
const files = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (exts.includes(path.extname(entry.name))) files.push(full);
  }
}
walk(root);

function resolveLocal(from, specifier) {
  let base;
  if (specifier.startsWith("@/")) base = path.join(root, specifier.slice(2));
  else if (specifier.startsWith(".")) base = path.resolve(path.dirname(from), specifier);
  else return null;

  for (const candidate of [
    base,
    ...exts.map((ext) => `${base}${ext}`),
    ...exts.map((ext) => path.join(base, `index${ext}`))
  ]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return path.normalize(candidate);
  }
  return null;
}

const graph = new Map(files.map((file) => [path.normalize(file), []]));
const importPattern = /(?:import|export)\s+(?:[^"']*?\s+from\s+)?["']([^"']+)["']/g;

for (const file of files) {
  const source = fs.readFileSync(file, "utf8");
  const normalized = path.normalize(file);
  let match;
  while ((match = importPattern.exec(source))) {
    const resolved = resolveLocal(file, match[1]);
    if (resolved) graph.get(normalized).push(resolved);
  }

  const relative = path.relative(root, normalized).replaceAll(path.sep, "/");
  if (relative.startsWith("core/")) {
    assert.doesNotMatch(source, /["']@\/(identity|community|knowledge|trading|analytics|prop|broker|trust|ai|rewards|admin|infrastructure)\//,
      `Core must not import feature/infrastructure modules: ${relative}`);
  }

  if (relative.startsWith("knowledge/")) {
    assert.doesNotMatch(
      source,
      /["']@\/(app|identity|community|trading|analytics|prop|broker|trust|ai|rewards|admin|infrastructure)\//,
      `Knowledge may depend on Core only: ${relative}`
    );
  }
}

const visiting = new Set();
const visited = new Set();
function visit(node, trail = []) {
  if (visiting.has(node)) {
    const cycle = [...trail, node].map((p) => path.relative(root, p)).join(" -> ");
    throw new Error(`Circular local import detected: ${cycle}`);
  }
  if (visited.has(node)) return;
  visiting.add(node);
  for (const next of graph.get(node) ?? []) visit(next, [...trail, node]);
  visiting.delete(node);
  visited.add(node);
}
for (const file of graph.keys()) visit(file);

console.log(`Module boundary/cycle check: PASS (${files.length} source files)`);
