require('dotenv').config();
const express = require('express');
const multer = require('multer');
const OpenAI = require('openai');
const { toFile } = require('openai/uploads');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const MODEL = process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2.6-flare';
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024, files: 12 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype || !file.mimetype.startsWith('image/')) return cb(new Error('Fail rujukan mestilah gambar (JPG, PNG atau WEBP).'));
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
  model: MODEL,
  endpoint: '/api/generate-image'
}));

app.post('/api/generate-image', (req, res, next) => {
  upload.array('references', 12)(req, res, err => err ? next(err) : next());
}, async (req, res) => {
  if (!process.env.OPENAI_API_KEY) {
    return res.status(503).json({ error: 'API key belum disediakan. Masukkan OPENAI_API_KEY dalam fail .env di folder AiAnis, kemudian restart server.' });
  }
  const prompt = String(req.body.prompt || '').trim();
  if (!prompt) return res.status(400).json({ error: 'Prompt gambar kosong. Tekan Jana Prompt Gambar dahulu.' });

  // All dimensions are divisible by 16 and match the requested aspect ratio.
  const sizeByRatio = {
    '9:16': '864x1536',
    '3:4': '1152x1536',
    '1:1': '1024x1024',
    '16:9': '1536x864'
  };
  const size = sizeByRatio[req.body.ratio] || sizeByRatio['9:16'];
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
    console.error('Image generation error:', err);
    const status = Number(err?.status) || 502;
    let message = err?.message || 'Ralat semasa menjana imej.';
    if (status === 401) message = 'API key tidak sah. Semak OPENAI_API_KEY dalam fail .env.';
    else if (status === 403) message = 'Akses imej AI belum dibenarkan untuk projek API ini. Semak pengesahan organisasi dan akses model.';
    else if (status === 429) message = 'Had penggunaan atau kredit API tidak mencukupi. Semak billing dan usage limit akaun API.';
    else if (status === 400) message = `Permintaan imej ditolak: ${message}`;
    else if (status === 404) message = 'Model atau endpoint imej tidak ditemui. Semak OPENAI_IMAGE_MODEL dalam fail .env.';
    else if (status === 413) message = 'Jumlah/saiz gambar rujukan terlalu besar. Cuba kurangkan bilangan atau saiz gambar.';
    res.status(status >= 400 && status < 600 ? status : 502).json({ error: message });
  }
});

app.use((err, _req, res, _next) => {
  console.error('Request error:', err);
  const message = err.code === 'LIMIT_FILE_SIZE'
    ? 'Saiz setiap gambar rujukan mestilah 12MB atau kurang.'
    : err.code === 'LIMIT_FILE_COUNT'
      ? 'Maksimum 12 gambar rujukan sahaja.'
      : (err.message || 'Permintaan tidak berjaya.');
  res.status(400).json({ error: message });
});

app.listen(PORT, () => console.log(`Ai.Anis berjalan di http://localhost:${PORT}`));
