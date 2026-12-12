import { G, sleep } from '../state.js';
import { addLog, notifyHumanAlert, showSpotlight, updatePrompt } from '../ui/modals.js';
import { discardCardObj, removeFromHand } from './deck.js';
import { canPlayAttack, getAlivePlayers, getDistance, getPlayerRange } from './rules.js';
import { playCardImmediate, resolveAttack, resolveDuel, resolveStealOrDiscard } from './actions.js';
import { startDiscardPhase } from './turns.js';

let renderCallback = () => {};
export function registerBotRenderCallback(fn) {
  renderCallback = fn;
}

export function chooseBotTarget(bot, candidates) {
  if (candidates.length === 0) return null;
  const sheriff = G.players.find(p => p.role === 'guardiao');

  if (bot.role === 'bagunceiro') {
    if (sheriff && candidates.some(c => c.id === sheriff.id)) return sheriff;
    candidates.sort((a, b) => (bot.suspicion[a.id] || 0) - (bot.suspicion[b.id] || 0));
    return candidates[0];
  }

  if (bot.role === 'guardiao' || bot.role === 'ajudante') {
    const nonSheriff = candidates.filter(c => c.role !== 'guardiao');
    if (nonSheriff.length === 0) return null;
    nonSheriff.sort((a, b) => (bot.suspicion[b.id] || 0) - (bot.suspicion[a.id] || 0));
    return nonSheriff[0];
  }

  const bagunceirosCount = getAlivePlayers().filter(p => p.role === 'bagunceiro').length;
  const pool = (bagunceirosCount > 0 && sheriff)
    ? candidates.filter(c => c.id !== sheriff.id)
    : candidates;
  const finalPool = pool.length > 0 ? pool : candidates;
  return finalPool[Math.floor(Math.random() * finalPool.length)];
}

export async function runBotTurn(bot) {
  await sleep(950);
  if (G.gameOver || !bot.alive) return;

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

  // 2. Equipar cartas azuis
  const blueCards = bot.hand.filter(c => c.color === 'blue' && c.target === 'equip');
  for (const bc of blueCards) {
    if (!bc.range && bot.equips.some(e => e.key === bc.key)) continue;
    if (bc.range && bot.weapon && bot.weapon.range >= bc.range) continue;
    showSpotlight(bot.name, bc, bc.desc);
    updatePrompt(`🛡️ <strong>${bot.name}</strong> equipou <strong>${bc.name}</strong>!`);
    await playCardImmediate(bot, bc);
    await sleep(900);
  }

  // 3. Curar se estiver ferido
  while (bot.hp < bot.maxHp) {
    const healCard = bot.hand.find(c => (c.key === 'pocao' && getAlivePlayers().length > 2) || c.key === 'fonte');
    if (!healCard) break;
    showSpotlight(bot.name, healCard, healCard.desc);
    updatePrompt(`🧪 <strong>${bot.name}</strong> usou <strong>${healCard.name}</strong>!`);
    await playCardImmediate(bot, healCard);
    await sleep(900);
  }

  // 4. Prender com Teia Pegajosa
  const teia = bot.hand.find(c => c.key === 'teia');
  if (teia) {
    const valid = getAlivePlayers().filter(o => o.id !== bot.id && o.role !== 'guardiao' && !o.equips.some(e => e.key === 'teia'));
    const t = chooseBotTarget(bot, valid);
    if (t) {
      removeFromHand(bot, teia.uid);
      t.equips.push(teia);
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

  // 5. Mão Leve / Vento Forte
  for (const key of ['mao_leve', 'vento']) {
    const ctrl = bot.hand.find(c => c.key === key);
    if (!ctrl) continue;
    const maxDist = key === 'mao_leve' ? 1 : 99;
    const valid = getAlivePlayers().filter(o => o.id !== bot.id && getDistance(bot, o) <= maxDist && (o.hand.length > 0 || o.weapon || o.equips.length > 0));
    const t = chooseBotTarget(bot, valid);
    if (t) {
      showSpotlight(bot.name, ctrl, `Alvo escolhido: <strong>${t.name}</strong>.`);
      updatePrompt(`💨 <strong>${bot.name}</strong> usou <strong>${ctrl.name}</strong> em <strong>${t.name}</strong>!`);
      await resolveStealOrDiscard(bot, t, ctrl, key === 'mao_leve');
      renderCallback();
      await sleep(950);
    }
  }

  // 6. Cartas em área
  for (const key of ['tempestade', 'enxame']) {
    const aoe = bot.hand.find(c => c.key === key);
    if (aoe) {
      showSpotlight(bot.name, aoe, aoe.desc);
      updatePrompt(`⚡ <strong>${bot.name}</strong> ativou <strong>${aoe.name}</strong>!`);
      await playCardImmediate(bot, aoe);
      await sleep(1000);
      if (G.gameOver) return;
    }
  }

  // 7. Atacar dentro do alcance
  while (canPlayAttack(bot)) {
    const atkCard = bot.hand.find(c => c.key === 'ataque' || (bot.hero.id === 'dancarina' && c.key === 'esquiva'));
    if (!atkCard) break;
    const validTargets = getAlivePlayers().filter(o => o.id !== bot.id && getDistance(bot, o) <= getPlayerRange(bot));
    const target = chooseBotTarget(bot, validTargets);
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
    const target = chooseBotTarget(bot, valid);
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
