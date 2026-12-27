import { useSyncExternalStore } from "react";

// Light/dark theme. public/theme.js picks the first value before paint; this
// module owns it afterwards. Components style themselves with CSS variables, so
// only canvas charts (which can't read them) need to subscribe.

const listeners = new Set();
const current = () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

const device = window.matchMedia("(prefers-color-scheme: dark)");

let choice = "dark";
try {
  const saved = localStorage.getItem("dp-theme");
  if (saved === "light" || saved === "system") choice = saved;
} catch {
  /* storage blocked: dark, as public/theme.js decided */
}

function apply() {
  const dark = choice === "system" ? device.matches : choice === "dark";
  const show = () => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.querySelector('meta[name="theme-color"]').content = dark ? "#04141C" : "#E9F3F8";
    listeners.forEach((fn) => fn());
  };
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // A soft fade. Not in Safari: its engine crashed when this ran with Settings open over
  // the water. `chrome` is on the window only in Chrome and browsers built on it.
  if (window.chrome && document.startViewTransition && !still) document.startViewTransition(show);
  else show();
}
// With "system" chosen, follow the device when it changes, at sunset for example.
device.addEventListener("change", () => choice === "system" && apply());

/** "light", "dark" or "system". */
export function setTheme(next) {
  choice = next;
  try {
    localStorage.setItem("dp-theme", next);
  } catch {
    /* storage blocked: the choice lasts for this visit */
  }
  apply();
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** What the person chose; useTheme() is what that comes to right now. */
export const useThemeChoice = () => useSyncExternalStore(subscribe, () => choice);
export const useTheme = () => useSyncExternalStore(subscribe, current);

// Series colours, in fixed order. Both sets were checked for contrast against
// their panel and for separation under colour-vision deficiency. The same place in
// both lists is the same hue, so a picture saved in dark mode can use the light one.
const CHART = {
  light: {
    series: ["#0F68A2", "#D9560D", "#12958A", "#A97800", "#8B4FC6", "#3C8A3F", "#5A63D8", "#C2356B"],
    main: "#0F68A2", // one series on its own: the water blue
    fill: "rgba(15,104,162,0.10)",
    muted: "#929DA3",
    down: "#D9560D",
    text: "#5C686F",
    grid: "rgba(13,20,24,0.07)",
    tip: "#0D1418",
    tipText: "#FFFFFF",
  },
  dark: {
    series: ["#1E9FE0", "#EE6A5B", "#1FA79A", "#C08A1E", "#B06BD6", "#2E9E5B", "#7C86E8", "#E0609A"],
    main: "#22B8FB",
    fill: "rgba(34,184,251,0.12)",
    muted: "#6C777D",
    down: "#EE6A5B",
    text: "#929DA3",
    grid: "rgba(255,255,255,0.07)",
    tip: "#FAFBFB",
    tipText: "#0C0F11",
  },
};

export const chartColors = (theme) => CHART[theme];

/** The light colour that stands for a dark one; saved pictures are always white. */
const ON_WHITE = new Map([
  ...CHART.dark.series.map((c, i) => [c, CHART.light.series[i]]),
  ...["main", "fill", "muted", "down"].map((k) => [CHART.dark[k], CHART.light[k]]),
]);
export const onWhite = (color) =>
  Array.isArray(color) ? color.map(onWhite) : ON_WHITE.get(color) ?? color;

/** Chart.js options shared by every on-screen axis chart. */
export function axisOptions(theme, { horizontal = false, legend = false, wholeNumbers = false } = {}) {
  const c = CHART[theme];
  const font = { family: '"Geist Variable", sans-serif', size: 12 };
  const value = { beginAtZero: true, ticks: { color: c.text, font, maxTicksLimit: 6, precision: wholeNumbers ? 0 : undefined }, grid: { color: c.grid }, border: { display: false } };
  const category = {
    ticks: { color: c.text, font, maxRotation: 0, autoSkipPadding: 24, autoSkip: !horizontal },
    grid: { display: false },
    border: { color: c.grid },
  };
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    indexAxis: horizontal ? "y" : "x",
    interaction: { mode: "index", intersect: false, axis: horizontal ? "y" : "x" },
    plugins: {
      legend: {
        display: legend,
        position: "top",
        align: "start",
        labels: { color: c.text, font, boxWidth: 10, boxHeight: 10, useBorderRadius: true, borderRadius: 2 },
      },
      tooltip: { backgroundColor: c.tip, titleColor: c.tipText, bodyColor: c.tipText, titleFont: font, bodyFont: font, padding: 12, cornerRadius: 12, boxPadding: 4 },
    },
    scales: horizontal ? { x: value, y: category } : { x: category, y: value },
  };
}
