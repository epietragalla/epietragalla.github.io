import { G, sleep } from '../state.js';
import {
  addLog,
  askYesNo,
  hideSpotlight,
  notifyHumanAlert,
  promptKitCarlson,
  promptSelectPlayer,
  showSpotlight,
  updatePrompt
} from '../ui/modals.js';
import {
  checkSuzyLafayette,
  discardCardObj,
  drawCards,
  drawOneFromDeck,
  flipLuckCard,
  isDynamiteExplosion
} from './deck.js';
import {
  applyDamage,
  getAlivePlayers,
  nextAliveTurnIndex
} from './rules.js';
import { scoreCardForBot } from './actions.js';

let renderCallback = () => {};
let botTurnCallback = async () => {};

export function registerTurnCallbacks(renderFn, botTurnFn) {
  renderCallback = renderFn;
  botTurnCallback = botTurnFn;
}

export async function beginTurn() {
  if (!G || G.gameOver) return;
  const player = G.players[G.turnIndex];
  if (!player.alive) {
    G.turnIndex = nextAliveTurnIndex(G.turnIndex);
    return beginTurn();
  }

  player.attacksPlayed = 0;
  G.selectedCardId = null;
  G.pendingAction = null;
  hideSpotlight();

  addLog(`⏳ Turno de <strong>${player.name}</strong> (${player.hero.name}).`, 'turn');
  updatePrompt(`Vez de <strong>${player.name}</strong>...`);
  renderCallback();
  await sleep(650);

  // 1. Pré-Turno: Nuvem Trovejante
  const nuvemIdx = player.equips.findIndex(e => e.key === 'nuvem');
  if (nuvemIdx !== -1) {
    await sleep(750);
    const [nuvemCard] = player.equips.splice(nuvemIdx, 1);
    const luck = flipLuckCard(player, 'Nuvem Trovejante');
    if (luck && isDynamiteExplosion(luck)) {
      discardCardObj(nuvemCard);
      showSpotlight(player.name, nuvemCard, 'CABUM! Saiu 2–9 de Espadas e perdeu 3 ❤️ de susto!');
      addLog(`⛈️ CABUM! A <strong>Nuvem Trovejante</strong> soltou um trovão enorme em <strong>${player.name}</strong> (-3 ❤️)!`, 'attack');
      if (player.isHuman) {
        await notifyHumanAlert(
          '⛈️ A Nuvem Trovejante Trovejou!',
          `Saiu <strong>${luck.suit}</strong> (2 a 9 de Espadas)! Você levou um susto enorme e perdeu <strong>3 ❤️</strong>!`,
          nuvemCard
        );
      }
      await applyDamage(player, 3, null);
      await sleep(900);
      if (G.gameOver || !player.alive) {
        if (!G.gameOver) advanceToNextPlayer();
        return;
      }
    } else {
      const leftIdx = nextAliveTurnIndex(G.turnIndex);
      const leftPlayer = G.players[leftIdx];
      leftPlayer.equips.push(nuvemCard);
      showSpotlight(player.name, nuvemCard, `Não trovejou! A nuvem passou para ${leftPlayer.name}.`);
      addLog(`☁️ A <strong>Nuvem Trovejante</strong> não trovejou e passou para <strong>${leftPlayer.name}</strong>!`);
      if (leftPlayer.isHuman) {
        await notifyHumanAlert(
          '☁️ Nuvem Trovejante Chegou Até Você!',
          `A <strong>Nuvem Trovejante</strong> passou de <strong>${player.name}</strong> para a sua área na mesa! No início do seu próximo turno você fará o Teste de Sorte.`,
          nuvemCard
        );
      }
      await sleep(750);
    }
    renderCallback();
  }

  // 2. Pré-Turno: Teia Pegajosa
  const teiaIdx = player.equips.findIndex(e => e.key === 'teia');
  if (teiaIdx !== -1) {
    await sleep(750);
    const [teiaCard] = player.equips.splice(teiaIdx, 1);
    discardCardObj(teiaCard);
    const luck = flipLuckCard(player, 'Teia Pegajosa');
    if (luck && luck.suit.includes('♥')) {
      showSpotlight(player.name, teiaCard, 'Tirou Copas (♥) e escapou da Teia Pegajosa!');
      addLog(`🕸️ <strong>${player.name}</strong> tirou Copas (♥) e escapou da <strong>Teia Pegajosa</strong>!`, 'heal');
      if (player.isHuman) {
        await notifyHumanAlert(
          '🕸️ Você Escapou da Teia!',
          `Você virou <strong>${luck.suit}</strong> (Copas ♥), se soltou da <strong>Teia Pegajosa</strong> e vai jogar seu turno normalmente!`,
          teiaCard
        );
      }
      await sleep(750);
    } else {
      showSpotlight(player.name, teiaCard, 'Ficou preso na teia e pulou as fases de Comprar e Agir!');
      addLog(`🕸️ <strong>${player.name}</strong> ficou preso na <strong>Teia Pegajosa</strong> e pulou as fases de Comprar e Agir!`, 'special');
      if (player.isHuman) {
        await notifyHumanAlert(
          '🕸️ Preso na Teia Pegajosa!',
          `Você virou <strong>${luck ? luck.suit : 'outra carta'}</strong> (não era Copas ♥). A teia foi descartada, mas você pula as fases de <strong>Comprar</strong> e <strong>Agir</strong> neste turno!`,
          teiaCard
        );
      }
      renderCallback();
      await sleep(1100);
      await startDiscardPhase(player);
      return;
    }
    renderCallback();
  }

  await executeDrawPhase(player);
}

export async function executeDrawPhase(player) {
  if (G.gameOver) return;
  G.phase = 'draw';
  updatePrompt(`🃏 <strong>${player.name}</strong> está comprando cartas do monte...`);
  renderCallback();
  await sleep(750);

  if (player.hero.id === 'aventureiro') {
    const c1 = drawOneFromDeck();
    const c2 = drawOneFromDeck();
    if (c1) player.hand.push(c1);
    if (c2) player.hand.push(c2);
    if (c2 && (c2.suit.includes('♥') || c2.suit.includes('♦'))) {
      const c3 = drawOneFromDeck();
      if (c3) player.hand.push(c3);
      addLog(`🍀 <strong>${player.name} (O Aventureiro)</strong> revelou a 2ª carta (${c2.suit}) e ganhou +1 carta extra!`, 'special');
    } else {
      addLog(`🃏 <strong>${player.name}</strong> comprou 2 cartas.`);
    }
  } else if (player.hero.id === 'exploradora' && player.isHuman && G.deck.length >= 3) {
    const top3 = [drawOneFromDeck(), drawOneFromDeck(), drawOneFromDeck()].filter(Boolean);
    await promptKitCarlson(player, top3);
  } else if (player.hero.id === 'engenhoqueiro' && G.discard.length > 0) {
    if (player.isHuman) {
      const topDiscard = G.discard[G.discard.length - 1];
      const takeDiscard = await askYesNo(
        '⚙️ Poder de O Engenhoqueiro',
        `Deseja pegar <strong>${topDiscard.name} (${topDiscard.suit})</strong> do topo do descarte como sua 1ª carta?`,
        'Pegar do Descarte',
        'Comprar do Monte'
      );
      if (takeDiscard) {
        player.hand.push(G.discard.pop());
        drawCards(player, 1, true);
        addLog(`⚙️ <strong>${player.name}</strong> pegou <strong>${topDiscard.name}</strong> do descarte e +1 do monte!`, 'special');
      } else {
        drawCards(player, 2);
      }
    } else {
      const topDiscard = G.discard[G.discard.length - 1];
      if (['pocao','ataque','esquiva','bau_ferro','bau_madeira'].includes(topDiscard.key)) {
        player.hand.push(G.discard.pop());
        drawCards(player, 1, true);
        addLog(`⚙️ <strong>${player.name}</strong> reaproveitou <strong>${topDiscard.name}</strong> do descarte!`, 'special');
      } else {
        drawCards(player, 2);
      }
    }
  } else if (player.hero.id === 'domador' && player.isHuman && getAlivePlayers().some(o => o.id !== player.id && o.hand.length > 0)) {
    const usePet = await askYesNo(
      '🐾 Poder de O Domador',
      'Deseja mandar seu pet pegar a 1ª carta da mão de um oponente em vez do monte?',
      'Usar Pet (Pegar Carta)',
      'Comprar 2 do Monte'
    );
    if (usePet) {
      const targets = getAlivePlayers().filter(o => o.id !== player.id && o.hand.length > 0);
      const chosen = await promptSelectPlayer('Escolha de quem o pet vai puxar 1 carta:', targets);
      if (chosen && chosen.hand.length > 0) {
        const randIdx = Math.floor(Math.random() * chosen.hand.length);
        const [stolen] = chosen.hand.splice(randIdx, 1);
        checkSuzyLafayette(chosen);
        player.hand.push(stolen);
        drawCards(player, 1, true);
        addLog(`🐾 O pet de <strong>${player.name}</strong> puxou 1 carta de <strong>${chosen.name}</strong> e comprou +1 do monte!`, 'special');
      } else {
        drawCards(player, 2);
      }
    } else {
      drawCards(player, 2);
    }
  } else {
    drawCards(player, 2);
  }

  if (player.isHuman) {
    hideSpotlight();
    G.phase = 'action';
    updatePrompt('Sua vez! Clique em uma carta da mão para jogar ou clique em "Passar Turno".');
    renderCallback();
  } else {
    G.phase = 'bot';
    updatePrompt(`🤔 <strong>${player.name}</strong> está analisando as cartas na mão...`);
    renderCallback();
    await botTurnCallback(player);
  }
}

export async function startDiscardPhase(player) {
  if (G.gameOver) return;
  if (player.hand.length <= player.hp) {
    advanceToNextPlayer();
    return;
  }

  if (player.isHuman) {
    G.phase = 'discard';
    updatePrompt(`⚠️ Você tem ${player.hand.length} cartas e ${player.hp} ❤️. Clique em ${player.hand.length - player.hp} carta(s) para descartar.`);
    renderCallback();
  } else {
    while (player.hand.length > player.hp) {
      player.hand.sort((a, b) => scoreCardForBot(player, a) - scoreCardForBot(player, b));
      const dropped = player.hand.shift();
      discardCardObj(dropped);
      addLog(`🗑️ <strong>${player.name}</strong> descartou <strong>${dropped.name}</strong> no fim do turno.`);
    }
    renderCallback();
    await sleep(450);
    advanceToNextPlayer();
  }
}

export function advanceToNextPlayer() {
  if (G.gameOver) return;
  G.turnIndex = nextAliveTurnIndex(G.turnIndex);
  beginTurn();
}
