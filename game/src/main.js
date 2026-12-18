// Lantern Oath — turn flow, input and screens.
// Play cards from your hand, read the Keeper's telegraphed stance, then end
// the turn: the Keeper answers and every lane clashes at once.

import { SUITS, SUIT_KEYS, suitShapeSvg, makeCard } from './cards.js';
import {
  newGame, playCard, sacrifice, resolveClash, startNextRound,
  counterHint, MAX_LIFE,
} from './state.js';
import { keeperPlays, applyKeeperPlay, boardForecast } from './ai.js';
import { renderAll, floatText, shakeRow, lanternFlourish } from './render.js';
import { sound } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261218;
let state = newGame(seed);
let sacrificeMode = false;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const handlers = {
  get sacrificeMode() { return sacrificeMode; },
  onHandCard(card) {
    if (state.phase !== 'play') return;
    if (sacrificeMode) {
      const gone = sacrifice(state, card.id);
      sacrificeMode = false;
      if (gone) {
        sound.sacrifice();
        state.message = `You feed ${gone.name} to the flame: +1 energy, draw a card.`;
      }
    } else {
      const played = playCard(state, card.id);
      if (played) {
        sound.play(played.suit);
        state.message = `${played.name} takes its lane. ${counterHint(played)}.`;
      } else {
        state.message = card.cost > state.energy
          ? `Not enough energy for ${card.name} (cost ${card.cost}). Sacrifice a card for +1.`
          : 'Your board is full — four lanes only.';
      }
    }
    refresh();
  },
};

function refresh() {
  if (state.phase === 'play' && !state.combo) state.combo = '';
  renderAll(state, handlers);
}

function showOverlay({ art, title, text, button, suits = false }) {
  const overlay = document.getElementById('overlay');
  document.getElementById('overlayArt').textContent = art;
  document.getElementById('overlayTitle').textContent = title;
  document.getElementById('overlayText').textContent = text;
  document.getElementById('overlayBtn').textContent = button;
  document.getElementById('overlaySuits').innerHTML = suits
    ? SUIT_KEYS.map((key) => {
      const s = SUITS[key];
      return `<div class="suitChip">${suitShapeSvg(key, 46)}<b style="color:${s.color}">${s.name}</b><span>${s.verb} ${SUITS[s.beats].name}</span></div>`;
    }).join('')
    : '';
  overlay.classList.remove('hidden');
}

function hideOverlay() {
  document.getElementById('overlay').classList.add('hidden');
}

function titleScreen() {
  state.phase = 'title';
  state.message = 'The Keeper waits beyond the lanterns.';
  refresh();
  showOverlay({
    art: '🏮',
    title: 'Lantern Oath',
    text: 'A card duel of four elements. Play creatures into four lanes, '
      + 'read the Keeper\u2019s telegraphed stance, and clash: the stronger card '
      + 'in each lane snuffs the other lantern. Counter-suits strike at +2, '
      + 'kindred suits rally together, and three suits heal by Rainbow Oath. '
      + 'First lantern to 0 light loses.',
    button: 'Begin the duel',
    suits: true,
  });
}

function helpScreen() {
  showOverlay({
    art: '📜',
    title: 'How to play',
    text: 'Each round: spend energy to play hand cards into lanes (keys 1–5 or click). '
      + 'The Keeper\u2019s stance is shown top-left — SURGE plays strength, GUARD counters '
      + 'your suits, MEND heals. End the turn (Enter) and lanes clash: higher power wins '
      + 'the lane, excess damage hits the lantern, unopposed cards hit in full. '
      + 'Ember burns Grove, Grove roots Gale, Gale scatters Tide, Tide quenches Ember (+2). '
      + 'Same-suit allies give +1 each (Kindred); three different suits heal 3 (Rainbow Oath). '
      + 'Sacrifice (D) burns a hand card for +1 energy and a draw, once per round.',
    button: 'Back to the duel',
    suits: true,
  });
}

function endScreen() {
  const won = state.winner === 'you';
  state.phase = 'over';
  refresh();
  if (won) { sound.win(); lanternFlourish(); } else { sound.lose(); }
  showOverlay({
    art: won ? '🏮✨' : '🌑',
    title: won ? 'The Lantern Is Yours!' : 'Your Lantern Goes Dark',
    text: won
      ? `The Keeper bows and its lantern gutters out in round ${state.round}.\n`
        + `Your light: ${state.you.life}/${MAX_LIFE} · Score ${state.score}. The oath is kept.`
      : `The Keeper snuffs your flame in round ${state.round}.\n`
        + `Keeper light remaining: ${state.foe.life}/${MAX_LIFE} · Score ${state.score}. `
        + 'Read its stance, counter its suits, and try again.',
    button: 'Duel again',
  });
}

async function endTurn() {
  if (state.phase !== 'play') return;
  state.phase = 'keeper';
  sacrificeMode = false;
  state.message = 'The Keeper answers…';
  refresh();
  await wait(650);

  const { plays, heal } = keeperPlays(state);
  for (const cardId of plays) {
    const card = applyKeeperPlay(state, cardId);
    if (card) {
      sound.play(card.suit);
      state.message = `Keeper plays ${card.name} (${SUITS[card.suit].name} ${card.value}).`;
      refresh();
      await wait(560);
    }
  }
  if (heal) {
    state.foe.life = Math.min(MAX_LIFE, state.foe.life + heal);
    sound.heal();
    floatText('foeBoard', 1, `+${heal} 🏮`, 'good');
    state.message = `The Keeper mends its lantern for ${heal}.`;
    refresh();
    await wait(620);
  }

  state.phase = 'clash';
  state.message = '⚔ The lanes clash! ⚔';
  refresh();
  await wait(620);
  const events = resolveClash(state);
  let hurtYou = false;
  let hurtFoe = false;
  for (const event of events) {
    if (event.kind === 'hitFoe' || event.kind === 'winLane') {
      floatText('foeBoard', event.lane, `-${event.dmg} 🏮`, 'gold');
      hurtFoe = true;
    } else if (event.kind === 'hitYou' || event.kind === 'loseLane') {
      floatText('youBoard', event.lane, `-${event.dmg} 🏮`, 'hurt');
      hurtYou = true;
    } else if (event.kind === 'drawLane') {
      floatText('youBoard', event.lane, 'even!', 'gold');
    } else if (event.kind === 'healYou') {
      floatText('youBoard', 1, `+${event.dmg} 🌈`, 'good');
      sound.heal();
    } else if (event.kind === 'healFoe') {
      floatText('foeBoard', 1, `+${event.dmg} 🌈`, 'good');
    }
  }
  sound.clash(hurtFoe && !hurtYou);
  if (hurtYou) { shakeRow('youBoard'); sound.hurt(); }
  if (hurtFoe) shakeRow('foeBoard');
  refresh();
  await wait(1250);

  if (state.winner) { endScreen(); return; }
  startNextRound(state);
  sound.deal();
  state.message = `Round ${state.round}. ${boardForecast(state)}`;
  refresh();
}

function beginDuel() {
  state = newGame((Date.now() % 100000) + seed);
  state.phase = 'play';
  state.message = 'Your move: play cards into lanes, then end the turn.';
  hideOverlay();
  sound.deal();
  refresh();
}

// Screenshot states: honest, reachable positions posed for the camera.
function poseForShot(kind) {
  state = newGame(seed);
  state.phase = 'play';
  state.round = 4;
  state.energyMax = 6;
  state.energy = 3;
  state.you.life = 17;
  state.foe.life = 13;
  state.score = 320;
  state.intent = 'guard';
  state.you.board = [makeCard('ember', 8, 'sb1'), makeCard('grove', 6, 'sb2'), makeCard('tide', 5, 'sb3')];
  state.foe.board = [makeCard('grove', 9, 'sf1'), makeCard('gale', 7, 'sf2'), makeCard('ember', 4, 'sf3')];
  state.you.hand = [makeCard('gale', 9, 'sh1'), makeCard('tide', 8, 'sh2'), makeCard('ember', 3, 'sh3'), makeCard('grove', 10, 'sh4')];
  state.foe.hand = state.foe.hand.slice(0, 4);
  state.combo = 'Rainbow Oath: three suits — heal 3 at clash!';
  state.message = 'Round 4 — Ember burns Grove: your 8 beats its 9. End turn to clash!';
  if (kind === 'win') {
    state.winner = 'you'; state.foe.life = 0; state.you.life = 14; state.score = 565;
    refresh(); endScreen(); return;
  }
  if (kind === 'loss') {
    state.winner = 'foe'; state.you.life = 0; state.foe.life = 9; state.score = 180;
    refresh(); endScreen(); return;
  }
  hideOverlay();
  refresh();
}

document.getElementById('endBtn').addEventListener('click', endTurn);
document.getElementById('sacrificeBtn').addEventListener('click', () => {
  sacrificeMode = !sacrificeMode;
  state.message = sacrificeMode ? 'Choose a hand card to burn for +1 energy and a draw.' : boardForecast(state);
  refresh();
});
document.getElementById('helpBtn').addEventListener('click', helpScreen);
document.getElementById('soundBtn').addEventListener('click', (event) => {
  event.target.textContent = `Sound: ${sound.toggle() ? 'on' : 'off'}`;
});
document.getElementById('overlayBtn').addEventListener('click', () => {
  if (state.phase === 'play' || state.phase === 'keeper' || state.phase === 'clash') hideOverlay();
  else beginDuel();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    if (state.phase === 'title' || state.phase === 'over') beginDuel();
    else endTurn();
  } else if (event.key >= '1' && event.key <= '7') {
    const card = state.you.hand[Number(event.key) - 1];
    if (card) handlers.onHandCard(card);
  } else if (event.key.toLowerCase() === 'd') {
    document.getElementById('sacrificeBtn').click();
  } else if (event.key.toLowerCase() === 'h') {
    helpScreen();
  }
});

const shot = params.get('shot');
if (shot === 'play' || shot === 'win' || shot === 'loss') poseForShot(shot);
else titleScreen();
