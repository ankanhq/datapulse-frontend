import { useSyncExternalStore } from "react";

// Light/dark theme. public/theme.js picks the first value before paint; this
// module owns it afterwards. Components style themselves with CSS variables, so
// only canvas charts (which can't read them) need to subscribe.

const listeners = new Set();
const current = () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

export function toggleTheme() {
  const next = current() === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem("dp-theme", next);
  } catch {
    /* storage blocked: the choice lasts for this visit */
  }
  listeners.forEach((fn) => fn());
}

export function useTheme() {
  return useSyncExternalStore((fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, current);
}

// Series colours, in fixed order: ink first, colour only when there are several.
// Both sets were checked for contrast against
// their panel and for separation under colour-vision deficiency. The same place in
// both lists is the same hue, so a picture saved in dark mode can use the light one.
const CHART = {
  light: {
    series: ["#0D1418", "#D9560D", "#12958A", "#A97800", "#8B4FC6", "#3C8A3F", "#5A63D8", "#C2356B"],
    main: "#0D1418", // one series on its own
    fill: "rgba(13,20,24,0.07)",
    muted: "#929DA3",
    down: "#929DA3",
    text: "#5C686F",
    grid: "rgba(13,20,24,0.07)",
    tip: "#0D1418",
    tipText: "#FFFFFF",
  },
  dark: {
    series: ["#E8ECEE", "#EE6A5B", "#1FA79A", "#C08A1E", "#B06BD6", "#2E9E5B", "#7C86E8", "#E0609A"],
    main: "#E8ECEE",
    fill: "rgba(255,255,255,0.08)",
    muted: "#6C777D",
    down: "#6C777D",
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
