const { createHmac, timingSafeEqual } = require('node:crypto');

const models = {
  text: 'fal-ai/kling-video/v3/pro/text-to-video',
  image: 'fal-ai/kling-video/v3/pro/image-to-video'
};
const queue = 'https://queue.fal.run/';
const requestIdPattern = /^[a-z0-9-]{12,80}$/i;

function signature(value, key) {
  return createHmac('sha256', key).update('ai-anis-video:' + value).digest('base64url');
}

function issueToken(id, key) {
  if (!requestIdPattern.test(id || '')) throw new Error('ID tugasan video tidak sah.');
  const value = id + '.' + (Date.now() + 3600_000);
  return value + '.' + signature(value, key);
}

function verifyToken(token, key) {
  const [id, expiration, signed, extra] = String(token || '').split('.');
  if (extra !== undefined || !requestIdPattern.test(id) || !/^\d{13}$/.test(expiration) ||
      Number(expiration) <= Date.now() || !/^[a-z0-9_-]{43}$/i.test(signed)) return null;
  return timingSafeEqual(Buffer.from(signed), Buffer.from(signature(id + '.' + expiration, key))) ? id : null;
}

async function falRequest(path, key, input) {
  const response = await fetch(queue + path, {
    method: input ? 'POST' : 'GET',
    headers: { Authorization: 'Key ' + key, 'Content-Type': 'application/json' },
    body: input ? JSON.stringify(input) : undefined,
    redirect: 'error',
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) {
    await response.body?.cancel();
    const error = new Error('Ralat penyedia video.');
    error.status = response.status;
    throw error;
  }
  return response.json();
}

async function submitVideo({ key, prompt, duration, file }) {
  const input = { prompt, duration, generate_audio: true };
  if (file) input.start_image_url = 'data:' + file.mimetype + ';base64,' + file.buffer.toString('base64');
  else input.aspect_ratio = '9:16';
  const job = await falRequest(file ? models.image : models.text, key, input);
  return issueToken(job.request_id, key);
}

async function videoStatus(id, key) {
  const path = 'fal-ai/kling-video/requests/' + id;
  const job = await falRequest(path + '/status', key);
  if (job.status === 'IN_QUEUE') return { status: 'queued' };
  if (job.status === 'IN_PROGRESS') return { status: 'running' };
  if (job.status !== 'COMPLETED') return { status: 'failed' };
  const output = await falRequest(path, key);
  const video = new URL(output.video?.url);
  if (video.protocol !== 'https:' || video.port || video.username || video.password ||
      !(video.hostname === 'fal.media' || video.hostname.endsWith('.fal.media'))) {
    throw new Error('URL video tidak sah.');
  }
  return { status: 'completed', url: video.href };
}

module.exports = { submitVideo, videoStatus, verifyToken };
