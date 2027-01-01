'use strict';
// UDF içeriği için küçük bir XML okuyucu. DOCTYPE kabul edilmez; böylece
// dışarıdan içerik çağıran veya kendini çoğaltan tanımlar işlenmez.
const ADLI = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function varlikCoz(metin) {
  return metin.replace(/&(#x[0-9a-fA-F]+|#\d+|\w+);/g, (tam, ad) => {
    if (ad[0] !== '#') return Object.hasOwn(ADLI, ad) ? ADLI[ad] : tam;
    const kod = ad[1] === 'x' ? parseInt(ad.slice(2), 16) : parseInt(ad.slice(1), 10);
    return kod > 0 && kod <= 0x10ffff ? String.fromCodePoint(kod) : '';
  });
}

function dugum(ad, nitelikler) {
  return { ad, nitelikler, cocuklar: [], metin: '' };
}

function xmlOku(kaynak) {
  const x = kaynak.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const kok = dugum('#belge', {});
  const yigin = [kok];
  let i = 0;
  const atla = (son, konum) => {
    const j = x.indexOf(son, konum);
    if (j < 0) throw new Error('Belgenin XML yapısı yarım kalmış.');
    return j;
  };
  while (i < x.length) {
    const ust = yigin[yigin.length - 1];
    const a = x.indexOf('<', i);
    if (a < 0) { ust.metin += varlikCoz(x.slice(i)); break; }
    if (a > i) ust.metin += varlikCoz(x.slice(i, a));
    if (x.startsWith('<![CDATA[', a)) {
      const b = atla(']]>', a + 9);
      ust.metin += x.slice(a + 9, b);
      i = b + 3;
    } else if (x.startsWith('<!--', a)) {
      i = atla('-->', a + 4) + 3;
    } else if (x.startsWith('<?', a)) {
      i = atla('?>', a + 2) + 2;
    } else if (x.startsWith('<!', a)) {
      throw new Error('Belgede izin verilmeyen bir XML tanımı var.');
    } else if (x[a + 1] === '/') {
      const b = atla('>', a + 2);
      const ad = x.slice(a + 2, b).trim();
      if (yigin.length < 2 || ust.ad !== ad) throw new Error('Belgenin XML yapısı bozuk.');
      yigin.pop();
      i = b + 1;
    } else {
      const desen = /<([^\s/>]+)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/y;
      desen.lastIndex = a;
      const e = desen.exec(x);
      if (!e) throw new Error('Belgenin XML yapısı bozuk.');
      const nitelikler = Object.create(null);
      for (const n of e[2].matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
        nitelikler[n[1]] = varlikCoz(n[2] ?? n[3]);
      }
      const yeni = dugum(e[1], nitelikler);
      ust.cocuklar.push(yeni);
      if (!e[3]) yigin.push(yeni);
      i = desen.lastIndex;
    }
  }
  if (yigin.length !== 1 || kok.cocuklar.length !== 1) throw new Error('Belgenin XML yapısı bozuk.');
  return kok.cocuklar[0];
}

const cocuk = (d, ad) => d?.cocuklar.find((c) => c.ad === ad);

module.exports = { xmlOku, cocuk };
