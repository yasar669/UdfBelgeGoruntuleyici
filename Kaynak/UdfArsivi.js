'use strict';
// UDF dosyası, içinde content.xml bulunan bir zip arşividir. Dış kütüphane
// kullanmamak için yalnızca gereken kadar zip okunur.
const zlib = require('node:zlib');

const EN_BUYUK_ICERIK = 64 * 1024 * 1024;

function zipGirdileri(tampon) {
  const altSinir = Math.max(0, tampon.length - 22 - 0xffff);
  let son = -1;
  for (let i = tampon.length - 22; i >= altSinir; i--) {
    if (tampon.readUInt32LE(i) === 0x06054b50) { son = i; break; }
  }
  if (son < 0) throw new Error('Dosya geçerli bir UDF arşivi değil.');
  const adet = tampon.readUInt16LE(son + 10);
  let konum = tampon.readUInt32LE(son + 16);
  const girdiler = new Map();
  for (let i = 0; i < adet; i++) {
    if (konum + 46 > tampon.length || tampon.readUInt32LE(konum) !== 0x02014b50) {
      throw new Error('UDF arşivinin dizini bozuk.');
    }
    const adUzunlugu = tampon.readUInt16LE(konum + 28);
    const ad = tampon.toString('utf8', konum + 46, konum + 46 + adUzunlugu);
    girdiler.set(ad, {
      sifreli: (tampon.readUInt16LE(konum + 8) & 1) === 1,
      yontem: tampon.readUInt16LE(konum + 10),
      sikisikBoy: tampon.readUInt32LE(konum + 20),
      baslik: tampon.readUInt32LE(konum + 42)
    });
    konum += 46 + adUzunlugu + tampon.readUInt16LE(konum + 30) + tampon.readUInt16LE(konum + 32);
  }
  return girdiler;
}

function girdiOku(tampon, girdi) {
  if (girdi.sifreli) throw new Error('Arşiv şifreli olduğu için açılamıyor.');
  const b = girdi.baslik;
  if (b + 30 > tampon.length || tampon.readUInt32LE(b) !== 0x04034b50) {
    throw new Error('UDF arşivinin içeriği bozuk.');
  }
  const basla = b + 30 + tampon.readUInt16LE(b + 26) + tampon.readUInt16LE(b + 28);
  const veri = tampon.subarray(basla, basla + girdi.sikisikBoy);
  if (girdi.yontem === 0) return veri;
  if (girdi.yontem === 8) return zlib.inflateRawSync(veri, { maxOutputLength: EN_BUYUK_ICERIK });
  throw new Error('Arşivin sıkıştırma yöntemi desteklenmiyor.');
}

function udfAc(baytlar) {
  const tampon = Buffer.from(baytlar.buffer, baytlar.byteOffset, baytlar.byteLength);
  if (tampon.length === 0) throw new Error('Dosya boş.');
  const ilk = tampon.toString('utf8', 0, 64).replace(/^\uFEFF/, '').trimStart();
  if (ilk.startsWith('<')) return { xml: tampon.toString('utf8'), imzaVar: false };
  if (tampon.length < 22) throw new Error('Dosya geçerli bir UDF arşivi değil.');
  const girdiler = zipGirdileri(tampon);
  const icerik = girdiler.get('content.xml');
  if (!icerik) throw new Error('Arşivin içinde belge metni (content.xml) yok.');
  return { xml: girdiOku(tampon, icerik).toString('utf8'), imzaVar: girdiler.has('sign.sgn') };
}

module.exports = { udfAc };
