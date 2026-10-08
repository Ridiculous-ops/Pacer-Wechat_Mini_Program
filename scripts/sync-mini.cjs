// WeChat cannot import outside miniprogramRoot. Copies are generated, never edited.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const files = ['model.js', 'companion.js', 'physique.js', 'body-profile.js', 'sprite-renderer.js', 'records.js', 'health.js', 'onboarding.js', 'ai-coach.js', 'cloud.js'];
for (const name of files) {
  const source = fs.readFileSync(path.join(root, 'packages/core', name), 'utf8');
  const target = path.join(root, 'miniprogram/utils', name);
  const output = '// Generated from packages/core/' + name + '. Run npm run sync:mini.\n' + source;
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== output) {
      throw new Error(name + ' differs from shared core. Run npm run sync:mini.');
    }
  } else fs.writeFileSync(target, output);
}
console.log('Shared core / mini-program parity OK');
