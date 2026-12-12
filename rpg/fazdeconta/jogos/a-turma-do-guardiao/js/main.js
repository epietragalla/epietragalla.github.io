import { BOT_NAMES, ROLE_META } from './data/cards.js';
import { HEROES_DATA } from './data/heroes.js';
import { G, lobbyState, setGameState } from './state.js';
import { buildDeck80, drawCards, shuffle } from './engine/deck.js';
import { getRolesPool, registerRenderCallback } from './engine/rules.js';
import { registerActionsRenderCallback } from './engine/actions.js';
import { beginTurn, registerTurnCallbacks } from './engine/turns.js';
import { registerBotRenderCallback, runBotTurn } from './engine/bot-ai.js';
import { addLog, hideSpotlight, updatePrompt } from './ui/modals.js';
import { handleHumanEndTurn, handleHumanSkill, renderAll } from './ui/render.js';

// Conecta callbacks entre os módulos para evitar dependência circular
registerRenderCallback(renderAll);
registerActionsRenderCallback(renderAll);
registerBotRenderCallback(renderAll);
registerTurnCallbacks(renderAll, runBotTurn);

function updateRoleDistInfo() {
  const map = {
    4: '1 Guardião da Vila (revelado), 2 Bagunceiros da Nuvem e 1 Espião Solitário.',
    5: '1 Guardião da Vila (revelado), 1 Ajudante, 2 Bagunceiros da Nuvem e 1 Espião Solitário.',
    6: '1 Guardião da Vila (revelado), 1 Ajudante, 3 Bagunceiros da Nuvem e 1 Espião Solitário.',
    7: '1 Guardião da Vila (revelado), 2 Ajudantes, 3 Bagunceiros da Nuvem e 1 Espião Solitário.'
  };
  document.getElementById('roleDistInfo').innerHTML = `<strong>Distribuição (${lobbyState.playerCount} jogadores):</strong> ${map[lobbyState.playerCount]}`;
}

function returnToLobby() {
  setGameState(null);
  document.getElementById('gameScreen').classList.remove('active');
  document.getElementById('lobbyScreen').style.display = 'flex';
  document.getElementById('btnBackLobby').style.display = 'none';
}

function startNewGame() {
  const count = lobbyState.playerCount;
  let rolesPool = getRolesPool(count);
  let humanRole = lobbyState.roleChoice;

  if (humanRole === 'random') {
    rolesPool = shuffle(rolesPool);
    humanRole = rolesPool.pop();
  } else {
    const idx = rolesPool.indexOf(humanRole);
    rolesPool.splice(idx, 1);
    rolesPool = shuffle(rolesPool);
  }

  let heroesPool = shuffle(HEROES_DATA);
  let humanHero;
  if (lobbyState.heroChoice === 'random') {
    humanHero = heroesPool.pop();
  } else {
    const hIdx = heroesPool.findIndex(h => h.id === lobbyState.heroChoice);
    humanHero = heroesPool.splice(hIdx, 1)[0];
  }

  const players = [];
  const humanMaxHp = humanHero.hearts + (humanRole === 'guardiao' ? 1 : 0);
  players.push({
    id: 0,
    name: 'Você',
    isHuman: true,
    role: humanRole,
    revealed: humanRole === 'guardiao',
    hero: humanHero,
    hp: humanMaxHp,
    maxHp: humanMaxHp,
    alive: true,
    hand: [],
    weapon: null,
    equips: [],
    attacksPlayed: 0,
    suspicion: {}
  });

  const botNames = shuffle(BOT_NAMES);
  for (let i = 1; i < count; i++) {
    const r = rolesPool.pop();
    const h = heroesPool.pop();
    const maxHp = h.hearts + (r === 'guardiao' ? 1 : 0);
    players.push({
      id: i,
      name: `${botNames[i - 1]} (Bot)`,
      isHuman: false,
      role: r,
      revealed: r === 'guardiao',
      hero: h,
      hp: maxHp,
      maxHp: maxHp,
      alive: true,
      hand: [],
      weapon: null,
      equips: [],
      attacksPlayed: 0,
      suspicion: {}
    });
  }

  players.forEach(p => {
    players.forEach(other => {
      if (p.id !== other.id) p.suspicion[other.id] = 0;
    });
  });

  const deck = buildDeck80();
  const newGame = {
    players,
    deck,
    discard: [],
    turnIndex: players.findIndex(p => p.role === 'guardiao'),
    phase: 'idle',
    selectedCardId: null,
    pendingAction: null,
    gameOver: false
  };
  setGameState(newGame);

  players.forEach(p => {
    for (let c = 0; c < p.maxHp; c++) {
      drawCards(p, 1, true);
    }
  });

  document.getElementById('lobbyScreen').style.display = 'none';
  document.getElementById('gameScreen').classList.add('active');
  document.getElementById('btnBackLobby').style.display = 'inline-flex';
  document.getElementById('logFeed').innerHTML = '';
  hideSpotlight();

  const sheriff = players[newGame.turnIndex];
  addLog(`🏰 A aventura começou! <strong>${sheriff.name}</strong> é o <strong>Guardião da Vila</strong> e começa jogando.`, 'turn');
  renderAll();
  setTimeout(() => beginTurn(), 900);
}

function initLobby() {
  document.querySelectorAll('.speed-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      lobbyState.speed = btn.dataset.speed;
    });
  });

  const heroesGrid = document.getElementById('heroesGrid');
  let html = `
    <button type="button" class="hero-option active" data-hero="random">
      <div class="hero-opt-top"><span>🎲 Herói Aleatório</span><span>❤️❤️❤️(❤️)</span></div>
      <div class="hero-opt-desc">Deixe o destino de Vila Velha escolher um dos 16 heróis para você!</div>
    </button>
  `;
  HEROES_DATA.forEach(h => {
    html += `
      <button type="button" class="hero-option" data-hero="${h.id}">
        <div class="hero-opt-top"><span>${h.name}</span><span>${'❤️'.repeat(h.hearts)}</span></div>
        <div class="hero-opt-desc">${h.desc}</div>
      </button>
    `;
  });
  heroesGrid.innerHTML = html;

  document.getElementById('playerCountPills').addEventListener('click', e => {
    const btn = e.target.closest('.choice-btn');
    if (!btn) return;
    document.querySelectorAll('#playerCountPills .choice-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    lobbyState.playerCount = Number(btn.dataset.count);
    updateRoleDistInfo();
  });

  document.getElementById('roleChoicePills').addEventListener('click', e => {
    const btn = e.target.closest('.choice-btn');
    if (!btn) return;
    document.querySelectorAll('#roleChoicePills .choice-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    lobbyState.roleChoice = btn.dataset.role;
    const hint = document.getElementById('roleGoalHint');
    if (lobbyState.roleChoice === 'random') {
      hint.innerHTML = '<strong>Objetivo:</strong> Sorteado secretamente no início da partida!';
    } else {
      hint.innerHTML = `<strong>Seu Objetivo:</strong> ${ROLE_META[lobbyState.roleChoice].goal}`;
    }
  });

  heroesGrid.addEventListener('click', e => {
    const btn = e.target.closest('.hero-option');
    if (!btn) return;
    document.querySelectorAll('.hero-option').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    lobbyState.heroChoice = btn.dataset.hero;
  });

  document.getElementById('btnStartGame').addEventListener('click', startNewGame);

  // Controles de abertura e fechamento da Modal de Regras
  const rulesModal = document.getElementById('rulesModal');
  const closeRules = () => rulesModal.classList.remove('active');

  document.getElementById('btnOpenRules').addEventListener('click', () => rulesModal.classList.add('active'));
  document.getElementById('btnRulesLobby').addEventListener('click', () => rulesModal.classList.add('active'));
  document.getElementById('btnCloseRules').addEventListener('click', closeRules);
  document.getElementById('btnCloseRulesTop').addEventListener('click', closeRules);
  rulesModal.addEventListener('click', e => {
    if (e.target === rulesModal) closeRules();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && rulesModal.classList.contains('active')) closeRules();
  });

  document.getElementById('btnBackLobby').addEventListener('click', returnToLobby);
  document.getElementById('btnPlayAgain').addEventListener('click', () => {
    document.getElementById('gameOverModal').classList.remove('active');
    returnToLobby();
  });

  document.getElementById('btnEndTurn').addEventListener('click', handleHumanEndTurn);
  document.getElementById('btnCancelTarget').addEventListener('click', () => {
    if (!G) return;
    G.selectedCardId = null;
    G.pendingAction = null;
    updatePrompt('Seleção cancelada. Jogue uma carta ou passe o turno.');
    renderAll();
  });
  document.getElementById('btnUseSkill').addEventListener('click', handleHumanSkill);
}

initLobby();
