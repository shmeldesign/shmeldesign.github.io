// shmel.design
//
// Three states, kept in the address bar:
//   (no hash)  landing      — static, nothing scrolls
//   #work      project list — slides up from below
//   #glimpse, #susu  a case study — the cover shrinks into the project page

const root = document.documentElement;
const hero = document.querySelector('.hero');
const work = document.getElementById('work-area');
const rail = work.querySelector('.rail');
const scroller = work.querySelector('.scroller');
const MOVE = 600;   // ms, matches --move
const desktop = () => window.matchMedia('(min-width: 1024px)').matches;
const caseOpen = () => root.classList.contains('case');

// ---------- measurements ----------
// --vw = real content width (no scrollbar), so the 12 columns are exact.
function setVw() {
  const w = root.classList.contains('case-shown') ? scroller.clientWidth : root.clientWidth;
  root.style.setProperty('--vw', w + 'px');
}

// ---------- the landing sentence ----------
// Desktop: laid out like a picture of the 1280 × 832 design. The size is set so the first line's
// last letter sits where the design has it (h1 data-last) — or, without data-last, so the longest
// line ends exactly at the right margin — the first baseline sits at data-base,
// and each block takes its height from the design (data-y: top and bottom at 1280). Everything
// scales with the window; if a line would ever run past the margin, the size steps down to fit.
// On every screen a block covers its word, punctuation included, and:
//   · runs on to the right margin when its word ends a line after other words ("through visuals,")
//     — a word alone on its line keeps a block its own width ("research,");
//   · on phones, reaches the next block when the next word is hidden too and sits on the same line
//     ("research, systems"), so they read as one bar — yet each still opens on its own;
//   · reaches 1px under the line, so a block right under another always meets it.
const D = 1280;               // design width
const headline = hero.querySelector('.display');
const hides = [...headline.querySelectorAll('.hide')];

// the first letter after el (skipping el's own text and any punctuation right after it), or null
function nextCharRect(el) {
  const walk = document.createTreeWalker(headline, NodeFilter.SHOW_TEXT);
  let last = el; while (last.lastChild) last = last.lastChild;
  walk.currentNode = last;
  let node;
  while ((node = walk.nextNode())) {
    const i = node.data.search(/[^\s,.;:!?…]/);
    if (i < 0) continue;
    const r = document.createRange();
    r.setStart(node, i); r.setEnd(node, i + 1);
    return r.getBoundingClientRect();
  }
  return null;
}
// the last letter before el on the page, or null
function prevCharRect(el) {
  const walk = document.createTreeWalker(headline, NodeFilter.SHOW_TEXT);
  let node, hit = null;
  while ((node = walk.nextNode())) {
    if (el.contains(node)) break;
    const i = node.data.search(/\S\s*$/);
    if (i >= 0) hit = [node, i];
  }
  if (!hit) return null;
  const r = document.createRange();
  r.setStart(hit[0], hit[1]); r.setEnd(hit[0], hit[1] + 1);
  return r.getBoundingClientRect();
}
// y of el's text baseline: a zero-size inline-block sits on it
function baseline(el) {
  const m = document.createElement('span');
  m.style.cssText = 'display:inline-block;width:0;height:0';
  el.prepend(m);
  const y = m.getBoundingClientRect().top;
  m.remove();
  return y;
}
// the box of the last visible character in el
function lastCharRect(el) {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let node, hit = null;
  while ((node = walk.nextNode())) {
    const i = node.data.search(/\S\s*$/);
    if (i >= 0) hit = [node, i];
  }
  const r = document.createRange();
  r.setStart(hit[0], hit[1]); r.setEnd(hit[0], hit[1] + 1);
  return r.getBoundingClientRect();
}

function fitHeadline() {
  headline.classList.add('measuring');
  headline.style.fontSize = '';
  headline.style.marginTop = '';
  hides.forEach((e) => ['--bx', '--by', '--bw', '--bh'].forEach((v) => e.style.removeProperty(v)));
  const H = hero.getBoundingClientRect();
  const k = H.width / D;

  if (desktop()) {
    const lines = [...headline.querySelectorAll('.line')];
    const L = lines[0].getBoundingClientRect().left;
    const c = lastCharRect(lines[0]);
    const reach = (c.left + c.right) / 2 - L;
    const widest = Math.max(...lines.map((l) => l.scrollWidth));
    const room = headline.clientWidth;
    const size = parseFloat(getComputedStyle(headline).fontSize);
    // with data-last, line 1's last letter lands where the design has it; without it, the longest line ends at the margin
    const last = parseFloat(headline.dataset.last), base = parseFloat(headline.dataset.base);
    const fit = isNaN(last) ? room / widest : Math.min((last - 32) * k / reach, room / widest);
    headline.style.fontSize = size * fit + 'px';
    headline.style.marginTop = H.top + base * k - baseline(lines[0]) + 'px';
  }
  headline.classList.remove('measuring');

  const { left, right } = headline.getBoundingClientRect();
  const sameLine = (a, b) => a && Math.abs(a.top - b.top) < b.height / 2;
  hides.forEach((e, i) => {
    const r = e.getBoundingClientRect();
    const fs = parseFloat(getComputedStyle(e).fontSize);
    let x0 = r.left - 0.04 * fs;
    let x1 = r.right + 0.04 * fs;
    let y0 = r.top + 0.08 * fs;
    let y1 = y0 + r.height;
    const endsLine = !sameLine(nextCharRect(e), r);
    const startsLine = !sameLine(prevCharRect(e), r);
    if (endsLine && !startsLine) x1 = Math.max(x1, right);
    const next = hides[i + 1], gap = e.nextSibling;
    const adjacent = next && gap && gap.nodeType === 3 && !gap.data.trim() && gap.nextSibling === next;
    if (!desktop() && adjacent) {
      const n = next.getBoundingClientRect();
      if (sameLine(n, r)) x1 = Math.max(x1, n.left - 0.04 * fs + 1);   // up to the next block, 1px under it
    }
    x0 = Math.max(x0, left);   // a block that starts a line starts exactly on the margin
    if (x1 > right - 0.15 * fs) x1 = right;   // and none runs past the right margin: one that nearly reaches it ends exactly on it
    if (desktop() && e.dataset.y) {
      const [t, b] = e.dataset.y.split(' ').map(Number);   // the height comes from the design
      y0 = H.top + t * k;
      y1 = H.top + b * k;
    }
    e.style.setProperty('--bx', x0 - r.left + 'px');
    e.style.setProperty('--by', y0 - r.top + 'px');
    e.style.setProperty('--bw', x1 - x0 + 'px');
    e.style.setProperty('--bh', y1 - y0 + 1 + 'px');   // 1px of overlap, so a block under another meets it with no hairline
  });
  pixelBlocks.forEach((p) => p.layout());
}

// ---------- hidden words ----------
// Hover, tap or Enter: the block is simply gone. 5 seconds after you leave it, it's back.
const STAY = 5000;  // ms a hidden word stays uncovered
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
hides.filter((el) => !el.classList.contains('play')).forEach((el) => {
  let t;
  const open = () => { clearTimeout(t); el.classList.add('open'); };
  const later = () => { clearTimeout(t); t = setTimeout(() => el.classList.remove('open'), STAY); };
  el.addEventListener('pointerenter', open);
  el.addEventListener('pointerleave', later);
  el.addEventListener('click', () => { open(); if (!el.matches(':hover')) later(); });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); later(); }
  });
});

// ---------- "play." — a block made of tiny pixels ----------
// Move over it and an uneven, pixelated hole follows the pointer: pixels scatter and
// jitter around it, so the word shows through between them. Click: the block is gone
// at once, like the other words; tap (phones): the pixels leave one by one over a second.
// 5 seconds later they come back one by one the same way.
const ROWS = 16;        // pixels per block height
const REVEAL = 0.9;     // hole radius, in block heights
const BACK = 1000;      // ms for the pixels to return

// Phones: a tap bursts the block into flat square confetti. It starts as the block itself,
// cut into a grid, then each square flies out from the tap, falls and fades. No spin, no 3D.
function burst(rect, tap, ink) {
  const cv = document.createElement('canvas');
  cv.className = 'confetti';
  cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const vw = window.innerWidth, vh = window.innerHeight;
  cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
  const ctx = cv.getContext('2d');
  const c = Math.max(8, Math.round(rect.height / 4));          // piece size: a quarter of the block's height
  const cols = Math.ceil(rect.width / c), rows = Math.ceil(rect.height / c);
  const sw = rect.width / cols, sh = rect.height / rows;
  const bits = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const px = rect.left + x * sw, py = rect.top + y * sh;
    let dx = px + sw / 2 - tap.x, dy = py + sh / 2 - tap.y;
    const d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    const v = 150 + Math.random() * 450;                        // px per second
    bits.push({
      x: px, y: py, w: sw, h: sh,
      vx: dx * v + (Math.random() - 0.5) * 200,
      vy: dy * v * 0.6 - 300 - Math.random() * 300,             // a kick upwards, then gravity
      s: 0.45 + Math.random() * 0.35,                           // final size, as a share of the piece
      life: 1000 + Math.random() * 600,
    });
  }
  const t0 = performance.now();
  let prev = t0;
  function frame(now) {
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    const e = now - t0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);
    ctx.fillStyle = ink;
    let alive = false;
    const grow = Math.min(1, e / 120);                          // from whole block to confetti in 120ms
    for (const b of bits) {
      if (e > b.life) continue;
      alive = true;
      b.vy += 1500 * dt; b.vx *= 1 - 1.2 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      const k = 1 - (1 - b.s) * grow;
      const w = b.w * k, h = b.h * k;
      ctx.globalAlpha = Math.min(1, (b.life - e) / 300);
      ctx.fillRect(Math.round((b.x + (b.w - w) / 2) * dpr) / dpr, Math.round((b.y + (b.h - h) / 2) * dpr) / dpr, w, h);
    }
    if (alive) requestAnimationFrame(frame); else cv.remove();
  }
  requestAnimationFrame(frame);
}

function pixelBlock(el) {
  const cv = document.createElement('canvas');
  cv.className = 'pixels';
  cv.setAttribute('aria-hidden', 'true');
  el.appendChild(cv);
  el.classList.add('pixelated');
  const ctx = cv.getContext('2d');
  const ink = getComputedStyle(root).getPropertyValue('--ink').trim() || '#262626';

  let W = 0, H = 0, S = 1, pad = 0, dpr = 1;
  let px = [];
  let mouse = null, last = { x: 0, y: 0 };
  let state = 'idle';           // idle → (out →) gone → back → idle
  let pointer = 'mouse';        // how the last press was made: mouse, touch or pen
  let t0 = 0, raf = 0, frame = 0, stay, tap = null;

  const clear = () => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); };

  function layout() {
    // the same rectangle as the block (set by fitHeadline)
    const v = (n) => parseFloat(el.style.getPropertyValue(n)) || 0;
    const bx = v('--bx'), by = v('--by');
    W = v('--bw') || el.offsetWidth;
    H = v('--bh') || el.offsetHeight;
    S = H / ROWS;
    pad = H * 0.5;              // room for scattered pixels to spill a little
    Object.assign(cv.style, {
      left: bx - pad + 'px', top: by - pad + 'px',
      width: W + 2 * pad + 'px', height: H + 2 * pad + 'px',
    });
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round((W + 2 * pad) * dpr);
    cv.height = Math.round((H + 2 * pad) * dpr);
    const cols = Math.ceil(W / S);
    const sw = W / cols;        // squares stretch a hair so the block ends exactly on its edge
    px = [];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < cols; x++) {
        px.push({
          x: x * sw, y: y * S, w: sw,
          n: Math.random(),                 // uneven edge of the hole
          k: 0.1 + Math.random() * 1.2,     // some pixels (k > 1) never leave: you see the word between them
          d: 0, ox: 0, oy: 0, jx: 0, jy: 0, t: 0,
        });
      }
    }
    if (state === 'gone') clear(); else draw(performance.now());
  }

  // a resting pixel, snapped to whole screen pixels so the block shows no seams
  function solid(p) {
    const x = Math.round(p.x * dpr) / dpr, y = Math.round(p.y * dpr) / dpr;
    ctx.fillRect(x, y, Math.round((p.x + p.w) * dpr) / dpr - x, Math.round((p.y + S) * dpr) / dpr - y);
  }

  function draw(now) {
    clear();
    ctx.setTransform(dpr, 0, 0, dpr, Math.round(pad * dpr), Math.round(pad * dpr));
    ctx.fillStyle = ink;
    let busy = false;
    const e = now - t0;
    const still = calm.matches;
    const R = H * REVEAL;
    frame++;

    for (const p of px) {
      if (state === 'idle') {
        // how disturbed this pixel is by the pointer (0 = at rest, 1 = in the hole)
        const cx = p.x + p.w / 2 - last.x, cy = p.y + S / 2 - last.y;
        const dist = Math.hypot(cx, cy) || 1;
        let target = 0;
        if (mouse) {
          const r = R * (0.55 + 0.6 * p.n);
          target = dist < r ? 1 - dist / r * 0.6 : 0;
        }
        p.d += (target - p.d) * (target > p.d ? 0.4 : 0.1);
        if (p.d < 0.01) p.d = 0;
        if (p.d) busy = true;

        if (p.d > p.k) continue;                       // dropped out: the word shows here
        if (p.d && !still) {
          if (frame % 4 === 0) {                       // re-jitter at ~15fps, a mechanical twitch
            p.jx = (Math.random() - 0.5) * S * 3;
            p.jy = (Math.random() - 0.5) * S * 3;
          }
          const push = p.d * S * 4;
          p.ox = Math.round((cx / dist * push + p.jx * p.d) / S) * S;   // snapped to the pixel grid
          p.oy = Math.round((cy / dist * push + p.jy * p.d) / S) * S;
          ctx.fillRect(p.x + p.ox, p.y + p.oy, p.w * 0.85, S * 0.85);
        } else {
          p.ox = p.oy = 0;
          solid(p);
        }
      } else if (state === 'out') {
        const k = Math.min(1, Math.max(0, (e - p.t) / 90));
        if (k >= 1) continue;
        busy = true;
        ctx.globalAlpha = 1 - k;
        solid(p);
      } else if (state === 'back') {
        const k = Math.min(1, Math.max(0, (e - p.t) / 90));
        if (k <= 0) { busy = true; continue; }
        ctx.globalAlpha = k;
        solid(p);
        if (k < 1) busy = true;
      }
    }
    ctx.globalAlpha = 1;
    if (state === 'out' && e >= BACK && !busy) { state = 'gone'; clear(); return false; }
    if (state === 'back' && e >= BACK && !busy) { state = 'idle'; el.classList.remove('open'); }
    return busy || state === 'back';
  }

  function tick(now) {
    raf = 0;
    if (state !== 'gone' && draw(now)) raf = requestAnimationFrame(tick);
  }
  const run = () => { if (!raf) raf = requestAnimationFrame(tick); };

  function dissolve() {
    if (state !== 'idle') return;
    mouse = null;
    el.classList.add('open');
    clearTimeout(stay);
    stay = setTimeout(reassemble, STAY);
    if (pointer !== 'mouse' && !calm.matches) {
      const r = cv.getBoundingClientRect();
      const block = { left: r.left + pad, top: r.top + pad, width: W, height: H };
      burst(block, tap || { x: block.left + W / 2, y: block.top + H / 2 }, ink);
    }
    state = 'gone'; clear();
  }
  function reassemble() {
    px.forEach((p) => { p.d = 0; p.ox = p.oy = 0; p.t = Math.random() * (BACK - 90); });
    if (calm.matches) { state = 'idle'; el.classList.remove('open'); draw(performance.now()); return; }
    state = 'back'; t0 = performance.now(); run();
  }

  el.addEventListener('pointermove', (e) => {
    if (state !== 'idle') return;
    const r = cv.getBoundingClientRect();
    mouse = last = { x: e.clientX - r.left - pad, y: e.clientY - r.top - pad };
    run();
  });
  el.addEventListener('pointerleave', () => { mouse = null; run(); });
  el.addEventListener('pointerdown', (e) => { pointer = e.pointerType || 'mouse'; tap = { x: e.clientX, y: e.clientY }; });
  el.addEventListener('click', dissolve);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pointer = 'mouse'; dissolve(); }
  });

  // a single twitch, as if a pointer brushed past: shows there's something under the block
  function hint() {
    if (state !== 'idle' || mouse || calm.matches) return;
    mouse = last = { x: W * (0.35 + Math.random() * 0.3), y: H / 2 };
    run();
    setTimeout(() => { if (state === 'idle') { mouse = null; run(); } }, 450);
  }

  return { layout, hint };
}
const pixelBlocks = hides.filter((el) => el.classList.contains('play')).map(pixelBlock);
// a few seconds after the landing opens, "play." twitches once — unless someone has already found the blocks
let touched = false;
hides.forEach((el) => ['pointerenter', 'pointerdown', 'focus'].forEach((t) => el.addEventListener(t, () => { touched = true; })));
setTimeout(() => {
  if (!touched && !root.classList.contains('view-work') && !document.hidden) pixelBlocks.forEach((p) => p.hint());
}, 2500);

setVw();
fitHeadline();
document.fonts.ready.then(fitHeadline);
window.addEventListener('resize', () => { setVw(); fitHeadline(); });

// ---------- palette: every colour is filled from its hex code (and a swatch prints that same code) ----------
document.querySelectorAll('[data-hex]').forEach((el) => {
  el.style.background = '#' + el.dataset.hex;
  const code = el.querySelector('.small');
  if (code) code.textContent = el.dataset.hex;
});

// ---------- projects ----------
// Each project with a case study has: a rail item (link with data-case), and a
// <section class="project" data-case> holding its cover and case study.
// Only one project section is shown at a time: the one previewed or open.
const projects = {};
work.querySelectorAll('.project[data-case]').forEach((sec) => {
  const id = sec.dataset.case;
  const link = work.querySelector(`.open-case[data-case="${id}"]`);
  projects[id] = { sec, link, li: link.closest('li') };
});
let active = null;
function setActive(id) {
  if (active === id) return;
  active = id;
  Object.entries(projects).forEach(([k, p]) => {
    p.sec.classList.toggle('active', k === id);
    p.li.classList.toggle('current', k === id);
  });
}

// ---------- hover a project title to see its cover (desktop) ----------
Object.entries(projects).forEach(([id, p]) => {
  const show = () => { if (desktop() && !caseOpen()) { setActive(id); work.classList.add('preview'); } };
  const hide = () => { if (!caseOpen()) work.classList.remove('preview'); };
  p.link.addEventListener('mouseenter', show);
  p.link.addEventListener('focus', show);
  p.link.addEventListener('mouseleave', hide);
  p.link.addEventListener('blur', hide);
});

// ---------- states ----------
function instantly(fn) {
  root.classList.add('no-anim');
  fn();
  void root.offsetWidth; // apply without transitions
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('no-anim')));
}

function setView(onWork) {
  root.classList.toggle('view-work', onWork);
  work.inert = !onWork;
  hero.inert = onWork;
}

let armTimer, closeTimer;
// once a project is open, fetch all of its pictures in page order instead of waiting for the scroll,
// so a quick fling to the bottom doesn't land on empty space that then jumps
function warm(id) {
  setTimeout(() => {
    document.querySelectorAll(`.project[data-case="${id}"] img[loading="lazy"]`).forEach((img) => { img.loading = 'eager'; });
  }, 600);
}

function openCase(id) {
  if (caseOpen()) {
    // already on a project page: switch straight to the other one, from its top
    if (active !== id) { setActive(id); scroller.scrollTop = 0; warm(id); }
    return;
  }
  clearTimeout(closeTimer);
  setActive(id);
  warm(id);
  work.classList.add('preview');
  if (document.activeElement) document.activeElement.blur();
  root.classList.add('case-shown', 'case');
  scroller.scrollTop = 0;
  setVw();
  // the folded sidebar opens as a drawer only once the move is done and the pointer has left it
  clearTimeout(armTimer);
  armTimer = setTimeout(() => {
    if (rail.matches(':hover')) rail.addEventListener('mouseleave', () => rail.classList.add('armed'), { once: true });
    else rail.classList.add('armed');
  }, MOVE);
}

function closeCase() {
  if (!caseOpen()) return;
  clearTimeout(armTimer);
  rail.classList.remove('armed');
  scroller.scrollTo({ top: 0, behavior: 'instant' });
  root.classList.remove('case');
  // the project is gone at once: the list comes back with white space to the right
  work.classList.remove('preview');
  root.classList.remove('case-shown');
  setVw();
}

// put the work area back to its untouched list, without animating (used when it's off screen)
function resetWork() {
  clearTimeout(armTimer);
  clearTimeout(closeTimer);
  rail.classList.remove('armed');
  instantly(() => {
    root.classList.remove('case', 'case-shown');
    work.classList.remove('preview');
    scroller.scrollTop = 0;
    setVw();
  });
}

function showHome() {
  setView(false);
  if (caseOpen()) setTimeout(resetWork, MOVE);
}
function showWork() {
  if (caseOpen()) closeCase();
  setView(true);
}
function showCase(id) {
  if (!root.classList.contains('view-work')) {
    // arriving straight from the landing (e.g. browser forward): slide up already open
    instantly(() => openCase(id));
    clearTimeout(armTimer); rail.classList.add('armed');
    setView(true);
  } else {
    openCase(id);
  }
}

// the language switch keeps you on the same screen (landing, list or project)
function syncLang() {
  document.querySelectorAll('.lang').forEach((a) => { a.href = a.dataset.base + location.hash; });
}

const caseFromHash = () => { const id = location.hash.slice(1); return projects[id] ? id : null; };
function route() {
  syncLang();
  const id = caseFromHash();
  if (id) showCase(id);
  else if (location.hash === '#work') showWork();
  else showHome();
}
function go(hash) {
  if (location.hash === hash || (!hash && !location.hash)) return route();
  history.pushState(null, '', hash || location.pathname + location.search);
  route();
}
window.addEventListener('popstate', route);

// ---------- controls ----------
document.querySelector('.to-work').addEventListener('click', (e) => { e.preventDefault(); go('#work'); });

// a project's title (and, on phones, its picture or number) opens it; on the open project it scrolls to the top
Object.entries(projects).forEach(([id, p]) => p.link.addEventListener('click', (e) => {
  e.preventDefault();
  if (caseOpen() && active === id) scroller.scrollTo({ top: 0, behavior: 'smooth' });
  else go('#' + id);
}));

// shmel.design / "↑ Go back" always goes straight back to the landing
work.querySelectorAll('.home .to-home, .home-v').forEach((b) => b.addEventListener('click', () => go('')));

// the cross on phones closes the project and returns to the list
work.querySelector('.close').addEventListener('click', (e) => { e.preventDefault(); go('#work'); });

// "Go to next project": data-case names the next project that has a case study
work.querySelectorAll('.next-project').forEach((a) => a.addEventListener('click', (e) => {
  e.preventDefault();
  go('#' + a.dataset.case);
}));

// a project that isn't ready: a tap or click says "Coming soon" for a moment
document.querySelectorAll('.rail .soon').forEach((el) => {
  let t;
  el.addEventListener('click', () => {
    el.classList.add('show');
    clearTimeout(t);
    t = setTimeout(() => el.classList.remove('show'), 2000);
  });
});

// the folded sidebar's empty space (desktop) takes you back to the project list, nothing open
rail.addEventListener('click', (e) => {
  if (desktop() && caseOpen() && !e.target.closest('a, button')) go('#work');
});

// ---------- contacts ----------
// "Get in touch" turns the screen to ink: the words stay exactly where they were, now white,
// and the contacts appear to their right, starting on the same line (moved up if they'd run off
// the bottom). Clicking "Get in touch" again, clicking the ink or pressing Esc closes it.
const TELEGRAM = '';   // your Telegram username without the @, e.g. 'shmeldesign' — Telegram shows once it's filled in
const contact = document.getElementById('contact');
const contactLabel = contact.querySelector('.contact-label');
const contactList = contact.querySelector('.contact-list');
if (TELEGRAM) {
  const li = contact.querySelector('[data-telegram]');
  li.hidden = false;
  li.querySelector('a').href = 'https://t.me/' + TELEGRAM;
}
let opener = null;
function openContact(e) {
  opener = e.currentTarget;
  const r = opener.getBoundingClientRect();
  const next = opener.parentElement.querySelector('.next-project').getBoundingClientRect();
  contact.hidden = false;
  root.classList.add('contact-open');
  Object.assign(contactLabel.style, { left: r.left + 'px', top: r.top + 'px' });
  // to the right: where "Go to next project" starts on desktop, the middle of the screen on phones
  const x = desktop() ? next.left : root.clientWidth / 2;
  const fit = window.innerHeight - parseFloat(getComputedStyle(root).getPropertyValue('--margin')) - contactList.offsetHeight;
  Object.assign(contactList.style, { left: x + 'px', top: Math.max(0, Math.min(r.top, fit)) + 'px' });
  contact.querySelector('li:not([hidden]) a').focus({ preventScroll: true });
}
function closeContact() {
  if (contact.hidden) return;
  contact.hidden = true;
  root.classList.remove('contact-open');
  if (opener) opener.focus({ preventScroll: true });
}
work.querySelectorAll('.get-in-touch').forEach((b) => b.addEventListener('click', openContact));
contactLabel.addEventListener('click', closeContact);
contact.addEventListener('click', (e) => { if (e.target === contact) closeContact(); });
contactList.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setTimeout(closeContact, 0)));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeContact(); });

// the little me: idle.gif loops while I work; wave.gif plays from its first frame whenever
// someone points at (or tabs to) a contact, and I go back to work when they move away.
// Shows only once the files exist.
const me = contact.querySelector('.contact-me');
const IDLE = me.getAttribute('src');
const WAVE = me.dataset.wave;
new Image().src = WAVE;                       // load the wave ahead, so it starts instantly
me.addEventListener('load', () => { me.hidden = false; });
me.addEventListener('error', () => { me.hidden = true; });
if (me.complete && me.naturalWidth) me.hidden = false;   // already loaded before this script ran
let waving = false;
function wave(on) {
  if (on === waving) return;                  // moving between contacts keeps the wave going
  waving = on;
  me.removeAttribute('src');                  // clearing first makes the gif start from frame one
  void me.offsetWidth;
  me.src = on ? WAVE : IDLE;
}
contactList.querySelectorAll('a').forEach((a) => {
  a.addEventListener('pointerenter', () => wave(true));
  a.addEventListener('pointerleave', () => wave(false));
  a.addEventListener('focus', () => { if (a.matches(':focus-visible')) wave(true); });   // keyboard only, not the focus set on opening
  a.addEventListener('blur', () => wave(false));
});

// ---------- picture viewer ----------
// Click or tap a picture in a project: it opens on its own in the middle of the screen, over a
// dark blurred veil. Scroll, pinch or click to zoom (up to 4×), drag to look around.
// The cross, a click on the veil or Esc closes it.
const viewer = document.createElement('div');
viewer.className = 'viewer';
viewer.hidden = true;
viewer.setAttribute('role', 'dialog');
viewer.setAttribute('aria-modal', 'true');
viewer.tabIndex = -1;
viewer.innerHTML = '<img alt=""><button class="viewer-close" type="button" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3 21 21M21 3 3 21" stroke="currentColor" stroke-width="1.5" fill="none"/></svg></button>';
document.body.appendChild(viewer);
const big = viewer.querySelector('img');
let zoom = 1, panX = 0, panY = 0, lastFocus = null;
const MAXZOOM = 4;
const pointers = new Map();
let pinch = null, drag = null, moved = false;

function place() {
  big.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
  viewer.classList.toggle('zoomed', zoom > 1);
}
// keep the picture from sliding off: it can't leave a gap at an edge it overflows
function clampPan() {
  const w = big.offsetWidth * zoom, h = big.offsetHeight * zoom;
  const W = big.offsetWidth, H = big.offsetHeight;
  panX = Math.min(0, Math.max(W - w, panX));
  panY = Math.min(0, Math.max(H - h, panY));
}
// zoom to z, keeping the point under (cx, cy) on screen where it is
function zoomAt(z, cx, cy) {
  z = Math.min(MAXZOOM, Math.max(1, z));
  const r = big.getBoundingClientRect();
  const x = (cx - r.left) / zoom, y = (cy - r.top) / zoom;   // the point, in picture pixels
  panX += x * zoom - x * z;
  panY += y * zoom - y * z;
  zoom = z;
  clampPan(); place();
}
function openViewer(img) {
  lastFocus = document.activeElement;
  big.src = img.currentSrc || img.src;
  big.alt = img.alt;
  big.classList.toggle('on-paper', img.matches('.portrait, .fig-logo'));
  zoom = 1; panX = 0; panY = 0; place();
  viewer.setAttribute('aria-label', img.alt || 'Picture');
  viewer.hidden = false;
  root.classList.add('contact-open');            // locks the page behind, like the contact screen
  viewer.focus({ preventScroll: true });
}
function closeViewer() {
  if (viewer.hidden) return;
  viewer.hidden = true;
  root.classList.remove('contact-open');
  big.removeAttribute('src');
  if (lastFocus) lastFocus.focus({ preventScroll: true });
}
work.querySelectorAll('.case-body img').forEach((img) => {
  img.addEventListener('click', () => openViewer(img));
});
viewer.querySelector('.viewer-close').addEventListener('click', closeViewer);
viewer.addEventListener('click', (e) => { if (e.target === viewer) closeViewer(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeViewer(); });

viewer.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoomAt(zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), e.clientX, e.clientY);   // trackpad pinch sends ctrl + wheel
}, { passive: false });

big.addEventListener('pointerdown', (e) => {
  big.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  moved = false;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: zoom };
    drag = null;
  } else {
    drag = { x: e.clientX, y: e.clientY, px: panX, py: panY };
  }
});
big.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    zoomAt(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2);
    moved = true;
  } else if (drag && zoom > 1) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) { moved = true; viewer.classList.add('dragging'); }
    panX = drag.px + dx; panY = drag.py + dy;
    clampPan(); place();
  }
});
function release(e) {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  if (!pointers.size) { drag = null; viewer.classList.remove('dragging'); }
}
big.addEventListener('pointerup', release);
big.addEventListener('pointercancel', release);
// a click or tap that didn't drag: zoom in to 2.5× at that point, or back out
big.addEventListener('click', (e) => {
  e.stopPropagation();
  if (moved) return;
  if (zoom > 1) { zoom = 1; panX = 0; panY = 0; place(); }
  else zoomAt(2.5, e.clientX, e.clientY);
});

// ---------- app screens: one flow at a time ----------
// → moves to the next flow (and loops after the last); ← goes back a step and is hidden on step 1.
work.querySelectorAll('.flows').forEach((box) => {
  const track = box.querySelector('.flows-track');
  const count = track.children.length;
  const next = box.querySelector('.flows-next');
  const prev = box.querySelector('.flows-prev');
  const at = () => (track.clientWidth ? Math.round(track.scrollLeft / track.clientWidth) : 0);
  const to = (i, smooth) => track.scrollTo({ left: i * track.clientWidth, behavior: smooth ? 'smooth' : 'instant' });
  const sync = () => { prev.hidden = at() === 0; };
  next.addEventListener('click', () => { const i = (at() + 1) % count; to(i, i > 0); });
  prev.addEventListener('click', () => to(Math.max(0, at() - 1), true));
  track.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', () => { track.scrollLeft = at() * track.clientWidth; sync(); });
  sync();
});

// ---------- first load ----------
{
  const id = caseFromHash();
  if (id || location.hash === '#work') {
    instantly(() => {
      setView(true);
      if (id) openCase(id);
    });
    if (id) { clearTimeout(armTimer); rail.classList.add('armed'); }
  }
}
syncLang();
