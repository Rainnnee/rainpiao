/* LiDAR traffic scene: one car drives down a street past a roadside sensor and appears as a point cloud,
   with a 3D tracking box and the track it leaves. Same sky, palette and paper feel as the other project
   scenes; follows the page's day/night sky and Motion switch. Decorative, not sensor data. */
(() => {
  const C = {
    pink: [239, 172, 208], pinkInk: [180, 70, 127], blue: [75, 163, 220], sky: [216, 237, 250],
    navy: [20, 50, 77], deep: [13, 34, 54], paper: [255, 253, 251],
  };
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const DRIVE = 9; // seconds for one pass

  /* ---- Car model (metres): x along the car, y up, z across ---- */
  function roundBox(px, py, pz, cx, cy, cz, hx, hy, hz, r) {
    const qx = Math.abs(px - cx) - hx + r, qy = Math.abs(py - cy) - hy + r, qz = Math.abs(pz - cz) - hz + r;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
  }
  function sdf(x, y, z) {
    const taper = 1 - 0.1 * Math.max(0, Math.abs(x) - 1.4);
    const body = roundBox(x, y, z / taper, 0, 0.66, 0, 2.25, 0.3, 0.88, 0.2);
    const lean = (y - 0.96) * 0.9;
    const cabin = roundBox(x + 0.25 + lean * 0.4, y, z, 0, 1.18, 0, 1.05 - lean * 0.75, 0.24, 0.74 - lean * 0.25, 0.16);
    let wheels = Infinity;
    for (const wx of [-1.42, 1.42]) for (const wz of [-0.86, 0.86])
      wheels = Math.min(wheels, Math.max(Math.hypot(x - wx, y - 0.34) - 0.34, Math.abs(z - wz) - 0.12));
    return Math.min(body, cabin, wheels);
  }
  function buildCar() {
    const pts = [], e = 0.01;
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    while (pts.length < 5200) {
      const x = -2.5 + rnd() * 5, y = rnd() * 1.5, z = -1.1 + rnd() * 2.2;
      if (Math.abs(sdf(x, y, z)) > 0.018) continue;
      const nx = sdf(x + e, y, z) - sdf(x - e, y, z), ny = sdf(x, y + e, z) - sdf(x, y - e, z), nz = sdf(x, y, z + e) - sdf(x, y, z - e);
      const n = Math.hypot(nx, ny, nz) || 1;
      pts.push({ x, y, z, nx: nx / n, ny: ny / n, nz: nz / n, r: rnd() });
    }
    return pts;
  }

  /* ---- Camera ---- */
  const cam = { x: -13, y: 14, z: -24 }, look = { x: 0.6, y: 0.3, z: 0.8 };
  const fwd = (() => { const v = [look.x - cam.x, look.y - cam.y, look.z - cam.z]; const n = Math.hypot(...v); return v.map(a => a / n); })();
  const right = (() => { const v = [fwd[2], 0, -fwd[0]]; const n = Math.hypot(...v); return v.map(a => a / n); })();
  const up = [fwd[1] * right[2] - fwd[2] * right[1], fwd[2] * right[0] - fwd[0] * right[2], fwd[0] * right[1] - fwd[1] * right[0]];
  const sensor = { x: 3.5, y: 2.8, z: -4.6 };

  let car = null;
  function mount(canvas) {
    if (canvas.dataset.lidarReady) return;
    canvas.dataset.lidarReady = "true";
    car ||= buildCar();
    const ctx = canvas.getContext("2d");
    const stars = Array.from({ length: 22 }, (_, i) => [((i * 97) % 100) / 100, ((i * 53) % 37) / 100, i % 3 ? 1 : 1.5]);
    let W = 0, H = 0, visible = false, raf = 0;
    const t0 = performance.now();

    function resize() {
      const r = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      canvas.width = Math.max(1, Math.round(W * dpr)); canvas.height = Math.max(1, Math.round(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function proj(x, y, z) {
      const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
      const cx = dx * right[0] + dy * right[1] + dz * right[2];
      const cy = dx * up[0] + dy * up[1] + dz * up[2];
      const cz = dx * fwd[0] + dy * fwd[1] + dz * fwd[2];
      const f = W * 2.75;
      return { x: W * 0.5 + (cx / cz) * f, y: H * 0.46 - (cy / cz) * f, d: cz };
    }
    const line = (pts, stroke, width, dash = []) => {
      ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.setLineDash(dash);
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke(); ctx.setLineDash([]);
    };
    const poly = (pts, fill) => { ctx.fillStyle = fill; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.fill(); };

    function draw(ms) {
      const day = document.documentElement.dataset.sky === "day";
      const motion = document.documentElement.dataset.motion !== "off";
      const t = ms / 1000;
      ctx.clearRect(0, 0, W, H);

      // Sky, matching the other scenes.
      const g = ctx.createLinearGradient(0, 0, 0, H);
      if (day) { g.addColorStop(0, "#7cc4f0"); g.addColorStop(.55, "#b9e0f7"); g.addColorStop(.85, "#f4d2e4"); g.addColorStop(1, "#efacd0"); }
      else { g.addColorStop(0, "#14324d"); g.addColorStop(.55, "#3c5f8f"); g.addColorStop(.85, "#c98bb6"); g.addColorStop(1, "#efacd0"); }
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      if (!day) for (const [sx, sy, r] of stars) { ctx.fillStyle = rgba(C.paper, .85); ctx.beginPath(); ctx.arc(sx * W, sy * H, r * W / 760, 0, 7); ctx.fill(); }

      // Street: asphalt, pavement, curbs, lane dashes, a crossing.
      poly([proj(-16, 0, -3.6), proj(16, 0, -3.6), proj(16, 0, 3.6), proj(-16, 0, 3.6)], rgba(C.deep, day ? .72 : .66));
      poly([proj(-16, 0.02, -3.6), proj(16, 0.02, -3.6), proj(16, 0.02, -5.6), proj(-16, 0.02, -5.6)], rgba(C.sky, day ? .55 : .2));
      line([proj(-16, 0, -3.6), proj(16, 0, -3.6)], rgba(C.sky, .55), 1.5);
      line([proj(-16, 0, 3.6), proj(16, 0, 3.6)], rgba(C.sky, .35), 1.2);
      for (let x = -16; x < 16; x += 2.4) line([proj(x, 0, 0), proj(x + 1.2, 0, 0)], rgba(C.sky, .5), 1.6);
      for (let z = -3.2; z < 3.4; z += 0.8) line([proj(5.6, 0, z), proj(6.6, 0, z)], rgba(C.paper, .14), 3);

      // Sensor on a pole, with scan rings rolling out across the ground.
      const base = proj(sensor.x, 0, sensor.z), head = proj(sensor.x, sensor.y, sensor.z);
      line([base, head], rgba(C.paper, .8), 2);
      ctx.fillStyle = rgba(C.paper, 1); ctx.beginPath(); ctx.arc(head.x, head.y, 4, 0, 7); ctx.fill();
      ctx.fillStyle = rgba(C.pink, 1); ctx.beginPath(); ctx.arc(head.x, head.y, 2, 0, 7); ctx.fill();
      for (let k = 0; k < 3; k++) {
        const r = (((motion ? t * 0.9 : 0.4) + k / 3) % 1) * 14 + 1;
        const ring = [];
        for (let a = 0; a <= 64; a++) { const th = (a / 64) * Math.PI * 2; ring.push(proj(sensor.x + Math.cos(th) * r, 0.01, sensor.z + Math.sin(th) * r)); }
        line(ring, rgba(C.sky, 0.28 * (1 - r / 15)), 1, [1, 5]);
      }

      // Car position: drives left to right, then loops.
      const phase = motion ? (t % DRIVE) / DRIVE : 0.55;
      const carX = -9 + phase * 18, carZ = 1.6;
      const fadeIn = Math.min(1, phase * 8, (1 - phase) * 8);

      // Track the car leaves behind.
      for (let k = 1; k <= 8; k++) {
        const x = carX - k * 1.1;
        if (x < -9) break;
        const p = proj(x, 0.02, carZ);
        ctx.fillStyle = rgba(C.pink, (0.7 - k * 0.07) * fadeIn); ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, 7); ctx.fill();
      }

      // Point cloud: only surfaces facing the sensor return, sparser with range; each sweep resamples.
      const sweep = motion ? Math.floor(t * 10) : 0;
      const low = day ? C.blue : C.sky, high = C.pink;
      const drawn = [];
      for (const p of car) {
        const wx = p.x + carX, wy = p.y, wz = p.z + carZ;
        const vx = sensor.x - wx, vy = sensor.y - wy, vz = sensor.z - wz;
        const dist = Math.hypot(vx, vy, vz);
        if (p.nx * vx + p.ny * vy + p.nz * vz <= 0) continue;
        const keep = Math.min(1, 9 / dist);
        if (((p.r * 9301 + sweep * 0.6180339) % 1) > keep) continue;
        const q = proj(wx, wy, wz);
        drawn.push([q.d, q.x, q.y, wy]);
      }
      drawn.sort((a, b) => b[0] - a[0]);
      for (const [, x, y, h] of drawn) {
        ctx.fillStyle = rgba(mix(low, high, Math.min(1, h / 1.45)), 0.9 * fadeIn);
        ctx.fillRect(x - 1, y - 1, 2, 2);
      }

      // 3D tracking box (a cuboid around the car) with a heading arrow.
      const x0 = carX - 2.45, x1 = carX + 2.45, z0 = carZ - 1.05, z1 = carZ + 1.05, y1 = 1.55;
      const v = [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]].map(a => proj(...a));
      const boxCol = day ? C.pinkInk : C.pink;
      for (const [a, b] of [[2, 3], [3, 7], [2, 6]]) line([v[a], v[b]], rgba(boxCol, .4 * fadeIn), 1.2, [3, 4]);
      for (const [a, b] of [[0, 1], [1, 2], [0, 3], [4, 5], [5, 6], [6, 7], [4, 7], [0, 4], [1, 5]]) line([v[a], v[b]], rgba(boxCol, .95 * fadeIn), 1.8);
      const a0 = proj(x1 + 0.2, 0.02, carZ), a1 = proj(x1 + 1.6, 0.02, carZ);
      line([a0, a1], rgba(boxCol, .9 * fadeIn), 2);
      const ang = Math.atan2(a1.y - a0.y, a1.x - a0.x);
      ctx.fillStyle = rgba(boxCol, .9 * fadeIn);
      ctx.beginPath(); ctx.moveTo(a1.x, a1.y);
      ctx.lineTo(a1.x - 8 * Math.cos(ang - 0.45), a1.y - 8 * Math.sin(ang - 0.45));
      ctx.lineTo(a1.x - 8 * Math.cos(ang + 0.45), a1.y - 8 * Math.sin(ang + 0.45)); ctx.fill();

      // Soft clouds along the bottom, as in the other scenes.
      ctx.fillStyle = rgba(C.paper, day ? .5 : .14);
      for (const [cx, rx] of [[.16, .22], [.48, .26], [.84, .24]]) { ctx.beginPath(); ctx.ellipse(cx * W, H * 0.985, rx * W, H * 0.06, 0, 0, 7); ctx.fill(); }
    }

    function loop(now) {
      raf = 0;
      draw(now - t0);
      if (visible && document.documentElement.dataset.motion !== "off" && document.body.dataset.mode !== "accessible") raf = requestAnimationFrame(loop);
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    resize(); draw(0);
    new ResizeObserver(() => { resize(); kick(); }).observe(canvas);
    new IntersectionObserver(es => { visible = es.some(e => e.isIntersecting); if (visible) kick(); }).observe(canvas);
    new MutationObserver(kick).observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion", "data-sky", "data-mode"] });
  }

  const scan = root => root.querySelectorAll?.("canvas[data-lidar-car]").forEach(mount);
  const start = () => {
    scan(document);
    new MutationObserver(rs => rs.forEach(r => r.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches?.("canvas[data-lidar-car]")) mount(n); else scan(n); } })))
      .observe(document.body, { childList: true, subtree: true });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
