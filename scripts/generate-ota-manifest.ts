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

if (!pagesUrl.startsWith('https://')) {
  throw new Error(`Invalid PAGES_URL: "${pagesUrl}"`);
}
if (!Number.isSafeInteger(buildNumber) || buildNumber <= 0) {
  throw new Error(`Invalid BUILD_NUMBER: "${process.env.BUILD_NUMBER}"`);
}

const otaDir = path.resolve(process.cwd(), 'dist', 'ota');
fs.mkdirSync(otaDir, { recursive: true });

const manifest = {
  version: `${APP_UPDATE_VERSION}.${buildNumber}`,
  buildNumber,
  bundleUrl: `${pagesUrl}/ota/bundle.zip`,
  releaseTitle: APP_UPDATE_TITLE_AR,
  releaseSummary: APP_UPDATE_SUMMARY_AR,
  releaseDate: APP_UPDATE_DATE_AR,
  publishedAt: new Date().toISOString(),
  notes: STATION_UPDATE_NOTES.map((n) => ({ title: n.title, detail: n.detail })),
};

const outPath = path.join(otaDir, 'update.json');
fs.writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

// Disable Jekyll on GitHub Pages so all static assets & /ota/* serve directly
fs.writeFileSync(path.resolve(process.cwd(), 'dist', '.nojekyll'), '', 'utf8');

console.log(`Generated ${outPath} for version ${manifest.version} (build #${buildNumber})`);
console.log(`Manifest URL: ${pagesUrl}/ota/update.json`);
