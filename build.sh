#!/bin/bash
# Joins src/*.js into:
#   index.html    — self-contained, double-clickable game
#   artifact.html — same game as a page fragment for publishing as a private link
cd "$(dirname "$0")" || exit 1
JS=$(for f in src/*.js; do cat "$f"; echo; done)
{
  cat <<'H'
<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>TIDEBREAKER</title>
<style>
html,body{margin:0;height:100%;background:#000;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none}
body{display:flex;align-items:center;justify-content:center}
#wrap{position:relative}
#wrap canvas{position:absolute;left:0;top:0;display:block;outline:none}
#gl{background:#000}
body:not(.r3) #gl{display:none}
</style></head><body>
<div id="wrap"><canvas id="gl"></canvas><canvas id="game" tabindex="0"></canvas></div>
H
  for v in three.min.js CopyShader.js LuminosityHighPassShader.js EffectComposer.js RenderPass.js ShaderPass.js UnrealBloomPass.js; do printf "<script>\n"; cat "vendor/$v"; printf "\n</script>\n"; done
  cat <<'H'
<script>
H
  printf '%s\n' "$JS"
  printf '</script>\n</body></html>\n'
} > index.html
{
  cat <<'H'
<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>Tidebreaker</title>
<meta name="claude:search" content="TIDEBREAKER is a 3D action game where you pilot a giant robot against sea monsters rising from a rift off a rainy neon harbor city. Play a nine-chapter story in two acts with cutscenes and quick-time events, co-op, online matches, a city sandbox where you can be the monster, and a robot builder. Glowing robots, huge creatures, lightning and searchlights. A mech versus kaiju brawler.">
<meta name="claude:viewport-fit-sides" content="cover">
<style>
:root{color-scheme:dark;background:#000}
html,body{height:100%;overflow:hidden;background:#000;color:#dfe8f0}
body{margin:0;box-sizing:border-box;display:flex;align-items:center;justify-content:center;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));touch-action:none;-webkit-user-select:none;user-select:none}
#wrap{position:relative}
#wrap canvas{position:absolute;left:0;top:0;display:block;outline:none}
#gl{background:#000}
body:not(.r3) #gl{display:none}
#game:focus-visible{outline:2px solid #5ff3ff}
</style>
</head><body>
<div id="wrap"><canvas id="gl"></canvas><canvas id="game" tabindex="0" aria-label="Tidebreaker, a 3D giant robot game. Click, then use the keyboard: W A S D move, J punch, K rocket punch, L weapon, Shift block, Space dash, E grab, Q overdrive."></canvas></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/shaders/CopyShader.js"></script>
<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/shaders/LuminosityHighPassShader.js"></script>
<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/postprocessing/EffectComposer.js"></script>
<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/postprocessing/RenderPass.js"></script>
<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/postprocessing/ShaderPass.js"></script>
<script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/postprocessing/UnrealBloomPass.js"></script>
<script>
H
  printf '%s\n' "$JS"
  printf '</script>\n</body></html>\n'
} > artifact.html
# site.html — the same game as a full web page that loads three.js from a CDN (for GitHub Pages)
{
  printf '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">\n'
  sed -n '1,/^<script>$/p' artifact.html | sed '$d' | grep -v '^<script src' | grep -v '^<div id="wrap"' | grep -v '^<!DOCTYPE' | grep -v '^<html' | grep -v '^<meta name="viewport"' | grep -v '^</head><body>'
  printf '</head><body>\n<div id="wrap"><canvas id="gl"></canvas><canvas id="game" tabindex="0" aria-label="Tidebreaker, a 3D giant robot game."></canvas></div>\n'
  grep '^<script src' artifact.html
  printf '<script>\n%s\n</script>\n</body></html>\n' "$JS"
} > site.html
echo "built index.html ($(wc -c < index.html | tr -d ' ') bytes) artifact.html ($(wc -c < artifact.html | tr -d ' ') bytes) and site.html"
