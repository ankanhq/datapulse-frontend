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

// Series colours, in fixed order. Both sets were checked for contrast against
// their panel and for separation under colour-vision deficiency.
const CHART = {
  light: {
    series: ["#0B7A57", "#2A6FD6", "#D9730D", "#8B4FC6", "#C2356B", "#B08900", "#1B93A6", "#D1453B"],
    fill: "rgba(11,122,87,0.10)",
    muted: "#8D9993",
    down: "#D9730D",
    text: "#43666F",
    grid: "rgba(4,32,43,0.07)",
    tip: "#04202B",
    tipText: "#FFFFFF",
  },
  dark: {
    series: ["#12A594", "#EE6A5B", "#4C8DEB", "#C08A1E", "#B06BD6", "#2E9E5B", "#7C86E8", "#E0609A"],
    fill: "rgba(92,225,208,0.14)",
    muted: "#5E7E88",
    down: "#EE6A5B",
    text: "#8FAEB4",
    grid: "rgba(190,240,240,0.07)",
    tip: "#F2FBFA",
    tipText: "#051620",
  },
};

export const chartColors = (theme) => CHART[theme];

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
