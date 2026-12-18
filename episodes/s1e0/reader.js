// Builds the manga page from chapter.js: irregular panels (clip-path), thick uneven borders, HTML lettering over baked art.
import { ROWS, K, PAGE } from './chapter.js';

const G = 14; // gutter between slanted neighbours, design units
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pct = (v) => +(v).toFixed(2) + '%';
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

function polygon(p, i, n, slant, flip) {
  if (!slant || n < 2) return '';
  const w = p.w;
  let lt = 0, lb = 0, rt = w, rb = w;
  if (i > 0) { lt = flip ? G : K + G; lb = flip ? K + G : G; }
  if (i < n - 1) { rt = flip ? w - K : w; rb = flip ? w : w - K; }
  const f = (x) => pct(x / w * 100);
  return `polygon(${f(lt)} 0,${f(rt)} 0,${f(rb)} 100%,${f(lb)} 100%)`;
}

let k = 0;
const rows = document.getElementById('rows');
ROWS.forEach((row, ri) => {
  const sec = document.createElement('section');
  sec.className = 'row' + (row.bleed ? ' bleed' : '') + (row.slant ? ' slant' : '');
  sec.style.setProperty('--ar', PAGE + ' / ' + row.h);
  const flip = ri % 2 === 1;
  row.panels.forEach((p, i) => {
    k++;
    const clip = polygon(p, i, row.panels.length, row.slant, flip);
    const el = document.createElement('div');
    el.className = 'panel';
    el.id = p.id;
    el.style.setProperty('--w', p.w / 10 + '%');
    el.style.setProperty('--ml', i ? pct(-K / 10) : '0%');
    el.style.setProperty('--pa', p.w + ' / ' + row.h);
    if (clip) el.style.setProperty('--clip', clip);
    for (const [j, side] of ['t', 'r', 'b', 'l'].entries()) el.style.setProperty('--k' + side, (0.7 + hash(k * 4 + j) * 0.6).toFixed(2));
    const dots = (p.bub || []).map((b) => bubble(b)).join('') + (p.sfx || []).map((s) => sfx(s)).join('');
    el.innerHTML = '<div class="art"></div><div class="in"><img src="panels/' + p.id + '.webp" alt="Panel ' + k + '" ' + (ri < 3 ? '' : 'loading="lazy" ') + 'decoding="async"></div><div class="ov">' + dots + '</div>';
    sec.append(el);
  });
  rows.append(sec);
});

function bubble(b) {
  return '<div class="bub ' + b.kind + '" data-tail="' + (b.tail || '') + '" style="left:' + b.x + '%;top:' + b.y + '%;width:' + b.w + '%"><span>' + esc(b.text) + '</span></div>';
}
function sfx(s) {
  return '<div class="sfx ' + (s.c === 'k' ? 'blk' : 'wht') + '" style="left:' + s.x + '%;top:' + s.y + '%;--s:' + s.s + ';--r:' + (s.r || 0) + 'deg" aria-hidden="true">' + esc(s.text) + '</div>';
}

// ink in as panels scroll into view (skipped when the visitor asked for reduced motion)
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('show'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });
  document.querySelectorAll('.panel').forEach((p) => { p.classList.add('pre'); io.observe(p); });
}
