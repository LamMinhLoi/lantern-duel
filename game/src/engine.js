// Lantern Duel rules engine: pure state transitions, no DOM. The UI in
// main.js animates the events each action returns, and the AI reads the
// same state the player sees (its telegraphed intent is shown on the table).

import { CARD_BY_ID, buildDeck, makeRng } from './cards.js';

export const MAX_HAND = 7;
export const CHAIN_BONUS = 2; // 3rd and later cards each turn hit harder
export const SHIELD_CAP = 16;

export const OPPONENTS = {
  apprentice: { name: 'Pip, Lantern Apprentice', hp: 20, shield: 0, skill: 0.35,
    blurb: 'Still learning which end of the lance is lit.' },
  keeper: { name: 'Sora, Keeper of the Ninth Lantern', hp: 26, shield: 0, skill: 0.75,
    blurb: 'Has guarded the festival gate for twenty years.' },
  master: { name: 'Master Hana, First Flame', hp: 28, shield: 4, skill: 1,
    blurb: 'Her lantern has never once gone out.' },
};

function makeDuelist(name, hp, shield, rng) {
  return {
    name, hp, maxHp: hp, shield,
    deck: buildDeck(rng), hand: [], discard: [],
    flame: 0, flameCap: 4, chain: 0, fatigue: 0,
    stats: { played: 0, damage: 0, healed: 0, shielded: 0 },
  };
}

export function createGame({ seed = 1, difficulty = 'keeper' } = {}) {
  const rng = makeRng(seed);
  const foe = OPPONENTS[difficulty] ?? OPPONENTS.keeper;
  const state = {
    rng, difficulty, round: 1, turn: 'player', phase: 'title',
    player: makeDuelist('You, the Challenger', 24, 0, rng),
    ai: makeDuelist(foe.name, foe.hp, foe.shield, rng),
    lastPlayed: { player: null, ai: null },
    log: [], winner: null,
  };
  for (let i = 0; i < 3; i++) { drawCard(state, 'player'); drawCard(state, 'ai'); }
  return state;
}

/** Flame cap grows through the duel: 4, then +1 every two rounds, max 8. */
export function flameCapForRound(round) {
  return Math.min(4 + Math.floor((round - 1) / 2), 8);
}

export function drawCard(state, who) {
  const d = state[who];
  if (d.deck.length === 0) {
    // The lantern dims: an empty deck burns its owner, harder each time.
    d.fatigue += 1;
    const hurt = applyDamage(state, who, d.fatigue + 1, true);
    if (d.hp <= 0) state.winner = who === 'player' ? 'ai' : 'player';
    return [{ type: 'fatigue', who, amount: d.fatigue + 1, ...hurt }];
  }
  const card = d.deck.pop();
  if (d.hand.length >= MAX_HAND) {
    d.discard.push(card);
    return [{ type: 'burn', who, card }];
  }
  d.hand.push(card);
  return [{ type: 'draw', who, card }];
}

/** Damage soaks into shield first unless piercing. Returns the split. */
export function applyDamage(state, who, amount, pierce = false) {
  const d = state[who];
  let blocked = 0;
  if (!pierce && d.shield > 0) {
    blocked = Math.min(d.shield, amount);
    d.shield -= blocked;
    amount -= blocked;
  }
  d.hp = Math.max(0, d.hp - amount);
  return { blocked, dealt: amount };
}

export function startTurn(state, who) {
  const d = state[who];
  state.turn = who;
  d.flameCap = flameCapForRound(state.round);
  d.flame = d.flameCap;
  d.chain = 0;
  // Two fresh cards a turn keeps hands full and chains within reach.
  return [...drawCard(state, who), ...drawCard(state, who)];
}

export function canAfford(state, who, handIndex) {
  const id = state[who].hand[handIndex];
  return id !== undefined && CARD_BY_ID[id].cost <= state[who].flame;
}

/**
 * Play hand[handIndex] for `who`. Returns animation events; the caller
 * checks state.winner after each play. Chain: the 3rd+ card this turn
 * gets +2 to its number, so cheap cards combo into a finisher.
 */
export function playCard(state, who, handIndex) {
  const me = state[who];
  const foeWho = who === 'player' ? 'ai' : 'player';
  const foe = state[foeWho];
  const id = me.hand[handIndex];
  if (id === undefined || !canAfford(state, who, handIndex) || state.winner) return [];
  const def = CARD_BY_ID[id];
  me.hand.splice(handIndex, 1);
  me.discard.push(id);
  me.flame -= def.cost;
  me.chain += 1;
  me.stats.played += 1;
  state.lastPlayed[who] = id;
  const bonus = me.chain >= 3 ? CHAIN_BONUS : 0;
  const events = [{ type: 'play', who, card: id, chain: me.chain, bonus }];

  if (def.kind === 'strike' || def.kind === 'mirror') {
    let amount = def.kind === 'mirror'
      ? Math.min(me.shield, 10) + bonus
      : def.value + bonus;
    if (def.kind === 'mirror') me.shield = Math.floor(me.shield / 2);
    const hit = applyDamage(state, foeWho, amount);
    me.stats.damage += hit.dealt;
    events.push({ type: 'damage', who: foeWho, by: who, amount, ...hit });
  } else if (def.kind === 'guard') {
    const gained = Math.min(SHIELD_CAP - me.shield, def.value + bonus);
    me.shield += gained;
    me.stats.shielded += gained;
    events.push({ type: 'shield', who, amount: gained });
  } else if (def.kind === 'mend' || def.kind === 'tea') {
    const healed = Math.min(me.maxHp - me.hp, def.value + bonus);
    me.hp += healed;
    me.stats.healed += healed;
    events.push({ type: 'heal', who, amount: healed });
    if (def.kind === 'tea') events.push(...drawCard(state, who));
  } else if (def.kind === 'draw') {
    for (let i = 0; i < def.value; i++) events.push(...drawCard(state, who));
  } else if (def.kind === 'kindle') {
    me.flame += def.value;
    events.push({ type: 'kindle', who, amount: def.value });
  }

  if (foe.hp <= 0) state.winner = who;
  if (me.hp <= 0) state.winner = foeWho;
  return events;
}

/** What the opponent is telegraphing: its most dangerous affordable suit. */
export function aiIntent(state) {
  const ai = state.ai;
  const affordable = ai.hand.map((id) => CARD_BY_ID[id]).filter((d) => d.cost <= flameCapForRound(state.round + 1));
  if (affordable.some((d) => d.kind === 'strike' && d.value >= state.player.hp + state.player.shield)) return 'Lethal strike!';
  if (ai.hp <= 10 && affordable.some((d) => d.kind === 'mend' || d.kind === 'tea')) return 'Planning to mend';
  const strikes = affordable.filter((d) => d.kind === 'strike');
  if (strikes.length) return `Strike for up to ${Math.max(...strikes.map((d) => d.value))}`;
  if (affordable.some((d) => d.kind === 'guard')) return 'Raising a shield';
  return 'Gathering sparks';
}

/** Score one AI card; skill scales how greedily it takes the best line. */
export function aiScoreCard(state, handIndex) {
  const ai = state.ai;
  const def = CARD_BY_ID[ai.hand[handIndex]];
  const bonus = ai.chain + 1 >= 3 ? CHAIN_BONUS : 0;
  const playerGuard = state.player.hp + state.player.shield;
  switch (def.kind) {
    case 'strike': {
      const dmg = def.value + bonus;
      if (dmg >= playerGuard) return 100 + dmg; // lethal
      return dmg * 2 - def.cost;
    }
    case 'mirror': return Math.min(ai.shield, 10) * 2 - def.cost;
    case 'guard': return (state.player.shield >= 6 ? 4 : 7) + def.value - def.cost * 2;
    case 'mend': return ai.hp <= ai.maxHp - 6 ? 14 - def.cost : 1;
    case 'tea': return (ai.hp <= ai.maxHp - 3 ? 9 : 5) - def.cost;
    case 'draw': return ai.hand.length <= 3 ? 11 : 6;
    case 'kindle': return ai.hand.some((id) => CARD_BY_ID[id].cost > ai.flame) ? 12 : 3;
    default: return 0;
  }
}

/** Pick the AI's next card index, or -1 to end its turn. */
export function aiChooseCard(state) {
  const ai = state.ai;
  const skill = OPPONENTS[state.difficulty].skill;
  let best = -1;
  let bestScore = 2.5; // below this, holding the card is better
  for (let i = 0; i < ai.hand.length; i++) {
    if (!canAfford(state, 'ai', i)) continue;
    const noise = (state.rng() - 0.5) * 14 * (1 - skill);
    const score = aiScoreCard(state, i) + noise;
    if (score > bestScore) { bestScore = score; best = i; }
  }
  return best;
}
