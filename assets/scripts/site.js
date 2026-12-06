(() => {
  const root = document.documentElement;
  const body = document.body;
  const toggle = document.querySelector(".mode-toggle");
  const nav = document.querySelector(".site-nav");
  const detailStates = new Map();

  /* Full-resolution sky fades in over the lightweight preview. */
  const sky = document.querySelector(".sky__image");
  if (sky) {
    const show = () => sky.classList.add("is-loaded");
    if (sky.complete && sky.naturalWidth > 0) show();
    else sky.addEventListener("load", () => (sky.decode ? sky.decode() : Promise.resolve()).catch(() => {}).finally(show), { once: true });
  }

  /* Opening intro: pure CSS, so it never blocks the page; any input skips it. */
  if (root.dataset.intro === "play") {
    const inputs = ["keydown", "wheel", "pointerdown", "touchstart"];
    const finish = (skipped = true) => {
      if (root.dataset.intro !== "play") return;
      for (const type of inputs) window.removeEventListener(type, skip);
      if (!skipped) { root.dataset.intro = "done"; return; }
      root.dataset.intro = "skip";
      setTimeout(() => { if (root.dataset.intro === "skip") root.dataset.intro = "done"; }, 400);
    };
    const skip = () => finish(true);
    for (const type of inputs) window.addEventListener(type, skip, { passive: true });
    document.querySelector(".intro")?.addEventListener("animationend", event => { if (event.animationName === "intro-out") finish(false); });
  }

  /* Immersive / Reading mode, shared with the project pages. */
  function readMode() {
    try { return localStorage.getItem("rainpiao-mode") === "accessible" ? "accessible" : "animated"; }
    catch { return "animated"; }
  }
  function setMode(mode, persist = false) {
    const accessible = mode === "accessible";
    root.dataset.mode = body.dataset.mode = accessible ? "accessible" : "animated";
    if (accessible && root.dataset.intro === "play") root.dataset.intro = "done";
    toggle.setAttribute("aria-checked", String(accessible));
    toggle.setAttribute("aria-label", `Switch to ${accessible ? "Immersive" : "Reading"} mode`);
    for (const details of document.querySelectorAll(".skill-group, .coursework")) {
      if (accessible) {
        if (!detailStates.has(details)) detailStates.set(details, details.open);
        details.open = true;
      } else if (detailStates.has(details)) {
        details.open = detailStates.get(details);
        detailStates.delete(details);
      }
    }
    document.dispatchEvent(new CustomEvent("rainpiao:modechange", { detail: { mode: body.dataset.mode } }));
    if (persist) {
      try { localStorage.setItem("rainpiao-mode", root.dataset.mode); }
      catch { /* The switch still works for this visit. */ }
    }
  }
  setMode(readMode());
  toggle.hidden = false;
  toggle.addEventListener("click", () => setMode(body.dataset.mode === "accessible" ? "animated" : "accessible", true));

  /* Navigation state. */
  const onScroll = () => nav.dataset.scrolled = String(window.scrollY > 40);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* Mark the section under a reading line a quarter of the way down the viewport. */
  const trackers = [".site-nav__links a[href^='#']", ".work-index a[href^='#']"].map(selector =>
    [...document.querySelectorAll(selector)].map(link => ({ link, section: document.querySelector(link.getAttribute("href")) })).filter(item => item.section));
  let frame = 0;
  function updateCurrent() {
    frame = 0;
    const line = window.innerHeight * 0.28;
    for (const items of trackers) {
      let active = null;
      for (const item of items) {
        if (item.section.hidden || !item.section.offsetParent) continue;
        const { top, bottom } = item.section.getBoundingClientRect();
        if (top <= line && bottom > line) active = item;
      }
      for (const item of items) {
        if (item === active) item.link.setAttribute("aria-current", "location");
        else item.link.removeAttribute("aria-current");
      }
    }
  }
  const scheduleCurrent = () => { if (!frame) frame = requestAnimationFrame(updateCurrent); };
  updateCurrent();
  window.addEventListener("scroll", scheduleCurrent, { passive: true });
  window.addEventListener("resize", scheduleCurrent, { passive: true });
  document.addEventListener("rainpiao:modechange", scheduleCurrent);

  /* Employment stays hidden until real entries exist in #employment-data. */
  const employment = document.querySelector("#employment");
  const employmentList = document.querySelector("[data-employment-list]");
  const employmentTemplate = document.querySelector("#employment-entry-template");
  try {
    const entries = JSON.parse(document.querySelector("#employment-data")?.textContent || "[]");
    if (employment && employmentList && employmentTemplate && Array.isArray(entries)) {
      const valid = entries.filter(entry => entry && typeof entry.role === "string" && entry.role.trim() && typeof entry.organization === "string" && entry.organization.trim() && typeof entry.period === "string");
      valid.sort((a, b) => String(b.startDate || "").localeCompare(String(a.startDate || "")));
      for (const entry of valid) {
        const fragment = employmentTemplate.content.cloneNode(true);
        fragment.querySelector("[data-employment-role]").textContent = entry.role;
        fragment.querySelector("[data-employment-organization]").textContent = entry.organization;
        const date = fragment.querySelector("[data-employment-date]");
        date.textContent = entry.period;
        if (/^\d{4}-\d{2}(-\d{2})?$/.test(entry.startDate || "")) date.dateTime = entry.startDate;
        const highlights = fragment.querySelector("[data-employment-highlights]");
        for (const line of Array.isArray(entry.highlights) ? entry.highlights : []) {
          if (typeof line !== "string") continue;
          const item = document.createElement("li");
          item.textContent = line;
          highlights.append(item);
        }
        if (!highlights.childElementCount) highlights.remove();
        if (entry.url) {
          try {
            const url = new URL(entry.url);
            if (["https:", "http:"].includes(url.protocol)) {
              const link = fragment.querySelector("[data-employment-link]");
              link.href = url.href;
              link.hidden = false;
            }
          } catch { /* An invalid optional link does not hide the role. */ }
        }
        employmentList.append(fragment);
      }
      if (employmentList.childElementCount) {
        employment.hidden = false;
        document.querySelector("[data-employment-nav]").hidden = false;
      }
    }
  } catch { /* Projects do not depend on the optional employment data. */ }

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
      if (audio.readyState >= 1 && Number.isFinite(audio.duration)) {
        audio.currentTime = Math.min(target, audio.duration);
        pendingSeek = null;
      } else if (!metadataRequested) {
        metadataRequested = true;
        audio.load();
      }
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
      try { await audio.play(); }
      catch { fail(`“${name}” could not be played. Try again in a moment.`); }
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
  }
})();
