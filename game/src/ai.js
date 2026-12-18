// The Keeper's brain. It plays by its telegraphed stance, so a sharp player
// can bait a guard, race a surge, or burst through a mend.

import { BOARD_MAX } from './state.js';
import { SUITS, effectivePower } from './cards.js';

// Choose the Keeper's plays for this round. Returns card ids in play order,
// plus an optional heal when mending.
export function keeperPlays(state) {
  const foe = state.foe;
  let energy = Math.min(7, 2 + state.round);
  const room = BOARD_MAX - foe.board.length;
  if (room <= 0) return { plays: [], heal: 0 };

  const yourSuits = state.you.board.map((c) => c.suit);
  const scored = foe.hand.map((card) => {
    let score = card.value - card.cost * 0.6;
    if (state.intent === 'surge') score += card.value * 0.8;
    if (state.intent === 'guard') {
      // Prefer the suit that counters whatever you have committed.
      if (yourSuits.some((s) => SUITS[card.suit].beats === s)) score += 5;
      if (yourSuits.some((s) => SUITS[s].beats === card.suit)) score -= 4;
    }
    if (state.intent === 'mend' && card.suit === 'tide') score += 3;
    // Kindred synergy with cards already standing.
    score += foe.board.filter((c) => c.suit === card.suit).length * 1.5;
    return { card, score };
  }).sort((a, b) => b.score - a.score);

  const plays = [];
  for (const { card } of scored) {
    if (plays.length >= room) break;
    if (card.cost <= energy && card.value >= 3) {
      plays.push(card.id);
      energy -= card.cost;
    }
  }
  // Never pass with an empty board if anything is affordable.
  if (!plays.length && !foe.board.length) {
    const cheap = [...foe.hand].sort((a, b) => a.cost - b.cost)[0];
    if (cheap && cheap.cost <= energy) plays.push(cheap.id);
  }
  const heal = state.intent === 'mend' ? 4 : 0;
  return { plays, heal };
}

export function applyKeeperPlay(state, cardId) {
  const index = state.foe.hand.findIndex((c) => c.id === cardId);
  if (index < 0) return null;
  const [card] = state.foe.hand.splice(index, 1);
  state.foe.board.push(card);
  return card;
}

// A one-line read of the board, shown to help new players plan the clash.
export function boardForecast(state) {
  let mine = 0;
  let theirs = 0;
  const lanes = Math.max(state.you.board.length, state.foe.board.length);
  for (let lane = 0; lane < lanes; lane++) {
    const a = state.you.board[lane];
    const b = state.foe.board[lane];
    if (a) mine += effectivePower(a, state.you.board, b || null);
    if (b) theirs += effectivePower(b, state.foe.board, a || null);
  }
  if (!state.you.board.length) return 'Play cards, then end the turn to clash.';
  if (mine > theirs) return `Forecast: your board leads ${mine} to ${theirs}.`;
  if (theirs > mine) return `Forecast: Keeper leads ${theirs} to ${mine} — counter its suits!`;
  return `Forecast: dead even at ${mine}. One more card tips it.`;
}
