import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const TEMPLATE_PATH = path.join(rootDir, 'scripts', 'sw.template.js');
const OUTPUT_PATH = path.join(rootDir, 'public', 'sw.js');
const PLACEHOLDER = '__BUILD_VERSION__';

function resolveBuildVersion() {
  const rawSha = (
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.GITHUB_SHA ||
    ''
  ).trim();
  const shortSha = rawSha ? rawSha.slice(0, 7) : '';
  const timestamp = Date.now().toString();
  const rawVersion = shortSha ? `${shortSha}-${timestamp}` : timestamp;
  return rawVersion.replace(/[^a-zA-Z0-9._-]/g, '');
}

async function generateServiceWorker() {
  const template = await readFile(TEMPLATE_PATH, 'utf8');

  if (!template.includes(PLACEHOLDER)) {
    throw new Error(
      `[generate-sw] No se encontró el marcador ${PLACEHOLDER} en scripts/sw.template.js`,
    );
  }

  const buildVersion = resolveBuildVersion();
  const banner = '// AUTO-GENERATED FILE — edita scripts/sw.template.js en lugar de public/sw.js\n';
  const output = banner + template.replaceAll(PLACEHOLDER, buildVersion);

  await writeFile(OUTPUT_PATH, output, 'utf8');
  console.log(`[generate-sw] public/sw.js generado -> kova-cache-${buildVersion}`);
}

generateServiceWorker().catch((error) => {
  console.error('[generate-sw] Error generando public/sw.js:', error);
  process.exit(1);
});
