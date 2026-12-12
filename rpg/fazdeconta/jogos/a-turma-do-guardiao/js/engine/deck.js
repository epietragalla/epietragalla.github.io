import { CARD_TEMPLATES } from '../data/cards.js';
import { G } from '../state.js';
import { addLog } from '../ui/modals.js';

export function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildDeck80() {
  const deck = [];
  let uid = 1;
  CARD_TEMPLATES.forEach(tpl => {
    tpl.suits.forEach(suit => {
      deck.push({
        uid: `c_${uid++}`,
        key: tpl.key,
        name: tpl.name,
        color: tpl.color,
        type: tpl.type,
        icon: tpl.icon,
        desc: tpl.desc,
        target: tpl.target,
        range: tpl.range || null,
        unlimitedAttack: !!tpl.unlimitedAttack,
        suit
      });
    });
  });
  return shuffle(deck);
}

export function drawOneFromDeck() {
  if (G.deck.length === 0) {
    if (G.discard.length === 0) return null;
    G.deck = shuffle(G.discard);
    G.discard = [];
    addLog('🔄 O monte de compras acabou! O descarte foi reembaralhado.', 'special');
  }
  return G.deck.pop();
}

export function drawCards(player, amount, silent = false) {
  const drawn = [];
  for (let i = 0; i < amount; i++) {
    const card = drawOneFromDeck();
    if (card) {
      player.hand.push(card);
      drawn.push(card);
    }
  }
  if (!silent && drawn.length > 0) {
    addLog(`🃏 <strong>${player.name}</strong> comprou ${drawn.length} carta(s).`);
  }
  return drawn;
}

export function discardCardObj(card) {
  if (card) G.discard.push(card);
}

export function checkSuzyLafayette(player) {
  if (player.alive && player.hero.id === 'alquimista' && player.hand.length === 0) {
    addLog(`🧪 <strong>${player.name} (A Alquimista)</strong> ficou sem cartas e comprou +1 carta!`, 'special');
    drawCards(player, 1, true);
  }
}

export function removeFromHand(player, cardUid) {
  const idx = player.hand.findIndex(c => c.uid === cardUid);
  if (idx === -1) return null;
  const [card] = player.hand.splice(idx, 1);
  checkSuzyLafayette(player);
  return card;
}

export function isDynamiteExplosion(card) {
  if (!card || !card.suit.includes('♠')) return false;
  const val = card.suit.replace('♠', '');
  return ['2','3','4','5','6','7','8','9'].includes(val);
}

export function flipLuckCard(player, reason) {
  const isBardo = player.hero.id === 'bardo';
  if (isBardo) {
    const c1 = drawOneFromDeck();
    const c2 = drawOneFromDeck();
    if (!c1) return null;
    if (!c2) {
      discardCardObj(c1);
      addLog(`🎵 <strong>${player.name} (O Bardo)</strong> virou <strong>${c1.name} (${c1.suit})</strong> para ${reason}.`, 'special');
      return c1;
    }
    let chosen = c1;
    if (reason.includes('Nuvem')) {
      const c1Bad = isDynamiteExplosion(c1);
      chosen = c1Bad ? c2 : c1;
    } else {
      chosen = c2.suit.includes('♥') ? c2 : c1;
    }
    discardCardObj(c1);
    discardCardObj(c2);
    addLog(`🎵 <strong>${player.name} (O Bardo)</strong> virou <strong>${c1.suit}</strong> e <strong>${c2.suit}</strong> para ${reason} e escolheu <strong>${chosen.suit}</strong>!`, 'special');
    return chosen;
  }

  const card = drawOneFromDeck();
  if (card) {
    discardCardObj(card);
    addLog(`🍀 Teste de Sorte (${reason}) de <strong>${player.name}</strong>: virou <strong>${card.suit}</strong>.`, 'special');
  }
  return card;
}
