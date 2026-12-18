// Rendering: builds card elements and paints the whole table from state.
// Cards are DOM so they can slide, flip and snap with CSS transitions.

import { SUITS, suitShapeSvg, effectivePower } from './cards.js';
import { MAX_LIFE, BOARD_MAX, INTENT_LABEL, canPlay } from './state.js';

const $ = (id) => document.getElementById(id);

export function cardElement(card, options = {}) {
  const suit = SUITS[card.suit];
  const el = document.createElement('div');
  el.className = `card suit-${card.suit}${options.board ? ' onBoard' : ''}${options.playable ? ' playable' : ''}${options.dim ? ' dim' : ''}`;
  el.dataset.cardId = card.id;
  el.style.setProperty('--suit', suit.color);
  el.style.setProperty('--deep', suit.deep);
  el.style.setProperty('--glow', suit.glow);
  const power = options.power ?? card.value;
  const boosted = power !== card.value;
  el.innerHTML = `
    <div class="cardTop"><span class="cardValue">${card.value}</span>
      <span class="cardCost" title="Energy cost">${card.cost}</span></div>
    <div class="cardArt">${suitShapeSvg(card.suit, options.board ? 46 : 54)}</div>
    <div class="cardName">${card.name}</div>
    <div class="cardSuit">${suit.name} ${suit.verb} ${SUITS[suit.beats].name}</div>
    <div class="cardPower${boosted ? ' boosted' : ''}" title="Clash power">⚔ ${power}</div>
    ${options.keyHint ? `<div class="keyHint">${options.keyHint}</div>` : ''}`;
  if (options.onClick) {
    el.addEventListener('click', () => options.onClick(card));
    el.setAttribute('role', 'button');
    el.title = `${card.name} — power ${card.value}, cost ${card.cost}. ${suit.name} ${suit.verb} ${SUITS[suit.beats].name} (+2).`;
  }
  return el;
}

export function cardBackElement() {
  const el = document.createElement('div');
  el.className = 'card back';
  el.innerHTML = '<div class="backLantern">✦</div>';
  return el;
}

function emptySlot(label) {
  const el = document.createElement('div');
  el.className = 'slot';
  el.textContent = label;
  return el;
}

export function renderAll(state, handlers) {
  // Life totals
  $('foeLifeFill').style.width = `${(state.foe.life / MAX_LIFE) * 100}%`;
  $('youLifeFill').style.width = `${(state.you.life / MAX_LIFE) * 100}%`;
  $('foeLifeText').textContent = `🏮 ${state.foe.life} / ${MAX_LIFE}`;
  $('youLifeText').textContent = `🏮 ${state.you.life} / ${MAX_LIFE}`;
  $('roundNum').textContent = state.round;
  const intent = INTENT_LABEL[state.intent];
  $('intent').innerHTML = `<b>${intent.icon}</b> ${intent.text}`;

  // Keeper hand as backs
  const foeHand = $('foeHand');
  foeHand.replaceChildren(...state.foe.hand.map(() => cardBackElement()));

  // Boards, lane by lane, with live effective power
  const foeBoard = $('foeBoard');
  foeBoard.replaceChildren();
  for (let lane = 0; lane < BOARD_MAX; lane++) {
    const card = state.foe.board[lane];
    foeBoard.append(card
      ? cardElement(card, { board: true, power: effectivePower(card, state.foe.board, state.you.board[lane] || null) })
      : emptySlot('·'));
  }
  const youBoard = $('youBoard');
  youBoard.replaceChildren();
  for (let lane = 0; lane < BOARD_MAX; lane++) {
    const card = state.you.board[lane];
    youBoard.append(card
      ? cardElement(card, { board: true, power: effectivePower(card, state.you.board, state.foe.board[lane] || null) })
      : emptySlot('your lane'));
  }

  // Your hand, fanned, playable cards lit
  const hand = $('youHand');
  hand.replaceChildren();
  state.you.hand.forEach((card, i) => {
    const playable = canPlay(state, card);
    const el = cardElement(card, {
      playable,
      dim: state.phase === 'play' && !playable && !handlers.sacrificeMode,
      keyHint: i + 1,
      onClick: handlers.onHandCard,
    });
    const tilt = (i - (state.you.hand.length - 1) / 2) * 3;
    el.style.setProperty('--tilt', `${tilt}deg`);
    el.style.animationDelay = `${i * 70}ms`;
    hand.append(el);
  });

  // Energy pips and deck counts
  const energy = $('energy');
  energy.innerHTML = '<span class="energyLabel">Energy</span>' + Array.from(
    { length: state.energyMax },
    (_, i) => `<span class="pip${i < state.energy ? ' lit' : ''}"></span>`,
  ).join('') + `<b>${state.energy}/${state.energyMax}</b>`;
  $('deckInfo').textContent = `Deck ${state.you.deck.length} · Keeper deck ${state.foe.deck.length} · Score ${state.score}`;

  $('message').textContent = state.message;
  $('comboBanner').textContent = state.combo || '';
  $('endBtn').disabled = state.phase !== 'play';
  $('sacrificeBtn').disabled = state.phase !== 'play' || state.sacrificed;
  $('sacrificeBtn').classList.toggle('armed', handlers.sacrificeMode);
  $('sacrificeBtn').firstChild.textContent = handlers.sacrificeMode ? 'Pick a card to sacrifice ' : 'Sacrifice a card ';
}

// Floating damage / heal numbers over a board row.
export function floatText(rowId, lane, text, className) {
  const row = $(rowId);
  const slot = row.children[Math.min(lane, row.children.length - 1)];
  if (!slot) return;
  const rect = slot.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `floatText ${className}`;
  el.textContent = text;
  el.style.left = `${rect.left + rect.width / 2}px`;
  el.style.top = `${rect.top + 10}px`;
  $('fx').append(el);
  setTimeout(() => el.remove(), 1500);
}

export function shakeRow(rowId) {
  const row = $(rowId);
  row.classList.remove('shake');
  void row.offsetWidth;
  row.classList.add('shake');
}

// Rising lanterns for the win flourish.
export function lanternFlourish(count = 26) {
  const fx = $('fx');
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'risingLantern';
    el.textContent = '🏮';
    el.style.left = `${4 + Math.random() * 92}vw`;
    el.style.animationDelay = `${Math.random() * 1.6}s`;
    el.style.fontSize = `${22 + Math.random() * 30}px`;
    fx.append(el);
    setTimeout(() => el.remove(), 5200);
  }
}
