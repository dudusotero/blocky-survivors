import Phaser from 'phaser';
import bossesJson from '../assets/sprites/bosses.json';
import bossesPng from '../assets/sprites/bosses.png?url';
import charactersJson from '../assets/sprites/characters.json';
import charactersPng from '../assets/sprites/characters.png?url';
import iconsJson from '../assets/sprites/icons.json';
import iconsPng from '../assets/sprites/icons.png?url';

/**
 * Loads the atlases once for the page, from the `preload` of whichever scene it starts on, the
 * opening or the select (specs/013-pixel-art research.md R12, specs/028-opening-first research.md
 * R4; the bosses' atlas of specs/019-bosses-anvil with the characters); every later scene uses the
 * same textures. Characters are drawn at non-integer zooms, so their texture smooths only the edges
 * of art pixels; icons are drawn at whole sizes and stay nearest (specs/013-pixel-art R7).
 */
export function loadAtlases(scene: Phaser.Scene): void {
  const { load, textures } = scene;
  if (!textures.exists('characters')) load.atlas('characters', charactersPng, charactersJson);
  if (!textures.exists('icons')) load.atlas('icons', iconsPng, iconsJson);
  if (!textures.exists('bosses')) load.atlas('bosses', bossesPng, bossesJson);
  load.once(Phaser.Loader.Events.COMPLETE, () => {
    textures.get('characters').setSmoothPixelArt(true);
    textures.get('bosses').setSmoothPixelArt(true);
    textures.get('icons').setFilter(Phaser.Textures.FilterMode.NEAREST);
  });
}
