const test = require('node:test');
const assert = require('node:assert/strict');
const {createServer, createAccess} = require('../server/dev.cjs');

// Every AI handler here is a stub that only counts calls: these tests never reach OpenAI.
async function withServer(access, run) {
  const calls = [];
  const stub = name => (req, res) => { calls.push(name); res.writeHead(200, {'Content-Type': 'application/json'}); res.end('{}'); };
  const server = createServer({access, organizeHandler: stub('organize'), imageHandler: stub('image'), dreamChatHandler: (req, res, guide, forCard) => stub(guide + (forCard ? ' card' : ''))(req, res)});
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  const post = (path, code) => fetch(url + path, {method: 'POST', headers: {'Content-Type': 'application/json', ...(code ? {'X-Access-Code': code} : {})}, body: '{}'});
  try { await run({url, post, calls}); } finally { await new Promise(resolve => server.close(resolve)); }
}

test('访问码：本机不需要；公开部署没设访问码时 AI 关闭；设了就必须带对的访问码', () => {
  const req = code => ({headers: code ? {'x-access-code': code} : {}});
  assert.equal(createAccess({code: ''})(req()), null);
  assert.equal(createAccess({code: '', publicHost: true})(req('anything')), 'MISSING_CONFIG');
  const check = createAccess({code: ' moon-tide ', publicHost: true});
  assert.equal(check(req()), 'ACCESS_REQUIRED');
  assert.equal(check(req('moon')), 'ACCESS_REQUIRED');
  assert.equal(check(req('moon-tide')), null);
  assert.equal(check(req(' moon-tide ')), null);
});

test('猜错太多次后暂时拒绝，过了时间窗口恢复', () => {
  let now = 0;
  const check = createAccess({code: 'moon-tide', clock: () => now, maxFailures: 3, window: 1000});
  for (let i = 0; i < 3; i++) assert.equal(check({headers: {'x-access-code': 'nope'}}), 'ACCESS_REQUIRED');
  assert.equal(check({headers: {'x-access-code': 'moon-tide'}}), 'RATE_LIMITED');
  now = 1001;
  assert.equal(check({headers: {'x-access-code': 'moon-tide'}}), null);
});

test('没有访问码的 AI 请求在服务端就被挡下，不会走到 OpenAI 那一步', async () => {
  await withServer(createAccess({code: 'moon-tide', publicHost: true}), async ({post, calls}) => {
    for (const path of ['/api/organize', '/api/image', '/api/freud', '/api/jung/card', '/api/folklore']) {
      const r = await post(path);
      assert.equal(r.status, 401, path);
      assert.deepEqual(await r.json(), {error: {code: 'ACCESS_REQUIRED'}});
      assert.equal((await post(path, 'wrong')).status, 401, path);
    }
    assert.deepEqual(calls, []);
    assert.equal((await post('/api/jung', 'moon-tide')).status, 200);
    assert.equal((await post('/api/jung/card', 'moon-tide')).status, 200);
    assert.deepEqual(calls, ['Jung', 'Jung card']);
  });
});

test('/api/access 只核对访问码：对的返回 204，错的返回 401，都不调用 AI', async () => {
  await withServer(createAccess({code: 'moon-tide', publicHost: true}), async ({url, post, calls}) => {
    assert.equal((await post('/api/access', 'moon-tide')).status, 204);
    assert.equal((await post('/api/access', 'nope')).status, 401);
    assert.equal((await fetch(url + '/api/access')).status, 405);
    assert.deepEqual(calls, []);
  });
  await withServer(createAccess({code: '', publicHost: true}), async ({post}) => {
    const r = await post('/api/access', 'anything');
    assert.equal(r.status, 503);
    assert.deepEqual(await r.json(), {error: {code: 'MISSING_CONFIG'}});
  });
});

test('装到主屏幕的文件都能打开，类型正确；离线脚本在根地址', async () => {
  await withServer(createAccess({code: ''}), async ({url}) => {
    const manifest = await fetch(url + '/manifest.webmanifest');
    assert.equal(manifest.status, 200);
    assert.match(manifest.headers.get('content-type'), /application\/manifest\+json/);
    const m = await manifest.json();
    assert.equal(m.start_url, '/');
    assert.equal(m.display, 'standalone');
    for (const icon of m.icons) {
      const r = await fetch(url + icon.src);
      assert.equal(r.status, 200, icon.src);
      assert.equal(r.headers.get('content-type'), icon.type);
    }
    const sw = await fetch(url + '/sw.js');
    assert.equal(sw.status, 200);
    assert.match(sw.headers.get('content-type'), /javascript/);
    assert.match(await sw.text(), /startsWith\('\/api\/'\)/);
    for (const hidden of ['/.env', '/server/dev.cjs', '/explore/b/sw.js/../../../.env', '/icons/../../.env']) {
      assert.equal((await fetch(url + hidden)).status, 404, hidden);
    }
  });
});
