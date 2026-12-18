// DOM rendering for Lantern Duel: card faces with big readable costs and
// values, duelist panels with life/shield/flame, and the festival table.
// All art is inline SVG drawn here — the game ships no image files.

import { CARD_BY_ID, SUITS } from './cards.js';
import { aiIntent, canAfford } from './engine.js';

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Small original lantern illustration, tinted per card. */
export function lanternSvg(color, deep, motif) {
  const glyph = { ember: '▲', lance: '➤', nova: '✦', paper: '◆', iron: '⬢',
    jade: '✚', tea: '☾', spark: '★', kindle: '♨', mirror: '◐' }[motif] ?? '✦';
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <line x1="50" y1="2" x2="50" y2="14" stroke="${deep}" stroke-width="3"/>
    <rect x="38" y="12" width="24" height="7" rx="2" fill="${deep}"/>
    <ellipse cx="50" cy="52" rx="34" ry="34" fill="${color}"/>
    <ellipse cx="50" cy="52" rx="24" ry="34" fill="none" stroke="${deep}" stroke-width="2" opacity="0.55"/>
    <ellipse cx="50" cy="52" rx="12" ry="34" fill="none" stroke="${deep}" stroke-width="2" opacity="0.55"/>
    <line x1="16" y1="52" x2="84" y2="52" stroke="${deep}" stroke-width="2" opacity="0.55"/>
    <circle cx="50" cy="52" r="15" fill="#fff7e0" opacity="0.92"/>
    <text x="50" y="60" text-anchor="middle" font-size="19" fill="${deep}" font-weight="bold">${glyph}</text>
    <rect x="40" y="84" width="20" height="6" rx="2" fill="${deep}"/>
    <line x1="44" y1="90" x2="44" y2="99" stroke="${color}" stroke-width="3"/>
    <line x1="50" y1="90" x2="50" y2="99" stroke="${deep}" stroke-width="3"/>
    <line x1="56" y1="90" x2="56" y2="99" stroke="${color}" stroke-width="3"/>
  </svg>`;
}

/** A face-up card. opts: {playable, selected, small, keyHint} */
export function cardElement(cardId, opts = {}) {
  const def = CARD_BY_ID[cardId];
  const suit = SUITS[def.suit];
  const card = el('div', `card suit-${def.suit}${opts.small ? ' card-small' : ''}`);
  card.style.setProperty('--suit', suit.color);
  card.style.setProperty('--suit-deep', suit.deep);
  if (opts.playable === false) card.classList.add('card-unaffordable');
  if (opts.selected) card.classList.add('card-selected');
  card.dataset.cardId = cardId;

  const head = el('div', 'card-head');
  const cost = el('div', 'card-cost', String(def.cost));
  cost.title = `${def.cost} flame`;
  head.append(cost, el('div', 'card-name', def.name), el('div', 'card-suit', suit.icon));
  const art = el('div', 'card-art');
  art.innerHTML = lanternSvg(suit.color, suit.deep, def.art);
  const value = def.kind === 'mirror' ? 'X' : String(def.value);
  const kindWord = { strike: 'DMG', guard: 'SHIELD', mend: 'HEAL', tea: 'HEAL',
    draw: 'DRAW', kindle: 'FLAME', mirror: 'DMG' }[def.kind];
  const big = el('div', 'card-value', `${suit.icon} ${value} ${kindWord}`);
  const text = el('div', 'card-text', def.text);
  card.append(head, art, big, text);
  if (opts.keyHint) card.append(el('div', 'card-key', opts.keyHint));
  return card;
}

/** A face-down card back for the opponent's hand and the decks. */
export function cardBackElement(label = '') {
  const back = el('div', 'card-back');
  back.innerHTML = lanternSvg('#f5b83d', '#5b3a10', 'nova');
  if (label) back.append(el('div', 'card-back-label', label));
  return back;
}

function flamePips(flame, cap) {
  const wrap = el('span', 'flame-pips');
  const total = Math.max(cap, flame);
  for (let i = 0; i < total; i++) {
    wrap.append(el('span', `pip${i < flame ? ' pip-lit' : ''}`, '●'));
  }
  return wrap;
}

/** Name, life bar, shield, flame and deck counts for one duelist. */
export function duelistPanel(state, who) {
  const d = state[who];
  const panel = el('div', `duelist duelist-${who}${state.turn === who && !state.winner ? ' duelist-active' : ''}`);
  const top = el('div', 'duelist-top');
  top.append(el('div', 'duelist-name', d.name));
  const hp = el('div', 'duelist-hp', `♥ ${d.hp} / ${d.maxHp}`);
  top.append(hp);
  const bar = el('div', 'hp-bar');
  const fill = el('div', 'hp-fill');
  fill.style.width = `${Math.max(0, (d.hp / d.maxHp) * 100)}%`;
  if (d.hp <= d.maxHp * 0.3) fill.classList.add('hp-low');
  bar.append(fill);
  const meta = el('div', 'duelist-meta');
  meta.append(el('span', 'shield-badge', `◆ Shield ${d.shield}`));
  meta.append(flamePips(d.flame, d.flameCap));
  meta.append(el('span', 'deck-count', `Deck ${d.deck.length} · Discard ${d.discard.length}`));
  panel.append(top, bar, meta);
  if (who === 'ai' && !state.winner) {
    panel.append(el('div', 'intent-badge', `Intent: ${aiIntent(state)}`));
  }
  return panel;
}

/** The player's fanned hand; onPlay(index) fires for affordable cards. */
export function playerHand(state, { selected, interactive, onPlay, onHover }) {
  const hand = el('div', 'hand hand-player');
  state.player.hand.forEach((cardId, i) => {
    const playable = interactive && canAfford(state, 'player', i);
    const card = cardElement(cardId, {
      playable: interactive ? playable : true,
      selected: selected === i,
      keyHint: String(i + 1),
    });
    card.style.setProperty('--tilt', `${(i - (state.player.hand.length - 1) / 2) * 2.2}deg`);
    if (interactive) {
      card.addEventListener('click', () => { if (playable) onPlay(i); });
      card.addEventListener('mouseenter', () => onHover(i));
    }
    hand.append(card);
  });
  if (state.player.hand.length === 0) hand.append(el('div', 'hand-empty', 'No cards in hand — end your turn.'));
  return hand;
}

/** The opponent's hand as a fan of card backs, count always visible. */
export function opponentHand(state) {
  const hand = el('div', 'hand hand-ai');
  state.ai.hand.forEach((_, i) => {
    const back = cardBackElement();
    back.style.setProperty('--tilt', `${(i - (state.ai.hand.length - 1) / 2) * 3}deg`);
    hand.append(back);
  });
  hand.append(el('div', 'hand-count', `${state.ai.hand.length} cards`));
  return hand;
}

/** Centre of the table: last card each side played, chain and round. */
export function tableCentre(state) {
  const centre = el('div', 'table-centre');
  for (const who of ['ai', 'player']) {
    const wrap = el('div', 'played-wrap');
    wrap.append(el('div', 'played-label', who === 'ai' ? `${state.ai.name.split(',')[0]} played` : 'You played'));
    const slot = el('div', `played-slot played-${who}`);
    const id = state.lastPlayed[who];
    if (id) slot.append(cardElement(id, { small: true }));
    else slot.append(el('div', 'played-empty', who === 'ai' ? 'Opponent plays here' : 'You play here'));
    wrap.append(slot);
    centre.append(wrap);
  }
  const info = el('div', 'centre-info');
  info.append(el('div', 'round-badge', `Round ${state.round}`));
  const chain = state[state.turn]?.chain ?? 0;
  info.append(el('div', 'chain-badge', chain >= 2 ? `Chain x${chain}${chain >= 2 ? ' · next card +2' : ''}` : 'Play 3 cards: 3rd gets +2'));
  centre.append(info);
  return centre;
}
