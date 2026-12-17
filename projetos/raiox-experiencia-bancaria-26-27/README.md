# Raio-X da Experiência Bancária no Brasil (2026–2027)
### Benchmark Multi-Fonte: Atrito Regulatório (BCB), Custo do Crédito e Voz do Usuário (Android & iOS)

> **Resumo Executivo:** Estudo quantitativo e qualitativo sobre as **14 maiores instituições financeiras do Brasil** (5 bancos tradicionais, 7 digitais/fintechs e 2 cooperativas), cruzando dados oficiais do **Banco Central do Brasil (BCB)** com mineração de **~10.100 avaliações recentes** da Google Play Store e Apple App Store sob a ótica de **UX Research, UX Writing, UX Design e Service Design**.

---

## Principais Descobertas

1. **O mito "Digital vs. Tradicional" não se sustenta:** No 3º trimestre de 2026 (`2026-T3`), os dois extremos do Ranking BCB são digitais: **Nubank (`10,68`)** vs. **C6 Bank (`52,31`)**. Embora ambos recebam demanda proporcional parecida no regulador (`249,1` vs. `233,1` reclamações respondidas por milhão de clientes), no **C6 Bank 24,18% procedem** (falha operacional / *Service Design*), enquanto no **Nubank apenas 4,78% procedem** (ruído de comunicação / *UX Writing*).
2. **O "Combo de Risco" no crédito das fintechs:** Cruzando a API de Taxas de Juros do BCB (`nov–dez/2026`), **Neon (`888,7% a.a.`)**, **PicPay (`774,3% a.a.`)** e **C6 Bank (`545,5% a.a.`)** praticam os maiores juros do cartão rotativo e concentram as maiores taxas de procedência no BC (`18,9%` a `27,6%`).
3. **A virada operacional das fintechs (`2025-T3 → 2026-T3`):** Todas as 7 fintechs analisadas reduziram seu índice anual no BCB — lideradas por **Inter (`-80,86%`)** e **Neon (`-47,89%`)** — enquanto **Banco do Brasil (`+15,82%`)**, **Bradesco (`+10,61%`)** e **Santander (`+1,71%`)** registraram alta.
4. **Média histórica das lojas esconde crises crônicas no iOS:** Embora ostentem notas acumuladas de ~4,7★, **C6 Bank (`88,0%` em 7,5 meses)** e **Bradesco (`82,0%` em 3 meses)** concentram esmagadora maioria de reviews negativos (1–3★) na Apple App Store. Já a **Caixa** tem índice baixo no BCB (`17,15`), mas despenca de **4,64★ (Android)** para **4,11★ (iOS)** com queixas severas de bugs/login (`UX Design`).
5. **Cooperativas entregam menor fricção e menor custo:** O **Sicoob** pratica o menor rotativo (`187,0% a.a.`) e cheque especial (`68,8% a.a.`, menos da metade do teto dos comerciais), com apenas `7,84%` de procedência no BCB; o **Sicredi** somou `0` reclamações procedentes na amostra analisada em `2026-T3`.

---

## Fontes de Dados Utilizadas

| Camada | Fonte Oficial / Pública | Escopo Coletado |
| :--- | :--- | :--- |
| **1. Atrito Regulatório** | API CKAN & RDRWeb — Banco Central do Brasil | 11 trimestres (`2024-T1` a `2026-T3`), 2.061 registros |
| **2. Custo do Crédito** | API Olinda BCB (`TaxasJurosDiariaPorInicioPeriodo`) | Janela `27/11/2026 a 03/12/2026` (10.000 registros PF) |
| **3. Voz do Usuário (Android)** | Google Play Store (`google-play-scraper`) | Nota oficial + 400 reviews mais recentes/banco (5.600 relatos) |
| **4. Voz do Usuário (iOS)** | Apple App Store (iTunes Search API & RSS JSON) | Nota oficial + até 400 reviews recentes/banco (4.500+ relatos) |
| **5. Contexto Macro** | Pesquisa Febraban 2026 & Notas Técnicas BCB | Investimento em TI/IA, MED 2.0 Pix e Portabilidade Open Finance |

---

## Estrutura do Repositório

```text
├── coleta_bcb.py                  # Descoberta do catálogo de dados abertos do BCB (CKAN)
├── baixar_serie_bcb.py            # Download e consolidação histórica (2024–2026)
├── analise_completa_bcb.py        # Limpeza, padronização e métricas derivadas (2026-T3)
├── analise_e_graficos.py          # Geração dos gráficos estáticos em PNG (Matplotlib/Seaborn)
├── coleta_taxas_juros_bcb.py      # Coleta via API Olinda BCB e cruzamento com o ranking
├── coleta_reviews_playstore.py    # Coleta e classificação NLP de reviews Android (Google Play)
├── coleta_reviews_appstore.py     # Coleta e classificação NLP de reviews iOS (Apple App Store)
├── extrair_resumo_v3.py           # Auditoria temporal e extração de citações representativas
├── relatorio_bancario_2027.html   # Relatório estratégico interativo (Chart.js)
├── index.html                     # Cópia para publicação no GitHub Pages (opcional)
├── requirements.txt               # Dependências Python do projeto
└── *.csv / *.png                  # Bases consolidadas e gráficos gerados

---

## Como o Repositório Funciona (Arquitetura do Fluxo)

O projeto opera em uma arquitetura modular de **3 estágios**, onde cada script lê ou enriquece o anterior usando o nome padronizado da instituição (`Banco`) como chave única de cruzamento:

1. **Padronização e Saneamento (ETL):** Os arquivos brutos do Banco Central trazem separadores numéricos no padrão brasileiro e mudanças de nome entre trimestres (ex.: alteração de razão social de conglomerados digitais). A etapa inicial normaliza tipos numéricos, resolve colisões de nomes e unifica tudo em tabelas limpas com métricas proporcionais à base de clientes.
2. **Enriquecimento Multidimensional:** Sobre a chave `Banco`, o pipeline acopla dados de preço (taxas de crédito da API Olinda) e a camada qualitativa das lojas de aplicativos (Android e iOS). Os comentários coletados passam por um classificador baseado em expressões regulares (`CATEGORIAS_UX`) que rotula queixas de 1 a 3 estrelas em quatro pilares: *Usabilidade/Bugs*, *Atendimento/Processos*, *Clareza/Comunicação* e *Segurança/Fraude*.
3. **Camada de Consumo (Estática e Interativa):** Os resultados alimentam tanto saídas prontas para BI/planilhas (`.csv` em UTF-8 BOM) e gráficos para apresentações (`.png`), quanto um relatório HTML autônomo (`Chart.js`) que roda localmente no navegador sem necessidade de servidor ou banco de dados.

---

## Como Este Projeto Pode Ser Usado

Este repositório foi estruturado para atender **4 perfis diferentes de uso** — desde quem não programa até quem deseja reutilizar o código:

### 1. Para Leitores Não-Técnicos, Gestores e Recrutadores
* **Acesso direto sem código:** Não é necessário instalar Python para explorar os dados. Basta abrir o relatório HTML no navegador (ou via link do GitHub Pages) para filtrar segmentos, ordenar a matriz comparativa, consultar o raio-x individual por banco e exportar o material em PDF.
* **Uso em BI e Planilhas:** Os arquivos `.csv` consolidados já estão tratados e prontos para serem importados diretamente no Excel, Power BI, Tableau ou Looker Studio.

### 2. Para Times de UX Research, UX Writing e Service Design
* **Diagnóstico de backlog:** Use o cruzamento entre *volume de acionamento sem infração* e *taxa de falha confirmada* como modelo para separar problemas de conteúdo/expectativa (UX Writing) de gargalos operacionais/atendimento (Service Design).
* **Template de taxonomia NLP:** O dicionário de expressões regulares nos coletores de reviews pode ser copiado e ajustado para categorizar chamados internos de SAC, pesquisas NPS abertas ou tickets de Zendesk/Intercom.

### 3. Para Analistas de Dados e Produto (Monitoramento Contínuo)
* **Atualização trimestral:** Sempre que o Banco Central liberar um novo trimestre (ex.: `2026-T4` em diante), basta atualizar a lista de anos/trimestres nos parâmetros de ingestão para gerar a série atualizada automaticamente.
* **Expansão de competidores:** Para incluir novos bancos, financeiras ou cooperativas na análise, basta adicionar o nome oficial do conglomerado no dicionário de mapeamento e o respectivo ID do app nas lojas.

### 4. Para Adaptação em Outros Setores
* Os scripts de coleta da Google Play e da Apple App Store funcionam de forma independente da base do BCB. Trocando apenas os IDs/termos de busca dos aplicativos, a mesma estrutura de comparação *cross-platform* (Android vs. iOS) pode ser aplicada a mercados como **varejo, telecomunicações, seguradoras, healthtechs ou mobilidade**.

---

## Customizações Rápidas

* **Alterar o volume de reviews coletados:** Ajuste a constante `QTD_REVIEWS_POR_BANCO` (Google Play) ou `max_paginas` (App Store, onde cada página retorna até 50 avaliações).
* **Refinar categorias de UX:** Edite o dicionário `CATEGORIAS_UX` nos coletores das lojas para incluir novos termos específicos do seu produto (ex.: *Pix Automático*, *Open Finance*, *consignado*, *cartão virtual*).
* **Explorar novas modalidades de crédito:** No coletor de taxas de juros, adicione novas strings em `modalidades_alvo` (como *financiamento imobiliário* ou *aquisição de veículos*) usando os nomes retornados pela própria API Olinda.