(() => {
  const root = document.documentElement;
  const body = document.body;
  const nav = document.querySelector(".nav");
  const switcher = document.querySelector(".mode-switch");
  const SVG = "http://www.w3.org/2000/svg";

  /* Explore / Reading, shared with the project pages through the same storage key. */
  function readMode() {
    try { return localStorage.getItem("rainpiao-mode") === "accessible" ? "accessible" : "animated"; }
    catch { return "animated"; }
  }
  function setMode(mode, persist = false) {
    const reading = mode === "accessible";
    root.dataset.mode = body.dataset.mode = reading ? "accessible" : "animated";
    for (const button of switcher.querySelectorAll("[data-set-mode]")) button.setAttribute("aria-pressed", String(button.dataset.setMode === body.dataset.mode));
    for (const details of document.querySelectorAll(".coursework")) {
      if (reading) { details.dataset.wasOpen = String(details.open); details.open = true; }
      else if (details.dataset.wasOpen) { details.open = details.dataset.wasOpen === "true"; delete details.dataset.wasOpen; }
    }
    if (reading) closeDemo();
    document.dispatchEvent(new CustomEvent("rainpiao:modechange", { detail: { mode: body.dataset.mode } }));
    if (persist) { try { localStorage.setItem("rainpiao-mode", body.dataset.mode); } catch { /* Works for this visit. */ } }
  }
  switcher.hidden = false;
  switcher.addEventListener("click", event => {
    const button = event.target.closest("[data-set-mode]");
    if (button && button.dataset.setMode !== body.dataset.mode) setMode(button.dataset.setMode, true);
  });

  /* Point every drawing at the set for the current sky and motion setting. */
  function swapScenes() {
    const folder = (root.dataset.sky === "day" ? "day/" : "") + (root.dataset.motion === "off" ? "still/" : "");
    for (const img of document.querySelectorAll('img[src*="scenes/"]')) {
      const src = img.getAttribute("src");
      const next = src.replace(/scenes\/(?:day\/)?(?:still\/)?([\w-]+)\.svg/, `scenes/${folder}$1.svg`);
      if (next !== src) img.setAttribute("src", next);
    }
  }

  /* Day / night switch: overrides the clock and is remembered (rainpiao-sky). */
  const skyToggle = document.querySelector(".sky-toggle");
  function setSky(sky, persist = false) {
    root.dataset.sky = sky;
    const day = sky === "day";
    skyToggle?.setAttribute("aria-pressed", String(!day));
    skyToggle?.setAttribute("aria-label", day ? "Switch to the night sky" : "Switch to the day sky");
    const label = skyToggle?.querySelector(".sky-toggle__label");
    if (label) label.textContent = day ? "Day" : "Night";
    swapScenes();
    if (persist) { try { localStorage.setItem("rainpiao-sky", sky); } catch { /* Works for this visit. */ } }
  }
  if (skyToggle) {
    skyToggle.hidden = false;
    setSky(root.dataset.sky === "day" ? "day" : "night");
    skyToggle.addEventListener("click", () => setSky(root.dataset.sky === "day" ? "night" : "day", true));
  }

  /* Motion on/off for the drawings; off swaps in their still copies. */
  const motion = document.querySelector(".motion-toggle");
  function setMotion(on, persist = false) {
    root.dataset.motion = on ? "on" : "off";
    motion?.setAttribute("aria-pressed", String(on));
    motion?.setAttribute("aria-label", on ? "Pause the moving drawings" : "Play the moving drawings");
    swapScenes();
    if (persist) { try { localStorage.setItem("rainpiao-motion", on ? "on" : "off"); } catch { /* Works for this visit. */ } }
  }
  if (motion) {
    motion.hidden = false;
    setMotion(root.dataset.motion !== "off");
    motion.addEventListener("click", () => setMotion(root.dataset.motion === "off", true));
  }

  /* Navigation: light over the night hero, paper once scrolled. */
  const onScroll = () => { nav.dataset.scrolled = String(window.scrollY > window.innerHeight * 0.12); };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  const trackers = [".nav__links a[href^='#']", ".work-index a[href^='#']"].map(selector =>
    [...document.querySelectorAll(selector)].map(link => ({ link, section: document.querySelector(link.getAttribute("href")) })).filter(item => item.section));
  let frame = 0;
  function updateCurrent() {
    frame = 0;
    const line = window.innerHeight * 0.3;
    for (const items of trackers) {
      let active = null;
      for (const item of items) {
        if (!item.section.offsetParent) continue;
        const { top, bottom } = item.section.getBoundingClientRect();
        if (top <= line && bottom > line) active = item;
      }
      for (const item of items) item === active ? item.link.setAttribute("aria-current", "location") : item.link.removeAttribute("aria-current");
    }
  }
  const scheduleCurrent = () => { if (!frame) frame = requestAnimationFrame(updateCurrent); };
  window.addEventListener("scroll", scheduleCurrent, { passive: true });
  window.addEventListener("resize", scheduleCurrent, { passive: true });
  document.addEventListener("rainpiao:modechange", scheduleCurrent);

  const el = (name, attrs = {}, text) => {
    const node = document.createElementNS(SVG, name);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const C = { ink: "#14324d", pink: "#efacd0", pinkInk: "#b4467f", sky: "#d8edfa", signal: "#4ba3dc", muted: "#557089" };

  /* Probe 1 — NSDC: how much of a late bedtime comes back in the morning. */
  const sleep = document.querySelector("[data-probe='sleep']");
  if (sleep) {
    const input = sleep.querySelector("input");
    const out = sleep.querySelector("[data-slip-out]");
    const text = sleep.querySelector("[data-slip-text]");
    const bar = sleep.querySelector("[data-night-bar]");
    const x = hour => 12 + (hour - 21) / 13 * 296; // 21:00 → 10:00
    const label = h => { const whole = ((Math.floor(h) % 24) + 24) % 24; return `${String(whole).padStart(2, "0")}:00`; };
    const fmt = hours => hours === 0 ? "0 h" : `${Number.isInteger(hours) ? hours : hours.toFixed(2).replace(/0$/, "")} h`;
    function render() {
      const d = Number(input.value);
      const shift = d * 0.346, low = d * 0.228, high = d * 0.465;
      const mins = v => Math.round(v * 60);
      out.textContent = fmt(d);
      text.textContent = d === 0
        ? "Drag to push bedtime later."
        : `+${mins(shift)} min later waking (${mins(low)}–${mins(high)}) · −${mins(d) - mins(shift)} min in bed`;
      bar.replaceChildren();
      bar.append(el("path", { d: "M12 48H308", stroke: C.ink, "stroke-opacity": ".2", "stroke-width": "1.5" }));
      for (let h = 22; h <= 34; h += 2) {
        bar.append(el("path", { d: `M${x(h)} 45v6`, stroke: C.ink, "stroke-opacity": ".3" }));
        bar.append(el("text", { x: x(h), y: 63, "text-anchor": "middle", "font-size": "9", fill: C.muted, "font-family": "Hanken Grotesk, sans-serif" }, label(h)));
      }
      bar.append(el("rect", { x: x(23), y: 8, width: x(31) - x(23), height: 12, rx: 6, fill: "none", stroke: C.ink, "stroke-opacity": ".45", "stroke-dasharray": "3 4" }));
      bar.append(el("text", { x: x(23), y: 5, "font-size": "8.5", fill: C.muted, "font-family": "Hanken Grotesk, sans-serif" }, "planned 23:00–07:00"));
      bar.append(el("rect", { x: x(23 + low * 0 + d), y: 26, width: Math.max(2, x(31 + shift) - x(23 + d)), height: 12, rx: 6, fill: C.pink }));
      bar.append(el("rect", { x: x(31 + low), y: 30, width: Math.max(1, x(31 + high) - x(31 + low)), height: 4, rx: 2, fill: C.pinkInk, "fill-opacity": ".55" }));
      bar.append(el("circle", { cx: x(23 + d), cy: 32, r: 4, fill: C.pinkInk }));
    }
    input.addEventListener("input", render);
    render();
    /* A one-time hint that the slider moves: it glides from 0 to 1 h when it first comes into view. */
    if ("IntersectionObserver" in window && document.documentElement.dataset.motion !== "off") {
      let touched = false;
      input.addEventListener("pointerdown", () => { touched = true; }, { once: true });
      input.value = 0; render();
      const seen = new IntersectionObserver(entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        seen.disconnect();
        const start = performance.now();
        const step = now => {
          if (touched) return;
          const t = Math.min(1, (now - start) / 1100);
          input.value = String(Math.round((1 - Math.pow(1 - t, 3)) * 4) / 4);
          render();
          if (t < 1) requestAnimationFrame(step);
        };
        setTimeout(() => requestAnimationFrame(step), 350);
      }, { threshold: 0.6 });
      seen.observe(input);
    }
  }

  /* Probe 2 — CS2: three forecasts on one log-loss scale. */
  const cs2 = document.querySelector("[data-probe='cs2']");
  if (cs2) {
    const models = {
      coin: { name: "Coin flip", loss: 0.6931, text: "A 50/50 guess · the line to beat" },
      form: { name: "Team form", loss: 0.6691, text: "Recent form alone" },
      ridge: { name: "Ridge", loss: 0.6641, text: "Our pick · 60.6% accuracy on validation maps" },
    };
    const scale = cs2.querySelector("[data-loss-scale]");
    const text = cs2.querySelector("[data-cs2-text]");
    const x = v => 14 + (v - 0.66) / 0.036 * 292;
    function render(selected) {
      for (const button of cs2.querySelectorAll("[data-model]")) button.setAttribute("aria-pressed", String(button.dataset.model === selected));
      text.textContent = models[selected].text;
      scale.replaceChildren();
      scale.append(el("path", { d: "M14 34H306", stroke: C.ink, "stroke-opacity": ".2", "stroke-width": "6", "stroke-linecap": "round" }));
      for (const v of [0.66, 0.67, 0.68, 0.69]) scale.append(el("text", { x: x(v), y: 64, "text-anchor": "middle", "font-size": "9", fill: C.muted, "font-family": "Hanken Grotesk, sans-serif" }, v.toFixed(2)));
      scale.append(el("text", { x: 14, y: 12, "font-size": "9", fill: C.muted, "font-family": "Hanken Grotesk, sans-serif" }, "better"));
      scale.append(el("text", { x: 306, y: 12, "text-anchor": "end", "font-size": "9", fill: C.muted, "font-family": "Hanken Grotesk, sans-serif" }, "worse"));
      for (const [key, model] of Object.entries(models)) {
        const on = key === selected;
        scale.append(el("circle", { cx: x(model.loss), cy: 34, r: on ? 9 : 5, fill: on ? C.pinkInk : "#fffdfb", stroke: on ? "#fffdfb" : C.ink, "stroke-width": on ? 3 : 1.5 }));
        if (on) scale.append(el("text", { x: x(model.loss), y: 52, "text-anchor": "middle", "font-size": "10", "font-weight": "700", fill: C.ink, "font-family": "Hanken Grotesk, sans-serif" }, model.loss.toFixed(4)));
      }
    }
    cs2.addEventListener("click", event => { const button = event.target.closest("[data-model]"); if (button) render(button.dataset.model); });
    render("ridge");
  }

  /* Probe 3 — CLIP: plain vs clipped scan in the one reported setting. */
  const clip = document.querySelector("[data-probe='clip']");
  if (clip) {
    const bar = clip.querySelector("[data-power-bar]");
    const text = clip.querySelector("[data-clip-text]");
    clip.addEventListener("click", event => {
      const button = event.target.closest("[data-scan]");
      if (!button) return;
      for (const other of clip.querySelectorAll("[data-scan]")) other.setAttribute("aria-pressed", String(other === button));
      const clipped = button.dataset.scan === "clipped";
      bar.style.setProperty("--v", clipped ? "97.7%" : "19.9%");
      text.textContent = clipped ? "97.7% detection power" : "19.9% detection power";
    });
  }

  /* Live demos (字生, PocketSolver), each swapped in for its drawing on request. */
  const openDemos = new Map();
  function closeDemo(host) {
    for (const [box, parts] of openDemos) {
      if (host && box !== host) continue;
      parts.frame.contentWindow?.postMessage({ type: "zisheng:pause" }, "*");
      box.replaceChildren(...parts.original);
      openDemos.delete(box);
    }
  }
  for (const box of document.querySelectorAll("[data-demo-inline]")) {
    box.addEventListener("click", event => {
      if (!event.target.closest("[data-demo-start]") || openDemos.has(box)) return;
      const original = [...box.childNodes];
      const frame = document.createElement("iframe");
      frame.title = box.dataset.demoTitle || "Live demo";
      frame.src = box.dataset.demoSrc;
      frame.style.height = `${Number(box.dataset.demoHeight) || 640}px`;
      if (box.dataset.demoExternal) {
        frame.referrerPolicy = "strict-origin-when-cross-origin";
      }
      const bar = document.createElement("div");
      bar.className = "demo-frame__bar";
      const close = document.createElement("button");
      close.type = "button";
      close.className = "demo-frame__close";
      close.textContent = "Close the demo";
      close.addEventListener("click", () => { closeDemo(box); box.querySelector("[data-demo-start]")?.focus(); });
      bar.append(close);
      if (box.dataset.demoExternal) {
        const out = document.createElement("a");
        out.href = box.dataset.demoExternal;
        out.target = "_blank";
        out.rel = "noopener noreferrer";
        out.textContent = "Open in a new tab";
        bar.append(out);
      }
      box.replaceChildren(frame, bar);
      openDemos.set(box, { frame, original });
      frame.focus();
    });
  }
  window.addEventListener("message", event => {
    if (event.origin !== location.origin || event.data?.type !== "zisheng:height") return;
    for (const { frame } of openDemos.values()) {
      if (event.source !== frame.contentWindow) continue;
      const height = Number(event.data.height);
      if (Number.isFinite(height)) frame.style.height = `${Math.max(420, Math.min(1800, height + 8))}px`;
    }
  });

  /* The "Right now" note: tabs, a jump into the 字生 demo, and a short listen. */
  const note = document.querySelector("[data-note]");
  if (note) {
    const tabs = [...note.querySelectorAll('[role="tab"]')];
    const select = tab => {
      for (const t of tabs) {
        const on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      }
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => select(tab));
      tab.addEventListener("keydown", event => {
        const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
        if (!step) return;
        const next = tabs[(i + step + tabs.length) % tabs.length];
        select(next); next.focus();
      });
    });
    note.querySelector("[data-note-demo]")?.addEventListener("click", () => {
      const box = document.querySelector('[data-project-id="zisheng"] [data-demo-inline]');
      box?.scrollIntoView({ behavior: "smooth", block: "center" });
      box?.querySelector("[data-demo-start]")?.click();
    });
    const listen = note.querySelector("[data-note-play]");
    const track = document.querySelector('[data-track-name="Breath Away"]');
    const audio = track?.querySelector("audio");
    if (listen && audio) {
      listen.addEventListener("click", () => track.querySelector(".track-player__play")?.click());
      const sync = () => { listen.setAttribute("aria-pressed", String(!audio.paused)); listen.textContent = audio.paused ? "Play a bit" : "Pause"; };
      audio.addEventListener("play", sync); audio.addEventListener("pause", sync);
    }
  }

  /* Full-resolution skyline on wide screens, once the preview is showing. */
  const photo = document.querySelector(".hero__photo");
  if (photo?.dataset.full && window.innerWidth > 900 && !navigator.connection?.saveData) {
    const full = new Image();
    full.src = photo.dataset.full;
    (full.decode ? full.decode() : Promise.reject()).then(() => { photo.src = full.src; }).catch(() => {});
  }

  setMode(readMode());
  updateCurrent();

  /* Waveform music players; native audio controls remain without JavaScript. */
  const formatTime = seconds => {
    const whole = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
  };
  for (const player of document.querySelectorAll("[data-track-player]")) {
    const audio = player.querySelector("audio");
    const playButton = player.querySelector(".track-player__play");
    const waveform = player.querySelector(".track-waveform");
    const timeBox = player.querySelector(".track-player__time");
    const current = player.querySelector(".track-player__current");
    const total = player.querySelector(".track-player__time time:last-of-type");
    const status = player.querySelector(".track-player__status");
    if (!audio || !playButton || !waveform || !timeBox || !current || !total) continue;
    const name = player.dataset.trackName || "audio sample";
    const knownDuration = Number(player.dataset.duration) || 0;
    let pendingSeek = null;
    let metadataRequested = false;
    const duration = () => Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : knownDuration;
    function render(seconds = audio.currentTime) {
      const length = duration();
      const position = Math.max(0, Math.min(length, Number.isFinite(seconds) ? seconds : 0));
      waveform.style.setProperty("--played", `${length > 0 ? position / length * 100 : 0}%`);
      waveform.max = String(length);
      waveform.value = String(position);
      waveform.setAttribute("aria-valuetext", `${formatTime(position)} of ${formatTime(length)}`);
      current.textContent = formatTime(position);
      current.dateTime = `PT${Math.floor(position)}S`;
      total.textContent = formatTime(length);
    }
    function seek(seconds) {
      const target = Math.max(0, Math.min(duration(), seconds));
      pendingSeek = target;
      render(target);
      if (audio.readyState >= 1 && Number.isFinite(audio.duration)) { audio.currentTime = Math.min(target, audio.duration); pendingSeek = null; }
      else if (!metadataRequested) { metadataRequested = true; audio.load(); }
    }
    const setPlaying = playing => {
      playButton.setAttribute("aria-pressed", String(playing));
      playButton.setAttribute("aria-label", `${playing ? "Pause" : "Play"} ${name}`);
    };
    const fail = message => { if (status) { status.textContent = message; status.hidden = false; } };
    playButton.hidden = waveform.hidden = timeBox.hidden = false;
    player.classList.add("track-player--enhanced");
    audio.controls = false;
    audio.setAttribute("aria-hidden", "true");
    audio.tabIndex = -1;
    render(0);
    playButton.addEventListener("click", async () => {
      if (!audio.paused) return audio.pause();
      for (const other of document.querySelectorAll("[data-track-player] audio")) if (other !== audio) other.pause();
      if (status) status.hidden = true;
      try { await audio.play(); } catch { fail(`“${name}” could not be played. Try again in a moment.`); }
    });
    audio.addEventListener("play", () => setPlaying(true));
    audio.addEventListener("pause", () => setPlaying(false));
    audio.addEventListener("ended", () => setPlaying(false));
    audio.addEventListener("timeupdate", () => render());
    audio.addEventListener("durationchange", () => render(pendingSeek ?? audio.currentTime));
    audio.addEventListener("loadedmetadata", () => {
      metadataRequested = false;
      if (pendingSeek !== null) { audio.currentTime = Math.min(pendingSeek, audio.duration); pendingSeek = null; }
      render();
    });
    audio.addEventListener("error", () => { metadataRequested = false; fail(`“${name}” could not be loaded. Please try again later.`); });
    waveform.addEventListener("input", () => seek(Number(waveform.value)));
    document.addEventListener("rainpiao:modechange", () => { if (body.dataset.mode === "accessible") audio.pause(); });
  }
})();
