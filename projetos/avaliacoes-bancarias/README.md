# 📊 Panorama dos Aplicativos Bancários no Brasil (2026)
### Pesquisa Quantitativa, Qualitativa e Análise de Sentimento (ABSA) — Mercado, UX, UI & Service Design

![Python](https://img.shields.io/badge/Python-3.10%2B-blue)
![NLP](https://img.shields.io/badge/NLP-Scikit--Learn%20%7C%20ABSA-green)
![Dados](https://img.shields.io/badge/Avalia%C3%A7%C3%B5es-843.038-orange)
![Período](https://img.shields.io/badge/Per%C3%ADodo-Jan%E2%80%93Dez%202026-lightgrey)

Pipeline completo de coleta, tratamento, modelagem de NLP e visualização interativa das avaliações públicas de **32 aplicativos bancários** (de **28 instituições financeiras** no Brasil) na **Google Play Store** e na **Apple App Store** ao longo de **2026**.

O projeto transforma **843.038 avaliações** em inteligência acionável para **Mercado, Produto, UX Research, UI Design e Service Design**, culminando em um **relatório web interativo** (`relatorio/index.html`) e **8 gráficos executivos em PNG** (`relatorio/graficos/`).

---

## 🎯 Principais Resultados & Achados (2026)

* **Volume Analisado:** `843.038` avaliações escritas únicas (`781.107` Android + `61.931` iOS) entre `01/01/2026` e `17/12/2026`.
* **Base Qualitativa:** `239.382` reclamações (1–3★ com texto) classificadas em **9 pilares multirrótulo** de UX, UI, Produto e Service Design.
* **O "Abismo Invertido" (Android vs. iOS):** Em 28 de 31 pares, a nota escrita no iOS é inferior à do Android — explicado pelo viés de autosseleção de plataforma (`41,16%` das avaliações Android são 5★ ultra-curtas com ≤ 20 caracteres vs. apenas `19,58%` no iOS, onde os comentários têm média de `93,9` chars vs. `55,9` no Android).
* **Análise de Sentimento (NLP) + ABSA:** Classificador supervisionado próprio do domínio bancário (`TF-IDF 1–2 gramas + Regressão Logística` balanceada por banco) atingindo **94,84% de acurácia**, **94,78% de F1-Score** e **97,76% de ROC-AUC** em validação *hold-out* (20%).
  * Distribuição geral (1–5★): **`65,9%` Positivo** | **`4,6%` Neutro/Misto** | **`29,5%` Negativo**.
  * **`25.610` Críticas Ocultas:** Usuários que deram 4 ou 5 estrelas, mas expressaram frustração negativa no texto.
* **Sinais de UI & Service Design em 2026:** Rejeição a assistentes de IA impostos na interface sem opção de ocultar (`10.237` curtidas no comentário nº 1 da base), banners interrompendo o *Copia e Cola*, fricção em migrações de apps (*Sicredi X*, *Novo App CAIXA*) e gargalos de atendimento (*parede de chatbots* nos digitais vs. *ida forçada à agência* nos tradicionais).

---

## 🏦 Escopo de Aplicativos (32 Apps / 28 Instituições)

* **Tradicionais e Públicos (10):** Banco do Brasil, CAIXA, Novo App CAIXA, CAIXA Tem, Banco Itaú, Itaú Personnalité, Banco Bradesco, Santander Brasil, Banrisul, BRB Banco de Brasília.
* **Digitais, Fintechs e Crédito (15):** Nubank, Banco Inter, C6 Bank, PicPay, Mercado Pago, PagBank, Neon, Next, Will Bank *(apenas Android — liquidado pelo BC em jan/2026)*, Banco Pan, banco BV, Agibank, Banco BMG, Digio, Sofisa Direto.
* **Investimentos e Private (4):** BTG Pactual Banking, XP Investimentos, Banco Safra, Banco Daycoval.
* **Cooperativas (3):** Sicredi, Sicredi X, Sicoob.

---

## 🗂️ Estrutura do Projeto

```text
pesquisa_bancos/
├── dados_brutos/                         # Extrações brutas por loja e aplicativo (CSV)
│   ├── apps_descobertos.csv
│   ├── google_play/
│   ├── apple_app_store/                  # Camada RSS (preserva versão do app)
│   └── apple_app_store_profundo/         # Camada histórica profunda (supera teto de 500)
├── dados_consolidados/                   # Bases limpas, matrizes e saídas de NLP/ABSA
│   ├── avaliacoes_2026_completo.csv
│   ├── reclamacoes_2026_notas_1_a_3.csv
│   ├── reclamacoes_classificadas_2026.csv
│   ├── resumo_diagnostico_bancos.csv
│   ├── resumo_mensal_2026.csv
│   ├── ranking_dores_por_banco.csv
│   ├── ranking_dores_por_segmento.csv
│   ├── gap_android_vs_ios.csv
│   ├── detector_crises_2026.csv
│   ├── amostra_qualitativa_top_curtidas.csv
│   ├── sentimento_por_banco.csv
│   ├── sentimento_por_segmento.csv
│   ├── sentimento_banco_x_produto.csv
│   └── divergencias_nota_vs_texto.csv
├── relatorio/                            # Entregável final visual
│   ├── index.html                        # Dashboard editorial interativo (HTML/CSS/JS + Chart.js)
│   └── graficos/                         # 8 gráficos em PNG (180 DPI) prontos para slides
├── bancos_alvo.csv                       # Lista curada e validada dos 63 perfis de loja
├── 01_descobrir_ids.py                   # Busca de IDs na Google Play e iTunes Search API
├── 01b_preparar_lista.py                 # Pré-filtragem dos candidatos
├── 01c_corrigir_lista.py                 # Auditoria manual/automatizada de IDs e rótulos
├── 02_coletar_google.py                  # Scraper Google Play desde 01/01/2026
├── 03_coletar_apple.py                   # Scraper Apple RSS (mostrecent + mosthelpful)
├── 03b_coletar_apple_profundo.py         # Scraper Apple MZStore (supera limite de 500 reviews)
├── 04_consolidar_e_diagnostico.py        # União, deduplicação, fuso UTC-3 e diagnóstico
├── 05_classificar_e_analisar.py          # Taxonomia multirrótulo (9 pilares), gaps e crises
├── 06_gerar_resumo_leitura.py            # Exportador de digest em texto
├── 07_gerar_relatorio_e_graficos.py      # Geração dos PNGs 01–06 e relatório HTML base
├── 07b_adicionar_governanca.py           # Injeção de Linhagem, Janelas, Vieses e Dicionário
├── 08_sentimento_e_produtos.py           # Modelo NLP, ABSA por produto e PNGs 07–08
├── 08b_enriquecer_html_sentimento.py     # Tabelas completas e heatmap ABSA interativo no HTML
└── 08c_adicionar_perguntas_estrategicas.py # Seção de síntese estratégica (Q&A)
```

---

## ⚙️ Como Reproduzir ou Adaptar o Pipeline

### 1. Pré-requisitos e Instalação
```bash
python -m venv venv
# Windows (PowerShell): .\venv\Scripts\Activate.ps1
# Linux/Mac:            source venv/bin/activate

pip install google-play-scraper requests pandas matplotlib scikit-learn
```

### 2. Ordem de Execução
```bash
# 1. Descoberta e curadoria dos aplicativos
python 01_descobrir_ids.py
python 01b_preparar_lista.py
python 01c_corrigir_lista.py

# 2. Coleta nas lojas (pode ser interrompida e retomada — salva por banco)
python 02_coletar_google.py
python 03_coletar_apple.py
python 03b_coletar_apple_profundo.py

# 3. Consolidação, taxonomia UX e gráficos/relatório base
python 04_consolidar_e_diagnostico.py
python 05_classificar_e_analisar.py
python 07_gerar_relatorio_e_graficos.py
python 07b_adicionar_governanca.py

# 4. Análise de Sentimento + ABSA por produto + síntese final
python 08_sentimento_e_produtos.py
python 08b_enriquecer_html_sentimento.py
python 08c_adicionar_perguntas_estrategicas.py
```

### 3. Como Adaptar para Outros Setores ou Períodos
* **Outro setor (e-commerce, saúde, varejo, telecom):** edite a lista `BANCOS_PARA_BUSCAR` em `01_descobrir_ids.py` e o dicionário `MAPA_SEGMENTOS` em `04_consolidar_e_diagnostico.py`.
* **Outro recorte temporal (ex: 2027):** altere `DATA_CORTE = datetime(2026, 1, 1, 0, 0, 0)` em `02`, `03` e `03b`, além do filtro de datas em `04_consolidar_e_diagnostico.py`.

---

## 🔄 Como Reutilizar os Dados Gerados

Todos os arquivos em `dados_consolidados/` usam encoding **`UTF-8-SIG`** e separador **`;`** (compatíveis nativamente com Excel em português, Power BI, Python e DuckDB).

### Opção A — Em Python (Pandas)
```python
import pandas as pd

# Carregar apenas os resumos prontos (leves, abrem em milissegundos)
resumo_bancos = pd.read_csv("dados_consolidados/resumo_diagnostico_bancos.csv", sep=";", encoding="utf-8-sig")
absa = pd.read_csv("dados_consolidados/sentimento_banco_x_produto.csv", sep=";", encoding="utf-8-sig")

# Carregar a base completa (843k linhas) selecionando apenas colunas necessárias
cols = ["loja", "segmento", "banco_app", "ano_mes", "nota", "texto_completo"]
df = pd.read_csv("dados_consolidados/avaliacoes_2026_completo.csv", sep=";", encoding="utf-8-sig", usecols=cols)
```

### Opção B — Em Power BI / Tableau / Looker Studio
* Conecte diretamente os arquivos `resumo_diagnostico_bancos.csv`, `resumo_mensal_2026.csv`, `sentimento_por_banco.csv` e `sentimento_banco_x_produto.csv` usando delimitador `;` e origem `65001: Unicode (UTF-8)`.

### Opção C — Visualizar o Relatório Interativo
* Abra `relatorio/index.html` diretamente em qualquer navegador moderno (não requer servidor local).
* Para publicar online gratuitamente via **GitHub Pages**, configure *Settings → Pages* apontando para a pasta que contém `relatorio/index.html`.

---

## ⚖️ Governança, Privacidade (LGPD) e Limitações

1. **Privacidade:** Nomes de autores (`userName`) são descartados já na extração (`02_coletar_google.py`) ou não exportados para a camada analítica, mantendo apenas `review_id` pseudonimizado e textos públicos.
2. **Viés de Plataforma:** Os feeds públicos retornam exclusivamente avaliações **com texto**. No iOS, avaliações rápidas 5★ sem texto ficam apenas na Nota Vitrine, tornando os comentários escritos do iOS naturalmente mais críticos que os do Android.
3. **Assimetria entre Lojas:** Réplicas dos bancos (`resposta_banco`) existem apenas na Google Play. A versão do app (`versao_app_review`) no iOS está presente apenas nos registros capturados via camada RSS.
4. **Uso Responsável:** Os scripts implementam pausas entre requisições (`rate limiting`) para evitar sobrecarga nos servidores das lojas. Utilize os scripts respeitando os termos de uso das plataformas e apenas para fins analíticos e de pesquisa.

---

## 💡 Ideias de Trabalhos Derivados com Esta Base
* **Auditoria de Respostas dos Bancos:** medir quanto das réplicas em `resposta_banco` na Google Play são respostas genéricas ("copia e cola") vs. atendimento resolutivo.
* **Análise de *Churn Intent*:** minerar menções de cancelamento/portabilidade e concorrentes citados como destino.
* **Discovery de Features:** extrair pedidos explícitos de melhoria em avaliações de 3★ e 4★.
* **Análise de Acessibilidade:** investigar fricções relatadas por idosos, baixa escolaridade e usuários de leitores de tela (*TalkBack* / *VoiceOver*).

---

## 📝 Licença
Uso livre para fins de estudo, pesquisa e portfólio, respeitando as políticas das fontes originais (Google Play Store e Apple App Store). Se reutilizar o pipeline ou os achados, dê os devidos créditos ao repositório!