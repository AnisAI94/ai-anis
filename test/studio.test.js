const test = require('node:test');
const assert = require('node:assert/strict');
const { parseLink, extractDetails, readPage } = require('../product-link');
const { submitVideo, videoStatus, verifyToken } = require('../video-ai');

test('accepts only known HTTPS platform hosts and checks every redirect', async () => {
  for (const [url, platform] of [
    ['https://vt.tiktok.com/example', 'TikTok'],
    ['https://s.shopee.com.my/example', 'Shopee'],
    ['https://www.threads.com/@shop/post/example', 'Threads'],
    ['https://youtu.be/example', 'YouTube']
  ]) assert.equal(parseLink(url).platform, platform);

  for (const value of ['http://youtu.be/x', 'https://youtu.be.example.com/x', 'https://www.youtube.com:444/x', 'https://user@www.youtube.com/x']) {
    assert.throws(() => parseLink(value));
  }
  const { url, platform } = parseLink('https://vt.tiktok.com/example');
  await assert.rejects(readPage(url, platform, {
    fetchPage: async () => Response.redirect('https://example.com/private')
  }));
});

test('imports structured product facts and leaves unavailable facts empty', () => {
  const data = extractDetails(`<script type="application/ld+json">
   {"@graph":[{"@type":["Thing","Product"],"name":"Blaus &amp; Skirt",
   "description":"Kemasan rapi","material":"Kapas","size":["S","M"]}]}
   </script>`);
  assert.deepEqual(data, { name: 'Blaus & Skirt', material: 'Kapas', size: 'S, M', details: 'Kemasan rapi', verifiedName: true });
  assert.deepEqual(extractDetails('<meta content="Butiran awam" name="description">', { title: 'Review produk' }), {
    name: 'Review produk', material: '', size: '', details: 'Butiran awam', verifiedName: false
  });
  assert.equal(extractDetails('<meta property="og:description" content="Ringan; Saiz: XL; Material: Linen">').material, 'Linen');
});

test('submits both video modes and checks signed queue results', async t => {
  const key = 'unit-test-placeholder';
  const id = '12345678-abcd-1234';
  const api = 'https://queue.fal.run/fal-ai/kling-video/';
  let outputUrl = 'https://v3.fal.media/files/test.mp4';
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.headers.Authorization, 'Key ' + key);
    if (options.method === 'POST') return Response.json({ request_id: id });
    if (url.endsWith('/status')) return Response.json({ status: 'COMPLETED' });
    return Response.json({ video: { url: outputUrl } });
  });
  const token = await submitVideo({ key, prompt: 'Blaus', duration: '10' });
  assert.equal(verifyToken(token, key), id);
  assert.equal(verifyToken(token, 'another-placeholder'), null);
  assert.equal(verifyToken(token + '1', key), null);
  assert.equal(verifyToken('', key), null);
  const [url, options] = fetchMock.mock.calls[0].arguments;
  assert.equal(url, api + 'v3/pro/text-to-video');
  assert.deepEqual(JSON.parse(options.body), { prompt: 'Blaus', duration: '10', generate_audio: true, aspect_ratio: '9:16' });
  await submitVideo({ key, prompt: 'Blaus', duration: '15', file: { mimetype: 'image/png', buffer: Buffer.from('fixture') } });
  assert.equal(fetchMock.mock.calls[1].arguments[0], api + 'v3/pro/image-to-video');
  assert.match(JSON.parse(fetchMock.mock.calls[1].arguments[1].body).start_image_url, /^data:image\/png;base64,/);
  assert.deepEqual(await videoStatus(id, key), { status: 'completed', url: outputUrl });
  outputUrl = 'https://fal.media.example.test/unsafe';
  await assert.rejects(videoStatus(id, key));
});
