const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const coreFiles = [
  'index.js',
  'model.js',
  'companion.js',
  'physique.js',
  'body-profile.js',
  'sprite-renderer.js',
  'records.js',
  'health.js',
  'onboarding.js',
  'ai-coach.js',
  'cloud.js'
];

// 1. Sync shared core into miniprogram/utils
execFileSync(process.execPath, [path.join(__dirname, 'sync-mini.cjs')], { stdio: 'inherit' });

// 2. Sync shared core + atlas into website/ and apps/mobile/
const targets = [
  { coreDir: path.join(root, 'website/core'), atlas: path.join(root, 'website/public/assets/partner-midnight-atlas.png') },
  { coreDir: path.join(root, 'apps/mobile/core'), atlas: path.join(root, 'apps/mobile/assets/partner-midnight-atlas.png') }
];

const atlasSrc = path.join(root, 'miniprogram/assets/partner-midnight-atlas.png');

for (const t of targets) {
  fs.mkdirSync(t.coreDir, { recursive: true });
  for (const name of coreFiles) {
    const content = fs.readFileSync(path.join(root, 'packages/core', name), 'utf8');
    fs.writeFileSync(path.join(t.coreDir, name), content, 'utf8');
  }
  fs.mkdirSync(path.dirname(t.atlas), { recursive: true });
  fs.copyFileSync(atlasSrc, t.atlas);
}

// 3. Build browser core bundle for website/public/core-bundle.js
execFileSync(process.execPath, [path.join(root, 'website/scripts/build-core.cjs')], { stdio: 'inherit' });
console.log('Synced core and assets across Mini Program, Website, and Mobile App.');
