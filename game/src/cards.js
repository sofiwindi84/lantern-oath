// Card definitions: four elemental suits, each with its own colour, shape and prey.
// The counter cycle is the heart of every decision: Ember burns Grove,
// Grove roots Gale, Gale scatters Tide, Tide quenches Ember.

export const SUITS = {
  ember: {
    key: 'ember', name: 'Ember', color: '#ff7847', deep: '#8f2d12', glow: '#ffb347',
    shape: 'triangle', beats: 'grove', verb: 'burns',
    creatures: ['Cinder Imp', 'Ember Fox', 'Kiln Sprite', 'Ash Hound', 'Flame Dancer', 'Coal Golem', 'Pyre Owl', 'Magma Serpent', 'Sun Herald'],
  },
  tide: {
    key: 'tide', name: 'Tide', color: '#3fb6d9', deep: '#0d4a63', glow: '#9be7ff',
    shape: 'wave', beats: 'ember', verb: 'quenches',
    creatures: ['Puddle Newt', 'Tide Crab', 'Mist Heron', 'Reef Singer', 'Current Eel', 'Pearl Warden', 'Storm Turtle', 'Abyss Lantern', 'Moon Leviathan'],
  },
  grove: {
    key: 'grove', name: 'Grove', color: '#7bc950', deep: '#2c5a1e', glow: '#c6f29b',
    shape: 'leaf', beats: 'gale', verb: 'roots',
    creatures: ['Sprout Cub', 'Moss Badger', 'Thorn Pixie', 'Fern Stag', 'Bark Knight', 'Honey Bear', 'Elder Treant', 'Bloom Dragon', 'Worldroot Titan'],
  },
  gale: {
    key: 'gale', name: 'Gale', color: '#b388ff', deep: '#4a2a7a', glow: '#e2ccff',
    shape: 'spiral', beats: 'tide', verb: 'scatters',
    creatures: ['Dust Moth', 'Gale Finch', 'Kite Spirit', 'Gust Lynx', 'Cloud Archer', 'Cyclone Djinn', 'Thunder Roc', 'Aurora Wyrm', 'Sky Sovereign'],
  },
};

export const SUIT_KEYS = Object.keys(SUITS);

// A card's cost is what you pay in energy; its value is its clash power.
// Cheap cards swarm, dear cards anchor a lane — and a cheap counter-suit
// card still beats an expensive prey-suit card, which is the game's tension.
export function makeCard(suitKey, value, id) {
  const suit = SUITS[suitKey];
  const tier = Math.min(suit.creatures.length - 1, Math.max(0, value - 2));
  return {
    id, suit: suitKey, value,
    cost: Math.max(1, Math.round(value / 2)),
    name: suit.creatures[tier],
  };
}

export function buildDeck(rng, prefix) {
  const deck = [];
  let n = 0;
  for (const key of SUIT_KEYS) {
    for (let value = 2; value <= 10; value++) deck.push(makeCard(key, value, `${prefix}${n++}`));
    deck.push(makeCard(key, 5, `${prefix}${n++}`));
    deck.push(makeCard(key, 7, `${prefix}${n++}`));
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// Effective clash power of a board card against the card opposite it.
// Counter-suit bonus +2, Kindred bonus +1 per other ally sharing the suit.
export function effectivePower(card, allies, opponent) {
  let power = card.value;
  if (opponent && SUITS[card.suit].beats === opponent.suit) power += 2;
  const kindred = allies.filter((c) => c !== card && c.suit === card.suit).length;
  power += Math.min(2, kindred);
  return power;
}

export function suitShapeSvg(suitKey, size = 54) {
  const c = SUITS[suitKey].color;
  const shapes = {
    triangle: `<path d="M27 4 L50 46 L4 46 Z" fill="${c}"/><path d="M27 18 L39 42 L15 42 Z" fill="#fff3" />`,
    wave: `<path d="M4 20 Q16 6 27 20 T50 20 L50 34 Q38 48 27 34 T4 34 Z" fill="${c}"/><circle cx="27" cy="12" r="5" fill="${c}"/>`,
    leaf: `<path d="M46 6 C20 8 8 22 8 46 C32 44 46 30 46 6 Z" fill="${c}"/><path d="M12 42 C22 28 32 18 43 10" stroke="#0005" stroke-width="3" fill="none"/>`,
    spiral: `<path d="M27 27 m-4 0 a4 4 0 1 1 4 4 a9 9 0 1 1 -9 -9 a15 15 0 1 1 15 15" stroke="${c}" stroke-width="6" fill="none" stroke-linecap="round"/>`,
  };
  return `<svg viewBox="0 0 54 54" width="${size}" height="${size}" aria-hidden="true">${shapes[SUITS[suitKey].shape]}</svg>`;
}
