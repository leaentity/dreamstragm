/* explore/b/voice.js with a stand-in for the browser's speech recognition and for the iPhone bridge. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../explore/b/voice.js'), 'utf8');
let now = 0;

function load({ web = false, native = false, search = '' } = {}) {
  const made = [], posted = [];
  class FakeRecognition {
    constructor() { made.push(this); this.started = 0; this.aborted = false; }
    start() { this.started++; this.onstart?.(); }
    abort() { this.aborted = true; }
    /* What the browser sends: every result of this session so far, the last one maybe unsettled. */
    say(...parts) { this.onresult?.({ results: parts.map(t => [{ transcript: t }]) }); }
  }
  const window = { location: { search } };
  if (web) window.webkitSpeechRecognition = FakeRecognition;
  if (native) window.webkit = { messageHandlers: { dsSpeech: { postMessage: m => posted.push(m) } } };
  const box = { window, location: window.location, URLSearchParams, performance: { now: () => now } };
  vm.createContext(box);
  vm.runInContext(source, box);
  return { V: window.BVoice, made, posted };
}

test('picks the iPhone bridge, then the browser, else the simulation', () => {
  assert.equal(load({ native: true, web: true }).V.kind, 'native');
  assert.equal(load({ web: true }).V.kind, 'web');
  assert.equal(load().V.kind, null);
  assert.equal(load({ web: true, search: '?voice=sim' }).V.kind, null);
});

test('browser: words still being heard show, and stopping keeps them', () => {
  const { V, made } = load({ web: true });
  V.start({ lang: 'en-US' });
  const r = made[0];
  assert.equal(r.lang, 'en-US'); assert.equal(r.continuous, true); assert.equal(r.interimResults, true);
  r.say('I was in a glass', 'greenhouse');
  assert.deepEqual({ ...V.heard() }, { final: '', interim: 'I was in a glass greenhouse' });
  assert.ok(V.level() > 0, 'new words swell the light');
  assert.equal(V.stop(), 'I was in a glass greenhouse');
  assert.equal(r.aborted, true);
  assert.equal(V.on, false);
});

test('browser: a session ending after a pause keeps its words and listens again', () => {
  const { V, made } = load({ web: true });
  V.start({});
  const r = made[0];
  r.say('the plants hummed');
  now += 4000; r.onend();
  assert.equal(r.started, 2, 'started again');
  r.say('when it rained');
  assert.deepEqual({ ...V.heard() }, { final: 'the plants hummed', interim: 'when it rained' });
  assert.equal(V.stop(), 'the plants hummed when it rained');
});

test('browser: Chinese joins without spaces', () => {
  const { V, made } = load({ web: true });
  V.start({ lang: 'zh-CN' });
  made[0].say('我在海上的'); now += 4000; made[0].onend(); made[0].say('玻璃温室里');
  assert.equal(V.stop(), '我在海上的玻璃温室里');
  assert.equal(V.join('greenhouse.', '我'), 'greenhouse.我');
  assert.equal(V.join('', 'words'), 'words');
});

test('browser: a refused microphone stops listening and says why, keeping what was heard', () => {
  const { V, made } = load({ web: true });
  const seen = [];
  V.start({ onError: code => seen.push([code, V.stop()]) });
  made[0].say('a door');
  made[0].onerror({ error: 'not-allowed' });
  assert.deepEqual(seen, [['denied', 'a door']]);
  assert.equal(V.on, false);
});

test('browser: silence and aborts are not errors; sessions that keep ending at once are', () => {
  const { V, made } = load({ web: true });
  const seen = [];
  V.start({ onError: code => seen.push(code) });
  const r = made[0];
  r.onerror({ error: 'no-speech' }); r.onerror({ error: 'aborted' });
  assert.deepEqual(seen, []);
  for (let i = 0; i < 4; i++) { r.onstart(); r.onend(); }
  assert.deepEqual(seen, ['failed']);
  assert.equal(V.on, false);
});

test('iPhone: start and stop go to the bridge; its text, level and errors come back', () => {
  const { V, posted } = load({ native: true });
  const seen = [];
  V.start({ lang: 'zh-CN', onError: code => seen.push(code) });
  assert.deepEqual(posted.map(m => ({ ...m })), [{ cmd: 'start', lang: 'zh-CN' }]);
  V._native({ type: 'mode', onDevice: true });
  assert.equal(V.onDevice, true);
  V._native({ type: 'text', text: '我梦见', final: false });
  V._native({ type: 'segment' });
  V._native({ type: 'text', text: '一只猫', final: false });
  V._native({ type: 'level', v: .9 });
  assert.ok(V.level() >= .9);
  assert.deepEqual({ ...V.heard() }, { final: '我梦见', interim: '一只猫' });
  V._native({ type: 'error', code: 'denied' });
  assert.deepEqual(seen, ['denied']);
  assert.equal(V.on, false);
  assert.deepEqual({ ...posted.at(-1) }, { cmd: 'stop' });
  V._native({ type: 'text', text: 'late', final: true });   // after stopping, ignored
  assert.deepEqual({ ...V.heard() }, { final: '', interim: '' });
});
