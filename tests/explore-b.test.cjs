const test = require('node:test');
const assert = require('node:assert/strict');
const {createServer} = require('../server/dev.cjs');

// The organize handler is a stub: these tests never reach OpenAI.
async function withServer(run) {
  const server = createServer({organizeHandler: (req, res) => { res.writeHead(200, {'Content-Type': 'application/json'}); res.end('{}'); }});
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try { await run(`http://127.0.0.1:${server.address().port}`); } finally { await new Promise(resolve => server.close(resolve)); }
}

test('正式版（B）在 /，旧版在 /classic/，探索对比页仍在原地址，引用的文件都能打开', async () => {
  await withServer(async url => {
    for (const pagePath of ['/', '/petals.html', '/classic/', '/explore/b/', '/explore/b/cta.html', '/explore/b/avatars.html', '/explore/b/petals.html', '/explore/b/patterns-layouts.html']) {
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
    const classic = await fetch(url + '/classic', {redirect: 'manual'});
    assert.equal(classic.status, 301);
    assert.equal(classic.headers.get('location'), '/classic/');
    assert.match(await (await fetch(url + '/')).text(), /src="b\.js/);
    assert.match(await (await fetch(url + '/classic/')).text(), /src="app\.js/);
  });
});

test('探索目录里不在名单上的文件和目录不提供', async () => {
  await withServer(async url => {
    for (const file of ['explore/', 'explore/README.md', 'explore/FLOW_COMPARISON_1114.md', 'explore/b/lab.js', 'explore/b/greet.html',
      'explore/a/index.html', 'explore/c/index.html', 'explore/shared/', 'explore/shared/1114/', 'explore/index.html',
      'shared/', 'shared/1114/SOURCE.md', 'cta.html', 'lab.js', 'app.js', 'style.css', 'classic/explore/b/b.js', 'classic/server/dev.cjs']) {
      assert.equal((await fetch(url + '/' + file)).status, 404, file);
    }
    assert.equal((await fetch(url + '/explore/b/', {method: 'POST'})).status, 404);
  });
});
