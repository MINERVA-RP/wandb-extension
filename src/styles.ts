// Styles for both frames. Minerva sets its theme colors as CSS variables
// holding RGB triplets, so `rgb(var(--fg-base))` follows the app's theme. The
// fallbacks are for a page opened outside Minerva.

export const STYLES = `
:root {
  color-scheme: light dark;
  --fg: rgb(var(--fg-base, 28 27 24));
  --muted: rgb(var(--fg-muted, 90 88 84));
  --subtle: rgb(var(--fg-subtle, 130 128 124));
  --line: rgb(var(--border-base, 220 218 214));
  --raised: rgb(var(--bg-elevated, 255 255 255));
  --accent-color: rgb(var(--accent, 90 125 235));
}
* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; }
body {
  color: var(--fg);
  font: 13px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif;
  background: transparent;
}
.root { display: flex; flex-direction: column; height: 100%; padding: 10px 12px; gap: 8px; }
.bar { display: flex; align-items: center; gap: 8px; }
.bar .summary { flex: 1; color: var(--muted); font-size: 12px; }
.runs { list-style: none; margin: 0; padding: 0; overflow: auto; flex: 1; }
.run {
  display: flex; align-items: center; gap: 8px; padding: 5px 6px; border-radius: 6px; cursor: pointer;
}
.run:hover, .run:focus-visible { background: rgb(var(--fg-base, 28 27 24) / 0.06); outline: none; }
.run .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.run .meta { color: var(--subtle); font-size: 12px; white-space: nowrap; }
.dot { width: 7px; height: 7px; border-radius: 50%; flex: none; background: var(--subtle); }
.dot.running { background: rgb(52 168 83); animation: pulse 1.6s ease-in-out infinite; }
.dot.finished { background: var(--accent-color); }
.dot.failed { background: rgb(220 68 55); }
@keyframes pulse { 50% { opacity: 0.4; } }
@media (prefers-reduced-motion: reduce) { .dot.running { animation: none; } }
.empty { margin: auto; text-align: center; color: var(--muted); font-size: 12px; display: flex; flex-direction: column; gap: 10px; align-items: center; }
.error { color: rgb(220 68 55); font-size: 12px; }
form { display: flex; flex-direction: column; gap: 10px; }
label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--muted); }
input, select {
  font: inherit; color: var(--fg); background: var(--raised); border: 1px solid var(--line);
  border-radius: 6px; padding: 6px 8px;
}
input:focus, select:focus { outline: 2px solid var(--accent-color); outline-offset: -1px; }
.actions { display: flex; gap: 8px; justify-content: flex-end; }
button {
  font: inherit; font-size: 12px; color: var(--fg); background: var(--raised);
  border: 1px solid var(--line); border-radius: 6px; padding: 5px 10px; cursor: pointer;
}
button.primary { background: var(--accent-color); border-color: var(--accent-color); color: rgb(var(--accent-fg, 255 255 255)); }
button.icon { border: none; background: none; color: var(--subtle); padding: 4px 6px; }
button.icon:hover { color: var(--fg); }
button:disabled { opacity: 0.5; cursor: default; }
.section { display: flex; flex-direction: column; gap: 8px; padding-bottom: 16px; }
.section h2 { margin: 0; font-size: 13px; font-weight: 600; }
.section p { margin: 0; color: var(--muted); font-size: 12px; }
.status { font-size: 12px; color: var(--muted); }
`;
