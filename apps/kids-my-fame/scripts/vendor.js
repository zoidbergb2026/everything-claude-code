'use strict';
// Copie les bibliothèques locales (OCR Tesseract, SDK Claude) dans www/vendor
// pour que l'application fonctionne hors ligne dans le WebView Android.
const fs = require('fs');
const path = require('path');
const https = require('https');

const root = path.join(__dirname, '..');
const nm = path.join(root, 'node_modules');
const out = path.join(root, 'www', 'vendor');
const tess = path.join(out, 'tess');
fs.mkdirSync(tess, { recursive: true });

const copy = (from, to) => fs.copyFileSync(path.join(nm, from), path.join(out, to));
copy('tesseract.js/dist/tesseract.min.js', 'tesseract.min.js');
copy('tesseract.js/dist/worker.min.js', 'tess/worker.min.js');
for (const f of fs.readdirSync(path.join(nm, 'tesseract.js-core'))) {
  if (/^tesseract-core(-simd)?-lstm\.wasm\.js$/.test(f)) copy(`tesseract.js-core/${f}`, `tess/${f}`);
}

require('esbuild').buildSync({
  entryPoints: [path.join(root, 'scripts', 'anthropic-entry.js')],
  bundle: true, minify: true, format: 'iife', platform: 'browser',
  outfile: path.join(out, 'anthropic.js'),
});

function download(url, dest) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return download(res.headers.location, dest).then(resolve, reject);
      }
      if (res.statusCode !== 200) return reject(new Error(`${url} -> ${res.statusCode}`));
      const file = fs.createWriteStream(dest);
      res.pipe(file);
      file.on('finish', () => file.close(resolve));
    }).on('error', reject);
  });
}

(async () => {
  for (const lang of ['fra', 'ara']) {
    // Données stockées non compressées : l'empaquetage Android décompresse les .gz.
    const dest = path.join(tess, `${lang}.traineddata`);
    if (fs.existsSync(dest) && fs.statSync(dest).size > 100000) continue;
    const gz = `${dest}.gz`;
    await download(`https://cdn.jsdelivr.net/npm/@tesseract.js-data/${lang}@1.0.0/4.0.0_best_int/${lang}.traineddata.gz`, gz);
    fs.writeFileSync(dest, require('zlib').gunzipSync(fs.readFileSync(gz)));
    fs.unlinkSync(gz);
    console.log(`langue OCR ${lang} téléchargée`);
  }
  console.log('vendor OK');
})().catch((e) => { console.error(e); process.exit(1); });
