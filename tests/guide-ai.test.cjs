const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const http = require('node:http');
const {createDreamChatHandler, createReply} = require('../server/dream-chat.cjs');
const {TidyError} = require('../server/organize.cjs');

// B's guide client, loaded as the browser loads it. No test here reaches OpenAI: the server's reply step is a stub.
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../explore/b/guide-ai.js'), 'utf8'));
const {GuideAI} = globalThis;

const dream = 'I was in a hotel lobby and the lift only went sideways.';
const opener = {who: 'guide', text: 'Which moment from this dream has stayed with you?'};
const card = {title: 'Sideways lift', detail: 'A lift that only moves sideways.', association: 'Being stuck at work.',
  reading: 'Maybe it is about moving without rising.', basis: 'The lift and the answer about work.', question: 'Where do you want to go up?',
  fortune: 'Take the stairs once today, slowly.'};

// The real chat handler (origin, size and turn checks), with only the OpenAI step replaced.
async function withServer(reply, run) {
  const seen = [];
  const handler = createDreamChatHandler({reply: async (conversation, guide, forCard) => { seen.push({conversation, guide, forCard}); return reply(conversation, guide, forCard); }});
  const routes = new Map([['/api/freud', 'Freud'], ['/api/jung', 'Jung'], ['/api/folklore', 'Folklore']]);
  const server = http.createServer((req, res) => {
    const forCard = req.url.endsWith('/card'), guide = routes.get(forCard ? req.url.slice(0, -5) : req.url);
    if (!guide) { res.writeHead(404); return res.end(); }
    handler(req, res, guide, forCard);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  // A browser sends its own origin; Node's fetch does not, so the test adds it.
  const fetcher = (url, options) => fetch(base + url, {...options, headers: {...options.headers, Origin: base}});
  try { await run({fetcher, seen}); } finally { await new Promise(resolve => server.close(resolve)); }
}

test('对话记录按服务端规则整理：开场问题、失败的回答不发送，角色交替', () => {
  const msgs = [opener, {who: 'you', text: ' The lift. '}, {who: 'guide', text: 'What did the lift feel like?'},
    {who: 'you', text: 'Slow.', failed: true}, {who: 'you', text: 'Slow and quiet.'}];
  assert.deepEqual(GuideAI.history(msgs), [
    {role: 'user', content: 'The lift.'}, {role: 'assistant', content: 'What did the lift feel like?'}, {role: 'user', content: 'Slow and quiet.'}]);
});

test('真实模式：回复与卡片的请求通过服务端校验，结果原样带回', async () => {
  await withServer(async (conversation, guide, forCard) => forCard ? {card} : {reply: ` ${guide} asks: what else? `}, async ({fetcher, seen}) => {
    const ai = GuideAI.create({live: true, fetcher});
    const msgs = [opener, {who: 'you', text: 'The lift.'}];
    assert.equal(await ai.reply({guide: 'Jung', dream, msgs, standIn: () => 'unused'}), 'Jung asks: what else?');
    msgs.push({who: 'guide', text: 'Jung asks: what else?'});
    assert.deepEqual(await ai.card({guide: 'Jung', dream, msgs, standIn: () => ({})}), card);
    assert.deepEqual(seen.map(s => [s.guide, s.forCard, s.conversation.history.length]), [['Jung', false, 1], ['Jung', true, 2]]);
    assert.equal(seen[0].conversation.dream, dream);
  });
});

test('服务端错误码带回页面，并标明能否重试；缺少配置时不会调用 OpenAI', async () => {
  await withServer(async () => { throw new TidyError('RATE_LIMITED', 429); }, async ({fetcher}) => {
    const ai = GuideAI.create({live: true, fetcher});
    await assert.rejects(ai.reply({guide: 'Freud', dream, msgs: [opener, {who: 'you', text: 'Hi'}]}), e => e.code === 'RATE_LIMITED' && e.retry === true);
  });
  let made = 0;
  const noKey = createReply({env: {}, makeClient: () => { made++; return {}; }});
  await withServer(noKey, async ({fetcher}) => {
    const ai = GuideAI.create({live: true, fetcher});
    await assert.rejects(ai.reply({guide: 'Folklore', dream, msgs: [opener, {who: 'you', text: 'Hi'}]}), e => e.code === 'MISSING_CONFIG' && e.retry === false);
  });
  assert.equal(made, 0);
  await withServer(async () => ({card: {...card, reading: ''}}), async ({fetcher}) => {
    const ai = GuideAI.create({live: true, fetcher});
    const msgs = [opener, {who: 'you', text: 'Hi'}, {who: 'guide', text: 'Hello'}];
    await assert.rejects(ai.card({guide: 'Freud', dream, msgs}), e => e.code === 'INVALID_RESPONSE' && e.retry === true);
  });
});

test('过长、超过轮数的请求在页面上就被拦下，不发送', async () => {
  let calls = 0;
  const ai = GuideAI.create({live: true, fetcher: async () => { calls++; throw new Error('should not send'); }});
  await assert.rejects(ai.reply({guide: 'Freud', dream, msgs: [opener, {who: 'you', text: 'x'.repeat(1501)}]}), e => e.code === 'INPUT_TOO_LONG');
  await assert.rejects(ai.reply({guide: 'Freud', dream: 'x'.repeat(8001), msgs: [opener, {who: 'you', text: 'Hi'}]}), e => e.code === 'DREAM_TOO_LONG');
  const long = [opener];
  for (let i = 0; i < 13; i++) long.push({who: 'you', text: `answer ${i}`}, {who: 'guide', text: `question ${i}`});
  long.pop();
  await assert.rejects(ai.reply({guide: 'Freud', dream, msgs: long}), e => e.code === 'CHAT_LIMIT' && e.retry === false);
  await assert.rejects(ai.card({guide: 'Freud', dream, msgs: [opener, {who: 'you', text: 'Hi'}]}), e => e.code === 'BAD_INPUT');
  assert.equal(calls, 0);
});

test('超时算作可重试的错误；页面取消不算错误', async () => {
  const hang = (url, {signal}) => new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError'))));
  const msgs = [opener, {who: 'you', text: 'Hi'}];
  await assert.rejects(GuideAI.create({live: true, fetcher: hang, timeout: 20}).reply({guide: 'Freud', dream, msgs}), e => e.code === 'TIMEOUT' && e.retry);
  const ctrl = new AbortController();
  const pending = GuideAI.create({live: true, fetcher: hang}).reply({guide: 'Freud', dream, msgs, signal: ctrl.signal});
  ctrl.abort();
  await assert.rejects(pending, e => GuideAI.isCancel(e));
});

test('演示模式不联网：替身按同样格式回答，?fail 可模拟错误', async () => {
  const fetcher = async () => { throw new Error('should not send'); };
  const msgs = [opener, {who: 'you', text: 'Hi'}];
  assert.equal(await GuideAI.create({fetcher, wait: 0}).reply({guide: 'Freud', dream, msgs, standIn: () => 'A stand-in question?'}), 'A stand-in question?');
  await assert.rejects(GuideAI.create({fetcher, wait: 0, fail: 'REFUSED'}).reply({guide: 'Freud', dream, msgs, standIn: () => 'x'}), e => e.code === 'REFUSED' && !e.retry);
  const once = GuideAI.create({fetcher, wait: 0, fail: '1'});
  await assert.rejects(once.reply({guide: 'Freud', dream, msgs, standIn: () => 'x'}), e => e.code === 'UNAVAILABLE' && e.retry);
  assert.equal(await once.reply({guide: 'Freud', dream, msgs, standIn: () => 'Second time.'}), 'Second time.');
  const cardOnly = GuideAI.create({fetcher, wait: 0, fail: 'card:TIMEOUT'});
  assert.equal(await cardOnly.reply({guide: 'Freud', dream, msgs, standIn: () => 'Fine.'}), 'Fine.');
  await assert.rejects(cardOnly.card({guide: 'Freud', dream, msgs: [...msgs, {who: 'guide', text: 'Fine.'}], standIn: () => ({})}), e => e.code === 'TIMEOUT');
  const rules = await GuideAI.create({fetcher, wait: 0}).card({guide: 'Jung', dream, msgs: [...msgs, {who: 'guide', text: 'Hello'}], standIn: () => ({title: 'T', detail: 'D', reading: ''})});
  assert.deepEqual(Object.keys(rules), GuideAI.FIELDS);
  assert.equal(rules.reading, '');
});

test('回复和卡片的语言都跟随用户最近一条回答，提示里不再有“默认中文”', async () => {
  const sent = [];
  const reply = createReply({env: {OPENAI_API_KEY: 'synthetic-test-key-not-a-real-credential', OPENAI_MODEL: 'test-model'},
    makeClient: () => ({responses: {create: async request => { sent.push(request); return {status: 'completed', output: [], output_text: request.text ? JSON.stringify(card) : 'Ok?'}; }}})});
  const english = [{role: 'user', content: 'The wet sand felt calm.'}], chinese = [{role: 'user', content: '湿沙让我觉得平静。'}];
  for (const guide of ['Freud', 'Jung', 'Folklore']) {
    await reply({dream: 'I was in a library.', history: english}, guide, false);
    await reply({dream: 'I was in a library.', history: [...english, {role: 'assistant', content: '那份平静很重要。'}]}, guide, true);
    await reply({dream: '我梦见图书馆里涨潮。', history: chinese}, guide, false);
  }
  for (const request of sent) assert.doesNotMatch(request.instructions, /Chinese by default/);
  for (let i = 0; i < sent.length; i += 3) {
    assert.match(sent[i].instructions, /Reply in the language of the dreamer's latest message \(English/);
    assert.match(sent[i + 1].instructions, /Do not write in Chinese unless the dreamer does\.$/);
    assert.match(sent[i + 2].instructions, /Reply in Simplified Chinese/);
  }
});

test('三位向导都要求细节归属不变；卡片的“细节”只写一句，结尾问题不能重复对话里问过的', async () => {
  const sent = [];
  const reply = createReply({env: {OPENAI_API_KEY: 'synthetic-test-key-not-a-real-credential', OPENAI_MODEL: 'test-model'},
    makeClient: () => ({responses: {create: async request => { sent.push(request); return {status: 'completed', output: [], output_text: request.text ? JSON.stringify(card) : 'Ok?'}; }}})});
  const history = [{role: 'user', content: 'The wet sand felt calm.'}];
  for (const guide of ['Freud', 'Jung', 'Folklore']) {
    await reply({dream: 'I was in a library.', history}, guide, false);
    await reply({dream: 'I was in a library.', history: [...history, {role: 'assistant', content: 'What does calm bring to mind?'}]}, guide, true);
  }
  for (const request of sent) assert.match(request.instructions, /Keep each dream detail attached to what the dreamer attached it to/);
  for (const request of sent.filter(r => r.text)) {
    assert.match(request.instructions, /detail: Name the central dream image[^\n]*in one sentence/);
    assert.match(request.instructions, /do not repeat or lightly reword a question the guide already asked/);
  }
});

test('引用梦里的一句话：原样放在引号里，排在自己的话前面；只引用不写字也算一次回答', () => {
  const opener = {who: 'guide', text: 'Which moment stayed with you?'};
  assert.deepEqual(GuideAI.history([opener, {who: 'you', text: ' It felt calm. ', quote: 'The door turned into water.'}]),
    [{role: 'user', content: '“The door turned into water.”\nIt felt calm.'}]);
  assert.deepEqual(GuideAI.history([opener, {who: 'you', text: '', quote: '门变成了水。'}]), [{role: 'user', content: '“门变成了水。”'}]);
  assert.equal(GuideAI.said({text: 'Only words'}), 'Only words');
});
