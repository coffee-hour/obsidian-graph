# Graph

A light, Desmos-style graphing calculator: equation sidebar on the left, canvas on the right.

## Run it

Option 1, in the browser: enable GitHub Pages for this repo (Settings > Pages > deploy from branch main, root), then open the Pages URL.

Option 2, install as an app: open the page in Chrome or Edge, then click the install icon in the address bar (or the three-dot menu > Install / Save and share > Install page as app). It then opens in its own window with an icon, and works offline after the first load.

Option 3, run locally: open index.html in Chrome or Edge. No build step or dependencies are needed.

## Usage

- Type equations like y=sin(x) or y=x^2-3 in the sidebar. Click the colored dot to change color.
- Drag the canvas to pan. Scroll the mouse wheel to zoom. Use the buttons at bottom right to zoom in, out, or reset.
- Supported: + - * / ^, parentheses, x, pi, e, sin cos tan asin acos atan sqrt abs ln log exp floor ceil.

## Notes

The renderer uses the HTML canvas, which is GPU-composited by the browser. Curves are sampled per screen pixel, so there are no element caps. Explicit functions y=f(x) are supported in this version.