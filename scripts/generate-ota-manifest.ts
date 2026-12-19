import fs from 'node:fs';
import path from 'node:path';
import {
  APP_UPDATE_DATE_AR,
  APP_UPDATE_SUMMARY_AR,
  APP_UPDATE_TITLE_AR,
  APP_UPDATE_VERSION,
  STATION_UPDATE_NOTES,
} from '../src/data/updateNotes.ts';

const pagesUrl = (process.env.PAGES_URL || '').replace(/\/+$/, '');
const buildNumber = Number(process.env.BUILD_NUMBER || 0);
const bundleUrlOverride = (process.env.BUNDLE_URL || '').trim();
const outDirOverride = (process.env.OUT_DIR || '').trim();

const resolvedBundleUrl = bundleUrlOverride || (pagesUrl ? `${pagesUrl}/ota/bundle.zip` : '');

if (!resolvedBundleUrl.startsWith('https://')) {
  throw new Error(`Invalid PAGES_URL/BUNDLE_URL: pagesUrl="${pagesUrl}", bundleUrl="${bundleUrlOverride}"`);
}
if (!Number.isSafeInteger(buildNumber) || buildNumber <= 0) {
  throw new Error(`Invalid BUILD_NUMBER: "${process.env.BUILD_NUMBER}"`);
}

const otaDir = outDirOverride
  ? path.resolve(process.cwd(), outDirOverride)
  : path.resolve(process.cwd(), 'dist', 'ota');
fs.mkdirSync(otaDir, { recursive: true });

const manifest = {
  version: `${APP_UPDATE_VERSION}.${buildNumber}`,
  buildNumber,
  bundleUrl: resolvedBundleUrl,
  releaseTitle: APP_UPDATE_TITLE_AR,
  releaseSummary: APP_UPDATE_SUMMARY_AR,
  releaseDate: APP_UPDATE_DATE_AR,
  publishedAt: new Date().toISOString(),
  notes: STATION_UPDATE_NOTES.map((n) => ({ title: n.title, detail: n.detail })),
};

const outPath = path.join(otaDir, 'update.json');
fs.writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

if (!outDirOverride) {
  // Disable Jekyll on GitHub Pages so all static assets & /ota/* serve directly
  fs.writeFileSync(path.resolve(process.cwd(), 'dist', '.nojekyll'), '', 'utf8');
}

console.log(`Generated ${outPath} for version ${manifest.version} (build #${buildNumber})`);
console.log(`Bundle URL: ${manifest.bundleUrl}`);
if (pagesUrl && !outDirOverride) {
  console.log(`Manifest URL: ${pagesUrl}/ota/update.json`);
}
