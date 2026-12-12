import { G, sleep } from '../state.js';
import { addLog, notifyHumanAlert, showSpotlight, updatePrompt } from '../ui/modals.js';
import { discardCardObj, removeFromHand } from './deck.js';
import {
  canPlayAttack,
  getAlivePlayers,
  getDistance,
  getPlayerRange,
  registerHostility
} from './rules.js';
import { playCardImmediate, resolveAttack, resolveDuel, resolveStealOrDiscard } from './actions.js';
import { startDiscardPhase } from './turns.js';

let renderCallback = () => {};
export function registerBotRenderCallback(fn) {
  renderCallback = fn;
}

/**
 * Avalia os candidatos e escolhe o melhor alvo conforme o papel secreto
 * e a leitura social (tabela bot.suspicion).
 */
export function chooseBotTarget(bot, candidates, actionType = 'attack') {
  if (candidates.length === 0) return null;
  const alive = getAlivePlayers();
  const sheriff = alive.find(p => p.role === 'guardiao');

  // 1. GUARDIÃO E AJUDANTES
  if (bot.role === 'guardiao' || bot.role === 'ajudante') {
    // Regra absoluta: nunca atacam o Guardião
    const nonSheriff = candidates.filter(c => c.role !== 'guardiao');
    if (nonSheriff.length === 0) return null;

    // Ordena do mais suspeito (+) para o menos suspeito (-)
    const sorted = [...nonSheriff].sort((a, b) => (bot.suspicion[b.id] || 0) - (bot.suspicion[a.id] || 0));
    const topSuspect = sorted[0];
    const topScore = bot.suspicion[topSuspect.id] || 0;

    // Se ninguém ainda se revelou hostil (score <= 0) e for início de jogo:
    // evita prender alguém na Teia Pegajosa às cegas (pode acertar um Ajudante!)
    if (actionType === 'trap' && topScore <= 0) {
      return null;
    }

    // Se todos estão empatados em 0, escolhe aleatoriamente entre os neutros
    if (topScore === 0) {
      const neutrals = nonSheriff.filter(c => (bot.suspicion[c.id] || 0) === 0);
      return neutrals[Math.floor(Math.random() * neutrals.length)];
    }

    return topSuspect;
  }

  // 2. BAGUNCEIROS DA NUVEM
  if (bot.role === 'bagunceiro') {
    // Prioridade máxima: atacar o Guardião sempre que estiver disponível
    if (sheriff && candidates.some(c => c.id === sheriff.id)) {
      return sheriff;
    }

    // Se o Guardião não está no alcance:
    // Verifica se algum jogador com 1 HP pode ser derrubado (se for outro Bagunceiro, dá +3 cartas!)
    if (actionType === 'attack') {
      const lowHpNonAllies = candidates.filter(c => c.hp === 1 && (bot.suspicion[c.id] || 0) <= 0);
      if (lowHpNonAllies.length > 0) return lowHpNonAllies[0];
    }

    // Evita atacar quem já atacou o Guardião (suspeita >= 3, pois provavelmente é outro Bagunceiro!)
    // Prefere atacar quem tem menor suspeita (prováveis Ajudantes)
    const likelyHelpers = candidates.filter(c => (bot.suspicion[c.id] || 0) < 3);
    const pool = likelyHelpers.length > 0 ? likelyHelpers : candidates;

    pool.sort((a, b) => (bot.suspicion[a.id] || 0) - (bot.suspicion[b.id] || 0));
    return pool[0];
  }

  // 3. ESPIÃO SOLITÁRIO (Mestre do Disfarce)
  if (bot.role === 'espiao') {
    const othersAlive = alive.filter(p => p.id !== bot.id);

    // Regra de ouro do Espião: NUNCA derrubar o Guardião se houver mais de 2 jogadores vivos!
    const safeCandidates = (othersAlive.length > 2 && sheriff)
      ? candidates.filter(c => c.id !== sheriff.id || sheriff.hp > 2)
      : candidates;

    const pool = safeCandidates.length > 0 ? safeCandidates : candidates;

    // Se restam só o Espião e o Guardião, vai com tudo no Guardião!
    if (othersAlive.length === 1 && sheriff && pool.some(c => c.id === sheriff.id)) {
      return sheriff;
    }

    // Se o Guardião está muito ferido (<= 2 HP) e há outros vivos, o Espião protege o Guardião
    // atacando os mais suspeitos (Bagunceiros) para não perder o jogo cedo!
    if (sheriff && sheriff.hp <= 2 && othersAlive.length > 2) {
      const nonSheriff = pool.filter(c => c.id !== sheriff.id);
      if (nonSheriff.length > 0) {
        nonSheriff.sort((a, b) => (bot.suspicion[b.id] || 0) - (bot.suspicion[a.id] || 0));
        return nonSheriff[0];
      }
    }

    // Caso contrário, age como um "Ajudante disfarçado": elimina os mais suspeitos primeiro
    const nonSheriff = pool.filter(c => c.role !== 'guardiao');
    if (nonSheriff.length > 0) {
      nonSheriff.sort((a, b) => (bot.suspicion[b.id] || 0) - (bot.suspicion[a.id] || 0));
      return nonSheriff[0];
    }

    return pool[0];
  }

  return candidates[0];
}

export async function runBotTurn(bot) {
  await sleep(950);
  if (G.gameOver || !bot.alive) return;

  const alive = getAlivePlayers();
  const sheriff = alive.find(p => p.role === 'guardiao');

  // 1. Baús e Feira
  for (const key of ['bau_ferro', 'bau_madeira', 'feira']) {
    const c = bot.hand.find(x => x.key === key);
    if (c) {
      showSpotlight(bot.name, c, c.desc);
      updatePrompt(`✨ <strong>${bot.name}</strong> usou <strong>${c.name}</strong>!`);
      await playCardImmediate(bot, c);
      await sleep(950);
      if (G.gameOver) return;
    }
  }

  // 2. Equipar cartas azuis (priorizando armas de maior alcance)
  const blueCards = bot.hand
    .filter(c => c.color === 'blue' && c.target === 'equip')
    .sort((a, b) => (b.range || 0) - (a.range || 0));

  for (const bc of blueCards) {
    if (!bc.range && bot.equips.some(e => e.key === bc.key)) continue;
    if (bc.range && bot.weapon && bot.weapon.range >= bc.range) continue;
    showSpotlight(bot.name, bc, bc.desc);
    updatePrompt(`🛡️ <strong>${bot.name}</strong> equipou <strong>${bc.name}</strong>!`);
    await playCardImmediate(bot, bc);
    await sleep(900);
  }

  // 3. Curar se estiver ferido (Fonte de Água Mágica só se o Guardião/aliados também se beneficiarem)
  while (bot.hp < bot.maxHp) {
    const pocao = bot.hand.find(c => c.key === 'pocao' && getAlivePlayers().length > 2);
    if (pocao) {
      showSpotlight(bot.name, pocao, pocao.desc);
      updatePrompt(`🧪 <strong>${bot.name}</strong> usou <strong>${pocao.name}</strong>!`);
      await playCardImmediate(bot, pocao);
      await sleep(900);
      continue;
    }

    const fonte = bot.hand.find(c => c.key === 'fonte');
    const worthFonte = fonte && (
      bot.role === 'guardiao' ||
      (bot.role === 'ajudante' && sheriff && sheriff.hp < sheriff.maxHp) ||
      (bot.role === 'bagunceiro' && sheriff && sheriff.hp === sheriff.maxHp)
    );
    if (worthFonte) {
      showSpotlight(bot.name, fonte, fonte.desc);
      updatePrompt(`⛲ <strong>${bot.name}</strong> usou <strong>${fonte.name}</strong>!`);
      await playCardImmediate(bot, fonte);
      await sleep(900);
      continue;
    }
    break;
  }

  // 4. Prender com Teia Pegajosa
  const teia = bot.hand.find(c => c.key === 'teia');
  if (teia) {
    const valid = getAlivePlayers().filter(o => o.id !== bot.id && o.role !== 'guardiao' && !o.equips.some(e => e.key === 'teia'));
    const t = chooseBotTarget(bot, valid, 'trap');
    if (t) {
      removeFromHand(bot, teia.uid);
      t.equips.push(teia);
      registerHostility(bot, t, 'trap');
      showSpotlight(bot.name, teia, `Prendeu <strong>${t.name}</strong> na Teia Pegajosa!`);
      updatePrompt(`🕸️ <strong>${bot.name}</strong> prendeu <strong>${t.name}</strong>!`);
      addLog(`🕸️ <strong>${bot.name}</strong> prendeu <strong>${t.name}</strong> com <strong>Teia Pegajosa</strong>!`, 'special');
      renderCallback();
      if (t.isHuman) {
        await notifyHumanAlert(
          '🕸️ Você foi Preso na Teia Pegajosa!',
          `<strong>${bot.name}</strong> jogou uma <strong>Teia Pegajosa</strong> em você! No início do seu próximo turno você precisará tirar <strong>Copas (♥)</strong> para escapar.`,
          teia
        );
      }
      await sleep(950);
    }
  }

  // 5. Mão Leve / Vento Forte (também usado para tirar Teia/Nuvem de aliados!)
  for (const key of ['mao_leve', 'vento']) {
    const ctrl = bot.hand.find(c => c.key === key);
    if (!ctrl) continue;
    const maxDist = key === 'mao_leve' ? 1 : 99;

    // Primeiro verifica se o Guardião ou um provável aliado está preso na Teia ou com Nuvem Trovejante
    const trappedAlly = getAlivePlayers().find(o =>
      o.id !== bot.id &&
      getDistance(bot, o) <= maxDist &&
      o.equips.some(e => e.key === 'teia' || e.key === 'nuvem') &&
      ((bot.role === 'ajudante' && o.role === 'guardiao') ||
       ((bot.role === 'guardiao' || bot.role === 'ajudante') && (bot.suspicion[o.id] || 0) <= -2))
    );

    const valid = getAlivePlayers().filter(o =>
      o.id !== bot.id &&
      getDistance(bot, o) <= maxDist &&
      (o.hand.length > 0 || o.weapon || o.equips.length > 0)
    );

    const t = trappedAlly || chooseBotTarget(bot, valid, 'control');
    if (t) {
      showSpotlight(bot.name, ctrl, `Alvo escolhido: <strong>${t.name}</strong>.`);
      updatePrompt(`💨 <strong>${bot.name}</strong> usou <strong>${ctrl.name}</strong> em <strong>${t.name}</strong>!`);
      await resolveStealOrDiscard(bot, t, ctrl, key === 'mao_leve');
      renderCallback();
      await sleep(950);
    }
  }

  // 6. Cartas em área (Ajudantes evitam usar se o Guardião estiver com pouca vida!)
  for (const key of ['tempestade', 'enxame']) {
    const aoe = bot.hand.find(c => c.key === key);
    if (!aoe) continue;

    const sheriffInDanger = (bot.role === 'ajudante' || bot.role === 'espiao') && sheriff && sheriff.hp <= 2;
    if (sheriffInDanger) continue;

    showSpotlight(bot.name, aoe, aoe.desc);
    updatePrompt(`⚡ <strong>${bot.name}</strong> ativou <strong>${aoe.name}</strong>!`);
    await playCardImmediate(bot, aoe);
    await sleep(1000);
    if (G.gameOver) return;
  }

  // 7. Atacar dentro do alcance
  while (canPlayAttack(bot)) {
    const atkCard = bot.hand.find(c => c.key === 'ataque' || (bot.hero.id === 'dancarina' && c.key === 'esquiva'));
    if (!atkCard) break;
    const validTargets = getAlivePlayers().filter(o => o.id !== bot.id && getDistance(bot, o) <= getPlayerRange(bot));
    const target = chooseBotTarget(bot, validTargets, 'attack');
    if (!target) break;

    removeFromHand(bot, atkCard.uid);
    discardCardObj(atkCard);
    bot.attacksPlayed += 1;
    showSpotlight(bot.name, atkCard, `Disparou contra <strong>${target.name}</strong>!`);
    updatePrompt(`⚔️ <strong>${bot.name}</strong> está atacando <strong>${target.name}</strong>!`);
    await resolveAttack(bot, target);
    await sleep(1050);
    if (G.gameOver) return;
  }

  // 8. Desafio de Heróis
  const duel = bot.hand.find(c => c.key === 'desafio');
  if (duel && bot.hand.filter(c => c.key === 'ataque').length >= 1) {
    const valid = getAlivePlayers().filter(o => o.id !== bot.id);
    const target = chooseBotTarget(bot, valid, 'duel');
    if (target) {
      removeFromHand(bot, duel.uid);
      discardCardObj(duel);
      showSpotlight(bot.name, duel, `Desafiou <strong>${target.name}</strong> para um duelo!`);
      updatePrompt(`🏆 <strong>${bot.name}</strong> desafiou <strong>${target.name}</strong>!`);
      await resolveDuel(bot, target);
      await sleep(950);
      if (G.gameOver) return;
    }
  }

  updatePrompt(`⏭️ <strong>${bot.name}</strong> está encerrando o turno...`);
  await sleep(750);
  await startDiscardPhase(bot);
}