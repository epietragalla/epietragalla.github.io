import { ICONS } from '../data/icons.js';
import { G } from '../state.js';

export function isRedSuit(suit) {
  return suit.includes('♥') || suit.includes('♦');
}

export function renderSmallCardHTML(card, playable = false, selected = false, extraClass = '') {
  return `
    <div class="play-card ${card.color}-card ${playable ? 'playable' : ''} ${selected ? 'selected' : ''} ${extraClass}" data-uid="${card.uid}" title="${card.name} (${card.suit}) — ${card.desc}">
      <div class="card-top-bar">
        <span class="card-type-pill">${card.type}</span>
        <span class="card-suit ${isRedSuit(card.suit) ? 'suit-red' : 'suit-black'}">${card.suit}</span>
      </div>
      <div class="card-svg-box">${ICONS[card.icon] || ''}</div>
      <div class="card-title">${card.name}</div>
      <div class="card-desc">${card.desc}</div>
    </div>
  `;
}

export function updatePrompt(html) {
  document.getElementById('actionPrompt').innerHTML = html;
}

export function addLog(html, type = '') {
  const feed = document.getElementById('logFeed');
  const div = document.createElement('div');
  div.className = `log-entry ${type}`;
  div.innerHTML = html;
  feed.prepend(div);
}

export function showSpotlight(actorName, card, detailText) {
  const banner = document.getElementById('spotlightBanner');
  if (!banner) return;
  document.getElementById('spotlightIcon').innerHTML = ICONS[card.icon] || '🃏';
  document.getElementById('spotlightActor').textContent = `${actorName} jogou:`;
  document.getElementById('spotlightCardName').textContent = `${card.name} (${card.suit})`;
  document.getElementById('spotlightDetail').innerHTML = detailText;
  banner.classList.remove('hidden');
  banner.style.animation = 'none';
  void banner.offsetWidth;
  banner.style.animation = '';
}

export function hideSpotlight() {
  const banner = document.getElementById('spotlightBanner');
  if (banner) banner.classList.add('hidden');
}

export function openModal(title, textHTML, cardsHTML = '', buttons = []) {
  return new Promise(resolve => {
    const modal = document.getElementById('interactionModal');
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalText').innerHTML = textHTML;
    document.getElementById('modalCardsGrid').innerHTML = cardsHTML;

    const actionsEl = document.getElementById('modalActions');
    actionsEl.innerHTML = '';
    buttons.forEach(btnCfg => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = btnCfg.className || 'btn-start';
      b.innerHTML = btnCfg.label;
      b.onclick = () => {
        modal.classList.remove('active');
        resolve(btnCfg.value);
      };
      actionsEl.appendChild(b);
    });

    modal.classList.add('active');
  });
}

export function askYesNo(title, textHTML, yesLabel, noLabel) {
  return openModal(title, textHTML, '', [
    { label: yesLabel, value: true, className: 'btn-start' },
    { label: noLabel, value: false, className: 'btn-rules-lobby' }
  ]);
}

export function notifyHumanAlert(title, textHTML, card = null) {
  const cardHTML = card ? renderSmallCardHTML(card, false) : '';
  return openModal(title, textHTML, cardHTML, [
    { label: 'Entendi', value: true, className: 'btn-start' }
  ]);
}

export function promptHumanDodge(attacker, dodgeCards, needed, triggerCard = null) {
  return new Promise(resolve => {
    const modal = document.getElementById('interactionModal');
    const attackName = triggerCard ? triggerCard.name : 'ATAQUE!';
    document.getElementById('modalTitle').textContent = `🛡️ Alvo de ${attackName}!`;
    document.getElementById('modalText').innerHTML = `<strong>${attacker.name}</strong> atingiu você com <strong>${attackName}</strong>! Selecione <strong>${needed}</strong> carta(s) para desviar ou aceite perder 1 ❤️.`;

    const selected = new Set();
    const grid = document.getElementById('modalCardsGrid');
    const actions = document.getElementById('modalActions');

    function renderModalState() {
      grid.innerHTML = dodgeCards.map(c => renderSmallCardHTML(c, true, selected.has(c.uid))).join('');

      grid.querySelectorAll('.play-card').forEach(el => {
        el.onclick = () => {
          const uid = el.dataset.uid;
          if (selected.has(uid)) selected.delete(uid);
          else if (selected.size < needed) selected.add(uid);
          renderModalState();
        };
      });

      actions.innerHTML = '';
      if (selected.size === needed) {
        const btnUse = document.createElement('button');
        btnUse.className = 'btn-start';
        btnUse.textContent = `🛡️ Usar ${needed} Carta(s)`;
        btnUse.onclick = () => {
          modal.classList.remove('active');
          resolve(dodgeCards.filter(c => selected.has(c.uid)));
        };
        actions.appendChild(btnUse);
      }

      const btnTake = document.createElement('button');
      btnTake.className = 'btn-rules-lobby';
      btnTake.textContent = '💔 Não Esquivar (-1 ❤️)';
      btnTake.onclick = () => {
        modal.classList.remove('active');
        resolve([]);
      };
      actions.appendChild(btnTake);
    }

    renderModalState();
    modal.classList.add('active');
  });
}

export function promptGeneralStorePick(revealedCards) {
  return new Promise(resolve => {
    const modal = document.getElementById('interactionModal');
    document.getElementById('modalTitle').textContent = '🎪 Feira de Vila Velha';
    document.getElementById('modalText').innerHTML = 'Clique na carta que deseja levar para a sua mão:';
    document.getElementById('modalActions').innerHTML = '';

    const grid = document.getElementById('modalCardsGrid');
    grid.innerHTML = revealedCards.map(c => renderSmallCardHTML(c, true)).join('');
    grid.querySelectorAll('.play-card').forEach(el => {
      el.onclick = () => {
        const picked = revealedCards.find(c => c.uid === el.dataset.uid);
        modal.classList.remove('active');
        resolve(picked);
      };
    });
    modal.classList.add('active');
  });
}

export function promptKitCarlson(player, top3) {
  return new Promise(resolve => {
    const modal = document.getElementById('interactionModal');
    document.getElementById('modalTitle').textContent = '🧭 Poder de A Exploradora';
    document.getElementById('modalText').innerHTML = 'Olhe as 3 cartas do topo do monte e clique na <strong>1 carta que deseja devolver</strong> ao topo:';
    document.getElementById('modalActions').innerHTML = '';

    const grid = document.getElementById('modalCardsGrid');
    grid.innerHTML = top3.map(c => renderSmallCardHTML(c, true)).join('');
    grid.querySelectorAll('.play-card').forEach(el => {
      el.onclick = () => {
        const returnUid = el.dataset.uid;
        top3.forEach(c => {
          if (c.uid === returnUid) G.deck.push(c);
          else player.hand.push(c);
        });
        addLog(`🧭 <strong>${player.name} (A Exploradora)</strong> escolheu 2 cartas e devolveu 1 ao topo.`, 'special');
        modal.classList.remove('active');
        resolve();
      };
    });
    modal.classList.add('active');
  });
}

export function promptDiscardCards(player, count, text) {
  return new Promise(resolve => {
    const modal = document.getElementById('interactionModal');
    document.getElementById('modalTitle').textContent = 'Escolha as Cartas';
    document.getElementById('modalText').innerHTML = text;
    const selected = new Set();
    const grid = document.getElementById('modalCardsGrid');
    const actions = document.getElementById('modalActions');

    function update() {
      grid.innerHTML = player.hand.map(c => renderSmallCardHTML(c, true, selected.has(c.uid))).join('');
      grid.querySelectorAll('.play-card').forEach(el => {
        el.onclick = () => {
          const uid = el.dataset.uid;
          if (selected.has(uid)) selected.delete(uid);
          else if (selected.size < count) selected.add(uid);
          update();
        };
      });
      actions.innerHTML = '';
      if (selected.size === count) {
        const ok = document.createElement('button');
        ok.className = 'btn-start';
        ok.textContent = 'Confirmar Escolha';
        ok.onclick = () => {
          modal.classList.remove('active');
          resolve(player.hand.filter(c => selected.has(c.uid)));
        };
        actions.appendChild(ok);
      }
      const cancel = document.createElement('button');
      cancel.className = 'btn-rules-lobby';
      cancel.textContent = 'Cancelar';
      cancel.onclick = () => {
        modal.classList.remove('active');
        resolve(null);
      };
      actions.appendChild(cancel);
    }
    update();
    modal.classList.add('active');
  });
}

export function promptSelectPlayer(title, candidates) {
  return openModal(
    title,
    'Escolha um jogador:',
    '',
    candidates.map(p => ({ label: `${p.name} (${p.hand.length} cartas)`, value: p, className: 'btn-start' }))
  );
}

export function promptChooseZoneOption(title, text, options) {
  return openModal(
    title,
    text,
    '',
    options.map(opt => ({ label: opt.label, value: opt, className: 'btn-start' }))
  );
}
