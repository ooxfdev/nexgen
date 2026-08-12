import fs from 'node:fs';

const workflowPath = '.github/workflows/ci.yml';
const workflow = fs.readFileSync(workflowPath, 'utf8');
const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));

const requiredWorkflowFragments = [
  'name: Nexgen CI/CD',
  'npm run lint',
  'npm run typecheck',
  'npm test',
  'npm run build',
  'supabase/setup-cli@v2',
  'supabase db start',
  'name: Production release governance',
  "github.ref == 'refs/heads/main' || github.base_ref == 'main'",
  'npm run check:production-release',
  'name: Critical Gate',
  'needs: [quality, migrations]',
  'environment: production',
  'deploy --prebuilt --prod'
];

for (const fragment of requiredWorkflowFragments) {
  if (!workflow.includes(fragment)) {
    throw new Error(`CI/CD workflow is missing required contract: ${fragment}`);
  }
}

if (vercel?.git?.deploymentEnabled !== false) {
  throw new Error('Vercel automatic Git deployments must be disabled so Production cannot bypass CI.');
}

console.log('CI/CD contract validation passed.');
