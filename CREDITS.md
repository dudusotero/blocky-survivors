# Credits

Everything in Blocky Survivors is original (constitution II). This file records where the game's art and sound come from.

## Character sprites

`src/assets/sprites/characters.png` with its Phaser atlas `characters.json`: the heroes Dash, Brick and Orbit and the enemies Cube, Chip and Slab, each with 8 still directions (`<key>/<direction>`) and two animations facing south-east, walking (`<key>/walk/0` to `5`) and breathing idle (`<key>/idle/0` to `3`).

Original art made for this game in December 2026 with PixelLab (pixellab.ai), an AI pixel art tool, from descriptions written for this project; PixelLab's terms leave ownership of the output with its user. Cube's walking frames were touched up by hand (a few stray eye pixels recolored to its magenta).

## Item icons

`src/assets/sprites/icons.png` with its Phaser atlas `icons.json`: 32 px icons for the nine weapons (Bolt, Pulse, Satellites, Hopwire, Stamper, Skimmer, Swath, Emberstep and Tagalong), the ten passive items and Breather, frames `icon/<item>`.

Original art made for this game in December 2026 with PixelLab, from descriptions written for this project and styled after the character sprites; PixelLab's terms leave ownership of the output with its user.

## Boss sprites

`src/assets/sprites/bosses.png` with its Phaser atlas `bosses.json`: the boss Anvil on 88 px frames, with a still facing south-east (`anvil/south-east`) and two animations facing south-east, walking (`anvil/walk/0` to `5`) and breathing idle (`anvil/idle/0` to `3`); the boss Streak, one 96x64 frame facing east (`streak`); the boss Glyph, one 72x96 frame facing south (`glyph`); and Glyph's rune tile, one 21x21 frame (`glyph-rune`).

Original art made for this game in December 2026 with PixelLab, from descriptions written for this project and styled after the character sprites; PixelLab's terms leave ownership of the output with its user. Glyph's rune tile was drawn pixel by pixel in code for this game, in Glyph's colours.

## Opening theme

`src/assets/audio/opening-theme.mp3`: the instrumental theme of the title screen's opening, 29 s at 150 BPM in G minor. It plays with the opening after 15 s idle on the character select, through the same volume and mute as the sound effects, and the opening's shots are cut on its beats.

Original music made for this game in December 2026 with ACE-Step 1.5 (github.com/ACE-Music/ACE-Step-1.5), an AI music generation model whose code and weights are released under the MIT license, run locally from this description written for this project, with no lyrics: "Energetic 90s Saturday-morning cartoon opening theme, instrumental. Fast driving rock drums, crunchy palm-muted electric guitar riffs, a bright heroic synth lead with a catchy hook, chiptune arpeggios, punchy brass stabs and big orchestral hits, a rising build into a triumphant final hit. Fun, heroic, high energy." The owner picked it out of six takes; it was then trimmed and its loudness set to match the game's synthesized sound effects.

## Shapes and sounds

Until their own art arrives, the game's other visuals (weapons, effects and gems) are flat shapes defined in `src/assets/manifest.ts`, and every sound effect is synthesized in the browser from the numbers in the same file; the opening theme is the game's only audio file.
