'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const { udfAc } = require('../Kaynak/UdfArsivi.js');
const { xmlOku } = require('../Kaynak/XmlOkuyucu.js');
const { belgeCiz } = require('../Kaynak/UdfCizici.js');
const { belgeSayfasi, hataSayfasi } = require('../Kaynak/Sayfa.js');
const { klasorlereAyir } = require('../Kaynak/BelgeListesi.js');

function zipYap(dosyalar) {
  const govde = [];
  const dizin = [];
  let konum = 0;
  for (const [ad, icerik] of Object.entries(dosyalar)) {
    const a = Buffer.from(ad);
    const v = zlib.deflateRawSync(Buffer.from(icerik));
    const b = Buffer.alloc(30);
    b.writeUInt32LE(0x04034b50, 0); b.writeUInt16LE(8, 8); b.writeUInt32LE(v.length, 18); b.writeUInt16LE(a.length, 26);
    const d = Buffer.alloc(46);
    d.writeUInt32LE(0x02014b50, 0); d.writeUInt16LE(8, 10); d.writeUInt32LE(v.length, 20); d.writeUInt16LE(a.length, 28); d.writeUInt32LE(konum, 42);
    govde.push(b, a, v); dizin.push(d, a);
    konum += 30 + a.length + v.length;
  }
  const s = Buffer.alloc(22);
  s.writeUInt32LE(0x06054b50, 0); s.writeUInt16LE(Object.keys(dosyalar).length, 10); s.writeUInt32LE(konum, 16);
  return new Uint8Array(Buffer.concat([...govde, ...dizin, s]));
}

// Parçalardan, konumları kendisi hesaplayan küçük bir UDF içeriği kurar.
function belge(kur, veri = '') {
  let metin = '';
  const parca = (etiket, yazi, ek = '') => {
    const s = `<${etiket} startOffset="${metin.length}" length="${yazi.length}" ${ek}/>`;
    metin += yazi;
    return s;
  };
  const ogeler = kur(parca);
  return `<?xml version="1.0"?><template format_id="1.8"><content><![CDATA[${metin}]]></content><properties><pageFormat mediaSizeName="1" leftMargin="42" rightMargin="42" topMargin="42" bottomMargin="42"/></properties><elements>${ogeler}</elements><styles><style name="hvl-default" family="Times New Roman" size="12"/></styles>${veri}</template>`;
}
const duz = (html) => html.replace(/<\/p>/g, '|').replace(/<[^>]+>/g, '');

test('zip içinden belge ve imza bilgisi okunur', () => {
  const xml = belge((p) => `<paragraph>${p('content', 'Örnek belge\n')}</paragraph>`);
  const a = udfAc(zipYap({ 'content.xml': xml, 'sign.sgn': 'x' }));
  assert.equal(a.xml, xml);
  assert.equal(a.imzaVar, true);
  assert.equal(udfAc(zipYap({ 'content.xml': xml })).imzaVar, false);
});

test('bozuk veya ilgisiz dosyalar anlaşılır hata verir', () => {
  assert.throws(() => udfAc(new Uint8Array()), /boş/);
  assert.throws(() => udfAc(new Uint8Array(200)), /geçerli bir UDF/);
  assert.throws(() => udfAc(zipYap({ 'baska.txt': 'a' })), /content\.xml/);
  assert.throws(() => xmlOku('<!DOCTYPE a [<!ENTITY b "c">]><a>&b;</a>'), /izin verilmeyen/);
  assert.throws(() => xmlOku('<a><b></a>'), /bozuk/);
  assert.throws(() => belgeCiz('<baska/>'), /UDF belgesi değil/);
});

test('belgedeki metin ve nitelikler HTML olarak çalışmaz', () => {
  const kotu = '<img src=x onerror=alert(1)>\n';
  const html = belgeCiz(belge((p) => `<paragraph>${p('content', kotu, 'family="A\';background:url(http://x)" size="9;x" foreground="red"')}</paragraph>`)).govde;
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(!/<img|url\(|http:/.test(html));
  const sayfa = belgeSayfasi(zipYap({ 'content.xml': belge((p) => `<paragraph>${p('content', 'a\n')}</paragraph>`) }));
  assert.match(sayfa, /default-src 'none'/);
  assert.ok(hataSayfasi('<b>').includes('&lt;b&gt;'));
});

test('verisi olmayan belgede yazılar olduğu gibi kalır', () => {
  const html = belgeCiz(belge((p) => `<paragraph>${p('content', 'Dosya: ')}${p('field', '2000/1', 'fieldName="dosyaNo"')}${p('content', '\n')}</paragraph>`)).govde;
  assert.equal(duz(html), 'Dosya: 2000/1|');
});

test('form alanları, gruplar ve tekrarlanan satırlar veriden doldurulur', () => {
  const g = 'fieldGroupName="kisiGrp"';
  const xml = belge((p) => `
<paragraph>${p('content', 'No: ')}${p('field', 'dosyaNo', 'fieldName="dosyaNo"')}${p('content', '\n')}</paragraph>
<paragraph GroupName="Group5PGrp">${p('field', 'ad', `fieldName="ad" ${g}`)}${p('content', ' (kişi)', g)}${p('field', 'eol', `fieldName="eol" ${g}`)}${p('content', 'gizli', 'fieldGroupName="yokGrp"')}</paragraph>
<paragraph GroupName="Group7PGrp">${p('content', ': görünmemeli\n')}</paragraph>
<paragraph>${p('field', 'Görevli', 'fieldName="Görevli" fieldType="2"')}${p('field', 'Diğer', 'fieldName="Diğer" fieldType="2"')}${p('content', '\n')}</paragraph>
<table tableName="Tablo40" columnSpans="1,2" border="borderNone"><row rowType="dataRow" rowName="row11"><cell><paragraph>${p('field', 'tutar', 'fieldName="tutar"')}</paragraph></cell></row></table>`,
  `<data><dosyaNo>2000/1</dosyaNo><GroupXfPGrp><kisiGrp><ad>Ada</ad></kisiGrp><kisiGrp><ad>Can</ad></kisiGrp></GroupXfPGrp><Görevli>true</Görevli><Diğer>false</Diğer><TabloXeXa><rowXbXb rowType="dataRow" rowName="row11"><tutar>10</tutar></rowXbXb><rowXbXb rowType="dataRow" rowName="row11"><tutar>20</tutar></rowXbXb></TabloXeXa></data>`);
  assert.equal(duz(belgeCiz(xml).govde), 'No: 2000/1|Ada (kişi)\nCan (kişi)|Görevli|10|20|');
});

test('imza tablosu etiketlerinden arındırılır', () => {
  const xml = belge((p) => `<paragraph>${p('field', 'imza', 'fieldName="imza"')}</paragraph>`,
    '<data><imza>&lt;table&gt;&lt;tr&gt;&lt;td onclick="x"&gt;&lt;/td&gt;&lt;td&gt;Ada&lt;script&gt;x&lt;/script&gt;&lt;/td&gt;&lt;/tr&gt;&lt;/table&gt;</imza></data>');
  const html = belgeCiz(xml).govde;
  assert.match(html, /class="imza"/);
  assert.ok(!/script|onclick/.test(html));
});

test('belgeler klasörlerine göre ayrılır ve sıralanır', () => {
  const k = klasorlereAyir(['B/Dosya10/2.udf', 'B/Dosya9/b.udf', 'kok.udf', 'B/Dosya9/a.udf'].map((yol) => ({ yol })));
  assert.deepEqual(k.map((x) => [x.ad, x.ustKlasor, x.belgeler.map((b) => b.yol)]), [
    ['.', '', ['kok.udf']],
    ['Dosya9', 'B', ['B/Dosya9/a.udf', 'B/Dosya9/b.udf']],
    ['Dosya10', 'B', ['B/Dosya10/2.udf']]
  ]);
  assert.deepEqual(klasorlereAyir([]), []);
});
