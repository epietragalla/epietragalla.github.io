import { G, sleep } from '../state.js';
import {
  addLog,
  askYesNo,
  notifyHumanAlert,
  promptChooseZoneOption,
  promptGeneralStorePick,
  promptHumanDodge
} from '../ui/modals.js';
import {
  checkSuzyLafayette,
  discardCardObj,
  drawCards,
  drawOneFromDeck,
  flipLuckCard,
  removeFromHand
} from './deck.js';
import {
  applyDamage,
  getAlivePlayers,
  healPlayer,
  registerHostility
} from './rules.js';

let renderCallback = () => {};
export function registerActionsRenderCallback(fn) {
  renderCallback = fn;
}

export function scoreCardForBot(bot, card) {
  if (card.key === 'pocao') return bot.hp < bot.maxHp ? 95 : 40;
  if (card.key === 'esquiva') return 80;
  if (card.key === 'ataque') return 75;
  if (card.color === 'blue') return 70;
  if (card.key === 'bau_ferro' || card.key === 'bau_madeira') return 90;
  return 60;
}

export async function playCardImmediate(player, card) {
  removeFromHand(player, card.uid);

  if (card.color === 'blue' && card.target === 'equip') {
    if (card.range) {
      if (player.weapon) discardCardObj(player.weapon);
      player.weapon = card;
      addLog(`⚔️ <strong>${player.name}</strong> equipou <strong>${card.name}</strong>!`, 'special');
    } else {
      player.equips.push(card);
      addLog(`✨ <strong>${player.name}</strong> colocou <strong>${card.name}</strong> na mesa!`, 'special');
    }
    renderCallback();
    return;
  }

  discardCardObj(card);

  if (card.key === 'pocao') {
    if (getAlivePlayers().length <= 2) {
      addLog(`🧪 <strong>${player.name}</strong> usou <strong>Poção de Cura</strong>, mas restam só 2 jogadores (sem efeito).`);
    } else {
      healPlayer(player, 1);
      addLog(`🧪 <strong>${player.name}</strong> bebeu uma <strong>Poção de Cura</strong> e recuperou +1 ❤️!`, 'heal');
    }
  } else if (card.key === 'fonte') {
    addLog(`⛲ <strong>${player.name}</strong> ativou a <strong>Fonte de Água Mágica</strong>! Todos recuperam +1 ❤️!`, 'heal');
    getAlivePlayers().forEach(p => healPlayer(p, 1));
    if (!player.isHuman && G.players[0].alive) {
      renderCallback();
      await notifyHumanAlert(
        '⛲ Fonte de Água Mágica!',
        `<strong>${player.name}</strong> ativou a <strong>Fonte de Água Mágica</strong>! Todos os jogadores acordados (incluindo você) recuperaram <strong>+1 ❤️</strong> (até o máximo inicial).`,
        card
      );
    }
  } else if (card.key === 'bau_madeira') {
    addLog(`📦 <strong>${player.name}</strong> abriu um <strong>Baú de Madeira</strong> (+2 cartas)!`, 'special');
    drawCards(player, 2, true);
  } else if (card.key === 'bau_ferro') {
    addLog(`🧰 <strong>${player.name}</strong> abriu um <strong>Baú de Ferro</strong> (+3 cartas)!`, 'special');
    drawCards(player, 3, true);
  } else if (card.key === 'tempestade') {
    addLog(`⛈️ <strong>${player.name}</strong> invocou uma <strong>Tempestade de Raios</strong> contra todos!`, 'attack');
    const others = getAlivePlayers().filter(p => p.id !== player.id);
    for (const target of others) {
      if (G.gameOver || !target.alive) continue;
      await resolveAttack(player, target, true, card);
    }
  } else if (card.key === 'enxame') {
    addLog(`🐝 <strong>${player.name}</strong> soltou um <strong>Enxame de Insetos!</strong> Todos precisam descartar 1 ATAQUE! ou perder 1 ❤️!`, 'attack');
    const others = getAlivePlayers().filter(p => p.id !== player.id);
    for (const target of others) {
      if (G.gameOver || !target.alive) continue;
      await resolveIndiansForTarget(player, target, card);
    }
  } else if (card.key === 'feira') {
    await resolveGeneralStore(player);
  }

  renderCallback();
}

export async function resolveAttack(attacker, target, isArea = false, triggerCard = null) {
  if (!isArea) registerHostility(attacker, target);
  const attackLabel = triggerCard ? triggerCard.name : 'ATAQUE!';
  addLog(`⚔️ <strong>${attacker.name}</strong> disparou <strong>${attackLabel}</strong> em <strong>${target.name}</strong>!`, 'attack');
  renderCallback();
  await sleep(450);

  const requiredDodges = (!isArea && attacker.hero.id === 'barbaro') ? 2 : 1;
  let dodgesObtained = 0;

  const hasVirtualBarrel = target.hero.id === 'defensora';
  const hasRealBarrel = target.equips.some(e => e.key === 'barreira');
  const barrelChecks = (hasVirtualBarrel ? 1 : 0) + (hasRealBarrel ? 1 : 0);

  for (let b = 0; b < barrelChecks && dodgesObtained < requiredDodges; b++) {
    const luck = flipLuckCard(target, 'Barreira de Luz');
    if (luck && luck.suit.includes('♥')) {
      dodgesObtained++;
      addLog(`✨ A <strong>Barreira de Luz</strong> de <strong>${target.name}</strong> brilhou com Copas (♥) e bloqueou 1 impacto!`, 'heal');
    }
  }

  const needed = requiredDodges - dodgesObtained;
  if (needed > 0) {
    const dodgeCards = target.hand.filter(c => c.key === 'esquiva' || (target.hero.id === 'dancarina' && c.key === 'ataque'));
    if (target.isHuman) {
      if (dodgeCards.length > 0) {
        const used = await promptHumanDodge(attacker, dodgeCards, needed, triggerCard);
        used.forEach(c => {
          removeFromHand(target, c.uid);
          discardCardObj(c);
          dodgesObtained++;
        });
        if (used.length > 0) {
          addLog(`🛡️ <strong>Você</strong> usou ${used.length} carta(s) para desviar do ataque!`, 'heal');
        }
      } else {
        const barrelNote = dodgesObtained > 0 ? ' Sua Barreira de Luz bloqueou 1 impacto, mas ainda falta 1 Esquiva!' : '';
        await notifyHumanAlert(
          isArea ? `⛈️ Você foi Atingido por ${attackLabel}!` : '⚔️ Você é Alvo de um ATAQUE!',
          `<strong>${attacker.name}</strong> atingiu você com <strong>${attackLabel}</strong>!${barrelNote} Você não possui cartas <strong>ESQUIVA!</strong> na mão e perderá <strong>1 ❤️</strong>.`,
          triggerCard
        );
      }
    } else if (!target.isHuman && dodgeCards.length >= needed) {
      for (let d = 0; d < needed; d++) {
        const c = dodgeCards[d];
        removeFromHand(target, c.uid);
        discardCardObj(c);
        dodgesObtained++;
      }
      addLog(`🛡️ <strong>${target.name}</strong> desviou do ataque com <strong>ESQUIVA!</strong>`, 'heal');
    }
  } else if (target.isHuman && dodgesObtained >= requiredDodges) {
    await notifyHumanAlert(
      '✨ Barreira de Luz Ativada!',
      `<strong>${attacker.name}</strong> usou <strong>${attackLabel}</strong> em você, mas sua <strong>Barreira de Luz</strong> tirou Copas (♥) e bloqueou o ataque!`,
      triggerCard
    );
  }

  if (dodgesObtained >= requiredDodges) {
    addLog(`💨 O ataque contra <strong>${target.name}</strong> foi totalmente evitado!`);
  } else {
    await applyDamage(target, 1, attacker);
  }
  renderCallback();
}

export async function resolveIndiansForTarget(attacker, target, triggerCard = null) {
  const bangCards = target.hand.filter(c => c.key === 'ataque' || (target.hero.id === 'dancarina' && c.key === 'esquiva'));
  if (target.isHuman) {
    if (bangCards.length > 0) {
      const useBang = await askYesNo(
        '🐝 Enxame de Insetos!',
        `<strong>${attacker.name}</strong> soltou um <strong>Enxame de Insetos!</strong> em todos! Deseja descartar <strong>1 carta ATAQUE!</strong> para espantá-los ou perder <strong>1 ❤️</strong>?`,
        'Descartar ATAQUE!',
        'Perder 1 ❤️'
      );
      if (useBang) {
        removeFromHand(target, bangCards[0].uid);
        discardCardObj(bangCards[0]);
        addLog(`⚔️ <strong>Você</strong> espantou o Enxame descartando <strong>${bangCards[0].name}</strong>!`);
        return;
      }
    } else {
      await notifyHumanAlert(
        '🐝 Enxame de Insetos! (Para Todos)',
        `<strong>${attacker.name}</strong> soltou um <strong>Enxame de Insetos!</strong> em todos! Como você não tem nenhuma carta <strong>ATAQUE!</strong> na mão para espantá-los, você perderá <strong>1 ❤️</strong>.`,
        triggerCard
      );
    }
    await applyDamage(target, 1, attacker);
  } else {
    if (bangCards.length > 0) {
      removeFromHand(target, bangCards[0].uid);
      discardCardObj(bangCards[0]);
      addLog(`⚔️ <strong>${target.name}</strong> espantou o Enxame descartando <strong>${bangCards[0].name}</strong>!`);
    } else {
      await applyDamage(target, 1, attacker);
    }
  }
}

export async function resolveDuel(challenger, target) {
  registerHostility(challenger, target);
  addLog(`🏆 <strong>${challenger.name}</strong> desafiou <strong>${target.name}</strong> para um <strong>Desafio de Heróis!</strong>`, 'attack');
  let turnToRespond = target;
  let other = challenger;
  let firstRound = true;

  while (true) {
    const bangCards = turnToRespond.hand.filter(c => c.key === 'ataque' || (turnToRespond.hero.id === 'dancarina' && c.key === 'esquiva'));
    let responded = false;

    if (turnToRespond.isHuman) {
      if (bangCards.length > 0) {
        responded = await askYesNo(
          '🏆 Desafio de Heróis!',
          `<strong>${other.name}</strong> ${firstRound ? 'desafiou você' : 'rebateu seu golpe'} no <strong>Desafio de Heróis!</strong> Deseja descartar <strong>1 carta ATAQUE!</strong> para continuar?`,
          'Responder com ATAQUE!',
          'Desistir (-1 ❤️)'
        );
        if (responded) {
          removeFromHand(turnToRespond, bangCards[0].uid);
          discardCardObj(bangCards[0]);
          addLog(`⚔️ <strong>Você</strong> rebateu no Desafio com <strong>${bangCards[0].name}</strong>!`);
        }
      } else {
        await notifyHumanAlert(
          '🏆 Desafio de Heróis!',
          `<strong>${other.name}</strong> ${firstRound ? 'desafiou você' : 'rebateu seu golpe'} no <strong>Desafio de Heróis!</strong> Como você não possui nenhuma carta <strong>ATAQUE!</strong> na mão para responder, você perdeu o desafio e perderá <strong>1 ❤️</strong>.`
        );
      }
    } else {
      if (bangCards.length > 0) {
        removeFromHand(turnToRespond, bangCards[0].uid);
        discardCardObj(bangCards[0]);
        addLog(`⚔️ <strong>${turnToRespond.name}</strong> rebateu no Desafio com <strong>${bangCards[0].name}</strong>!`);
        responded = true;
      }
    }

    firstRound = false;
    if (!responded) {
      addLog(`💥 <strong>${turnToRespond.name}</strong> ficou sem cartas de ataque e perdeu o Desafio!`, 'attack');
      await applyDamage(turnToRespond, 1, other);
      break;
    }

    [turnToRespond, other] = [other, turnToRespond];
    await sleep(350);
  }
}

export async function resolveGeneralStore(starter) {
  const alive = getAlivePlayers();
  const revealed = [];
  for (let i = 0; i < alive.length; i++) {
    const c = drawOneFromDeck();
    if (c) revealed.push(c);
  }
  addLog(`🎪 <strong>${starter.name}</strong> abriu a <strong>Feira de Vila Velha</strong> com ${revealed.length} cartas!`, 'special');

  const startIdx = alive.findIndex(p => p.id === starter.id);
  for (let step = 0; step < alive.length && revealed.length > 0; step++) {
    const picker = alive[(startIdx + step) % alive.length];
    if (picker.isHuman) {
      const picked = await promptGeneralStorePick(revealed);
      const idx = revealed.findIndex(c => c.uid === picked.uid);
      if (idx !== -1) revealed.splice(idx, 1);
      picker.hand.push(picked);
      addLog(`🎁 <strong>Você</strong> escolheu <strong>${picked.name}</strong> na Feira!`);
    } else {
      revealed.sort((a, b) => scoreCardForBot(picker, b) - scoreCardForBot(picker, a));
      const picked = revealed.shift();
      picker.hand.push(picked);
      addLog(`🎁 <strong>${picker.name}</strong> escolheu <strong>${picked.name}</strong> na Feira.`);
      await sleep(350);
    }
    renderCallback();
  }
  revealed.forEach(discardCardObj);
}

export async function resolveStealOrDiscard(actor, target, actionCard, isSteal) {
  const options = [];
  if (target.hand.length > 0) {
    options.push({ label: `🃏 Carta Aleatória da Mão (${target.hand.length} na mão)`, zone: 'hand' });
  }
  if (target.weapon) {
    options.push({ label: `⚔️ Arma: ${target.weapon.name}`, zone: 'weapon', card: target.weapon });
  }
  target.equips.forEach(eq => {
    options.push({ label: `✨ Mesa: ${eq.name}`, zone: 'equip', card: eq });
  });

  if (options.length === 0) return;

  let chosenOpt = options[0];
  let helpingAlly = false;

  if (actor.isHuman) {
    chosenOpt = await promptChooseZoneOption(
      isSteal ? `✋ Pegar Carta de ${target.name}` : `💨 Descartar Carta de ${target.name}`,
      'Escolha de onde deseja tirar a carta:',
      options
    );
  } else {
    // Se o alvo tem Teia Pegajosa ou Nuvem Trovejante e é aliado, o bot tira a armadilha para ajudá-lo!
    const hazardOpt = options.find(o => o.card && (o.card.key === 'teia' || o.card.key === 'nuvem'));
    const isAlly = (actor.role === 'ajudante' && target.role === 'guardiao') ||
                   ((actor.role === 'guardiao' || actor.role === 'ajudante') && (actor.suspicion[target.id] || 0) <= -3);

    if (hazardOpt && isAlly) {
      chosenOpt = hazardOpt;
      helpingAlly = true;
    } else {
      // Contra inimigos, prioriza tirar Barreira de Luz, Cavalo Alado ou Arma equipada
      const defenseOpt = options.find(o => o.card && (o.card.key === 'barreira' || o.card.key === 'cavalo'));
      const weaponOpt = options.find(o => o.zone === 'weapon');
      chosenOpt = defenseOpt || weaponOpt || options[0];
    }
  }

  // Só registra hostilidade se não estiver removendo uma armadilha de um aliado
  if (!helpingAlly) {
    registerHostility(actor, target, 'control');
  }

  removeFromHand(actor, actionCard.uid);
  discardCardObj(actionCard);

  let takenCard = null;
  if (chosenOpt.zone === 'hand') {
    const rIdx = Math.floor(Math.random() * target.hand.length);
    takenCard = target.hand.splice(rIdx, 1)[0];
    checkSuzyLafayette(target);
  } else if (chosenOpt.zone === 'weapon') {
    takenCard = target.weapon;
    target.weapon = null;
  } else if (chosenOpt.zone === 'equip') {
    const eIdx = target.equips.findIndex(e => e.uid === chosenOpt.card.uid);
    if (eIdx !== -1) takenCard = target.equips.splice(eIdx, 1)[0];
  }

  if (takenCard) {
    if (isSteal) {
      actor.hand.push(takenCard);
      addLog(`✋ <strong>${actor.name}</strong> pegou <strong>${chosenOpt.zone === 'hand' ? '1 carta da mão' : takenCard.name}</strong> de <strong>${target.name}</strong>!`, 'special');
      if (target.isHuman) {
        renderCallback();
        await notifyHumanAlert(
          '✋ Alvo de Mão Leve!',
          `<strong>${actor.name}</strong> usou <strong>Mão Leve!</strong> em você e pegou <strong>${takenCard.name} (${takenCard.suit})</strong> ${chosenOpt.zone === 'hand' ? 'da sua mão' : 'da sua mesa'}!`,
          takenCard
        );
      }
    } else {
      discardCardObj(takenCard);
      addLog(`💨 <strong>${actor.name}</strong> fez <strong>${target.name}</strong> descartar <strong>${takenCard.name}</strong>!`, 'special');
      if (target.isHuman) {
        renderCallback();
        await notifyHumanAlert(
          '💨 Alvo de Vento Forte!',
          `<strong>${actor.name}</strong> soprou um <strong>Vento Forte!</strong> em você e fez você descartar <strong>${takenCard.name} (${takenCard.suit})</strong> ${chosenOpt.zone === 'hand' ? 'da sua mão' : 'da sua mesa'}!`,
          takenCard
        );
      }
    }
  }
}
