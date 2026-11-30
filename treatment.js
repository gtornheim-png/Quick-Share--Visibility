import { ANIMATION, TIMER, LAYOUT, COPY } from "./animation-config.js";

/** @typedef {"off" | "allow" | "active"} Phase */
/** @typedef {"A" | "B" | "C" | "D" | "E" | "G"} TreatmentId */

const DURATION_MS = TIMER.durationSec * 1000;
/** Circular progress ring geometry (24×24 viewBox) */
const CIRCLE_R = 10;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_R;

/**
 * Shared PC treatment markup — single source of truth for DOM structure.
 * @param {string} id
 * @param {string} ariaLabel
 */
export function createTreatmentMarkup(id, ariaLabel) {
  return `
<section class="treatment" id="${id}" aria-label="${ariaLabel}">
  <div class="panel-scale">
    <div class="bg-stack">
      <img
        class="bg bg-off"
        src="./assets/background-off.png"
        width="666"
        height="501"
        alt=""
        draggable="false"
      />
      <img
        class="bg bg-on"
        src="./assets/background-on.png"
        width="666"
        height="501"
        alt=""
        draggable="false"
      />
    </div>

    <button
      type="button"
      class="status-hit"
      aria-label="Toggle NearSense menu"
    ></button>

    <div class="menu" data-open="true" role="dialog" aria-label="NearSense">
      <div class="menu-row">
        <p class="menu-row-label">NearSense</p>
        <button type="button" class="toggle" aria-pressed="false" aria-label="NearSense power">
          <img src="./assets/toggle-off.svg" alt="" width="40" height="24" />
        </button>
      </div>
      <div class="menu-body is-collapsed">
        <div class="menu-body-clip">
          <div class="menu-body-inner">
            <hr class="menu-divider" />
            <div class="menu-title"></div>
            <div class="menu-action"></div>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>`;
}

function formatTreatmentA(remainingMs) {
  const sec = Math.max(0, Math.ceil(remainingMs / 1000));
  if (sec >= 60) {
    const mins = Math.ceil(sec / 60);
    return `${mins} minute${mins === 1 ? "" : "s"} left`;
  }
  return `${sec} second${sec === 1 ? "" : "s"} left`;
}

function formatTreatmentB(remainingMs) {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const clock = `${mins}:${String(secs).padStart(2, "0")}`;
  return {
    prefix: "Your PC will be visible to any device for another ",
    emph: `${clock} minutes`,
  };
}

function formatClock(remainingMs) {
  const sec = Math.max(0, Math.ceil(remainingMs / 1000));
  if (sec >= 60) {
    const mins = Math.ceil(sec / 60);
    return `${mins} minute${mins === 1 ? "" : "s"}`;
  }
  return `${sec} second${sec === 1 ? "" : "s"}`;
}

/**
 * Interactive PC NearSense treatment controller.
 * @param {HTMLElement} root
 * @param {TreatmentId} treatment
 * @param {{ onPhaseChange?: (phase: Phase) => void, initialPhase?: Phase }} [options]
 */
export function createTreatment(root, treatment, options = {}) {
  const { onPhaseChange, initialPhase = "off" } = options;
  const statusHit = root.querySelector(".status-hit");
  const menu = root.querySelector(".menu");
  const toggleBtn = root.querySelector(".toggle");
  const toggleImg = root.querySelector(".toggle img");
  const body = root.querySelector(".menu-body");
  const titleEl = root.querySelector(".menu-title");
  const actionEl = root.querySelector(".menu-action");

  /** @type {{ phase: Phase, menuOpen: boolean, remainingMs: number, raf: number | null, lastTs: number | null }} */
  const state = {
    phase: "off",
    menuOpen: true,
    remainingMs: DURATION_MS,
    raf: null,
    lastTs: null,
  };

  function notifyPhase() {
    onPhaseChange?.(state.phase);
  }

  function setOnBackground(on) {
    root.classList.toggle("is-on", on);
  }

  function setToggleVisual(on) {
    toggleImg.src = on ? "./assets/toggle-on.svg" : "./assets/toggle-off.svg";
    toggleImg.alt = on ? "NearSense on" : "NearSense off";
    toggleBtn.setAttribute("aria-pressed", String(on));
  }

  function setMenuOpen(open) {
    state.menuOpen = open;
    menu.dataset.open = String(open);
  }

  function stopTimer() {
    if (state.raf != null) {
      cancelAnimationFrame(state.raf);
      state.raf = null;
    }
    state.lastTs = null;
  }

  function updateActiveContent() {
    const progress = Math.max(0, Math.min(1, state.remainingMs / DURATION_MS));

    // A = Barber Pole, B = Progress Bar
    if (treatment === "A" || treatment === "B") {
      const fill = actionEl.querySelector(".progress-fill");
      const label = actionEl.querySelector(".progress-label");
      const wrap = actionEl.querySelector(".progress-wrap");
      if (fill) fill.style.width = `${progress * 100}%`;
      if (label) label.textContent = formatTreatmentA(state.remainingMs);
      if (wrap) wrap.setAttribute("aria-valuenow", String(Math.round(progress * 100)));
      return;
    }

    // D = Circular Progress
    if (treatment === "D") {
      const arc = actionEl.querySelector(".circle-arc");
      const label = actionEl.querySelector(".circle-timer-label");
      const wrap = actionEl.querySelector(".circle-timer");
      if (arc) {
        arc.style.strokeDasharray = `${CIRCLE_CIRCUMFERENCE}`;
        arc.style.strokeDashoffset = `${CIRCLE_CIRCUMFERENCE * (1 - progress)}`;
      }
      if (label) label.textContent = formatTreatmentA(state.remainingMs);
      if (wrap) wrap.setAttribute("aria-valuenow", String(Math.round(progress * 100)));
      return;
    }

    // E = Exact clock + indeterminate loader
    if (treatment === "E") {
      const timeEl = actionEl.querySelector(".clock-timer-time");
      if (timeEl) timeEl.textContent = formatClock(state.remainingMs);
      return;
    }

    // G = Underline countdown (determinate thin bar)
    if (treatment === "G") {
      const fill = actionEl.querySelector(".underline-timer-fill");
      const label = actionEl.querySelector(".underline-timer-label");
      const wrap = actionEl.querySelector(".underline-timer");
      if (fill) fill.style.width = `${progress * 100}%`;
      if (label) label.textContent = formatTreatmentA(state.remainingMs);
      if (wrap) wrap.setAttribute("aria-valuenow", String(Math.round(progress * 100)));
      return;
    }

    // C = Inline Countdown
    const emph = titleEl.querySelector(".time-emph");
    if (emph) emph.textContent = formatTreatmentB(state.remainingMs).emph;
  }

  function renderActiveContent() {
    const progress = Math.max(0, Math.min(1, state.remainingMs / DURATION_MS));

    if (treatment === "A" || treatment === "B") {
      const isSolid = treatment === "B";
      titleEl.innerHTML = `
        <h2>Visible to everyone</h2>
        <p>Make your PC visible to any nearby device for 10 minutes</p>
      `;
      actionEl.innerHTML = `
        <div class="progress-wrap${isSolid ? " progress-solid" : ""}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(progress * 100)}">
          <div class="progress-fill" style="width:${progress * 100}%">
            ${isSolid ? "" : '<div class="progress-stripes" aria-hidden="true"></div>'}
          </div>
          <span class="progress-label">${formatTreatmentA(state.remainingMs)}</span>
          <button type="button" class="progress-stop" aria-label="Stop NearSense">
            <img src="./assets/stop.svg" alt="" />
          </button>
        </div>
      `;
      actionEl.querySelector(".progress-stop")?.addEventListener("click", (e) => {
        e.stopPropagation();
        goAllow();
      });
      return;
    }

    if (treatment === "D") {
      const dashOffset = CIRCLE_CIRCUMFERENCE * (1 - progress);
      titleEl.innerHTML = `
        <h2>Visible to everyone</h2>
        <p>Make your PC visible to any nearby device for 10 minutes</p>
      `;
      actionEl.innerHTML = `
        <div class="circle-timer" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(progress * 100)}">
          <span class="circle-timer-label">${formatTreatmentA(state.remainingMs)}</span>
          <button type="button" class="circle-timer-stop" aria-label="Stop NearSense">
            <svg class="circle-timer-ring" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
              <circle
                class="circle-arc"
                cx="12"
                cy="12"
                r="${CIRCLE_R}"
                fill="none"
                stroke="white"
                stroke-width="2"
                stroke-linecap="round"
                transform="rotate(-90 12 12)"
                style="stroke-dasharray:${CIRCLE_CIRCUMFERENCE};stroke-dashoffset:${dashOffset}"
              />
            </svg>
            <img class="circle-timer-icon" src="./assets/circle-stop.svg" alt="" width="10" height="10" />
          </button>
        </div>
      `;
      actionEl.querySelector(".circle-timer-stop")?.addEventListener("click", (e) => {
        e.stopPropagation();
        goAllow();
      });
      return;
    }

    if (treatment === "E") {
      titleEl.innerHTML = `
        <h2>Visible to everyone</h2>
        <p>Make your PC visible to any nearby device for 10 minutes</p>
      `;
      actionEl.innerHTML = `
        <div class="clock-timer" role="status" aria-live="polite">
          <div class="clock-timer-readout">
            <span class="clock-timer-time">${formatClock(state.remainingMs)}</span>
            <span class="clock-timer-suffix">left</span>
          </div>
          <div class="clock-timer-track" aria-hidden="true">
            <div class="clock-timer-indeterminate"></div>
          </div>
          <button type="button" class="clock-timer-stop" aria-label="Stop NearSense">
            <img src="./assets/stop.svg" alt="" />
          </button>
        </div>
      `;
      actionEl.querySelector(".clock-timer-stop")?.addEventListener("click", (e) => {
        e.stopPropagation();
        goAllow();
      });
      return;
    }

    if (treatment === "G") {
      titleEl.innerHTML = `
        <h2>Visible to everyone</h2>
        <p>Make your PC visible to any nearby device for 10 minutes</p>
      `;
      actionEl.innerHTML = `
        <div class="underline-timer" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(progress * 100)}">
          <span class="underline-timer-label">${formatTreatmentA(state.remainingMs)}</span>
          <div class="underline-timer-track" aria-hidden="true">
            <div class="underline-timer-fill" style="width:${progress * 100}%"></div>
          </div>
          <button type="button" class="underline-timer-stop" aria-label="Stop NearSense">
            <img src="./assets/stop.svg" alt="" />
          </button>
        </div>
      `;
      actionEl.querySelector(".underline-timer-stop")?.addEventListener("click", (e) => {
        e.stopPropagation();
        goAllow();
      });
      return;
    }

    // C = Inline Countdown
    const b = formatTreatmentB(state.remainingMs);
    titleEl.innerHTML = `
      <h2>Visible to everyone</h2>
      <p>${b.prefix}<span class="time-emph">${b.emph}</span></p>
    `;
    actionEl.replaceChildren();
    const stopBtn = document.createElement("button");
    stopBtn.type = "button";
    stopBtn.className = "btn btn-dark stop-btn";
    stopBtn.textContent = COPY.treatmentBStopLabel;
    stopBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      goAllow();
    });
    actionEl.appendChild(stopBtn);
  }

  function renderAllowContent() {
    titleEl.innerHTML = `
      <h2>Visible to everyone</h2>
      <p>Make your PC visible to any nearby device for 10 minutes</p>
    `;
    actionEl.innerHTML = `
      <button type="button" class="btn btn-primary allow-btn">Allow for 10 minutes</button>
    `;
    actionEl.querySelector(".allow-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      goActive();
    });
  }

  let hideTimer = null;

  function playContentReveal() {
    if (hideTimer != null) {
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }
    body.classList.remove("is-closing");
    const expand = body.classList.contains("is-collapsed");
    body.classList.add("is-revealing");
    if (expand) body.classList.remove("is-collapsed");
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        body.classList.remove("is-revealing");
      });
    });
  }

  function playContentHide() {
    if (hideTimer != null) {
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }
    body.classList.add("is-closing");
    body.classList.add("is-revealing");
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        body.classList.add("is-collapsed");
      });
    });
    const doneMs = Math.max(ANIMATION.contentCloseMs, ANIMATION.menuCloseMs);
    hideTimer = window.setTimeout(() => {
      hideTimer = null;
      if (state.phase !== "off") return;
      titleEl.innerHTML = "";
      actionEl.replaceChildren();
    }, doneMs);
  }

  function renderPhase() {
    if (state.phase === "off") {
      setOnBackground(false);
      setToggleVisual(false);
      playContentHide();
      notifyPhase();
      return;
    }

    setOnBackground(true);
    setToggleVisual(true);

    if (state.phase === "allow") {
      renderAllowContent();
    } else {
      renderActiveContent();
    }

    playContentReveal();
    notifyPhase();
  }

  function tick(ts) {
    if (state.lastTs == null) state.lastTs = ts;
    // C (inline) runs real-time; A/B/D/E use accelerated demo speed
    const speed = treatment === "C" ? TIMER.demoSpeedB : TIMER.demoSpeedA;
    const dt = (ts - state.lastTs) * speed;
    state.lastTs = ts;
    state.remainingMs = Math.max(0, state.remainingMs - dt);

    if (state.phase === "active") {
      updateActiveContent();
    }

    if (state.remainingMs <= 0) {
      stopTimer();
      state.phase = "allow";
      state.remainingMs = DURATION_MS;
      renderPhase();
      return;
    }

    state.raf = requestAnimationFrame(tick);
  }

  function goOff() {
    stopTimer();
    state.phase = "off";
    state.remainingMs = DURATION_MS;
    setMenuOpen(true);
    renderPhase();
  }

  function goAllow() {
    stopTimer();
    state.phase = "allow";
    state.remainingMs = DURATION_MS;
    setMenuOpen(true);
    renderPhase();
  }

  function goActive() {
    state.phase = "active";
    state.remainingMs = DURATION_MS;
    setMenuOpen(true);
    renderPhase();
    stopTimer();
    state.raf = requestAnimationFrame(tick);
  }

  function onToggle() {
    if (state.phase === "off") {
      goAllow();
    } else {
      goOff();
    }
  }

  function onStatus() {
    setMenuOpen(!state.menuOpen);
  }

  statusHit.addEventListener("click", (e) => {
    e.stopPropagation();
    onStatus();
  });

  toggleBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    onToggle();
  });

  function scalePanel() {
    const scaleEl = root.querySelector(".panel-scale");
    const w = root.clientWidth;
    const s = w / LAYOUT.panelWidth;
    scaleEl.style.transform = `scale(${s})`;
  }

  const ro = new ResizeObserver(scalePanel);
  ro.observe(root);
  scalePanel();

  setMenuOpen(true);
  if (initialPhase === "allow") {
    goAllow();
  } else if (initialPhase === "active") {
    goActive();
  } else {
    renderPhase();
  }

  return {
    reset() {
      if (initialPhase === "allow") goAllow();
      else if (initialPhase === "active") goActive();
      else goOff();
    },
    getPhase: () => state.phase,
    destroy() {
      stopTimer();
      if (hideTimer != null) window.clearTimeout(hideTimer);
      ro.disconnect();
    },
  };
}
