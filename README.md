# Moonroll

[Play in Firefox](https://jmckinley22.github.io/moonroll/) or open `site/index.html` directly. No installation required.

Tap left or right to lean and accelerate. Release to recover before the balance gauge reaches its limit. Jump with Space shortly before each gap. Cross the checkered flag on the ball. R retries the roof course. A run has three lives. Tally marks track falls across runs until you finish and replay or play a course from the editor.

Open **Level builder** to select a rooftop, change its width, height and preceding gap, or adjust balance assist. Press **Play level** to try the layout. Changes save in the current browser when storage is available. Wide gaps and high steps can produce impossible courses. **Reset to easy** restores the starter layout.

## Development

Open the HTML directly or serve `site` with `python3 -m http.server 8000 --directory site`. Use Node 22 to run `node --test course.test.js`. The Pages workflow tests changes and deploys the contents of `site` on main.

The unicorn and city are original generated pixel art. The game draws the rolling ball, rooftops and flag with Canvas.
