export const CARD_TEMPLATES = [
  // 63 Borda Marrom
  { key: 'ataque', name: 'ATAQUE!', color: 'brown', type: 'Ação', icon: 'ataque', desc: 'Tira 1 ❤️ de um alvo no alcance (máx. 1/turno).', target: 'reach',
    suits: ['A♠','K♠','Q♠','J♠','10♠','9♠','8♠','7♠','6♠','5♠','4♠','3♠','2♠','A♦','K♦','Q♦','J♦','10♦','9♦','8♦','7♦','6♦','5♦','4♦','3♦'] },
  { key: 'esquiva', name: 'ESQUIVA!', color: 'brown', type: 'Reação', icon: 'esquiva', desc: 'Anula 1 ATAQUE! direcionado a você.', target: 'reaction',
    suits: ['2♣','3♣','4♣','5♣','6♣','7♣','8♣','9♣','10♣','J♣','Q♣','K♣'] },
  { key: 'pocao', name: 'Poção de Cura', color: 'brown', type: 'Ação', icon: 'pocao', desc: 'Recupera +1 ❤️ (inativa com 2 jogadores).', target: 'self',
    suits: ['6♥','7♥','8♥','9♥','10♥','J♥'] },
  { key: 'mao_leve', name: 'Mão Leve!', color: 'brown', type: 'Ação', icon: 'mao_leve', desc: 'Pega 1 carta (mão ou mesa) a distância 1.', target: 'dist1_card',
    suits: ['J♥','Q♥','A♥','8♦'] },
  { key: 'vento', name: 'Vento Forte!', color: 'brown', type: 'Ação', icon: 'vento', desc: 'Descarta 1 carta (mão ou mesa) a qualquer distância.', target: 'any_card',
    suits: ['K♥','9♦','10♦','J♦'] },
  { key: 'desafio', name: 'Desafio de Heróis!', color: 'brown', type: 'Ação', icon: 'desafio', desc: 'Duelo de cartas ATAQUE!; quem ficar sem perde 1 ❤️.', target: 'any_player',
    suits: ['Q♦','J♠','8♣'] },
  { key: 'enxame', name: 'Enxame de Insetos!', color: 'brown', type: 'Ação', icon: 'enxame', desc: 'Outros descartam 1 ATAQUE! ou perdem 1 ❤️.', target: 'all_others',
    suits: ['K♦','A♦'] },
  { key: 'feira', name: 'Feira de Vila Velha', color: 'brown', type: 'Ação', icon: 'feira', desc: 'Revela cartas para todos escolherem 1 em sentido horário.', target: 'all',
    suits: ['9♣','Q♠'] },
  { key: 'bau_madeira', name: 'Baú de Madeira', color: 'brown', type: 'Tesouro', icon: 'bau_madeira', desc: 'Compre 2 cartas do monte.', target: 'self',
    suits: ['9♠','9♠'] },
  { key: 'bau_ferro', name: 'Baú de Ferro', color: 'brown', type: 'Tesouro', icon: 'bau_ferro', desc: 'Compre 3 cartas do monte.', target: 'self',
    suits: ['3♥'] },
  { key: 'tempestade', name: 'Tempestade de Raios', color: 'brown', type: 'Ação', icon: 'tempestade', desc: 'Dispara 1 ATAQUE! em todos os outros jogadores.', target: 'all_others',
    suits: ['10♥'] },
  { key: 'fonte', name: 'Fonte de Água Mágica', color: 'brown', type: 'Ação', icon: 'fonte', desc: 'Todos os jogadores recuperam +1 ❤️.', target: 'all',
    suits: ['5♥'] },

  // 17 Borda Azul
  { key: 'teia', name: 'Teia Pegajosa', color: 'blue', type: 'Condição', icon: 'teia', desc: 'Prende um alvo (exceto Guardião). ♥ escapa no pré-turno.', target: 'other_non_sheriff',
    suits: ['J♠','10♠','4♥'] },
  { key: 'lanca', name: 'Lança (Alcance 2)', color: 'blue', type: 'Arma', icon: 'lanca', desc: 'Equipa arma com alcance 2.', target: 'equip', range: 2,
    suits: ['J♣','Q♣','K♠'] },
  { key: 'barreira', name: 'Barreira de Luz', color: 'blue', type: 'Proteção', icon: 'barreira', desc: 'Ao sofrer ATAQUE!, vire 1 carta: ♥ anula!', target: 'equip',
    suits: ['Q♠','K♠'] },
  { key: 'cavalo', name: 'Cavalo Alado', color: 'blue', type: 'Montaria', icon: 'cavalo', desc: 'Outros veem você a +1 de distância.', target: 'equip',
    suits: ['8♥','9♥'] },
  { key: 'shuriken', name: 'Shurikens da Ninja', color: 'blue', type: 'Arma', icon: 'shuriken', desc: 'Alcance 1; permite jogar quantos ATAQUE! quiser.', target: 'equip', range: 1, unlimitedAttack: true,
    suits: ['10♠','10♣'] },
  { key: 'nuvem', name: 'Nuvem Trovejante', color: 'blue', type: 'Condição', icon: 'nuvem', desc: 'No pré-turno: 2–9♠ tira 3 ❤️; senão passa à esquerda.', target: 'equip',
    suits: ['2♥'] },
  { key: 'lente', name: 'Lente de Aumento', color: 'blue', type: 'Item', icon: 'lente', desc: 'Você vê outros jogadores a -1 de distância.', target: 'equip',
    suits: ['A♠'] },
  { key: 'funda', name: 'Funda Derruba-Gigantes', color: 'blue', type: 'Arma', icon: 'funda', desc: 'Equipa arma com alcance 3.', target: 'equip', range: 3,
    suits: ['K♣'] },
  { key: 'arco', name: 'Arco Élfico', color: 'blue', type: 'Arma', icon: 'arco', desc: 'Equipa arma com alcance 4.', target: 'equip', range: 4,
    suits: ['A♣'] },
  { key: 'cajado', name: 'Cajado de Zaimen', color: 'blue', type: 'Arma', icon: 'cajado', desc: 'Equipa arma com alcance 5.', target: 'equip', range: 5,
    suits: ['8♠'] }
];

export const ROLE_META = {
  guardiao: { label: '👑 Guardião da Vila', css: 'role-guardiao', goal: 'Fazer todos os Bagunceiros e o Espião desmaiarem!' },
  ajudante: { label: '🛡️ Ajudante', css: 'role-ajudante', goal: 'Proteger o Guardião da Vila até a vitória!' },
  bagunceiro: { label: '⚡ Bagunceiro', css: 'role-bagunceiro', goal: 'Fazer o Guardião da Vila desmaiar!' },
  espiao: { label: '🕵️ Espião Solitário', css: 'role-espiao', goal: 'Ser o último herói acordado (Guardião cai por último)!' }
};

export const BOT_NAMES = [
  'Léo', 'Maya', 'Téo', 'Nina', 'Bia', 'Davi',
  'Flor', 'Luca', 'Clara', 'Beto', 'Lara', 'Caio',
  'Mila', 'Junin', 'Ester', 'Rafa', 'Estela', 'Pedrinho'
];
