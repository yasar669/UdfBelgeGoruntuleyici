'use strict';
// UDF içeriğini HTML'e çevirir. Belgeden gelen her metin kaçışlanır; stil
// değerleri yalnızca sayı, renk ve denetlenmiş yazı tipi adı olarak yazılır.
const { xmlOku, cocuk } = require('./XmlOkuyucu.js');

const KACIS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const kacir = (m) => m.replace(/[&<>"']/g, (c) => KACIS[c]);

function sayi(deger, varsayilan = 0, enAz = -2000, enCok = 2000) {
  const s = Number.parseFloat(deger);
  return Number.isFinite(s) ? Math.min(enCok, Math.max(enAz, s)) : varsayilan;
}
const pt = (s) => `${Math.round(s * 1000) / 1000}pt`;

function renk(deger) {
  const s = Number.parseInt(deger, 10);
  return Number.isFinite(s) ? `#${(s & 0xffffff).toString(16).padStart(6, '0')}` : undefined;
}

const KAGITLAR = { 1: [595.28, 841.89], 8: [841.89, 1190.55], 11: [419.53, 595.28] };

// Alan adlarındaki rakam ve boşluklar veri bölümünde Xa-Xj ve Xo olarak yazılır.
const veriAdi = (ad) => ad.replace(/X([a-jo])/g, (_, h) => (h === 'o' ? ' ' : String(h.charCodeAt(0) - 97)));

function veriBul(kapsamlar, ad) {
  if (!ad) return [];
  for (let i = kapsamlar.length - 1; i >= 0; i--) {
    const bulunan = kapsamlar[i].cocuklar.filter((c) => c.ad === ad || veriAdi(c.ad) === ad);
    if (bulunan.length) return bulunan;
  }
  return [];
}

function listeBicimi(a) {
  if (a.Bulleted === 'true') {
    const t = a.BulletType ?? '';
    if (/RECTANGLE_D|SQUARE_E|EMPTY/.test(t)) return { isaret: '□' };
    if (/RECTANGLE|SQUARE/.test(t)) return { isaret: '■' };
    if (/DIAMOND/.test(t)) return { isaret: '◆' };
    if (/ARROW|TRIANGLE/.test(t)) return { isaret: '➤' };
    return { isaret: '•' };
  }
  return a.Numbered === 'true' ? { numara: a.NumberType ?? '' } : undefined;
}

function roma(n) {
  const t = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let s = '';
  for (const [d, h] of t) while (n >= d) { s += h; n -= d; }
  return s;
}

function numaraYaz(tur, n) {
  let g = String(n);
  if (/ROMAN/.test(tur)) g = roma(n);
  else if (/CHAR/.test(tur)) g = String.fromCharCode(65 + ((n - 1) % 26));
  if (/SMALL/.test(tur)) g = g.toLowerCase();
  if (/TRE|DASH/.test(tur)) return `${g}-`;
  if (/PARE?NTHESIS_BOTH|BOTH/.test(tur)) return `(${g})`;
  if (/PAR|RIGHT/.test(tur)) return `${g})`;
  return `${g}.`;
}

// İmza alanı gibi bazı veriler küçük bir HTML tablosu taşır. Yalnızca hücre
// metinleri alınır, etiketlerin kendisi sayfaya geçirilmez.
function htmlVerisi(deger) {
  const coz = (m) => m.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const satirlar = [...deger.matchAll(/<tr[^>]*>([\s\S]*?)(?:<\/tr>|$)/gi)].map((s) =>
    [...s[1].matchAll(/<td[^>]*>([\s\S]*?)(?:<\/td>|$)/gi)].map((h) => coz(h[1]).trim()));
  const sutun = Math.max(0, ...satirlar.map((s) => s.length));
  if (!sutun) return undefined;
  return `<span class="imza" style="grid-template-columns:repeat(${Math.min(sutun, 12)},1fr)">${satirlar
    .map((s) => Array.from({ length: sutun }, (_, i) => `<span>${kacir(s[i] ?? '')}</span>`).join('')).join('')}</span>`;
}

class Cizici {
  constructor(kok) {
    const icerik = cocuk(kok, 'content');
    if (kok.ad !== 'template' || !icerik) throw new Error('Bu dosya bir UDF belgesi değil.');
    this.kok = kok;
    this.metin = icerik.metin;
    this.stiller = new Map((cocuk(kok, 'styles')?.cocuklar ?? []).map((s) => [s.nitelikler.name, s.nitelikler]));
    this.veri = cocuk(kok, 'data');
    this.kapsam = this.veri ? [this.veri] : [];
    this.sayaclar = new Map();
  }

  stilZinciri(ad) {
    const zincir = [];
    for (const gorulen = new Set(); ad && !gorulen.has(ad);) {
      gorulen.add(ad);
      const s = this.stiller.get(ad);
      if (!s) break;
      zincir.push(s);
      ad = s.resolver;
    }
    return zincir;
  }

  yaziStili(n, p) {
    const katmanlar = [n, ...this.stilZinciri(n.resolver), p, ...this.stilZinciri(p.resolver), ...this.stilZinciri('hvl-default')];
    const al = (k) => katmanlar.find((s) => s[k] !== undefined && s[k] !== '')?.[k];
    let aile = (al('family') ?? 'Times New Roman').replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 60);
    if (!aile || /^(Dialog|SansSerif|Editor)/.test(aile)) aile = 'Arial';
    return {
      aile, boy: sayi(al('size'), 12, 1, 200),
      kalin: al('bold') === 'true', italik: al('italic') === 'true',
      alti: al('underline') === 'true', ustu: al('strikethrough') === 'true',
      alt: al('subscript') === 'true', ust: al('superscript') === 'true',
      renk: renk(al('foreground')), zemin: renk(n.background)
    };
  }

  parcaHtml(metin, s) {
    if (!metin) return '';
    const cizgi = [s.alti && 'underline', s.ustu && 'line-through'].filter(Boolean).join(' ');
    const stil = [`font-family:'${s.aile}','Times New Roman',serif`, `font-size:${pt(s.alt || s.ust ? s.boy * 0.66 : s.boy)}`,
      s.kalin && 'font-weight:bold', s.italik && 'font-style:italic', cizgi && `text-decoration:${cizgi}`,
      (s.alt || s.ust) && `vertical-align:${s.alt ? 'sub' : 'super'}`,
      s.renk && s.renk !== '#333333' && `color:${s.renk}`, s.zemin && `background:${s.zemin}`].filter(Boolean).join(';');
    return `<span style="${stil}">${kacir(metin).replace(/\t/g, '<i class="sekme">\t</i>')}</span>`;
  }

  resimHtml(n) {
    const veri = (n.imageData ?? '').replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/]+=*$/.test(veri)) return '';
    const tur = veri.startsWith('iVBOR') ? 'png' : veri.startsWith('/9j/') ? 'jpeg' : veri.startsWith('R0lGOD') ? 'gif' : veri.startsWith('Qk') ? 'bmp' : '';
    if (!tur) return '';
    const olcu = ['width', 'height'].filter((k) => sayi(n[k]) > 0).map((k) => `${k}:${pt(sayi(n[k]))}`).join(';');
    return `<img alt="Belgedeki resim" src="data:image/${tur};base64,${veri}"${olcu ? ` style="${olcu}"` : ''}>`;
  }

  // Paragraftaki ardışık parçaları, ait oldukları veri grubuna göre çizer.
  parcalar(ogeler, p, kapsamlar, sonuc) {
    for (let i = 0; i < ogeler.length;) {
      const grup = this.veri && ogeler[i].nitelikler.fieldGroupName;
      let j = i + 1;
      while (j < ogeler.length && ogeler[j].nitelikler.fieldGroupName === ogeler[i].nitelikler.fieldGroupName) j++;
      const dilim = ogeler.slice(i, j);
      if (grup) {
        const ornekler = veriBul(kapsamlar, grup);
        ornekler.forEach((o, sira) => this.dilimCiz(dilim, p, [...kapsamlar, o], sonuc, ornekler.length > 1 ? sira + 1 : 0));
      } else {
        this.dilimCiz(dilim, p, kapsamlar, sonuc, 0);
      }
      i = j;
    }
  }

  dilimCiz(dilim, p, kapsamlar, sonuc, sira) {
    for (const o of dilim) {
      const n = o.nitelikler;
      const stil = this.yaziStili(n, p);
      sonuc.boylar.push(stil);
      if (o.ad === 'image') { sonuc.html += this.resimHtml(n); sonuc.dolu = true; continue; }
      const basla = sayi(n.startOffset, 0, 0, Infinity);
      let metin = this.metin.slice(basla, basla + sayi(n.length, 0, 0, Infinity));
      if (o.ad === 'field' && this.veri) {
        if (n.fieldName === 'eol') metin = '\n';
        else if (n.fieldName === 'ceol') metin = /^(true|1)$/i.test(veriBul(kapsamlar, 'ceol')[0]?.metin.trim() ?? '') ? '\n' : '';
        else if (n.fieldName === 'auto') metin = sira ? `${sira}- ` : '';
        else if (n.fieldType === '2') {
          // Tür 2 alan bir etikettir: verisi "true" ise belgedeki yazısı aynen görünür.
          if (!/^(true|1)$/i.test(veriBul(kapsamlar, n.fieldName)[0]?.metin.trim() ?? '')) metin = '';
        } else {
          const degerler = veriBul(kapsamlar, n.fieldName).map((d) => d.metin);
          metin = degerler.find((d) => d.trim()) ?? '';
          const tablo = /<table[\s>]/i.test(metin) && htmlVerisi(metin);
          if (tablo) { sonuc.html += tablo; sonuc.dolu = true; continue; }
        }
      }
      if (metin.trim()) sonuc.dolu = true;
      sonuc.html += this.parcaHtml(metin, stil);
      sonuc.metin += metin;
    }
  }

  paragraf(d, kapsamlar) {
    const a = d.nitelikler;
    const sonuc = { html: '', metin: '', boylar: [], dolu: false };
    this.parcalar(d.cocuklar, a, kapsamlar, sonuc);
    const katmanlar = [a, ...this.stilZinciri(a.resolver)];
    const al = (k) => katmanlar.find((s) => s[k] !== undefined)?.[k];
    const hiza = { 1: 'center', 2: 'right', 3: 'justify' }[al('Alignment')] ?? 'left';
    const asili = sayi(al('Hanging'), 0, 0);
    const sol = sayi(al('LeftIndent'), 0, 0) + asili;
    const ilk = sayi(al('FirstLineIndent')) - asili;
    // Satır yüksekliğini satırdaki en büyük yazı belirlesin diye taban boy en küçük parçadan alınır.
    const taban = sonuc.boylar.reduce((e, s) => (e && e.boy <= s.boy ? e : s), undefined) ?? this.yaziStili(a, a);
    const stil = [`text-align:${hiza}`, `font-family:'${taban.aile}','Times New Roman',serif`, `font-size:${pt(taban.boy)}`,
      `line-height:${Math.round(1.15 * (1 + sayi(al('LineSpacing'), 0, 0, 10)) * 1000) / 1000}`,
      `padding:${pt(sayi(al('SpaceAbove'), 0, 0))} ${pt(sayi(al('RightIndent'), 0, 0))} ${pt(sayi(al('SpaceBelow'), 0, 0))} ${pt(sol)}`,
      ilk && `text-indent:${pt(ilk)}`].filter(Boolean).join(';');
    const duraklar = (al('TabSet') ?? '').split(',').map((t) => t.split(':').map(Number.parseFloat))
      .filter((t) => Number.isFinite(t[0])).map((t) => `${t[0]}:${t[1] || 0}`).join(',');
    const liste = listeBicimi(a);
    let isaret = '';
    if (liste?.isaret) isaret = `<span class="isaret">${liste.isaret}</span>`;
    else if (liste) {
      const duzey = sayi(a.ListLevel, 1, 0, 20);
      const sayac = this.sayaclar.get(a.ListId) ?? [];
      sayac.length = Math.min(sayac.length, duzey + 1);
      sayac[duzey] = (sayac[duzey] ?? 0) + 1;
      this.sayaclar.set(a.ListId, sayac);
      isaret = `<span class="isaret">${kacir(numaraYaz(liste.numara, sayac[duzey]))}</span>`;
    }
    // Paragrafı bitiren satır sonu ayrıca satır açmasın; boş paragraf ise yerini korusun.
    const html = sonuc.html.replace(/\n((?:<\/span>)?)$/, '$1');
    const bos = !sonuc.metin.replace(/\n$/, '') && !sonuc.dolu;
    return `<p style="${stil}"${duraklar ? ` data-duraklar="${duraklar}"` : ''}>${isaret}${html}${bos ? '<br>' : ''}</p>`;
  }

  tablo(d, kapsamlar) {
    const a = d.nitelikler;
    const oranlar = (m) => (m ?? '').split(',').map((s) => sayi(s, 1, 0.1, 100000));
    const genel = a.columnSpans ? oranlar(a.columnSpans) : [];
    const tabloVerisi = this.veri ? veriBul(kapsamlar, a.tableName) : [];
    let html = '';
    for (const satir of d.cocuklar.filter((c) => c.ad === 'row')) {
      const s = satir.nitelikler;
      let kapsamListesi = [kapsamlar];
      if (this.veri && s.rowType === 'dataRow') {
        kapsamListesi = tabloVerisi.flatMap((t) => t.cocuklar
          .filter((c) => c.nitelikler.rowName === s.rowName || veriAdi(c.ad) === s.rowName)
          .map((v) => [...kapsamlar, t, v]));
      }
      const hucreler = satir.cocuklar.filter((c) => c.ad === 'cell');
      const genislik = s.columnSpans ? oranlar(s.columnSpans) : genel;
      for (const k of kapsamListesi) {
        html += `<div class="satir"${sayi(s.height) > 0 ? ` style="min-height:${pt(sayi(s.height))}"` : ''}>${hucreler.map((h, i) => {
          const zemin = renk(h.nitelikler.bgColor ?? h.nitelikler.background);
          return `<div class="hucre" style="flex:${genislik[i] ?? 1} 1 0${zemin ? `;background:${zemin}` : ''}">${this.bloklar(h.cocuklar, k)}</div>`;
        }).join('')}</div>`;
      }
    }
    if (!html) return '';
    const kenar = a.border ?? 'borderCell';
    const sinif = /none/i.test(kenar) ? '' : /outer/i.test(kenar) ? ' dis' : ' izgara';
    return `<div class="tablo${sinif}" style="padding:${pt(sayi(a.SpaceAbove, 0, 0))} 0 ${pt(sayi(a.SpaceBelow, 0, 0))}">${html}</div>`;
  }

  bloklar(ogeler, kapsamlar) {
    let html = '';
    for (let i = 0; i < ogeler.length;) {
      const d = ogeler[i];
      const grup = d.ad === 'paragraph' && this.veri ? d.nitelikler.GroupName : undefined;
      if (!grup) {
        if (d.ad === 'paragraph') html += this.paragraf(d, kapsamlar);
        else if (d.ad === 'table') html += this.tablo(d, kapsamlar);
        else if (/^page-?break$/i.test(d.ad)) html += '<div class="sayfaSonu"></div>';
        i++;
        continue;
      }
      let j = i + 1;
      while (j < ogeler.length && ogeler[j].ad === 'paragraph' && ogeler[j].nitelikler.GroupName === grup) j++;
      // Verisi gelmeyen grup, sabit yazılarıyla birlikte belgede hiç görünmez.
      for (const o of veriBul(kapsamlar, grup)) {
        html += ogeler.slice(i, j).map((p) => this.paragraf(p, [...kapsamlar, o])).join('');
      }
      i = j;
    }
    return html;
  }

  belge() {
    const duzen = cocuk(cocuk(this.kok, 'properties'), 'pageFormat')?.nitelikler ?? {};
    let [en, boy] = KAGITLAR[duzen.mediaSizeName] ?? KAGITLAR[1];
    if (duzen.paperOrientation === '2') [en, boy] = [boy, en];
    const ogeler = cocuk(this.kok, 'elements')?.cocuklar ?? [];
    const ek = (ad, uzaklik) => {
      const d = ogeler.find((o) => o.ad === ad);
      if (!d) return undefined;
      const n = d.nitelikler;
      return {
        html: this.bloklar(d.cocuklar, this.kapsam), ilkSayfa: sayi(n.startPage, 1, 1), uzaklik: sayi(uzaklik, 20, 0, 400),
        numara: n['pageNumber-spec'] ? {
          on: n['pageNumber-foreStr'] ?? '', ayrac: n['pageNumber-seperator'] ?? '',
          tur: n['pageNumber-spec'], boy: sayi(n['pageNumber-fontSize'], 11, 4, 72)
        } : undefined
      };
    };
    return {
      en, boy,
      sol: sayi(duzen.leftMargin, 42.52, 0, en / 2), sag: sayi(duzen.rightMargin, 42.52, 0, en / 2),
      ust: sayi(duzen.topMargin, 42.52, 0, boy / 2), alt: sayi(duzen.bottomMargin, 42.52, 0, boy / 2),
      ustBilgi: ek('header', duzen.headerFOffset), altBilgi: ek('footer', duzen.footerFOffset),
      govde: this.bloklar(ogeler.filter((o) => o.ad !== 'header' && o.ad !== 'footer'), this.kapsam),
      dogrulamaKodu: cocuk(this.kok, 'webID')?.nitelikler.id?.replace(/\s+/g, ' ').trim()
    };
  }
}

const belgeCiz = (xml) => new Cizici(xmlOku(xml)).belge();

module.exports = { belgeCiz, kacir };
