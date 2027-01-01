'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { udfAc } = require('./UdfArsivi.js');
const { belgeCiz, kacir } = require('./UdfCizici.js');

const medya = (ad) => fs.readFileSync(path.join(__dirname, '..', 'Medya', ad), 'utf8');
const css = medya('Sayfa.css');
const js = medya('Sayfa.js');

function cerceve(govde, betik) {
  const anahtar = crypto.randomBytes(18).toString('base64');
  const izin = `default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'nonce-${anahtar}'`;
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${izin}"><style>${css}</style></head><body>${govde}${betik ? `<script nonce="${anahtar}">${js}</script>` : ''}</body></html>`;
}

function ekSablonu(ad, ek) {
  if (!ek) return '';
  const n = ek.numara;
  return `<template id="${ad}" data-ilk="${ek.ilkSayfa}" data-uzaklik="${ek.uzaklik}"${n ? ` data-on="${kacir(n.on)}" data-ayrac="${kacir(n.ayrac)}" data-boy="${n.boy}"` : ''}>${ek.html}</template>`;
}

function belgeSayfasi(baytlar) {
  const { xml, imzaVar } = udfAc(baytlar);
  const b = belgeCiz(xml);
  const duzen = kacir(JSON.stringify({ en: b.en, boy: b.boy, sol: b.sol, sag: b.sag, ust: b.ust, alt: b.alt }));
  return cerceve(`<div id="cubuk"><span id="sayfa"></span>
<button id="kucult" title="Uzaklaştır" aria-label="Uzaklaştır">−</button><button id="oran" title="Gerçek boyuta dön">%100</button><button id="buyut" title="Yakınlaştır" aria-label="Yakınlaştır">+</button>
<button id="sigdir">Genişliğe sığdır</button><span class="bosluk"></span>
${imzaVar ? '<span class="bilgi" title="İmzanın geçerliliği bu eklentiyle denetlenmez.">E-imza dosyası var</span>' : ''}
${b.dogrulamaKodu ? `<span class="bilgi">Doğrulama kodu: ${kacir(b.dogrulamaKodu)}</span>` : ''}</div>
${ekSablonu('ustBilgi', b.ustBilgi)}${ekSablonu('altBilgi', b.altBilgi)}
<div id="masa"><div id="belge" data-duzen="${duzen}" style="width:${b.en}pt;min-height:${b.boy}pt"><div id="govde" style="top:${b.ust}pt;margin-left:${b.sol}pt;margin-right:${b.sag}pt">${b.govde}</div></div></div>`, true);
}

const hataSayfasi = (ileti) => cerceve(`<div id="hata"><h2>Belge açılamadı</h2><p>${kacir(ileti)}</p><p>Dosya eksik inmiş veya bozulmuş olabilir. Belgeyi UYAP'tan yeniden indirip deneyin.</p></div>`, false);

module.exports = { belgeSayfasi, hataSayfasi };
