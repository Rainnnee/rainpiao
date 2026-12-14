/* Opening concepts. Each one draws the ℝℙ mark on a canvas over the sky veil, exactly where the real initials sit,
   then hands over to them. a: diffusion (noise denoises into the mark), b: constellation (stars link into the mark),
   c: ink (the mark is written stroke by stroke). The page is complete without any of this. */
(function () {
  "use strict";

  function rand(a, b) { return a + Math.random() * (b - a); }
  function gauss() { var u = 1 - Math.random(), v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function clamp01(t) { return t < 0 ? 0 : t > 1 ? 1 : t; }

  /* Render the initials into an offscreen bitmap that lines up with the DOM letters. */
  function glyphs(initials) {
    var boxes = Array.prototype.map.call(initials, function (b) {
      var probe = document.createElement("span");
      probe.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
      b.appendChild(probe);
      var base = probe.getBoundingClientRect().bottom;
      b.removeChild(probe);
      var r = b.getBoundingClientRect(), cs = getComputedStyle(b);
      var scale = r.width / b.offsetWidth;
      return { r: r, base: base, text: b.firstChild.nodeValue, font: cs.fontStyle + " " + cs.fontWeight + " " + parseFloat(cs.fontSize) * scale + "px " + cs.fontFamily };
    });
    var m = 24;
    var ox = Math.floor(Math.min(boxes[0].r.left, boxes[1].r.left) - m), oy = Math.floor(Math.min(boxes[0].r.top, boxes[1].r.top) - m);
    var w = Math.ceil(Math.max(boxes[0].r.right, boxes[1].r.right) + m - ox), h = Math.ceil(Math.max(boxes[0].r.bottom, boxes[1].r.bottom) + m - oy);
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    var x = c.getContext("2d");
    x.fillStyle = "#fff";
    boxes.forEach(function (bx) { x.font = bx.font; x.textBaseline = "alphabetic"; x.fillText(bx.text, bx.r.left - ox, bx.base - oy); });
    var data = x.getImageData(0, 0, w, h).data, alpha = new Uint8Array(w * h), ink = 0;
    for (var i = 0; i < w * h; i++) { alpha[i] = data[i * 4 + 3]; if (alpha[i] > 110) ink++; }
    var split = (boxes[0].r.right + boxes[1].r.left) / 2, bb = [[1e9, 1e9, -1e9, -1e9], [1e9, 1e9, -1e9, -1e9]];
    for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) if (alpha[yy * w + xx] > 110) {
      var B = bb[xx + ox < split ? 0 : 1];
      if (xx < B[0]) B[0] = xx; if (yy < B[1]) B[1] = yy; if (xx > B[2]) B[2] = xx; if (yy > B[3]) B[3] = yy;
    }
    bb = bb.map(function (B) { return { x: B[0] + ox, y: B[1] + oy, w: B[2] - B[0], h: B[3] - B[1] }; });
    return { canvas: c, ox: ox, oy: oy, w: w, h: h, alpha: alpha, ink: ink, split: split, height: boxes[0].r.height, bbox: bb };
  }

  function resample(pts, step) {
    var out = [pts[0]], acc = 0;
    for (var i = 1; i <= pts.length; i++) {
      var a = pts[i - 1], b = pts[i % pts.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while (acc + d >= step) { var t = (step - acc) / d; a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; out.push(a); d = Math.hypot(b[0] - a[0], b[1] - a[1]); acc = 0; }
      acc += d;
    }
    return out;
  }

  /* Smooth a closed polyline (moving average) so pixel steps do not show. */
  function smooth(pts, n) {
    var out = [], L = pts.length;
    for (var i = 0; i < L; i++) { var sx = 0, sy = 0; for (var k = -n; k <= n; k++) { var p = pts[(i + k + L) % L]; sx += p[0]; sy += p[1]; } out.push([sx / (2 * n + 1), sy / (2 * n + 1)]); }
    return out;
  }

  function palette() {
    var day = document.documentElement.dataset.sky === "day", cs = getComputedStyle(document.documentElement);
    var pink = (cs.getPropertyValue(day ? "--pink-ink" : "--pink") || (day ? "#b0306a" : "#f2a7c9")).trim();
    return { day: day, pink: pink, star: day ? pink : "#fff6fb", glow: day ? "rgba(255,255,255,0.9)" : pink };
  }

  /* a. Diffusion: a full screen of noise, and the mark emerges as the noise is taken away. */
  function diffusion(ctx, g, pal, W, H) {
    var step = Math.max(1.6, Math.sqrt(g.ink / 2600)), pts = [];
    for (var y = 0; y < g.h; y += step) for (var x = 0; x < g.w; x += step) {
      var xi = Math.floor(x + rand(0, step)), yi = Math.floor(y + rand(0, step));
      if (xi < g.w && yi < g.h && g.alpha[yi * g.w + xi] > 110) pts.push([xi + g.ox + 0.5, yi + g.oy + 0.5]);
    }
    var spread = Math.max(W, H) * 0.3;
    var ps = pts.map(function (p) {
      return { tx: p[0], ty: p[1], ax: gauss(), ay: gauss(), bx: gauss(), by: gauss(), ph: rand(0, 6.28), s: rand(0.9, 1.7), d: rand(0, 0.18) };
    });
    /* Pure noise that never becomes signal, so the field starts full and thins out. */
    var dust = [];
    for (var n = 0; n < Math.min(4200, Math.round(W * H / 420)); n++) dust.push({ x: rand(0, W), y: rand(0, H), vx: gauss() * 0.3, vy: gauss() * 0.3, s: rand(0.8, 1.8), ph: rand(0, 6.28) });
    return function (t, T) {
      var p = clamp01(t / T);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = pal.pink;
      var dustA = 0.7 * (1 - ease(clamp01(p * 1.5)));
      if (dustA > 0.01) {
        ctx.globalAlpha = dustA;
        dust.forEach(function (d) { var j = Math.sin(t * 7 + d.ph); ctx.fillRect(d.x + d.vx * t * 60 + j, d.y + d.vy * t * 60, d.s, d.s); });
      }
      ps.forEach(function (q) {
        var lp = clamp01((p - q.d) / (0.92 - q.d));
        var sig = spread * Math.pow(1 - lp, 2.6);
        var r = 0.5 + 0.5 * Math.sin(t * 0.9 + q.ph), nx = q.ax * r + q.bx * (1 - r), ny = q.ay * r + q.by * (1 - r);
        var jit = sig * 0.04 * Math.sin(t * 23 + q.ph * 3);
        var x = q.tx + nx * sig + jit, y = q.ty + ny * sig * 0.75 + jit;
        ctx.globalAlpha = 0.45 + 0.55 * ease(lp);
        var s = q.s * (1 + (1 - lp) * 0.6);
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
      });
      ctx.globalAlpha = 1;
    };
  }

  /* b. Constellation: a field of stars; a few of them brighten at the joints of ℝ and ℙ and link up, like a constellation drawn over them. */
  var SKELETON = {
    /* Points as fractions of each letter's ink box; lines run through them in order. Both letters carry the double stem. */
    0: { stars: [[0.07, 0.02], [0.07, 0.98], [0.31, 0.02], [0.31, 0.98], [0.64, 0.02], [0.9, 0.24], [0.62, 0.48], [0.31, 0.48], [0.95, 0.98]],
         lines: [[1, 0, 2, 4, 5, 6, 7], [2, 3], [6, 8]] },
    1: { stars: [[0.08, 0.02], [0.08, 0.98], [0.34, 0.02], [0.34, 0.98], [0.68, 0.02], [0.94, 0.27], [0.68, 0.53], [0.34, 0.53]],
         lines: [[1, 0, 2, 4, 5, 6, 7], [2, 3]] }
  };
  function snap(g, x, y, r) {
    /* Move a point onto the nearest inked pixel, so the stars sit on the real strokes whatever font draws them. */
    var best = null, bd = 1e9, X = Math.round(x - g.ox), Y = Math.round(y - g.oy);
    for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
      var i = X + dx, j = Y + dy;
      if (i < 0 || j < 0 || i >= g.w || j >= g.h || g.alpha[j * g.w + i] < 160) continue;
      var d = dx * dx + dy * dy; if (d < bd) { bd = d; best = [i + g.ox + 0.5, j + g.oy + 0.5]; }
    }
    return best || [x, y];
  }
  function constellation(ctx, g, pal, W, H) {
    var segs = [], stars = [], order = 0;
    [0, 1].forEach(function (li) {
      var B = g.bbox[li], sk = SKELETON[li], r = Math.round(B.h * 0.06);
      var pts = sk.stars.map(function (p) { return snap(g, B.x + p[0] * B.w, B.y + p[1] * B.h, r); });
      var lit = pts.map(function () { return null; });
      sk.lines.forEach(function (line) {
        for (var k = 0; k < line.length - 1; k++) segs.push({ a: pts[line[k]], b: pts[line[k + 1]], i: order++ });
        line.forEach(function (idx) { if (lit[idx] === null) lit[idx] = segs.length; });
      });
      pts.forEach(function (p, idx) { stars.push({ x: p[0], y: p[1], first: lit[idx], ph: rand(0, 6.28) }); });
    });
    /* Star k lights when the line reaching it is about to arrive. */
    var nSeg = segs.length, t0 = 0.2, t1 = 0.84;
    segs.forEach(function (s) { s.t0 = t0 + (t1 - t0) * s.i / nSeg; s.t1 = s.t0 + (t1 - t0) / nSeg * 1.15; });
    stars.forEach(function (s) {
      var near = segs.filter(function (q) { return (q.a[0] === s.x && q.a[1] === s.y) || (q.b[0] === s.x && q.b[1] === s.y); });
      s.t = near.length ? Math.min.apply(null, near.map(function (q) { return (q.a[0] === s.x && q.a[1] === s.y) ? q.t0 - 0.03 : q.t1 - 0.03; })) : t0;
    });
    var field = [];
    for (var n = 0; n < Math.round(W * H / 4200); n++) field.push({ x: rand(0, W), y: rand(0, H), s: Math.pow(Math.random(), 4) * 1.5 + 0.45, ph: rand(0, 6.28), sp: rand(0.8, 2.2) });
    var R = Math.max(1.4, g.height / 120);
    function sparkle(x, y, r, a) {
      ctx.globalAlpha = a * 0.55;
      var gr = ctx.createRadialGradient(x, y, 0, x, y, r * 5);
      gr.addColorStop(0, pal.glow); gr.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gr; ctx.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
      ctx.globalAlpha = a; ctx.fillStyle = pal.star;
      ctx.beginPath(); ctx.moveTo(x, y - r * 2.6); ctx.quadraticCurveTo(x, y, x + r * 2.6, y); ctx.quadraticCurveTo(x, y, x, y + r * 2.6); ctx.quadraticCurveTo(x, y, x - r * 2.6, y); ctx.quadraticCurveTo(x, y, x, y - r * 2.6); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, r * 0.7, 0, 6.29); ctx.fill();
    }
    return function (t, T) {
      var p = clamp01(t / T);
      ctx.clearRect(0, 0, W, H);
      var fa = ease(clamp01(p / 0.25));
      ctx.fillStyle = pal.star;
      field.forEach(function (s) { ctx.globalAlpha = fa * (0.45 + 0.3 * Math.sin(t * s.sp + s.ph)) * (pal.day ? 0.8 : 1); ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, 6.29); ctx.fill(); });
      ctx.strokeStyle = pal.pink; ctx.lineCap = "round"; ctx.lineWidth = Math.max(1.2, g.height / 160) * (pal.day ? 1.4 : 1);
      ctx.shadowColor = pal.pink; ctx.shadowBlur = pal.day ? 0 : 6;
      segs.forEach(function (s) {
        var lp = ease(clamp01((p - s.t0) / (s.t1 - s.t0)));
        if (lp <= 0) return;
        ctx.globalAlpha = 0.8;
        ctx.beginPath(); ctx.moveTo(s.a[0], s.a[1]); ctx.lineTo(s.a[0] + (s.b[0] - s.a[0]) * lp, s.a[1] + (s.b[1] - s.a[1]) * lp); ctx.stroke();
      });
      ctx.shadowBlur = 0;
      stars.forEach(function (s) {
        var a = clamp01((p - s.t) / 0.05);
        if (a <= 0) return;
        var flare = clamp01(1 - (p - s.t) / 0.12);
        sparkle(s.x, s.y, R * (1 + flare * 0.9) * (0.9 + 0.1 * Math.sin(t * 3 + s.ph)), a);
      });
      ctx.globalAlpha = 1;
    };
  }

  /* c. Ink: a pen writes ℝ and ℙ stroke by stroke, revealing the real letterforms under its path. */
  function arc(cx, cy, rx, ry, a0, a1) { var out = []; for (var k = 0; k <= 24; k++) { var a = a0 + (a1 - a0) * k / 24; out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return out; }
  function line(a, b) { var out = []; for (var k = 0; k <= 16; k++) out.push([a[0] + (b[0] - a[0]) * k / 16, a[1] + (b[1] - a[1]) * k / 16]); return out; }
  var H90 = Math.PI / 2;
  /* Pen paths as fractions of each letter's ink box, with the brush width as a fraction of the box width.
     The double stem is written as one wide stroke, the way a broad nib would. */
  var STROKES = [
    [{ w: 0.62, p: line([0.19, -0.02], [0.19, 1.02]) },
     { w: 0.3, p: line([0.12, 0.02], [0.6, 0.02]).concat(arc(0.6, 0.25, 0.3, 0.23, -H90, H90), line([0.6, 0.48], [0.31, 0.48])) },
     { w: 0.34, p: line([0.5, 0.48], [0.94, 1.02]) }],
    [{ w: 0.64, p: line([0.21, -0.02], [0.21, 1.02]) },
     { w: 0.3, p: line([0.14, 0.02], [0.64, 0.02]).concat(arc(0.64, 0.275, 0.3, 0.255, -H90, H90), line([0.64, 0.53], [0.34, 0.53])) }]
  ];
  function ink(ctx, g, pal, W, H) {
    var strokes = [], total = 0;
    [0, 1].forEach(function (li) {
      var B = g.bbox[li];
      STROKES[li].forEach(function (st) {
        var pts = resample(st.p.map(function (q) { return [B.x + q[0] * B.w, B.y + q[1] * B.h]; }), 1.5);
        pts.pop();
        var len = 0; for (var k = 1; k < pts.length; k++) len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
        strokes.push({ pts: pts, len: len, letter: li, brush: st.w * B.w }); total += len;
      });
    });
    /* Pacing: each stroke eases in and out, with a lift of the pen between strokes and a longer one between letters. */
    var lift = 0.03, gapL = 0.07, busy = 0.9 - lift * (strokes.length - 2) - gapL, at = 0.02;
    strokes.forEach(function (l, i) {
      if (i > 0) at += strokes[i - 1].letter !== l.letter ? gapL : lift;
      l.t0 = at; at += busy * Math.pow(l.len / total, 0.85) / strokes.reduce(function (s, q) { return s + Math.pow(q.len / total, 0.85); }, 0); l.t1 = at;
    });
    var tint = document.createElement("canvas"); tint.width = g.w; tint.height = g.h;
    var tx = tint.getContext("2d"); tx.drawImage(g.canvas, 0, 0); tx.globalCompositeOperation = "source-in"; tx.fillStyle = pal.pink; tx.fillRect(0, 0, g.w, g.h);
    var mask = document.createElement("canvas"); mask.width = W; mask.height = H;
    var mx = mask.getContext("2d");
    return function (t, T) {
      var p = clamp01(t / T), tip = null, tipR = 0;
      mx.globalCompositeOperation = "source-over";
      mx.clearRect(0, 0, W, H);
      mx.lineCap = "round"; mx.lineJoin = "round"; mx.strokeStyle = "#000";
      strokes.forEach(function (l) {
        if (p <= l.t0) return;
        var lp = clamp01((p - l.t0) / (l.t1 - l.t0)), e = 0.5 - 0.5 * Math.cos(Math.PI * lp), n = Math.max(2, Math.ceil(e * l.pts.length));
        mx.lineWidth = l.brush; mx.shadowColor = "#000"; mx.shadowBlur = l.brush * 0.18;
        mx.beginPath(); mx.moveTo(l.pts[0][0], l.pts[0][1]);
        for (var i = 1; i < n; i++) mx.lineTo(l.pts[i][0], l.pts[i][1]);
        mx.stroke();
        if (lp < 1) { tip = l.pts[n - 1]; tipR = l.brush; }
      });
      mx.shadowBlur = 0; mx.globalCompositeOperation = "source-in"; mx.drawImage(tint, g.ox, g.oy);
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(mask, 0, 0);
      if (tip) {
        var rr = tipR * 0.55, gr = ctx.createRadialGradient(tip[0], tip[1], 0, tip[0], tip[1], rr);
        gr.addColorStop(0, pal.day ? "rgba(255,255,255,.95)" : "rgba(255,236,246,.95)"); gr.addColorStop(0.35, pal.day ? "rgba(255,255,255,.4)" : "rgba(242,167,201,.35)"); gr.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = gr; ctx.fillRect(tip[0] - rr, tip[1] - rr, rr * 2, rr * 2);
      }
    };
  }

  var running = null;
  window.RPOpening = {
    durations: { a: 2300, b: 2700, c: 2700 },
    play: function (kind, initials, done) {
      var W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
      var cv = document.createElement("canvas");
      cv.className = "intro-canvas"; cv.setAttribute("aria-hidden", "true");
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      document.body.appendChild(cv);
      var ctx = cv.getContext("2d"); ctx.scale(dpr, dpr);
      var g = glyphs(initials), pal = palette();
            var draw = kind === "a" ? diffusion(ctx, g, pal, W, H) : kind === "b" ? constellation(ctx, g, pal, W, H) : ink(ctx, g, pal, W, H);
      var T = this.durations[kind], t0 = performance.now(), stopped = false, handed = false;
      function frame(now) {
        if (stopped) return;
        var t = (now - t0) / 1000;
        draw(t, T / 1000);
        if (!handed && now - t0 >= T) { handed = true; cv.classList.add("is-done"); done(); }
        if (now - t0 < T + 1200) requestAnimationFrame(frame); else stop();
      }
      function stop() { stopped = true; if (cv.parentNode) cv.parentNode.removeChild(cv); }
      running = { stop: stop, canvas: cv };
      requestAnimationFrame(frame);
    },
    stop: function () { if (running) { running.stop(); running = null; } }
  };
})();
