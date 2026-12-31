# Analisa: Video Tidak Terputar & Performa Buruk di HP Low-End

> Status: **analisa statis kode + inspeksi aset** (31 Des 2026). Belum diuji di perangkat fisik.
> Semua klaim di bawah merujuk ke baris kode nyata; bagian "hipotesis" ditandai eksplisit.

---

## 1. Ringkasan Eksekutif

| # | Temuan | Dampak | Keyakinan |
|---|--------|--------|-----------|
| V1 | Video **sengaja dimatikan** bila tier = `ultraLow` | HP RAM ≤ 3 GB / GPU PowerVR, Adreno 5xx, Mali-T **tidak pernah** dapat video | Pasti (kode) |
| V2 | Governor fireworks **menurunkan tier ke `ultraLow` saat celebration** → video ikut di-unmount | HP `low` pun kehilangan video ±3–5 detik setelah tahun baru | Pasti (kode), timing = estimasi |
| V3 | `onAutoDisableVideo` mematikan video **permanen** | Tidak pernah pulih walau FPS membaik | Pasti (kode) |
| V4 | Saat video belum `ready`, latar **kosong** (bukan poster) | Terlihat "tidak ada video" di jaringan lambat | Pasti (kode) |
| V5 | `play()` ditolak (Low Power Mode / battery saver) di-*swallow* diam-diam | Frame beku / hitam, tanpa retry & tanpa fallback | Pasti (kode), pemicu = hipotesis per-perangkat |
| P1 | `dprCap` WebGL tier rendah **dinaikkan** (1.0 → 1.25 / 1.5) di Phase 1b | Fill-rate +56% s/d +125% di HP terlemah | Pasti (kode) |
| P2 | Overdraw glow aditif (`glowMult` 4.4–6.2) + flash radius 200–240 px | Bottleneck GPU, bukan CPU | Tinggi |
| P3 | ≥ 4 layer fullscreen ter-komposit saat celebration (video + overlay + canvas alpha + scrim) | Bandwidth memori habis, bersaing dengan decode video | Tinggi |
| P4 | Governor hanya mengukur frame-time global → tidak bisa membedakan biaya video/kompositor vs fireworks | Turun tier berantai, efek & video sama-sama dikorbankan | Tinggi |

**Inti masalah:** biaya terbesar di HP low-end ada di **GPU/kompositor** (fill-rate + bandwidth), sedangkan CPU engine sangat ringan (`workAvg` 0.014–0.026 ms/frame, lihat `.agent/probe-final.txt`). Governor merespons dengan memotong tier, dan **pemotongan tier itu sendiri yang membunuh video**.

---

## 2. Aset video — BUKAN penyebab

Hasil `ffprobe public/city-drone.mp4`:

| Properti | Nilai | Catatan |
|---|---|---|
| Codec | H.264 **Main**, level 3.1 | Didukung hardware decoder hampir semua HP sejak ~2013 |
| Resolusi / FPS | 960×540 @ 24 fps | Ringan |
| Bitrate / ukuran | ~860 kbps / 2.1 MB / 20 s | Wajar |
| `moov` atom | offset 36 (sebelum `mdat`) | *Faststart* OK, bisa mulai sebelum unduhan selesai |
| Pixel format | yuv420p | Aman |

Kesimpulan: file video sudah kompatibel. Masalahnya ada di **logika gating** dan **beban render**.

---

## 3. Analisa: Kenapa Video Tidak Terputar

### V1 — Gating `ultraLow` di level aplikasi

[App.jsx#L300-L302](file:///home/nann/Projects/tahun-baru/src/App.jsx#L300-L302)

```js
const allowVideo = !videoDisabledByPerf && perfTier !== 'ultraLow';
const videoWarmUp = phase === 'finale' && perfTier !== 'ultraLow' && perfTier !== 'low' && !saveData;
```

Bila `allowVideo === false`, elemen `<video>` **tidak dirender sama sekali**
([CityVideoBackground.jsx#L130](file:///home/nann/Projects/tahun-baru/src/components/CityVideoBackground.jsx#L130)) dan hanya poster statis yang muncul.

Siapa yang jadi `ultraLow` sejak awal? [perfTier.js#L441-L451](file:///home/nann/Projects/tahun-baru/src/utils/perfTier.js#L441-L451):

```js
if (saveData && mobile) return 'ultraLow';
if (gpuClass === 'softwareOrLegacy' && mobile) return 'ultraLow';
if (mobile && mem <= 2) return 'ultraLow';
```

- `navigator.deviceMemory` dibulatkan browser ke pangkat 2 → HP **3 GB umumnya melapor `2`** → `ultraLow`.
- [`LEGACY_GPU_PATTERNS`](file:///home/nann/Projects/tahun-baru/src/utils/perfTier.js#L206-L215) memuat `'powervr'`, `'adreno 50'`, `'adreno 51'`, `'mali-t'` → mencakup **PowerVR GE8320** (Helio G25/G35/P35: Redmi 9A/9C, Realme C11/C21, Oppo A16, dll.) dan Snapdragon 4xx. Padahal GPU ini mampu decode H.264 540p dengan mudah.
- `saveData` (Lite mode / hemat data) → `ultraLow` → video mati, padahal yang dihemat seharusnya **data**, bukan GPU.

➡️ Kategori HP low-end paling umum di Indonesia **tidak pernah mendapat video**.

### V2 — Governor menurunkan tier saat puncak beban

[FireworksCanvas.jsx#L405-L433](file:///home/nann/Projects/tahun-baru/src/components/FireworksCanvas.jsx#L405-L433): bila `emaFrameMs > downMs` selama **1600 ms** (saat ada beban aktif), tier turun satu tingkat.
`downMs = interval + 4.5` → di layar 60 Hz = **21.17 ms** (~47 fps) ([perfTier.js#L491](file:///home/nann/Projects/tahun-baru/src/utils/perfTier.js#L491)).

Kronologi di HP tier `low` saat jam 00:00:

```mermaid
sequenceDiagram
    participant U as Celebration mulai
    participant V as Video
    participant G as Governor
    participant A as App
    U->>V: visible=true, decode dimulai (cold start)
    U->>G: fireworks puncak + video + overlay
    G->>G: frame > 21 ms selama 1.6 s
    G->>A: onTierChange('ultraLow')
    A->>V: allowVideo=false -> video di-unmount
    V-->>U: diganti poster statis
```

Ironinya, frame lambat itu **sebagian disebabkan oleh video itu sendiri** (decode + layer komposit), lalu governor menyalahkan fireworks dan menurunkan tier — yang secara kebetulan mematikan video lewat `perfTier`. Tidak ada keputusan yang eksplisit "video terlalu berat".

Catatan tambahan: bila kemudian naik lagi ke `low` (butuh 7 s mulus, [L494-L501](file:///home/nann/Projects/tahun-baru/src/components/FireworksCanvas.jsx#L494-L501)), `<video>` di-mount ulang dari nol → kedip poster↔video, dan state `ready` lama masih `true` sehingga elemen baru langsung ditampilkan sebelum frame pertama siap.

### V3 — Auto-disable permanen

[FireworksCanvas.jsx#L462-L473](file:///home/nann/Projects/tahun-baru/src/components/FireworksCanvas.jsx#L462-L473) memanggil `onAutoDisableVideo` sekali (`videoFallbackSentRef`), dan [App.jsx#L58](file:///home/nann/Projects/tahun-baru/src/App.jsx#L58) men-set `videoDisabledByPerf = true` **tanpa jalur pemulihan**.

### V4 — Latar kosong saat video belum siap

[CityVideoBackground.jsx#L106-L108](file:///home/nann/Projects/tahun-baru/src/components/CityVideoBackground.jsx#L106-L108):

```js
const videoReady = visible && ready && !failed && allowVideo;
const showPoster = visible && (!allowVideo || failed);   // tidak mencakup "belum ready"
const isVisible  = videoReady || showPoster;
```

Dan di [App.jsx#L304-L310](file:///home/nann/Projects/tahun-baru/src/App.jsx#L304-L310) `backdropStage = 'hidden'` ketika video diizinkan. Akibatnya ketika `allowVideo=true` tetapi video **belum `readyState >= 2`**, kontainer tetap `visibility:hidden` dan backdrop juga disembunyikan → **latar gelap kosong**. Kondisi ini sering terjadi di HP low-end karena:

- tier `low` → `videoWarmUp=false` → decode baru dimulai tepat saat celebration;
- koneksi 3G / `saveData` → `preload="none"` sampai benar-benar tampil ([L140-L144](file:///home/nann/Projects/tahun-baru/src/components/CityVideoBackground.jsx#L140-L144));
- tidak ada **timeout** fallback ke poster.

### V5 — Penolakan `play()` diabaikan

[CityVideoBackground.jsx#L92](file:///home/nann/Projects/tahun-baru/src/components/CityVideoBackground.jsx#L92): `video.play().catch(() => {});`

*Hipotesis (perlu uji perangkat):* iOS Low Power Mode dan sebagian ROM Android (battery saver agresif, WebView in-app seperti Instagram/TikTok/WhatsApp) menolak autoplay walau `muted`. `onLoadedData` tetap memicu `ready=true` → yang terlihat **frame pertama beku**. Tidak ada retry pada gesture pengguna dan tidak ada event `waiting`/`stalled` yang ditangani.

---

## 4. Analisa: Kenapa Performa Tidak Bagus

### P1 — Resolusi render tier rendah justru dinaikkan

[perfTier.js#L100-L142](file:///home/nann/Projects/tahun-baru/src/utils/perfTier.js#L100-L142) (tabel WebGL):

| Tier | Sebelum Phase 1b | Sekarang | Piksel per frame (360×800 CSS) | Kenaikan |
|---|---|---|---|---|
| ultraLow | resScale 0.85 / dpr 1.0 | 1.0 / **1.25** | 0.19 MP → **0.45 MP** | **~2.3×** |
| low | ? / dpr ≤1.25 | 1.0 / **1.5** | → **0.65 MP** | ~1.4–2.2× |

Untuk partikel aditif yang lembut (glow), resolusi tinggi hampir tidak terlihat bedanya, tetapi biaya fill-rate naik kuadratik. Ini **regresi performa** langsung di perangkat yang paling lemah.

### P2 — Overdraw aditif

- Glow partikel: sisi quad = `headW × glowMult` ([fireworksWebGL.js#L1164](file:///home/nann/Projects/tahun-baru/src/utils/fireworksWebGL.js#L1164)), `glowMult` 4.4 (ultraLow) → luas ≈ **19×** inti partikel per partikel. Dengan 150–240 partikel puncak (probe), ratusan quad besar ditumpuk dengan blend `ONE, ONE`.
- Flash dibatasi radius 200/240 px — pada layar 360 px lebar, satu flash ≈ **seluruh layar**; 5 flash bersamaan (probe: `flashes 5`) = 5× fullscreen overdraw.
- GPU kelas Mali-G52 / PowerVR GE8320 memiliki fill-rate ~1–2 GPix/s; dengan 3–6× overdraw di 0.65 MP + komposit layer (P3), budget 16.7 ms habis.

### P3 — Tumpukan layer fullscreen saat celebration

Urutan layer (bawah → atas), semuanya fullscreen dan semi-transparan:

1. `<video>` 960×540 di-*upscale* `object-fit: cover`
2. `.city-video-overlay` — radial + linear gradient ([CityVideoBackground.css#L44-L56](file:///home/nann/Projects/tahun-baru/src/components/CityVideoBackground.css#L44-L56))
3. Canvas WebGL `alpha:true, premultipliedAlpha:true` ([fireworksWebGL.js#L144-L150](file:///home/nann/Projects/tahun-baru/src/utils/fireworksWebGL.js#L144-L150)) → kompositor wajib blend tiap frame
4. `.celebration-scrim` — radial gradient `position: fixed` ([CelebrationHero.css#L21-L27](file:///home/nann/Projects/tahun-baru/src/components/CelebrationHero.css#L21-L27))
5. Teks hero + `text-shadow` + 3 SVG `star-flare` dengan animasi `starPulse` **infinite**

Di HP low-end memori dipakai bersama CPU/GPU/decoder video, jadi decode video + 4–5 pass komposit + render WebGL saling berebut bandwidth. Inilah alasan frame jatuh **tepat ketika video muncul**.

### P4 — Governor "buta sumber"

- Hanya memakai `emaFrameMs` dari rAF. Di WebGL, `workMs` hanya waktu submit CPU (diakui di komentar [L486-L487](file:///home/nann/Projects/tahun-baru/src/components/FireworksCanvas.jsx#L486-L487)).
- Ambang 21 ms terlalu ketat untuk HP yang secara wajar berjalan 40–50 fps; HP low-end akan **selalu** turun ke tier terbawah, lalu masuk relief.
- Respons tunggal untuk semua masalah: turunkan tier fireworks → efek samping matikan video.
- `maxAutoTierIndex = initial + 1` ([L254](file:///home/nann/Projects/tahun-baru/src/components/FireworksCanvas.jsx#L254)) dan `tierFailures` membuat pemulihan lambat/mustahil.

### P5 — Faktor minor

- `probeWebGLRenderer()` membuat context WebGL sementara saat startup (di-cache, OK), tetapi dipanggil dari `useState` initializer di App → di jalur render pertama.
- Countdown → finale → celebration memicu banyak perubahan DOM + mount video di frame yang sama dengan ledakan finale.
- Atlas 1024² + mipmap ≈ 5.3 MB VRAM (naik dari ~1 MB) — kecil, tetapi relevan di HP 2 GB dengan banyak tab.

---

## 5. Roadmap Perbaikan

Prinsip: **pisahkan keputusan video dari tier fireworks**, **potong fill-rate sebelum memotong konten**, **selalu ada latar yang terlihat**.

```mermaid
flowchart LR
    F0["Fase 0: Instrumentasi"] --> F1["Fase 1: Video selalu tampil"]
    F1 --> F2["Fase 2: Pisahkan budget video"]
    F2 --> F3["Fase 3: Fill-rate dan komposit"]
    F3 --> F4["Fase 4: Governor lebih pintar"]
    F4 --> F5["Fase 5: Uji perangkat nyata"]
```

### Fase 0 — Instrumentasi (½ hari)

| Tugas | File | Selesai bila |
|---|---|---|
| Tambah ke overlay `?perfDebug=1`: `video: readyState / paused / allow / reason`, `deviceMemory`, renderer GPU, alasan tier awal | `FireworksCanvas.jsx`, `CityVideoBackground.jsx` | Dari screenshot HP bisa dibaca *kenapa* video mati |
| Log transisi tier (`from → to, reason, emaFrameMs`) ke `window.__perfLog` | `FireworksCanvas.jsx` | Riwayat bisa dicek via remote DevTools |
| Query param `?forceTier=low` / `?forceVideo=1` untuk uji A/B | `App.jsx`, `perfTier.js` | Bisa mereproduksi tanpa HP spesifik |

### Fase 1 — Video/poster selalu tampil (quick win, 1 hari) — **prioritas tertinggi**

| # | Perubahan | File |
|---|---|---|
| 1.1 | `showPoster` juga `true` saat `visible && !ready` (poster tampil sampai frame video siap, lalu cross-fade) | `CityVideoBackground.jsx#L106-L108` |
| 1.2 | Timeout 2.5–4 s: bila belum `playing`, tetap di poster dan coba lagi diam-diam | `CityVideoBackground.jsx` |
| 1.3 | Tangani `play()` reject: tandai `blocked`, tampilkan poster, retry pada `pointerdown`/`touchstart` pertama | `CityVideoBackground.jsx#L92` |
| 1.4 | Tangani `waiting`/`stalled` → kembali ke poster bila > 1.5 s | `CityVideoBackground.jsx` |
| 1.5 | Reset `ready=false` saat elemen `<video>` di-mount ulang | `CityVideoBackground.jsx` |
| 1.6 | `saveData` hanya memengaruhi **preload**, bukan tier GPU (hapus baris `saveData && mobile → ultraLow`) | `perfTier.js#L444` |

Kriteria selesai: tidak ada kondisi di mana `phase==='celebration'` dan latar kosong. Tambah test unit untuk matriks `visible/ready/failed/allowVideo/blocked → isVisible`.

### Fase 2 — Pisahkan keputusan video dari tier fireworks (1–2 hari)

| # | Perubahan | Alasan |
|---|---|---|
| 2.1 | Ganti `allowVideo = perfTier !== 'ultraLow'` dengan `videoPolicy` sendiri: `'on' / 'poster'`, ditentukan **sekali** dari sinyal decode (`navigator.mediaCapabilities.decodingInfo({... smooth, powerEfficient})`) + RAM sangat rendah (≤ 1 GB) | H.264 540p hampir selalu `powerEfficient:true`; tier fireworks tidak relevan |
| 2.2 | Hapus `'powervr'`, `'adreno 50'`, `'adreno 51'` dari kriteria video (boleh tetap memengaruhi tier fireworks) | GPU ini mampu decode 540p |
| 2.3 | Governor **tidak boleh** mengubah video saat tier turun. Bila perlu menghemat, urutan pengorbanan: relief fireworks → DPR → glow → baru *pause* video di frame terakhir (bukan unmount) | Hindari kedip & cold-start |
| 2.4 | `videoDisabledByPerf` → bisa pulih setelah 10–15 s stabil, dan gunakan `pause()` + tampilkan frame terakhir, bukan unmount | V3 |
| 2.5 | Warm-up video (decode frame pertama) juga untuk tier `low` saat fase `finale`, dengan `preload="auto"` 60 s sebelum target | Hindari cold start tepat di 00:00 |

### Fase 3 — Potong fill-rate & komposit (1–2 hari)

| # | Perubahan | Estimasi hemat |
|---|---|---|
| 3.1 | Kembalikan WebGL `ultraLow` ke `dprCap 1.0` dan `low` ke `1.25`; pertahankan ketajaman lewat atlas 1024+mipmap (sudah ada) | 35–55% piksel |
| 3.2 | Render glow + flash ke **FBO half-res** (sudah ada untuk smoke) lalu komposit; hanya inti partikel & glint di full-res | Overdraw glow ÷4 |
| 3.3 | Cap flash radius relatif viewport (mis. `0.35 × min(w,h)`) dan maks 2–3 flash aktif di tier rendah | Hapus fullscreen overdraw |
| 3.4 | Gabungkan `.city-video-overlay` + `.celebration-scrim` jadi **satu** layer gradient (atau *bake* ke poster/video saat encode) | −1 s/d −2 pass fullscreen |
| 3.5 | Di mobile: hentikan `starPulse` infinite setelah 2 siklus; `text-shadow` hero → sudah ringan, pastikan tidak di-animasikan | Kurangi repaint layer teks |
| 3.6 | Opsional: encode varian `city-drone-360p.mp4` (~640×360, ~450 kbps) untuk tier `ultraLow`/`low` (*butuh izin: re-encode aset*) | Decode & bandwidth −55% |

Kriteria selesai: `scripts/probe-perf.mjs` diperluas dengan estimasi **piksel overdraw per frame** per tier (jumlah luas quad × skala²) dan assert turun ≥ 40% di `ultraLow`/`low`.

### Fase 4 — Governor lebih toleran & sadar sumber (1 hari)

| # | Perubahan |
|---|---|
| 4.1 | Target fps per tier: `ultraLow/low` = 30 fps (`downMs ≈ 38 ms`), `balanced` = 45, `high+` = 60. Pacing rAF ke 30 fps di tier rendah → frame stabil lebih baik daripada 40–55 fps yang tersendat |
| 4.2 | *Grace period* 3 s setelah perubahan fase (finale → celebration) dan setelah video mulai `playing`: jangan turunkan tier selama transien |
| 4.3 | Bandingkan frame-time saat video `paused` vs `playing` (sample singkat) untuk memperkirakan biaya video; log ke overlay debug |
| 4.4 | Urutan degradasi baku: relief A (smoke off) → DPR −0.25 → glow FBO quarter-res → tier turun → (terakhir) pause video |

### Fase 5 — Validasi perangkat nyata (½–1 hari)

| Perangkat acuan | Kelas | Target |
|---|---|---|
| Redmi 9A / Realme C11 (Helio G25/G35, PowerVR GE8320, 2–3 GB) | ultra low-end | Video **atau** poster selalu tampil; ≥ 30 fps stabil |
| Samsung A10s/A03 (Helio P22/Unisoc, 2–3 GB) | low-end | Video jalan; ≥ 30 fps |
| Redmi Note 8/9 (SD665 / G85, 4 GB) | low-mid | Video jalan; ≥ 45 fps |
| iPhone 8/SE2 dengan Low Power Mode ON | iOS | Poster tampil, video jalan setelah tap |
| In-app browser (WhatsApp / Instagram) | WebView | Tidak ada latar kosong |

Cara uji: `chrome://inspect` remote debugging + `?perfDebug=1`, rekam 60 s dari T-10 s sampai T+50 s, catat transisi tier & status video.

---

## 6. Urutan Eksekusi yang Disarankan

1. **Fase 1** (paling berdampak terhadap keluhan "video tidak ada", risiko rendah).
2. **Fase 2.1–2.3** (hentikan governor membunuh video).
3. **Fase 3.1** (kembalikan DPR — satu baris konfigurasi, dampak besar).
4. Sisanya sesuai waktu sebelum 00:00.

> [!IMPORTANT]
> Mengingat hari ini 31 Desember, jalur minimum yang aman sebelum tengah malam: **1.1 + 1.3 + 1.6 + 2.1 (sederhana: video tidak bergantung `perfTier`) + 3.1**. Semuanya perubahan kecil dan bisa diverifikasi dengan `python3 harness/verify.py` + probe.

## 7. Yang Belum Diverifikasi

- Belum ada pengukuran di HP fisik; angka fill-rate & timing turun tier adalah estimasi dari kode.
- Perilaku penolakan autoplay (V5) bervariasi per browser/ROM — perlu dikonfirmasi dengan Fase 0.
- Nilai `deviceMemory` untuk HP 3 GB bergantung implementasi browser (umumnya `2`).
