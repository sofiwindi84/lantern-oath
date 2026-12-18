// Game state and turn rules for Lantern Oath.
// Both duelists guard a lantern of 24 light. Each round you play cards onto
// your board, the Keeper answers, then lanes clash: the stronger card in a
// lane survives and the excess power snuffs the loser's lantern.

import { buildDeck, effectivePower, SUITS } from './cards.js';

export const MAX_LIFE = 24;
export const BOARD_MAX = 4;
export const HAND_MAX = 7;

export function seededRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function duelist(deck) {
  return { life: MAX_LIFE, deck, hand: [], board: [], discard: [] };
}

export function newGame(seed = Date.now() % 2147483647) {
  const rng = seededRng(seed);
  const state = {
    seed, rng, round: 1, phase: 'title',
    you: duelist(buildDeck(rng, 'y')),
    foe: duelist(buildDeck(rng, 'f')),
    energy: 3, energyMax: 3, sacrificed: false,
    intent: 'surge', message: '', combo: '', winner: null,
    score: 0, log: [],
  };
  draw(state.you, 5);
  draw(state.foe, 5);
  state.intent = pickIntent(state);
  return state;
}

export function draw(side, count) {
  for (let i = 0; i < count; i++) {
    if (side.hand.length >= HAND_MAX) return;
    if (!side.deck.length) {
      side.deck = side.discard.splice(0);
      if (!side.deck.length) return;
    }
    side.hand.push(side.deck.pop());
  }
}

// The Keeper telegraphs a stance each round so you can read and counter it:
// surge = plays its strongest, guard = answers your suits, mend = heals.
export function pickIntent(state) {
  if (state.foe.life <= 9 && state.rng() < 0.7) return 'mend';
  const roll = state.rng();
  return roll < 0.42 ? 'surge' : roll < 0.78 ? 'guard' : 'mend';
}

export const INTENT_LABEL = {
  surge: { icon: '▲', text: 'Keeper will SURGE: strongest cards' },
  guard: { icon: '◆', text: 'Keeper will GUARD: counter your suits' },
  mend: { icon: '✚', text: 'Keeper will MEND: heal its lantern' },
};

export function canPlay(state, card) {
  return state.phase === 'play'
    && state.you.board.length < BOARD_MAX
    && card.cost <= state.energy;
}

export function playCard(state, cardId) {
  const index = state.you.hand.findIndex((c) => c.id === cardId);
  if (index < 0) return null;
  const card = state.you.hand[index];
  if (!canPlay(state, card)) return null;
  state.you.hand.splice(index, 1);
  state.you.board.push(card);
  state.energy -= card.cost;
  state.combo = comboText(state.you.board);
  return card;
}

// Sacrificing a hand card feeds the lantern: +1 energy and a fresh draw,
// once per round. It turns a dead card into tempo.
export function sacrifice(state, cardId) {
  if (state.phase !== 'play' || state.sacrificed) return null;
  const index = state.you.hand.findIndex((c) => c.id === cardId);
  if (index < 0) return null;
  const [card] = state.you.hand.splice(index, 1);
  state.you.discard.push(card);
  state.sacrificed = true;
  state.energy += 1;
  draw(state.you, 1);
  return card;
}

export function comboText(board) {
  const suits = new Set(board.map((c) => c.suit));
  const counts = {};
  for (const c of board) counts[c.suit] = (counts[c.suit] || 0) + 1;
  const kindred = Math.max(0, ...Object.values(counts));
  if (suits.size >= 3) return 'Rainbow Oath: three suits — heal 3 at clash!';
  if (kindred >= 3) return 'Kindred Pack: +2 power to the pack!';
  if (kindred === 2) return 'Kindred pair: +1 power each.';
  return '';
}

// Resolve one clash across all lanes. Returns events for animation.
export function resolveClash(state) {
  const events = [];
  const lanes = Math.max(state.you.board.length, state.foe.board.length);
  const youSurvivors = [];
  const foeSurvivors = [];
  for (let lane = 0; lane < lanes; lane++) {
    const mine = state.you.board[lane] || null;
    const theirs = state.foe.board[lane] || null;
    if (mine && !theirs) {
      const dmg = effectivePower(mine, state.you.board, null);
      state.foe.life -= dmg;
      youSurvivors.push(mine);
      events.push({ lane, kind: 'hitFoe', card: mine, dmg });
    } else if (theirs && !mine) {
      const dmg = effectivePower(theirs, state.foe.board, null);
      state.you.life -= dmg;
      foeSurvivors.push(theirs);
      events.push({ lane, kind: 'hitYou', card: theirs, dmg });
    } else if (mine && theirs) {
      const myPower = effectivePower(mine, state.you.board, theirs);
      const foePower = effectivePower(theirs, state.foe.board, mine);
      if (myPower > foePower) {
        const dmg = myPower - foePower;
        state.foe.life -= dmg;
        youSurvivors.push(mine);
        state.foe.discard.push(theirs);
        events.push({ lane, kind: 'winLane', card: mine, foe: theirs, dmg, myPower, foePower });
      } else if (foePower > myPower) {
        const dmg = foePower - myPower;
        state.you.life -= dmg;
        foeSurvivors.push(theirs);
        state.you.discard.push(mine);
        events.push({ lane, kind: 'loseLane', card: mine, foe: theirs, dmg, myPower, foePower });
      } else {
        state.you.discard.push(mine);
        state.foe.discard.push(theirs);
        events.push({ lane, kind: 'drawLane', card: mine, foe: theirs, dmg: 0, myPower, foePower });
      }
    }
  }
  // Rainbow Oath healing, checked on the board that entered the clash.
  if (new Set(state.you.board.map((c) => c.suit)).size >= 3) {
    state.you.life = Math.min(MAX_LIFE, state.you.life + 3);
    events.push({ kind: 'healYou', dmg: 3 });
  }
  if (new Set(state.foe.board.map((c) => c.suit)).size >= 3) {
    state.foe.life = Math.min(MAX_LIFE, state.foe.life + 3);
    events.push({ kind: 'healFoe', dmg: 3 });
  }
  state.you.board = youSurvivors;
  state.foe.board = foeSurvivors;
  state.you.life = Math.max(0, state.you.life);
  state.foe.life = Math.max(0, state.foe.life);
  if (state.foe.life <= 0 && state.you.life > 0) state.winner = 'you';
  else if (state.you.life <= 0 && state.foe.life > 0) state.winner = 'foe';
  else if (state.you.life <= 0 && state.foe.life <= 0) {
    state.winner = state.you.life >= state.foe.life ? 'you' : 'foe';
  }
  state.score = Math.max(0, state.you.life * 10 + (MAX_LIFE - state.foe.life) * 15 - state.round * 5);
  return events;
}

export function startNextRound(state) {
  state.round += 1;
  state.energyMax = Math.min(7, 2 + state.round);
  state.energy = state.energyMax;
  state.sacrificed = false;
  state.combo = '';
  draw(state.you, 5 - Math.min(5, state.you.hand.length) + (state.you.hand.length < 3 ? 1 : 0));
  draw(state.foe, 5 - Math.min(5, state.foe.hand.length));
  state.intent = pickIntent(state);
  state.phase = 'play';
}

export function counterHint(card) {
  const prey = SUITS[SUITS[card.suit].beats];
  return `${SUITS[card.suit].name} ${SUITS[card.suit].verb} ${prey.name} (+2)`;
}
