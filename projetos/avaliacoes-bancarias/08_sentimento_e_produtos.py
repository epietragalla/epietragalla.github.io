import json
import math
import os
import re
import unicodedata
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, roc_auc_score
from sklearn.model_selection import train_test_split

PASTA_DADOS = "dados_consolidados"
PASTA_RELATORIO = "relatorio"
PASTA_GRAFICOS = os.path.join(PASTA_RELATORIO, "graficos")
ARQ_HTML = os.path.join(PASTA_RELATORIO, "index.html")

os.makedirs(PASTA_GRAFICOS, exist_ok=True)
plt.rcParams["font.sans-serif"] = ["DejaVu Sans", "Arial", "Segoe UI"]
plt.rcParams["axes.edgecolor"] = "#CBD5E1"
plt.rcParams["axes.linewidth"] = 0.8

TAXONOMIA = {
    "cat_estabilidade_bugs": (
        "Estabilidade & Performance",
        r"\b(?:trava\w*|lent[oa]|lentidao|demora\w* para abrir|fecha\w* sozinh\w*|crash\w*|"
        r"tela branca|tela preta|carregando|nao abre|nao carrega|erro inesperado|"
        r"bug\w*|instavel|instabilidade|fora do ar|caiu|indisponivel|atualiz\w*|"
        r"nao funciona|parou de funcionar|congela\w*|pessimo desempenho|rapido|fluido|estavel)\b"
    ),
    "cat_acesso_seguranca": (
        "Acesso, Login & Segurança",
        r"\b(?:senha|login|entrar|nao entra|acessar|acesso|biometria|digital|facial|"
        r"rosto|selfie|prova de vida|token|itoken|sms|codigo de verificacao|"
        r"trocar de celular|novo celular|outro aparelho|dispositivo|autoriz\w*|"
        r"bloquead\w*|bloqueio|bloquearam|desbloquear|fraude|golpe|invadiram|hack\w*|seguranca|seguro)\b"
    ),
    "cat_pix_transferencias": (
        "Pix & Transferências",
        r"\b(?:pix|chave pix|qr\s?code|qrcode|transferencia\w*|transferir|ted|comprovante|"
        r"limite do pix|pix automatico)\b"
    ),
    "cat_cartoes_fatura": (
        "Cartões, Fatura & Limite",
        r"\b(?:cartao|cartoes|fatura\w*|limite|credito|debito|cartao virtual|apple pay|"
        r"google pay|carteira digital|aproximacao|compra negada|anuidade|parcela\w*)\b"
    ),
    "cat_pagamentos_servicos": (
        "Pagamentos, Boletos & Serviços",
        r"\b(?:boleto\w*|pagar conta|codigo de barras|leitor|recarga|debito automatico|"
        r"extrato|saldo|rendimento|caixinha\w*|investimento\w*|cdb|emprestimo\w*|financiamento)\b"
    ),
    "cat_ui_usabilidade": (
        "UI, Usabilidade & Navegação",
        r"\b(?:confus\w*|dificil de achar|sumiu|esconderam|tiraram|mudaram tudo|layout|"
        r"interface|design|menu|botao|propaganda\w*|anuncio\w*|banner\w*|pop\s?up|"
        r"poluido|letra pequena|acessibilidade|mensagem de erro|intuitivo|pratico|facil de usar|navegacao)\b"
    ),
    "cat_atendimento_service": (
        "Atendimento, Bot & Service Design",
        r"\b(?:atendimento|atendente\w*|suporte|chat|chatbot|robo\w*|bot|humano|"
        r"falar com alguem|ninguem resolve|sac|ouvidoria|0800|agencia|gerente|"
        r"fila|resposta automatica|mandam ligar|procurar uma agencia)\b"
    ),
    "cat_tarifas_politicas": (
        "Tarifas, Cobrança & Políticas",
        r"\b(?:taxa\w*|tarifa\w*|juros|cobranca indevida|cobraram|estorno|reembolso|"
        r"cancelamento|cancelar conta|encerrar conta|dinheiro preso|retencao|"
        r"nao devolvem|bloquearam meu dinheiro|fgc|sem taxas|isencao)\b"
    ),
    "cat_migracao_app": (
        "Migração / Novo App",
        r"\b(?:app antigo|aplicativo antigo|novo app|novo aplicativo|migrar|migracao|"
        r"obrigam a baixar|unificar|versao anterior)\b"
    ),
}


def normalizar_texto(s):
    if not isinstance(s, str):
        return ""
    s_nfkd = unicodedata.normalize("NFKD", s.lower())
    return "".join(c for c in s_nfkd if not unicodedata.combining(c))


def limpar_json(obj):
    if isinstance(obj, dict):
        return {k: limpar_json(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [limpar_json(v) for v in obj]
    if isinstance(obj, float) and (math.isnan(obj) or math.isinf(obj)):
        return None
    if isinstance(obj, (np.integer,)):
        return int(obj)
    if isinstance(obj, (np.floating,)):
        val = float(obj)
        return None if (math.isnan(val) or math.isinf(val)) else val
    if isinstance(obj, (np.bool_,)):
        return bool(obj)
    return obj


print("1/6 Carregando todas as 843 mil avaliações de 2026...")
df = pd.read_csv(
    os.path.join(PASTA_DADOS, "avaliacoes_2026_completo.csv"),
    sep=";",
    encoding="utf-8-sig",
    usecols=["loja", "segmento", "banco_app", "ano_mes", "data_avaliacao", "nota", "curtidas", "texto_completo"],
    dtype={"loja": str, "segmento": str, "banco_app": str, "ano_mes": str, "data_avaliacao": str, "texto_completo": str},
    keep_default_na=False,
)
df["nota"] = pd.to_numeric(df["nota"], errors="coerce")
df["curtidas"] = pd.to_numeric(df["curtidas"], errors="coerce").fillna(0).astype(int)
df = df[df["texto_completo"].str.strip() != ""].copy()

print(f"  - Registros com texto carregados: {len(df):,}")
print("2/6 Normalizando textos e montando conjunto de treino balanceado (sem vazamento por banco)...")
df["texto_norm"] = df["texto_completo"].map(normalizar_texto)

# Treino balanceado 50/50 dentro de cada banco (1-2* vs 5*) para o modelo não decorar nomes de bancos
partes_treino = []
for banco, grp in df.groupby("banco_app"):
    neg = grp[grp["nota"] <= 2]
    pos = grp[grp["nota"] == 5]
    n_par = min(len(neg), len(pos), 2500)
    if n_par >= 15:
        partes_treino.append(neg.sample(n=n_par, random_state=42))
        partes_treino.append(pos.sample(n=n_par, random_state=42))

df_treino_base = pd.concat(partes_treino, ignore_index=True)
y_all = (df_treino_base["nota"] == 5).astype(int).values
X_train_txt, X_test_txt, y_train, y_test = train_test_split(
    df_treino_base["texto_norm"].values,
    y_all,
    test_size=0.20,
    stratify=y_all,
    random_state=42,
)

print(f"  - Amostra de treino: {len(X_train_txt):,} | Teste (validação): {len(X_test_txt):,}")

vec = TfidfVectorizer(
    ngram_range=(1, 2),
    min_df=5,
    max_features=65000,
    sublinear_tf=True,
    dtype=np.float32,
)
X_train = vec.fit_transform(X_train_txt)
X_test = vec.transform(X_test_txt)

clf = LogisticRegression(max_iter=300, C=1.5)
clf.fit(X_train, y_train)

probs_test = clf.predict_proba(X_test)[:, 1]
preds_test = (probs_test >= 0.5).astype(int)
acc = round(accuracy_score(y_test, preds_test) * 100, 2)
f1 = round(f1_score(y_test, preds_test) * 100, 2)
auc = round(roc_auc_score(y_test, probs_test) * 100, 2)
print(f"  - Métricas de Validação (20% hold-out): Acurácia={acc}% | F1={f1}% | ROC-AUC={auc}%")

print("3/6 Pontuando sentimento em todas as 843 mil avaliações...")
X_full = vec.transform(df["texto_norm"].values)
df["prob_positivo"] = clf.predict_proba(X_full)[:, 1]

def rotular_sentimento(p):
    if p >= 0.65:
        return "Positivo"
    if p <= 0.35:
        return "Negativo"
    return "Neutro / Misto"

df["sentimento_nlp"] = [rotular_sentimento(p) for p in df["prob_positivo"].values]
df["is_pos"] = df["sentimento_nlp"] == "Positivo"
df["is_neu"] = df["sentimento_nlp"] == "Neutro / Misto"
df["is_neg"] = df["sentimento_nlp"] == "Negativo"

# Contradições (Nota alta com texto negativo / Nota baixa com texto positivo)
df["critica_oculta"] = (df["nota"] >= 4) & df["is_neg"] & (df["texto_completo"].str.len() >= 35)

print("4/6 Classificando os 9 produtos/pilares em TODA a base (1 a 5★) para ABSA...")
cols_cat = []
nomes_legiveis = {}
for col, (nome_legivel, padrao) in TAXONOMIA.items():
    regex = re.compile(padrao)
    df[col] = df["texto_norm"].str.contains(regex, regex=True, na=False)
    cols_cat.append(col)
    nomes_legiveis[col] = nome_legivel

# Agregação por Banco
sent_banco = (
    df.groupby(["segmento", "banco_app"], as_index=False)
    .agg(
        total=("nota", "count"),
        pct_positivo=("is_pos", lambda s: round(s.mean() * 100, 2)),
        pct_neutro=("is_neu", lambda s: round(s.mean() * 100, 2)),
        pct_negativo=("is_neg", lambda s: round(s.mean() * 100, 2)),
        score_medio_nlp=("prob_positivo", lambda s: round(s.mean() * 100, 1)),
        qtd_critica_oculta=("critica_oculta", "sum"),
    )
)
sent_banco["net_sentiment"] = (sent_banco["pct_positivo"] - sent_banco["pct_negativo"]).round(2)
sent_banco["pct_critica_oculta"] = (sent_banco["qtd_critica_oculta"] / sent_banco["total"] * 100).round(2)
sent_banco = sent_banco.sort_values("net_sentiment", ascending=False)
sent_banco.to_csv(os.path.join(PASTA_DADOS, "sentimento_por_banco.csv"), index=False, encoding="utf-8-sig", sep=";")

# Agregação por Segmento
sent_seg = (
    df.groupby("segmento", as_index=False)
    .agg(
        total=("nota", "count"),
        pct_positivo=("is_pos", lambda s: round(s.mean() * 100, 2)),
        pct_neutro=("is_neu", lambda s: round(s.mean() * 100, 2)),
        pct_negativo=("is_neg", lambda s: round(s.mean() * 100, 2)),
    )
)
sent_seg["net_sentiment"] = (sent_seg["pct_positivo"] - sent_seg["pct_negativo"]).round(2)
sent_seg.to_csv(os.path.join(PASTA_DADOS, "sentimento_por_segmento.csv"), index=False, encoding="utf-8-sig", sep=";")

# Agregação ABSA: Banco x Produto/Pilar
absa_rows = []
for c in cols_cat:
    nome_prod = nomes_legiveis[c]
    sub = df[df[c]]
    grp = (
        sub.groupby(["segmento", "banco_app"], as_index=False)
        .agg(
            mencoes=("nota", "count"),
            nota_media=("nota", lambda s: round(s.mean(), 2)),
            pct_positivo=("is_pos", lambda s: round(s.mean() * 100, 1)),
            pct_neutro=("is_neu", lambda s: round(s.mean() * 100, 1)),
            pct_negativo=("is_neg", lambda s: round(s.mean() * 100, 1)),
        )
    )
    grp["produto_pilar"] = nome_prod
    grp["net_sentiment"] = (grp["pct_positivo"] - grp["pct_negativo"]).round(1)
    absa_rows.append(grp)

df_absa = pd.concat(absa_rows, ignore_index=True)
df_absa.to_csv(os.path.join(PASTA_DADOS, "sentimento_banco_x_produto.csv"), index=False, encoding="utf-8-sig", sep=";")

# Exemplos reais de Crítica Oculta (nota 4-5* mas texto negativo)
df_div = (
    df[df["critica_oculta"]]
    .sort_values(["curtidas", "prob_positivo"], ascending=[False, True])
    .head(60)[["banco_app", "loja", "data_avaliacao", "nota", "prob_positivo", "curtidas", "texto_completo"]]
    .copy()
)
df_div["prob_positivo"] = (df_div["prob_positivo"] * 100).round(1)
df_div.to_csv(os.path.join(PASTA_DADOS, "divergencias_nota_vs_texto.csv"), index=False, encoding="utf-8-sig", sep=";")

# ==========================================================
# 5/6 GRÁFICOS PNG DE SENTIMENTO & ABSA
# ==========================================================
print("5/6 Gerando 2 novos gráficos PNG (Ranking de Sentimento + Heatmap ABSA)...")

# Gráfico 7: Ranking Empilhado de Sentimento por Banco
df_g7 = sent_banco.sort_values("net_sentiment", ascending=True).copy()
fig, ax = plt.subplots(figsize=(11.5, 10))
y = np.arange(len(df_g7))
ax.barh(y, df_g7["pct_positivo"], color="#10B981", label="Positivo (≥65%)")
ax.barh(y, df_g7["pct_neutro"], left=df_g7["pct_positivo"], color="#CBD5E1", label="Neutro / Misto")
ax.barh(
    y,
    df_g7["pct_negativo"],
    left=df_g7["pct_positivo"] + df_g7["pct_neutro"],
    color="#E11D48",
    label="Negativo (≤35%)",
)
for i, r in enumerate(df_g7.itertuples(index=False)):
    ax.text(101.2, i, f"Net: {r.net_sentiment:+.1f}", va="center", fontsize=8.5, fontweight="bold",
            color="#065F46" if r.net_sentiment >= 0 else "#9F1239")

ax.set_yticks(y)
ax.set_yticklabels(df_g7["banco_app"], fontsize=9.2)
ax.set_xlim(0, 114)
ax.set_xlabel("Distribuição de Sentimento Textual (%)", fontsize=10.5, fontweight="bold")
ax.set_title("Análise de Sentimento Textual por Banco (2026 — 843 mil avaliações)", fontsize=13, fontweight="bold", pad=14)
ax.spines["top"].set_visible(False)
ax.spines["right"].set_visible(False)
ax.legend(loc="lower center", bbox_to_anchor=(0.45, -0.09), ncol=3, frameon=True, facecolor="white")
plt.tight_layout()
plt.savefig(os.path.join(PASTA_GRAFICOS, "07_sentimento_por_banco_ranking.png"), dpi=180, bbox_inches="tight")
plt.close()

# Gráfico 8: Heatmap ABSA (Top 20 bancos por volume x 9 Produtos/Pilares)
top20_bancos = sent_banco.sort_values("total", ascending=False).head(20)["banco_app"].tolist()
ordem_prods = [nomes_legiveis[c] for c in cols_cat]

piv_net = df_absa[df_absa["banco_app"].isin(top20_bancos)].pivot(
    index="banco_app", columns="produto_pilar", values="net_sentiment"
).reindex(index=top20_bancos, columns=ordem_prods)
piv_cnt = df_absa[df_absa["banco_app"].isin(top20_bancos)].pivot(
    index="banco_app", columns="produto_pilar", values="mencoes"
).reindex(index=top20_bancos, columns=ordem_prods).fillna(0)

# Mascara células com menos de 15 menções para não distorcer visualmente
mat_plot = piv_net.copy()
mat_plot[piv_cnt < 15] = np.nan

fig, ax = plt.subplots(figsize=(13.5, 9))
cmap = plt.get_cmap("RdYlGn").copy()
cmap.set_bad("#F1F5F9")
im = ax.imshow(mat_plot.values, cmap=cmap, vmin=-85, vmax=85, aspect="auto")

ax.set_xticks(np.arange(len(ordem_prods)))
ax.set_xticklabels(ordem_prods, rotation=28, ha="right", fontsize=9.5)
ax.set_yticks(np.arange(len(top20_bancos)))
ax.set_yticklabels(top20_bancos, fontsize=9.5)

for i in range(len(top20_bancos)):
    for j in range(len(ordem_prods)):
        cnt = int(piv_cnt.iloc[i, j])
        val = mat_plot.iloc[i, j]
        if cnt < 15 or pd.isna(val):
            ax.text(j, i, "n<15", ha="center", va="center", color="#94A3B8", fontsize=7.5)
        else:
            cor_txt = "white" if abs(val) > 48 else "#0F172A"
            ax.text(j, i, f"{val:+.0f}", ha="center", va="center", color=cor_txt, fontsize=8.5, fontweight="bold")

ax.set_title("ABSA — Sentimento Líquido por Produto dentro de cada Banco (-100 a +100)", fontsize=13, fontweight="bold", pad=14)
cbar = fig.colorbar(im, ax=ax, fraction=0.025, pad=0.02)
cbar.set_label("Net Sentiment (% Positivo - % Negativo)", fontsize=9.5)
plt.tight_layout()
plt.savefig(os.path.join(PASTA_GRAFICOS, "08_absa_heatmap_sentimento_produto.png"), dpi=180, bbox_inches="tight")
plt.close()

# ==========================================================
# 6/6 INJEÇÃO INTERATIVA NO relatorio/index.html
# ==========================================================
print("6/6 Atualizando relatorio/index.html com o novo capítulo de Sentimento & ABSA...")
if not os.path.exists(ARQ_HTML):
    raise FileNotFoundError(f"Arquivo '{ARQ_HTML}' não encontrado.")

payload_sent = {
    "modelo": {
        "algoritmo": "TF-IDF (1–2 gramas) + Regressão Logística Balanceada por Banco",
        "treino_total": int(len(X_train_txt)),
        "teste_total": int(len(X_test_txt)),
        "acuracia": acc,
        "f1": f1,
        "roc_auc": auc,
        "total_pontuado": int(len(df)),
        "pct_pos_geral": round(float(df["is_pos"].mean() * 100), 1),
        "pct_neu_geral": round(float(df["is_neu"].mean() * 100), 1),
        "pct_neg_geral": round(float(df["is_neg"].mean() * 100), 1),
        "total_criticas_ocultas": int(df["critica_oculta"].sum()),
    },
    "por_segmento": sent_seg.to_dict(orient="records"),
    "por_banco": sent_banco.to_dict(orient="records"),
    "absa": df_absa.to_dict(orient="records"),
    "produtos": ordem_prods,
    "divergencias": df_div.head(12).to_dict(orient="records"),
}
sent_json = json.dumps(limpar_json(payload_sent), ensure_ascii=False).replace("</", "<\\/")

SEC_SENTIMENTO = """<!-- START_SENTIMENTO -->
    <section id="sentimento">
      <span class="sec-tag">Capítulo 9 • NLP &amp; ABSA (Análise de Sentimento por Produto)</span>
      <h2>Sentimento Textual por Banco e por Produto (843 mil avaliações)</h2>
      <p class="sec-lead">
        Treinamos um classificador supervisionado de domínio bancário brasileiro (<code>TF-IDF + Regressão Logística</code> balanceado por banco para evitar viés de marca) e pontuamos todas as <b>843.038 avaliações (1 a 5★)</b>, segmentando o <b>Sentimento Líquido (Net Sentiment = %Pos - %Neg)</b> dentro de cada produto e jornada.
      </p>

      <div class="raiox-kpis" id="sent-kpis"></div>

      <div class="grid-2" style="margin-top:18px;">
        <div class="card">
          <h3 style="margin-top:0;">Sentimento Geral por Segmento</h3>
          <div class="chart-box" style="height:320px;">
            <canvas id="chartSentSegmento"></canvas>
          </div>
          <div class="insight-box" style="margin-top:14px;">
            <strong>O que são "Críticas Ocultas"?</strong>
            São avaliações em que o usuário deu <b>4 ou 5 estrelas</b>, mas o algoritmo detectou sentimento claramente <b>Negativo</b> no texto (ex: <i>"Gosto do banco, dou 5 estrelas, mas o Pix não abre há 3 dias"</i>). Ignorar texto em notas altas faz times perderem alertas precoces!
          </div>
        </div>

        <div class="card">
          <h3 style="margin-top:0;">Comparador ABSA: Escolha um Produto / Jornada</h3>
          <p style="font-size:0.86rem;color:var(--muted);margin-top:0;">
            Veja quais bancos encantam e quais frustram exatamente dentro do mesmo produto (mín. 15 menções).
          </p>
          <div class="controls">
            <select id="select-absa-produto" style="min-width:260px;font-weight:700;"></select>
          </div>
          <div class="chart-box" style="height:410px;">
            <canvas id="chartAbsaProduto"></canvas>
          </div>
        </div>
      </div>

      <div class="card" style="margin-top:20px;">
        <h3 style="margin-top:0;">Raio-X de Produtos dentro de um Banco (ABSA)</h3>
        <div class="controls">
          <label><b>Banco:</b>
            <select id="select-absa-banco" style="min-width:250px;font-weight:700;"></select>
          </label>
        </div>
        <div class="table-wrap">
          <table id="tabela-absa-banco">
            <thead>
              <tr>
                <th>Produto / Pilar de Experiência</th>
                <th class="num">Menções</th>
                <th class="num">Nota Média</th>
                <th class="num">% Positivo</th>
                <th class="num">% Neutro</th>
                <th class="num">% Negativo</th>
                <th class="num">Net Sentiment</th>
              </tr>
            </thead>
            <tbody></tbody>
          </table>
        </div>
      </div>

      <div class="card" style="margin-top:20px;">
        <h3 style="margin-top:0;">Exemplos Reais de "Crítica Oculta" (Nota 4–5★ com Texto Negativo)</h3>
        <div class="grid-3" id="grid-divergencias"></div>
      </div>
    </section>
<!-- END_SENTIMENTO -->"""

CARDS_PNG_SENT = """<!-- START_PNG_SENT -->
        <div class="png-card">
          <img src="graficos/07_sentimento_por_banco_ranking.png" alt="Sentimento por Banco" />
          <div class="png-caption"><span>07. Sentimento Textual por Banco</span><a href="graficos/07_sentimento_por_banco_ranking.png" download>Baixar PNG</a></div>
        </div>
        <div class="png-card">
          <img src="graficos/08_absa_heatmap_sentimento_produto.png" alt="Heatmap ABSA Produto" />
          <div class="png-caption"><span>08. ABSA: Sentimento por Banco x Produto</span><a href="graficos/08_absa_heatmap_sentimento_produto.png" download>Baixar PNG</a></div>
        </div>
<!-- END_PNG_SENT -->"""

SENT_JS = f"""<!-- START_SENT_JS -->
  <script>
    (function() {{
      const SENT = {sent_json};
      const fmtN = (n) => (n === null || n === undefined) ? "—" : Number(n).toLocaleString("pt-BR");
      const fmtP = (n) => (n === null || n === undefined) ? "—" : Number(n).toFixed(1).replace(".", ",") + "%";
      const escH = (s) => String(s || "").replace(/[&<>"']/g, m => ({{ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }}[m]));

      const m = SENT.modelo;
      document.getElementById("sent-kpis").innerHTML = `
        <div class="mini-kpi"><span>Acurácia / F1 (Validação)</span><strong>${{fmtP(m.acuracia)}} / ${{fmtP(m.f1)}}</strong></div>
        <div class="mini-kpi"><span>ROC-AUC do Modelo</span><strong>${{fmtP(m.roc_auc)}}</strong></div>
        <div class="mini-kpi"><span>Geral: Positivo / Neutro / Neg</span><strong>${{fmtP(m.pct_pos_geral)}} / ${{fmtP(m.pct_neu_geral)}} / ${{fmtP(m.pct_neg_geral)}}</strong></div>
        <div class="mini-kpi"><span>Críticas Ocultas (4-5★)</span><strong>${{fmtN(m.total_criticas_ocultas)}}</strong></div>
      `;

      new Chart(document.getElementById("chartSentSegmento"), {{
        type: "bar",
        data: {{
          labels: SENT.por_segmento.map(s => s.segmento),
          datasets: [
            {{ label: "Positivo (%)", data: SENT.por_segmento.map(s => s.pct_positivo), backgroundColor: "#10B981", borderRadius: 4 }},
            {{ label: "Neutro/Misto (%)", data: SENT.por_segmento.map(s => s.pct_neutro), backgroundColor: "#CBD5E1", borderRadius: 4 }},
            {{ label: "Negativo (%)", data: SENT.por_segmento.map(s => s.pct_negativo), backgroundColor: "#E11D48", borderRadius: 4 }}
          ]
        }},
        options: {{
          responsive: true, maintainAspectRatio: false,
          scales: {{ x: {{ stacked: true }}, y: {{ stacked: true, max: 100 }} }}
        }}
      }});

      const selProd = document.getElementById("select-absa-produto");
      SENT.produtos.forEach(p => {{
        const opt = document.createElement("option");
        opt.value = p; opt.textContent = p;
        selProd.appendChild(opt);
      }});
      selProd.value = "Pix & Transferências";

      let chartAbsaProdInst = null;
      function renderAbsaProd() {{
        const prod = selProd.value;
        const rows = SENT.absa
          .filter(r => r.produto_pilar === prod && r.mencoes >= 15)
          .sort((a, b) => b.net_sentiment - a.net_sentiment);

        if (chartAbsaProdInst) chartAbsaProdInst.destroy();
        chartAbsaProdInst = new Chart(document.getElementById("chartAbsaProduto"), {{
          type: "bar",
          data: {{
            labels: rows.map(r => `${{r.banco_app}} (n=${{r.mencoes}})`),
            datasets: [{{
              label: "Net Sentiment (%Pos - %Neg)",
              data: rows.map(r => r.net_sentiment),
              backgroundColor: rows.map(r => r.net_sentiment >= 0 ? "#10B981" : "#E11D48"),
              borderRadius: 4
            }}]
          }},
          options: {{
            indexAxis: "y",
            responsive: true,
            maintainAspectRatio: false,
            scales: {{ x: {{ min: -100, max: 100 }} }}
          }}
        }});
      }}
      selProd.addEventListener("change", renderAbsaProd);
      renderAbsaProd();

      const selBanco = document.getElementById("select-absa-banco");
      const bancosLista = [...new Set(SENT.por_banco.map(b => b.banco_app))].sort();
      bancosLista.forEach(b => {{
        const opt = document.createElement("option");
        opt.value = b; opt.textContent = b;
        selBanco.appendChild(opt);
      }});
      selBanco.value = "Nubank";

      function renderAbsaBanco() {{
        const b = selBanco.value;
        const rows = SENT.absa
          .filter(r => r.banco_app === b)
          .sort((a, z) => z.net_sentiment - a.net_sentiment);

        document.querySelector("#tabela-absa-banco tbody").innerHTML = rows.map(r => {{
          const cls = r.net_sentiment >= 0 ? "delta-pos" : "delta-neg";
          const netTxt = (r.net_sentiment > 0 ? "+" : "") + r.net_sentiment.toFixed(1).replace(".", ",");
          const aviso = r.mencoes < 15 ? " <span style='color:var(--muted);font-size:0.75rem;'>(amostra baixa)</span>" : "";
          return `
            <tr>
              <td><b>${{escH(r.produto_pilar)}}</b>${{aviso}}</td>
              <td class="num">${{fmtN(r.mencoes)}}</td>
              <td class="num">${{Number(r.nota_media).toFixed(2).replace(".", ",")}} ★</td>
              <td class="num">${{fmtP(r.pct_positivo)}}</td>
              <td class="num">${{fmtP(r.pct_neutro)}}</td>
              <td class="num">${{fmtP(r.pct_negativo)}}</td>
              <td class="num ${{cls}}">${{netTxt}}</td>
            </tr>
          `;
        }}).join("");
      }}
      selBanco.addEventListener("change", renderAbsaBanco);
      renderAbsaBanco();

      document.getElementById("grid-divergencias").innerHTML = SENT.divergencias.slice(0, 9).map(d => `
        <div class="verb-card">
          <div class="verb-meta">
            <span><b>${{escH(d.banco_app)}}</b> (${{d.loja === "google_play" ? "Android" : "iOS"}})</span>
            <span>Nota: <b>${{d.nota}}★</b> | Sent. Pos: <b>${{fmtP(d.prob_positivo)}}</b></span>
          </div>
          <div class="verb-text">"${{escH(String(d.texto_completo).slice(0, 280))}}"</div>
          <div class="verb-tags">👍 ${{fmtN(d.curtidas)}} curtidas • ${{escH(String(d.data_avaliacao).slice(0, 10))}}</div>
        </div>
      `).join("");
    }})();
  </script>
<!-- END_SENT_JS -->"""

with open(ARQ_HTML, "r", encoding="utf-8") as f:
    html = f.read()

# Link no menu superior
if 'href="#sentimento"' not in html:
    html = html.replace(
        '<a href="#recomendacoes">Recomendações</a>',
        '<a href="#recomendacoes">Recomendações</a>\n      <a href="#sentimento">Sentimento &amp; ABSA</a>',
    )

# Seção #sentimento (antes do anexo de gráficos PNG para manter fluxo narrativo)
if "<!-- START_SENTIMENTO -->" in html:
    html = re.sub(r"<!-- START_SENTIMENTO -->.*?<!-- END_SENTIMENTO -->", lambda _: SEC_SENTIMENTO, html, flags=re.DOTALL)
else:
    html = html.replace('    <section id="graficos-png">', SEC_SENTIMENTO + '\n\n    <section id="graficos-png">', 1)

# 2 novos cards PNG na galeria
if "<!-- START_PNG_SENT -->" in html:
    html = re.sub(r"<!-- START_PNG_SENT -->.*?<!-- END_PNG_SENT -->", lambda _: CARDS_PNG_SENT, html, flags=re.DOTALL)
else:
    html = html.replace(
        '<span>06. Taxa de Resposta vs. Nota</span><a href="graficos/06_resposta_vs_nota_android.png" download>Baixar PNG</a></div>\n        </div>',
        '<span>06. Taxa de Resposta vs. Nota</span><a href="graficos/06_resposta_vs_nota_android.png" download>Baixar PNG</a></div>\n        </div>\n' + CARDS_PNG_SENT,
        1,
    )

# Script JS do módulo de sentimento
if "<!-- START_SENT_JS -->" in html:
    html = re.sub(r"<!-- START_SENT_JS -->.*?<!-- END_SENT_JS -->", lambda _: SENT_JS, html, flags=re.DOTALL)
else:
    html = html.replace("</body>", SENT_JS + "\n</body>", 1)

with open(ARQ_HTML, "w", encoding="utf-8") as f:
    f.write(html)

print("\n" + "=" * 68)
print("ANÁLISE DE SENTIMENTO & ABSA CONCLUÍDA!")
print("=" * 68)
print(f"Modelo (Validação 20%): Acurácia={acc}% | F1={f1}% | ROC-AUC={auc}%")
print(f"Sentimento Geral: {payload_sent['modelo']['pct_pos_geral']}% Pos | {payload_sent['modelo']['pct_neu_geral']}% Neu | {payload_sent['modelo']['pct_neg_geral']}% Neg")
print(f"Críticas ocultas detectadas (4-5★ com texto negativo): {payload_sent['modelo']['total_criticas_ocultas']:,}")
print("\nTop 5 e Bottom 5 bancos por Net Sentiment:")
print(sent_banco[["banco_app", "total", "pct_positivo", "pct_negativo", "net_sentiment"]].head(5).to_string(index=False))
print("---")
print(sent_banco[["banco_app", "total", "pct_positivo", "pct_negativo", "net_sentiment"]].tail(5).to_string(index=False))