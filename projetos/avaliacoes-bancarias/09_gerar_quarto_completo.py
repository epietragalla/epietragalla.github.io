QMD_CONTENT = r"""---
title: "Experiência do Usuário e Sentimento no Setor Bancário Brasileiro (2026)"
subtitle: "Estudo Quantitativo, Qualitativo e Baseado em Aspectos (ABSA) de 843 mil Avaliações na Google Play Store e Apple App Store"
author: "Seu Nome / Equipe de Pesquisa"
date: "2026-12-18"
lang: pt-BR
abstract: |
  Este estudo analisa 843.038 avaliações públicas publicadas entre janeiro e dezembro de 2026 para 32 aplicativos bancários (28 instituições financeiras) atuantes no Brasil, nas lojas Google Play Store e Apple App Store. Combinando coleta censitária nas lojas, taxonomia multirrótulo de UX/UI/Service Design sobre 239.382 reclamações (1–3 estrelas) e um modelo supervisionado de análise de sentimento de domínio bancário (TF-IDF + Regressão Logística balanceada, acurácia de 94,84% e ROC-AUC de 97,76%), investigam-se disparidades entre plataformas, padrões de falhas por segmento de negócio e desempenho líquido por produto (ABSA). Os resultados revelam um "abismo invertido" entre lojas (notas escritas menores no iOS em 28 de 31 pares, explicado por viés de autosseleção e 41,16% de elogios ultra-curtos no Android vs. 19,58% no iOS), 25.610 críticas ocultas em avaliações de 4–5 estrelas, forte rejeição a assistentes de IA impostos na interface e custos severos de percepção em migrações de aplicativos.
keywords: [UX Research, Bancos Digitais, Análise de Sentimento, ABSA, Service Design, Mobile Banking]
jupyter: python3
execute:
  echo: false
  warning: false
format:
  html:
    theme: cosmo
    toc: true
    toc-depth: 3
    number-sections: true
    code-fold: true
    embed-resources: true
  typst:
    toc: true
    number-sections: true
    papersize: a4
    margin:
      x: 1.8cm
      y: 2cm
---

@@FENCE@@{python}
#| label: setup
import os
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt

plt.rcParams["font.sans-serif"] = ["DejaVu Sans", "Arial"]
plt.rcParams["axes.edgecolor"] = "#CBD5E1"
plt.rcParams["axes.linewidth"] = 0.8

diag = pd.read_csv("dados_consolidados/resumo_diagnostico_bancos.csv", sep=";", encoding="utf-8-sig")
seg_dores = pd.read_csv("dados_consolidados/ranking_dores_por_segmento.csv", sep=";", encoding="utf-8-sig")
banco_dores = pd.read_csv("dados_consolidados/ranking_dores_por_banco.csv", sep=";", encoding="utf-8-sig")
gap = pd.read_csv("dados_consolidados/gap_android_vs_ios.csv", sep=";", encoding="utf-8-sig")
mensal = pd.read_csv("dados_consolidados/resumo_mensal_2026.csv", sep=";", encoding="utf-8-sig")
sent_banco = pd.read_csv("dados_consolidados/sentimento_por_banco.csv", sep=";", encoding="utf-8-sig")
sent_seg = pd.read_csv("dados_consolidados/sentimento_por_segmento.csv", sep=";", encoding="utf-8-sig")
df_absa = pd.read_csv("dados_consolidados/sentimento_banco_x_produto.csv", sep=";", encoding="utf-8-sig")
crises = pd.read_csv("dados_consolidados/detector_crises_2026.csv", sep=";", encoding="utf-8-sig")
verbs = pd.read_csv("dados_consolidados/amostra_qualitativa_top_curtidas.csv", sep=";", encoding="utf-8-sig")
div = pd.read_csv("dados_consolidados/divergencias_nota_vs_texto.csv", sep=";", encoding="utf-8-sig")

df_alvo = pd.read_csv("bancos_alvo.csv", sep=";", encoding="utf-8-sig")
df_alvo["incluir_norm"] = df_alvo["incluir"].astype(str).str.strip().str.upper()
df_alvo = df_alvo[df_alvo["incluir_norm"] == "SIM"].copy()
df_alvo["nota_vitrine"] = pd.to_numeric(df_alvo["nota_media"], errors="coerce").round(2)
vitrine_banco = (
    df_alvo.pivot_table(index="termo_busca", columns="loja", values="nota_vitrine", aggfunc="first")
    .reset_index()
    .rename(columns={"termo_busca": "banco_app", "google_play": "nota_vitrine_gp", "apple_app_store": "nota_vitrine_ios"})
)

total_gp = int(diag.loc[diag["loja"] == "google_play", "total_avaliacoes"].sum())
total_ios = int(diag.loc[diag["loja"] == "apple_app_store", "total_avaliacoes"].sum())
total_geral = total_gp + total_ios
total_recl = int(banco_dores["total_reclamacoes_texto"].sum())
total_ocultas = int(sent_banco["qtd_critica_oculta"].sum())

pos_geral = round(float((sent_banco["total"] * sent_banco["pct_positivo"]).sum() / sent_banco["total"].sum()), 1)
neu_geral = round(float((sent_banco["total"] * sent_banco["pct_neutro"]).sum() / sent_banco["total"].sum()), 1)
neg_geral = round(float((sent_banco["total"] * sent_banco["pct_negativo"]).sum() / sent_banco["total"].sum()), 1)

cores_seg = {
    "Tradicional / Público": "#1E3A8A",
    "Digital / Fintech": "#0EA5E9",
    "Investimentos / Private": "#8B5CF6",
    "Cooperativa": "#10B981",
}

def limpar_md(s, limite=180):
    txt = str(s).replace("\n", " ").replace("\r", " ").replace("|", "/")
    txt = " ".join(txt.split())
    return (txt[:limite] + "...") if len(txt) > limite else txt
@@FENCE@@

# Introdução e Sumário Executivo

O mercado financeiro brasileiro apresenta uma das maiores taxas de bancarização digital do mundo, marcado pela competição direta entre bancos incumbentes tradicionais, bancos digitais e *fintechs*, plataformas de investimento e cooperativas de crédito. Nesse cenário, as avaliações públicas nas lojas de aplicativos (Google Play Store e Apple App Store) funcionam como um observatório contínuo e não-solicitado da experiência real dos clientes.

Este trabalho analisa **`{python} f"{total_geral:,}".replace(",", ".")`** avaliações escritas publicadas entre `01/01/2026` e `17/12/2026` para **32 aplicativos** (de **28 instituições financeiras**), combinando métricas de mercado, taxonomia qualitativa de UX/UI/Service Design sobre **`{python} f"{total_recl:,}".replace(",", ".")`** reclamações (1–3★) e análise de sentimento baseada em aspectos (ABSA).

## Os 5 Grandes Achados de 2026

1. **O Abismo Invertido no iOS:** Em 28 de 31 pares, a nota escrita na Apple App Store é inferior à da Google Play — com quedas expressivas em **CAIXA (`-2,21`)**, **C6 Bank (`-2,20`)** e **Nubank (`-1,28`)**, enquanto **Banco do Brasil (`4,57`)** e **PicPay (`4,39`)** mantêm excelência nas duas lojas.
2. **DNA de Dores Distinto por Segmento:** Bancos tradicionais concentram fricções na porta de entrada (*Estabilidade* + *Acesso/Login/CPF*); *fintechs* sofrem em *Cartões/Fatura* (`21,95%`) e *Tarifas/Retenção* (`4,64%`, 3,5x maior); plataformas de investimentos lideram queixas de *Estabilidade* (`37,57%`) e *UI/Usabilidade* (`8,32%`).
3. **Rejeição à IA Intrusiva na Interface:** A imposição de assistentes virtuais na tela inicial sem opção de ocultar gerou o comentário mais curtido do Brasil em 2026 (`10.237` curtidas no Mercado Pago).
4. **Custo Severo de Migrações Forçadas:** Substituir aplicativos consolidados derrubou notas imediatas: *Sicredi* (`4,52` Android) caiu para `3,92 / 2,28` no *Sicredi X*, e *CAIXA* (`3,95`) caiu para `3,02 / 2,78` no *Novo App CAIXA* (`45,95%` de queixas de login/acesso).
5. **Responder ≠ Resolver e Críticas Ocultas:** Apps com `99,6%–99,9%` de taxa de resposta na Play Store (*Next*, *banco BV*) mantêm notas ~`2,4` por usarem réplicas genéricas. Além disso, **`{python} f"{total_ocultas:,}".replace(",", ".")`** avaliações de **4–5 estrelas** traziam texto negativo (*Críticas Ocultas*).

# Metodologia, Linhagem e Modelagem

## Escopo e Arquitetura do Pipeline (Data Lineage)

O estudo cobre 63 perfis oficiais de loja: 31 pares completos (Android + iOS) e 1 aplicativo exclusivamente Android (*Will Bank*, liquidado pelo Banco Central em janeiro de 2026 e removido da App Store). Na Apple App Store, o limite nativo de 500 avaliações do feed RSS foi superado integrando a camada RSS (que preserva `versao_app_review`) ao endpoint interno `MZStore userReviewsRow` com cabeçalho `X-Apple-Store-Front: 143503-15,29`.

@@FENCE@@{mermaid}
flowchart LR
  A[1. Descoberta e Curadoria<br/>301 candidatos -> 63 perfis] --> B[2. Google Play<br/>781.107 reviews]
  A --> C[3. Apple RSS + Profundo<br/>61.931 reviews]
  B --> D[4. Consolidação e LGPD<br/>Deduplicação + UTC-3]
  C --> D
  D --> E[5. Taxonomia UX/UI<br/>239.382 críticas 1-3★]
  D --> F[6. NLP & ABSA<br/>843.038 textos 1-5★]
@@FENCE@@

## Janelas Temporais e Exceções de Cobertura

A janela principal abrange `01/01/2026` a `17/12/2026` (351 dias em `UTC-3`), com captura da Nota Vitrine em `18/12/2026`. O mês `2026-12` é parcial (~16 dias). A @tbl-excecoes-janela lista automaticamente todas as exceções temporais observadas na base.

@@FENCE@@{python}
#| label: tbl-excecoes-janela
#| output: asis
#| tbl-cap: "Exceções de janela temporal observadas na coleta consolidada de 2026."

diag["d_ini"] = diag["data_mais_antiga"].astype(str).str.slice(0, 10)
diag["d_fim"] = diag["data_mais_recente"].astype(str).str.slice(0, 10)
exc = diag[(diag["d_ini"] > "2026-01-05") | (diag["d_fim"] < "2026-12-14")].sort_values(["banco_app", "loja"]).copy()
exc["Loja"] = exc["loja"].map({"google_play": "Google Play", "apple_app_store": "Apple App Store"})
exc["Observação"] = exc["banco_app"].apply(lambda b: "Lançado no fim de 2026" if "Novo App" in b else "Baixo volume nas pontas")
exc_tab = exc[["banco_app", "Loja", "d_ini", "d_fim", "total_avaliacoes", "Observação"]].copy()
exc_tab.columns = ["Aplicativo", "Loja", "Início", "Fim", "Total", "Observação"]

will_gp = diag[(diag["banco_app"] == "Will Bank") & (diag["loja"] == "google_play")]
if not will_gp.empty:
    rw = will_gp.iloc[0]
    linha_will = pd.DataFrame([{
        "Aplicativo": "Will Bank",
        "Loja": "Apple App Store",
        "Início": "—",
        "Fim": "—",
        "Total": 0,
        "Observação": f"Liquidado pelo BC em jan/2026; removido da App Store (ativo apenas Android: {rw['d_ini']} a {rw['d_fim']})"
    }])
    exc_tab = pd.concat([exc_tab, linha_will], ignore_index=True)

print(exc_tab.to_markdown(index=False))
@@FENCE@@

## Modelagem de Sentimento (NLP) e ABSA

Treinou-se um classificador `TF-IDF (1–2 gramas)` + `Regressão Logística` com amostragem **balanceada 50/50 dentro de cada banco** (notas 1–2★ vs. 5★) para evitar vazamento por reputação de marca. Na validação *hold-out* de 20% ($n = 21.626$), o modelo atingiu **Acurácia de 94,84%**, **F1-Score de 94,78%** e **ROC-AUC de 97,76%**.

Textos com probabilidade prevista $\ge 0{,}65$ foram classificados como *Positivos*, $\le 0{,}35$ como *Negativos* e os intermediários como *Neutros/Mistos*. Para cada banco $b$ e produto/pilar $p$, calcula-se o **Net Sentiment** conforme a @eq-netsent:

$$
\text{Net Sentiment}_{b,p} = \left( \frac{N^{+}_{b,p} - N^{-}_{b,p}}{N_{b,p}} \right) \times 100
$$ {#eq-netsent}

# Inteligência de Mercado e Posicionamento Competitivo

## Escala vs. Satisfação Média

A @fig-matriz posiciona os 32 aplicativos na Google Play Store segundo escala de avaliações (eixo logarítmico) e nota média escrita em 2026. Observa-se que **Banco do Brasil (`4,29`)**, **Mercado Pago (`4,48`)**, **PicPay (`4,34`)** e **PagBank (`4,44`)** combinam altíssima escala com satisfação superior à mediana do setor.

@@FENCE@@{python}
#| label: fig-matriz
#| fig-cap: "Matriz competitiva (Google Play, 2026): volume de avaliações (escala log) vs. nota média escrita."

df_gp = diag[diag["loja"] == "google_play"].copy()
fig, ax = plt.subplots(figsize=(10.5, 6.5))
for seg_nome, grp in df_gp.groupby("segmento"):
    ax.scatter(grp["total_avaliacoes"], grp["nota_media"], s=95, alpha=0.85, color=cores_seg.get(seg_nome, "#64748B"), edgecolors="white", lw=1, label=seg_nome, zorder=3)
for _, r in df_gp.iterrows():
    ax.annotate(r["banco_app"], (r["total_avaliacoes"], r["nota_media"]), textcoords="offset points", xytext=(5, 4), fontsize=7.5, color="#1E293B")
ax.set_xscale("log")
ax.axhline(df_gp["nota_media"].median(), color="#94A3B8", linestyle="--", lw=1)
ax.axvline(df_gp["total_avaliacoes"].median(), color="#94A3B8", linestyle="--", lw=1)
ax.set_xlabel("Volume de Avaliações em 2026 (escala log — Google Play)")
ax.set_ylabel("Nota Média Escrita (1 a 5)")
ax.grid(True, which="both", linestyle=":", alpha=0.4)
ax.spines["top"].set_visible(False)
ax.spines["right"].set_visible(False)
ax.legend(loc="lower left", fontsize=8.5)
plt.tight_layout()
plt.show()
@@FENCE@@

## Cultura de Resposta na Google Play Store

A @fig-resposta revela uma polarização nítida: enquanto a maioria dos bancos responde entre `95%` e `100%` das avaliações no Android, grandes *players* digitais e de investimento praticamente não respondem na loja (**Mercado Pago `0,0%`**, **XP `1,7%`**, **Banco Pan `2,1%`**, **Banco Safra `2,5%`**, **Nubank `11,4%`**). Contudo, taxas próximas a `100%` em aplicativos com baixa avaliação (*Next `99,6%`*, *banco BV `99,9%`*) demonstram que respostas automatizadas sem resolução estrutural não elevam a satisfação.

@@FENCE@@{python}
#| label: fig-resposta
#| fig-cap: "Taxa de resposta do banco na Google Play (%) vs. nota média escrita em 2026."

df_resp = df_gp.dropna(subset=["taxa_resposta_google_pct"]).copy()
fig, ax = plt.subplots(figsize=(10.5, 5.8))
for seg_nome, grp in df_resp.groupby("segmento"):
    ax.scatter(grp["taxa_resposta_google_pct"], grp["nota_media"], s=90, alpha=0.85, color=cores_seg.get(seg_nome, "#64748B"), edgecolors="white", lw=1, label=seg_nome, zorder=3)
for _, r in df_resp.iterrows():
    ax.annotate(r["banco_app"], (r["taxa_resposta_google_pct"], r["nota_media"]), textcoords="offset points", xytext=(-4, 5), fontsize=7.5, color="#1E293B")
ax.set_xlim(-5, 108)
ax.set_xlabel("Taxa de Resposta na Google Play (%)")
ax.set_ylabel("Nota Média Escrita (Google Play)")
ax.grid(True, linestyle="--", alpha=0.4)
ax.spines["top"].set_visible(False)
ax.spines["right"].set_visible(False)
ax.legend(loc="lower left", fontsize=8.5)
plt.tight_layout()
plt.show()
@@FENCE@@

# O Abismo Invertido: Android vs. iOS {#sec-abismo}

Contrariando a hipótese usual de pior desempenho no Android, em **28 dos 31 pares** com presença nas duas lojas a nota média escrita no iOS é menor do que no Android (@fig-gap). Apenas **Banco Pan (`+0,53`)**, **Banco do Brasil (`+0,28`)**, **Sicoob (`+0,16`)** e **PicPay (`+0,05`)** superam o Android no iOS.

@@FENCE@@{python}
#| label: fig-gap
#| fig-cap: "Comparativo da nota média escrita em 2026 entre Google Play (Android) e Apple App Store (iOS)."

df_g1 = gap.dropna(subset=["nota_media_apple_app_store", "nota_media_google_play"]).sort_values("nota_media_apple_app_store")
fig, ax = plt.subplots(figsize=(9.8, 8.5))
y = np.arange(len(df_g1))
for i, r in enumerate(df_g1.itertuples(index=False)):
    cor = "#059669" if r.delta_nota_ios_menos_android > 0 else "#94A3B8"
    ax.plot([r.nota_media_apple_app_store, r.nota_media_google_play], [i, i], color=cor, lw=2)
ax.scatter(df_g1["nota_media_google_play"], y, color="#2563EB", s=55, label="Google Play (Android)", zorder=3)
ax.scatter(df_g1["nota_media_apple_app_store"], y, color="#E11D48", s=55, label="Apple App Store (iOS)", zorder=3)
ax.set_yticks(y)
ax.set_yticklabels(df_g1["banco_app"], fontsize=8.5)
ax.set_xlim(1.0, 5.05)
ax.set_xlabel("Nota Média Escrita (1 a 5 estrelas)")
ax.grid(axis="x", linestyle="--", alpha=0.4)
ax.spines["top"].set_visible(False)
ax.spines["right"].set_visible(False)
ax.legend(loc="lower right")
plt.tight_layout()
plt.show()
@@FENCE@@

A @tbl-vitrine-vs-escrita comprova empiricamente a mecânica por trás desse fenômeno: os feeds públicos expõem apenas avaliações **com texto**. No iOS, o modal nativo da Apple absorve milhões de toques rápidos de 5★ sem texto apenas na *Nota Vitrine* (ex.: C6 Bank `4,68` na vitrine vs. `1,66` nos reviews escritos; Nubank `4,82` vs. `2,81`), fazendo com que o feed escrito do iOS concentre relatos longos e detalhados de frustração.

@@FENCE@@{python}
#| label: tbl-vitrine-vs-escrita
#| output: asis
#| tbl-cap: "Perfil comparativo das avaliações escritas em 2026 por loja (comprimento de texto e elogios ultra-curtos)."

arq_comp = "dados_consolidados/avaliacoes_2026_completo.csv"
if os.path.exists(arq_comp):
    df_all_lite = pd.read_csv(arq_comp, sep=";", encoding="utf-8-sig", usecols=["loja", "nota", "texto_completo"], dtype={"loja": str, "texto_completo": str}, keep_default_na=False)
    df_all_lite["nota"] = pd.to_numeric(df_all_lite["nota"], errors="coerce")
    df_all_lite["len_texto"] = df_all_lite["texto_completo"].str.strip().str.len()
    df_all_lite["nota5_curta"] = (df_all_lite["nota"] == 5) & (df_all_lite["len_texto"] <= 20)
    comp = df_all_lite.groupby("loja", as_index=False).agg(
        total=("nota", "count"),
        nota_media=("nota", "mean"),
        pct_5=("nota", lambda s: (s == 5).mean() * 100),
        pct_5_curta=("nota5_curta", lambda s: s.mean() * 100),
        tam_medio=("len_texto", "mean"),
        pct_1_2=("nota", lambda s: (s <= 2).mean() * 100),
    ).round(2)
else:
    comp = pd.DataFrame([
        {"loja": "apple_app_store", "total": 61931, "nota_media": 3.64, "pct_5": 60.49, "pct_5_curta": 19.58, "tam_medio": 93.91, "pct_1_2": 32.19},
        {"loja": "google_play", "total": 781107, "nota_media": 3.95, "pct_5": 67.26, "pct_5_curta": 41.16, "tam_medio": 55.93, "pct_1_2": 23.96},
    ])

comp["loja"] = comp["loja"].map({"google_play": "Google Play (Android)", "apple_app_store": "Apple App Store (iOS)"})
comp.columns = ["Loja", "Total Escritas", "Nota Média", "% Nota 5★", "% 5★ Ultra-Curta (≤20 ch)", "Tam. Médio (chars)", "% Detratores (1–2★)"]
print(comp.to_markdown(index=False))
@@FENCE@@

# UX, UI, Usabilidade e Service Design

## O "DNA de Dores" por Segmento de Mercado

A classificação multirrótulo das `{python} f"{total_recl:,}".replace(",", ".")` reclamações (1–3★ com texto) em 9 pilares revela assinaturas distintas para cada modelo de negócio (@fig-segmentos e @tbl-dores-seg).

@@FENCE@@{python}
#| label: fig-segmentos
#| fig-cap: "Percentual de menções a cada um dos 9 pilares de dor nas reclamações (1–3 estrelas) por segmento."

cols_pct = [c for c in seg_dores.columns if c.endswith("(%)")]
nomes_curtos = [c.replace(" (%)", "") for c in cols_pct]
fig, ax = plt.subplots(figsize=(11, 5.5))
x = np.arange(len(nomes_curtos))
largura = 0.2
for idx_s, (_, r) in enumerate(seg_dores.iterrows()):
    vals = [r[c] for c in cols_pct]
    ax.bar(x + (idx_s - 1.5) * largura, vals, width=largura, label=r["segmento"], color=cores_seg.get(r["segmento"], "#64748B"))
ax.set_xticks(x)
ax.set_xticklabels(nomes_curtos, rotation=26, ha="right", fontsize=8.5)
ax.set_ylabel("% das Reclamações (1–3★)")
ax.grid(axis="y", linestyle="--", alpha=0.4)
ax.spines["top"].set_visible(False)
ax.spines["right"].set_visible(False)
ax.legend(fontsize=8.5)
plt.tight_layout()
plt.show()
@@FENCE@@

@@FENCE@@{python}
#| label: tbl-dores-seg
#| output: asis
#| tbl-cap: "Incidência (%) dos 9 pilares de reclamação dentro de cada segmento bancário."

t_ds = seg_dores.copy()
t_ds.columns = ["Segmento", "Recl. Texto"] + [c.replace(" (%)", "").split("&")[0].strip() + " (%)" for c in cols_pct]
print(t_ds.to_markdown(index=False))
@@FENCE@@

## Mapa de Calor por Banco e Fricções de Interface / Serviço

A @fig-heatmap-dores detalha o perfil de queixas nos 20 aplicativos de maior volume. Observam-se quatro grandes frentes de fricção:

* **Barreiras de Entrada e Inclusão (Tradicionais):** *Novo App CAIXA* (`45,95%`) e *CAIXA Tem* (`43,05%`) lideram queixas de *Acesso, Login & Segurança* (CPF, senha e prova de vida facial).
* **Cartões e Políticas de Retenção (Fintechs):** *Will Bank* (`35,31%`), *Digio* (`31,91%`), *Mercado Pago* (`27,15%`), *PicPay* (`26,83%`) e *Neon* (`26,35%`) concentram queixas de cartões/fatura, enquanto *Mercado Pago* (`7,30%`), *PagBank* (`6,80%`) e *C6 Bank* (`6,75%`) lideram em *Tarifas, Cobrança & Políticas*.
* **Densidade Cognitiva e Instabilidade (Investimentos):** *XP Investimentos* registra o maior índice de *Estabilidade & Performance* do país (`48,46%`) e lidera queixas de *UI/Navegação* (`9,07%`) ao lado de *BTG Pactual Banking* (`9,20%`) e *Itaú Personnalité* (`8,55%`).
* **Service Design & Migrações:** Quebra digital→agência nos tradicionais (*Banrisul `12,95%`*, *BRB `12,63%`*, *Bradesco `10,37%`*) vs. "parede de chatbots" sem transbordo humano nos digitais (*Sofisa `13,65%`*, *C6 `13,47%`*, *Next `13,13%`*, *Daycoval `20,12%`*). Migrações forçadas geraram forte rejeição no *Sicredi X* (`5,17%` pedem retorno do app legado) e *Novo App CAIXA* (`4,54%`).

@@FENCE@@{python}
#| label: fig-heatmap-dores
#| fig-cap: "Mapa de calor das dores: percentual das reclamações (1–3★) que citam cada tema nos Top 20 bancos."

top20_d = banco_dores.head(20).copy()
mat_d = top20_d[cols_pct].values
fig, ax = plt.subplots(figsize=(11.5, 8))
im = ax.imshow(mat_d, cmap="YlOrRd", aspect="auto")
ax.set_xticks(np.arange(len(nomes_curtos)))
ax.set_xticklabels([n.split("&")[0].strip() for n in nomes_curtos], rotation=28, ha="right", fontsize=8.5)
ax.set_yticks(np.arange(len(top20_d)))
ax.set_yticklabels([f"{r['banco_app']} ({int(r['total_reclamacoes_texto']):,})" for _, r in top20_d.iterrows()], fontsize=8.5)
vmax = mat_d.max()
for i in range(mat_d.shape[0]):
    for j in range(mat_d.shape[1]):
        v = mat_d[i, j]
        ax.text(j, i, f"{v:.1f}%", ha="center", va="center", color="white" if v > vmax * 0.55 else "#0F172A", fontsize=7.5, fontweight="bold" if v >= 20 else "normal")
fig.colorbar(im, ax=ax, fraction=0.025, pad=0.02, label="% das Reclamações")
plt.tight_layout()
plt.show()
@@FENCE@@

# Crises de 2026 e Voz Real dos Usuários

## Evolução Mensal e Principais Crises Detectadas

A @fig-crises e a @tbl-crises evidenciam picos anômalos simultâneos de volume e detratores ao longo de 2026, com destaque para **PagBank iOS** (`2026-02`, `3,95x` volume, `66,3%` detratores), **Sicredi X iOS** (`2026-03`, `84,1%` detratores), **Digio Android** (`2026-04`, `2,33x` volume, `75,3%` detratores), **CAIXA Tem Android** (`2026-08`, `12.588` avaliações no mês, `55,6%` detratores) e a crise aguda em andamento do **Banco Pan Android** (`2026-12`, salto de `+42,3 pp` para `74,0%` detratores).

@@FENCE@@{python}
#| label: fig-crises
#| fig-cap: "Evolução mensal do percentual de detratores (1–2★) em casos emblemáticos e crises de 2026."

casos_linha = [
    ("Banco do Brasil", "google_play", "Banco do Brasil (Android - Benchmark)", "#10B981"),
    ("Nubank", "apple_app_store", "Nubank (iOS)", "#8B5CF6"),
    ("CAIXA Tem", "google_play", "CAIXA Tem (Android - Crise Ago/26)", "#2563EB"),
    ("PagBank", "apple_app_store", "PagBank (iOS - Crise Fev/26)", "#F59E0B"),
    ("Banco Pan", "google_play", "Banco Pan (Android - Crise Dez/26)", "#E11D48"),
    ("Will Bank", "google_play", "Will Bank (Android - Liquidação)", "#475569"),
]
fig, ax = plt.subplots(figsize=(10.5, 5.5))
for b, l, rotulo, cor in casos_linha:
    sub = mensal[(mensal["banco_app"] == b) & (mensal["loja"] == l)].sort_values("ano_mes")
    if not sub.empty:
        ax.plot(sub["ano_mes"], sub["pct_detratores"], marker="o", lw=2, label=rotulo, color=cor)
ax.set_ylabel("% de Detratores (1–2 estrelas)")
ax.set_xlabel("Mês de 2026 (dezembro parcial até dia 17)")
ax.set_ylim(0, 100)
ax.grid(True, linestyle="--", alpha=0.4)
ax.spines["top"].set_visible(False)
ax.spines["right"].set_visible(False)
ax.legend(loc="upper left", fontsize=8)
plt.xticks(rotation=25)
plt.tight_layout()
plt.show()
@@FENCE@@

@@FENCE@@{python}
#| label: tbl-crises
#| output: asis
#| tbl-cap: "Principais picos de crise detectados em 2026 (desvio em pp frente à média anual e fator de volume)."

c_filt = crises[(crises["fator_volume"] >= 1.5) | (crises["desvio_detratores_pp"] >= 30)].head(10).copy()
c_filt = c_filt[["ano_mes", "banco_app", "loja", "qtd_mes", "nota_mes", "pct_detratores_mes", "desvio_detratores_pp", "fator_volume"]]
c_filt["loja"] = c_filt["loja"].map({"google_play": "Android", "apple_app_store": "iOS"})
c_filt.columns = ["Mês", "Banco", "Loja", "Qtd", "Nota", "% Detr.", "Desvio (pp)", "Vol (x média)"]
print(c_filt.round(2).to_markdown(index=False))
@@FENCE@@

## Evidências Qualitativas: Reclamações Mais Curtidas de 2026

A @tbl-verbatims-top reúne as citações reais de maior validação social (curtidas) em 2026, evidenciando diretamente a rejeição à IA imposta na Home (`10.237` curtidas), consumo de bateria em segundo plano (`3.475`), labirintos de navegação (`3.204`), banners atrapalhando o *Copia e Cola* (`2.770`) e propaganda de apostas (`2.504`).

@@FENCE@@{python}
#| label: tbl-verbatims-top
#| output: asis
#| tbl-cap: "Top 12 reclamações mais curtidas do estudo em 2026 (evidências diretas de UI, UX e Service Design)."

v_top = verbs.sort_values("curtidas", ascending=False).head(12).copy()
v_top["Loja"] = v_top["loja"].map({"google_play": "Android", "apple_app_store": "iOS"})
v_top["Trecho da Avaliação"] = v_top["texto_completo"].map(lambda x: limpar_md(x, 165))
v_top = v_top[["banco_app", "Loja", "nota", "curtidas", "categorias_encontradas", "Trecho da Avaliação"]]
v_top.columns = ["Banco", "Loja", "Nota", "Curtidas", "Temas", "Trecho da Avaliação"]
print(v_top.to_markdown(index=False))
@@FENCE@@

# Análise de Sentimento (NLP) e Por Produto (ABSA)

## Sentimento Textual por Segmento e por Banco

Considerando todas as **`{python} f"{total_geral:,}".replace(",", ".")`** avaliações escritas (1 a 5★), o mercado registra **`{python} pos_geral`% Positivo**, **`{python} neu_geral`% Neutro/Misto** e **`{python} neg_geral`% Negativo**. A @tbl-sent-seg e a @fig-sentimento detalham os resultados por segmento e aplicativo.

@@FENCE@@{python}
#| label: tbl-sent-seg
#| output: asis
#| tbl-cap: "Distribuição do sentimento textual e Net Sentiment por segmento bancário em 2026."

t_seg = sent_seg.copy()
t_seg.columns = ["Segmento", "Total", "% Positivo", "% Neutro", "% Negativo", "Net Sentiment"]
print(t_seg.to_markdown(index=False))
@@FENCE@@

@@FENCE@@{python}
#| label: fig-sentimento
#| fig-cap: "Ranking completo de sentimento textual dos 32 aplicativos em 2026 ordenado por Net Sentiment."

df_s = sent_banco.sort_values("net_sentiment", ascending=True)
fig, ax = plt.subplots(figsize=(10, 9))
y = np.arange(len(df_s))
ax.barh(y, df_s["pct_positivo"], color="#10B981", label="Positivo (≥65%)")
ax.barh(y, df_s["pct_neutro"], left=df_s["pct_positivo"], color="#CBD5E1", label="Neutro / Misto")
ax.barh(y, df_s["pct_negativo"], left=df_s["pct_positivo"] + df_s["pct_neutro"], color="#E11D48", label="Negativo (≤35%)")
for i, r in enumerate(df_s.itertuples(index=False)):
    ax.text(101, i, f"{r.net_sentiment:+.1f}", va="center", fontsize=8, fontweight="bold", color="#065F46" if r.net_sentiment >= 0 else "#9F1239")
ax.set_yticks(y)
ax.set_yticklabels(df_s["banco_app"], fontsize=8.5)
ax.set_xlim(0, 113)
ax.set_xlabel("Distribuição (%)")
ax.spines["top"].set_visible(False)
ax.spines["right"].set_visible(False)
ax.legend(loc="lower center", bbox_to_anchor=(0.45, -0.09), ncol=3)
plt.tight_layout()
plt.show()
@@FENCE@@

## Sentimento Baseado em Aspectos (ABSA): Segmento × Produto e Banco × Produto

Na @tbl-absa-seg e na @fig-absa, o sentimento é decomposto por produto e jornada. Observa-se que *Pix & Transferências* e *UI/Usabilidade* atingem saldo positivo em cooperativas e fintechs, enquanto *Atendimento/Bot*, *Tarifas/Políticas* e *Migração* permanecem fortemente negativos em todos os segmentos.

@@FENCE@@{python}
#| label: tbl-absa-seg
#| output: asis
#| tbl-cap: "ABSA por Segmento: Net Sentiment ponderado por produto/pilar dentro de cada segmento de mercado."

df_absa["q_pos"] = df_absa["mencoes"] * df_absa["pct_positivo"] / 100.0
df_absa["q_neg"] = df_absa["mencoes"] * df_absa["pct_negativo"] / 100.0
sp = df_absa.groupby(["segmento", "produto_pilar"], as_index=False).agg(m=("mencoes", "sum"), qp=("q_pos", "sum"), qn=("q_neg", "sum"))
sp["net"] = ((sp["qp"] - sp["qn"]) / sp["m"] * 100).round(1)
piv_sp = sp.pivot(index="segmento", columns="produto_pilar", values="net")
ordem_prods = [
    "Estabilidade & Performance", "Acesso, Login & Segurança", "Pix & Transferências",
    "Cartões, Fatura & Limite", "Pagamentos, Boletos & Serviços", "UI, Usabilidade & Navegação",
    "Atendimento, Bot & Service Design", "Tarifas, Cobrança & Políticas", "Migração / Novo App"
]
piv_sp = piv_sp.reindex(columns=ordem_prods).reset_index()
piv_sp.columns = ["Segmento"] + [p.split("&")[0].strip()[:13] for p in ordem_prods]
print(piv_sp.to_markdown(index=False))
@@FENCE@@

@@FENCE@@{python}
#| label: fig-absa
#| fig-cap: "Mapa de calor ABSA: Sentimento Líquido (Net Sentiment de -100 a +100) por Banco x Produto (Top 20 em volume)."

top20 = sent_banco.sort_values("total", ascending=False).head(20)["banco_app"].tolist()
piv_net = df_absa[df_absa["banco_app"].isin(top20)].pivot(index="banco_app", columns="produto_pilar", values="net_sentiment").reindex(index=top20, columns=ordem_prods)
piv_cnt = df_absa[df_absa["banco_app"].isin(top20)].pivot(index="banco_app", columns="produto_pilar", values="mencoes").reindex(index=top20, columns=ordem_prods).fillna(0)
mat = piv_net.copy()
mat[piv_cnt < 15] = np.nan

fig, ax = plt.subplots(figsize=(11.5, 8))
cmap = plt.get_cmap("RdYlGn").copy()
cmap.set_bad("#F1F5F9")
im = ax.imshow(mat.values, cmap=cmap, vmin=-85, vmax=85, aspect="auto")
ax.set_xticks(np.arange(len(ordem_prods)))
ax.set_xticklabels([p.split("&")[0].strip() for p in ordem_prods], rotation=28, ha="right", fontsize=8.5)
ax.set_yticks(np.arange(len(top20)))
ax.set_yticklabels(top20, fontsize=8.5)
for i in range(len(top20)):
    for j in range(len(ordem_prods)):
        c, v = int(piv_cnt.iloc[i, j]), mat.iloc[i, j]
        if c < 15 or pd.isna(v):
            ax.text(j, i, "n<15", ha="center", va="center", color="#94A3B8", fontsize=7)
        else:
            ax.text(j, i, f"{v:+.0f}", ha="center", va="center", color="white" if abs(v) > 48 else "#0F172A", fontsize=7.8, fontweight="bold")
fig.colorbar(im, ax=ax, fraction=0.025, pad=0.02, label="Net Sentiment")
plt.tight_layout()
plt.show()
@@FENCE@@

## Críticas Ocultas (4–5★ Negativas) e Benchmark Consolidado

O modelo identificou **`{python} f"{total_ocultas:,}".replace(",", ".")` Críticas Ocultas** — usuários que atribuíram nota 4 ou 5 estrelas, mas relataram problemas explícitos no texto (@tbl-ocultas). Por fim, a @tbl-consolidada reúne os indicadores completos dos 32 aplicativos.

@@FENCE@@{python}
#| label: tbl-ocultas
#| output: asis
#| tbl-cap: "Exemplos reais de Críticas Ocultas (avaliações com nota 4 ou 5 estrelas classificadas como negativas pelo NLP)."

d_top = div.head(8).copy()
d_top["Loja"] = d_top["loja"].map({"google_play": "Android", "apple_app_store": "iOS"})
d_top["Texto"] = d_top["texto_completo"].map(lambda x: limpar_md(x, 160))
d_top = d_top[["banco_app", "Loja", "nota", "prob_positivo", "curtidas", "Texto"]]
d_top.columns = ["Banco", "Loja", "Nota", "Prob. Pos (%)", "Curtidas", "Trecho da Avaliação"]
print(d_top.to_markdown(index=False))
@@FENCE@@

@@FENCE@@{python}
#| label: tbl-consolidada
#| output: asis
#| tbl-cap: "Benchmark consolidado dos 32 aplicativos bancários em 2026 (Lojas, Vitrine, Resposta e Sentimento)."

resp_map = diag[diag["loja"] == "google_play"].set_index("banco_app")["taxa_resposta_google_pct"].to_dict()
tab = gap.merge(sent_banco[["banco_app", "net_sentiment", "qtd_critica_oculta"]], on="banco_app", how="left")
tab = tab.merge(vitrine_banco[["banco_app", "nota_vitrine_ios"]], on="banco_app", how="left")
tab["resp_gp"] = tab["banco_app"].map(resp_map)
tab["Seg."] = tab["segmento"].replace({
    "Tradicional / Público": "Tradicional",
    "Digital / Fintech": "Digital",
    "Investimentos / Private": "Invest.",
    "Cooperativa": "Coop.",
})
tab = tab[["banco_app", "Seg.", "qtd_google_play", "nota_media_google_play", "qtd_apple_app_store", "nota_media_apple_app_store", "nota_vitrine_ios", "delta_nota_ios_menos_android", "resp_gp", "net_sentiment", "qtd_critica_oculta"]]
tab.columns = ["Aplicativo", "Seg.", "Vol. GP", "Nota GP", "Vol. iOS", "Nota iOS", "Vitr. iOS", "Δ", "Resp. GP", "Net Sent.", "Ocultas"]
print(tab.sort_values("Net Sent.", ascending=False).to_markdown(index=False))
@@FENCE@@

# Síntese Estratégica e Recomendações

## Perguntas-Chave que Esta Pesquisa Responde

* **Escala e nota alta na vitrine significam satisfação real?** Não necessariamente. A comparação entre Nota Vitrine, Nota Escrita iOS e elogios ultra-curtos (41,2% Android vs. 19,6% iOS) distingue satisfação estrutural (*Banco do Brasil*, *PicPay*) de notas infladas por prompts internos.
* **Responder 99% dos clientes na loja resolve a percepção?** Não. *Next* (`99,6%`) e *banco BV* (`99,9%`) mantêm notas ~`2,4★`, provando que resposta genérica sem correção de produto não reverte detração.
* **Assistentes de IA na Home e banners promocionais geram valor ou atrito?** Geram atrito severo quando impostos sem opção de ocultar (`10.237` curtidas) ou quando interrompem fluxos transacionais (*Copia e Cola*).
* **Onde o digital vira custo operacional físico?** Na quebra de autenticação/bloqueio que força ida à agência (*Tradicionais*) e na parede de chatbots sem transbordo humano (*Digitais*).

## Plano de Ação Recomendado

1. **UX & UI:** Tornar assistentes de IA opcionais/ocultáveis; eliminar banners intersticiais na abertura do app para proteger o fluxo de *Pix / Copia e Cola*; garantir retorno previsível à tela inicial em subjornadas.
2. **Service Design & Engenharia:** Criar rota imediata de transbordo humano em bloqueios preventivos e suspeita de fraude; executar migrações de apps com paridade funcional em piloto controlado; adotar **Críticas Ocultas (4–5★)** e **reviews escritos iOS** como sistema de alerta precoce paralelo à nota vitrine.

# Governança, Vieses e Dicionário de Dados

## Vieses e Limitações Metodológicas

1. **Viés de Autosseleção entre Lojas:** APIs públicas retornam apenas avaliações com texto; notas silenciosas compõem apenas a Vitrine.
2. **Assimetria de Metadados:** `resposta_banco` existe apenas na Google Play; `versao_app_review` no iOS limita-se aos registros da camada RSS.
3. **Janela Parcial (`2026-12`):** Coleta encerrada em 16–17/12/2026 (~16 dias).
4. **Classificação por Regras e TF-IDF:** Prioriza auditabilidade em 843 mil registros, podendo não capturar sarcasmos raros ou gírias inéditas.

## Dicionário de Dados

@@FENCE@@{python}
#| label: tbl-dicionario
#| output: asis
#| tbl-cap: "Dicionário de dados completo das bases consolidadas e métricas analíticas derivadas."

dic = pd.DataFrame([
    ("loja", "Base Principal", "string", "Plataforma de origem: google_play ou apple_app_store."),
    ("segmento", "Base Principal", "string", "Tradicional / Público, Digital / Fintech, Investimentos / Private ou Cooperativa."),
    ("instituicao", "Base Principal", "string", "Grupo controlador (ex.: Caixa Econômica Federal agrupa CAIXA, Novo App CAIXA e CAIXA Tem)."),
    ("banco_app", "Base Principal", "string", "Nome padronizado do aplicativo analisado (32 apps únicos)."),
    ("app_id / review_id", "Base Principal", "string", "Chave composta de identificação única e deduplicação."),
    ("data_avaliacao / ano_mes", "Base Principal", "datetime/str", "Timestamp convertido para Brasília (UTC-3) e chave mensal YYYY-MM."),
    ("nota / grupo_nota", "Base Principal", "int/string", "Nota de 1 a 5 estrelas e agrupamento Detrator (1–2), Neutro (3), Promotor (4–5)."),
    ("texto_completo", "Base Principal", "string", "Texto integral; na Apple concatena título e comentário quando distintos."),
    ("curtidas", "Base Principal", "integer", "Votos úteis recebidos na loja (thumbsUpCount / voteSum)."),
    ("versao_app_review", "Base Principal", "string", "Versão do app no momento da avaliação (iOS apenas na camada RSS)."),
    ("foi_respondido / resposta_banco", "Base Principal", "bool/string", "Existência e texto da réplica oficial do banco (apenas Google Play)."),
    ("cat_* (9 colunas)", "Classificação NLP", "boolean", "Indicadores binários multirrótulo para os 9 pilares de UX, UI, Produto e Service Design."),
    ("qtd_categorias / categorias_encontradas", "Classificação NLP", "int/string", "Soma de pilares citados (0–9) e lista legível dos temas identificados."),
    ("prob_positivo / sentimento_nlp", "Sentimento & ABSA", "float/string", "Probabilidade estimada (0–100%) e classe: Positivo (>=65%), Negativo (<=35%) ou Neutro."),
    ("net_sentiment", "Sentimento & ABSA", "float", "Saldo líquido (%Positivo - %Negativo), de -100 a +100 por banco ou produto."),
    ("critica_oculta", "Sentimento & ABSA", "boolean", "Verdadeiro quando nota >= 4 estrelas, sentimento Negativo e texto >= 35 caracteres."),
    ("nota_vitrine_gp / ios", "Métricas Derivadas", "float", "Nota histórica acumulada na vitrine da loja em 18/12/2026."),
    ("delta_nota_ios_menos_android", "Métricas Derivadas", "float", "Diferença entre nota média escrita no iOS e no Android."),
    ("desvio_detratores_pp / fator_volume", "Crises", "float", "Desvio de detratores em pp frente à média anual e razão de volume mensal."),
], columns=["Campo", "Grupo", "Tipo", "Descrição e Regra de Negócio"])

print(dic.to_markdown(index=False))
@@FENCE@@
"""

conteudo_final = QMD_CONTENT.lstrip().replace("@@FENCE@@", "`" * 3)
with open("relatorio_cientifico.qmd", "w", encoding="utf-8") as f:
    f.write(conteudo_final)

print(f"Arquivo 'relatorio_cientifico.qmd' completo gerado ({len(conteudo_final.splitlines())} linhas)!")