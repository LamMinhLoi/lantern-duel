// Lantern Duel card catalogue: every card is an original festival-lantern
// design. Four suits, told apart by colour AND shape so a hand reads at a
// glance: red flame triangles strike, blue shield diamonds guard, green
// cross lanterns mend, and gold stars bend the rules (draw / kindle).

export const SUITS = {
  flame: { label: 'Flame', icon: '▲', color: '#e5484d', deep: '#7a1f24' },
  guard: { label: 'Guard', icon: '◆', color: '#3e8ef7', deep: '#1d4470' },
  mend: { label: 'Mend', icon: '✚', color: '#46a758', deep: '#1f5230' },
  star: { label: 'Star', icon: '★', color: '#f5b83d', deep: '#7a5410' },
};

// kind: strike | guard | mend | draw | kindle | mirror | tea
// value: damage / shield / healing / cards drawn, before any chain bonus.
export const CARD_DEFS = [
  { id: 'ember', name: 'Ember Strike', suit: 'flame', cost: 1, kind: 'strike', value: 4,
    text: 'Deal 4 damage.', art: 'ember', copies: 5 },
  { id: 'lance', name: 'Lantern Lance', suit: 'flame', cost: 2, kind: 'strike', value: 6,
    text: 'Deal 6 damage.', art: 'lance', copies: 3 },
  { id: 'nova', name: 'Festival Nova', suit: 'flame', cost: 4, kind: 'strike', value: 10,
    text: 'Deal 10 damage. The whole street gasps.', art: 'nova', copies: 2 },
  { id: 'paper', name: 'Paper Shield', suit: 'guard', cost: 1, kind: 'guard', value: 3,
    text: 'Gain 3 shield.', art: 'paper', copies: 4 },
  { id: 'iron', name: 'Iron Lantern', suit: 'guard', cost: 2, kind: 'guard', value: 6,
    text: 'Gain 6 shield.', art: 'iron', copies: 2 },
  { id: 'jade', name: 'Jade Mend', suit: 'mend', cost: 2, kind: 'mend', value: 5,
    text: 'Restore 5 life.', art: 'jade', copies: 3 },
  { id: 'tea', name: 'Moon Tea', suit: 'mend', cost: 1, kind: 'tea', value: 2,
    text: 'Restore 2 life and draw a card.', art: 'tea', copies: 2 },
  { id: 'spark', name: 'Spark Draw', suit: 'star', cost: 1, kind: 'draw', value: 2,
    text: 'Draw 2 cards.', art: 'spark', copies: 2 },
  { id: 'kindle', name: 'Kindle', suit: 'star', cost: 0, kind: 'kindle', value: 2,
    text: 'Gain 2 flame this turn.', art: 'kindle', copies: 2 },
  { id: 'mirror', name: 'Mirror Flame', suit: 'star', cost: 3, kind: 'mirror', value: 0,
    text: 'Deal damage equal to your shield (max 10), then lose half of it.', art: 'mirror', copies: 1 },
];

export const CARD_BY_ID = Object.fromEntries(CARD_DEFS.map((d) => [d.id, d]));

/** A fresh 26-card deck (card ids), shuffled with the supplied rng. */
export function buildDeck(rng) {
  const deck = [];
  for (const def of CARD_DEFS) {
    for (let i = 0; i < def.copies; i++) deck.push(def.id);
  }
  return shuffle(deck, rng);
}

export function shuffle(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Deterministic rng (mulberry32) so ?seed= replays the same duel. */
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
