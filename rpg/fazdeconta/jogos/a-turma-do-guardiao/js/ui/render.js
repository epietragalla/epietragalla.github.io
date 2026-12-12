import { ROLE_META } from '../data/cards.js';
import { ICONS } from '../data/icons.js';
import { G } from '../state.js';
import { discardCardObj, removeFromHand } from '../engine/deck.js';
import {
  canPlayAttack,
  getAlivePlayers,
  getDistance,
  getPlayerRange,
  healPlayer,
  isValidTargetForPending
} from '../engine/rules.js';
import {
  playCardImmediate,
  resolveAttack,
  resolveDuel,
  resolveStealOrDiscard
} from '../engine/actions.js';
import { advanceToNextPlayer, startDiscardPhase } from '../engine/turns.js';
import { addLog, promptDiscardCards, renderSmallCardHTML, updatePrompt } from './modals.js';

export function isCardPlayableByHuman(card) {
  if (!G || G.phase !== 'action' || G.players[G.turnIndex].id !== 0) return false;
  const me = G.players[0];

  if (card.key === 'esquiva' && me.hero.id !== 'dancarina') return false;
  if (card.key === 'ataque' || (card.key === 'esquiva' && me.hero.id === 'dancarina')) {
    if (!canPlayAttack(me)) return false;
    return getAlivePlayers().some(o => o.id !== me.id && getDistance(me, o) <= getPlayerRange(me));
  }
  if (card.key === 'pocao') {
    return me.hp < me.maxHp && getAlivePlayers().length > 2;
  }
  if (card.key === 'mao_leve') {
    return getAlivePlayers().some(o => o.id !== me.id && getDistance(me, o) <= 1 && (o.hand.length > 0 || o.weapon || o.equips.length > 0));
  }
  if (card.key === 'vento') {
    return getAlivePlayers().some(o => o.id !== me.id && (o.hand.length > 0 || o.weapon || o.equips.length > 0));
  }
  if (card.key === 'teia') {
    return getAlivePlayers().some(o => o.id !== me.id && o.role !== 'guardiao' && !o.equips.some(e => e.key === 'teia'));
  }
  if (card.color === 'blue' && card.target === 'equip' && !card.range) {
    return !me.equips.some(e => e.key === card.key);
  }
  return true;
}

export async function handleHumanCardClick(cardUid) {
  const me = G.players[0];
  if (G.phase === 'discard') {
    const discarded = removeFromHand(me, cardUid);
    if (discarded) {
      discardCardObj(discarded);
      addLog(`🗑️ <strong>Você</strong> descartou <strong>${discarded.name}</strong>.`);
      if (me.hand.length <= me.hp) {
        renderAll();
        advanceToNextPlayer();
      } else {
        updatePrompt(`Descarte mais ${me.hand.length - me.hp} carta(s) para igualar seus ${me.hp} ❤️.`);
        renderAll();
      }
    }
    return;
  }

  if (G.phase !== 'action' || G.players[G.turnIndex].id !== 0) return;
  const card = me.hand.find(c => c.uid === cardUid);
  if (!card || !isCardPlayableByHuman(card)) return;

  if (G.selectedCardId === cardUid) {
    G.selectedCardId = null;
    G.pendingAction = null;
    updatePrompt('Seleção cancelada. Escolha uma carta ou passe o turno.');
    renderAll();
    return;
  }

  const isAttackCard = card.key === 'ataque' || (card.key === 'esquiva' && me.hero.id === 'dancarina');
  if (isAttackCard) {
    G.selectedCardId = cardUid;
    G.pendingAction = { type: 'attack', card };
    updatePrompt(`🎯 Escolha um alvo dentro do alcance ${getPlayerRange(me)} para receber <strong>ATAQUE!</strong>`);
    renderAll();
    return;
  }

  if (card.key === 'desafio') {
    G.selectedCardId = cardUid;
    G.pendingAction = { type: 'desafio', card };
    updatePrompt('🏆 Escolha qualquer oponente para um <strong>Desafio de Heróis!</strong>');
    renderAll();
    return;
  }

  if (card.key === 'mao_leve') {
    G.selectedCardId = cardUid;
    G.pendingAction = { type: 'mao_leve', card };
    updatePrompt('✋ Escolha um jogador a <strong>distância 1</strong> para pegar 1 carta.');
    renderAll();
    return;
  }

  if (card.key === 'vento') {
    G.selectedCardId = cardUid;
    G.pendingAction = { type: 'vento', card };
    updatePrompt('💨 Escolha qualquer jogador para descartar 1 carta dele.');
    renderAll();
    return;
  }

  if (card.key === 'teia') {
    G.selectedCardId = cardUid;
    G.pendingAction = { type: 'teia', card };
    updatePrompt('🕸️ Escolha um jogador (exceto o Guardião) para prender com <strong>Teia Pegajosa</strong>.');
    renderAll();
    return;
  }

  G.selectedCardId = null;
  G.pendingAction = null;
  await playCardImmediate(me, card);
}

export async function handleTargetPlayerClick(targetId) {
  if (!G || !G.pendingAction) return;
  const me = G.players[0];
  const target = G.players.find(p => p.id === targetId);
  if (!target || !target.alive || target.id === me.id) return;

  const action = G.pendingAction;
  if (!isValidTargetForPending(me, target, action)) return;

  G.selectedCardId = null;
  G.pendingAction = null;
  renderAll();

  if (action.type === 'attack') {
    removeFromHand(me, action.card.uid);
    discardCardObj(action.card);
    me.attacksPlayed += 1;
    await resolveAttack(me, target);
  } else if (action.type === 'desafio') {
    removeFromHand(me, action.card.uid);
    discardCardObj(action.card);
    await resolveDuel(me, target);
  } else if (action.type === 'teia') {
    removeFromHand(me, action.card.uid);
    target.equips.push(action.card);
    addLog(`🕸️ <strong>${me.name}</strong> jogou <strong>Teia Pegajosa</strong> em <strong>${target.name}</strong>!`, 'special');
  } else if (action.type === 'mao_leve' || action.type === 'vento') {
    await resolveStealOrDiscard(me, target, action.card, action.type === 'mao_leve');
  }

  if (!G.gameOver) {
    updatePrompt('Sua vez! Jogue outra carta ou clique em "Passar Turno".');
    renderAll();
  }
}

export async function handleHumanEndTurn() {
  const me = G.players[0];
  if (!G || G.phase !== 'action' || G.players[G.turnIndex].id !== 0) return;
  G.selectedCardId = null;
  G.pendingAction = null;
  await startDiscardPhase(me);
}

export async function handleHumanSkill() {
  const me = G.players[0];
  if (!me || me.hero.id !== 'fazendeira' || me.hand.length < 2 || me.hp >= me.maxHp) return;
  const chosen = await promptDiscardCards(me, 2, '🌻 Poder de A Fazendeira: Escolha 2 cartas para descartar e recuperar +1 ❤️:');
  if (chosen && chosen.length === 2) {
    chosen.forEach(c => {
      removeFromHand(me, c.uid);
      discardCardObj(c);
    });
    healPlayer(me, 1);
    addLog(`🌻 <strong>${me.name} (A Fazendeira)</strong> descartou 2 cartas e recuperou +1 ❤️!`, 'heal');
    renderAll();
  }
}

function getSeatDistribution(bots) {
  const n = bots.length;
  if (n === 3) return { left: [bots[0]], top: [bots[1]], right: [bots[2]] };
  if (n === 4) return { left: [bots[0]], top: [bots[1], bots[2]], right: [bots[3]] };
  if (n === 5) return { left: [bots[0], bots[1]], top: [bots[2]], right: [bots[3], bots[4]] };
  return { left: [bots[0], bots[1]], top: [bots[2], bots[3]], right: [bots[4], bots[5]] };
}

function renderBotSeatHTML(bot, me, activePlayer) {
  const dist = getDistance(me, bot);
  const isCurrent = activePlayer.id === bot.id && bot.alive;
  const isTarget = G.pendingAction && isValidTargetForPending(me, bot, G.pendingAction);
  const roleInfo = bot.revealed ? ROLE_META[bot.role] : { label: '❓ Secreto', css: 'role-oculto' };

  const heartsStr = bot.alive
    ? '❤️'.repeat(bot.hp) + '🤍'.repeat(Math.max(0, bot.maxHp - bot.hp))
    : '😴 Desmaiado';

  const weaponHTML = bot.weapon
    ? `<span class="equip-tag" title="${bot.weapon.desc}">⚔️ ${bot.weapon.name}</span>`
    : `<span class="equip-tag base-weapon">🗡️ Espada (1)</span>`;

  const equipsHTML = bot.equips.map(eq => {
    const isHazard = eq.key === 'teia' || eq.key === 'nuvem';
    return `<span class="equip-tag ${isHazard ? 'hazard' : ''}" title="${eq.desc}">${eq.name}</span>`;
  }).join('');

  return `
    <div class="bot-seat ${isCurrent ? 'current-turn' : ''} ${!bot.alive ? 'fainted' : ''} ${isTarget ? 'valid-target' : ''}" data-pid="${bot.id}">
      <div class="seat-top">
        <span class="seat-order-tag">#${bot.id + 1}</span>
        <span class="role-chip ${roleInfo.css}">${roleInfo.label}</span>
        ${bot.alive ? `<span class="distance-badge" title="Distância até você">📏 ${dist}</span>` : ''}
      </div>
      <div class="seat-identity">
        <div class="avatar-circle">${ICONS[bot.hero.icon]}</div>
        <div class="seat-names">
          <div class="seat-player-name">${bot.name}</div>
          <div class="seat-hero-name" title="${bot.hero.desc}">${bot.hero.name}</div>
        </div>
      </div>
      <div class="seat-stats">
        <span class="hearts-display">${heartsStr}</span>
        ${bot.alive ? `<span class="hand-count">🃏 ${bot.hand.length}</span>` : ''}
      </div>
      ${bot.alive ? `<div class="table-equipment">${weaponHTML}${equipsHTML}</div>` : ''}
    </div>
  `;
}

export function renderAll() {
  if (!G) return;
  const me = G.players[0];
  const activePlayer = G.players[G.turnIndex];

  const bots = G.players.slice(1);
  const distSeats = getSeatDistribution(bots);

  const leftHTML = [...distSeats.left].reverse().map(b => renderBotSeatHTML(b, me, activePlayer)).join('');
  const topHTML = distSeats.top.map(b => renderBotSeatHTML(b, me, activePlayer)).join('');
  const rightHTML = distSeats.right.map(b => renderBotSeatHTML(b, me, activePlayer)).join('');

  document.getElementById('leftSeatsCol').innerHTML = leftHTML;
  document.getElementById('topSeatsRow').innerHTML = topHTML;
  document.getElementById('rightSeatsCol').innerHTML = rightHTML;

  document.querySelectorAll('.bot-seat.valid-target').forEach(el => {
    el.onclick = () => handleTargetPlayerClick(Number(el.dataset.pid));
  });

  document.getElementById('drawCount').textContent = G.deck.length;
  const discardBox = document.getElementById('discardPileBox');
  if (G.discard.length === 0) {
    discardBox.className = 'pile-box discard-pile empty';
    discardBox.innerHTML = '<span style="font-size:0.78rem;">Descarte Vazio</span>';
  } else {
    const top = G.discard[G.discard.length - 1];
    discardBox.className = 'pile-box discard-pile';
    discardBox.innerHTML = `
      <span style="font-size:0.65rem;font-weight:700;color:#7a5230;">ÚLTIMA CARTA</span>
      <div style="width:44px;height:44px;margin:2px 0;">${ICONS[top.icon]}</div>
      <strong style="font-size:0.78rem;line-height:1.1;">${top.name}</strong>
      <span style="font-family:'VT323',monospace;font-size:1rem;">${top.suit}</span>
    `;
  }

  document.getElementById('turnIndicator').textContent = G.gameOver
    ? '🏁 Partida Encerrada!'
    : `Turno de: ${activePlayer.name} (${activePlayer.hero.name})`;

  const humanZone = document.getElementById('humanZone');
  humanZone.classList.toggle('current-turn', activePlayer.id === 0 && me.alive && !G.gameOver);

  document.getElementById('humanAvatar').innerHTML = ICONS[me.hero.icon];
  document.getElementById('humanName').textContent = `Você — ${me.hero.name}`;

  const myRole = ROLE_META[me.role];
  const badge = document.getElementById('humanRoleBadge');
  badge.textContent = myRole.label;
  badge.className = `role-chip ${myRole.css}`;
  badge.title = myRole.goal;

  document.getElementById('humanHearts').textContent = me.alive
    ? '❤️'.repeat(me.hp) + '🤍'.repeat(Math.max(0, me.maxHp - me.hp))
    : '😴 Desmaiado';

  document.getElementById('humanPowerText').innerHTML = `<strong>Poder (${me.hero.name}):</strong> ${me.hero.desc} • <em>${myRole.goal}</em>`;

  const myWeapon = me.weapon
    ? `<span class="equip-tag" title="${me.weapon.desc}">⚔️ ${me.weapon.name}</span>`
    : `<span class="equip-tag base-weapon">🗡️ Espada de Madeira (Alcance 1)</span>`;
  const myEquips = me.equips.map(eq => {
    const isHazard = eq.key === 'teia' || eq.key === 'nuvem';
    return `<span class="equip-tag ${isHazard ? 'hazard' : ''}" title="${eq.desc}">${eq.name}</span>`;
  }).join('');
  document.getElementById('humanEquipment').innerHTML = myWeapon + myEquips;

  const isMyAction = G.phase === 'action' && activePlayer.id === 0 && me.alive && !G.gameOver;
  document.getElementById('btnEndTurn').disabled = !isMyAction;
  document.getElementById('btnCancelTarget').style.display = G.pendingAction ? 'inline-flex' : 'none';

  const btnSkill = document.getElementById('btnUseSkill');
  if (me.hero.id === 'fazendeira' && isMyAction && me.hand.length >= 2 && me.hp < me.maxHp) {
    btnSkill.style.display = 'inline-flex';
    btnSkill.textContent = '🌻 Trocar 2 Cartas por +1 ❤️';
  } else {
    btnSkill.style.display = 'none';
  }

  const handRow = document.getElementById('humanHandRow');
  if (me.hand.length === 0) {
    handRow.innerHTML = '<div style="margin:auto;color:#6e5d4f;font-size:0.95rem;">Sua mão está vazia no momento.</div>';
  } else {
    handRow.innerHTML = me.hand.map(c => {
      const playable = isCardPlayableByHuman(c);
      const isDiscard = G.phase === 'discard' && activePlayer.id === 0;
      const isSelected = G.selectedCardId === c.uid;
      return renderSmallCardHTML(c, playable || isDiscard, isSelected, isDiscard ? 'discard-mode' : '');
    }).join('');

    handRow.querySelectorAll('.play-card').forEach(el => {
      el.onclick = () => handleHumanCardClick(el.dataset.uid);
    });
  }
}
