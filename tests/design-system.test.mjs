import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");

test("R0.8 exposes all roadmap UI primitives from the shared barrel", () => {
  const barrel = read("src/core/ui/index.ts");
  for (const symbol of [
    "AppShell", "Button", "Input", "FormField", "Modal", "Drawer", "Card", "Table",
    "Badge", "Tabs", "Skeleton", "EmptyState", "ErrorState", "ToastProvider"
  ]) {
    assert.match(barrel, new RegExp(`\\b${symbol}\\b`), `${symbol} must be exported`);
  }
});

test("design tokens include color, geometry, elevation, focus and layout contracts", () => {
  const css = read("src/app/globals.css");
  for (const token of [
    "--bg", "--surface", "--surface-raised", "--text", "--text-muted", "--accent", "--danger",
    "--border", "--border-focus", "--focus-ring", "--radius-md", "--radius-lg", "--shadow-card",
    "--shadow-overlay", "--sidebar-width", "--content-max"
  ]) {
    assert.match(css, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), `${token} is required`);
  }
});

test("app routes do not invent raw form/button/table controls", () => {
  const files = [
    "src/app/page.tsx",
    "src/app/auth/telegram/page.tsx",
    "src/app/access/locked/page.tsx",
    "src/app/access/unavailable/page.tsx",
    "src/app/access/_components/recheck-membership-button.tsx"
  ];
  for (const file of files) {
    const source = read(file);
    assert.doesNotMatch(source, /<button\b|<input\b|<textarea\b|<dialog\b|<table\b/, `${file} must consume shared primitives`);
  }
});

test("interactive primitives expose keyboard and focus accessibility hooks", () => {
  assert.match(read("src/core/ui/button.tsx"), /focus-visible:ring-2/);
  assert.match(read("src/core/ui/input.tsx"), /aria-invalid/);
  assert.match(read("src/core/ui/modal.tsx"), /onCancel/);
  assert.match(read("src/core/ui/drawer.tsx"), /event\.key === "Escape"/);
  assert.match(read("src/core/ui/tabs.tsx"), /role="tablist"/);
  assert.match(read("src/core/ui/toast.tsx"), /aria-live="polite"/);
});

test("root layout installs a single global toast provider", () => {
  const layout = read("src/app/layout.tsx");
  assert.match(layout, /ToastProvider/);
  assert.equal((layout.match(/<ToastProvider>/g) ?? []).length, 1);
});
