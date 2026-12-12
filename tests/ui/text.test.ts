import { describe, expect, it } from 'vitest';
import { HERO_KINDS } from '../../src/core/heroes';
import { FUSED_KINDS, PASSIVE_KINDS, PASSIVE_STATS, WEAPON_KINDS } from '../../src/core/items';
import { BREATHER } from '../../src/core/offers';
import { HOLD_MS } from '../../src/net/holdClock';
import { CHAT_IDS, MAX_PLAYERS } from '../../src/net/protocol';
import {
  bossBanner,
  bossName,
  BREATHER_TEXT,
  buildRow,
  cardText,
  CHAT_COUNT,
  CHAT_MESSAGES,
  chatBubbleText,
  COOP_LINES,
  COOP_TEXT,
  formatTime,
  FUSED_TEXT,
  fusionPair,
  healthBarText,
  HERO_TEXT,
  itemName,
  levelLabel,
  levelLine,
  levelShort,
  type LineRoom,
  openRoomRow,
  PASSIVE_TEXT,
  resultsHeading,
  slotLevel,
  TEXT,
  xpBarText,
} from '../../src/ui/text';

describe('formatTime', () => {
  it('shows whole minutes and two-digit seconds of run ticks', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(59)).toBe('0:00');
    expect(formatTime(60)).toBe('0:01');
    expect(formatTime(60 * 59 + 59)).toBe('0:59');
    expect(formatTime(60 * 60)).toBe('1:00');
    expect(formatTime(60 * 185)).toBe('3:05');
  });
});

describe('offer card text (specs/009-build-slots T015)', () => {
  it('names every item and describes every passive', () => {
    for (const item of [...WEAPON_KINDS, ...PASSIVE_KINDS]) {
      expect(itemName(item).length).toBeGreaterThan(0);
    }
    for (const item of PASSIVE_KINDS) {
      expect(PASSIVE_TEXT[item].description.length).toBeGreaterThan(0);
    }
  });

  it('shows a NEW weapon with the select line of the hero who starts with it', () => {
    expect(cardText({ item: 'pulse', card: 'new', level: 1 })).toEqual({
      name: 'Pulse',
      label: 'NEW',
      description: 'Pulse: an area that hurts every enemy around you',
      pair: '',
    });
    expect(TEXT.new).toBe('NEW');
  });

  it('shows a Bolt level card with what the level adds', () => {
    expect(cardText({ item: 'bolt', card: 'level', level: 2 })).toEqual({
      name: 'Bolt',
      label: 'Level 2',
      description: '+0.3 damage, +1 Bolt per shot',
      pair: '',
    });
  });

  it('shows the tuned passive numbers on NEW and level cards', () => {
    // Pinned to the tuned PASSIVE_STATS; a number change must update the card text here too.
    expect(PASSIVE_STATS.sturdyFrame.step).toBe(20);
    expect(PASSIVE_TEXT.sturdyFrame.description).toBe('+20 max health, and heal 20 now.');
    const lines: Record<(typeof PASSIVE_KINDS)[number], string> = {
      hardEdge: '+17% damage',
      tightSpring: 'weapons fire more often',
      wideGrid: '+8% area',
      spareParts: "+1 to every weapon's count; Pulse +20%; embers +50%",
      quickStep: 'move faster',
      sturdyFrame: '+20 max health, heal 20 now',
      gemPull: '+24 gem pull range',
      thickPlating: '-2% damage taken',
      selfRepair: '+0.12 health per second',
      fastLearner: '+8% experience per gem',
    };
    for (const item of PASSIVE_KINDS) {
      expect(levelLine(item, 2)).toBe(lines[item]);
    }
  });

  it('shows Breather with no label and its heal', () => {
    expect(cardText(BREATHER)).toEqual({
      name: 'Breather',
      label: '',
      description: 'Heal 5% of your health',
      pair: '',
    });
    expect(BREATHER_TEXT.name).toBe('Breather');
  });
});

describe('hero and level text', () => {
  it('names every hero with its weapon and passive lines', () => {
    for (const hero of HERO_KINDS) {
      expect(HERO_TEXT[hero].name.length).toBeGreaterThan(0);
      expect(HERO_TEXT[hero].weapon.length).toBeGreaterThan(0);
      expect(HERO_TEXT[hero].passive.length).toBeGreaterThan(0);
    }
    expect(TEXT.selectHint.length).toBeGreaterThan(0);
    expect(TEXT.changeHero.length).toBeGreaterThan(0);
  });

  it('words each hero’s skill line (spec 029 FR-005)', () => {
    expect(HERO_KINDS.map((hero) => HERO_TEXT[hero].skill)).toEqual([
      'Zip: jump ahead over enemies',
      'Bulwark: no damage for 3 s',
      'Overclock: faster weapons for 5 s',
    ]);
  });

  it('describes Brick’s Pulse as an area (US1)', () => {
    expect(HERO_TEXT.brick.weapon).toBe('Pulse: an area that hurts every enemy around you');
  });

  it('labels every row of the results screen', () => {
    for (const label of [
      TEXT.gameOver,
      TEXT.hero,
      TEXT.timeSurvived,
      TEXT.levelReached,
      TEXT.enemiesDefeated,
      TEXT.bestTime,
      TEXT.newBest,
    ]) {
      expect(label.length).toBeGreaterThan(0);
    }
  });

  it('labels the Options screen and names its keys in the hints', () => {
    for (const label of [
      TEXT.options,
      TEXT.volume,
      TEXT.mute,
      TEXT.back,
      TEXT.soundOn,
      TEXT.soundOff,
      TEXT.on,
      TEXT.off,
      TEXT.optionsHint,
    ]) {
      expect(label.length).toBeGreaterThan(0);
    }
    expect(TEXT.resumeHint).toContain('O options');
    expect(TEXT.resumeHint).toContain('M mute');
    expect(TEXT.resumeHint).toContain('Q give up');
    expect(TEXT.selectHint).toContain('O options');
  });

  it('labels the give-up button, confirmation and results (spec 010)', () => {
    expect(TEXT.resumeHint).toBe(
      'Press P, Esc, Enter or Space, or tap to resume · O options · M mute · Q give up',
    );
    expect(TEXT.giveUp).toBe('Give up');
    expect(TEXT.giveUpHeading).toBe('Give up this run?');
    expect(TEXT.giveUpHint).toBe('Y to give up · N or Esc to go back');
    expect(TEXT.gaveUp).toBe('You gave up');
  });

  it('formats levels', () => {
    expect(levelShort(3)).toBe('Lv 3');
    expect(levelLabel(2)).toBe('Level 2');
  });
});

describe('new weapon text (specs/011-new-weapons-1 R8, FR-002)', () => {
  it('shows a hero weapon’s select line on its NEW card and Hopwire’s own description', () => {
    expect(cardText({ item: 'bolt', card: 'new', level: 1 }).description).toBe(
      HERO_TEXT.dash.weapon,
    );
    expect(cardText({ item: 'pulse', card: 'new', level: 1 }).description).toBe(
      HERO_TEXT.brick.weapon,
    );
    expect(cardText({ item: 'hopwire', card: 'new', level: 1 })).toEqual({
      name: 'Hopwire',
      label: 'NEW',
      description: 'A spark leaps from enemy to enemy',
      pair: '',
    });
    expect(itemName('hopwire')).toBe('Hopwire');
  });

  it('gives every weapon no hero starts with a description', () => {
    for (const weapon of WEAPON_KINDS) {
      const description = cardText({ item: weapon, card: 'new', level: 1 }).description;
      expect(description.length, weapon).toBeGreaterThan(0);
    }
  });

  it('words each Hopwire level from its table (US1 scenario 2)', () => {
    expect([2, 3, 4, 5, 6, 7, 8].map((level) => levelLine('hopwire', level))).toEqual([
      '+1 hit per strike',
      '+0.5 damage',
      '+1 hit per strike, strikes more often',
      '+0.5 damage, +16 jump range',
      '+1 hit per strike, strikes more often',
      '+1 hit per strike, +0.5 damage',
      '+5 hits per strike, +2.5 damage, strikes more often',
    ]);
  });

  it('describes Spare Parts generically, with the longer embers (specs/012-new-weapons-2 research.md R8)', () => {
    // The full list with "; longer embers." wraps to three lines on a 390×844 card, so R8's short form.
    expect(PASSIVE_TEXT.spareParts.description).toBe('More of every weapon; longer embers.');
  });

  it('describes Wide Grid generically for every weapon (specs/012-new-weapons-2 research.md R8)', () => {
    expect(PASSIVE_TEXT.wideGrid.description).toBe('Bigger areas and ranges for every weapon.');
  });

  it('shows Skimmer’s name and description on its NEW card (US1 for Skimmer)', () => {
    expect(cardText({ item: 'skimmer', card: 'new', level: 1 })).toEqual({
      name: 'Skimmer',
      label: 'NEW',
      description: 'A tile flies where you move and comes back',
      pair: '',
    });
    expect(itemName('skimmer')).toBe('Skimmer');
  });

  it('words each Skimmer level from its table', () => {
    expect([2, 3, 4, 5, 6, 7, 8].map((level) => levelLine('skimmer', level))).toEqual([
      '+1 tile per throw',
      '+1 damage',
      'throws more often, +1 speed',
      '+1 tile per throw',
      '+0.5 damage, +1 speed',
      'throws more often',
      '+1 tile per throw, +1 damage, throws more often',
    ]);
  });

  it('shows Swath’s name and description on its NEW card (specs/012-new-weapons-2 US1)', () => {
    expect(cardText({ item: 'swath', card: 'new', level: 1 })).toEqual({
      name: 'Swath',
      label: 'NEW',
      description: 'A wide swipe ahead of you',
      pair: '',
    });
    expect(itemName('swath')).toBe('Swath');
  });

  it('words each Swath level from its table', () => {
    expect([2, 3, 4, 5, 6, 7, 8].map((level) => levelLine('swath', level))).toEqual([
      '+0.5 damage',
      '+40 swipe width',
      '+0.5 damage, swipes more often',
      '+40 swipe width',
      '+0.5 damage, swipes more often',
      'swipes more often, +40 swipe width',
      '+1 damage, swipes more often',
    ]);
  });

  it('shows Emberstep’s name and description on its NEW card (specs/012-new-weapons-2 US1)', () => {
    expect(cardText({ item: 'emberstep', card: 'new', level: 1 })).toEqual({
      name: 'Emberstep',
      label: 'NEW',
      description: 'Your steps leave burning tiles',
      pair: '',
    });
    expect(itemName('emberstep')).toBe('Emberstep');
  });

  it('words each Emberstep level from its table', () => {
    expect([2, 3, 4, 5, 6, 7, 8].map((level) => levelLine('emberstep', level))).toEqual([
      '+0.25 damage',
      '+4 tile size, tiles burn longer',
      '+0.25 damage',
      '+8 tile size, tiles burn longer',
      '+0.5 damage',
      '+4 tile size, tiles burn longer',
      '+1.5 damage',
    ]);
  });

  it('shows Tagalong’s name and description on its NEW card (specs/012-new-weapons-2 US1)', () => {
    expect(cardText({ item: 'tagalong', card: 'new', level: 1 })).toEqual({
      name: 'Tagalong',
      label: 'NEW',
      description: 'A drone zaps the toughest enemy',
      pair: '',
    });
    expect(itemName('tagalong')).toBe('Tagalong');
  });

  it('words each Tagalong level from its table', () => {
    expect([2, 3, 4, 5, 6, 7, 8].map((level) => levelLine('tagalong', level))).toEqual([
      '+1 damage',
      'zaps more often',
      '+1 drone',
      '+1 damage, +40 range',
      'zaps more often',
      '+2 damage',
      '+6 damage, zaps more often',
    ]);
  });

  it('shows Stamper’s name and description on its NEW card (US1 for Stamper)', () => {
    expect(cardText({ item: 'stamper', card: 'new', level: 1 })).toEqual({
      name: 'Stamper',
      label: 'NEW',
      description: 'Blocks drop on enemies around you',
      pair: '',
    });
    expect(itemName('stamper')).toBe('Stamper');
  });

  it('words each Stamper level from its table', () => {
    expect([2, 3, 4, 5, 6, 7, 8].map((level) => levelLine('stamper', level))).toEqual([
      '+1 block per drop',
      '+0.5 damage',
      '+2 impact size, drops more often',
      '+1 block per drop',
      '+2 impact size, +0.5 damage',
      '+1 block per drop, drops more often',
      '+1 block per drop, +1 damage, drops more often',
    ]);
  });
});

describe('fusion text (specs/018-fusions research.md R15)', () => {
  it('names and describes all nine fused forms', () => {
    for (const fused of FUSED_KINDS) {
      expect(FUSED_TEXT[fused].name.length, fused).toBeGreaterThan(0);
      expect(FUSED_TEXT[fused].description.length, fused).toBeGreaterThan(0);
      expect(itemName(fused)).toBe(FUSED_TEXT[fused].name);
    }
    expect(new Set(FUSED_KINDS.map((fused) => itemName(fused))).size).toBe(9);
    expect(itemName('rivetstorm')).toBe('Rivetstorm');
  });

  it('shows a fusion card with FUSION, its pair line and its description', () => {
    expect(TEXT.fusion).toBe('FUSION');
    expect(fusionPair('rivetstorm')).toBe('Bolt + Tight Spring');
    expect(fusionPair('lodestar')).toBe('Satellites + Gem Pull');
    expect(fusionPair('entourage')).toBe('Tagalong + Spare Parts');
    expect(cardText({ item: 'rivetstorm', card: 'fusion', level: 1 })).toEqual({
      name: 'Rivetstorm',
      label: 'FUSION',
      description: '9 rivets pierce 3 (20% past the 1st)',
      pair: 'Bolt + Tight Spring',
    });
    expect(cardText({ item: 'plateshock', card: 'fusion', level: 1 }).description).toBe(
      'Every 3rd pulse hits 3× as hard',
    );
    // Spare Parts adds drones as for Tagalong (up to MAX_ENTOURAGE_DRONES); the bench holds 3.
    expect(cardText({ item: 'entourage', card: 'fusion', level: 1 }).description).toBe(
      '3 drones, +Spare Parts; shots splash',
    );
  });

  it('shows MAX for a fused form in the HUD slot and the pause list', () => {
    expect(slotLevel('rivetstorm', 1)).toBe('MAX');
    expect(buildRow('lodestar', 1, 'gemPull')).toEqual({
      item: 'Lodestar  MAX',
      partner: ' · Gem Pull',
    });
  });

  it('names the partner after a weapon row and nothing after a passive (research.md R15)', () => {
    expect(buildRow('bolt', 6, 'tightSpring')).toEqual({
      item: 'Bolt  Lv 6',
      partner: ' · Tight Spring',
    });
    expect(buildRow('pulse', 8, 'thickPlating')).toEqual({
      item: 'Pulse  MAX',
      partner: ' · Thick Plating',
    });
    expect(buildRow('tightSpring', 2, null)).toEqual({ item: 'Tight Spring  Lv 2', partner: '' });
  });
});

describe('boss text (specs/019-bosses-anvil FR-001, FR-005)', () => {
  it('names Anvil, its banner, the chest heading and the results row', () => {
    expect(bossName('anvil')).toBe('ANVIL');
    expect(bossBanner(bossName('anvil'))).toBe('BOSS · ANVIL');
    expect(bossName('streak')).toBe('STREAK');
    expect(bossBanner(bossName('streak'))).toBe('BOSS · STREAK');
    expect(bossName('glyph')).toBe('GLYPH');
    expect(bossBanner(bossName('glyph'))).toBe('BOSS · GLYPH');
    expect(TEXT.bossChest).toBe('Boss chest!');
    expect(TEXT.bossesDefeated).toBe('Bosses defeated');
  });
});

describe('HUD bar numbers (specs/026-hud-bar-numbers SC-001)', () => {
  it('shows the health left rounded up out of the maximum', () => {
    expect(healthBarText(600, 600)).toBe('600 / 600');
    expect(healthBarText(449.2, 600)).toBe('450 / 600');
    expect(healthBarText(0.3, 600)).toBe('1 / 600');
    expect(healthBarText(1000, 1000)).toBe('1000 / 1000');
    expect(healthBarText(0, 600)).toBe('0 / 600');
  });

  it('shows the experience gathered rounded down out of what the next level needs', () => {
    expect(xpBarText(0, 1)).toBe('0 / 5');
    expect(xpBarText(3.5, 2)).toBe('3 / 9');
    expect(xpBarText(12.96, 10)).toBe('12 / 41');
  });
});

describe('chat messages (specs/027-coop-quick-chat T001)', () => {
  it('lists the eight presets in order, as many as the protocol accepts', () => {
    expect(CHAT_MESSAGES).toEqual([
      'Help!',
      'Revive me!',
      'Follow me!',
      'Wait for me!',
      'Ready!',
      'Nice!',
      'Thanks!',
      'Good game!',
    ]);
    expect(CHAT_COUNT).toBe(CHAT_MESSAGES.length);
    expect(CHAT_IDS).toBe(CHAT_COUNT);
  });

  it('tags a bubble with the player', () => {
    expect(chatBubbleText(0, 0)).toBe('P1: Help!');
    expect(chatBubbleText(1, 1)).toBe('P2: Revive me!');
    expect(chatBubbleText(3, 7)).toBe('P4: Good game!');
  });
});

describe('the wait for the last player standing (specs/031-coop-wait-reconnect)', () => {
  it('names who the run waits for, with the seconds left (FR-005)', () => {
    expect(COOP_LINES.waitingForGone({ players: 2, open: false }, [0], 57)).toBe(
      'Waiting for your friend… 57',
    );
    expect(COOP_LINES.waitingForGone({ players: 3, open: false }, [2], 57)).toBe(
      'Waiting for Player 3… 57',
    );
    expect(COOP_LINES.waitingForGone({ players: 4, open: false }, [1, 2], 57)).toBe(
      'Waiting for P2 and P3… 57',
    );
    expect(COOP_LINES.waitingForGone({ players: 4, open: false }, [1, 2, 3], 0)).toBe(
      'Waiting for P2, P3 and P4… 0',
    );
  });

  it('heads the results "Game over" in a room however the run ended, and alone as before (SC-003)', () => {
    expect(resultsHeading('gaveUp', true)).toBe('Game over');
    expect(resultsHeading('died', true)).toBe('Game over');
    expect(resultsHeading('gaveUp', false)).toBe('You gave up');
    expect(resultsHeading('died', false)).toBe('Game over');
  });
});

describe('open rooms (specs/033-open-rooms "Texts")', () => {
  const room = (players: number, open: boolean): LineRoom => ({ players, open });

  it('keeps the lines of a private room with two players', () => {
    const two = room(2, false);
    expect(COOP_LINES.paused(two, 1)).toBe('Your friend paused');
    expect(COOP_LINES.waitingForChoice(two, [1])).toBe('Waiting for your friend to choose…');
    expect(COOP_LINES.left(two, 1)).toBe('Your friend left');
    expect(COOP_LINES.gone(two, 1)).toBe('Your friend lost the connection');
    expect(COOP_LINES.back(two, 1)).toBe('Your friend is back');
    expect(COOP_LINES.waitingFor(two, 1)).toBe('Waiting for your friend…');
    expect(COOP_LINES.waiting(two, [1])).toBe('Waiting for your friend…');
    expect(COOP_LINES.youAreDown(two)).toBe('You are down. A friend can revive you.');
    expect(COOP_LINES.waitingForJoin(room(1, false))).toBe('Waiting for a friend to join');
    expect(COOP_LINES.pickHeroes(two)).toBe('Both players pick a hero');
    expect(COOP_LINES.waitingForReturn(two, [1])).toBe('Waiting for your friend to come back');
  });

  it.each([3, 4])('keeps the lines of a private room with %i players', (players) => {
    const more = room(players, false);
    expect(COOP_LINES.paused(more, 2)).toBe('Player 3 paused');
    expect(COOP_LINES.waitingForChoice(more, [1, 2])).toBe('Waiting for your friends to choose…');
    expect(COOP_LINES.left(more, 2)).toBe('Player 3 left');
    expect(COOP_LINES.gone(more, 2)).toBe('Player 3 lost the connection');
    expect(COOP_LINES.back(more, 2)).toBe('Player 3 is back');
    expect(COOP_LINES.waitingFor(more, 2)).toBe('Waiting for Player 3…');
    expect(COOP_LINES.waiting(more, [1, 2])).toBe('Waiting for your friends…');
    expect(COOP_LINES.youAreDown(more)).toBe('You are down. A friend can revive you.');
    expect(COOP_LINES.pickHeroes(more)).toBe('Every player picks a hero');
    expect(COOP_LINES.waitingForReturn(more, [1, 2])).toBe('Waiting for your friends to come back');
  });

  it.each([2, 3, 4])('names the player in an open room with %i players', (players) => {
    const open = room(players, true);
    expect(COOP_LINES.paused(open, 1)).toBe('Player 2 paused');
    expect(COOP_LINES.paused(open, 1, 10)).toBe('Player 2 paused… 10');
    expect(COOP_LINES.waitingForChoice(open, [1])).toBe('Waiting for Player 2 to choose…');
    expect(COOP_LINES.waitingForChoice(open, [1], 0)).toBe('Waiting for Player 2 to choose… 0');
    expect(COOP_LINES.left(open, 1)).toBe('Player 2 left');
    expect(COOP_LINES.gone(open, 1)).toBe('Player 2 lost the connection');
    expect(COOP_LINES.back(open, 1)).toBe('Player 2 is back');
    expect(COOP_LINES.waitingFor(open, 1)).toBe('Waiting for Player 2…');
    expect(COOP_LINES.waiting(open, [1])).toBe('Waiting for Player 2…');
    expect(COOP_LINES.waitingForGone(open, [1], 57)).toBe('Waiting for Player 2… 57');
    expect(COOP_LINES.youAreDown(open)).toBe('You are down. Another player can revive you.');
    expect(COOP_LINES.pickHeroes(open)).toBe('You and one more player pick a hero');
    expect(COOP_LINES.waitingForReturn(open, [1])).toBe('Waiting for Player 2 to come back');
  });

  it('names several players of an open room by their tags', () => {
    const open = room(4, true);
    expect(COOP_LINES.waitingForChoice(open, [1, 2])).toBe('Waiting for P2 and P3 to choose…');
    expect(COOP_LINES.waitingForChoice(open, [1, 2, 3], 10)).toBe(
      'Waiting for P2, P3 and P4 to choose… 10',
    );
    expect(COOP_LINES.waiting(open, [1, 2])).toBe('Waiting for P2 and P3…');
    expect(COOP_LINES.waitingForReturn(open, [1, 2])).toBe('Waiting for P2 and P3 to come back');
  });

  it('has the texts of the host, the list and the own countdown', () => {
    expect(COOP_LINES.waitingForJoin(room(1, true))).toBe('Waiting for a player to join');
    expect(COOP_LINES.resumingIn(10)).toBe('Resuming in 10');
    expect(COOP_LINES.choosingIn(10)).toBe('Choosing in 10');
    expect(openRoomRow('ABCD', 1)).toBe(`ABCD · 1 of ${MAX_PLAYERS} players`);
    expect(COOP_TEXT.holdUsedUp).toBe(`Your ${HOLD_MS / 1000} s are used up. The run goes on.`);
  });
});
