import fs from 'node:fs';
import path from 'node:path';

const dir = path.join(process.cwd(), 'supabase', 'migrations');
const files = fs.readdirSync(dir).filter((file) => file.endsWith('.sql')).sort();

if (files.length === 0) {
  throw new Error('No Supabase migrations found.');
}

const seenVersions = new Set();
let previousVersion = '';

for (const file of files) {
  const match = file.match(/^(\d{12,14})_[a-z0-9_]+\.sql$/);
  if (!match) {
    throw new Error(`Migration filename is not versioned correctly: ${file}`);
  }

  const version = match[1];
  if (seenVersions.has(version)) {
    throw new Error(`Duplicate migration version: ${version}`);
  }
  if (previousVersion && version <= previousVersion) {
    throw new Error(`Migration versions are not strictly increasing: ${file}`);
  }
  seenVersions.add(version);
  previousVersion = version;

  const sql = fs.readFileSync(path.join(dir, file), 'utf8').trim();
  if (!/^begin\s*;/i.test(sql)) {
    throw new Error(`Migration must start with BEGIN: ${file}`);
  }
  if (!/commit\s*;\s*$/i.test(sql)) {
    throw new Error(`Migration must end with COMMIT: ${file}`);
  }

  const forbidden = [
    /drop\s+database/i,
    /drop\s+schema\s+public\s+cascade/i,
    /truncate\s+table\s+public\.(users|profiles|memberships|user_roles)/i
  ];
  for (const pattern of forbidden) {
    if (pattern.test(sql)) {
      throw new Error(`Destructive migration pattern blocked in ${file}: ${pattern}`);
    }
  }
}

console.log(`Migration static validation passed (${files.length} files).`);
