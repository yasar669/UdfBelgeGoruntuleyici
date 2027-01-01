'use strict';
(() => {
  const api = typeof acquireVsCodeApi === 'function' ? acquireVsCodeApi() : undefined;
  const PT = 96 / 72;
  const ARALIK = 16;
  const $ = (id) => document.getElementById(id);
  const belge = $('belge');
  const govde = $('govde');
  const d = JSON.parse(belge.dataset.duzen);
  const boy = d.boy * PT;
  let icBoy = (d.boy - d.ust - d.alt) * PT;

  // Sekme durakları: [konum, hiza] (0 sol, 1 sağ, 2 orta). Durak yoksa her 72 puntoda bir.
  function sekmeleriYerlestir(kok) {
    for (const p of kok.querySelectorAll('p')) {
      const sekmeler = [...p.querySelectorAll('.sekme')];
      if (!sekmeler.length) continue;
      const duraklar = (p.dataset.duraklar || '').split(',').filter(Boolean).map((t) => t.split(':').map(Number));
      const sol = p.getBoundingClientRect().left;
      for (const s of sekmeler) s.style.width = '0';
      sekmeler.forEach((s, i) => {
        const x = (s.getBoundingClientRect().left - sol) / PT;
        const durak = duraklar.find((t) => t[0] > x + 0.01);
        let en;
        if (durak) {
          en = durak[0] - x;
          if (durak[1]) {
            const r = document.createRange();
            r.setStartAfter(s);
            if (sekmeler[i + 1]) r.setEndBefore(sekmeler[i + 1]); else r.setEndAfter(p.lastChild);
            const satir = s.getBoundingClientRect().bottom;
            const kutular = [...r.getClientRects()].filter((k) => k.width && Math.abs(k.bottom - satir) < 12);
            const w = kutular.length ? (Math.max(...kutular.map((k) => k.right)) - Math.min(...kutular.map((k) => k.left))) / PT : 0;
            en -= durak[1] === 2 ? w / 2 : w;
          }
        } else {
          en = duraklar.length ? 5 : (Math.floor(x / 72) + 1) * 72 - x;
        }
        s.style.width = `${Math.max(1, en)}pt`;
      });
    }
  }

  const ust0 = () => govde.getBoundingClientRect().top;
  function ayracEkle(once, h, etiket) {
    const a = document.createElement(etiket);
    a.className = 'ayrac';
    a.style.height = `${h}px`;
    once.before(a);
  }

  // Sayfa sınırını aşan ilk satırı bulur ve o satırın başından böler.
  function paragrafiBol(p, sinir, h) {
    if (p.querySelector('.imza')) return false;
    const gez = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    const r = document.createRange();
    const alt = (n, i) => {
      r.setStart(n, i); r.setEnd(n, i + 1);
      const k = r.getClientRects();
      return k.length ? k[k.length - 1].bottom - ust0() : -1;
    };
    for (let n = gez.nextNode(); n; n = gez.nextNode()) {
      if (n.parentElement.className === 'sekme' || !n.length || alt(n, n.length - 1) <= sinir) continue;
      let a = 0;
      let b = n.length - 1;
      while (a < b) { const m = (a + b) >> 1; if (alt(n, m) > sinir) b = m; else a = m + 1; }
      const kalan = a ? n.splitText(a) : n;
      const ilkSatir = (() => { r.setStart(kalan, 0); r.setEnd(kalan, 1); return r.getBoundingClientRect().top - ust0(); })();
      if (ilkSatir - (p.getBoundingClientRect().top - ust0()) < 2) return false;
      ayracEkle(kalan, h(ilkSatir), 'span');
      return true;
    }
    return false;
  }

  function sayfala() {
    const adim = boy + ARALIK;
    let sayfa = 0;
    const sinir = () => sayfa * adim + icBoy;
    const sonraki = (y) => (sayfa + 1) * adim - y;
    const isle = (kok) => {
      for (const o of [...kok.children]) {
        if (o.className === 'ayrac') continue;
        if (o.classList.contains('sayfaSonu')) {
          o.style.height = `${sonraki(o.getBoundingClientRect().top - ust0())}px`;
          sayfa++;
          continue;
        }
        for (let tur = 0; tur < 500; tur++) {
          const k = o.getBoundingClientRect();
          const y = k.top - ust0();
          if (k.bottom - ust0() <= sinir() + 0.5) break;
          if (o.matches('.tablo')) { isle(o); break; }
          // Uzun tablo satırı, hücrelerinin her biri kendi içinde bölünerek sonraki sayfaya sürer.
          if (o.matches('.satir') && k.height > 90) {
            const bas = sayfa;
            let son = bas;
            for (const h of o.children) { sayfa = bas; isle(h); son = Math.max(son, sayfa); }
            sayfa = son;
            break;
          }
          const sigar = k.height <= icBoy;
          if (o.matches('p') && paragrafiBol(o, sinir(), sonraki)) { sayfa++; continue; }
          if (y > sayfa * adim + 1 && (sigar || o.matches('p'))) { ayracEkle(o, sonraki(y), 'div'); sayfa++; continue; }
          if (sigar) break;
          // Bölünemeyen ve bir sayfaya sığmayan öğe (ör. büyük resim) olduğu gibi sürer.
          sayfa = Math.floor((k.bottom - ust0()) / adim);
          break;
        }
      }
    };
    isle(govde);
    return sayfa + 1;
  }

  function ekYap(ad, sayfaNo, adet) {
    const sablon = $(ad);
    if (!sablon || sayfaNo < Number(sablon.dataset.ilk)) return undefined;
    const e = document.createElement('div');
    e.className = 'ek';
    e.style.cssText = `left:${d.sol}pt;right:${d.sag}pt;${ad === 'ustBilgi' ? 'top' : 'bottom'}:${sablon.dataset.uzaklik}pt`;
    e.append(sablon.content.cloneNode(true));
    if (sablon.dataset.on !== undefined) {
      const n = document.createElement('div');
      n.style.cssText = `text-align:center;font:${sablon.dataset.boy}pt Arial,sans-serif`;
      n.textContent = `${sablon.dataset.on}${sayfaNo}${sablon.dataset.ayrac ? sablon.dataset.ayrac + adet : ''}`;
      e.append(n);
    }
    return e;
  }

  // Üst ve alt bilgi kenar boşluğuna sığmıyorsa gövdeye ayrılan alan daraltılır.
  function ekYeriAyir() {
    const pay = (ad, bosluk) => {
      const e = ekYap(ad, Infinity, 1);
      if (!e) return bosluk;
      belge.append(e);
      const gereken = Number($(ad).dataset.uzaklik) + e.getBoundingClientRect().height / PT + 4;
      e.remove();
      return Math.max(bosluk, Math.min(gereken, d.boy / 3));
    };
    const ust = pay('ustBilgi', d.ust);
    govde.style.top = `${ust}pt`;
    icBoy = (d.boy - ust - pay('altBilgi', d.alt)) * PT;
  }

  function kagitlariKoy(adet) {
    const adim = boy + ARALIK;
    belge.style.height = `${adet * adim - ARALIK}px`;
    for (let i = 0; i < adet; i++) {
      const k = document.createElement('div');
      k.className = 'kagit';
      k.style.top = `${i * adim}px`;
      k.style.height = `${boy}px`;
      belge.insertBefore(k, govde);
      for (const ad of ['ustBilgi', 'altBilgi']) {
        const e = ekYap(ad, i + 1, adet);
        if (!e) continue;
        k.append(e);
        sekmeleriYerlestir(e);
      }
    }
  }

  const kok = document.documentElement;
  const cubuk = $('cubuk');
  const kayit = api?.getState();
  let oran = 1;
  let elleAyarli = kayit?.elle === true;

  // (x, y) noktasındaki yazı, oran değişince ekranda aynı yerde kalır.
  function oranla(yeni, x = kok.clientWidth / 2, y = cubuk.getBoundingClientRect().bottom) {
    const k = belge.getBoundingClientRect();
    x = Math.min(k.right, Math.max(k.left, x));
    y = Math.min(k.bottom, Math.max(k.top, y));
    const artis = Math.min(4, Math.max(0.3, yeni)) / oran;
    oran *= artis;
    belge.style.transform = `scale(${oran})`;
    $('alan').style.width = `${d.en * PT * oran}px`;
    $('alan').style.height = `${belge.offsetHeight * oran}px`;
    const s = belge.getBoundingClientRect();
    scrollBy(s.left + (x - k.left) * artis - x, s.top + (y - k.top) * artis - y);
    $('oran').textContent = `%${Math.round(oran * 100)}`;
    api?.setState({ oran, elle: elleAyarli });
  }
  const yakinlastir = (yeni, x, y) => { elleAyarli = true; oranla(yeni, x, y); };
  const sigdir = () => { elleAyarli = false; oranla((kok.clientWidth - 32) / (d.en * PT)); };
  function pencereDegisti() {
    if (!kok.clientWidth) return;
    cubuk.style.width = `${kok.clientWidth}px`;
    if (!elleAyarli) sigdir();
  }

  // İki parmakla yakınlaştırma, tarayıcıda Ctrl basılı tekerlek olayı olarak gelir.
  function parmaklaYakinlastirmayiDinle() {
    let birikim = 0;
    let nokta;
    addEventListener('wheel', (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      if (!nokta) {
        requestAnimationFrame(() => {
          const [x, y] = nokta;
          nokta = undefined;
          yakinlastir(oran * Math.exp(-birikim / 100), x, y);
          birikim = 0;
        });
      }
      birikim += Math.min(15, Math.max(-15, e.deltaY * (e.deltaMode ? 16 : 1)));
      nokta = [e.clientX, e.clientY];
    }, { passive: false });
  }

  async function hazirla() {
    await document.fonts.ready;
    await Promise.all([...govde.querySelectorAll('img')].map((r) => r.decode().catch(() => undefined)));
    ekYeriAyir();
    sekmeleriYerlestir(govde);
    const adet = sayfala();
    kagitlariKoy(adet);
    const sayac = () => {
      const s = Math.floor((document.scrollingElement.scrollTop / oran + innerHeight / oran / 2) / (boy + ARALIK)) + 1;
      $('sayfa').textContent = `Sayfa ${Math.min(adet, Math.max(1, s))} / ${adet}`;
    };
    addEventListener('scroll', sayac, { passive: true });
    $('buyut').onclick = () => yakinlastir(oran * 1.15);
    $('kucult').onclick = () => yakinlastir(oran / 1.15);
    $('oran').onclick = () => yakinlastir(1);
    $('sigdir').onclick = sigdir;
    addEventListener('keydown', (e) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      if (e.key === '+' || e.key === '=') yakinlastir(oran * 1.15);
      else if (e.key === '-') yakinlastir(oran / 1.15);
      else if (e.key === '0') yakinlastir(1);
      else return;
      e.preventDefault();
    });
    addEventListener('resize', pencereDegisti);
    parmaklaYakinlastirmayiDinle();
    pencereDegisti();
    if (elleAyarli) yakinlastir(kayit.oran);
    sayac();
    document.body.dataset.hazir = String(adet);
  }
  hazirla();
})();
