// Lantern Duel: a 1v1 festival card duel against a lantern keeper.
// Click a card (or press 1-7) to play it, Space ends your turn. The
// opponent telegraphs its intent, plays its hand face-up one card at a
// time, and every third card in a turn gains a +2 chain bonus.

import { CARD_BY_ID, SUITS } from './cards.js';
import { OPPONENTS, aiChooseCard, createGame, playCard, startTurn } from './engine.js';
import { cardElement, duelistPanel, el, lanternSvg, opponentHand, playerHand, tableCentre } from './render.js';
import { isMuted, setMuted, sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const app = document.getElementById('app');
const floaters = document.getElementById('floaters');
const stage = document.getElementById('stage');

const ui = {
  screen: 'title',
  difficulty: 'keeper',
  seed: Number(params.get('seed')) || Math.floor(Math.random() * 1e9),
  state: null,
  selected: 0,
  busy: false,
  showHelp: false,
  log: 'The festival drums fall silent. Your move.',
};

function fitStage() {
  const scale = Math.min(innerWidth / 1280, innerHeight / 720);
  stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
}
addEventListener('resize', fitStage);
fitStage();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function lanternRow() {
  const row = el('div', 'lantern-row');
  const tints = [['#e5484d', '#7a1f24'], ['#f5b83d', '#7a5410'], ['#46a758', '#1f5230'],
    ['#3e8ef7', '#1d4470'], ['#e5484d', '#7a1f24'], ['#f5b83d', '#7a5410'],
    ['#46a758', '#1f5230'], ['#3e8ef7', '#1d4470'], ['#e5484d', '#7a1f24']];
  tints.forEach(([color, deep], i) => {
    const lamp = el('div', 'hanging');
    lamp.style.animationDelay = `${i * 0.45}s`;
    lamp.innerHTML = lanternSvg(color, deep, 'nova');
    row.append(lamp);
  });
  return row;
}

function floater(text, color, x, y) {
  const node = el('div', 'floater', text);
  node.style.color = color;
  node.style.left = `${x}px`;
  node.style.top = `${y}px`;
  floaters.append(node);
  setTimeout(() => node.remove(), 1200);
}

/** Turn engine events into log text, sounds and floating numbers. */
function narrate(events) {
  for (const ev of events) {
    const who = ev.who === 'player' ? 'You' : ui.state.ai.name.split(',')[0];
    if (ev.type === 'play') {
      const def = CARD_BY_ID[ev.card];
      ui.log = `${who} played ${def.name}${ev.bonus ? ` (chain +${ev.bonus}!)` : ''}.`;
      if (ev.bonus) sfx.chain(); else sfx.play();
    } else if (ev.type === 'damage') {
      const target = ev.who === 'player' ? 'you' : ui.state.ai.name.split(',')[0];
      ui.log = ev.blocked
        ? `${target === 'you' ? 'Your' : `${target}'s`} shield blocked ${ev.blocked}; ${ev.dealt} damage got through.`
        : `${ev.amount} damage to ${target}!`;
      if (ev.dealt >= 8) stage.classList.add('shake'), setTimeout(() => stage.classList.remove('shake'), 420);
      if (ev.blocked && ev.dealt === 0) sfx.blocked(); else sfx.strike(ev.dealt >= 8);
      floater(ev.dealt ? `-${ev.dealt} ♥` : 'BLOCKED', ev.dealt ? '#ff8a8a' : '#9fd0ff',
        ev.who === 'player' ? 150 : 150, ev.who === 'player' ? 470 : 120);
    } else if (ev.type === 'shield') {
      ui.log = `${who} gained ${ev.amount} shield.`;
      sfx.shield();
      floater(`+${ev.amount} ◆`, '#9fd0ff', 150, ev.who === 'player' ? 470 : 120);
    } else if (ev.type === 'heal') {
      ui.log = `${who} restored ${ev.amount} life.`;
      sfx.heal();
      floater(`+${ev.amount} ♥`, '#8fe3a0', 150, ev.who === 'player' ? 470 : 120);
    } else if (ev.type === 'kindle') {
      ui.log = `${who} kindled +${ev.amount} flame.`;
      sfx.kindle();
    } else if (ev.type === 'draw' && ev.who === 'player') {
      sfx.draw();
    } else if (ev.type === 'fatigue') {
      ui.log = `${who === 'You' ? 'Your' : `${who}'s`} lantern dims: ${ev.amount} fatigue damage.`;
    } else if (ev.type === 'burn') {
      ui.log = `${who === 'You' ? 'Your' : `${who}'s`} hand was full; a card burned away.`;
    }
  }
}

function render() {
  app.replaceChildren(lanternRow());
  if (ui.screen === 'title') app.append(titleScreen());
  else app.append(duelScreen());
  if (ui.state?.winner && ui.screen === 'duel') app.append(endScreen());
  if (ui.showHelp) app.append(helpScreen());
}

function titleScreen() {
  const wrap = el('div', 'overlay');
  const left = el('div', 'title-left');
  left.append(el('h1', 'game-title', 'Lantern Duel'));
  left.append(el('p', 'game-subtitle',
    'A 1v1 card duel under the festival lanterns. Strike, guard and mend ' +
    'with flame, chain three cards for a +2 bonus, and read your rival\u2019s ' +
    'telegraphed intent before it lands. First lantern to go dark loses.'));
  const legend = el('div', 'legend');
  for (const [key, label] of [['flame', '▲ Flame strikes'], ['guard', '◆ Guard shields'],
      ['mend', '✚ Mend heals'], ['star', '★ Star tricks']]) {
    const chip = el('span', 'legend-chip', label);
    chip.style.background = SUITS[key].color;
    legend.append(chip);
  }
  left.append(legend);
  const row = el('div', 'difficulty-row');
  for (const [key, foe] of Object.entries(OPPONENTS)) {
    const btn = el('button', `difficulty-btn${ui.difficulty === key ? ' chosen' : ''}`);
    btn.innerHTML = `<b>${foe.name.split(',')[0]} · ♥ ${foe.hp}</b>${foe.blurb}`;
    btn.addEventListener('click', () => { ui.difficulty = key; sfx.click(); render(); });
    row.append(btn);
  }
  left.append(row);
  const start = el('button', 'start-btn', '▶  Start the duel');
  start.addEventListener('click', () => startDuel());
  left.append(start);
  left.append(el('div', 'title-keys',
    'Mouse: click a card · Keys: 1-7 play · ←/→ choose · Enter play · Space end turn · H help · M mute'));
  const cards = el('div', 'title-cards');
  for (const id of ['nova', 'iron', 'jade', 'mirror']) cards.append(cardElement(id));
  wrap.append(left, cards);
  return wrap;
}

function duelScreen() {
  const state = ui.state;
  const wrap = el('div', 'duel');
  const top = el('div', 'duel-top');
  top.append(duelistPanel(state, 'ai'), opponentHand(state));
  const centre = tableCentre(state);
  const info = centre.querySelector('.centre-info');
  info.append(el('div', 'turn-banner',
    state.winner ? 'The duel is decided'
       : !ui.busy && state.turn === 'player' ? 'Your turn — play your cards' : `${state.ai.name.split(',')[0]} is playing…`));
  const log = el('div', 'log-line', ui.log);
  const bottom = el('div', 'duel-bottom');
  bottom.append(duelistPanel(state, 'player'));
  bottom.append(playerHand(state, {
    selected: ui.selected,
    interactive: !ui.busy && state.turn === 'player' && !state.winner,
    onPlay: (i) => playPlayerCard(i),
    onHover: (i) => { ui.selected = i; },
  }));
  const controls = el('div', 'side-controls');
  const endBtn = el('button', 'end-turn', 'End Turn ⏎');
  endBtn.disabled = ui.busy || state.turn !== 'player' || Boolean(state.winner);
  endBtn.addEventListener('click', () => endPlayerTurn());
  const row = el('div', 'controls-row');
  const helpBtn = el('button', 'small-btn', 'H · Help');
  helpBtn.addEventListener('click', () => { ui.showHelp = true; render(); });
  const muteBtn = el('button', 'small-btn', isMuted() ? 'M · Unmute' : 'M · Mute');
  muteBtn.addEventListener('click', () => { setMuted(!isMuted()); render(); });
  const restartBtn = el('button', 'small-btn', 'R · Restart');
  restartBtn.addEventListener('click', () => startDuel());
  row.append(helpBtn, muteBtn, restartBtn);
  controls.append(endBtn, row,
    el('div', 'keys-hint', 'Click a card or press 1-7.\nSpace ends your turn.\n3rd card each turn: +2.'));
  bottom.append(controls);
  wrap.append(top, centre, log, bottom);
  return wrap;
}

function endScreen() {
  const state = ui.state;
  const won = state.winner === 'player';
  const wrap = el('div', 'overlay');
  const card = el('div', 'end-card');
  card.append(el('h2', `end-title${won ? '' : ' lose'}`, won ? '★ VICTORY ★' : 'Your lantern dims…'));
  card.append(el('p', 'end-text', won
    ? `${state.ai.name} bows as the crowd cheers. The Ninth Lantern burns for you tonight — ${state.player.hp} life to spare.`
    : `${state.ai.name} keeps the gate. Your lantern flickers, but the festival comes again tomorrow.`));
  const stats = el('div', 'stats-grid');
  const p = state.player.stats;
  for (const [num, label] of [[state.round, 'Rounds'], [p.played, 'Cards played'],
      [p.damage, 'Damage dealt'], [p.healed + p.shielded, 'Healed + shielded']]) {
    const box = el('div', 'stat-box');
    box.append(el('div', 'stat-num', String(num)), el('div', 'stat-label', label));
    stats.append(box);
  }
  card.append(stats);
  const buttons = el('div', 'end-buttons');
  const again = el('button', 'start-btn', '▶  Duel again');
  again.addEventListener('click', () => startDuel());
  const title = el('button', 'start-btn', 'Change opponent');
  title.addEventListener('click', () => { ui.screen = 'title'; ui.state = null; render(); });
  buttons.append(again, title);
  card.append(buttons);
  wrap.append(card);
  return wrap;
}

function helpScreen() {
  const wrap = el('div', 'overlay');
  const card = el('div', 'help-card');
  card.innerHTML = `<h2>How to duel</h2><ul>
    <li>Each turn you draw two cards and your <b>flame ♨</b> refills (it grows as rounds pass). Cards cost flame — the orange circle.</li>
    <li><b>▲ Flame</b> deals damage, <b>◆ Guard</b> adds shield that soaks damage, <b>✚ Mend</b> restores life, <b>★ Star</b> draws cards or kindles extra flame.</li>
    <li><b>Chain:</b> the 3rd and later cards you play in one turn get <b>+2</b> to their number. Cheap cards first, finisher last!</li>
    <li>Your rival's <b>Intent</b> badge telegraphs its next move — shield up before a big strike, strike before it mends.</li>
    <li><b>Mirror Flame</b> turns your shield into damage. An empty deck burns its owner with growing fatigue.</li>
    <li>Keys: <b>1-7</b> play a card, <b>←/→</b> choose, <b>Enter</b> play chosen, <b>Space</b> end turn, <b>R</b> restart, <b>M</b> mute.</li>
    </ul>`;
  const close = el('button', 'start-btn', 'Back to the duel');
  close.addEventListener('click', () => { ui.showHelp = false; render(); });
  card.append(close);
  wrap.append(card);
  return wrap;
}

function startDuel() {
  ui.seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);
  ui.state = createGame({ seed: ui.seed, difficulty: ui.difficulty });
  ui.state.phase = 'duel';
  ui.screen = 'duel';
  ui.busy = false;
  ui.selected = 0;
  ui.log = `${ui.state.ai.name} lights the first lantern. Your move — you draw first.`;
  narrate(startTurn(ui.state, 'player'));
  ui.log = 'Your turn: click a card, or press 1-7. Space ends the turn.';
  sfx.turn();
  render();
}

async function playPlayerCard(index) {
  if (ui.busy || ui.state.turn !== 'player' || ui.state.winner) return;
  const events = playCard(ui.state, 'player', index);
  if (!events.length) return;
  ui.selected = Math.min(ui.selected, Math.max(0, ui.state.player.hand.length - 1));
  narrate(events);
  render();
  if (ui.state.winner) { sfx.win(); await sleep(900); render(); }
}

async function endPlayerTurn() {
  if (ui.busy || ui.state.turn !== 'player' || ui.state.winner) return;
  ui.busy = true;
  ui.log = `${ui.state.ai.name.split(',')[0]} takes the turn…`;
  render();
  await sleep(650);
  narrate(startTurn(ui.state, 'ai'));
  render();
  if (ui.state.winner) { sfx.win(); ui.busy = false; render(); return; }
  await sleep(550);
  // The opponent plays its hand face-up, one animated card at a time.
  for (let guard = 0; guard < 12 && !ui.state.winner; guard++) {
    const pick = aiChooseCard(ui.state);
    if (pick < 0) break;
    narrate(playCard(ui.state, 'ai', pick));
    render();
    await sleep(880);
  }
  if (ui.state.winner) {
    if (ui.state.winner === 'player') sfx.win(); else sfx.lose();
    ui.busy = false;
    render();
    return;
  }
  ui.state.round += 1;
  narrate(startTurn(ui.state, 'player'));
  if (ui.state.winner) { sfx.lose(); ui.busy = false; render(); return; }
  ui.log = `Round ${ui.state.round}. Your flame refills to ${ui.state.player.flameCap}. Your move.`;
  sfx.turn();
  ui.busy = false;
  ui.selected = 0;
  render();
}

addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { setMuted(!isMuted()); render(); return; }
  if (ui.showHelp) { if (key === 'h' || key === 'escape' || key === 'enter') { ui.showHelp = false; render(); } return; }
  if (ui.screen === 'title') {
    if (key === 'enter' || key === ' ') { event.preventDefault(); startDuel(); }
    if (key === '1') ui.difficulty = 'apprentice';
    if (key === '2') ui.difficulty = 'keeper';
    if (key === '3') ui.difficulty = 'master';
    render();
    return;
  }
  if (key === 'h') { ui.showHelp = true; render(); return; }
  if (key === 'r') { startDuel(); return; }
  if (ui.state?.winner) { if (key === 'enter') startDuel(); return; }
  if (ui.busy || ui.state.turn !== 'player') return;
  const handSize = ui.state.player.hand.length;
  if (/^[1-7]$/.test(key)) playPlayerCard(Number(key) - 1);
  else if (key === 'arrowleft') { ui.selected = (ui.selected + handSize - 1) % Math.max(1, handSize); render(); }
  else if (key === 'arrowright') { ui.selected = (ui.selected + 1) % Math.max(1, handSize); render(); }
  else if (key === 'enter') playPlayerCard(ui.selected);
  else if (key === ' ') { event.preventDefault(); endPlayerTurn(); }
});

/** Staged, deterministic scenes for screenshots (?shot=duel|win|lose). */
function stageShot(kind) {
  ui.difficulty = 'keeper';
  ui.state = createGame({ seed: ui.seed, difficulty: 'keeper' });
  const s = ui.state;
  s.phase = 'duel';
  ui.screen = 'duel';
  s.round = 4;
  s.player.hp = 17; s.player.shield = 5; s.player.flame = 5; s.player.flameCap = 5;
  s.player.hand = ['ember', 'iron', 'jade', 'spark', 'nova', 'kindle'];
  s.player.deck = s.player.deck.slice(0, 13);
  s.player.discard = ['paper', 'tea', 'lance'];
  s.ai.hp = 13; s.ai.shield = 3; s.ai.flame = 0; s.ai.flameCap = 5;
  s.ai.hand = ['lance', 'paper', 'ember', 'jade', 'kindle'];
  s.ai.deck = s.ai.deck.slice(0, 12);
  s.ai.discard = ['ember', 'spark', 'paper', 'tea'];
  s.lastPlayed = { player: 'lance', ai: 'paper' };
  s.player.stats = { played: 11, damage: 18, healed: 6, shielded: 12 };
  ui.log = 'Sora played Paper Shield. Intent: Strike for up to 6 — guard, mend, or finish with Festival Nova?';
  if (kind === 'win') {
    s.ai.hp = 0; s.winner = 'player'; s.round = 7;
    s.lastPlayed.player = 'nova';
    ui.log = 'Festival Nova! The whole street gasps.';
  }
  if (kind === 'lose') {
    s.player.hp = 0; s.winner = 'ai'; s.round = 8;
    s.lastPlayed.ai = 'nova';
    ui.log = 'Festival Nova from Sora. Your lantern goes dark.';
  }
  render();
}

const shot = params.get('shot');
if (shot === 'duel' || shot === 'win' || shot === 'lose') stageShot(shot);
else render();
