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
    duration: 2800,
    play: function (nameEl, done) {
      var W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1), day = document.documentElement.dataset.sky === "day";
      var bmp = nameBitmap(nameEl, W, H);
      var box = nameEl.getBoundingClientRect(), fs = parseFloat(getComputedStyle(nameEl).fontSize);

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
      var noise = day ? [120, 146, 186] : [150, 170, 206];
      var groups = 4, levels = 12, palette = [bmp.pink, bmp.ink].map(function (t) {
        var out = []; for (var l = 0; l <= levels; l++) out.push(mix(noise, t, l / levels)); return out;
      });
      var spread = Math.max(W, H) * 0.34;
      var ps = targets.map(function (t) {
        return { tx: t[0], ty: t[1], kind: t[2], g: Math.floor(Math.random() * groups), ex: gauss(), ey: gauss(), s: 0.8 + Math.random() * 0.7 };
      });
      ps.sort(function (a, b) { return a.kind - b.kind || a.g - b.g; });
      /* Grain that is only noise: it fills the screen at first and is taken away. */
      var dust = [], nd = Math.min(5000, Math.round(W * H / 380));
      for (var n = 0; n < nd; n++) dust.push({ x: Math.random() * W, y: Math.random() * H, ex: gauss(), ey: gauss(), s: 0.7 + Math.random() * 0.9, cut: Math.random() });

      var cv = document.createElement("canvas");
      cv.className = "intro-canvas"; cv.setAttribute("aria-hidden", "true");
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      document.body.appendChild(cv);
      var ctx = cv.getContext("2d"); ctx.scale(dpr, dpr);

      /* Sampling in discrete steps, as a diffusion sampler does: each step lowers the noise level and refreshes part of the noise. */
      var T = this.duration, STEPS = 30, stepLen = T / STEPS, lastStep = -1;
      function sigma(k) { return spread * Math.pow(1 - Math.min(k, STEPS) / STEPS, 2.2); }
      function reseed() {
        ps.forEach(function (q) { q.ex = 0.8 * q.ex + 0.6 * gauss(); q.ey = 0.8 * q.ey + 0.6 * gauss(); });
        dust.forEach(function (d) { d.ex = 0.8 * d.ex + 0.6 * gauss(); d.ey = 0.8 * d.ey + 0.6 * gauss(); });
      }
      var t0 = performance.now(), stopped = false, handed = false;
      function frame(now) {
        if (stopped) return;
        var el = now - t0, kf = el / stepLen, k = Math.floor(kf), f = smoothstep(kf - k);
        if (k !== lastStep) { lastStep = k; reseed(); }
        var s0 = sigma(k), s1 = sigma(k + 1), sig = s0 + (s1 - s0) * f, p = clamp01(el / T);
        /* Earlier steps fade rather than vanish, leaving a faint trail of the sampler's path. */
        ctx.globalCompositeOperation = "destination-out";
        ctx.globalAlpha = 0.4; ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = "source-over";
        /* Coarse to fine: grains are blocks at high noise and single specks at the end. */
        var coarse = 1 + 3.2 * Math.pow(sig / spread, 0.9);
        var dustA = 0.6 * (1 - smoothstep(p / 0.72));
        if (dustA > 0.01) {
          ctx.globalAlpha = dustA; ctx.fillStyle = palette[1][0];
          var keep = 1 - p * 1.25;
          dust.forEach(function (d) {
            if (d.cut > keep) return;
            var sz = d.s * coarse;
            ctx.fillRect(d.x + d.ex * sig * 0.04, d.y + d.ey * sig * 0.04, sz, sz);
          });
        }
        var cur = -1;
        ctx.globalAlpha = 0.5 + 0.5 * smoothstep(p / 0.8);
        for (var j = 0; j < ps.length; j++) {
          var q = ps[j], lag = q.g * 0.035, sq = sig * (1 + lag * 6), lvl = Math.round(levels * smoothstep((p - 0.25 - lag) / 0.6));
          var key = q.kind * 100 + lvl;
          if (key !== cur) { cur = key; ctx.fillStyle = palette[q.kind][lvl]; }
          /* The noise is wider than tall, so the cloud gathers as a band where the name will be. */
          var px = q.tx + q.ex * sq * 1.15, py = q.ty + q.ey * sq * 0.62;
          var sz2 = q.s * (0.6 + 0.9 * coarse) * (fs < 90 ? 0.85 : 1);
          ctx.fillRect(px - sz2 / 2, py - sz2 / 2, sz2, sz2);
        }
        ctx.globalAlpha = 1;
        if (!handed && el >= T) { handed = true; cv.classList.add("is-done"); done(); }
        if (el < T + 1100) requestAnimationFrame(frame); else stop();
      }
      function stop() { stopped = true; if (cv.parentNode) cv.parentNode.removeChild(cv); }
      running = { stop: stop };
      requestAnimationFrame(frame);
    },
    stop: function () { if (running) { running.stop(); running = null; } }
  };
})();
