import { ROLE_META } from '../data/cards.js';
import { G } from '../state.js';
import { addLog, askYesNo } from '../ui/modals.js';
import { checkSuzyLafayette, discardCardObj, drawCards, removeFromHand } from './deck.js';

let renderCallback = () => {};
export function registerRenderCallback(fn) {
  renderCallback = fn;
}

export function getRolesPool(count) {
  if (count === 4) return ['guardiao', 'espiao', 'bagunceiro', 'bagunceiro'];
  if (count === 5) return ['guardiao', 'espiao', 'bagunceiro', 'bagunceiro', 'ajudante'];
  if (count === 6) return ['guardiao', 'espiao', 'bagunceiro', 'bagunceiro', 'bagunceiro', 'ajudante'];
  return ['guardiao', 'espiao', 'bagunceiro', 'bagunceiro', 'bagunceiro', 'ajudante', 'ajudante'];
}

export function getAlivePlayers() {
  return G.players.filter(p => p.alive);
}

export function nextAliveTurnIndex(currentIdx) {
  const total = G.players.length;
  for (let step = 1; step <= total; step++) {
    const nextIdx = (currentIdx + step) % total;
    if (G.players[nextIdx].alive) return nextIdx;
  }
  return currentIdx;
}

export function getDistance(fromPlayer, toPlayer) {
  if (fromPlayer.id === toPlayer.id) return 0;
  const alive = getAlivePlayers();
  const idxA = alive.findIndex(p => p.id === fromPlayer.id);
  const idxB = alive.findIndex(p => p.id === toPlayer.id);
  if (idxA === -1 || idxB === -1) return 99;

  const n = alive.length;
  const cw = (idxB - idxA + n) % n;
  const ccw = (idxA - idxB + n) % n;
  let dist = Math.min(cw, ccw);

  if (toPlayer.equips.some(e => e.key === 'cavalo')) dist += 1;
  if (toPlayer.hero.id === 'fada') dist += 1;

  if (fromPlayer.equips.some(e => e.key === 'lente')) dist -= 1;
  if (fromPlayer.hero.id === 'arqueiro') dist -= 1;

  return Math.max(1, dist);
}

export function getPlayerRange(player) {
  return player.weapon ? player.weapon.range : 1;
}

export function canPlayAttack(player) {
  if (player.hero.id === 'samurai') return true;
  if (player.weapon && player.weapon.unlimitedAttack) return true;
  return player.attacksPlayed < 1;
}

export function isValidTargetForPending(actor, target, action) {
  if (!target.alive || target.id === actor.id) return false;
  if (action.type === 'attack') return getDistance(actor, target) <= getPlayerRange(actor);
  if (action.type === 'desafio') return true;
  if (action.type === 'teia') return target.role !== 'guardiao' && !target.equips.some(e => e.key === 'teia');
  if (action.type === 'mao_leve') return getDistance(actor, target) <= 1 && (target.hand.length > 0 || target.weapon || target.equips.length > 0);
  if (action.type === 'vento') return target.hand.length > 0 || target.weapon || target.equips.length > 0;
  return false;
}

export function triggerSeatAnim(playerId, animClass) {
  const el = playerId === 0
    ? document.getElementById('humanZone')
    : document.querySelector(`.bot-seat[data-pid="${playerId}"]`);
  if (!el) return;
  el.classList.remove(animClass);
  void el.offsetWidth;
  el.classList.add(animClass);
}

export function healPlayer(player, amount) {
  if (!player.alive) return;
  const before = player.hp;
  player.hp = Math.min(player.maxHp, player.hp + amount);
  if (player.hp > before) {
    triggerSeatAnim(player.id, 'heal-anim');
  }
}

export function registerHostility(actor, target, actionType = 'attack') {
  if (!actor || !target || actor.id === target.id) return;

  // Peso da ação na leitura social dos bots
  const weights = {
    attack: 4,
    duel: 4,
    trap: 3,    // Teia Pegajosa
    control: 2  // Mão Leve / Vento Forte
  };
  const weight = weights[actionType] || 2;

  G.players.forEach(observer => {
    if (observer.isHuman || observer.id === actor.id) return;

    const currentTargetSuspicion = observer.suspicion[target.id] || 0;
    let delta = 0;

    if (target.role === 'guardiao') {
      // Quem mexe com o Guardião revela forte tendência de ser Bagunceiro
      delta = weight;
    } else if (currentTargetSuspicion >= 3) {
      // Quem ataca alguém que já atacou o Guardião parece ser Ajudante (ou Espião disfarçado)
      delta = -Math.ceil(weight * 0.6);
    } else if (currentTargetSuspicion <= -3) {
      // Quem ataca um provável Ajudante parece ser Bagunceiro
      delta = Math.ceil(weight * 0.5);
    }

    observer.suspicion[actor.id] = (observer.suspicion[actor.id] || 0) + delta;
  });
}

export async function applyDamage(target, amount, sourcePlayer) {
  target.hp -= amount;
  triggerSeatAnim(target.id, 'hit-anim');
  addLog(`💔 <strong>${target.name}</strong> perdeu ${amount} ❤️ (restam ${Math.max(0, target.hp)} ❤️).`, 'attack');
  renderCallback();

  if (target.hp <= 0 && getAlivePlayers().length > 2) {
    while (target.hp <= 0) {
      const beerIdx = target.hand.findIndex(c => c.key === 'pocao');
      if (beerIdx === -1) break;

      if (target.isHuman) {
        const save = await askYesNo(
          '🧪 Último Coração!',
          'Seus Corações acabaram! Deseja beber uma <strong>Poção de Cura</strong> agora para continuar acordado?',
          'Usar Poção de Cura (+1 ❤️)',
          'Desmaiar de Cansaço'
        );
        if (!save) break;
      }
      const beerCard = removeFromHand(target, target.hand[beerIdx].uid);
      discardCardObj(beerCard);
      target.hp += 1;
      addLog(`🧪 <strong>${target.name}</strong> usou uma <strong>Poção de Cura</strong> no último segundo e continuou de pé!`, 'heal');
      renderCallback();
    }
  }

  if (target.hp <= 0) {
    await handlePlayerFaint(target, sourcePlayer);
    return;
  }

  for (let i = 0; i < amount; i++) {
    if (target.hero.id === 'guerreiro') {
      drawCards(target, 1, true);
      addLog(`🛡️ <strong>${target.name} (O Guerreiro)</strong> comprou +1 carta pelo dano sofrido!`, 'special');
    }
    if (target.hero.id === 'ninja' && sourcePlayer && sourcePlayer.id !== target.id && sourcePlayer.hand.length > 0) {
      const rIdx = Math.floor(Math.random() * sourcePlayer.hand.length);
      const [stolen] = sourcePlayer.hand.splice(rIdx, 1);
      checkSuzyLafayette(sourcePlayer);
      target.hand.push(stolen);
      addLog(`🥷 <strong>${target.name} (A Ninja)</strong> pegou 1 carta da mão de <strong>${sourcePlayer.name}</strong>!`, 'special');
    }
  }
  renderCallback();
}

export async function handlePlayerFaint(target, sourcePlayer) {
  target.hp = 0;
  target.alive = false;
  target.revealed = true;
  addLog(`😴 <strong>${target.name}</strong> desmaiou de cansaço! Seu papel secreto era: <strong>${ROLE_META[target.role].label}</strong>!`, 'turn');

  const mago = getAlivePlayers().find(p => p.hero.id === 'mago' && p.id !== target.id);
  const allCards = [...target.hand, ...target.equips, ...(target.weapon ? [target.weapon] : [])];
  target.hand = [];
  target.equips = [];
  target.weapon = null;

  if (mago && allCards.length > 0) {
    mago.hand.push(...allCards);
    addLog(`🧙 <strong>${mago.name} (O Mago)</strong> recolheu todas as ${allCards.length} cartas deixadas por <strong>${target.name}</strong>!`, 'special');
  } else {
    allCards.forEach(discardCardObj);
  }

  if (checkVictoryConditions()) return;

  if (target.role === 'bagunceiro' && sourcePlayer && sourcePlayer.alive) {
    addLog(`🎁 Recompensa! <strong>${sourcePlayer.name}</strong> derrubou um Bagunceiro e comprou <strong>+3 cartas</strong>!`, 'heal');
    drawCards(sourcePlayer, 3, true);
  }

  if (target.role === 'ajudante' && sourcePlayer && sourcePlayer.role === 'guardiao' && sourcePlayer.alive) {
    addLog(`😱 Ops! O <strong>Guardião (${sourcePlayer.name})</strong> derrubou um Ajudante e descartou toda a sua mão!`, 'attack');
    sourcePlayer.hand.forEach(discardCardObj);
    sourcePlayer.hand = [];
  }

  renderCallback();
}

export function checkVictoryConditions() {
  const guardiao = G.players.find(p => p.role === 'guardiao');
  const alive = getAlivePlayers();
  const bagunceirosAlive = alive.filter(p => p.role === 'bagunceiro').length;
  const espioesAlive = alive.filter(p => p.role === 'espiao').length;

  if (!guardiao.alive) {
    if (alive.length === 1 && alive[0].role === 'espiao') {
      triggerGameOver(
        '🕵️ Vitória do Espião Solitário!',
        `${alive[0].name} manipulou todos e foi o último herói acordado em Vila Velha!`,
        p => p.role === 'espiao'
      );
    } else {
      triggerGameOver(
        '⚡ Vitória dos Bagunceiros da Nuvem!',
        'O Guardião da Vila tirou um belo cochilo e a bagunça tomou conta de Vila Velha!',
        p => p.role === 'bagunceiro'
      );
    }
    return true;
  }

  if (bagunceirosAlive === 0 && espioesAlive === 0) {
    triggerGameOver(
      '👑 Vitória do Guardião da Vila e Ajudantes!',
      'A paz voltou à Terra da Chuva Miúda e todos os bagunceiros foram derrotados!',
      p => p.role === 'guardiao' || p.role === 'ajudante'
    );
    return true;
  }

  return false;
}

function triggerGameOver(title, subtitle, isWinnerFn) {
  G.gameOver = true;
  G.phase = 'gameover';
  G.players.forEach(p => p.revealed = true);
  renderCallback();

  document.getElementById('winnerTitle').textContent = title;
  document.getElementById('winnerSubtitle').textContent = subtitle;

  const tbody = document.getElementById('revealTableBody');
  tbody.innerHTML = G.players.map(p => {
    const won = isWinnerFn(p);
    return `
      <tr style="${won ? 'background:#fff9db;font-weight:700;' : ''}">
        <td>${p.name} ${won ? '🏆' : ''}</td>
        <td>${p.hero.name}</td>
        <td><span class="role-chip ${ROLE_META[p.role].css}">${ROLE_META[p.role].label}</span></td>
        <td>${p.alive ? '😊 Acordado' : '😴 Desmaiado'}</td>
      </tr>
    `;
  }).join('');

  document.getElementById('gameOverModal').classList.add('active');
}
