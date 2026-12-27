// One stroke style for every icon in the app.
const PATHS = {
  pulse: "M2.5 12H7l2.5 6.5L14 5.5l2.5 6.5h5",
  overview: "M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z",
  evidence: "M14.5 4.5l5 5L10 19H5v-5zM12.5 6.5l5 5M4 22h16",
  compare: "M7 4v13m0 0l-3-3m3 3l3-3M17 20V7m0 0l-3 3m3-3l3 3",
  table: "M4 5h16v14H4zM4 10h16M4 14.5h16M10 5v14",
  upload: "M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3",
  download: "M12 4v12m0 0l-4.5-4.5M12 16l4.5-4.5M4 20h16",
  plus: "M12 5v14M5 12h14",
  refresh: "M20 11A8 8 0 006 5.3L4 7m0 0V3m0 4h4m-4 6a8 8 0 0014 4.7l2-1.7m0 0v4m0-4h-4",
  sun: "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  moon: "M20 14.5A8.5 8.5 0 119.5 4a7 7 0 0010.5 10.5z",
  file: "M14 3H7a1 1 0 00-1 1v16a1 1 0 001 1h10a1 1 0 001-1V7zM14 3v4h4M9 12h6M9 16h6",
  mail: "M4 6h16v12H4zM4 7l8 6 8-6",
  send: "M4 5h16v11H10l-5 4v-4H4zM8 9.5h8M8 12.5h5",
  check: "M5 12.5l4.5 4.5L19 7.5",
  link: "M10 14a4 4 0 005.7 0l3-3A4 4 0 0013 5.3l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1",
  image: "M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9h.01",
  copy: "M9 9h11v11H9zM5 15V5a1 1 0 011-1h9",
  chevron: "M9 6l6 6-6 6",
  sort: "M8 10l4-4 4 4M8 14l4 4 4-4",
  up: "M7 14l5-5 5 5",
  down: "M7 10l5 5 5-5",
  close: "M6 6l12 12M6 18L18 6",
  number: "M9 4L7 20M17 4l-2 16M4 9h16M4 15h16",
  date: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  text: "M5 6h14M12 6v13M9 19h6",
};

export default function Icon({ name, className = "h-4 w-4" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

/** The mark: spreadsheet rows that spell an R, with one row lifting out as a finding. */
export function LogoMark({ className = "h-7 w-7" }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <g className="fill-slate-50">
        <rect width="64" height="20" rx="10" />
        <rect y="26.7" width="30" height="20" rx="10" />
        <rect y="53.3" width="64" height="20" rx="10" />
        <rect y="80" width="30" height="20" rx="10" />
        <rect x="58" y="80" width="34" height="20" rx="10" />
      </g>
      <circle cx="80" cy="33" r="16" className="fill-logo-dot" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <LogoMark />
      <span className="font-display text-xl font-bold tracking-tight text-slate-50">Rowmira</span>
    </span>
  );
}
