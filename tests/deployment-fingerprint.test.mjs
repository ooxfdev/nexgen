import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

function loadTypeScriptModule(relativePath) {
  const source = fs.readFileSync(new URL(relativePath, import.meta.url), 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022
    }
  }).outputText;

  const cjsModule = { exports: {} };
  new Function('module', 'exports', 'require', transpiled)(
    cjsModule,
    cjsModule.exports,
    () => {
      throw new Error('Unexpected runtime dependency');
    }
  );
  return cjsModule.exports;
}

const fingerprint = loadTypeScriptModule('../src/core/config/deployment-fingerprint.ts');

test('deployment fingerprint exposes only public environment identity', () => {
  const result = fingerprint.getDeploymentFingerprint({
    APP_ENV: 'production',
    NEXT_PUBLIC_SUPABASE_URL: 'https://production-ref.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'must-not-appear',
    TELEGRAM_BOT_TOKEN: 'must-not-appear-either'
  });

  assert.deepEqual(result, {
    environment: 'production',
    supabaseProjectRef: 'production-ref'
  });
  assert.doesNotMatch(JSON.stringify(result), /must-not-appear/);
});

test('deployment fingerprint normalizes invalid environment and provider values safely', () => {
  assert.deepEqual(
    fingerprint.getDeploymentFingerprint({
      APP_ENV: 'unexpected',
      NEXT_PUBLIC_SUPABASE_URL: 'https://database.example.com'
    }),
    {
      environment: 'unknown',
      supabaseProjectRef: null
    }
  );
});

test('Supabase project ref extraction accepts canonical project URLs only', () => {
  assert.equal(
    fingerprint.getSupabaseProjectRefFromUrl('https://abc-123.supabase.co/path'),
    'abc-123'
  );
  assert.equal(fingerprint.getSupabaseProjectRefFromUrl('ftp://abc.supabase.co'), null);
  assert.equal(fingerprint.getSupabaseProjectRefFromUrl('not-a-url'), null);
});

test('health route publishes the non-secret deployment fingerprint', () => {
  const route = fs.readFileSync(
    new URL('../src/app/api/health/route.ts', import.meta.url),
    'utf8'
  );

  assert.match(route, /getDeploymentFingerprint/);
  assert.match(route, /deployment:\s*getDeploymentFingerprint\(\)/);
  assert.doesNotMatch(route, /SERVICE_ROLE|BOT_TOKEN|SESSION_SECRET|CLIENT_SECRET/);
});
