import fs from "node:fs";
import path from "node:path";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const MANIFEST_PATH = "config/production-release.json";
const MIGRATIONS_DIR = "supabase/migrations";
const RELEASE_STATUS_PATH = "docs/release-status.md";

const ALLOWED_PROMOTION_STATES = Object.freeze({
  R0: new Set(["locked"]),
  R1: new Set(["promotion-approved", "locked"])
});

function requiredString(name, value) {
  const normalized = typeof value === "string" ? value.trim() : "";
  if (!normalized) throw new Error(`Missing ${name}`);
  return normalized;
}

function requiredStringArray(name, value) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`${name} must be a non-empty array`);
  }

  return value.map((entry, index) =>
    requiredString(`${name}[${index}]`, entry)
  );
}

function sortedUnique(values) {
  return [...new Set(values)].sort();
}

export function loadProductionReleaseManifest(text) {
  let manifest;
  try {
    manifest = JSON.parse(text);
  } catch {
    throw new Error("Production release manifest must be valid JSON");
  }

  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    throw new Error("Production release manifest must be a JSON object");
  }

  const productionRelease = requiredString(
    "productionRelease",
    manifest.productionRelease
  );
  const sourceBranch = requiredString("sourceBranch", manifest.sourceBranch);
  const promotionState = requiredString(
    "promotionState",
    manifest.promotionState
  );
  const allowedMigrationFiles = sortedUnique(
    requiredStringArray("allowedMigrationFiles", manifest.allowedMigrationFiles)
  );
  const blockedPathPrefixes = sortedUnique(
    requiredStringArray("blockedPathPrefixes", manifest.blockedPathPrefixes)
  );
  const requiredReleaseStatusFragments = sortedUnique(
    requiredStringArray(
      "requiredReleaseStatusFragments",
      manifest.requiredReleaseStatusFragments
    )
  );

  if (sourceBranch !== "main") {
    throw new Error("Production release source branch must be main");
  }

  const allowedStates = ALLOWED_PROMOTION_STATES[productionRelease];
  if (!allowedStates) {
    throw new Error(`Unsupported Production release: ${productionRelease}`);
  }
  if (!allowedStates.has(promotionState)) {
    throw new Error(
      `${productionRelease} Production release does not allow promotion state: ${promotionState}`
    );
  }

  return {
    productionRelease,
    sourceBranch,
    promotionState,
    allowedMigrationFiles,
    blockedPathPrefixes,
    requiredReleaseStatusFragments
  };
}

export function verifyProductionReleaseGovernance({
  manifest,
  migrationFiles,
  repositoryPaths,
  releaseStatusText
}) {
  const expectedMigrations = sortedUnique(manifest.allowedMigrationFiles);
  const actualMigrations = sortedUnique(migrationFiles);

  const missingMigrations = expectedMigrations.filter(
    (file) => !actualMigrations.includes(file)
  );
  const unexpectedMigrations = actualMigrations.filter(
    (file) => !expectedMigrations.includes(file)
  );

  if (missingMigrations.length > 0 || unexpectedMigrations.length > 0) {
    const details = [];
    if (missingMigrations.length > 0) {
      details.push(`missing: ${missingMigrations.join(", ")}`);
    }
    if (unexpectedMigrations.length > 0) {
      details.push(`unexpected: ${unexpectedMigrations.join(", ")}`);
    }
    throw new Error(
      `Production migration set does not match ${manifest.productionRelease} manifest (${details.join("; ")})`
    );
  }

  const normalizedPaths = repositoryPaths.map((entry) =>
    entry.replaceAll("\\", "/")
  );
  const blockedPaths = normalizedPaths.filter((entry) =>
    manifest.blockedPathPrefixes.some((prefix) => entry.startsWith(prefix))
  );

  if (blockedPaths.length > 0) {
    throw new Error(
      `Production tree contains paths blocked by ${manifest.productionRelease} manifest: ${blockedPaths.slice(0, 8).join(", ")}${blockedPaths.length > 8 ? ", …" : ""}`
    );
  }

  const missingStatusFragments = manifest.requiredReleaseStatusFragments.filter(
    (fragment) => !releaseStatusText.includes(fragment)
  );
  if (missingStatusFragments.length > 0) {
    throw new Error(
      `Release status does not satisfy Production manifest: missing ${missingStatusFragments.join(" | ")}`
    );
  }

  return {
    productionRelease: manifest.productionRelease,
    sourceBranch: manifest.sourceBranch,
    promotionState: manifest.promotionState,
    migrationCount: actualMigrations.length,
    blockedPathPrefixCount: manifest.blockedPathPrefixes.length
  };
}

function walkFiles(rootDir) {
  const files = [];

  function walk(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      if (entry.name === ".git" || entry.name === "node_modules" || entry.name === ".next") {
        continue;
      }

      const absolute = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(absolute);
      } else if (entry.isFile()) {
        files.push(path.relative(rootDir, absolute).replaceAll("\\", "/"));
      }
    }
  }

  walk(rootDir);
  return files;
}

export function readCurrentRepositoryState(rootDir = process.cwd()) {
  const manifest = loadProductionReleaseManifest(
    fs.readFileSync(path.join(rootDir, MANIFEST_PATH), "utf8")
  );
  const migrationFiles = fs
    .readdirSync(path.join(rootDir, MIGRATIONS_DIR), { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".sql"))
    .map((entry) => entry.name);
  const repositoryPaths = walkFiles(rootDir);
  const releaseStatusText = fs.readFileSync(
    path.join(rootDir, RELEASE_STATUS_PATH),
    "utf8"
  );

  return { manifest, migrationFiles, repositoryPaths, releaseStatusText };
}

function main() {
  const result = verifyProductionReleaseGovernance(
    readCurrentRepositoryState(process.cwd())
  );

  console.log("Production release governance: PASS");
  console.log(`Production release: ${result.productionRelease}`);
  console.log(`Production source branch: ${result.sourceBranch}`);
  console.log(`Promotion state: ${result.promotionState}`);
  console.log(`Allowed migration count: ${result.migrationCount}`);
  console.log(
    `Blocked path prefix count: ${result.blockedPathPrefixCount}`
  );
}

const directEntryUrl = process.argv[1]
  ? pathToFileURL(resolve(process.argv[1])).href
  : undefined;

if (directEntryUrl === import.meta.url) {
  try {
    main();
  } catch (error) {
    console.error(
      `Production release governance: FAIL — ${error instanceof Error ? error.message : String(error)}`
    );
    process.exitCode = 1;
  }
}
