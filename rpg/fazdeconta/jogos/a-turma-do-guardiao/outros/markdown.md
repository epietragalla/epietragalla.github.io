Abaixo está o **Blueprint de Mecânicas (Passo 1)** do *BANG!* original, estruturado no template reutilizável de 7 seções. Ele separa a matemática e o fluxo do jogo do tema de Velho Oeste para facilitar a tradução para RPG no próximo passo.

---

# Blueprint de Mecânicas: BANG! (Original)

## 1. Metadados e Escala

* **Jogadores:** 4 a 7 participantes.
* **Componentes Base:** 7 cartas de identidade, 16 personagens, 80 cartas de ação, 7 cartas de resumo e marcadores de vida (balas).
* **Distribuição de Papéis:**
* **4 jogadores:** 1 Xerife, 1 Renegado, 2 Foras da Lei.
* **5 jogadores:** 1 Xerife, 1 Renegado, 2 Foras da Lei, 1 Vice.
* **6 jogadores:** 1 Xerife, 1 Renegado, 3 Foras da Lei, 1 Vice.
* **7 jogadores:** 1 Xerife, 1 Renegado, 3 Foras da Lei, 2 Vices.


* **Objetivos e Visibilidade:**
* **Xerife (Público):** eliminar todos os Foras da Lei e o Renegado.
* **Vice (Secreto):** proteger o Xerife; vence junto com ele, mesmo que seja eliminado antes.
* **Fora da Lei (Secreto):** eliminar o Xerife (podem eliminar uns aos outros para ganhar recompensas).
* **Renegado (Secreto):** ser o último jogador vivo na mesa.


* **Condições de Vitória (Fim Imediato):**
* Se o Xerife morrer: o Renegado vence apenas se for o único sobrevivente; em qualquer outro caso, os Foras da Lei vencem.
* Se todos os Foras da Lei e o Renegado morrerem: o Xerife e os Vices vencem.





## 2. Recursos e Atributos

* **Pontos de Vida (Balas):** 3 ou 4 balas iniciais, conforme o personagem. O Xerife recebe sempre **+1 bala adicional**.
* **Limite de Mão:** ao final do turno, o jogador só pode manter na mão um número de cartas igual à sua **vida atual**. A mão inicial também é igual à vida inicial.
* **Eliminação:** ao perder a última bala (e não jogar uma *Cerveja* imediatamente), o jogador sai do jogo, revela sua identidade e descarta todas as cartas da mão e da mesa.
* **Economia de Recompensa e Penalidade:**
* Eliminar um **Fora da Lei** concede **+3 cartas** do monte de compras imediatamente.
* Se o **Xerife** eliminar um **Vice**, o Xerife deve descartar **todas** as cartas da sua mão.





## 3. Espaço e Alcance

* **Geometria em Anel:** a distância entre dois jogadores é o menor número de assentos entre eles (sentido horário ou anti-horário). Jogadores eliminados deixam de ser contados, encurtando o anel.
* **Alcance Padrão (Colt .45):** todo jogador alcança naturalmente distância **1** (vizinhos imediatos). Essa arma base nunca pode ser roubada ou descartada.
* **Armas (Borda Azul):** substituem o alcance padrão (máximo de 1 arma equipada na mesa por vez). Não alteram a distância real entre jogadores, apenas o alcance máximo do disparo (ex.: *Pistola Volcanic* com alcance 1 e tiros ilimitados; *Espingarda Remington* com alcance 3; além de *Schofield*, *Carabina* e *Winchester*).
* **Modificadores Assimétricos de Visão:**
* **Mustang:** aumenta em **+1** a distância que os outros veem você (você vê os outros normalmente).
* **Mira:** reduz em **-1** a distância que você vê os outros (os outros veem você normalmente). Efeitos se somam ou se anulam.





## 4. Loop de Turno

O jogo roda em sentido horário, começando pelo Xerife.

1. **Pré-Turno (Condições Contínuas):** se houver *Dinamite* e/ou *Prisão* à sua frente, resolva-as antes de comprar cartas (a *Dinamite* sempre é resolvida primeiro).
2. **Fase 1 – Comprar:** compre 2 cartas do monte. Se o monte acabar, reembaralhe o descarte.
3. **Fase 2 – Agir:** jogue quantas cartas quiser (opcional), respeitando duas travas:
* Máximo de **1 carta BANG!** por turno (cartas com o *símbolo* de Bang!, como Metralhadora ou Duelo, não entram nesse limite).
* Não é permitido ter **duas cartas idênticas** viradas para cima à sua frente.


4. **Fase 3 – Descartar:** descarte cartas até ficar com no máximo o seu total atual de vidas.

* **Reações Fora do Turno:** apenas *Esquiva!* (contra tiros), *Cerveja* (apenas para evitar a perda da última vida; inativa quando restam só 2 jogadores), *Barril* (teste de sorte contra tiros) e descartes exigidos por *Duelo* ou *Índios*.



## 5. Motor de Resolução

* **Ataque e Defesa:** *BANG!* exige alvo dentro do alcance da arma. O alvo perde 1 vida, salvo se anular com *Esquiva!* ou *Barril*.
* **Duelo de Atrito:** o desafiado descarta *BANG!*, depois o desafiante, alternando até alguém ficar sem *BANG!* e perder 1 vida (*Esquiva!* e *Barril* não funcionam).
* **Compra de Sorte (Teste de Naipe):** vira-se a carta do topo do monte de compras, verifica-se o naipe/valor (ordem: `2-3-4-5-6-7-8-9-10-J-Q-K-A`) e descarta-se a carta:
* **Barril:** sucesso com **Copas** (anula um *BANG!*).
* **Prisão:** sucesso com **Copas** (descarta a Prisão e joga normal); falha descarta a Prisão e pula as Fases 1 e 2. O Xerife não pode ser preso.
* **Dinamite:** explode com **2 a 9 de Espadas** (perde 3 vidas e descarta; morte não conta como causada por outro jogador); se não explodir, passa para o jogador à esquerda.





## 6. Catálogo de Itens e Ações

| Categoria | Carta | Efeito Mecânico |
| --- | --- | --- |
| **Ação (Marrom)** | **BANG!** | Causa 1 de dano a um alvo dentro do alcance da arma (limite 1/turno). |
| **Ação (Marrom)** | **Esquiva!** | Reação: anula um *BANG!* direcionado a você. |
| **Ação (Marrom)** | **Cerveja** | Recupera 1 vida (até o máximo inicial). Pode ser usada fora do turno contra dano fatal. Inativa com 2 jogadores. |
| **Ação (Marrom)** | **Salão** | Todos os jogadores recuperam 1 vida (não pode ser usada fora do turno). |
| **Ação (Marrom)** | **Carruagem / Transporte** | Compra 2 cartas (*Carruagem*) ou 3 cartas (*Transporte*). |
| **Ação (Marrom)** | **Metralhadora** | Causa 1 *BANG!* em todos os outros jogadores (qualquer distância). |
| **Ação (Marrom)** | **Índios!** | Todos os outros jogadores descartam 1 *BANG!* ou perdem 1 vida (ignora *Esquiva!* e *Barril*). |
| **Ação (Marrom)** | **Duelo** | Desafia qualquer jogador a alternar descartes de *BANG!*; quem falhar primeiro perde 1 vida. |
| **Ação (Marrom)** | **Empório** | Revela cartas igual ao nº de jogadores vivos; cada um escolhe 1 em sentido horário. |
| **Ação (Marrom)** | **Pânico!** | Rouba 1 carta (da mão ou da mesa) de um jogador a distância 1. |
| **Ação (Marrom)** | **Cat Ballou** | Força qualquer jogador (qualquer distância) a descartar 1 carta (da mão ou da mesa). |
| **Contínua (Azul)** | **Armas** | Aumentam o alcance de tiro (ou permitem *BANG!* ilimitados, no caso da *Volcanic*). |
| **Contínua (Azul)** | **Mustang / Mira** | Modificadores passivos de distância (+1 defensivo / -1 ofensivo). |
| **Contínua (Azul)** | **Barril** | Permite Teste de Sorte (Copas) para anular *BANG!*. |
| **Contínua (Azul)** | **Prisão / Dinamite** | Condições negativas resolvidas por Teste de Sorte no pré-turno.

 |

## 7. Arquétipos / Personagens (16)

| Personagem | Vidas | Quebra de Regra (Habilidade) |
| --- | --- | --- |
| **Bart Cassidy** | 4 | Compra 1 carta sempre que perde 1 vida. |
| **Black Jack** | 4 | Mostra a 2ª carta comprada na Fase 1; se for Copas ou Ouros, compra +1 carta. |
| **Calamity Janet** | 4 | Pode usar *BANG!* como *Esquiva!* e vice-versa (respeitando o limite de 1 tiro/turno). |
| **El Gringo** | 3 | Sempre que perde vida por carta de outro jogador, rouba 1 carta aleatória da mão dele. |
| **Jesse Jones** | 4 | Na Fase 1, pode puxar a 1ª carta da mão de outro jogador em vez do monte. |
| **Jourdonnais** | 4 | Possui um *Barril* virtual permanente (acumula com um *Barril* real). |
| **Kit Carlson** | 4 | Na Fase 1, olha 3 cartas do monte, fica com 2 e devolve 1 ao topo. |
| **Lucky Duke** | 4 | Em qualquer Teste de Sorte, vira 2 cartas e escolhe qual usar. |
| **Paul Regret** | 3 | Possui um *Mustang* virtual permanente (acumula com *Mustang* real). |
| **Pedro Ramirez** | 4 | Na Fase 1, pode pegar a 1ª carta do topo do descarte em vez do monte. |
| **Rose Doolan** | 4 | Possui uma *Mira* virtual permanente (acumula com *Mira* real). |
| **Sid Ketchum** | 4 | Pode descartar 2 cartas a qualquer momento para recuperar 1 vida. |
| **Slab the Killer** | 4 | Seus *BANG!* exigem **2** *Esquivas!* para serem anulados (*Barril* conta como 1). |
| **Suzy Lafayette** | 4 | Sempre que ficar sem cartas na mão, compra 1 carta imediatamente. |
| **Vulture Sam** | 4 | Quando qualquer jogador é eliminado, pega todas as cartas dele (mão e mesa). |
| **Willy the Kid** | 4 | Pode jogar quantas cartas *BANG!* quiser no seu turno.

 |

---

O **Passo 1** está fechado e revisado. Para avançarmos para o **Passo 2 (Mapeamento Tabuleiro → RPG)**, você já tem um **tema/cenário** em mente para o seu RPG (ex.: manter Velho Oeste, ir para Cyberpunk, Fantasia Medieval, Espionagem) ou prefere fazer o mapeamento de forma genérica primeiro?

Aqui está o **Passo 2: Mapeamento Genérico (Tabuleiro → RPG)**, seguindo exatamente a mesma numeração do Passo 1 para que o seu protocolo continue padronizado e reutilizável em outros jogos.

---

# Mapeamento Genérico: Motor do BANG! → Sistema de RPG

## 1. Papéis e Objetivos → Agendas Secretas de Cena

Em vez de um grupo cooperativo tradicional de RPG, este motor cria um **RPG de Intriga, Tensão e Traição** (ideal para *one-shots* ou arcos curtos em ambientes fechados).

| No Tabuleiro | No RPG (Genérico) | Função Narrativa |
| --- | --- | --- |
| **Xerife (Público)** | **O Alvo / Líder** | Autoridade visível da cena; todos sabem quem ele é e o que defende. |
| **Vice (Secreto)** | **O Protetor Oculto** | Aliado infiltrado; precisa proteger o Líder sem se expor cedo demais. |
| **Fora da Lei (Secreto)** | **Os Conspiradores** | Facção hostil; querem derrubar o Líder, mas podem trair uns aos outros por vantagem pessoal. |
| **Renegado (Secreto)** | **O Oportunista** | Agente duplo; manipula os dois lados para sobrar sozinho no final.

 |

## 2. Recursos e Atributos → Vigor e Capacidade Tática

* **Pontos de Vida (Balas) → Vigor / Estresse:** representa o quanto o personagem aguenta antes de cair (3 ou 4 níveis, +1 para o Líder).
* **Limite de Mão = Vida Atual → Espiral de Desgaste:** uma das melhores mecânicas para importar intacta. Quanto mais ferido o personagem fica, menos cartas (opções táticas) consegue manter prontas na mão ao fim do turno.
* **Recompensa (+3 cartas) e Penalidade (perder a mão) → Moral e Consequência Social:** abater um Conspirador gera *impulso/recursos* imediatos; o Líder derrubar um aliado por engano causa *colapso moral/tático*.



## 3. Espaço e Alcance → Zonas de Engajamento

Num RPG, "quem está sentado ao seu lado na mesa" quebra a imersão. A tradução direta é transformar o anel em **Faixas de Distância** (ou manter um mapa circular de zonas).

* **Distância 1 a 4:** vira **Engajado (1)**, **Curto (2)**, **Médio (3)** e **Longo (4)**.
* **Armas (Borda Azul):** definem o **Alcance Efetivo** do equipamento principal do personagem (1 equipamento principal ativo por vez; o ataque básico/improvisado tem sempre alcance 1).
* **Mustang (+1 defensivo) → Cobertura / Mobilidade:** dificulta que outros alcancem ou mirem em você.
* **Mira (-1 ofensivo) → Posicionamento / Vantagem Tática:** facilita alcançar alvos mais distantes.



## 4. Loop de Turno → Estrutura de Rodada de Conflito

O turno do tabuleiro vira a **Rodada Tática** do RPG:

1. **Pré-Turno (Ameaças Ativas):** testar se perigos contínuos disparam (*Condições* como Prisão ou Bomba-Relógio).
2. **Fase 1 – Preparo (Comprar 2 cartas):** o personagem lê a cena e ganha novas oportunidades táticas.
3. **Fase 2 – Ação (Jogar cartas):** descreve o que faz na ficção usando as cartas como gatilho (trava de **1 Ataque Direto principal** por turno, mas ações secundárias e equipamentos livres).
4. **Fase 3 – Exaustão (Descartar excedente):** o personagem só retém opções compatíveis com seu Vigor atual.

* **Reações Fora do Turno:** funcionam como **Interrupções Narrativas** (esquivar, usar um último fôlego antes de cair, responder a um desafio).



## 5. Motor de Resolução → Oráculo de Baralho

O sistema de **Compra de Sorte (Naipe)** do *BANG!* já é um motor de resolução completo que dispensa dados — e pode ser expandido para testes fora do combate no RPG:

* **Teste Padrão (ex.: Barril / Prisão):** vire a carta do topo. Se sair o **Naipe Favorável (Copas)**, é um **Sucesso** (25% de chance base, ou pode ser ampliado para Copas/Ouros = 50% em testes comuns de RPG).
* **Teste de Catástrofe (ex.: Dinamite):** vire a carta do topo. Se sair **2 a 9 de Espadas**, o pior acontece (dano grave ou reviravolta crítica).
* **Duelo de Atrito:** disputa prolongada onde dois personagens queimam recursos (*Ataques*) alternadamente até um ceder.



## 6. Catálogo de Cartas → Manobras, Recursos e Condições

Em vez de traduzir carta por carta com nomes de Velho Oeste, agrupamos o baralho em **6 funções universais de RPG**:

| Tipo no Tabuleiro | Função no RPG (Genérico) | Exemplos do Original |
| --- | --- | --- |
| **Ataque Direto** | Golpe / Disparo / Agressão principal (1/turno) | *BANG!* |
| **Defesa / Recuperação** | Reação defensiva e recuperação de Vigor | *Esquiva!*, *Cerveja*, *Salão* |
| **Ataque em Área / Pressão** | Ameaça ambiental ou ofensiva contra todos | *Metralhadora*, *Índios!* |
| **Controle e Sabotagem** | Desarmar, roubar item ou forçar confronto | *Pânico!*, *Cat Ballou*, *Duelo* |
| **Suprimento / Oportunidade** | Comprar cartas ou distribuir recursos na cena | *Carruagem*, *Transporte*, *Empório* |
| **Equipamentos e Condições** | Vantagens passivas ou penalidades contínuas | *Armas*, *Mustang*, *Mira*, *Barril*, *Prisão*, *Dinamite*

 |

## 7. Os 16 Personagens → 4 Pilares de Arquétipos

No RPG, os 16 personagens deixam de ser "figuras fixas" e viram **Talentos / Especializações** que o jogador escolhe ao criar a ficha, organizados em 4 perfis:

* **Controle de Recursos (Mão/Baralho):** manipulam compra, descarte e roubo de cartas (*Black Jack, Jesse Jones, Kit Carlson, Pedro Ramirez, Suzy Lafayette, Vulture Sam*).
* **Sobrevivência e Defesa:** mitigam dano, curam ou punem quem os ataca (*Bart Cassidy, El Gringo, Jourdonnais, Paul Regret, Sid Ketchum*).
* **Ofensiva e Alcance:** quebram limites de ataque, distância ou defesa inimiga (*Calamity Janet, Rose Doolan, Slab the Killer, Willy the Kid*).
* **Manipulação de Sorte:** alteram a probabilidade do Oráculo de Baralho (*Lucky Duke*).



---

Com o **Passo 2** pronto, o próximo passo é o **Passo 3 (Resolver os "Buracos" de RPG)** — decidir como funcionam as cenas fora do combate, o que acontece quando um jogador é eliminado e se o jogo terá Mestre (GM) ou será sem Mestre. Quer avançar para o Passo 3 agora?

Aqui está o **Passo 3: Resolução dos "Buracos" de RPG**. Como todo jogo de tabuleiro foca em conflito fechado, adaptar para RPG exige fechar **4 lacunas de design**. Abaixo estão as opções prontas para cada uma — basta escolher qual encaixa melhor no estilo de mesa que você quer criar.

---

# Decisões de Design: Fechando as Lacunas do RPG

## 1. Cenas Fora do Combate (Diálogo, Investigação e Blefe)

O *BANG!* original não tem "tempo de paz": começa direto no tiroteio. Para funcionar como RPG, você precisa escolher o ritmo da sessão:

* **Opção A – Dois Modos (Cena Livre ↔ Conflito):** a sessão alterna entre *Cenas Narrativas* (os jogadores conversam, investigam pistas e tentam deduzir quem é quem sem usar turnos) e *Rodadas Táticas* (quando alguém puxa o gatilho ou dispara uma traição, entram as 3 fases do turno).
* **Opção B – Turno Híbrido (Ação + Cena):** o jogo inteiro roda em turnos, mas antes de jogar cartas na Fase 2, o jogador tem 1 minuto de *Roleplay* (acusar alguém, negociar uma aliança ou descrever uma movimentação no cenário).
* **Opção C – Pressão Contínua (One-Shot Curto):** não há cenas livres longas; a partida inteira é uma única cena de alta tensão (ex.: um impasse em uma sala trancada), onde cada carta jogada exige uma frase de interpretação.

## 2. O Que Fazer com Jogadores Eliminados?

No tabuleiro, quem chega a 0 balas sai da partida e espera terminar. Em um RPG, ficar 40 minutos sem jogar pode esfriar a mesa.

* **Opção A – Eliminação Clássica (Sessão Rápida):** mantém a regra original. Funciona muito bem se o RPG for pensado para partidas curtas (30 a 60 minutos).
* **Opção B – "Fantasma" / Influência de Bastidor:** o personagem cai (morre ou fica inconsciente) e revela sua identidade, mas o jogador continua participando comprando 1 carta por rodada para jogar *apenas* efeitos ambientais (como *Dinamite*, *Índios!* ou *Empório*) ou dar dicas enigmáticas.
* **Opção C – Recuo / Incapacitado:** ao chegar a 0 de Vigor, o personagem não morre — ele é **Neutralizado** (amarrado, ferido ou expulso da cena), revela sua identidade e sai do combate, mas pode voltar se alguém gastar uma ação/carta específica para resgatá-lo (mantendo o risco, mas permitindo reviravoltas).

## 3. Autoridade na Mesa (Com Mestre vs. Sem Mestre)

* **Opção A – Com Mestre (GM):** o Mestre controla o cenário, interpreta NPCs secundários, dispara eventos ambientais (usando as cartas de *Índios!* e *Empório* como gatilhos de cena) e arbitra testes fora das cartas.
* **Opção B – Sem Mestre (GM-less):** todos os jogadores têm papéis secretos e o próprio baralho faz o papel de "Mestre". Quem joga a carta narra a ação; quem sofre a carta narra a reação. É o formato mais fiel ao DNA do *BANG!*.

## 4. Testes Fora das Cartas (Ações Improvisadas)

No RPG, um jogador inevitavelmente vai perguntar: *"Posso tentar arrombar a porta?"* ou *"Consigo mentir para o Líder?"*. Para não precisar criar um sistema paralelo de dados, usamos o próprio **Oráculo de Baralho** do jogo:

* **Regra Sugerida (Vire 1 carta do topo do monte):**
* **Copas ou Ouros (Vermelho – 50%):** Sucesso (consegue o que queria).
* **Paus ou Espadas (Preto – 50%):** Falha ou Sucesso com Consequência (algo dá errado ou chama atenção).
* **Modificador de Risco:** se o jogador descartar **1 carta da própria mão**, ele pode virar **2 cartas** do topo e escolher o melhor resultado (dando utilidade narrativa para cartas sobrando na mão).



---

Para fecharmos o Passo 3 e irmos direto para o **Passo 4 (escrever o MVP completo das regras jogáveis em Markdown)**, quais opções você escolhe para:

1. **Ritmo:** A (Dois Modos), B (Turno Híbrido) ou C (Pressão Contínua)?
2. **Eliminação:** A (Clássica), B (Influência de Bastidor) ou C (Incapacitado)?
3. **Mesa:** A (Com Mestre) ou B (Sem Mestre)?

Perfeito — manter a engenharia original intacta e fazer apenas o *reskin* (troca de tema, nomes e poderes) depois é a forma mais segura de garantir que o jogo não quebre matematicamente.

Abaixo está o **Passo 4: Manual Base em Markdown (100% fiel ao PDF do BANG! original)**. Ele já está organizado como um documento mestre: quando você quiser adaptar para qualquer cenário de RPG, basta substituir os nomes entre colchetes ou manter a estrutura trocando apenas o vocabulário.

---

# MANUAL DE REGRAS — SISTEMA BASE (MOTOR BANG!)

## 1. Visão Geral e Componentes

Jogo de combate tático e identidades secretas para **4 a 7 jogadores**, composto por:

* **7 Cartas de Identidade:** 1 Xerife, 2 Vices, 3 Foras da Lei, 1 Renegado.
* **16 Cartas de Personagens:** cada uma com pontos de vida (balas) e 1 habilidade única.
* **80 Cartas de Ação:** divididas em borda marrom (efeito imediato) e borda azul (efeito contínuo).
* **Marcadores de Vida (Balas)** e **7 Cartas de Resumo**.



## 2. Identidades e Objetivos

| Identidade | Visibilidade | Objetivo |
| --- | --- | --- |
| **Xerife** | Revelada | Eliminar todos os Foras da Lei e o Renegado. |
| **Vice** | Secreta | Ajudar e proteger o Xerife; vence junto com ele, mesmo se for eliminado antes. |
| **Fora da Lei** | Secreta | Eliminar o Xerife (podem eliminar uns aos outros para ganhar recompensas). |
| **Renegado** | Secreta | Ser o último jogador vivo na mesa.

 |

**Distribuição por Número de Jogadores:**

* **4 jogadores:** 1 Xerife, 1 Renegado, 2 Foras da Lei.
* **5 jogadores:** 1 Xerife, 1 Renegado, 2 Foras da Lei, 1 Vice.
* **6 jogadores:** 1 Xerife, 1 Renegado, 3 Foras da Lei, 1 Vice.
* **7 jogadores:** 1 Xerife, 1 Renegado, 3 Foras da Lei, 2 Vices.



## 3. Preparação da Partida

1. Embaralhe as cartas de identidade correspondentes ao número de jogadores e entregue 1 virada para baixo a cada participante. Apenas o **Xerife** revela sua carta.
2. Embaralhe os 16 personagens e entregue 1 a cada jogador. Todos leem em voz alta o nome e a habilidade do seu personagem.
3. Cada jogador ajusta seus **Pontos de Vida (Balas)** conforme indicado no personagem. O **Xerife** sempre começa com **+1 bala adicional**.
4. Embaralhe as 80 cartas de ação e entregue a cada jogador um número de cartas igual ao seu total inicial de balas. Forme o **Monte de Compras** com o restante e deixe espaço para o **Monte de Descarte**.
5. O **Xerife** começa o jogo.



## 4. Estrutura do Turno

O jogo ocorre em sentido horário. Se o jogador tiver **Dinamite** e/ou **Prisão** à sua frente, deve resolvê-las antes da Fase 1 (sempre a *Dinamite* primeiro).

1. **Fase 1 – Comprar:** compre 2 cartas do topo do monte de compras. Se o monte acabar, reembaralhe o descarte para formar um novo monte.
2. **Fase 2 – Jogar Cartas:** jogue quantas cartas quiser (opcional), respeitando duas regras:
* Máximo de **1 carta BANG!** por turno (cartas com o *símbolo* de BANG!, como Metralhadora ou Duelo, não entram nesse limite).
* Você nunca pode ter **duas cartas idênticas** com a face virada para cima à sua frente.


3. **Fase 3 – Descartar Excedentes:** descarte cartas da mão até ficar com, no máximo, o número de cartas igual aos seus **pontos de vida atuais**.



## 5. Distância, Alcance e Compra de Sorte

* **Distância:** é o menor número de lugares entre dois jogadores (sentido horário ou anti-horário). Jogadores eliminados não são mais contados, aproximando os sobreviventes.
* **Alcance Padrão (Colt .45):** todo jogador alcança naturalmente distância **1**. A Colt .45 nunca pode ser roubada ou descartada.
* **Armas:** cartas de borda azul que substituem a Colt .45 e aumentam o alcance máximo de tiro (você só pode ter **1 arma** equipada por vez; ao jogar outra, descarte a anterior). Armas não alteram a distância entre jogadores, apenas o alcance do disparo.
* **Compra de Sorte (Teste de Naipe):** quando uma carta exige um naipe/valor (sequência: `2-3-4-5-6-7-8-9-10-J-Q-K-A`), vire a carta do topo do monte de compras, verifique o canto inferior esquerdo e descarte-a.



## 6. Eliminação, Recompensas e Fim de Jogo

* **Eliminação:** ao perder a última bala, o jogador é eliminado (a menos que jogue imediatamente uma carta **Cerveja**). Ele revela sua identidade e descarta todas as cartas da mão e da mesa.
* **Recompensa:** qualquer jogador que eliminar um **Fora da Lei** (mesmo outro Fora da Lei) compra imediatamente **3 cartas**.
* **Penalidade:** se o **Xerife** eliminar um **Vice**, o Xerife deve descartar **todas** as cartas da sua mão.
* **Fim de Jogo:** termina imediatamente quando:
* **O Xerife é morto:** se o Renegado for o único vivo, ele vence; em qualquer outro caso, os Foras da Lei vencem.
* **Todos os Foras da Lei e o Renegado são mortos:** o Xerife e os Vices vencem.


* **Continuidade (Novo Jogo):** sobreviventes podem manter seus personagens (sem as cartas); eliminados sorteiam novos personagens.



## 7. Catálogo de Cartas

### Cartas de Ação (Borda Marrom — Jogar e Descartar)

* **BANG!:** reduz em 1 a vida de um alvo dentro do alcance da sua arma (máximo 1 por turno).
* **Esquiva!:** jogada fora do turno para anular um *BANG!* direcionado a você.
* **Cerveja:** recupera 1 ponto de vida (nunca acima do máximo inicial). Pode ser jogada no seu turno ou fora do turno *apenas* para evitar um tiro fatal. **Não tem efeito quando restam apenas 2 jogadores.**
* **Salão:** todos os jogadores recuperam 1 ponto de vida (não pode ser usada fora do turno contra dano fatal).
* **Carruagem / Transporte:** compre 2 cartas (*Carruagem*) ou 3 cartas (*Transporte*).
* **Metralhadora:** dispara um *BANG!* contra todos os outros jogadores (qualquer distância); não conta no limite de 1 *BANG!* por turno.
* **Índios!:** todos os outros jogadores devem descartar 1 *BANG!* ou perder 1 ponto de vida (*Esquiva!* e *Barril* não funcionam).
* **Duelo:** desafia qualquer jogador (qualquer distância). O desafiado descarta 1 *BANG!*, depois o desafiante, alternando até alguém ficar sem *BANG!* e perder 1 vida (*Esquiva!* e *Barril* não funcionam; não conta no limite de 1 *BANG!*).
* **Empório:** vire cartas do monte igual ao número de jogadores vivos; começando por você em sentido horário, cada um escolhe 1 carta para a mão.
* **Pânico!:** roube 1 carta (aleatória da mão ou escolhida da mesa) de um jogador a distância **1**.
* **Cat Ballou:** force qualquer jogador (qualquer distância) a descartar 1 carta (aleatória da mão ou escolhida da mesa).



### Cartas Contínuas (Borda Azul — Ficam na Mesa)

* **Armas:** aumentam o alcance de tiro (*Schofield*, *Espingarda Remington* [alcance 3], *Carabina*, *Winchester*). A **Pistola Volcanic** mantém alcance **1**, mas permite jogar quantas cartas *BANG!* quiser no turno.
* **Mustang:** outros jogadores veem você a **+1** de distância (você os vê normalmente).
* **Mira:** você vê todos os outros jogadores a **-1** de distância (eles veem você normalmente).
* **Barril:** ao ser alvo de um *BANG!*, faça uma Compra de Sorte; se sair **Copas**, o tiro é anulado (se falhar, ainda pode usar *Esquiva!*).
* **Prisão:** jogada em qualquer jogador (exceto o **Xerife**). Antes do turno, o alvo faz uma Compra de Sorte: se sair **Copas**, descarta a Prisão e joga normalmente; se falhar, descarta a Prisão e pula as Fases 1 e 2 (ainda pode se defender fora do turno).
* **Dinamite:** fica à sua frente até o próximo turno. Antes da Fase 1, faça uma Compra de Sorte: se sair **2 a 9 de Espadas**, explode (perde 3 vidas e descarta; a morte não conta como causada por outro jogador); se não explodir, passa para o jogador à esquerda.



## 8. Lista de Personagens (16)

| Personagem | Vidas | Habilidade Especial |
| --- | --- | --- |
| **Bart Cassidy** | 4 | Sempre que perde 1 vida, compra 1 carta do monte. |
| **Black Jack** | 4 | Na Fase 1, revela a 2ª carta comprada; se for Copas ou Ouros, compra +1 carta (sem revelar). |
| **Calamity Janet** | 4 | Pode usar *BANG!* como *Esquiva!* e vice-versa (respeitando o limite de 1 tiro/turno). |
| **El Gringo** | 3 | Sempre que perde vida por carta de outro jogador, rouba 1 carta aleatória da mão dele (não vale para Dinamite). |
| **Jesse Jones** | 4 | Na Fase 1, pode puxar a 1ª carta aleatoriamente da mão de outro jogador em vez do monte. |
| **Jourdonnais** | 4 | Possui um *Barril* virtual permanente (acumula com um *Barril* real). |
| **Kit Carlson** | 4 | Na Fase 1, olha as 3 primeiras cartas do monte, fica com 2 e devolve 1 ao topo. |
| **Lucky Duke** | 4 | Em qualquer Compra de Sorte, vira 2 cartas, escolhe qual usar e descarta ambas. |
| **Paul Regret** | 3 | Possui um *Mustang* virtual permanente (acumula com um *Mustang* real). |
| **Pedro Ramirez** | 4 | Na Fase 1, pode comprar a 1ª carta do topo do descarte em vez do monte. |
| **Rose Doolan** | 4 | Possui uma *Mira* virtual permanente (acumula com uma *Mira* real). |
| **Sid Ketchum** | 4 | A qualquer momento, pode descartar 2 cartas da mão para recuperar 1 vida (até o máximo inicial). |
| **Slab the Killer** | 4 | Seus *BANG!* exigem **2** *Esquivas!* para serem anulados (*Barril* conta como 1). |
| **Suzy Lafayette** | 4 | Assim que ficar sem cartas na mão, compra 1 carta do monte. |
| **Vulture Sam** | 4 | Sempre que um jogador for eliminado, pega todas as cartas dele (mão e mesa) para sua mão. |
| **Willy the Kid** | 4 | Pode jogar quantas cartas *BANG!* quiser durante seu turno.

 |

---

O manual base está pronto e 100% fiel ao PDF. Agora podemos ir para a parte divertida: **qual tema de RPG** você quer aplicar sobre esse esqueleto (ex.: Fantasia Medieval, Cyberpunk, Apocalipse Zumbi, Espionagem) para começarmos a rebatizar papéis, cartas e personagens?