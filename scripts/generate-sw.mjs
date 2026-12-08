import { execSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const PKG_PATH = path.join(rootDir, 'package.json');
const TEMPLATE_PATH = path.join(rootDir, 'scripts', 'sw.template.js');
const OUTPUT_PATH = path.join(rootDir, 'public', 'sw.js');
const VERSION_MODULE_PATH = path.join(rootDir, 'src', 'lib', 'appVersion.ts');
const PLACEHOLDER = '__BUILD_VERSION__';

function resolveGitShortSha() {
  const envSha = (
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.GITHUB_SHA ||
    ''
  ).trim();
  if (envSha) {
    return envSha.slice(0, 7).replace(/[^a-zA-Z0-9]/g, '');
  }
  try {
    const gitSha = execSync('git rev-parse --short=7 HEAD', {
      cwd: rootDir,
      stdio: ['ignore', 'pipe', 'ignore'],
      encoding: 'utf8',
    }).trim();
    return gitSha.replace(/[^a-zA-Z0-9]/g, '');
  } catch {
    return '';
  }
}

function resolveBuildMetadata() {
  const shortSha = resolveGitShortSha();
  const timestamp = Date.now().toString();
  const buildHash = shortSha || Number(timestamp).toString(36).slice(-7);
  const rawSwVersion = shortSha ? `${shortSha}-${timestamp}` : timestamp;
  const swBuildVersion = rawSwVersion.replace(/[^a-zA-Z0-9._-]/g, '');
  return { buildHash, swBuildVersion };
}

async function generateServiceWorker() {
  const [template, pkgRaw] = await Promise.all([
    readFile(TEMPLATE_PATH, 'utf8'),
    readFile(PKG_PATH, 'utf8'),
  ]);

  if (!template.includes(PLACEHOLDER)) {
    throw new Error(
      `[generate-sw] No se encontró el marcador ${PLACEHOLDER} en scripts/sw.template.js`,
    );
  }

  const pkg = JSON.parse(pkgRaw);
  const appVersion = typeof pkg.version === 'string' ? pkg.version : '0.1.0';
  const { buildHash, swBuildVersion } = resolveBuildMetadata();

  const swBanner =
    '// AUTO-GENERATED FILE — edita scripts/sw.template.js en lugar de public/sw.js\n';
  const swOutput = swBanner + template.replaceAll(PLACEHOLDER, swBuildVersion);

  const versionModuleOutput = [
    '// AUTO-GENERATED FILE — generado por scripts/generate-sw.mjs en predev/prebuild',
    `export const APP_VERSION = ${JSON.stringify(appVersion)};`,
    `export const BUILD_HASH = ${JSON.stringify(buildHash)};`,
    `export const SW_BUILD_VERSION = ${JSON.stringify(swBuildVersion)};`,
    '',
  ].join('\n');

  await Promise.all([
    writeFile(OUTPUT_PATH, swOutput, 'utf8'),
    writeFile(VERSION_MODULE_PATH, versionModuleOutput, 'utf8'),
  ]);

  console.log(
    `[generate-sw] public/sw.js + src/lib/appVersion.ts -> v${appVersion} (${buildHash} / kova-cache-${swBuildVersion})`,
  );
}

generateServiceWorker().catch((error) => {
  console.error('[generate-sw] Error generando public/sw.js:', error);
  process.exit(1);
});
