# Ai.Anis — AI Content Studio

Versi web mobile-first untuk digunakan melalui Chrome Android.

## Tab aplikasi
1. Prompt Gambar
2. Prompt Video
3. Thumbnail
4. Storyboard

## Fungsi yang tersedia sekarang
- Jana dan refresh prompt gambar dalam Bahasa Melayu/Inggeris.
- Jana prompt video, skrip voice-over dan teks doodle untuk 10, 15 atau 20 saat.
- 20 persona voice-over, 20 camera motion, 20 gaya content dan 20 hook/USP/UGC dalam pilihan.
- Muat naik sehingga 12 gambar rujukan untuk prompt video atau penjanaan imej AI.
- Jana imej sebenar melalui OpenAI Images API apabila `OPENAI_API_KEY` telah ditetapkan pada server.
- Bina dan muat turun thumbnail PNG daripada gambar pilihan.
- Susun sehingga 12 gambar sebagai storyboard dan muat turun helaian PNG.
- Simpan sehingga 8 idea video dalam storan pelayar.
- Manifest dan service worker untuk pemasangan PWA pada Android.

## Had yang perlu diketahui
- Prompt Video menghasilkan arahan, skrip dan doodle; ia **belum menghasilkan fail video MP4**.
- Thumbnail ialah komposit kanvas daripada gambar yang dimuat naik, bukan imej baharu yang dijana AI.
- Storyboard menyusun gambar pilihan dan label scene; ia bukan penjana video.
- Ekstrak butiran produk automatik daripada pautan TikTok/Shopee/Facebook/YouTube belum disediakan.
- Persona voice-over ialah gaya penulisan skrip; audio suara sebenar belum dijana.

## Deploy ke Render sebagai Node Web Service
1. Sambungkan repository GitHub ini ke Render dan pilih **New → Web Service** (bukan Static Site).
2. Pilih repository `ai-anis`, branch `main`.
3. Build Command: `npm install`
4. Start Command: `npm start`
5. Tambah Environment Variable `OPENAI_API_KEY` dan masukkan API key secara terus di Render. Jangan masukkan key ke GitHub, HTML atau chat.
6. `OPENAI_IMAGE_MODEL` boleh dibiarkan pada nilai lalai dalam `server.js`, atau tetapkan model Images API yang tersedia pada akaun anda.
7. Deploy. Buka `https://alamat-service-anda.onrender.com/api/health`. Pastikan `ok` bernilai `true` dan `imageGenerationConfigured` bernilai `true`.
8. Buka URL utama service tersebut pada Chrome Android. App dan API dihidangkan pada domain yang sama; ruangan URL server AI boleh dibiarkan kosong.

`render.yaml` disediakan sebagai Blueprint asas. Free web service Render mungkin tidur selepas tidak digunakan dan mengambil sedikit masa untuk bangun semula. Penggunaan OpenAI API boleh dikenakan caj mengikut akaun dan model.

## Jalankan secara lokal
1. Pasang Node.js 20 atau lebih baharu.
2. Salin `.env.example` menjadi `.env`.
3. Masukkan API key pada `OPENAI_API_KEY=...` dalam `.env`.
4. Jalankan `npm install` kemudian `npm start`.
5. Buka `http://localhost:3000`.

Jangan kongsi fail `.env`.

## Import pautan dan video AI

- Pada tab video, tampal pautan awam TikTok, Shopee Malaysia, Threads atau YouTube. Studio mengisi medan berdasarkan metadata halaman dan, untuk TikTok dan YouTube, oEmbed. Tajuk hantaran mungkin berbeza daripada nama sebenar produk. Semak semua medan. Halaman yang memerlukan log masuk, menyekat akses automatik atau memaparkan butiran hanya selepas JavaScript berjalan mungkin memerlukan input manual.
- Video AI menggunakan fal.ai Kling Video v3 Pro dan menyokong 10 atau 15 saat. Tetapkan pemboleh ubah rahsia `FAL_KEY` pada servis Render sedia ada untuk mengaktifkannya. Video dengan rujukan menggunakan gambar pertama dan komposisinya mengikut gambar sumber. Gunakan gambar potret untuk video menegak. Penggunaan tertakluk pada kredit, ketersediaan model dan had fal.ai. Simpan klip sebaik sahaja siap kerana pautan tugasan sah selama sejam.
- Penjana imej menggunakan GPT Image 1.5 apabila tiada model ditetapkan atau apabila Render masih menetapkan nama model lama `gpt-image-2.6-flare`. Tetapan model lain dan `OPENAI_API_KEY` sedia ada terus digunakan. Imej dipotong di tengah untuk mendapatkan nisbah yang dipilih. Penggunaan Images API tertakluk pada akses model, pengesahan organisasi, kuota dan kredit OpenAI.
