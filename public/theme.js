// Runs before first paint so the page never flashes the wrong theme. A separate
// file (not inline) because the CSP in vercel.json only allows script-src 'self'.
(function () {
  var saved = null;
  try { saved = localStorage.getItem("dp-theme"); } catch (e) { /* storage blocked */ }
  var dark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = dark ? "dark" : "light";
})();
