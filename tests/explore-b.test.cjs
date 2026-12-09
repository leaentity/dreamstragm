const test = require('node:test');
const assert = require('node:assert/strict');
const {createServer} = require('../server/dev.cjs');

// The organize handler is a stub: these tests never reach OpenAI.
async function withServer(run) {
  const server = createServer({organizeHandler: (req, res) => { res.writeHead(200, {'Content-Type': 'application/json'}); res.end('{}'); }});
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try { await run(`http://127.0.0.1:${server.address().port}`); } finally { await new Promise(resolve => server.close(resolve)); }
}

test('B 探索页面及其引用的每个文件都能从同一服务器打开', async () => {
  await withServer(async url => {
    for (const pagePath of ['/explore/b/', '/explore/b/cta.html', '/explore/b/avatars.html', '/explore/b/petals.html', '/explore/b/patterns-layouts.html']) {
      const page = await fetch(url + pagePath);
      assert.equal(page.status, 200, pagePath);
      assert.match(page.headers.get('content-type'), /text\/html/);
      const html = await page.text();
      for (const [, src] of html.matchAll(/(?:src|href)="([^"#?]+)/g)) {
        const r = await fetch(new URL(src, url + pagePath));
        assert.equal(r.status, 200, `${pagePath} → ${src}`);
      }
    }
    const bare = await fetch(url + '/explore/b?ai=live', {redirect: 'manual'});
    assert.equal(bare.status, 301);
    assert.equal(bare.headers.get('location'), '/explore/b/?ai=live');
  });
});

test('探索目录里不在名单上的文件和目录不提供', async () => {
  await withServer(async url => {
    for (const file of ['explore/', 'explore/README.md', 'explore/FLOW_COMPARISON_1114.md', 'explore/b/lab.js', 'explore/b/greet.html',
      'explore/a/index.html', 'explore/c/index.html', 'explore/shared/', 'explore/shared/1114/', 'explore/index.html']) {
      assert.equal((await fetch(url + '/' + file)).status, 404, file);
    }
    assert.equal((await fetch(url + '/explore/b/', {method: 'POST'})).status, 404);
  });
});
