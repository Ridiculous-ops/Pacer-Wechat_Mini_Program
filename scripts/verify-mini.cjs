const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const miniRoot = path.join(root, 'miniprogram');

// 1. Validate project.config.json & app.json structure
const projectCfg = JSON.parse(fs.readFileSync(path.join(root, 'project.config.json'), 'utf8'));
assert.equal(projectCfg.miniprogramRoot, 'miniprogram/');

const appJson = JSON.parse(fs.readFileSync(path.join(miniRoot, 'app.json'), 'utf8'));
assert.equal(appJson.lazyCodeLoading, 'requiredComponents');
assert.ok(Array.isArray(appJson.pages) && appJson.pages.length >= 5);
for (const pagePath of appJson.pages) {
  for (const ext of ['.json', '.wxml', '.wxss', '.js']) {
    const file = path.join(miniRoot, pagePath + ext);
    assert.ok(fs.existsSync(file), `Missing page file: ${file}`);
  }
  const pageCfg = JSON.parse(fs.readFileSync(path.join(miniRoot, pagePath + '.json'), 'utf8'));
  const used = Object.keys(pageCfg.usingComponents || {});
  for (const compName of used) {
    assert.ok(
      pageCfg.componentPlaceholder && pageCfg.componentPlaceholder[compName],
      `Missing componentPlaceholder for "${compName}" in ${pagePath}.json`
    );
  }
}
for (const tab of appJson.tabBar.list) {
  assert.ok(appJson.pages.includes(tab.pagePath), `Tab page not in app.json pages: ${tab.pagePath}`);
}

// 2. Validate partner-canvas component & PNG atlas
const compDir = path.join(miniRoot, 'components/partner-canvas');
for (const ext of ['.json', '.wxml', '.wxss', '.js']) {
  assert.ok(fs.existsSync(path.join(compDir, 'index' + ext)));
}
const atlasPath = path.join(miniRoot, 'assets/partner-midnight-atlas.png');
const png = fs.readFileSync(atlasPath);
assert.equal(png.slice(0, 8).toString('hex'), '89504e470d0a1a0a');
assert.equal(png.readUInt32BE(16), 900);
assert.equal(png.readUInt32BE(20), 480);

// 3. Test sprite-renderer directly with a mock Canvas 2D context
const spriteRenderer = require('../miniprogram/utils/sprite-renderer');
const drawCalls = [];
const mockCtx = {
  imageSmoothingEnabled: true,
  clearRect() {},
  drawImage(...args) { drawCalls.push(args); }
};
spriteRenderer.paint(mockCtx, { width: 900, height: 480 }, 240, 250, {
  cell: 1,
  shoulder: 1.08,
  arm: 1.05,
  waist: 0.98,
  leg: 1.1,
  height: 1.02
});
assert.equal(mockCtx.imageSmoothingEnabled, false);
assert.ok(drawCalls.length > 90 && drawCalls.length <= 120);

// 4. Mock WeChat globals & test storage, app, and all 5 pages
const storeData = new Map();
let lastApp = null;
const registeredPages = {};
const registeredComponents = {};

global.wx = {
  getStorageSync(key) { return storeData.has(key) ? JSON.parse(JSON.stringify(storeData.get(key))) : ''; },
  setStorageSync(key, val) { storeData.set(key, JSON.parse(JSON.stringify(val))); },
  showToast() {},
  showModal(opts) { if (opts && opts.success) opts.success({ confirm: true }); },
  navigateTo() {},
  navigateBack() {},
  switchTab() {},
  pageScrollTo() {},
  getWindowInfo() { return { pixelRatio: 2 }; },
  request(opts) { if (opts && opts.fail) opts.fail({ errMsg: 'offline mock' }); },
  login(opts) { if (opts && opts.success) opts.success({ code: 'mock-wx-code' }); }
};
global.App = (def) => {
  lastApp = { ...def };
  if (def.onLaunch) lastApp.onLaunch();
};
global.getApp = () => lastApp;
global.Page = (def) => {
  registeredPages[currentPageKey] = def;
};
global.Component = (def) => {
  registeredComponents[currentPageKey] = def;
};

let currentPageKey = 'app';
require('../miniprogram/app.js');
assert.ok(lastApp);

function instantiatePage(key, relPath) {
  currentPageKey = key;
  require(relPath);
  const def = registeredPages[key];
  const instance = {
    ...def,
    data: JSON.parse(JSON.stringify(def.data || {})),
    setData(patch, cb) {
      for (const [k, v] of Object.entries(patch)) {
        if (k.includes('.')) {
          const parts = k.split('.');
          let target = this.data;
          for (let i = 0; i < parts.length - 1; i++) {
            target = target[parts[i]];
          }
          target[parts[parts.length - 1]] = v;
        } else {
          this.data[k] = v;
        }
      }
      if (cb) cb();
    }
  };
  return instance;
}

const onboardingPage = instantiatePage('onboarding', '../miniprogram/pages/onboarding/index.js');
onboardingPage.selectShape({ currentTarget: { dataset: { id: 'slim' } } });
onboardingPage.selectGoal({ currentTarget: { dataset: { goal: '增强体能' } } });
onboardingPage.onSliderChange({ currentTarget: { dataset: { id: 'shoulder' } }, detail: { value: 5 } });
onboardingPage.onFieldInput({ currentTarget: { dataset: { id: 'height' } }, detail: { value: '175' } });
onboardingPage.onFinish();
assert.equal(onboardingPage.data.errorMsg, '');

const logPage = instantiatePage('log', '../miniprogram/pages/log/index.js');
logPage.onShow();
logPage.selectSport({ currentTarget: { dataset: { id: 'strength' } } });
logPage.selectPart({ currentTarget: { dataset: { id: 'upper' } } });
logPage.selectMinutes({ currentTarget: { dataset: { min: 30 } } });
logPage.onSubmit();
assert.equal(logPage.data.errorMsg, '');
assert.equal(logPage.data.logs.length, 1);
assert.ok(logPage.data.feedbackCard);

logPage.stageSample();
assert.equal(logPage.data.healthQueue.length, 1);
logPage.useHealthDraft({ currentTarget: { dataset: { key: logPage.data.healthQueue[0].key } } });
assert.equal(logPage.data.form.feeling, '');

const indexPage = instantiatePage('index', '../miniprogram/pages/index/index.js');
indexPage.onShow();
assert.equal(indexPage.data.view.body.upper, 1);
indexPage.onToggleRest();
assert.equal(indexPage.data.view.rest, true);
indexPage.onToggleQuiet();
assert.equal(indexPage.data.view.quiet, true);

const reviewPage = instantiatePage('review', '../miniprogram/pages/review/index.js');
reviewPage.onShow();
assert.equal(reviewPage.data.view.week.days, 1);
reviewPage.switchBase({ currentTarget: { dataset: { base: 'initial' } } });

const coachPage = instantiatePage('coach', '../miniprogram/pages/coach/index.js');
coachPage.onShow();
coachPage.beginWorkout('run', 20, 'full');
assert.equal(coachPage.data.session.active, true);
coachPage.onCheckIn({ currentTarget: { dataset: { val: '吃力' } } });
assert.equal(coachPage.data.session.feeling, '吃力');
coachPage.finishSession();
assert.equal(coachPage.data.session.active, false);

const profilePage = instantiatePage('profile', '../miniprogram/pages/profile/index.js');
profilePage.onLoad();
profilePage.selectPref({ currentTarget: { dataset: { pref: '温和一点' } } });
profilePage.onSave();
assert.equal(profilePage.data.errorMsg, '');

console.log('Mini program structure, sprite renderer, storage, AI coach, and all 6 pages verified OK');
