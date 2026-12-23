/** @type {import('tailwindcss').Config} */

// Every colour below is a CSS variable defined in src/index.css, once for the
// light theme and once for the dark one. The numbers are ROLES, not lightness:
//
//   slate-950 page · 900 panel · 800 hairline / control fill · 700 control border
//   slate-500 quiet text · 400 secondary text · 200 body · 50 strongest ink
//   100–300 of any status colour = text · 500 = mark · 900/950 = tinted panel
//
// So `bg-slate-900 text-slate-100` is a white panel with dark ink in light mode
// and the reverse in dark mode, with no `dark:` variants in the components.
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const scale = (name, steps) => Object.fromEntries(steps.map((s) => [s, v(`${name}-${s}`)]));

const STATUS_STEPS = [100, 200, 300, 400, 500, 600, 700, 900, 950];
const status = (name) => scale(name, STATUS_STEPS);

export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      // A computer: room to spare and a mouse or trackpad. Touch tablets are
      // left out however wide they are, because they get the thumb-reach layout.
      // Tailwind turns off its own max-* variants once a raw screen exists, so the
      // one range we need between two sizes is named here as well.
      screens: {
        mid: { raw: "(min-width: 768px) and (max-width: 1023.98px)" },
        laptop: { raw: "(min-width: 1024px) and (hover: hover) and (pointer: fine)" },
      },
      fontFamily: {
        sans: ['"Geist Variable"', "ui-sans-serif", "system-ui", "sans-serif"],
        display: ['"Bricolage Grotesque Variable"', '"Geist Variable"', "system-ui", "sans-serif"],
      },
      colors: {
        slate: scale("slate", [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]),
        pulse: scale("pulse", [50, 100, 200, 300, 400, 500, 600]),
        emerald: status("emerald"),
        amber: status("amber"),
        red: status("red"),
        rose: status("red"),
        orange: status("orange"),
        "logo-dot": v("dot"), // only in the logo, to match the profile photo and emails
        // The highlighter. Reserved for evidence: rows that prove a finding.
        marker: v("marker"),
        "marker-ink": v("marker-ink"),
        "marker-text": v("marker-text"), // the same yellow, readable as text
        "accent-ink": v("accent-ink"), // text on a pulse-500 fill
      },
    },
  },
  plugins: [],
};
