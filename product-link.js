const platforms = {
  TikTok: ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com', 'vt.tiktok.com', 'vm.tiktok.com', 'shop.tiktok.com'],
  Shopee: ['shopee.com.my', 'www.shopee.com.my', 's.shopee.com.my', 'my.shp.ee', 'shope.ee'],
  Threads: ['threads.net', 'www.threads.net', 'threads.com', 'www.threads.com'],
  YouTube: ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be']
};

function parseLink(value, expectedPlatform) {
  const url = new URL(value);
  const platform = Object.keys(platforms).find(name => platforms[name].includes(url.hostname));
  if (url.protocol !== 'https:' || url.port || url.username || url.password ||
      !platform || (expectedPlatform && platform !== expectedPlatform)) {
    throw new Error('Gunakan pautan HTTPS awam TikTok, Shopee, Threads atau YouTube.');
  }
  return { url, platform };
}

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
function clean(value, limit = 1800) {
  if (typeof value !== 'string') return '';
  return value.replace(/<[^>]+>/g, ' ').replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (match, entity) => {
    if (!entity.startsWith('#')) return entities[entity.toLowerCase()] || match;
    const code = /^#x/i.test(entity) ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : match;
  }).trim().slice(0, limit);
}

function findProduct(data) {
  if (Array.isArray(data)) {
    for (const item of data) {
      const product = findProduct(item);
      if (product) return product;
    }
  } else if (data && typeof data === 'object') {
    if ([data['@type']].flat().includes('Product')) return data;
    return findProduct(data['@graph']) || findProduct(data.mainEntity);
  }
}

function attributes(tag) {
  return Object.fromEntries(Array.from(tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g),
    ([, name, double, single, unquoted]) => [name.toLowerCase(), double ?? single ?? unquoted]));
}

function extractDetails(html, embed = {}) {
  const meta = new Map();
  for (const [tag] of html.matchAll(/<meta\b(?:"[^"]*"|'[^']*'|[^'">])*>/gi)) {
    const attr = attributes(tag);
    meta.set((attr.property || attr.name || '').toLowerCase(), attr.content);
  }
  let product;
  for (const [, tag, json] of html.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script\s*>/gi)) {
    if (attributes(tag).type !== 'application/ld+json') continue;
    try { product = findProduct(JSON.parse(json)); } catch { continue; }
    if (product) break;
  }
  const details = clean(product?.description || meta.get('og:description') || meta.get('description'));
  const fact = (value, label) => clean(
    (Array.isArray(value) ? value : [value]).map(item => item?.name ?? item).filter(item => typeof item === 'string').join(', ') ||
    details.match(new RegExp('(?:^|[\\n;|])\\s*(?:' + label + ')\\s*[:：]\\s*([^\\n;|]+)', 'i'))?.[1], 180
  );
  return {
    name: clean(product?.name || embed.title || meta.get('og:title') || meta.get('twitter:title'), 180),
    material: fact(product?.material, 'material|bahan|fabrik'),
    size: fact(product?.size, 'saiz|size|ukuran'),
    details,
    verifiedName: Boolean(product?.name)
  };
}

async function readPage(url, platform, { signal, fetchPage = fetch } = {}) {
  for (let redirects = 0; redirects <= 4; redirects++) {
    const response = await fetchPage(url, { redirect: 'manual', signal, headers: { Accept: 'text/html,application/json' } });
    const location = response.headers.get('location');
    if ([301, 302, 303, 307, 308].includes(response.status) && location) {
      await response.body?.cancel();
      url = parseLink(new URL(location, url).href, platform).url;
      continue;
    }
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      return '';
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let body = '';
    let bytes = 0;
    try {
      while (bytes < 1024 * 1024) {
        const { value, done } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        body += decoder.decode(value.subarray(0, Math.max(0, value.byteLength - Math.max(0, bytes - 1024 * 1024))), { stream: true });
      }
      return body + decoder.decode();
    } finally {
      await reader.cancel().catch(() => {});
    }
  }
  return '';
}

async function importProduct(url, platform) {
  const signal = AbortSignal.timeout(8500);
  const page = readPage(url, platform, { signal }).catch(() => '');
  const endpoint = platform === 'YouTube' ? 'https://www.youtube.com/oembed' :
    platform === 'TikTok' ? 'https://www.tiktok.com/oembed' : '';
  const embed = endpoint ? readPage(new URL(endpoint + '?url=' + encodeURIComponent(url.href) + '&format=json'),
    platform, { signal }).then(JSON.parse).catch(() => ({})) : {};
  const result = extractDetails(await page, await embed);
  if (/^(shopee|tiktok|threads|youtube)(\s*[|–-].*)?$/i.test(result.name)) result.name = '';
  return { ...result, platform };
}

module.exports = { parseLink, extractDetails, readPage, importProduct };
