# Conjack Gaming

Open `site/index.html` for both games. Share the game paths `moonroll/` and `shape-shift/` under the GitHub Pages project URL.

## Moonroll

Tap left or right to lean and accelerate. Release to recover before the balance gauge reaches its limit. Jump with Space shortly before each gap. Cross the checkered flag on the ball. R retries the roof course. A run has three lives. Tally marks track falls across runs until you finish and replay or play a course from the editor.

Open **Level builder** to select a rooftop, change its width, height and preceding gap, or adjust balance assist. Press **Play level** to try the layout. Changes save in the current browser when storage is available. Wide gaps and high steps can produce impossible courses. **Reset to easy** restores the starter layout.

## Shape Shift

Press W to advance and A or D to turn. Aim with the mouse, click to shoot and press R to reload. Clear all three mazes. The red light warns that an attack is imminent.

## Development

Open the HTML directly or serve `site` with `python3 -m http.server 8000 --directory site`. Use Node 22 to run `node --test course.test.js`. The Pages workflow tests changes and deploys the contents of `site` on main.

The unicorn and city are original generated pixel art. The game draws the rolling ball, rooftops and flag with Canvas.

The optional Internet Explorer 11 scripts in `site/legacy` are generated from the game sources with `node build-legacy.cjs` using TypeScript 5. Rebuild both bundles after changing gameplay. Modern browsers load the originals directly.
