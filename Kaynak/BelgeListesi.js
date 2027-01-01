'use strict';
const path = require('node:path').posix;

const sirala = (a, b) => a.localeCompare(b, 'tr', { numeric: true });

// Belgeleri bulundukları klasöre göre ayırır. Her belge: { yol: çalışma klasörüne göre yolu, uri }.
function klasorlereAyir(belgeler) {
  const klasorler = new Map();
  for (const b of belgeler) {
    const yol = path.dirname(b.yol);
    if (!klasorler.has(yol)) klasorler.set(yol, []);
    klasorler.get(yol).push(b);
  }
  return [...klasorler].sort((a, b) => sirala(a[0], b[0])).map(([yol, icindekiler]) => ({
    yol,
    ad: path.basename(yol),
    ustKlasor: path.dirname(yol) === '.' ? '' : path.dirname(yol),
    belgeler: icindekiler.sort((a, b) => sirala(a.yol, b.yol))
  }));
}

module.exports = { klasorlereAyir };
