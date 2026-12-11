const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

// The iPhone app bundles explore/b through ios/copy-web.sh. A page that loads a file the script
// does not copy would work on the website and break only in the app, so check every local reference.
const root = path.join(__dirname, '..');

function copyWeb() {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'dreamstragm-web-'));
  execFileSync('sh', [path.join(root, 'ios/copy-web.sh')], {env: {...process.env, OUT: out}, stdio: 'ignore'});
  return out;
}

function localRefs(html) {
  return [...html.matchAll(/\b(?:src|href)="([^"#]+)"/g)].map(m => m[1])
    .filter(ref => !/^(?:[a-z]+:|\/\/)/i.test(ref))
    .map(ref => ref.split('?')[0]);
}

test('the app bundle holds every file its pages load', t => {
  const out = copyWeb();
  t.after(() => fs.rmSync(out, {recursive: true, force: true}));
  for (const page of ['index.html', 'petals.html']) {
    const html = fs.readFileSync(path.join(out, page), 'utf8');
    const refs = localRefs(html);
    assert.ok(refs.length >= 3, `${page} should reference its scripts`);
    for (const ref of refs) {
      // Pages are served at dreamstragm://app/, so ../shared resolves to /shared, as on the website.
      const file = path.posix.normalize(path.posix.join('/', ref)).replace(/^\/(\.\.\/)+/, '/');
      assert.ok(fs.existsSync(path.join(out, file)), `${page} loads ${ref}, which the app does not bundle`);
    }
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(out, 'manifest.webmanifest'), 'utf8'));
  for (const icon of manifest.icons) assert.ok(fs.existsSync(path.join(out, icon.src)), `missing ${icon.src}`);
});

test('the app sends AI to the deployed server and has an opaque icon', () => {
  const plist = fs.readFileSync(path.join(root, 'ios/Info.plist'), 'utf8');
  assert.match(plist, /<key>DSServerURL<\/key>\s*<string>https:\/\/[^<]+<\/string>/);
  const icon = fs.readFileSync(path.join(root, 'ios/Dreamstragm/Assets.xcassets/AppIcon.appiconset/icon-1024.png'));
  assert.equal(icon.readUInt32BE(16), 1024);
  assert.ok([0, 2].includes(icon[25]), 'App Store icons must not have an alpha channel');
});

test('app wording replaces real website lines, in both languages, without "browser"', () => {
  const vm = require('node:vm');
  const box = {window: {}};
  vm.createContext(box);
  for (const f of ['i18n.zh.js', 'i18n.app.js']) vm.runInContext(fs.readFileSync(path.join(root, 'explore/b', f), 'utf8'), box);
  const {B_ZH: zh, B_APP: app} = box.window;
  assert.deepEqual(Object.keys(app.zh).sort(), Object.keys(app.en).sort());
  for (const key of Object.keys(app.en)) {
    assert.ok(Object.hasOwn(zh, key), `not a website line: ${key}`);
    assert.doesNotMatch(app.en[key], /browser|downloads/i, key);
    assert.doesNotMatch(app.zh[key], /浏览器|下载中/, key);
    for (const slot of key.match(/\{\w+\}/g) || []) {
      assert.ok(app.en[key].includes(slot) && app.zh[key].includes(slot), `${slot} lost in ${key}`);
    }
  }
  // Every website line that names the browser has an app version.
  // Voice lines that only show where the browser does the listening; the app shows its own (voice.js kind 'native').
  const webOnly = /^(Your browser turns your voice|Voice: when you speak, your browser)/;
  for (const key of Object.keys(zh).filter(k => /\bbrowser\b/.test(k) && !/another tab/.test(k) && !webOnly.test(k))) {
    assert.ok(Object.hasOwn(app.en, key), `no app wording for: ${key}`);
  }
});
