/* =========================================================
   Haya Manzoor — portfolio as one continuous journey
   A single night world lives behind the whole page. Scrolling
   travels through it: temple → mountain ranges & mist →
   lanterns → torii path → pagoda → stone steps → moonlit lake.
   Vanilla JS only; every graphic is drawn in code.
   ========================================================= */
(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const rand = (a, b) => a + Math.random() * (b - a);
  const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };

  /* Shared state, updated once per frame */
  const S = { yw: 0, sy: scrollY, hz: 0, vw: innerWidth, vh: innerHeight, y: scrollY, lastY: scrollY, docH: 1, p: 0, mx: 0, my: 0, tmx: 0, tmy: 0, moon: { x: 0, y: 0, r: 100 }, lakeY: Infinity, mobile: innerWidth < 768 };

  function measure() {
    S.vw = innerWidth; S.vh = innerHeight; S.mobile = S.vw < 768;
    S.docH = document.documentElement.scrollHeight;
    const gate = $('.lake-gate__svg');
    if (gate) S.lakeY = gate.getBoundingClientRect().bottom + scrollY - 6;
  }

  function fitCanvas(canvas, scaleH = 1) {
    const w = canvas.clientWidth, h = canvas.clientHeight * scaleH;
    canvas.width = Math.max(1, Math.round(w * DPR));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * DPR));
    const ctx = canvas.getContext('2d');
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    return { ctx, w, h };
  }

  /* ---------- Loader ---------- */
  function initLoader() {
    const loader = $('#loader'), fill = $('#loaderFill'), count = $('#loaderCount');
    let shown = 0, target = 70, done = false;
    const finish = () => {
      if (done) return; done = true; target = 100;
      setTimeout(() => { loader.classList.add('is-done'); document.body.classList.remove('is-loading'); }, reduceMotion ? 0 : 500);
    };
    (function tick() {
      shown = lerp(shown, target, 0.08);
      const v = Math.round(shown);
      count.textContent = v; fill.style.transform = `translateY(${100 - v}%)`;
      if (v < 100) requestAnimationFrame(tick);
    })();
    addEventListener('load', finish);
    setTimeout(finish, 3000);
  }

  /* =========================================================
     WORLD: sky colour, stars, travelling moon, land canvas
     ========================================================= */

  // Sky colours along the journey (top, bottom)
  const SKY = [
    { p: 0.00, a: [7, 6, 12], b: [30, 20, 48] },
    { p: 0.30, a: [6, 7, 16], b: [22, 26, 54] },
    { p: 0.60, a: [8, 6, 16], b: [36, 18, 52] },
    { p: 0.85, a: [11, 5, 12], b: [62, 16, 34] },
    { p: 1.00, a: [12, 5, 9], b: [78, 20, 38] },
  ];
  // Moon path: centre as fraction of viewport, plus scale
  const MOON_D = [
    { p: 0.00, x: 0.77, y: 0.27, s: 1.0 },
    { p: 0.22, x: 0.86, y: 0.20, s: 0.85 },
    { p: 0.48, x: 0.18, y: 0.22, s: 0.9 },
    { p: 0.74, x: 0.80, y: 0.24, s: 1.05 },
    { p: 1.00, x: 0.50, y: 0.24, s: 1.2 },
  ];
  const MOON_M = [
    { p: 0.00, x: 0.76, y: 0.55, s: 0.75 },
    { p: 0.22, x: 0.80, y: 0.18, s: 0.75 },
    { p: 0.48, x: 0.22, y: 0.16, s: 0.8 },
    { p: 0.74, x: 0.78, y: 0.16, s: 0.85 },
    { p: 1.00, x: 0.50, y: 0.24, s: 1.1 },
  ];
  function track(keys, p) {
    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i], b = keys[i + 1];
      if (p <= b.p) { const t = smooth(clamp((p - a.p) / (b.p - a.p), 0, 1)); return [a, b, t]; }
    }
    const l = keys[keys.length - 1]; return [l, l, 0];
  }
  const mix = (a, b, t) => a.map((v, i) => Math.round(lerp(v, b[i], t)));

  function World() {
    const sky = $('#worldSky'), moonEl = $('#moon');
    const starsC = $('#stars'), landC = $('#land');
    let sctx, sw, sh, stars = [];
    let ctx, w, h;

    /* ---- stars (canvas is 130% tall so it can drift) ---- */
    function setupStars() {
      starsC.style.height = '130%';
      ({ ctx: sctx, w: sw, h: sh } = fitCanvas(starsC));
      sh = starsC.clientHeight;
      const n = Math.round((sw * sh) / 4200);
      stars = Array.from({ length: n }, () => ({
        x: Math.random() * sw, y: Math.random() * sh,
        r: Math.random() < 0.07 ? rand(1, 1.7) : rand(0.3, 0.9),
        a: rand(0.25, 0.95), s: rand(0.4, 1.8), o: Math.random() * 6.28,
      }));
    }
    function drawStars(t) {
      sctx.clearRect(0, 0, sw, sh);
      for (const s of stars) {
        sctx.globalAlpha = s.a * (reduceMotion ? 1 : 0.55 + 0.45 * Math.sin(t * 0.001 * s.s + s.o));
        sctx.fillStyle = '#F6F0FA';
        sctx.beginPath(); sctx.arc(s.x, s.y, s.r, 0, 6.283); sctx.fill();
      }
      sctx.globalAlpha = 1;
    }

    /* ---- mountain ranges: layered bands placed along the whole page ---- */
    const LAYERS = [
      { d: 0.22, gap: 0.78, amp: 0.17, start: 0.52, col: [40, 30, 64], a: 1, rim: 0.10, trees: false },
      { d: 0.42, gap: 0.98, amp: 0.21, start: 0.70, col: [26, 20, 43], a: 1, rim: 0.13, trees: false },
      { d: 0.66, gap: 1.28, amp: 0.25, start: 1.08, col: [14, 11, 25], a: 1, rim: 0.16, trees: true },
    ];
    const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
    function ridgeY(x, k, li, base, amp) {
      const s1 = hash(k * 7 + li), s2 = hash(k * 13 + li * 3), s3 = hash(k * 29 + li * 5);
      const f = 1 / S.vw;
      const peaks = 1 - Math.pow(Math.abs(Math.sin(x * f * (2.2 + s1 * 1.6) + s2 * 6)), 0.75);
      const roll = 0.5 + 0.5 * Math.sin(x * f * (5 + s3 * 4) + s1 * 9);
      const fine = 0.5 + 0.5 * Math.sin(x * f * 23 + s2 * 20);
      return base - amp * (0.62 * peaks + 0.28 * roll + 0.10 * fine);
    }
    let endFade = 1;
    function drawRanges() {
      // near the lake the far ranges sink into haze so the moon stays clear
      endFade = 1 - smooth(clamp((S.p - 0.86) / 0.12, 0, 1)) * 0.8;
      LAYERS.forEach((L, li) => {
        const gap = L.gap * S.vh, amp = L.amp * S.vh, fade = 0.55 * S.vh;
        const start = (L.start + (S.mobile ? 0.16 : 0)) * S.vh;
        const first = Math.max(0, Math.floor((S.yw * L.d - start - fade) / gap));
        for (let k = first; k < first + 6; k++) {
          const base = start + k * gap - S.yw * L.d;
          if (base - amp > h + 10) break;
          if (base + fade < -10) continue;
          // the lake hides everything below its waterline
          const step = S.mobile ? 10 : 8;
          ctx.beginPath();
          ctx.moveTo(-10, base + fade);
          for (let x = -10; x <= w + 10; x += step) ctx.lineTo(x, ridgeY(x, k, li, base, amp));
          ctx.lineTo(w + 10, base + fade); ctx.closePath();
          const g = ctx.createLinearGradient(0, base - amp, 0, base + fade);
          const [r, gg, b] = L.col;
          g.addColorStop(0, `rgba(${r},${gg},${b},${L.a * endFade})`);
          g.addColorStop(0.55, `rgba(${r},${gg},${b},${L.a * 0.9 * endFade})`);
          g.addColorStop(1, `rgba(${r},${gg},${b},0)`);
          ctx.fillStyle = g; ctx.fill();

          // moonlit rim along the ridge
          ctx.beginPath();
          for (let x = -10; x <= w + 10; x += step) {
            const y = ridgeY(x, k, li, base, amp);
            x === -10 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
          }
          const dx = S.moon.x / w;
          const rim = ctx.createLinearGradient(0, 0, w, 0);
          rim.addColorStop(0, `rgba(255,110,130,${L.rim * (1 - dx) * 0.6})`);
          rim.addColorStop(clamp(dx, 0.01, 0.99), `rgba(255,120,140,${L.rim})`);
          rim.addColorStop(1, `rgba(255,110,130,${L.rim * dx * 0.6})`);
          ctx.globalAlpha = endFade; ctx.strokeStyle = rim; ctx.lineWidth = 1.2; ctx.stroke(); ctx.globalAlpha = 1;

          // pine silhouettes on the nearest ranges
          if (L.trees) {
            ctx.fillStyle = `rgba(${r},${gg},${b},${L.a * endFade})`;
            for (let x = 0; x < w; x += 7) {
              const hh = hash(x * 0.13 + k * 31);
              if (hh < 0.55) continue;
              const y = ridgeY(x, k, li, base, amp);
              const th = 10 + hh * 26 * (S.mobile ? 0.7 : 1);
              ctx.beginPath(); ctx.moveTo(x - th * 0.22, y + 3); ctx.lineTo(x, y - th); ctx.lineTo(x + th * 0.22, y + 3); ctx.fill();
            }
          }

          // mist resting in the valley above the range
          const m = ctx.createLinearGradient(0, base - amp * 1.4, 0, base - amp * 0.1);
          m.addColorStop(0, 'rgba(190,165,215,0)');
          m.addColorStop(0.6, `rgba(190,165,215,${(0.035 + li * 0.012) * endFade})`);
          m.addColorStop(1, 'rgba(190,165,215,0)');
          ctx.fillStyle = m; ctx.fillRect(0, base - amp * 1.4, w, amp * 1.3);
        }
      });
    }

    /* ---- floating sky lanterns ---- */
    const sprite = document.createElement('canvas');
    (function makeSprite() {
      sprite.width = sprite.height = 64;
      const c = sprite.getContext('2d');
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,190,110,.9)'); g.addColorStop(0.25, 'rgba(255,150,80,.35)'); g.addColorStop(1, 'rgba(255,120,60,0)');
      c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    })();
    let lanterns = [];
    const newLantern = (anyY) => ({
      x: rand(0.04, 0.96) * S.vw, y: anyY ? rand(0, S.vh) : S.vh + rand(20, 120),
      s: rand(6, 13), v: rand(0.15, 0.4), d: rand(0.25, 0.8), ph: rand(0, 6.28),
    });
    function setupLanterns() { lanterns = Array.from({ length: S.mobile ? 9 : 16 }, () => newLantern(true)); }
    function drawLanterns(t, dy) {
      const amount = clamp((S.yw - S.vh * 0.5) / (S.vh * 0.6), 0, 1);
      if (amount <= 0) { lanterns.forEach((l) => { l.y -= dy * l.d * 0.5; }); return; }
      for (const l of lanterns) {
        l.y -= (reduceMotion ? 0 : l.v) + dy * l.d * 0.5;
        const sx = l.x + Math.sin(t * 0.0006 + l.ph) * 12;
        if (l.y < -60) Object.assign(l, newLantern(false));
        if (l.y > S.vh + 140) l.y = -40;
        const flick = 0.85 + 0.15 * Math.sin(t * 0.004 + l.ph * 3);
        const size = l.s * (0.6 + l.d * 0.7);
        ctx.globalAlpha = amount * flick * (0.45 + l.d * 0.55);
        ctx.drawImage(sprite, sx - size * 2.4, l.y - size * 2.4, size * 4.8, size * 4.8);
        ctx.fillStyle = '#FFCB86';
        ctx.beginPath();
        ctx.moveTo(sx - size * 0.45, l.y - size * 0.6); ctx.lineTo(sx + size * 0.45, l.y - size * 0.6);
        ctx.lineTo(sx + size * 0.34, l.y + size * 0.6); ctx.lineTo(sx - size * 0.34, l.y + size * 0.6);
        ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    /* ---- the lake at the end: water, moon reflection, fireflies ---- */
    let flies = [];
    function setupFlies() { flies = Array.from({ length: S.mobile ? 14 : 26 }, () => ({ x: Math.random(), y: Math.random(), ph: rand(0, 6.28), s: rand(0.4, 1.2) })); }
    function drawLake(t) {
      const top = S.lakeY - S.y;
      if (top > h) return;
      const g = ctx.createLinearGradient(0, top, 0, h);
      g.addColorStop(0, '#2A0E1E'); g.addColorStop(0.08, '#14081A'); g.addColorStop(1, '#040307');
      ctx.fillStyle = g; ctx.fillRect(0, top, w, h - top);
      // horizon glow
      const hg = ctx.createLinearGradient(0, top - 30, 0, top + 6);
      hg.addColorStop(0, 'rgba(255,90,110,0)'); hg.addColorStop(1, 'rgba(255,90,110,.18)');
      ctx.fillStyle = hg; ctx.fillRect(0, top - 30, w, 36);

      // moon reflection: shimmering broken streaks
      const mx = S.moon.x, mw = S.moon.r * 1.4;
      const rows = Math.min(70, Math.max(0, (h - top) / 6));
      for (let i = 0; i < rows; i++) {
        const y = top + 6 + i * 6;
        const fall = 1 - i / rows;
        const wob = reduceMotion ? 0 : Math.sin(t * 0.002 + i * 0.9) * 8 + Math.sin(t * 0.0013 + i * 2.3) * 5;
        const len = mw * (0.35 + 0.65 * Math.abs(Math.sin(i * 1.7 + t * 0.0009))) * (0.6 + 0.6 * (1 - fall));
        ctx.fillStyle = `rgba(255,96,116,${0.38 * fall * fall})`;
        ctx.fillRect(mx - len / 2 + wob, y, len, 2);
      }
      // gentle ripple lines across the water
      ctx.strokeStyle = 'rgba(255,255,255,.04)'; ctx.lineWidth = 1;
      for (let i = 1; i < 14; i++) {
        const y = top + Math.pow(i / 14, 1.6) * (h - top);
        ctx.beginPath();
        for (let x = 0; x <= w; x += 24) ctx.lineTo(x, y + Math.sin(x * 0.02 + t * 0.001 + i) * 1.5);
        ctx.stroke();
      }
      // fireflies over the shore
      const amt = clamp((h - top) / (h * 0.5), 0, 1);
      for (const f of flies) {
        const fx = f.x * w + Math.sin(t * 0.0004 * f.s + f.ph) * 30;
        const fy = top - 40 - f.y * h * 0.45 + Math.cos(t * 0.0005 * f.s + f.ph) * 20;
        const a = amt * (0.5 + 0.5 * Math.sin(t * 0.003 * f.s + f.ph));
        ctx.globalAlpha = a;
        ctx.drawImage(sprite, fx - 7, fy - 7, 14, 14);
        ctx.fillStyle = '#FFE6A8'; ctx.fillRect(fx - 1, fy - 1, 2, 2);
      }
      ctx.globalAlpha = 1;
    }

    function setup() {
      setupStars();
      ({ ctx, w, h } = fitCanvas(landC));
      setupLanterns(); setupFlies();
    }

    function frame(t, dy) {
      // sky colour
      const [a, b, k] = track(SKY, S.p);
      const top = mix(a.a, b.a, k), bot = mix(a.b, b.b, k);
      sky.style.background = `linear-gradient(to bottom, rgb(${top}) 0%, rgb(${bot}) 100%)`;

      // stars drift slowly
      starsC.style.transform = `translate3d(0, ${-S.p * 26}vh, 0)`;
      drawStars(t);

      // moon travels across the journey
      const [ma, mb, mt] = track(S.mobile ? MOON_M : MOON_D, S.p);
      const size = moonEl.offsetWidth;
      const scale = lerp(ma.s, mb.s, mt) * (1 + 0.18 * S.hz);
      S.moon.x = lerp(ma.x, mb.x, mt) * S.vw + S.mx * -14;
      S.moon.y = lerp(ma.y, mb.y, mt) * S.vh + S.my * -10;
      S.moon.r = size * scale / 2;
      moonEl.style.transform = `translate3d(${S.moon.x - size / 2}px, ${S.moon.y - size / 2}px, 0) scale(${scale})`;

      // land
      ctx.clearRect(0, 0, w, h);
      drawRanges();
      drawLanterns(t, dy);
      drawLake(t);
    }

    setup();
    return { setup, frame };
  }

  /* =========================================================
     HERO pieces: grass hill and maple branch
     ========================================================= */
  function Grass(canvas) {
    let ctx, w, h, blades = [];
    const hillTop = (x) => h * (0.42 - 0.18 * Math.sin((x / w) * Math.PI * 1.15 + 0.35) - 0.05 * Math.sin((x / w) * 9));
    function setup() {
      ({ ctx, w, h } = fitCanvas(canvas));
      const n = Math.round(w * (w < 700 ? 0.9 : 1.1));
      blades = [];
      for (let i = 0; i < n; i++) {
        const x = rand(-20, w + 20), depth = Math.random();
        const plume = Math.random() < 0.035, lit = Math.random() < 0.18;
        blades.push({
          x, depth, plume,
          root: hillTop(x) + depth * (h - hillTop(x)) * 0.9 + 6,
          len: (plume ? rand(60, 110) : rand(18, 55)) * (0.6 + depth * 0.7) * (w < 700 ? 0.7 : 1),
          lean: rand(-0.25, 0.25), ph: Math.random() * 6.28,
          width: rand(1, 2.2) * (0.7 + depth * 0.6),
          color: plume ? '#B9AFA0' : lit ? `hsl(${rand(70, 95)}, ${rand(25, 35)}%, ${rand(22, 30)}%)` : `hsl(${rand(110, 150)}, ${rand(18, 30)}%, ${rand(8, 17) + depth * 6}%)`,
        });
      }
      blades.sort((a, b) => a.root - b.root);
    }
    function draw(t, wind) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, w, h);
      const g = ctx.createLinearGradient(0, h * 0.2, 0, h);
      g.addColorStop(0, '#13201A'); g.addColorStop(1, '#07080B');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) ctx.lineTo(x, hillTop(x) + 8);
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      const time = reduceMotion ? 0 : t * 0.0012;
      ctx.lineCap = 'round';
      for (const b of blades) {
        const ang = b.lean + Math.sin(time + b.x * 0.012 + b.ph) * 0.18 + wind * (0.3 + b.depth * 0.4);
        const tipX = b.x + Math.sin(ang) * b.len, tipY = b.root - Math.cos(ang) * b.len;
        ctx.strokeStyle = b.color; ctx.lineWidth = b.width;
        ctx.beginPath(); ctx.moveTo(b.x, b.root);
        ctx.quadraticCurveTo(b.x + Math.sin(ang * 0.5) * b.len * 0.5, b.root - b.len * 0.55, tipX, tipY); ctx.stroke();
        if (b.plume) { ctx.fillStyle = 'rgba(214,202,186,.55)'; ctx.beginPath(); ctx.ellipse(tipX, tipY, 3, 11, ang, 0, 6.283); ctx.fill(); }
      }
      // dissolve the bottom edge so the hill melts into the world below
      ctx.globalCompositeOperation = 'destination-out';
      const f = ctx.createLinearGradient(0, h * 0.62, 0, h);
      f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,1)');
      ctx.fillStyle = f; ctx.fillRect(0, h * 0.62, w, h * 0.38);
      ctx.globalCompositeOperation = 'source-over';
    }
    setup();
    return { setup, draw };
  }

  const starPath = (cx, cy, r, rot) => {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const a = rot + (i * Math.PI) / 5, rr = i % 2 === 0 ? r : r * 0.45;
      d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ' ' + (cy + Math.sin(a) * rr).toFixed(1);
    }
    return d + 'Z';
  };
  const LEAF = ['#D7263D', '#E8455A', '#B5172F', '#FF6B7F', '#F28C9B', '#C2410C', '#9F1239'];

  function buildBranch() {
    const svg = $('#branch'); if (!svg) return;
    const wood = svgEl('g', { stroke: '#120C10', fill: 'none', 'stroke-linecap': 'round' }, svg);
    [['M-20 220 C 80 200, 180 170, 300 190 S 480 240, 560 210', 14], ['M120 205 C 160 150, 200 120, 260 100', 6],
     ['M260 188 C 300 260, 340 300, 400 320', 6], ['M380 205 C 420 150, 470 130, 520 120', 4], ['M60 212 C 70 260, 110 300, 150 330', 4]]
      .forEach(([d, sw]) => svgEl('path', { d, 'stroke-width': sw }, wood));
    const leaves = svgEl('g', {}, svg);
    [[260, 100, 70], [400, 320, 70], [520, 120, 60], [150, 330, 55], [560, 210, 60], [330, 190, 50], [200, 160, 45]].forEach(([cx, cy, sp]) => {
      for (let i = 0; i < sp / 2.2; i++) {
        const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * sp;
        svgEl('path', { d: starPath(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.75, rand(5, 11), Math.random() * 6.28), fill: LEAF[(Math.random() * LEAF.length) | 0], opacity: rand(0.75, 1).toFixed(2) }, leaves);
      }
    });
  }

  /* =========================================================
     CHAPTER SCENERY (SVG, generated)
     ========================================================= */
  function buildPines(svg) {
    const n = +svg.dataset.pines || 5;
    const right = svg.classList.contains('decor--right');
    for (let i = 0; i < n; i++) {
      const back = i < n / 2;
      const x = right ? 320 - (20 + i * (260 / n) + rand(-10, 10)) : 20 + i * (260 / n) + rand(-10, 10);
      const hgt = back ? rand(520, 760) : rand(680, 960);
      const wdt = hgt * rand(0.22, 0.28);
      const g = svgEl('g', { fill: back ? '#16122A' : '#0A0912', opacity: back ? 0.85 : 1 }, svg);
      svgEl('rect', { x: x - 4, y: 1000 - hgt * 0.25, width: 8, height: hgt * 0.25 }, g);
      const tiers = 6;
      for (let t = 0; t < tiers; t++) {
        const ty = 1000 - hgt * 0.18 - (t / tiers) * hgt * 0.8;
        const tw = wdt * (1 - t / (tiers + 1));
        svgEl('path', { d: `M${x - tw} ${ty} Q${x} ${ty - 14} ${x + tw} ${ty} L${x} ${ty - hgt * 0.26}Z` }, g);
      }
    }
  }

  function buildShrine(svg) {
    // a rope of glowing paper lanterns
    const defs = svgEl('defs', {}, svg);
    const f = svgEl('filter', { id: 'lanGlow', x: '-100%', y: '-100%', width: '300%', height: '300%' }, defs);
    svgEl('feGaussianBlur', { stdDeviation: 10, result: 'b' }, f);
    const m = svgEl('feMerge', {}, f); svgEl('feMergeNode', { in: 'b' }, m); svgEl('feMergeNode', { in: 'SourceGraphic' }, m);
    svgEl('path', { d: 'M0 40 Q200 150 400 30', stroke: '#2A2030', 'stroke-width': 2, fill: 'none' }, svg);
    [[60, 78], [140, 106], [220, 112], [300, 92], [370, 58]].forEach(([x, y], i) => {
      const g = svgEl('g', { class: 'swing', style: `transform-origin:${x}px ${y}px; animation-delay:${-i * 0.7}s` }, svg);
      svgEl('line', { x1: x, y1: y, x2: x, y2: y + 26, stroke: '#2A2030', 'stroke-width': 1.5 }, g);
      svgEl('rect', { x: x - 20, y: y + 26, width: 40, height: 8, rx: 2, fill: '#1A1220' }, g);
      svgEl('ellipse', { cx: x, cy: y + 66, rx: 26, ry: 34, fill: i % 2 ? '#E8455A' : '#F2B35A', filter: 'url(#lanGlow)', opacity: 0.92 }, g);
      for (let k = -2; k <= 2; k++) svgEl('path', { d: `M${x - 25} ${y + 66 + k * 12} Q${x} ${y + 70 + k * 12} ${x + 25} ${y + 66 + k * 12}`, stroke: 'rgba(80,20,20,.35)', fill: 'none' }, g);
      svgEl('rect', { x: x - 20, y: y + 98, width: 40, height: 8, rx: 2, fill: '#1A1220' }, g);
      svgEl('line', { x1: x, y1: y + 106, x2: x, y2: y + 124, stroke: '#C81E3A', 'stroke-width': 2 }, g);
    });
  }

  function torii(g, cx, base, s, fill) {
    const p = svgEl('g', { fill }, g);
    svgEl('rect', { x: cx - 70 * s, y: base - 190 * s, width: 12 * s, height: 190 * s }, p);
    svgEl('rect', { x: cx + 58 * s, y: base - 190 * s, width: 12 * s, height: 190 * s }, p);
    svgEl('rect', { x: cx - 88 * s, y: base - 168 * s, width: 176 * s, height: 9 * s }, p);
    svgEl('path', { d: `M${cx - 112 * s} ${base - 200 * s} Q${cx} ${base - 182 * s} ${cx + 112 * s} ${base - 200 * s} L${cx + 108 * s} ${base - 188 * s} Q${cx} ${base - 168 * s} ${cx - 108 * s} ${base - 188 * s}Z` }, p);
    svgEl('rect', { x: cx - 5 * s, y: base - 186 * s, width: 10 * s, height: 18 * s }, p);
  }
  function buildGates(svg) {
    // a path of torii gates winding uphill
    const pts = [[380, 1380, 1.6], [430, 1150, 1.25], [360, 940, 1.0], [420, 760, 0.8], [370, 610, 0.62], [410, 490, 0.48], [380, 390, 0.36]];
    svgEl('path', { d: 'M380 1400 C 470 1200, 320 1000, 420 780 S 360 520, 390 380', stroke: 'rgba(238,232,223,.07)', 'stroke-width': 40, fill: 'none', 'stroke-linecap': 'round' }, svg);
    pts.slice().reverse().forEach(([x, y, s], i) => torii(svg, x, y, s, `rgba(181,23,47,${0.35 + (i / pts.length) * 0.65})`));
  }

  function buildPagoda(svg) {
    const defs = svgEl('defs', {}, svg);
    const f = svgEl('filter', { id: 'pagGlow', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
    svgEl('feGaussianBlur', { stdDeviation: 4, result: 'b' }, f);
    const m = svgEl('feMerge', {}, f); svgEl('feMergeNode', { in: 'b' }, m); svgEl('feMergeNode', { in: 'SourceGraphic' }, m);
    // rock
    svgEl('path', { d: 'M0 900 L40 780 L120 740 L200 760 L300 720 L400 770 L400 900Z', fill: '#0B0914' }, svg);
    const cx = 210; let y = 740;
    for (let t = 0; t < 5; t++) {
      const bw = 150 - t * 22, bh = 70 - t * 4;
      svgEl('rect', { x: cx - bw / 2, y: y - bh, width: bw, height: bh, fill: '#0F0B18' }, svg);
      for (let k = 0; k < 3; k++) svgEl('rect', { x: cx - bw / 2 + 16 + k * ((bw - 32) / 3), y: y - bh + 20, width: (bw - 32) / 3 - 10, height: bh - 34, fill: '#F2B35A', opacity: 0.55 - t * 0.06, filter: 'url(#pagGlow)', class: 'win' }, svg);
      const rw = bw / 2 + 46, yb = y - bh;
      const roof = `M${cx - rw} ${yb + 2} Q${cx - bw / 2 - 6} ${yb - 4} ${cx - bw / 2 + 8} ${yb - 26} L${cx + bw / 2 - 8} ${yb - 26} Q${cx + bw / 2 + 6} ${yb - 4} ${cx + rw} ${yb + 2} Q${cx} ${yb - 10} ${cx - rw} ${yb + 2}Z`;
      svgEl('path', { d: roof, fill: '#0A0812', stroke: 'rgba(255,120,140,.28)', 'stroke-width': 1.2 }, svg);
      y = y - bh - 24;
    }
    svgEl('rect', { x: cx - 3, y: y - 90, width: 6, height: 90, fill: '#241C30' }, svg);
    for (let r = 0; r < 6; r++) svgEl('rect', { x: cx - 9, y: y - 80 + r * 11, width: 18, height: 3, fill: '#241C30' }, svg);
    svgEl('circle', { cx, cy: y - 94, r: 6, fill: '#C81E3A' }, svg);
  }

  function buildStairs(svg) {
    // stone steps climbing to the right, with stone lanterns
    const g = svgEl('g', {}, svg);
    let x = 20, y = 880;
    for (let i = 0; i < 22; i++) {
      const s = 1 - i * 0.03;
      svgEl('rect', { x, y: y - 14 * s, width: 150 * s, height: 14 * s, fill: i % 2 ? '#15111F' : '#191425' }, g);
      svgEl('rect', { x, y: y - 14 * s, width: 150 * s, height: 2, fill: 'rgba(255,140,150,.12)' }, g);
      x += 13 * s; y -= 30 * s;
      if (i % 6 === 3) {
        const lx = x + 160 * s, ly = y + 10;
        svgEl('rect', { x: lx, y: ly - 60 * s, width: 10 * s, height: 60 * s, fill: '#120E1A' }, g);
        svgEl('rect', { x: lx - 12 * s, y: ly - 84 * s, width: 34 * s, height: 22 * s, fill: '#120E1A' }, g);
        svgEl('rect', { x: lx - 6 * s, y: ly - 80 * s, width: 22 * s, height: 14 * s, fill: '#F2B35A', class: 'win', opacity: 0.85 }, g);
        svgEl('path', { d: `M${lx - 20 * s} ${ly - 84 * s} L${lx + 5 * s} ${ly - 100 * s} L${lx + 30 * s} ${ly - 84 * s}Z`, fill: '#120E1A' }, g);
      }
    }
  }

  function buildScenery() {
    $$('.decor--pines').forEach(buildPines);
    $$('.decor--shrine').forEach(buildShrine);
    $$('.decor--gates').forEach(buildGates);
    $$('.decor--pagoda').forEach(buildPagoda);
    $$('.decor--stairs').forEach(buildStairs);
  }

  /* =========================================================
     Falling leaves & petals (fixed overlay)
     ========================================================= */
  function Petals(canvas) {
    if (reduceMotion) return null;
    let ctx, w, h, items = [];
    const cols = ['#D7263D', '#E8455A', '#FF6B7F', '#F28C9B', '#B5172F'];
    const make = (initial) => ({ x: rand(0, w), y: initial ? rand(-h, h) : rand(-60, -10), size: rand(4, 9), rot: rand(0, 6.28), vr: rand(-0.03, 0.03), vy: rand(0.35, 1), sway: rand(0.4, 1.4), ph: rand(0, 6.28), leaf: Math.random() < 0.45, color: cols[(Math.random() * cols.length) | 0] });
    function setup() { ({ ctx, w, h } = fitCanvas(canvas)); items = Array.from({ length: w < 700 ? 12 : 22 }, () => make(true)); }
    function draw(t, dy) {
      ctx.clearRect(0, 0, w, h);
      for (const p of items) {
        p.y += p.vy - dy * 0.25; p.rot += p.vr; p.x += Math.sin(t * 0.001 * p.sway + p.ph) * 0.6;
        if (p.y > h + 20) Object.assign(p, make(false));
        if (p.y < -80) p.y = h + 10;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, 0.6 + 0.4 * Math.abs(Math.sin(t * 0.002 + p.ph)));
        ctx.globalAlpha = 0.85; ctx.fillStyle = p.color; ctx.beginPath();
        if (p.leaf) { for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, r = i % 2 ? p.size * 0.45 : p.size; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); }
        else ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, 6.283);
        ctx.fill(); ctx.restore();
      }
    }
    setup();
    return { setup, draw };
  }

  /* =========================================================
     The single animation loop that moves everything together
     ========================================================= */
  function initJourney() {
    const world = World();
    const grassEl = $('#grass'), grass = Grass(grassEl);
    const petals = Petals($('#petals'));
    const hero = $('.hero');
    const temple = $('#temple'), lettersWrap = $('#letters'), letters = $$('#letters span');
    const branch = $('#branch'), copyA = $('#copyA');
    const veil = $('#veil'), fog = $('.fog--back'), vignette = $('.hero__vignette');
    const heroUi = $$('.hero__bottom, .hero__vertical');
    const decor = $$('.decor').map((el) => ({ el, d: parseFloat(el.dataset.depth) || 0.6, sec: el.parentElement }));

    if (finePointer && !reduceMotion) {
      addEventListener('pointermove', (e) => { S.tmx = (e.clientX / S.vw) * 2 - 1; S.tmy = (e.clientY / S.vh) * 2 - 1; });
    }

    measure();
    let rt;
    addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => { measure(); world.setup(); grass.setup(); petals && petals.setup(); }, 150);
    });
    addEventListener('load', measure);
    // re-measure when details panels open/close (page height changes)
    $$('details').forEach((d) => d.addEventListener('toggle', () => setTimeout(measure, 50)));

    function frame(t) {
      S.y = scrollY;
      const dy = S.y - S.lastY; S.lastY = S.y;
      S.p = clamp(S.y / Math.max(1, S.docH - S.vh), 0, 1);

      // smoothed scroll for the cinematic parts (native scroll stays untouched)
      S.sy = reduceMotion ? S.y : lerp(S.sy, S.y, 0.12);
      if (Math.abs(S.sy - S.y) < 0.4) S.sy = S.y;
      const pin = Math.max(1, hero.offsetHeight - S.vh);
      const hp = reduceMotion ? 0 : clamp(S.sy / pin, 0, 1);
      S.hz = smooth(hp);
      // world travel: slow during the zoom, full speed after (C1-continuous blend)
      const a0 = pin * 0.8, b0 = pin * 1.2, y = S.sy;
      const soft = y < a0 ? y : y > b0 ? pin : y - ((y - a0) * (y - a0)) / (2 * (b0 - a0));
      S.yw = y - 0.75 * soft;
      S.mx = lerp(S.mx, S.tmx, 0.06); S.my = lerp(S.my, S.tmy, 0.06);

      world.frame(t, dy);

      // ---------- HERO: camera pushes into HAYA, through the mist, out over the world ----------
      if (hp < 1 || S.sy < pin + S.vh) {
        const e = smooth(hp);                 // eased progress
        const e2 = e * e;                     // accelerating, like the camera picking up speed
        const out = (a, b) => 1 - smooth(clamp((hp - a) / (b - a), 0, 1));
        const inn = (a, b) => smooth(clamp((hp - a) / (b - a), 0, 1));
        const mx = S.mx, my = S.my;

        copyA.style.opacity = out(0, 0.22);
        copyA.style.transform = `translate3d(0, ${-hp * 140}px, 0)`;
        copyA.style.visibility = hp > 0.25 ? 'hidden' : 'visible';
        heroUi.forEach((el) => { el.style.opacity = out(0, 0.14); });

        temple.style.opacity = out(0.6, 0.86);
        temple.style.transform = `translate3d(${mx * -18 * (1 - e)}px, ${e * 5 + my * -0.6}vh, 0) scale(${1 + 1.35 * e})`;

        lettersWrap.style.opacity = out(0.64, 0.84);
        lettersWrap.style.transform = `translate3d(0, ${-e * 7}vh, 0) scale(${1 + 3.4 * e2})`;
        letters.forEach((l, i) => {
          const d = parseFloat(l.dataset.depth);
          const spread = (i - 1.5) * Math.pow(e, 1.4) * 26;   // letters part around the camera
          l.style.transform = `translate3d(calc(${spread}vw + ${mx * -30 * d * (1 - e)}px), ${my * -14 * d * (1 - e)}px, 0)`;
        });

        branch.style.opacity = out(0.35, 0.65);
        branch.style.transform = `translate3d(calc(${-e * 50}vw + ${mx * -40}px), ${e * 10}vh, 0) scale(${1 + e * 0.9})`;

        grassEl.style.opacity = out(0.55, 0.8);
        grassEl.style.transform = `translate3d(0, ${e2 * 16}vh, 0) scale(${1 + 1.3 * e2})`;
        fog.style.opacity = 0.6 + inn(0.3, 0.6) * 0.4 - inn(0.7, 0.9);
        vignette.style.opacity = out(0.45, 0.8);

        // mist bank: thickens while the scene dissolves, then clears over the mountains
        veil.style.opacity = (inn(0.46, 0.68) * out(0.74, 0.96)) * 0.95;
        veil.style.transform = `scale(${1 + e * 0.35})`;

        if (hp < 0.82) grass.draw(t, mx * 0.25);
      }

      // chapter scenery parallax
      for (const o of decor) {
        const r = o.sec.getBoundingClientRect();
        if (r.bottom < -S.vh * 0.5 || r.top > S.vh * 1.5) continue;
        const c = r.top + r.height / 2;
        o.el.style.transform = `translate3d(0, ${(c - S.vh / 2) * (o.d - 1)}px, 0)`;
      }

      if (petals) petals.draw(t, dy);
      if (!reduceMotion) requestAnimationFrame(frame);
    }

    if (reduceMotion) {
      frame(0);
      addEventListener('scroll', () => requestAnimationFrame(() => frame(0)), { passive: true });
    } else {
      requestAnimationFrame(frame);
    }
  }

  /* =========================================================
     UI: images, nav, reveals, cursor, toast, form
     ========================================================= */
  function initImageFallbacks() {
    $$('.js-fallback-img').forEach((img) => {
      const holder = img.closest('.portrait__frame, .work__media');
      const missing = () => { holder && holder.classList.add('img-missing'); setTimeout(measure, 50); };
      const probe = new Image(); probe.onerror = missing; probe.src = img.getAttribute('src');
      img.addEventListener('error', missing);
    });
  }

  function initNav() {
    const nav = $('#nav'), toggle = $('#navToggle'), menu = $('#navMenu'), links = $$('.nav__link');
    const setMenu = (open) => {
      menu.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      document.body.style.overflow = open ? 'hidden' : '';
    };
    toggle.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
    links.forEach((l) => l.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
    addEventListener('resize', () => { if (innerWidth >= 1024) setMenu(false); });

    const sections = links.map((l) => $(l.getAttribute('href'))).filter(Boolean);
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        links.forEach((l) => {
          const on = l.getAttribute('href') === '#' + en.target.id;
          l.classList.toggle('active', on);
          on ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach((s) => io.observe(s));

    let lastY = scrollY, ticking = false;
    const toTop = $('#toTop');
    const onScroll = () => {
      const y = scrollY;
      nav.classList.toggle('is-scrolled', y > 30);
      nav.classList.toggle('is-hidden', y > innerHeight * 1.2 && y > lastY + 2 && !menu.classList.contains('is-open'));
      toTop.classList.toggle('is-visible', y > innerHeight);
      lastY = y; ticking = false;
    };
    addEventListener('scroll', () => { if (!ticking) { requestAnimationFrame(onScroll); ticking = true; } }, { passive: true });
    onScroll();
    toTop.addEventListener('click', () => scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }));
  }

  function initReveals() {
    const items = $$('.reveal');
    if (reduceMotion || !('IntersectionObserver' in window)) { items.forEach((i) => i.classList.add('is-visible')); return; }
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-visible'); obs.unobserve(e.target); } });
    }, { threshold: 0.1, rootMargin: '0px 0px -30px 0px' });
    items.forEach((i) => io.observe(i));
  }

  function initCursor() {
    if (!finePointer || reduceMotion) return;
    const c = $('#cursor');
    document.body.classList.add('has-cursor');
    let x = 0, y = 0, cx = 0, cy = 0;
    addEventListener('pointermove', (e) => { x = e.clientX; y = e.clientY; c.classList.add('is-active'); });
    document.addEventListener('pointerleave', () => c.classList.remove('is-active'));
    document.addEventListener('pointerover', (e) => c.classList.toggle('is-hover', !!e.target.closest('a, button, summary, input, textarea')));
    (function loop() { cx = lerp(cx, x, 0.22); cy = lerp(cy, y, 0.22); c.style.transform = `translate3d(${cx}px, ${cy}px, 0)`; requestAnimationFrame(loop); })();
  }

  let toastT;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('is-visible');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('is-visible'), 3200);
  }
  function initPlaceholderLinks() {
    $$('.js-placeholder-link').forEach((a) => {
      a.setAttribute('aria-disabled', 'true');
      a.addEventListener('click', (e) => { e.preventDefault(); toast((a.dataset.placeholder || 'Link') + ' — coming soon.'); });
    });
  }

  function initForm() {
    const form = $('#contactForm'), status = $('#formStatus'); if (!form) return;
    const rules = {
      name: (v) => v.trim().length >= 2 || 'Please enter your name.',
      email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) || 'Please enter a valid email address.',
      subject: (v) => v.trim().length >= 2 || 'Please add a subject.',
      message: (v) => v.trim().length >= 10 || 'Message should be at least 10 characters.',
    };
    const check = (i) => {
      const r = rules[i.name](i.value), ok = r === true, f = i.closest('.field');
      f.classList.toggle('has-error', !ok); i.setAttribute('aria-invalid', String(!ok));
      f.querySelector('.field__error').textContent = ok ? '' : r; return ok;
    };
    Object.keys(rules).forEach((n) => {
      const i = form.elements[n];
      i.addEventListener('blur', () => check(i));
      i.addEventListener('input', () => { if (i.closest('.field').classList.contains('has-error')) check(i); });
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!Object.keys(rules).map((n) => check(form.elements[n])).every(Boolean)) { status.className = 'form__status'; status.textContent = 'Please fix the highlighted fields.'; return; }
      // No email service configured. Connect Formspree / EmailJS / Netlify Forms here.
      status.className = 'form__status is-info';
      status.textContent = 'Your message looks good, but this form isn’t connected to an email service yet, so it was not sent. Please message me on LinkedIn instead.';
    });
  }

  /* ---------- Init ---------- */
  initLoader();
  document.addEventListener('DOMContentLoaded', () => {
    $('#year').textContent = new Date().getFullYear();
    buildBranch();
    buildScenery();
    initImageFallbacks();
    initNav();
    initReveals();
    initCursor();
    initPlaceholderLinks();
    initForm();
    initJourney();
  });
})();
