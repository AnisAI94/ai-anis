# Ai.Anis — AI Content Studio

Versi pertama ialah PWA (Progressive Web App) yang boleh dipasang pada Android melalui Chrome. Ia direka mobile-first dan menyimpan idea di peranti.

## Fungsi yang tersedia
- Prompt video + skrip + doodle text untuk 10, 15 dan 20 saat.
- Refresh idea video dan prompt gambar.
- 20 persona voice-over, 20 camera motion, 20 gaya content, 20 hook/USP/UGC.
- Bina dan muat turun thumbnail PNG daripada gambar pilihan.
- Storyboard maksimum 12 gambar dan eksport helaian storyboard PNG.
- Simpan sehingga 8 idea dalam local storage.
- Logo, manifest dan service worker untuk pemasangan PWA.

## Pasang pada Android
1. Letakkan kandungan folder `app` pada hosting HTTPS (contohnya GitHub Pages atau Netlify).
2. Buka URL itu menggunakan Chrome Android.
3. Tekan menu ⋮ → **Install app** atau **Add to Home screen**.

## Had versi ini
Ini prototaip PWA yang boleh digunakan terus untuk menyusun prompt dan menghasilkan bahan visual komposit. Ia belum APK native. Penjanaan imej AI sebenar dan audio voice-over sebenar memerlukan sambungan ke penyedia AI/TTS dan backend dengan API key yang selamat. Pilihan persona voice-over pada versi ini ialah arahan gaya suara untuk skrip/TTS, bukan fail audio yang dijana.

## Sumber
`app/index.html`, `app/manifest.webmanifest`, `app/sw.js`, `app/logo.svg`.


## v4 — Refresh idea video
Butang Refresh Idea Baru kini menukar kandungan prompt video, skrip voice-over dan doodle/overlay secara serentak. Setiap refresh menukar sudut penceritaan, hook, gaya content, pergerakan kamera dan persona voice-over, serta pilihan ayat skrip dan overlay. Maklumat produk, durasi, nota dan gambar rujukan dikekalkan.


## v5 — Generate Gambar AI (OpenAI)
Bahagian Prompt Gambar kini mempunyai butang **Generate Gambar AI**. Fungsi ini menghantar prompt dan sehingga 12 gambar rujukan ke backend Ai.Anis, memaparkan imej yang dijana, menyediakan muat turun PNG dan menghantar imej terjana ke kanvas thumbnail.

### Cara mengaktifkan penjanaan imej
**Windows (paling mudah):**
1. Pasang Node.js 20 LTS atau lebih baharu.
2. Buka `MULA-AIANIS-WINDOWS.bat`.
3. Kali pertama, fail `.env` akan dibuat dan dibuka. Masukkan API key pada baris `OPENAI_API_KEY=...`, kemudian simpan.
4. Tekan mana-mana kekunci pada tetingkap hitam. Ai.Anis akan memasang keperluan dan membuka `http://localhost:3000`.
5. Dalam tab **Prompt Gambar**, tekan **Semak sambungan AI**. Selepas status menunjukkan sambungan aktif, tekan **Generate Gambar AI**.

**Mac/Linux:**
1. Pasang Node.js 20 LTS atau lebih baharu.
2. Salin `.env.example` menjadi `.env` dan masukkan API key pada baris `OPENAI_API_KEY=...`.
3. Jalankan `./MULA-AIANIS-MAC-LINUX.sh` dalam Terminal.
4. Buka `http://localhost:3000`, kemudian semak sambungan AI.

**Penting:** Jangan buka `app/index.html` terus dan jangan gunakan hosting statik sahaja. Halaman mesti dibuka melalui server Ai.Anis supaya laluan `/api/generate-image` wujud. Untuk guna dari telefon, backend dan halaman Ai.Anis perlu dihoskan bersama pada domain HTTPS yang sama (atau komputer yang menjalankan server perlu boleh dicapai oleh telefon melalui rangkaian yang sama). Jangan kongsi fail `.env` kerana ia mengandungi API key.

Penjanaan menggunakan OpenAI Images API model `gpt-image-2.6-flare` (model ini disenaraikan dalam dokumentasi rasmi API). Tanpa gambar rujukan, sistem menjana imej baharu; jika gambar rujukan dimuat naik, sistem menggunakan Images Edits. Penggunaan API mungkin dikenakan caj dan akaun API perlu mempunyai akses serta kredit yang sesuai. Aplikasi ini masih web/PWA, bukan APK Android native. Untuk akses melalui telefon, hoskan backend dan app pada HTTPS domain sendiri.


## v8 — Android: sambungan server AI

Aplikasi Android kini menyokong URL backend AI yang berasingan. Masukkan URL HTTPS backend di kad **Sambungan server AI**, simpan, kemudian tekan **Semak sambungan AI**. URL disimpan dalam local storage peranti; API key kekal pada backend.

### Cara deploy untuk Android
1. Deploy keseluruhan folder projek ini sebagai Node web service (contohnya Render). Fail `render.yaml` disediakan sebagai konfigurasi asas.
2. Di dashboard hosting, tetapkan environment variable `OPENAI_API_KEY` dengan API key projek OpenAI anda. Jangan masukkan key ke dalam aplikasi Android atau kongsi fail `.env`.
3. Pastikan deploy berjaya dan buka `https://alamat-server-anda/api/health`. Ia patut memulangkan JSON dengan `ok: true` dan `imageGenerationConfigured: true`.
4. Buka alamat HTTPS utama server yang sama pada Chrome Android. Oleh sebab app dan backend disajikan bersama, ruangan URL server boleh dibiarkan kosong.
5. Pilih menu Chrome ⋮ → Install app / Add to Home screen. Buka Ai.Anis dan cuba Generate Gambar AI.

Jika frontend dihoskan pada domain berbeza, masukkan URL backend HTTPS di ruangan Sambungan server AI. Backend membenarkan CORS; untuk penggunaan awam, hadkan `ALLOWED_ORIGIN` kepada domain frontend anda.

**Keperluan:** Hosting Node.js yang sentiasa boleh dicapai dan OpenAI API key aktif dengan billing/akses model. ZIP ini tidak mengandungi API key dan tidak boleh menjana imej sehingga backend di-deploy dan key disediakan.
