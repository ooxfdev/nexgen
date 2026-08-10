import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const uiDir = path.join(root, "src/core/ui");
const required = [
  "app-shell.tsx",
  "badge.tsx",
  "button.tsx",
  "card.tsx",
  "drawer.tsx",
  "empty-state.tsx",
  "error-state.tsx",
  "form-field.tsx",
  "icon-button.tsx",
  "input.tsx",
  "modal.tsx",
  "skeleton.tsx",
  "table.tsx",
  "tabs.tsx",
  "toast.tsx"
];

const missing = required.filter((file) => !fs.existsSync(path.join(uiDir, file)));
if (missing.length) {
  console.error(`Design system check failed. Missing primitives: ${missing.join(", ")}`);
  process.exit(1);
}

const appFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile() && full.endsWith(".tsx")) appFiles.push(full);
  }
}
walk(path.join(root, "src/app"));

const rawControlViolations = [];
const literalColorViolations = [];
for (const file of appFiles) {
  const source = fs.readFileSync(file, "utf8");
  if (/<button\b|<input\b|<textarea\b|<dialog\b|<table\b/.test(source)) {
    rawControlViolations.push(path.relative(root, file));
  }
  if (/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(source)) {
    literalColorViolations.push(path.relative(root, file));
  }
}

if (rawControlViolations.length) {
  console.error("Design system check failed. App surfaces must use shared controls:");
  for (const file of rawControlViolations) console.error(`- ${file}`);
  process.exit(1);
}

if (literalColorViolations.length) {
  console.error("Design system check failed. App surfaces must use design tokens instead of literal colors:");
  for (const file of literalColorViolations) console.error(`- ${file}`);
  process.exit(1);
}

const globals = fs.readFileSync(path.join(root, "src/app/globals.css"), "utf8");
for (const token of ["--surface", "--text-muted", "--accent", "--border", "--radius-md", "--focus-ring", "--shadow-card"]) {
  if (!globals.includes(token)) {
    console.error(`Design system check failed. Missing token ${token}`);
    process.exit(1);
  }
}

console.log(`Design system check passed: ${required.length} required primitives, ${appFiles.length} app TSX surfaces.`);
