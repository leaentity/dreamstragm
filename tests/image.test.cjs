const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {createGenerator, createImageHandler} = require('../server/image.cjs');
const {createServer} = require('../server/dev.cjs');

const fixture = readFileSync(require.resolve('./fixtures/image.jpg'));
const scene = {description: 'A paper boat under a lavender moon.', style: 'Paper daydream'};

test('decodes a JPEG from the configured OpenAI image model', async () => {
  const generate = createGenerator({
    env: {OPENAI_API_KEY: 'fixture-key', OPENAI_IMAGE_MODEL: 'fixture-model'},
    makeClient: options => {
      assert.equal(options.maxRetries, 0);
      return {images: {generate: async request => {
        assert.equal(request.model, 'fixture-model');
        assert.equal(request.n, 1);
        assert.equal(request.output_format, 'jpeg');
        assert.ok(request.prompt.includes(scene.description));
        return {data: [{b64_json: fixture.toString('base64')}]};
      }}};
    },
  });
  assert.deepEqual(await generate(scene), fixture);
});

test('image endpoint rejects cross-origin requests and blocks overlapping generation', async t => {
  let finish;
  let started;
  const inFlight = new Promise(resolve => { started = resolve; });
  const server = createServer({imageHandler: createImageHandler({
    generate: () => new Promise(resolve => {
      finish = () => resolve(fixture);
      started();
    }),
  })});
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(() => { finish?.(); server.closeAllConnections(); server.close(); });
  const origin = 'http://127.0.0.1:' + server.address().port;
  const post = (body, source = origin) => fetch(origin + '/api/image', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Origin: source},
    body: JSON.stringify(body),
  });
  assert.equal((await post(scene, 'https://example.com')).status, 403);
  assert.equal((await post({...scene, style: 'other'})).status, 400);
  const first = post(scene);
  await inFlight;
  try {
    assert.equal((await post(scene)).status, 429);
  } finally {
    finish();
  }
  const response = await first;
  assert.equal(response.headers.get('content-type'), 'image/jpeg');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), fixture);
});

test('picture quality follows OPENAI_IMAGE_QUALITY, medium by default', async () => {
  const {qualityOf} = require('../server/image.cjs');
  assert.equal(qualityOf({}), 'medium');
  assert.equal(qualityOf({OPENAI_IMAGE_QUALITY: ' High '}), 'high');
  assert.equal(qualityOf({OPENAI_IMAGE_QUALITY: 'low'}), 'low');
  assert.equal(qualityOf({OPENAI_IMAGE_QUALITY: 'ultra'}), 'medium');
  let sent;
  const generate = createGenerator({
    env: {OPENAI_API_KEY: 'fixture-key', OPENAI_IMAGE_QUALITY: 'low'},
    makeClient: () => ({images: {generate: async request => { sent = request; return {data: [{b64_json: fixture.toString('base64')}]}; }}}),
  });
  await generate({description: 'A greenhouse on the sea.', style: 'Watercolour'});
  assert.equal(sent.quality, 'low');
  assert.match(sent.prompt, /watercolour/i);
  assert.match(sent.prompt, /single scene/i);
  assert.match(sent.prompt, /not a comic/i);
});

test('every picture style the formal app offers is one the server accepts', () => {
  const b = readFileSync(require.resolve('../explore/b/b.js'), 'utf8');
  const offered = JSON.parse(b.match(/const STYLES = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
  const server = readFileSync(require.resolve('../server/image.cjs'), 'utf8');
  for (const style of offered) assert.match(server, new RegExp(`\\['${style}',`), style);
});
