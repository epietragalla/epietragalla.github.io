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