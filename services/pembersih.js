const fs = require('fs');
const path = require('path');

const FOLDER_TMP = path.join(__dirname, '..', 'tmp');
const BATAS_UMUR = 10 * 60 * 1000; // 10 menit
const JEDA_CEK = 2 * 60 * 1000; // cek tiap 2 menit

function bersihkanTmp() {
  fs.readdir(FOLDER_TMP, (err, daftar) => {
    if (err) return;
    const sekarang = Date.now();
    for (const nama of daftar) {
      if (nama === '.gitkeep') continue; // jangan dihapus
      const lokasi = path.join(FOLDER_TMP, nama);
      fs.stat(lokasi, (err2, info) => {
        if (err2 || !info.isFile()) return;
        if (sekarang - info.mtimeMs > BATAS_UMUR) {
          fs.unlink(lokasi, () => {});
        }
      });
    }
  });
}

function mulaiPembersih() {
  bersihkanTmp(); // sekali saat server menyala
  const timer = setInterval(bersihkanTmp, JEDA_CEK);
  timer.unref(); // timer tidak menahan server saat dimatikan
  return timer;
}

module.exports = { mulaiPembersih, bersihkanTmp };