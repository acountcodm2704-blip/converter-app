const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const SITUS_BOLEH = ['youtube.com', 'youtu.be', 'instagram.com', 'tiktok.com'];
const FOLDER_TMP = path.join(__dirname, '..', 'tmp');

function cekLink(teks) {
  let url;
  try {
    url = new URL(teks);
  } catch {
    return false;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  const host = url.hostname.toLowerCase();
  return SITUS_BOLEH.some((s) => host === s || host.endsWith('.' + s));
}

function ambilInfo(url) {
  return new Promise((resolve, reject) => {
    const proses = spawn('yt-dlp', ['-J', '--no-playlist', '--', url]);
    let hasil = '';
    let pesanError = '';

    proses.stdout.setEncoding('utf8');
    proses.stderr.setEncoding('utf8');
    proses.stdout.on('data', (d) => (hasil += d));
    proses.stderr.on('data', (d) => (pesanError += d));

    proses.on('error', () => reject(new Error('yt-dlp tidak ditemukan')));

    proses.on('close', (kode) => {
      if (kode !== 0) return reject(new Error(pesanError || 'yt-dlp gagal'));
      try {
        const data = JSON.parse(hasil);
        const heights = [
          ...new Set(
            (data.formats || [])
              .filter((f) => f.vcodec && f.vcodec !== 'none' && f.height)
              .map((f) => f.height)
          ),
        ].sort((a, b) => a - b);
        resolve({
          title: data.title,
          thumbnail: data.thumbnail,
          duration: data.duration,
          heights,
        });
      } catch {
        reject(new Error('Hasil yt-dlp tidak bisa dibaca'));
      }
    });
  });
}

// ---------- BARU (Tahap 2) ----------

// Menjalankan yt-dlp dengan daftar argumen (aman)
function jalankanYtdlp(args) {
  return new Promise((resolve, reject) => {
    const proses = spawn('yt-dlp', args);
    let pesanError = '';
    proses.stderr.setEncoding('utf8');
    proses.stderr.on('data', (d) => (pesanError += d));
    proses.on('error', () => reject(new Error('yt-dlp tidak ditemukan')));
    proses.on('close', (kode) => {
      if (kode === 0) resolve();
      else reject(new Error(pesanError.slice(-300) || 'yt-dlp gagal'));
    });
  });
}

// Mencari file hasil di folder tmp lewat nama uniknya
function cariFileHasil(idUnik) {
  const nama = fs.readdirSync(FOLDER_TMP).find((f) => f.startsWith(idUnik));
  return nama ? path.join(FOLDER_TMP, nama) : null;
}

// Hapus semua file sisa milik satu unduhan (termasuk .part)
function hapusSisa(idUnik) {
  try {
    for (const nama of fs.readdirSync(FOLDER_TMP)) {
      if (nama.startsWith(idUnik)) {
        fs.unlinkSync(path.join(FOLDER_TMP, nama));
      }
    }
  } catch {}
}

// Jalankan yt-dlp; kalau gagal, bersihkan sisa lalu lempar error lagi
async function jalankanDenganBersih(idUnik, args) {
  try {
    await jalankanYtdlp(args);
  } catch (err) {
    hapusSisa(idUnik);
    throw err;
  }
}

async function downloadMp3(url, bitrate = 128) {
  bitrate = Number(bitrate);
  if (![128, 192].includes(bitrate)) bitrate = 128;

  const idUnik = crypto.randomUUID();
  await jalankanDenganBersih(idUnik, [
    '--no-playlist',
    '--match-filter', 'duration<=?1800',
    '-x', '--audio-format', 'mp3',
    '--audio-quality', `${bitrate}K`,
    '-o', path.join(FOLDER_TMP, `${idUnik}.%(ext)s`),
    '--', url,
  ]);

  const file = cariFileHasil(idUnik);
  if (!file) {
    hapusSisa(idUnik);
    throw new Error('File hasil tidak ditemukan');
  }
  return file;
}

async function downloadMp4(url, height = 720) {
  height = Number(height);
  if (!Number.isInteger(height) || height < 100 || height > 4320) height = 720;

  const idUnik = crypto.randomUUID();
  await jalankanDenganBersih(idUnik, [
    '--no-playlist',
    '--match-filter', 'duration<=?1800',
    '-f', `bv*[height<=${height}]+ba/b[height<=${height}]`,
    '--merge-output-format', 'mp4',
    '-o', path.join(FOLDER_TMP, `${idUnik}.%(ext)s`),
    '--', url,
  ]);

  const file = cariFileHasil(idUnik);
  if (!file) {
    hapusSisa(idUnik);
    throw new Error('File hasil tidak ditemukan');
  }
  return file;
}

module.exports = { cekLink, ambilInfo, downloadMp3, downloadMp4 };
