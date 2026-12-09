# Credits

Everything in Blocky Survivors is original (constitution II). This file records where the game's art and sound come from.

## Character sprites

`src/assets/sprites/characters.png` with its Phaser atlas `characters.json`: the heroes Dash, Brick and Orbit and the enemies Cube, Chip and Slab, each with 8 still directions (`<key>/<direction>`) and two animations facing south-east, walking (`<key>/walk/0` to `5`) and breathing idle (`<key>/idle/0` to `3`).

Original art made for this game in December 2026 with PixelLab (pixellab.ai), an AI pixel art tool, from descriptions written for this project; PixelLab's terms leave ownership of the output with its user. Cube's walking frames were touched up by hand (a few stray eye pixels recolored to its magenta).

## Shapes and sounds

Until their own art arrives, the game's other visuals (weapons, effects, gems and icons) are flat shapes defined in `src/assets/manifest.ts`, and every sound is synthesized in the browser from the numbers in the same file, with no audio files.
