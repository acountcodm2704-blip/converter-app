// ===== Tema gelap / terang =====
const tombolTema = document.getElementById('tombol-tema');

// Ikon tema: garis sederhana, warnanya ikut warna teks
const IKON_MATAHARI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';
const IKON_BULAN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

function pasangTema(tema) {
  document.documentElement.setAttribute('data-theme', tema);
  tombolTema.innerHTML = tema === 'dark' ? IKON_MATAHARI : IKON_BULAN;
  try { localStorage.setItem('tema', tema); } catch (e) {}
}

let temaAwal = 'dark';
try { temaAwal = localStorage.getItem('tema') || 'dark'; } catch (e) {}
pasangTema(temaAwal);

tombolTema.addEventListener('click', function () {
  const sekarang = document.documentElement.getAttribute('data-theme');
  pasangTema(sekarang === 'dark' ? 'light' : 'dark');
});

// ===== Tab mp3 / mp4 dan dropdown =====
const tabMp3 = document.getElementById('tab-mp3');
const tabMp4 = document.getElementById('tab-mp4');
const pilihMp3 = document.getElementById('pilih-mp3');
const pilihMp4 = document.getElementById('pilih-mp4');

let formatAktif = 'mp3';

function pilihTab(jenis) {
  formatAktif = jenis;
  const mp3 = jenis === 'mp3';

  tabMp3.classList.toggle('aktif', mp3);
  tabMp4.classList.toggle('aktif', !mp3);
  tabMp3.setAttribute('aria-selected', String(mp3));
  tabMp4.setAttribute('aria-selected', String(!mp3));

  pilihMp3.classList.toggle('sembunyi', !mp3);
  pilihMp4.classList.toggle('sembunyi', mp3);
}

tabMp3.addEventListener('click', function () { pilihTab('mp3'); });
tabMp4.addEventListener('click', function () { pilihTab('mp4'); });

// Isi dropdown mp4 dari data heights, contoh: [360, 720, 1080]
function isiResolusi(heights) {
  pilihMp4.innerHTML = '';

  if (!Array.isArray(heights) || heights.length === 0) {
    const pilihanTerbaik = document.createElement('option');
    pilihanTerbaik.value = '';
    pilihanTerbaik.textContent = 'Terbaik';
    pilihMp4.appendChild(pilihanTerbaik);
    return;
  }

  const urut = heights.slice().sort(function (a, b) { return a - b; });
  urut.forEach(function (h) {
    const opsi = document.createElement('option');
    opsi.value = String(h);
    opsi.textContent = h + 'p';
    pilihMp4.appendChild(opsi);
  });

  // Pilih resolusi tertinggi sebagai awal
  pilihMp4.value = String(urut[urut.length - 1]);
}

// Ambil pilihan pengguna untuk dikirim ke /api/download
function ambilPilihan() {
  if (formatAktif === 'mp3') {
    return { type: 'mp3', bitrate: pilihMp3.value };
  }
  return { type: 'mp4', height: pilihMp4.value };
}

// ===== Konversi, hasil, dan Unduh =====
const kolomLink = document.getElementById('kolom-link');
const tombolKonversi = document.getElementById('tombol-konversi');
const kotakPesan = document.getElementById('pesan');
const kotakHasil = document.getElementById('hasil');
const gambarHasil = document.getElementById('hasil-gambar');
const judulHasil = document.getElementById('hasil-judul');
const durasiHasil = document.getElementById('hasil-durasi');
const tombolUnduh = document.getElementById('tombol-unduh');

let urlAktif = '';

// ===== 4.6: Pesan dan loading =====
const PESAN = {
  linkSalah: 'Link tidak valid, coba periksa lagi',
  terlaluBanyak: 'Terlalu banyak permintaan, coba lagi satu menit lagi',
  umum: 'Terjadi kesalahan, coba lagi',
};

function tampilPesan(teks) {
  kotakPesan.textContent = teks;
  kotakPesan.classList.remove('sembunyi');
}

function hapusPesan() {
  kotakPesan.textContent = '';
  kotakPesan.classList.add('sembunyi');
}

// Pilih pesan: 429 dapat pesan khusus, lalu pesan dari server, lalu pesan umum
const SITUS_DIDUKUNG = ['youtube.com', 'youtu.be', 'instagram.com', 'tiktok.com'];

// true = situs didukung, false = situs lain, null = bukan alamat web
function situsDidukung(teksLink) {
  let host = '';
  try {
    const u = new URL(teksLink);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    host = u.hostname.toLowerCase();
  } catch (e) {
    return null;
  }
  return SITUS_DIDUKUNG.some(function (situs) {
    return host === situs || host.endsWith('.' + situs);
  });
}

// Pesan server yang diterjemahkan ke tulisan Spec 2.7
const PESAN_SERVER = {
  'Video tidak bisa diambil infonya': 'Video tidak bisa diakses',
  'Video tidak bisa diunduh': 'Video tidak bisa diunduh',
  'Terjadi kesalahan, coba lagi': PESAN.umum,
};

function pesanDariServer(status, data, linkDipakai) {
  if (status === 429) return PESAN.terlaluBanyak;

  const dariServer = data && typeof data.error === 'string' ? data.error.trim() : '';

  if (status === 400 && dariServer === 'Link tidak valid') {
    return situsDidukung(linkDipakai) === false
      ? 'Situs ini belum didukung'
      : PESAN.linkSalah;
  }
  if (dariServer.indexOf('Video terlalu panjang') === 0) {
    return 'Durasi video melebihi batas';
  }
  if (dariServer.indexOf('YouTube sedang memblokir') === 0) {
    return 'Server sedang diblokir sementara, coba lagi nanti';
  }
  if (PESAN_SERVER[dariServer]) return PESAN_SERVER[dariServer];

  return PESAN.umum;
}

const semuaKontrol = [kolomLink, tombolKonversi, tombolUnduh, tabMp3, tabMp4, pilihMp3, pilihMp4];

// Kunci semua kontrol saat proses jalan, dan putar lingkaran di tombol yang dipakai
function aturSibuk(sibuk, tombol, teks) {
  semuaKontrol.forEach(function (el) { el.disabled = sibuk; });
  tombol.classList.toggle('memuat', sibuk);
  tombol.textContent = teks;
  document.body.setAttribute('aria-busy', String(sibuk));
}

// fetch dengan batas waktu supaya halaman tidak menggantung
async function fetchDenganBatas(alamat, opsi, batasMs) {
  const pengendali = new AbortController();
  const timer = setTimeout(function () { pengendali.abort(); }, batasMs);
  try {
    return await fetch(alamat, Object.assign({}, opsi, { signal: pengendali.signal }));
  } finally {
    clearTimeout(timer);
  }
}

function formatDurasi(detik) {
  const total = Math.round(Number(detik) || 0);
  const j = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const dua = function (n) { return String(n).padStart(2, '0'); };
  if (j > 0) return j + ':' + dua(m) + ':' + dua(s);
  return m + ':' + dua(s);
}

async function konversi() {
  hapusPesan();
  kotakHasil.classList.add('sembunyi');

  const url = kolomLink.value.trim();
  if (!url) {
    tampilPesan(PESAN.linkSalah);
    kolomLink.focus();
    return;
  }

  aturSibuk(true, tombolKonversi, 'Memproses...');

  try {
    const res = await fetchDenganBatas('/api/info', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: url }),
    }, 60000);

    let data = {};
    try { data = await res.json(); } catch (e) {}

    if (!res.ok) {
      tampilPesan(pesanDariServer(res.status, data, url));
      return;
    }

    urlAktif = url;
    judulHasil.textContent = data.title || 'Tanpa judul';
    durasiHasil.textContent = 'Durasi: ' + formatDurasi(data.duration);

    if (typeof data.thumbnail === 'string' && data.thumbnail.indexOf('http') === 0) {
      gambarHasil.src = data.thumbnail;
      gambarHasil.classList.remove('sembunyi');
    } else {
      gambarHasil.removeAttribute('src');
      gambarHasil.classList.add('sembunyi');
    }

    isiResolusi(data.heights);
    kotakHasil.classList.remove('sembunyi');
  } catch (e) {
    tampilPesan(PESAN.umum);
  } finally {
    aturSibuk(false, tombolKonversi, 'Konversi');
  }
}

function ambilNamaFile(header, jenis) {
  if (header) {
    let m = /filename\*=UTF-8''([^;]+)/i.exec(header);
    if (m) {
      try { return decodeURIComponent(m[1]); } catch (e) {}
    }
    m = /filename="?([^";]+)"?/i.exec(header);
    if (m) return m[1];
  }
  return 'hasil.' + jenis;
}

async function unduh() {
  hapusPesan();

  if (!urlAktif) {
    tampilPesan(PESAN.linkSalah);
    return;
  }

  const pilihan = ambilPilihan();
  const params = new URLSearchParams({ url: urlAktif, type: pilihan.type });
  if (pilihan.type === 'mp3') {
    params.set('bitrate', pilihan.bitrate);
  } else if (pilihan.height) {
    params.set('height', pilihan.height);
  }

  aturSibuk(true, tombolUnduh, 'Menyiapkan file... (bisa 1-2 menit)');

  try {
    const res = await fetchDenganBatas('/api/download?' + params.toString(), {}, 300000);

    if (!res.ok) {
      let data = {};
      try { data = await res.json(); } catch (e) {}
      tampilPesan(pesanDariServer(res.status, data, urlAktif));
      return;
    }

    const blob = await res.blob();
    const nama = ambilNamaFile(res.headers.get('Content-Disposition'), pilihan.type);
    const alamat = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = alamat;
    a.download = nama;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(alamat); }, 10000);
  } catch (e) {
    tampilPesan(PESAN.umum);
  } finally {
    aturSibuk(false, tombolUnduh, 'Unduh');
  }
}

tombolKonversi.addEventListener('click', konversi);
tombolUnduh.addEventListener('click', unduh);
kolomLink.addEventListener('keydown', function (e) {
  if (e.key === 'Enter') konversi();
});
