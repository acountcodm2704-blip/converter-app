const path = require('path');
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const apiRouter = require('./routes/api');
const { mulaiPembersih } = require('./services/pembersih');

const app = express();

// Di belakang proxy hosting: percayai 1 lapis proxy supaya rate limit membaca IP pengguna yang asli
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;

// Batas permintaan: 10 per menit untuk tiap pengguna
const pembatas = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Terlalu banyak permintaan, coba lagi satu menit lagi' },
});

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(['/api/info', '/api/download'], pembatas);
app.use('/api', apiRouter);

app.listen(PORT, () => {
  console.log('Server jalan di port ' + PORT);
  mulaiPembersih();
});