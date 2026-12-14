/* Opening: the name is generated from noise, the way the 字生 model generates a character.
   A screen of coarse grain is denoised in steps onto "Rain Piao", in place, in the hero's own type and colours;
   the real title then takes over with nothing moving. The page is complete without any of this. */
(function () {
  "use strict";

  function gauss() { var u = 1 - Math.random(), v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function clamp01(t) { return t < 0 ? 0 : t > 1 ? 1 : t; }
  function smoothstep(t) { t = clamp01(t); return t * t * (3 - 2 * t); }
  function rgb(c) { var m = c.match(/[\d.]+/g); return m ? [+m[0], +m[1], +m[2]] : [255, 255, 255]; }
  function mix(a, b, t) { return "rgb(" + Math.round(a[0] + (b[0] - a[0]) * t) + "," + Math.round(a[1] + (b[1] - a[1]) * t) + "," + Math.round(a[2] + (b[2] - a[2]) * t) + ")"; }

  /* Draw the hero name, character by character where the browser placed it, into a bitmap: which pixels are ink, and whose colour. */
  function nameBitmap(nameEl, W, H) {
    var c = document.createElement("canvas"); c.width = W; c.height = H;
    var x = c.getContext("2d"), parts = [];
    nameEl.querySelectorAll("b, .tail").forEach(function (el) {
      var cs = getComputedStyle(el), probe = document.createElement("span");
      probe.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
      el.appendChild(probe);
      var base = probe.getBoundingClientRect().bottom;
      el.removeChild(probe);
      var text = el.firstChild, range = document.createRange();
      x.font = cs.fontStyle + " " + cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
      x.fillStyle = el.tagName === "B" ? "#f00" : "#00f";
      for (var i = 0; i < text.length; i++) {
        range.setStart(text, i); range.setEnd(text, i + 1);
        x.fillText(text.nodeValue[i], range.getBoundingClientRect().left, base);
      }
      parts.push({ initial: el.tagName === "B", color: rgb(cs.color) });
    });
    var pink = parts.filter(function (p) { return p.initial; })[0], ink = parts.filter(function (p) { return !p.initial; })[0];
    return { data: x.getImageData(0, 0, W, H).data, pink: pink ? pink.color : [242, 167, 201], ink: ink ? ink.color : [255, 255, 255] };
  }

  var running = null;
  window.RPOpening = {
    /* Pacing: the name is readable after about a second, hands over at 1.7 s, and the page is usable right after.
       Stars left over from the noise linger a little longer, but nothing waits for them. */
    duration: 1700,
    play: function (nameEl, done, reveal) {
      var W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1), root = document.documentElement, day = root.dataset.sky === "day";
      var bmp = nameBitmap(nameEl, W, H);
      var box = nameEl.getBoundingClientRect(), fs = parseFloat(getComputedStyle(nameEl).fontSize);
      var cx = box.left + box.width / 2, cy = box.top + box.height / 2;

      /* Targets: inked pixels on a jittered grid, enough to read as the letters, few enough to stay light. */
      var inkCount = 0;
      for (var i = 3; i < bmp.data.length; i += 4) if (bmp.data[i] > 120) inkCount++;
      var step = Math.max(1.5, Math.sqrt(inkCount / 5200)), targets = [];
      for (var y = Math.max(0, box.top - 20); y < Math.min(H, box.bottom + 20); y += step)
        for (var x = Math.max(0, box.left - 20); x < Math.min(W, box.right + 20); x += step) {
          var xi = Math.floor(x + Math.random() * step), yi = Math.floor(y + Math.random() * step);
          if (xi >= W || yi >= H) continue;
          var k = (yi * W + xi) * 4;
          if (bmp.data[k + 3] > 120) targets.push([xi + 0.5, yi + 0.5, bmp.data[k] > bmp.data[k + 2] ? 0 : 1]);
        }

      /* Noise starts cool and grey, like latent grain, and warms into the name's own colours: pink initials, white (by day, ink) tails. */
      var noise = day ? [120, 146, 186] : [150, 170, 206], light = day ? [255, 255, 255] : [255, 240, 248];
      var groups = 4, levels = 12, palette = [bmp.pink, bmp.ink].map(function (t) {
        var out = []; for (var l = 0; l <= levels; l++) out.push(mix(noise, t, l / levels)); return out;
      });
      var glint = [mix(bmp.pink, light, 0.55), mix(bmp.ink, light, day ? 0.25 : 0.6)];
      var spread = Math.max(W, H) * 0.34;
      var ps = targets.map(function (t) {
        return { tx: t[0], ty: t[1], kind: t[2], g: Math.floor(Math.random() * groups), ex: gauss(), ey: gauss(), s: 0.8 + Math.random() * 0.7 };
      });
      ps.sort(function (a, b) { return a.kind - b.kind || a.g - b.g; });
      /* Grain that is only noise: it fills the screen at first and is taken away, except for a few grains that settle as stars. */
      var dust = [], nd = Math.min(5000, Math.round(W * H / 380)), stars = Math.round(Math.min(260, W * H / 6000));
      for (var n = 0; n < nd; n++) dust.push({ x: Math.random() * W, y: Math.random() * H * (n < stars ? 0.8 : 1), ex: gauss(), ey: gauss(), s: 0.7 + Math.random() * 0.9, cut: n < stars ? -1 : Math.random(), ph: Math.random() * 6.3, tw: 1.5 + Math.random() * 2.5 });

      var cv = document.createElement("canvas");
      cv.className = "intro-canvas"; cv.setAttribute("aria-hidden", "true");
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      document.body.appendChild(cv);
      var ctx = cv.getContext("2d"); ctx.scale(dpr, dpr);

      /* The veil opens as a widening circle centred on the name, so the sky is "denoised" outward from it. */
      var far = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy));
      root.style.setProperty("--veil-x", cx + "px"); root.style.setProperty("--veil-y", cy + "px");
      function veil(r) { root.style.setProperty("--veil-a", r + "px"); root.style.setProperty("--veil-b", (r + far * 0.45) + "px"); }

      /* Sampling in discrete steps, as a diffusion sampler does: each step lowers the noise level and refreshes part of the noise. */
      var T = this.duration, STEPS = 24, stepLen = T / STEPS, lastStep = -1, END = T + 1500;
      function sigma(k) { return spread * Math.pow(1 - Math.min(k, STEPS) / STEPS, 2.2); }
      function reseed() {
        ps.forEach(function (q) { q.ex = 0.8 * q.ex + 0.6 * gauss(); q.ey = 0.8 * q.ey + 0.6 * gauss(); });
        dust.forEach(function (d) { d.ex = 0.8 * d.ex + 0.6 * gauss(); d.ey = 0.8 * d.ey + 0.6 * gauss(); });
      }
      var t0 = performance.now(), stopped = false, handed = false, revealed = false;
      function frame(now) {
        if (stopped) return;
        var el = now - t0, kf = el / stepLen, k = Math.floor(kf), f = smoothstep(kf - k);
        if (k !== lastStep && k <= STEPS) { lastStep = k; reseed(); }
        var s0 = sigma(k), s1 = sigma(k + 1), sig = s0 + (s1 - s0) * f, p = el / T, pc = clamp01(p);
        if (p > 0.5) {
          if (!revealed) { revealed = true; if (reveal) reveal(); }
          veil(Math.pow(clamp01((p - 0.5) / 0.9), 1.6) * far * 1.5 - far * 0.45);
        }
        /* Earlier steps fade rather than vanish, leaving a faint trail of the sampler's path. */
        ctx.globalCompositeOperation = "destination-out";
        ctx.globalAlpha = p < 1 ? 0.4 : 0.6; ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = "source-over";
        /* Coarse to fine: grains are blocks at high noise and single specks at the end. */
        var coarse = 1 + 3.2 * Math.pow(sig / spread, 0.9);
        var dustA = 0.6 * (1 - smoothstep(pc / 0.7)), keep = 1 - pc * 1.4;
        ctx.fillStyle = palette[1][0];
        dust.forEach(function (d) {
          if (d.cut < 0) {
            /* a star: noise at first, then a fine point that twinkles and fades out with the veil */
            var st = smoothstep((p - 0.45) / 0.4), a = (1 - st) * dustA + st * (0.75 + 0.25 * Math.sin(el / 1000 * d.tw + d.ph)) * (1 - smoothstep((el - T) / 1400));
            if (a <= 0.01) return;
            ctx.globalAlpha = a * (day ? 0.85 : 1);
            if (st > 0.5) ctx.fillStyle = day ? "#ffffff" : "#fff3fa";
            var sz = d.s * (coarse * (1 - st) + st * (day ? 1.6 : 1.3));
            ctx.fillRect(d.x + d.ex * sig * 0.04 - sz / 2, d.y + d.ey * sig * 0.04 - sz / 2, sz, sz);
            if (st > 0.5) ctx.fillStyle = palette[1][0];
            return;
          }
          if (dustA <= 0.01 || d.cut > keep) return;
          ctx.globalAlpha = dustA;
          var s2 = d.s * coarse;
          ctx.fillRect(d.x + d.ex * sig * 0.04, d.y + d.ey * sig * 0.04, s2, s2);
        });
        /* The name's grains. Past the hand-over they fade, while the real title fades in underneath. */
        var nameA = (0.5 + 0.5 * smoothstep(p / 0.75)) * (1 - smoothstep((el - T) / 450));
        if (nameA > 0.01) {
          /* A band of light crosses the name as it resolves, left to right. */
          var sweep = box.left - 80 + (box.width + 160) * smoothstep((p - 0.72) / 0.42), band = Math.max(36, fs * 0.45);
          var cur = -1;
          ctx.globalAlpha = nameA;
          for (var j = 0; j < ps.length; j++) {
            var q = ps[j], lag = q.g * 0.035, sq = sig * (1 + lag * 6), lvl = Math.round(levels * smoothstep((pc - 0.2 - lag) / 0.55));
            var near = p > 0.7 && p < 1.2 ? Math.max(0, 1 - Math.abs(q.tx - sweep) / band) : 0;
            var key = near > 0.35 ? 1000 + q.kind : q.kind * 100 + lvl;
            if (key !== cur) { cur = key; ctx.fillStyle = near > 0.35 ? glint[q.kind] : palette[q.kind][lvl]; }
            /* The noise is wider than tall, so the cloud gathers as a band where the name will be. */
            var px = q.tx + q.ex * sq * 1.15, py = q.ty + q.ey * sq * 0.62;
            var sz2 = q.s * (0.6 + 0.9 * coarse) * (fs < 90 ? 0.85 : 1) * (1 + near * 0.5);
            ctx.fillRect(px - sz2 / 2, py - sz2 / 2, sz2, sz2);
          }
        }
        ctx.globalAlpha = 1;
        if (!handed && el >= T) { handed = true; done(); }
        if (el < END) requestAnimationFrame(frame); else stop();
      }
      function stop() {
        stopped = true; if (cv.parentNode) cv.parentNode.removeChild(cv);
        ["--veil-x", "--veil-y", "--veil-a", "--veil-b"].forEach(function (v) { root.style.removeProperty(v); });
      }
      running = { stop: stop };
      veil(-far * 0.45);
      requestAnimationFrame(frame);
    },
    stop: function () { if (running) { running.stop(); running = null; } }
  };
})();
