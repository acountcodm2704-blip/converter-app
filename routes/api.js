const express = require('express');
const fs = require('fs');
const {
  cekLink,
  ambilInfo,
  downloadMp3,
  downloadMp4,
} = require('../services/ytdlp');

const router = express.Router();

const BATAS_DURASI = 1800; // 30 menit (detik)

// Mengubah error teknis jadi pesan yang mudah dibaca pengguna
function pesanUntukPengguna(err, pesanBiasa) {
  if (String(err.message).includes('Sign in to confirm')) {
    return 'YouTube sedang memblokir server. Coba lagi nanti.';
  }
  return pesanBiasa;
}

router.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

router.post('/info', async (req, res) => {
  const url = req.body && req.body.url;

  if (typeof url !== 'string' || !cekLink(url)) {
    return res.status(400).json({ error: 'Link tidak valid' });
  }

  try {
    const info = await ambilInfo(url);
    res.json(info);
  } catch (err) {
    console.error(err.message);
    return res
      .status(422)
      .json({ error: pesanUntukPengguna(err, 'Video tidak bisa diambil infonya') });
  }
});

router.get('/download', async (req, res) => {
  const { url, type, height, bitrate } = req.query;

  // 1. Cek masukan
  if (typeof url !== 'string' || !cekLink(url)) {
    return res.status(400).json({ error: 'Link tidak valid' });
  }
  if (type !== 'mp3' && type !== 'mp4') {
    return res.status(400).json({ error: 'Tipe harus mp3 atau mp4' });
  }

  let file = null;
  try {
    // 2. Cek durasi dulu
    const info = await ambilInfo(url);
    if (info.duration && info.duration > BATAS_DURASI) {
      return res.status(422).json({ error: 'Video terlalu panjang (maksimal 30 menit)' });
    }

    // 3. Download sesuai tipe
    if (type === 'mp3') {
      file = await downloadMp3(url, bitrate);
    } else {
      file = await downloadMp4(url, height);
    }

    // 4. Kirim ke pengguna, lalu hapus file sementara
    const namaBersih =
      String(info.title || 'video')
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .slice(0, 80) || 'video';

    res.download(file, `${namaBersih}.${type}`, (errKirim) => {
      fs.unlink(file, () => {}); // hapus, apa pun hasilnya
      if (errKirim) {
        console.error(errKirim.message);
        if (!res.headersSent) {
          res.status(500).json({ error: 'Terjadi kesalahan, coba lagi' });
        }
      }
    });
  } catch (err) {
    console.error(err.message);
    if (file) fs.unlink(file, () => {});
    return res
      .status(422)
      .json({ error: pesanUntukPengguna(err, 'Video tidak bisa diunduh') });
  }
});

module.exports = router;