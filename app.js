import { ANIMATION } from "./animation-config.js";
import { createTreatment, createTreatmentMarkup } from "./treatment.js";
import { createAndroidMarkup, createAndroidPair } from "./android.js";

function applyCssVars() {
  const root = document.documentElement;
  root.style.setProperty("--menu-ms", `${ANIMATION.menuMs}ms`);
  root.style.setProperty("--content-ms", `${ANIMATION.contentMs}ms`);
  root.style.setProperty("--menu-close-ms", `${ANIMATION.menuCloseMs}ms`);
  root.style.setProperty("--content-close-ms", `${ANIMATION.contentCloseMs}ms`);
  root.style.setProperty("--content-slide", `${ANIMATION.contentSlidePx}px`);
  root.style.setProperty("--bg-ms", `${ANIMATION.backgroundMs}ms`);
  root.style.setProperty("--ease", ANIMATION.easing);
  root.style.setProperty("--stripe-ms", `${ANIMATION.stripeScrollMs}ms`);
}

/** @type {Map<string, { reset: () => void, destroy?: () => void, onActivate?: () => void }[]>} */
const tabControllers = new Map();

function compareItem(id, label) {
  return `
    <div class="compare-item">
      <span class="compare-label">${label}</span>
      ${createTreatmentMarkup(id, label)}
    </div>
  `;
}

function mountSideBySide(panel) {
  panel.innerHTML = `
    <div class="prototype">
      <main class="stage stage-compare">
        ${compareItem("treatment-a", "Treatment A — Barber Pole")}
        ${compareItem("treatment-b", "Treatment B — Progress Bar")}
        ${compareItem("treatment-c", "Treatment C — Inline Countdown")}
        ${compareItem("treatment-d", "Treatment D — Circular Progress")}
      </main>
    </div>
  `;

  const controllers = [
    createTreatment(panel.querySelector("#treatment-a"), "A"),
    createTreatment(panel.querySelector("#treatment-b"), "B"),
    createTreatment(panel.querySelector("#treatment-c"), "C"),
    createTreatment(panel.querySelector("#treatment-d"), "D"),
  ];
  tabControllers.set("compare", controllers);
}

function exploreItem(id, title, blurb) {
  return `
    <div class="compare-item explore-item">
      <div class="explore-meta">
        <span class="compare-label">${title}</span>
        <p class="explore-blurb">${blurb}</p>
      </div>
      ${createTreatmentMarkup(id, title)}
    </div>
  `;
}

function mountExplorations(panel) {
  panel.innerHTML = `
    <div class="prototype">
      <p class="explore-intro">
        How might we show how long the PC stays visible to everyone?
      </p>
      <main class="stage stage-compare stage-explore">
        ${exploreItem(
          "explore-e",
          "Exact clock",
          "Minutes:seconds as the primary signal, with motion that shows the system is still active.",
        )}
      </main>
    </div>
  `;

  const controllers = [
    createTreatment(panel.querySelector("#explore-e"), "E"),
  ];
  tabControllers.set("explore", controllers);
}

/**
 * @param {HTMLElement} panel
 * @param {"A" | "B" | "C" | "D" | "E" | "F"} treatment
 * @param {string} tabId
 * @param {string} title
 */
function mountMultiDevice(panel, treatment, tabId, title) {
  const pcId = `md-${treatment.toLowerCase()}-pc`;
  const selfId = `md-${treatment.toLowerCase()}-self`;
  const otherId = `md-${treatment.toLowerCase()}-other`;

  panel.innerHTML = `
    <div class="prototype">
      <main class="stage stage-multi">
        <div class="multi-pc">
          ${createTreatmentMarkup(pcId, title)}
        </div>
        <div class="multi-phones">
          ${createAndroidMarkup("self", selfId)}
          ${createAndroidMarkup("other", otherId)}
        </div>
      </main>
    </div>
  `;

  const phones = createAndroidPair(
    panel.querySelector(`#${selfId}`),
    panel.querySelector(`#${otherId}`),
  );

  const pcRoot = panel.querySelector(`#${pcId}`);
  const pc = createTreatment(pcRoot, treatment, {
    onPhaseChange(phase) {
      phones.syncFromPhase(phase);
    },
  });

  // Android frames ~20% taller than the PC panel
  const ANDROID_SCALE = 1.2;
  const frames = panel.querySelectorAll(".android-frame");
  const syncPhoneHeight = () => {
    const h = pcRoot.getBoundingClientRect().height * ANDROID_SCALE;
    if (h <= 0) return;
    frames.forEach((frame) => {
      frame.style.height = `${h}px`;
      frame.style.width = `${(h * 412) / 919}px`;
    });
  };
  const heightRo = new ResizeObserver(syncPhoneHeight);
  heightRo.observe(pcRoot);
  syncPhoneHeight();

  tabControllers.set(tabId, [
    {
      reset() {
        pc.reset();
        phones.reset();
      },
      onActivate() {
        requestAnimationFrame(syncPhoneHeight);
      },
      destroy() {
        heightRo.disconnect();
        pc.destroy();
        phones.destroy();
      },
    },
  ]);
}

function resetActiveTab() {
  const active = document.querySelector(".tab-panel.is-active");
  const tabId = active?.dataset.tab;
  if (!tabId) return;
  tabControllers.get(tabId)?.forEach((c) => c.reset());
}

function setActiveTab(tabId) {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    const on = btn.dataset.tab === tabId;
    btn.classList.toggle("is-active", on);
    btn.setAttribute("aria-selected", String(on));
  });

  document.querySelectorAll(".tab-panel").forEach((panel) => {
    const on = panel.dataset.tab === tabId;
    panel.classList.toggle("is-active", on);
    panel.hidden = !on;
  });

  tabControllers.get(tabId)?.forEach((c) => c.onActivate?.());
}

function initTabs() {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      setActiveTab(btn.dataset.tab);
    });
  });
}

applyCssVars();

mountSideBySide(document.getElementById("panel-compare"));
mountExplorations(document.getElementById("panel-explore"));
mountMultiDevice(
  document.getElementById("panel-multi-a"),
  "A",
  "multi-a",
  "Treatment A — Barber Pole",
);
mountMultiDevice(
  document.getElementById("panel-multi-b"),
  "B",
  "multi-b",
  "Treatment B — Progress Bar",
);

initTabs();
setActiveTab("compare");

document.getElementById("reset-btn")?.addEventListener("click", () => {
  resetActiveTab();
});
