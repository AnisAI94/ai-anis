function productFacts() {
 const fields = [['productMaterial', 'Material'], ['productSize', 'Saiz'], ['productDetails', 'Butiran']];
 return fields.map(([id, label]) => [label, $(id).value.trim()])
  .filter(([, value]) => value).map(([label, value]) => label + ': ' + value).join(' | ');
}

async function studioRequest(path, options = {}, base = imageApiBase()) {
 const response = await fetch(base + '/api/' + path, {
  cache: 'no-store', signal: AbortSignal.timeout(30000), ...options
 });
 const data = await response.json().catch(() => ({}));
 if (!response.ok) throw new Error(data.error || 'Server gagal (HTTP ' + response.status + ').');
 return data;
}

let currentImport;
async function importLink(link) {
 currentImport?.abort();
 const controller = new AbortController();
 currentImport = controller;
 const button = $('pasteLink'), status = $('importStatus');
 const fields = { name: 'product', material: 'productMaterial', size: 'productSize', details: 'productDetails' };
 const startingValues = Object.fromEntries([...Object.values(fields), 'imageProduct'].map(id => [id, $(id).value]));
 status.textContent = 'Mencari maklumat produk awam…';
 button.disabled = true;
 try {
  const data = await studioRequest('import-product', {
   method: 'POST', headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({ url: link }), signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)])
  });
  if (currentImport !== controller || $('productLink').value.trim() !== link) return;
  Object.entries(fields).forEach(([key, id]) => {
   if (data[key] && $(id).value === startingValues[id]) $(id).value = data[key];
  });
  if (data.name && $('imageProduct').value === startingValues.imageProduct) $('imageProduct').value = data.name;
  const missing = [['name', 'nama'], ['material', 'material'], ['size', 'saiz'], ['details', 'butiran']]
   .filter(([key]) => !data[key]).map(([, label]) => label);
  status.textContent = 'Maklumat ' + data.platform + ' dimuatkan.' +
   (data.name && !data.verifiedName ? ' Semak nama produk kerana ia diambil daripada tajuk hantaran.' : '') +
   (missing.length ? ' Isi secara manual jika perlu: ' + missing.join(', ') + '.' : '');
 } catch (error) {
  if (!controller.signal.aborted) status.textContent = 'Import gagal. ' + error.message;
 } finally {
  if (currentImport === controller) button.disabled = false;
 }
}

const linkInput = $('productLink');
linkInput.addEventListener('input', () => {
 currentImport?.abort();
 $('pasteLink').disabled = false;
 $('importStatus').textContent = 'Tekan Tampal & import untuk membaca pautan.';
});
linkInput.addEventListener('paste', event => {
 const value = event.clipboardData?.getData('text').trim();
 if (!value) return;
 event.preventDefault();
 linkInput.value = value;
 importLink(value);
});
linkInput.addEventListener('keydown', event => {
 if (event.key === 'Enter') $('pasteLink').click();
});
$('pasteLink').onclick = async () => {
 if (!linkInput.value.trim()) {
  try { linkInput.value = (await navigator.clipboard.readText()).trim(); } catch { linkInput.focus(); }
 }
 const link = linkInput.value.trim();
 if (link) importLink(link);
 else $('importStatus').textContent = 'Tampal pautan terus ke dalam ruangan pautan.';
};

$('generateThumbPrompt').onclick = () => {
 const name = $('thumbName').value.trim() || $('imageProduct').value.trim() || product();
 const headline = $('thumbTitle').value.trim() || 'TENGOK DETAIL!';
 $('thumbPrompt').textContent = [
  'Cipta thumbnail TikTok 9:16 untuk ' + name + '.',
  'Gunakan close-up produk dengan satu titik fokus, cahaya sisi lembut dan latar emerald gelap yang membingkai produk.',
  'Paparkan tekstur dan kemasan produk dengan jelas. Kekalkan warna, corak dan bentuk produk mengikut rujukan.',
  'Letakkan headline “' + headline + '” pada ruang kosong di bahagian tengah atas. Gunakan fon sans serif tebal berwarna putih dengan kontras tinggi.',
  'Pastikan teks kekal dalam zon selamat dan produk mudah dikenali pada skrin telefon. Elakkan watermark dan teks tambahan.',
  productFacts()
 ].filter(Boolean).join('\n');
};

async function cropGeneratedImage(src, ratio) {
 const image = new Image();
 image.src = src;
 await image.decode();
 const [width, height] = ratio.split(':').map(Number);
 const scale = Math.floor(Math.min(image.naturalWidth / width, image.naturalHeight / height));
 const canvas = document.createElement('canvas');
 canvas.width = width * scale;
 canvas.height = height * scale;
 if (canvas.width === image.naturalWidth && canvas.height === image.naturalHeight) return src;
 canvas.getContext('2d').drawImage(image, (canvas.width - image.naturalWidth) / 2, (canvas.height - image.naturalHeight) / 2);
 return canvas.toDataURL('image/png');
}

let videoDownload;
$('generateVideoAI').onclick = async () => {
 const button = $('generateVideoAI'), status = $('videoStatus'), duration = $('aiVideoDuration').value;
 const reference = referenceFiles.video[0]?.file;
 if (!$('product').value.trim()) {
  status.textContent = 'Isi nama produk dahulu.';
  $('product').focus();
  return;
 }
 if (reference && (reference.size > 6 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(reference.type))) {
  status.textContent = 'Gambar pertama mesti JPG, PNG atau WEBP sehingga 6 MB.';
  return;
 }
 button.disabled = true;
 status.textContent = 'Menghantar permintaan video…';
 const base = imageApiBase();
 try {
  const fields = new FormData();
  const notes = $('notes').value.trim();
  const prompt = [
   'Create a vertical 9:16 TikTok affiliate product ad lasting ' + duration + ' seconds for ' + product() + '.',
   'Product facts: ' + productFacts(), 'Style: ' + styles[+$('style').value],
   'Camera: ' + cameras[+$('camera').value], hooks[+$('hook').value],
   'Open with a clean hero shot, transition to a close-up demonstration and end with a clear product reveal.',
   'Preserve product shape, colors, materials and proportions. Keep all scenes visually consistent.',
   'Voiceover in natural Malay: ' + voices[+$('voice').value], notes
  ].filter(Boolean).join('\n');
  fields.append('prompt', prompt.slice(0, 2500));
  fields.append('duration', duration);
  if (reference) fields.append('reference', reference, reference.name);
  const { token } = await studioRequest('generate-video', { method: 'POST', body: fields }, base);
  if (!token) throw new Error('ID tugasan video tidak diterima.');
  const jobPath = 'video-status/' + encodeURIComponent(token);
  const deadline = Date.now() + 15 * 60000;
  let failures = 0;
  while (Date.now() < deadline) {
   status.textContent = 'Video sedang diproses. Biarkan tab ini terbuka.';
   await new Promise(resolve => setTimeout(resolve, 5000));
   let job;
   try {
    job = await studioRequest(jobPath, {}, base);
    failures = 0;
   } catch (error) {
    failures++;
    if (failures >= 3) throw error;
    continue;
   }
   if (job.status === 'failed') throw new Error('Penyedia gagal menjana video.');
   if (job.status !== 'completed') continue;
   const player = $('generatedVideo');
   player.src = job.url;
   player.hidden = false;
   videoDownload = base + '/api/' + jobPath + '/download';
   $('downloadVideoAI').disabled = false;
   status.textContent = 'Video siap. Anda boleh tonton atau muat turun MP4.';
   return;
  }
  throw new Error('Video mengambil masa melebihi had menunggu.');
 } catch (error) {
  status.textContent = 'Video gagal dipaparkan. ' + error.message;
 } finally {
  button.disabled = false;
 }
};

$('downloadVideoAI').onclick = () => {
 if (videoDownload) {
  const link = document.createElement('a');
  link.href = videoDownload;
  link.download = 'AiAnis-Video-AI.mp4';
  link.click();
 }
};
$('generatedVideo').addEventListener('error', () => {
 $('videoStatus').textContent = 'Prapapar video tidak dapat dimainkan. Cuba muat turun MP4.';
});
