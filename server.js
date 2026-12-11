require('dotenv').config();
const express = require('express');
const multer = require('multer');
const OpenAI = require('openai');
const { toFile } = require('openai/uploads');
const path = require('path');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { parseLink, importProduct } = require('./product-link');
const { submitVideo, videoStatus, verifyToken } = require('./video-ai');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const legacyModel = 'gpt-image-2.6-flare';
const configuredModel = process.env.OPENAI_IMAGE_MODEL;
const MODEL = !configuredModel || configuredModel === legacyModel ? 'gpt-image-1.5' : configuredModel;
const referenceTypes = ['image/png', 'image/jpeg', 'image/webp'];
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024, files: 12 },
  fileFilter: (_req, file, cb) => {
    if (!referenceTypes.includes(file.mimetype)) return cb(new Error('Fail rujukan mestilah gambar (JPG, PNG atau WEBP).'));
    cb(null, true);
  }
});

const videoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024, files: 1, fields: 2 },
  fileFilter: (_req, file, cb) => {
    if (!referenceTypes.includes(file.mimetype)) return cb(new Error('Rujukan video mesti JPG, PNG atau WEBP.'));
    cb(null, true);
  }
});

app.disable('x-powered-by');
// Permit the Android PWA to call this backend when the frontend is hosted separately.
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGIN || '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use(express.static(path.join(__dirname, 'app')));
app.get('/api/health', (_req, res) => res.json({
  ok: true,
  imageGenerationConfigured: Boolean(process.env.OPENAI_API_KEY),
  videoGenerationConfigured: Boolean(process.env.FAL_KEY),
  model: MODEL,
  endpoint: '/api/generate-image'
}));

app.post('/api/import-product', express.json({ limit: '4kb' }), async (req, res) => {
  let parsed;
  try {
    parsed = parseLink(req.body?.url);
  } catch {
    return res.status(400).json({ error: 'Gunakan pautan HTTPS awam TikTok, Shopee, Threads atau YouTube.' });
  }
  const result = await importProduct(parsed.url, parsed.platform);
  if (!result.name && !result.details && !result.material && !result.size) {
    return res.status(422).json({ error: 'Maklumat awam tidak ditemui. Semak pautan atau isi butiran produk secara manual.' });
  }
  res.json(result);
});

function videoError(res, error) {
  const messages = {
    401: 'Sambungan akaun video gagal. Semak tetapan FAL_KEY pada server.',
    403: 'Akaun ini belum mempunyai akses kepada model video.',
    422: 'Penyedia menolak prompt atau rujukan video.',
    429: 'Had penyedia video dicapai. Semak kredit dan had penggunaan.'
  };
  res.status(messages[error.status] ? error.status : 502).json({
    error: messages[error.status] || 'Penyedia video gagal memproses permintaan. Cuba lagi.'
  });
}

app.post('/api/generate-video', videoUpload.single('reference'), async (req, res) => {
  const key = process.env.FAL_KEY;
  if (!key) return res.status(503).json({ error: 'Penjana video belum disambungkan. Tetapkan FAL_KEY pada server.' });
  const { prompt, duration } = req.body || {};
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 2500 || !['10', '15'].includes(duration)) {
    return res.status(400).json({ error: 'Masukkan prompt sehingga 2,500 aksara dan pilih 10 atau 15 saat.' });
  }
  try {
    const token = await submitVideo({ key, prompt: prompt.trim(), duration, file: req.file });
    res.status(202).json({ token });
  } catch (error) {
    videoError(res, error);
  }
});

app.get('/api/video-status/:token', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const key = process.env.FAL_KEY;
  const id = key && verifyToken(req.params.token, key);
  if (!id) return res.status(404).json({ error: 'Tugasan video tidak sah atau telah tamat tempoh.' });
  try {
    res.json(await videoStatus(id, key));
  } catch (error) {
    videoError(res, error);
  }
});

app.get('/api/video-status/:token/download', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const key = process.env.FAL_KEY;
  const id = key && verifyToken(req.params.token, key);
  if (!id) return res.status(404).json({ error: 'Tugasan video tidak sah atau telah tamat tempoh.' });
  try {
    const job = await videoStatus(id, key);
    if (job.status !== 'completed') return res.status(409).json({ error: 'Video belum siap.' });
    const response = await fetch(job.url, { redirect: 'error', signal: AbortSignal.timeout(120000) });
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      throw new Error('Video tidak dapat dimuat turun.');
    }
    res.set('Content-Type', 'video/mp4').attachment('AiAnis-Video-AI.mp4');
    await pipeline(Readable.fromWeb(response.body), res);
  } catch (error) {
    if (!res.headersSent && !res.destroyed) videoError(res, error);
  }
});

app.post('/api/generate-image', upload.array('references', 12), async (req, res) => {
  if (!process.env.OPENAI_API_KEY) {
    return res.status(503).json({ error: 'API key belum disediakan. Masukkan OPENAI_API_KEY dalam fail .env di folder AiAnis, kemudian restart server.' });
  }
  const prompt = String(req.body?.prompt || '').trim();
  if (!prompt) return res.status(400).json({ error: 'Prompt gambar kosong. Tekan Jana Prompt Gambar dahulu.' });

  const sizeByRatio = {
    '9:16': '1024x1536',
    '3:4': '1024x1536',
    '1:1': '1024x1024',
    '16:9': '1536x1024'
  };
  const ratio = req.body?.ratio;
  const size = Object.hasOwn(sizeByRatio, ratio) ? sizeByRatio[ratio] : sizeByRatio['9:16'];
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 240000, maxRetries: 1 });
  try {
    const refs = req.files || [];
    const result = refs.length
      ? await client.images.edit({
          model: MODEL,
          image: await Promise.all(refs.map((f, i) => toFile(f.buffer, f.originalname || `reference-${i + 1}.png`, { type: f.mimetype }))),
          prompt,
          size,
          n: 1,
          output_format: 'png'
        })
      : await client.images.generate({ model: MODEL, prompt, size, n: 1, output_format: 'png' });

    const image = result.data?.[0]?.b64_json;
    if (!image) throw new Error('API tidak memulangkan imej. Cuba sekali lagi atau semak akses model pada akaun API.');
    res.json({ image: `data:image/png;base64,${image}`, model: MODEL, size });
  } catch (err) {
    console.error('Image generation failed:', err?.status || 'provider-error');
    const status = Number(err?.status) || 502;
    let message = 'Ralat semasa menjana imej.';
    if (status === 401) message = 'API key tidak sah. Semak OPENAI_API_KEY dalam fail .env.';
    else if (status === 403) message = 'Akses imej AI belum dibenarkan untuk projek API ini. Semak pengesahan organisasi dan akses model.';
    else if (status === 429) message = 'Had penggunaan atau kredit API tidak mencukupi. Semak billing dan usage limit akaun API.';
    else if (status === 400) message = 'Permintaan imej ditolak. Semak prompt atau format gambar rujukan.';
    else if (status === 404) message = 'Model atau endpoint imej tidak ditemui. Semak OPENAI_IMAGE_MODEL dalam fail .env.';
    else if (status === 413) message = 'Jumlah/saiz gambar rujukan terlalu besar. Cuba kurangkan bilangan atau saiz gambar.';
    res.status(status >= 400 && status < 600 ? status : 502).json({ error: message });
  }
});

app.use((err, _req, res, _next) => {
  console.error('Request rejected:', err.code || err.type || 'invalid-request');
  const message = err.code === 'LIMIT_FILE_SIZE'
    ? 'Rujukan video maksimum 6 MB dan setiap rujukan gambar maksimum 12 MB.'
    : err.code === 'LIMIT_FILE_COUNT'
      ? 'Maksimum 12 gambar rujukan sahaja.'
      : (err.type ? 'Format permintaan tidak sah atau terlalu besar.' : err.message || 'Permintaan tidak berjaya.');
  res.status(400).json({ error: message });
});

app.listen(PORT, () => console.log(`Ai.Anis berjalan di http://localhost:${PORT}`));
