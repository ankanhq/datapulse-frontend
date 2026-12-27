// Runs before first paint so the page never flashes the wrong theme. A separate
// file (not inline) because the CSP in vercel.json only allows script-src 'self'.
(function () {
  var saved = null;
  try { saved = localStorage.getItem("dp-theme"); } catch (e) { /* storage blocked */ }
  // The app is designed dark first; the header button offers light, dark or the device's own.
  var dark = saved === "system" ? matchMedia("(prefers-color-scheme: dark)").matches : saved !== "light";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]').content = dark ? "#04141C" : "#E9F3F8";
})();
