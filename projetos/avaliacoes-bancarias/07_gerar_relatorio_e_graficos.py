import json
import math
import os
import unicodedata
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

PASTA_DADOS = "dados_consolidados"
PASTA_RELATORIO = "relatorio"
PASTA_GRAFICOS = os.path.join(PASTA_RELATORIO, "graficos")
os.makedirs(PASTA_GRAFICOS, exist_ok=True)

plt.rcParams["font.sans-serif"] = ["DejaVu Sans", "Arial", "Segoe UI"]
plt.rcParams["axes.edgecolor"] = "#CBD5E1"
plt.rcParams["axes.linewidth"] = 0.8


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


def normalizar_simples(s):
    if not isinstance(s, str):
        return ""
    s_nfkd = unicodedata.normalize("NFKD", s.lower())
    return "".join(c for c in s_nfkd if not unicodedata.combining(c))


print("1/4 Carregando bases e calculando métricas reais de comportamento...")
diag = pd.read_csv(os.path.join(PASTA_DADOS, "resumo_diagnostico_bancos.csv"), sep=";", encoding="utf-8-sig")
seg_dores = pd.read_csv(os.path.join(PASTA_DADOS, "ranking_dores_por_segmento.csv"), sep=";", encoding="utf-8-sig")
banco_dores = pd.read_csv(os.path.join(PASTA_DADOS, "ranking_dores_por_banco.csv"), sep=";", encoding="utf-8-sig")
gap = pd.read_csv(os.path.join(PASTA_DADOS, "gap_android_vs_ios.csv"), sep=";", encoding="utf-8-sig")
mensal = pd.read_csv(os.path.join(PASTA_DADOS, "resumo_mensal_2026.csv"), sep=";", encoding="utf-8-sig")
verbs = pd.read_csv(os.path.join(PASTA_DADOS, "amostra_qualitativa_top_curtidas.csv"), sep=";", encoding="utf-8-sig")

# Notas vitrine gerais de cada loja (vindas do bancos_alvo.csv)
df_alvo = pd.read_csv("bancos_alvo.csv", sep=";", encoding="utf-8-sig")
df_alvo["incluir_norm"] = df_alvo["incluir"].astype(str).str.strip().str.upper()
df_alvo = df_alvo[df_alvo["incluir_norm"] == "SIM"].copy()
df_alvo["nota_vitrine"] = pd.to_numeric(df_alvo["nota_media"], errors="coerce").round(2)
vitrine_banco = (
    df_alvo.pivot_table(index="termo_busca", columns="loja", values="nota_vitrine", aggfunc="first")
    .reset_index()
    .rename(columns={
        "termo_busca": "banco_app",
        "google_play": "nota_vitrine_gp",
        "apple_app_store": "nota_vitrine_ios",
    })
)

# Comportamento real de texto por loja (tamanho do texto e 5* ultra-curtas)
df_all_lite = pd.read_csv(
    os.path.join(PASTA_DADOS, "avaliacoes_2026_completo.csv"),
    sep=";",
    encoding="utf-8-sig",
    usecols=["loja", "segmento", "banco_app", "nota", "texto_completo"],
    dtype={"loja": str, "segmento": str, "banco_app": str, "texto_completo": str},
    keep_default_na=False,
)
df_all_lite["nota"] = pd.to_numeric(df_all_lite["nota"], errors="coerce")
df_all_lite["len_texto"] = df_all_lite["texto_completo"].str.strip().str.len()
df_all_lite["nota5_curta"] = (df_all_lite["nota"] == 5) & (df_all_lite["len_texto"] <= 20)

comp_loja = (
    df_all_lite.groupby("loja", as_index=False)
    .agg(
        total=("nota", "count"),
        nota_media=("nota", "mean"),
        pct_5_total=("nota", lambda s: (s == 5).mean() * 100),
        pct_5_curta=("nota5_curta", lambda s: s.mean() * 100),
        tam_medio_texto=("len_texto", "mean"),
        pct_1_2=("nota", lambda s: (s <= 2).mean() * 100),
    )
    .round(2)
)

# Reclamações classificadas (sinais extras 2026 + verbatims de crises)
df_recl = pd.read_csv(
    os.path.join(PASTA_DADOS, "reclamacoes_classificadas_2026.csv"),
    sep=";",
    encoding="utf-8-sig",
    usecols=["loja", "segmento", "banco_app", "ano_mes", "data_avaliacao", "nota", "curtidas", "texto_completo", "categorias_encontradas"],
    dtype=str,
    keep_default_na=False,
)
df_recl["nota"] = pd.to_numeric(df_recl["nota"], errors="coerce")
df_recl["curtidas"] = pd.to_numeric(df_recl["curtidas"], errors="coerce").fillna(0).astype(int)

txt_norm = df_recl["texto_completo"].map(normalizar_simples)
sinais_2026 = {
    "assistente_ia": int(txt_norm.str.contains(r"\b(?:assistente|inteligencia artificial|meta ai|bia)\b", regex=True).sum()),
    "copia_e_cola": int(txt_norm.str.contains(r"copia\w*\s+e\s+col\w*", regex=True).sum()),
    "segundo_plano_bateria": int(txt_norm.str.contains(r"(?:segundo plano|bateria|aquecendo|esquentando)", regex=True).sum()),
    "prova_de_vida_facial": int(txt_norm.str.contains(r"(?:prova de vida|reconhecimento facial|selfie)", regex=True).sum()),
}

crises_alvo = [
    ("Banco Pan", "google_play", "2026-12", "Salto repentino em dez/2026 (+42,3 pp de detratores)"),
    ("CAIXA Tem", "google_play", "2026-08", "Pico massivo de 12.588 avaliações em agosto (2,08x a média)"),
    ("PagBank", "apple_app_store", "2026-02", "Explosão de volume no iOS em fevereiro (3,95x a média)"),
    ("Digio", "google_play", "2026-04", "Crise de abril no Android (75,3% detratores, 2,33x volume)"),
    ("Sicredi X", "apple_app_store", "2026-03", "Fricção na migração no iOS em março (84,1% detratores)"),
]
crises_detalhes = []
for banco, loja, mes, desc in crises_alvo:
    sub = df_recl[(df_recl["banco_app"] == banco) & (df_recl["loja"] == loja) & (df_recl["ano_mes"] == mes)]
    sub_all = mensal[(mensal["banco_app"] == banco) & (mensal["loja"] == loja) & (mensal["ano_mes"] == mes)]
    if sub_all.empty:
        continue
    row_m = sub_all.iloc[0]
    exemplos = (
        sub.sort_values(["curtidas", "nota"], ascending=[False, True])
        .head(3)["texto_completo"]
        .tolist()
    )
    crises_detalhes.append({
        "banco_app": banco,
        "loja": "Google Play" if loja == "google_play" else "Apple App Store",
        "ano_mes": mes,
        "descricao": desc,
        "qtd_mes": int(row_m["total_avaliacoes"]),
        "nota_mes": round(float(row_m["nota_media"]), 2),
        "pct_detratores": round(float(row_m["pct_detratores"]), 1),
        "exemplos": [e[:280] for e in exemplos],
    })

# ==========================================================
# 2/4 GERAÇÃO DOS 6 GRÁFICOS EM PNG (MATPLOTLIB)
# ==========================================================
print("2/4 Gerando 6 gráficos PNG em alta resolução...")

df_g1 = gap.dropna(subset=["nota_media_apple_app_store", "nota_media_google_play"]).sort_values(
    "nota_media_apple_app_store", ascending=True
)
fig, ax = plt.subplots(figsize=(11, 10))
y_pos = np.arange(len(df_g1))
for i, r in enumerate(df_g1.itertuples(index=False)):
    cor_linha = "#10B981" if r.delta_nota_ios_menos_android > 0 else "#94A3B8"
    ax.plot([r.nota_media_apple_app_store, r.nota_media_google_play], [i, i], color=cor_linha, lw=2.2, zorder=1)
ax.scatter(df_g1["nota_media_google_play"], y_pos, color="#2563EB", s=70, label="Google Play (Android)", zorder=3)
ax.scatter(df_g1["nota_media_apple_app_store"], y_pos, color="#E11D48", s=70, label="Apple App Store (iOS)", zorder=3)
ax.set_yticks(y_pos)
ax.set_yticklabels(df_g1["banco_app"], fontsize=9.5)
ax.set_xlim(1.0, 5.05)
ax.set_xlabel("Nota Média Escrita em 2026 (1 a 5 estrelas)", fontsize=10.5, fontweight="bold")
ax.set_title("O Abismo Invertido (2026): Nota Escrita Android vs. iOS por Aplicativo", fontsize=13, fontweight="bold", pad=14)
ax.grid(axis="x", linestyle="--", alpha=0.45)
ax.spines["top"].set_visible(False)
ax.spines["right"].set_visible(False)
ax.legend(loc="lower right", frameon=True, facecolor="white")
plt.tight_layout()
plt.savefig(os.path.join(PASTA_GRAFICOS, "01_gap_android_vs_ios.png"), dpi=180, bbox_inches="tight")
plt.close()

cols_pct = [c for c in seg_dores.columns if c.endswith("(%)")]
nomes_curtos = [c.replace(" (%)", "") for c in cols_pct]
fig, ax = plt.subplots(figsize=(12, 6.5))
x = np.arange(len(nomes_curtos))
largura = 0.2
cores_seg = {
    "Tradicional / Público": "#1E3A8A",
    "Digital / Fintech": "#0EA5E9",
    "Investimentos / Private": "#8B5CF6",
    "Cooperativa": "#10B981",
}
for idx_s, (_, r) in enumerate(seg_dores.iterrows()):
    vals = [r[c] for c in cols_pct]
    offset = (idx_s - 1.5) * largura
    ax.bar(x + offset, vals, width=largura, label=r["segmento"], color=cores_seg.get(r["segmento"], "#64748B"))
ax.set_xticks(x)
ax.set_xticklabels(nomes_curtos, rotation=28, ha="right", fontsize=9.5)
ax.set_ylabel("% das Reclamações (1-3★ com texto)", fontsize=10.5, fontweight="bold")
ax.set_title("DNA das Dores por Segmento Bancário (2026)", fontsize=13, fontweight="bold", pad=14)
ax.grid(axis="y", linestyle="--", alpha=0.45)
ax.spines["top"].set_visible(False)
ax.spines["right"].set_visible(False)
ax.legend(frameon=True, facecolor="white")
plt.tight_layout()
plt.savefig(os.path.join(PASTA_GRAFICOS, "02_dores_por_segmento.png"), dpi=180, bbox_inches="tight")
plt.close()

top20 = banco_dores.head(20).copy()
mat = top20[cols_pct].values
fig, ax = plt.subplots(figsize=(13, 9))
im = ax.imshow(mat, cmap="YlOrRd", aspect="auto")
ax.set_xticks(np.arange(len(nomes_curtos)))
ax.set_xticklabels(nomes_curtos, rotation=30, ha="right", fontsize=9.5)
ax.set_yticks(np.arange(len(top20)))
ax.set_yticklabels([f"{r['banco_app']} ({int(r['total_reclamacoes_texto']):,})" for _, r in top20.iterrows()], fontsize=9.5)
vmax = mat.max()
for i in range(mat.shape[0]):
    for j in range(mat.shape[1]):
        v = mat[i, j]
        cor_txt = "white" if v > vmax * 0.55 else "#0F172A"
        ax.text(j, i, f"{v:.1f}%", ha="center", va="center", color=cor_txt, fontsize=8.5, fontweight="bold" if v >= 20 else "normal")
ax.set_title("Mapa de Calor das Dores — Top 20 Bancos por Volume de Reclamações (%)", fontsize=13, fontweight="bold", pad=14)
cbar = fig.colorbar(im, ax=ax, fraction=0.025, pad=0.02)
cbar.set_label("% das Reclamações do Banco", fontsize=9.5)
plt.tight_layout()
plt.savefig(os.path.join(PASTA_GRAFICOS, "03_heatmap_dores_bancos.png"), dpi=180, bbox_inches="tight")
plt.close()

df_gp = diag[diag["loja"] == "google_play"].copy()
fig, ax = plt.subplots(figsize=(12, 7.5))
for seg_nome, grp in df_gp.groupby("segmento"):
    ax.scatter(
        grp["total_avaliacoes"],
        grp["nota_media"],
        s=110,
        alpha=0.85,
        color=cores_seg.get(seg_nome, "#64748B"),
        edgecolors="white",
        linewidth=1.2,
        label=seg_nome,
        zorder=3,
    )
for _, r in df_gp.iterrows():
    ax.annotate(
        r["banco_app"],
        (r["total_avaliacoes"], r["nota_media"]),
        textcoords="offset points",
        xytext=(5, 4),
        fontsize=8,
        color="#1E293B",
    )
ax.set_xscale("log")
ax.axhline(df_gp["nota_media"].median(), color="#94A3B8", linestyle="--", lw=1, zorder=1)
ax.axvline(df_gp["total_avaliacoes"].median(), color="#94A3B8", linestyle="--", lw=1, zorder=1)
ax.set_xlabel("Volume de Avaliações em 2026 (escala log — Google Play)", fontsize=10.5, fontweight="bold")
ax.set_ylabel("Nota Média em 2026 (1 a 5)", fontsize=10.5, fontweight="bold")
ax.set_title("Matriz Competitiva (Google Play): Escala vs. Satisfação Média em 2026", fontsize=13, fontweight="bold", pad=14)
ax.grid(True, which="both", linestyle=":", alpha=0.4)
ax.spines["top"].set_visible(False)
ax.spines["right"].set_visible(False)
ax.legend(loc="lower left", frameon=True, facecolor="white")
plt.tight_layout()
plt.savefig(os.path.join(PASTA_GRAFICOS, "04_matriz_mercado_volume_nota.png"), dpi=180, bbox_inches="tight")
plt.close()

casos_linha = [
    ("Banco do Brasil", "google_play", "Banco do Brasil (Android - Benchmark)", "#10B981"),
    ("Nubank", "apple_app_store", "Nubank (iOS)", "#8B5CF6"),
    ("CAIXA Tem", "google_play", "CAIXA Tem (Android - Crise Ago/26)", "#2563EB"),
    ("PagBank", "apple_app_store", "PagBank (iOS - Crise Fev/26)", "#F59E0B"),
    ("Banco Pan", "google_play", "Banco Pan (Android - Crise Dez/26)", "#E11D48"),
    ("Will Bank", "google_play", "Will Bank (Android - Liquidação)", "#475569"),
]
fig, ax = plt.subplots(figsize=(12, 6.5))
for b, l, rotulo, cor in casos_linha:
    sub = mensal[(mensal["banco_app"] == b) & (mensal["loja"] == l)].sort_values("ano_mes")
    if not sub.empty:
        ax.plot(sub["ano_mes"], sub["pct_detratores"], marker="o", lw=2.2, label=rotulo, color=cor)
ax.set_ylabel("% de Detratores (1-2 estrelas)", fontsize=10.5, fontweight="bold")
ax.set_xlabel("Mês de 2026 (nota: dez/2026 parcial até dia 17)", fontsize=10, fontweight="bold")
ax.set_title("Linha do Tempo 2026: Evolução de Detratores em Casos e Crises Emblemáticas", fontsize=13, fontweight="bold", pad=14)
ax.set_ylim(0, 100)
ax.grid(True, linestyle="--", alpha=0.45)
ax.spines["top"].set_visible(False)
ax.spines["right"].set_visible(False)
ax.legend(loc="upper left", bbox_to_anchor=(0.01, 0.99), frameon=True, facecolor="white", fontsize=8.8)
plt.xticks(rotation=25)
plt.tight_layout()
plt.savefig(os.path.join(PASTA_GRAFICOS, "05_evolucao_crises_2026.png"), dpi=180, bbox_inches="tight")
plt.close()

df_resp = df_gp.dropna(subset=["taxa_resposta_google_pct"]).copy()
fig, ax = plt.subplots(figsize=(11.5, 6.5))
for seg_nome, grp in df_resp.groupby("segmento"):
    ax.scatter(
        grp["taxa_resposta_google_pct"],
        grp["nota_media"],
        s=95,
        alpha=0.85,
        color=cores_seg.get(seg_nome, "#64748B"),
        edgecolors="white",
        linewidth=1,
        label=seg_nome,
        zorder=3,
    )
for _, r in df_resp.iterrows():
    ax.annotate(
        r["banco_app"],
        (r["taxa_resposta_google_pct"], r["nota_media"]),
        textcoords="offset points",
        xytext=(-4, 5),
        fontsize=7.8,
        color="#1E293B",
    )
ax.set_xlim(-5, 108)
ax.set_xlabel("Taxa de Resposta do Banco na Google Play (%)", fontsize=10.5, fontweight="bold")
ax.set_ylabel("Nota Média em 2026 (Google Play)", fontsize=10.5, fontweight="bold")
ax.set_title("Responder na Loja Melhora a Nota? Taxa de Resposta vs. Satisfação (Android)", fontsize=13, fontweight="bold", pad=14)
ax.grid(True, linestyle="--", alpha=0.45)
ax.spines["top"].set_visible(False)
ax.spines["right"].set_visible(False)
ax.legend(loc="lower left", frameon=True, facecolor="white")
plt.tight_layout()
plt.savefig(os.path.join(PASTA_GRAFICOS, "06_resposta_vs_nota_android.png"), dpi=180, bbox_inches="tight")
plt.close()

# ==========================================================
# 3/4 PREPARAÇÃO DO PAYLOAD JSON PARA O RELATÓRIO HTML/JS
# ==========================================================
print("3/4 Preparando dados estruturados para o relatório interativo...")

bancos_unificado = gap.merge(banco_dores.drop(columns=["segmento"]), on="banco_app", how="left")
bancos_unificado = bancos_unificado.merge(vitrine_banco, on="banco_app", how="left")

resp_gp_map = diag[diag["loja"] == "google_play"].set_index("banco_app")["taxa_resposta_google_pct"].to_dict()
bancos_unificado["taxa_resposta_google_pct"] = bancos_unificado["banco_app"].map(resp_gp_map)

verbs_html = (
    verbs.sort_values(["banco_app", "curtidas", "nota"], ascending=[True, False, True])
    .groupby("banco_app", as_index=False)
    .head(6)
    .copy()
)
verbs_html["texto_completo"] = verbs_html["texto_completo"].astype(str).str.slice(0, 420)

payload = {
    "totais": {
        "total_avaliacoes": int(len(df_all_lite)),
        "google_play": int((df_all_lite["loja"] == "google_play").sum()),
        "apple_app_store": int((df_all_lite["loja"] == "apple_app_store").sum()),
        "total_reclamacoes_texto": int(len(df_recl)),
        "qtd_bancos_apps": int(bancos_unificado["banco_app"].nunique()),
        "nota_media_geral": round(float(df_all_lite["nota"].mean()), 2),
        "sinais_2026": sinais_2026,
    },
    "comp_loja": comp_loja.to_dict(orient="records"),
    "segmentos_dores": seg_dores.to_dict(orient="records"),
    "bancos": bancos_unificado.to_dict(orient="records"),
    "mensal": mensal.to_dict(orient="records"),
    "crises_detalhes": crises_detalhes,
    "verbatims": verbs_html.to_dict(orient="records"),
    "categorias_cols": cols_pct,
    "categorias_nomes": nomes_curtos,
}

json_str = json.dumps(limpar_json(payload), ensure_ascii=False).replace("</", "<\\/")

# ==========================================================
# 4/4 GERAÇÃO DO RELATÓRIO INTERATIVO (HTML + CSS + JS)
# ==========================================================
print("4/4 Construindo relatorio/index.html...")

HTML_TEMPLATE = """<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Panorama Bancário Brasil 2026 — Mercado, UX, UI &amp; Service Design</title>
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.3/dist/chart.umd.min.js"></script>
  <style>
    :root {
      --bg: #F8FAFC;
      --surface: #FFFFFF;
      --surface-alt: #F1F5F9;
      --text: #0F172A;
      --muted: #475569;
      --border: #E2E8F0;
      --primary: #1D4ED8;
      --primary-soft: #EFF6FF;
      --accent: #0EA5E9;
      --danger: #E11D48;
      --danger-soft: #FFF1F2;
      --success: #059669;
      --success-soft: #ECFDF5;
      --warning: #D97706;
      --warning-soft: #FFFBEB;
      --purple: #7C3AED;
      --radius: 14px;
      --shadow: 0 4px 20px rgba(15, 23, 42, 0.06);
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Helvetica, Arial, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.65;
    }
    #progress-bar {
      position: fixed; top: 0; left: 0; height: 4px; width: 0%;
      background: linear-gradient(90deg, var(--primary), var(--accent), var(--purple));
      z-index: 1000; transition: width 0.1s;
    }
    nav.topbar {
      position: sticky; top: 0; z-index: 900;
      background: rgba(255, 255, 255, 0.92);
      backdrop-filter: blur(10px);
      border-bottom: 1px solid var(--border);
      padding: 10px 24px;
      display: flex; align-items: center; justify-content: space-between; gap: 16px;
    }
    .brand { font-weight: 800; font-size: 0.95rem; color: var(--primary); white-space: nowrap; }
    .nav-links { display: flex; gap: 14px; overflow-x: auto; scrollbar-width: none; }
    .nav-links a {
      text-decoration: none; color: var(--muted); font-size: 0.85rem; font-weight: 600;
      padding: 5px 8px; border-radius: 8px; white-space: nowrap; transition: 0.2s;
    }
    .nav-links a:hover { background: var(--primary-soft); color: var(--primary); }
    .btn-print {
      background: var(--text); color: white; border: none; padding: 7px 14px;
      border-radius: 8px; font-size: 0.82rem; font-weight: 600; cursor: pointer; white-space: nowrap;
    }
    .btn-print:hover { background: var(--primary); }

    header.hero {
      background: linear-gradient(135deg, #0F172A 0%, #1E3A8A 55%, #0369A1 100%);
      color: white;
      padding: 56px 24px 48px;
    }
    .container { max-width: 1220px; margin: 0 auto; padding: 0 20px; }
    .badge-hero {
      display: inline-block; background: rgba(255,255,255,0.14); border: 1px solid rgba(255,255,255,0.25);
      padding: 4px 12px; border-radius: 999px; font-size: 0.78rem; font-weight: 600; letter-spacing: 0.03em;
      margin-bottom: 14px;
    }
    header.hero h1 { margin: 0 0 12px; font-size: clamp(1.8rem, 3.2vw, 2.7rem); line-height: 1.18; }
    header.hero p.subtitle { margin: 0; max-width: 820px; color: #E2E8F0; font-size: 1.05rem; }

    .kpi-grid {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 16px; margin-top: 28px;
    }
    .kpi-card {
      background: rgba(255,255,255,0.10); border: 1px solid rgba(255,255,255,0.18);
      border-radius: var(--radius); padding: 18px 20px; backdrop-filter: blur(8px);
    }
    .kpi-label { font-size: 0.8rem; color: #CBD5E1; text-transform: uppercase; letter-spacing: 0.04em; }
    .kpi-val { font-size: 1.9rem; font-weight: 800; margin: 4px 0; color: #FFFFFF; }
    .kpi-sub { font-size: 0.82rem; color: #BAE6FD; }

    main { padding: 36px 0 70px; }
    section { margin-bottom: 54px; scroll-margin-top: 72px; }
    .sec-tag {
      display: inline-block; font-size: 0.75rem; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.06em; color: var(--primary); background: var(--primary-soft);
      padding: 4px 10px; border-radius: 6px; margin-bottom: 8px;
    }
    h2 { margin: 0 0 8px; font-size: 1.65rem; color: var(--text); }
    .sec-lead { margin: 0 0 22px; color: var(--muted); max-width: 880px; font-size: 1rem; }

    .card {
      background: var(--surface); border: 1px solid var(--border);
      border-radius: var(--radius); padding: 24px; box-shadow: var(--shadow);
    }
    .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 20px; }
    .grid-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 18px; }
    .grid-5 { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }

    .insight-box {
      border-left: 4px solid var(--primary); background: var(--primary-soft);
      padding: 16px 18px; border-radius: 0 12px 12px 0; margin: 16px 0;
    }
    .insight-box.warning { border-left-color: var(--warning); background: var(--warning-soft); }
    .insight-box strong { display: block; margin-bottom: 4px; color: var(--text); }

    .pill {
      display: inline-block; padding: 3px 9px; border-radius: 999px; font-size: 0.75rem; font-weight: 700;
    }
    .pill-trad { background: #DBEAFE; color: #1E40AF; }
    .pill-dig { background: #E0F2FE; color: #0369A1; }
    .pill-inv { background: #EDE9FE; color: #5B21B6; }
    .pill-coop { background: #D1FAE5; color: #065F46; }

    .controls { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; margin-bottom: 14px; }
    .controls select, .controls input {
      padding: 8px 12px; border: 1px solid var(--border); border-radius: 8px;
      font-size: 0.9rem; background: white; color: var(--text);
    }
    .table-wrap { overflow-x: auto; border: 1px solid var(--border); border-radius: 12px; background: white; }
    table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
    th, td { padding: 10px 12px; text-align: left; border-bottom: 1px solid var(--border); }
    th {
      background: var(--surface-alt); font-weight: 700; color: var(--muted);
      cursor: pointer; user-select: none; white-space: nowrap;
    }
    th:hover { color: var(--primary); }
    tr:hover td { background: #F8FAFC; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .delta-neg { color: var(--danger); font-weight: 700; }
    .delta-pos { color: var(--success); font-weight: 700; }

    .chart-box { position: relative; height: 390px; width: 100%; }
    .chart-box.tall { height: 540px; }

    .verb-card {
      background: white; border: 1px solid var(--border); border-radius: 12px;
      padding: 16px; display: flex; flex-direction: column; justify-content: space-between;
      box-shadow: 0 2px 8px rgba(15,23,42,0.04);
    }
    .verb-meta { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; font-size: 0.78rem; color: var(--muted); }
    .verb-text { font-size: 0.9rem; color: var(--text); margin: 6px 0 10px; font-style: italic; }
    .verb-tags { font-size: 0.75rem; color: var(--primary); font-weight: 600; }

    .png-card { background: white; border: 1px solid var(--border); border-radius: 12px; overflow: hidden; box-shadow: var(--shadow); }
    .png-card img { width: 100%; height: auto; display: block; border-bottom: 1px solid var(--border); }
    .png-caption { padding: 12px 16px; display: flex; justify-content: space-between; align-items: center; gap: 10px; }
    .png-caption a { color: var(--primary); font-weight: 600; text-decoration: none; font-size: 0.85rem; }

    .raiox-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(165px, 1fr)); gap: 12px; margin: 16px 0; }
    .mini-kpi { background: var(--surface-alt); padding: 12px 14px; border-radius: 10px; }
    .mini-kpi span { display: block; font-size: 0.75rem; color: var(--muted); }
    .mini-kpi strong { font-size: 1.15rem; color: var(--text); }

    footer { text-align: center; padding: 30px 20px; color: var(--muted); font-size: 0.85rem; border-top: 1px solid var(--border); background: white; }

    @media print {
      nav.topbar, #progress-bar, .controls, .no-print { display: none !important; }
      body { background: white; }
      .card { box-shadow: none; break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div id="progress-bar"></div>

  <nav class="topbar">
    <div class="brand">Bancos BR 2026 • UX &amp; Mercado</div>
    <div class="nav-links">
      <a href="#resumo">Achados</a>
      <a href="#mercado">Mercado</a>
      <a href="#abismo">Android vs iOS</a>
      <a href="#ux-segmentos">UX &amp; Segmentos</a>
      <a href="#raiox-banco">Raio-X por Banco</a>
      <a href="#ui-service">UI &amp; Service Design</a>
      <a href="#crises">Crises 2026</a>
      <a href="#verbatims">Voz do Usuário</a>
      <a href="#recomendacoes">Recomendações</a>
      <a href="#graficos-png">Gráficos PNG</a>
    </div>
    <button class="btn-print" onclick="window.print()">Salvar / Imprimir PDF</button>
  </nav>

  <header class="hero">
    <div class="container">
      <span class="badge-hero">PESQUISA QUANTITATIVA &amp; QUALITATIVA • JAN–DEZ 2026 • BRASIL</span>
      <h1>Panorama dos Aplicativos Bancários no Brasil (2026)</h1>
      <p class="subtitle">
        Diagnóstico completo de Mercado, UX, UI, Research e Service Design a partir das avaliações públicas
        da Google Play Store e da Apple App Store para 32 aplicativos de 28 instituições financeiras.
      </p>
      <div class="kpi-grid" id="hero-kpis"></div>
    </div>
  </header>

  <main class="container">

    <section id="resumo">
      <span class="sec-tag">Sumário Executivo</span>
      <h2>Os 5 Grandes Achados de 2026</h2>
      <p class="sec-lead">
        Antes de mergulhar nos gráficos, este é o retrato direto do que os dados provam sobre os aplicativos financeiros brasileiros em 2026.
      </p>

      <div class="grid-5">
        <div class="card">
          <strong style="color:var(--danger);">1. O Abismo Invertido no iOS</strong>
          <p style="font-size:0.88rem;color:var(--muted);margin-bottom:0;">
            Em 28 de 31 pares, a nota escrita na Apple Store é menor que na Google Play. Bancos como <b>CAIXA (-2,21)</b>, <b>C6 (-2,20)</b> e <b>Nubank (-1,28)</b> desabam nos reviews escritos do iOS, enquanto <b>Banco do Brasil (4,57)</b> e <b>PicPay (4,39)</b> mantêm excelência nas duas lojas.
          </p>
        </div>
        <div class="card">
          <strong style="color:var(--primary);">2. Dores Mudam por Segmento</strong>
          <p style="font-size:0.88rem;color:var(--muted);margin-bottom:0;">
            <b>Tradicionais</b> travam na porta (Estabilidade + Login/CPF). <b>Fintechs</b> sofrem em Cartões/Fatura (22%) e Retenção/Tarifas (3,5x maior). <b>Investimentos</b> lideram bugs (37,6%) e queixas de UI confusa (8,3%).
          </p>
        </div>
        <div class="card">
          <strong style="color:var(--purple);">3. Rejeição à IA Forçada</strong>
          <p style="font-size:0.88rem;color:var(--muted);margin-bottom:0;">
            O comentário mais curtido do país (<b>10.237 curtidas</b> no Mercado Pago) pede para remover o assistente imposto na tela. No suporte, ficar preso em chatbots sem atendente humano é dor crítica.
          </p>
        </div>
        <div class="card">
          <strong style="color:var(--warning);">4. Migrações Geram Crise</strong>
          <p style="font-size:0.88rem;color:var(--muted);margin-bottom:0;">
            Substituir apps consolidados derrubou a percepção: <b>Sicredi</b> (4,52 Android) caiu para <b>3,92 / 2,28</b> no <b>Sicredi X</b>; <b>CAIXA</b> (3,95) caiu para <b>3,02 / 2,78</b> no <b>Novo App CAIXA</b> (46% queixas de login).
          </p>
        </div>
        <div class="card">
          <strong style="color:var(--success);">5. Responder ≠ Resolver</strong>
          <p style="font-size:0.88rem;color:var(--muted);margin-bottom:0;">
            Apps com 99,6%–99,9% de resposta na loja (Next, BV) continuam com nota ~2,4 por usarem respostas genéricas. Já Mercado Pago (0%) e Nubank (11%) apostam no produto — mas sofrem quando falha o suporte.
          </p>
        </div>
      </div>

      <div class="insight-box">
        <strong>Nota Metodológica (Para Rigor da Pesquisa)</strong>
        Coletamos o censo de 2026 até 17/12/2026 das avaliações escritas nas duas lojas (781.107 Android + 61.931 iOS). Avaliações "silenciosas" (apenas toque em estrelas sem texto) entram na <b>Nota Vitrine</b> geral da loja, mas não são expostas individualmente pelos feeds públicos. Por isso, comparamos sempre <b>proporções (%)</b>, <b>notas escritas por loja</b> e o contraste com a <b>Nota Vitrine</b>. O <b>Will Bank</b> aparece apenas no Android (nota 1,49) pois foi liquidado pelo BC em jan/2026 e removido da App Store.
      </div>
    </section>

    <section id="mercado">
      <span class="sec-tag">Capítulo 1 • Mercado &amp; Benchmarking</span>
      <h2>Ranking Competitivo dos 32 Aplicativos</h2>
      <p class="sec-lead">
        Compare todos os bancos por segmento, nota escrita em 2026 em cada loja (e nota vitrine no Raio-X), volume coletado e taxa de resposta na Google Play. Clique no título de qualquer coluna para ordenar.
      </p>

      <div class="card">
        <div class="controls">
          <label><b>Segmento:</b>
            <select id="filtro-segmento-tabela">
              <option value="TODOS">Todos os Segmentos (32 apps)</option>
              <option value="Tradicional / Público">Tradicional / Público</option>
              <option value="Digital / Fintech">Digital / Fintech</option>
              <option value="Investimentos / Private">Investimentos / Private</option>
              <option value="Cooperativa">Cooperativa</option>
            </select>
          </label>
          <input type="text" id="busca-banco-tabela" placeholder="Buscar banco..." />
        </div>
        <div class="table-wrap">
          <table id="tabela-bancos">
            <thead>
              <tr>
                <th data-col="banco_app">Banco / App</th>
                <th data-col="segmento">Segmento</th>
                <th data-col="qtd_google_play" class="num">Vol. Android</th>
                <th data-col="nota_media_google_play" class="num">Nota Android</th>
                <th data-col="qtd_apple_app_store" class="num">Vol. iOS</th>
                <th data-col="nota_media_apple_app_store" class="num">Nota iOS</th>
                <th data-col="nota_vitrine_ios" class="num">Vitrine iOS</th>
                <th data-col="delta_nota_ios_menos_android" class="num">Δ (iOS - And)</th>
                <th data-col="taxa_resposta_google_pct" class="num">Resp. Play</th>
                <th data-col="total_reclamacoes_texto" class="num">Recl. (1-3★)</th>
              </tr>
            </thead>
            <tbody></tbody>
          </table>
        </div>
      </div>
    </section>

    <section id="abismo">
      <span class="sec-tag">Capítulo 2 • Comportamento de Plataforma</span>
      <h2>Por que a Nota Escrita no iOS é Menor que no Android?</h2>
      <p class="sec-lead">
        A explicação está na mecânica de avaliação de cada ecossistema: no iOS, o modal nativo da Apple absorve milhões de toques rápidos de 5★ <b>sem texto</b> que inflam a <b>Nota Vitrine</b> (ex: C6 4,68, Nubank 4,82), deixando o feed escrito mais concentrado em quem foi reclamar. No Android, o volume de comentários escritos é 12,6x maior e cheio de elogios rápidos.
      </p>

      <div class="grid-2">
        <div class="card">
          <h3 style="margin-top:0;">Prova nos Dados: Perfil das Avaliações Escritas</h3>
          <div class="table-wrap">
            <table id="tabela-comp-loja">
              <thead>
                <tr>
                  <th>Loja</th>
                  <th class="num">Total Escritas</th>
                  <th class="num">Nota Média Escrita</th>
                  <th class="num">% Nota 5★</th>
                  <th class="num">% 5★ Ultra-Curta (≤20 ch)</th>
                  <th class="num">Tam. Médio Texto</th>
                  <th class="num">% Detratores (1-2★)</th>
                </tr>
              </thead>
              <tbody></tbody>
            </table>
          </div>
          <div class="insight-box warning" style="margin-top:16px;">
            <strong>Leitura para UX Research</strong>
            Olhar só a <b>Nota Vitrine</b> (ex: 4,82 no Nubank iOS ou 4,68 no C6 iOS) esconde dores reais. Comparar a <b>Vitrine</b> contra os <b>reviews escritos do iOS</b> e os <b>comentários 1–3★</b> revela exatamente onde a experiência real está sangrando.
          </div>
        </div>

        <div class="card">
          <h3 style="margin-top:0;">Comparativo Visual: Nota Escrita Android vs. iOS</h3>
          <div class="controls">
            <select id="filtro-seg-gap">
              <option value="TODOS">Todos os Segmentos</option>
              <option value="Tradicional / Público">Tradicional / Público</option>
              <option value="Digital / Fintech">Digital / Fintech</option>
              <option value="Investimentos / Private">Investimentos / Private</option>
              <option value="Cooperativa">Cooperativa</option>
            </select>
          </div>
          <div class="chart-box tall">
            <canvas id="chartGap"></canvas>
          </div>
        </div>
      </div>
    </section>

    <section id="ux-segmentos">
      <span class="sec-tag">Capítulo 3 • UX Research &amp; Taxonomia</span>
      <h2>O DNA de Dores por Segmento</h2>
      <p class="sec-lead">
        Classificamos todas as <b>239.382 reclamações com texto (1–3★)</b> em 9 pilares multirrótulo de UX, Produto, UI e Service Design. Veja como cada modelo de negócio quebra em lugares distintos.
      </p>

      <div class="card">
        <div class="chart-box">
          <canvas id="chartSegmentos"></canvas>
        </div>
      </div>
    </section>

    <section id="raiox-banco">
      <span class="sec-tag">Capítulo 4 • Simulador Interativo</span>
      <h2>Raio-X Individual: Escolha Qualquer Banco</h2>
      <p class="sec-lead">
        Selecione qualquer aplicativo abaixo para ver suas notas (escritas em 2026 vs. vitrine da loja), seu perfil nas 9 dores comparado à média do segmento, sua curva mensal e suas principais queixas reais.
      </p>

      <div class="card">
        <div class="controls">
          <label><b>Selecionar Aplicativo:</b>
            <select id="select-banco-raiox" style="min-width:260px;font-weight:700;"></select>
          </label>
        </div>

        <div class="raiox-kpis" id="raiox-kpis"></div>

        <div class="grid-2" style="margin-top:18px;">
          <div>
            <h4 style="margin:0 0 10px;">Perfil das 9 Dores (% das reclamações do banco)</h4>
            <div class="chart-box">
              <canvas id="chartRaioXDores"></canvas>
            </div>
          </div>
          <div>
            <h4 style="margin:0 0 10px;">Evolução Mensal de Detratores em 2026 (%)</h4>
            <div class="chart-box">
              <canvas id="chartRaioXMensal"></canvas>
            </div>
          </div>
        </div>

        <h4 style="margin:22px 0 10px;">Principais Reclamações Reais deste Banco (mais curtidas em 2026)</h4>
        <div class="grid-3" id="raiox-verbatims"></div>
      </div>
    </section>

    <section id="ui-service">
      <span class="sec-tag">Capítulo 5 • UI, Usabilidade &amp; Service Design</span>
      <h2>O que Quebra na Interface e na Jornada Ponta a Ponta</h2>
      <p class="sec-lead">
        Cruzando a taxonomia com os comentários mais curtidos pela população brasileira, emergem padrões claros de falha de design — que vão muito além de "bug no servidor".
      </p>

      <div class="grid-2">
        <div class="card">
          <h3 style="margin-top:0;color:var(--primary);">🎨 Achados de UI &amp; Usabilidade</h3>
          <ul style="padding-left:18px;margin-bottom:0;">
            <li><b>IA / Assistente Intrusivo (<span id="cnt-ia"></span> menções):</b> A inserção forçada de assistentes virtuais e botões flutuantes na Home, sem opção de ocultar, gerou o comentário nº 1 de todo o estudo (10.237 curtidas no Mercado Pago).</li>
            <li><b>Banners &amp; Dark Patterns Quebrando Tarefas:</b> Pop-ups de oferta de empréstimo, seguros e até apostas na abertura do app fazem o usuário perder o código copiado ou errar o toque (PagBank, PicPay).</li>
            <li><b>Microinteração "Copia e Cola" (<span id="cnt-copia"></span> menções):</b> Falha em ler códigos Pix e boletos da área de transferência (CAIXA, Inter) destrói a conveniência básica do mobile banking.</li>
            <li><b>Consumo em Segundo Plano / Bateria (<span id="cnt-bateria"></span> menções):</b> Destaque para relatos altamente curtidos (3.475 curtidas no Mercado Pago) de apps drenando bateria em segundo plano.</li>
            <li><b>Densidade &amp; Navegação:</b> Apps de Investimentos/Private (<b>BTG 9,2%</b>, <b>XP 9,1%</b>, <b>Personnalité 8,6%</b>) têm mais que o dobro de reclamações de UI que a média do mercado.</li>
          </ul>
        </div>

        <div class="card">
          <h3 style="margin-top:0;color:var(--purple);">🗺️ Achados de Service Design &amp; Omnichannel</h3>
          <ul style="padding-left:18px;margin-bottom:0;">
            <li><b>A "Parede de IA" no Atendimento:</b> Nos bancos digitais (<b>Sofisa 13,7%</b>, <b>C6 13,5%</b>, <b>Next 13,1%</b>, <b>Agibank 12,7%</b>) e no <b>Daycoval (20,1%)</b>, clientes relatam bloqueios preventivos sem explicação combinados com chatbots que impedem falar com humanos.</li>
            <li><b>Quebra Digital → Agência:</b> Nos tradicionais (<b>Banrisul 13,0%</b>, <b>BRB 12,6%</b>, <b>Bradesco 10,4%</b>, <b>BB 9,4%</b>), erros simples de token/biometria empurram o cliente para a agência física.</li>
            <li><b>Prova de Vida &amp; Inclusão (<span id="cnt-facial"></span> menções):</b> Em apps públicos (<b>CAIXA Tem 43,1%</b> e <b>Novo App CAIXA 46,0%</b> em Acesso/Login), reconhecimento facial e validação de CPF travam milhões de brasileiros na entrada.</li>
            <li><b>Gestão de Fim de Ciclo (Will Bank):</b> Após a liquidação em jan/2026, a ausência de fluxos de contingência para pagar faturas e emitir Informe de IR gerou 87,4% de detratores.</li>
          </ul>
        </div>
      </div>
    </section>

    <section id="crises">
      <span class="sec-tag">Capítulo 6 • Sazonalidade &amp; Crises</span>
      <h2>Radar das Principais Crises de 2026 (com Evidências Reais)</h2>
      <p class="sec-lead">
        Identificamos os meses em que bancos específicos sofreram saltos anômalos simultâneos de volume e detratores, e extraímos os relatos reais publicados naquele exato mês.
      </p>
      <div class="grid-2" id="crises-grid"></div>
    </section>

    <section id="verbatims">
      <span class="sec-tag">Capítulo 7 • Evidências Qualitativas</span>
      <h2>Explorador de Verbatims (Reclamações Mais Curtidas)</h2>
      <p class="sec-lead">
        Filtre as citações reais de maior repercussão em 2026 para usar diretamente como evidência em apresentações, personas ou relatórios de Research.
      </p>

      <div class="card">
        <div class="controls">
          <select id="filtro-verb-banco">
            <option value="TODOS">Todos os Bancos</option>
          </select>
          <input type="text" id="busca-verb-texto" placeholder="Buscar palavra (ex: pix, robo, banner, facial)..." style="min-width:260px;" />
        </div>
        <div class="grid-3" id="lista-verbatims"></div>
      </div>
    </section>

    <section id="recomendacoes">
      <span class="sec-tag">Capítulo 8 • Plano de Ação</span>
      <h2>Recomendações Práticas para Produto, UX, UI &amp; Service Design</h2>
      <div class="grid-2">
        <div class="card">
          <h4 style="margin-top:0;">1. Para UX &amp; UI Designers</h4>
          <ul style="padding-left:18px;margin-bottom:0;">
            <li><b>IA Opcional e Contextual:</b> Nunca fixe assistentes de IA bloqueando fluxos principais; permita ocultar ou desativar nas preferências.</li>
            <li><b>Proteja o Fluxo Crítico (Pix/Boletos):</b> Elimine banners intersticiais na abertura do app e garanta detecção confiável da área de transferência ("Copia e Cola").</li>
            <li><b>Navegação Previsível:</b> Garanta botões claros de retorno à Home em toda subjornada (evitando o "efeito labirinto").</li>
          </ul>
        </div>
        <div class="card">
          <h4 style="margin-top:0;">2. Para Service Designers, PMs &amp; Engenharia</h4>
          <ul style="padding-left:18px;margin-bottom:0;">
            <li><b>Rota de Escape Humana em Crises:</b> Bloqueio de conta ou suspeita de fraude exige transbordo imediato do chatbot para atendimento humano com transparência de prazo.</li>
            <li><b>Migração Gradual com Paridade:</b> Antes de forçar troca de app (como Sicredi X / Novo App CAIXA), valide autenticação e cobertura de recursos em piloto controlado.</li>
            <li><b>Monitoramento Dual (Vitrine + Escritas):</b> Não use só a Vitrine da loja como KPI de saúde — monitore os reviews escritos do iOS e os comentários 1–3★ como sistema de alerta precoce.</li>
          </ul>
        </div>
      </div>
    </section>

    <section id="graficos-png">
      <span class="sec-tag">Anexo • Prontos para Slides</span>
      <h2>Galeria de Gráficos em Alta Resolução (PNG)</h2>
      <p class="sec-lead">
        Todos os gráficos abaixo foram salvos na pasta <code>relatorio/graficos/</code> em 180 DPI para você baixar ou inserir diretamente em apresentações PowerPoint, Google Slides ou PDFs.
      </p>
      <div class="grid-2">
        <div class="png-card">
          <img src="graficos/01_gap_android_vs_ios.png" alt="Gap Android vs iOS" />
          <div class="png-caption"><span>01. Gap Android vs iOS</span><a href="graficos/01_gap_android_vs_ios.png" download>Baixar PNG</a></div>
        </div>
        <div class="png-card">
          <img src="graficos/02_dores_por_segmento.png" alt="Dores por Segmento" />
          <div class="png-caption"><span>02. DNA de Dores por Segmento</span><a href="graficos/02_dores_por_segmento.png" download>Baixar PNG</a></div>
        </div>
        <div class="png-card">
          <img src="graficos/03_heatmap_dores_bancos.png" alt="Mapa de Calor das Dores" />
          <div class="png-caption"><span>03. Mapa de Calor (Top 20 Bancos)</span><a href="graficos/03_heatmap_dores_bancos.png" download>Baixar PNG</a></div>
        </div>
        <div class="png-card">
          <img src="graficos/04_matriz_mercado_volume_nota.png" alt="Matriz Competitiva" />
          <div class="png-caption"><span>04. Matriz Escala vs. Nota (Android)</span><a href="graficos/04_matriz_mercado_volume_nota.png" download>Baixar PNG</a></div>
        </div>
        <div class="png-card">
          <img src="graficos/05_evolucao_crises_2026.png" alt="Evolução Mensal e Crises" />
          <div class="png-caption"><span>05. Linha do Tempo e Crises 2026</span><a href="graficos/05_evolucao_crises_2026.png" download>Baixar PNG</a></div>
        </div>
        <div class="png-card">
          <img src="graficos/06_resposta_vs_nota_android.png" alt="Resposta vs Nota" />
          <div class="png-caption"><span>06. Taxa de Resposta vs. Nota</span><a href="graficos/06_resposta_vs_nota_android.png" download>Baixar PNG</a></div>
        </div>
      </div>
    </section>

  </main>

  <footer>
    Panorama Bancário Brasil 2026 • Gerado automaticamente a partir de 843.038 avaliações públicas da Google Play Store e Apple App Store.
  </footer>

  <script>
    const DADOS = __DATA_JSON__;

    const fmtNum = (n) => (n === null || n === undefined) ? "—" : Number(n).toLocaleString("pt-BR");
    const fmtDec = (n) => (n === null || n === undefined) ? "—" : Number(n).toFixed(2).replace(".", ",");
    const fmtPct = (n) => (n === null || n === undefined) ? "—" : Number(n).toFixed(1).replace(".", ",") + "%";
    const esc = (s) => String(s || "").replace(/[&<>"']/g, m => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[m]));

    const pillClass = (seg) => {
      if (seg.includes("Tradicional")) return "pill-trad";
      if (seg.includes("Digital")) return "pill-dig";
      if (seg.includes("Investimentos")) return "pill-inv";
      return "pill-coop";
    };

    window.addEventListener("scroll", () => {
      const h = document.documentElement;
      const pct = (h.scrollTop / (h.scrollHeight - h.clientHeight)) * 100;
      document.getElementById("progress-bar").style.width = pct + "%";
    });

    const t = DADOS.totais;
    document.getElementById("hero-kpis").innerHTML = `
      <div class="kpi-card"><div class="kpi-label">Avaliações Escritas (2026)</div><div class="kpi-val">${fmtNum(t.total_avaliacoes)}</div><div class="kpi-sub">${fmtNum(t.google_play)} Android • ${fmtNum(t.apple_app_store)} iOS</div></div>
      <div class="kpi-card"><div class="kpi-label">Reclamações Qualitativas</div><div class="kpi-val">${fmtNum(t.total_reclamacoes_texto)}</div><div class="kpi-sub">Notas 1–3★ com texto classificado</div></div>
      <div class="kpi-card"><div class="kpi-label">Aplicativos Analisados</div><div class="kpi-val">${t.qtd_bancos_apps}</div><div class="kpi-sub">28 instituições • 4 segmentos</div></div>
      <div class="kpi-card"><div class="kpi-label">Nota Média Geral Escrita</div><div class="kpi-val">${fmtDec(t.nota_media_geral)} ★</div><div class="kpi-sub">Período: 01/01/2026 a 17/12/2026</div></div>
    `;

    document.getElementById("cnt-ia").textContent = fmtNum(t.sinais_2026.assistente_ia);
    document.getElementById("cnt-copia").textContent = fmtNum(t.sinais_2026.copia_e_cola);
    document.getElementById("cnt-bateria").textContent = fmtNum(t.sinais_2026.segundo_plano_bateria);
    document.getElementById("cnt-facial").textContent = fmtNum(t.sinais_2026.prova_de_vida_facial);

    document.querySelector("#tabela-comp-loja tbody").innerHTML = DADOS.comp_loja.map(r => `
      <tr>
        <td><b>${r.loja === "google_play" ? "Google Play (Android)" : "Apple App Store (iOS)"}</b></td>
        <td class="num">${fmtNum(r.total)}</td>
        <td class="num"><b>${fmtDec(r.nota_media)}</b></td>
        <td class="num">${fmtPct(r.pct_5_total)}</td>
        <td class="num"><b>${fmtPct(r.pct_5_curta)}</b></td>
        <td class="num">${fmtNum(Math.round(r.tam_medio_texto))} chars</td>
        <td class="num">${fmtPct(r.pct_1_2)}</td>
      </tr>
    `).join("");

    let sortCol = "nota_media_apple_app_store";
    let sortAsc = false;

    function renderTabelaBancos() {
      const seg = document.getElementById("filtro-segmento-tabela").value;
      const q = document.getElementById("busca-banco-tabela").value.toLowerCase().trim();
      let lista = DADOS.bancos.filter(b =>
        (seg === "TODOS" || b.segmento === seg) &&
        b.banco_app.toLowerCase().includes(q)
      );
      lista.sort((a, b) => {
        const va = a[sortCol], vb = b[sortCol];
        if (va === null || va === undefined) return 1;
        if (vb === null || vb === undefined) return -1;
        if (typeof va === "string") return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
        return sortAsc ? va - vb : vb - va;
      });
      document.querySelector("#tabela-bancos tbody").innerHTML = lista.map(r => {
        const d = r.delta_nota_ios_menos_android;
        const dCls = d === null ? "" : (d >= 0 ? "delta-pos" : "delta-neg");
        const dTxt = d === null ? "—" : (d > 0 ? "+" + fmtDec(d) : fmtDec(d));
        return `
          <tr>
            <td><b>${esc(r.banco_app)}</b></td>
            <td><span class="pill ${pillClass(r.segmento)}">${esc(r.segmento)}</span></td>
            <td class="num">${fmtNum(r.qtd_google_play)}</td>
            <td class="num"><b>${fmtDec(r.nota_media_google_play)}</b></td>
            <td class="num">${fmtNum(r.qtd_apple_app_store)}</td>
            <td class="num"><b>${fmtDec(r.nota_media_apple_app_store)}</b></td>
            <td class="num" style="color:var(--muted);">${fmtDec(r.nota_vitrine_ios)}</td>
            <td class="num ${dCls}">${dTxt}</td>
            <td class="num">${fmtPct(r.taxa_resposta_google_pct)}</td>
            <td class="num">${fmtNum(r.total_reclamacoes_texto)}</td>
          </tr>
        `;
      }).join("");
    }
    document.querySelectorAll("#tabela-bancos th").forEach(th => {
      th.addEventListener("click", () => {
        const col = th.dataset.col;
        if (sortCol === col) sortAsc = !sortAsc; else { sortCol = col; sortAsc = false; }
        renderTabelaBancos();
      });
    });
    document.getElementById("filtro-segmento-tabela").addEventListener("change", renderTabelaBancos);
    document.getElementById("busca-banco-tabela").addEventListener("input", renderTabelaBancos);
    renderTabelaBancos();

    let chartGapInst = null;
    function renderChartGap() {
      const seg = document.getElementById("filtro-seg-gap").value;
      const lista = DADOS.bancos
        .filter(b => b.nota_media_apple_app_store !== null && b.nota_media_google_play !== null)
        .filter(b => seg === "TODOS" || b.segmento === seg)
        .sort((a, b) => a.nota_media_apple_app_store - b.nota_media_apple_app_store);

      if (chartGapInst) chartGapInst.destroy();
      chartGapInst = new Chart(document.getElementById("chartGap"), {
        type: "bar",
        data: {
          labels: lista.map(b => b.banco_app),
          datasets: [
            { label: "Google Play (Android)", data: lista.map(b => b.nota_media_google_play), backgroundColor: "#2563EB", borderRadius: 4 },
            { label: "Apple App Store (iOS)", data: lista.map(b => b.nota_media_apple_app_store), backgroundColor: "#E11D48", borderRadius: 4 }
          ]
        },
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          scales: { x: { min: 1, max: 5 } }
        }
      });
    }
    document.getElementById("filtro-seg-gap").addEventListener("change", renderChartGap);
    renderChartGap();

    const coresSeg = {
      "Tradicional / Público": "#1E3A8A",
      "Digital / Fintech": "#0EA5E9",
      "Investimentos / Private": "#8B5CF6",
      "Cooperativa": "#10B981"
    };
    new Chart(document.getElementById("chartSegmentos"), {
      type: "bar",
      data: {
        labels: DADOS.categorias_nomes,
        datasets: DADOS.segmentos_dores.map(s => ({
          label: s.segmento,
          data: DADOS.categorias_cols.map(c => s[c]),
          backgroundColor: coresSeg[s.segmento] || "#64748B",
          borderRadius: 4
        }))
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { beginAtZero: true, title: { display: true, text: "% das reclamações (1-3★)" } } }
      }
    });

    const selectRaioX = document.getElementById("select-banco-raiox");
    const bancosOrdenados = [...DADOS.bancos].sort((a, b) => a.banco_app.localeCompare(b.banco_app));
    bancosOrdenados.forEach(b => {
      const opt = document.createElement("option");
      opt.value = b.banco_app;
      opt.textContent = `${b.banco_app} (${b.segmento})`;
      selectRaioX.appendChild(opt);
    });
    selectRaioX.value = "Banco Itaú";

    let chartRaioXDoresInst = null, chartRaioXMensalInst = null;
    function renderRaioX() {
      const nome = selectRaioX.value;
      const b = DADOS.bancos.find(x => x.banco_app === nome);
      if (!b) return;

      document.getElementById("raiox-kpis").innerHTML = `
        <div class="mini-kpi"><span>Segmento</span><strong>${esc(b.segmento)}</strong></div>
        <div class="mini-kpi"><span>Android (Escrita / Vitrine)</span><strong>${fmtDec(b.nota_media_google_play)}★ / ${fmtDec(b.nota_vitrine_gp)}★</strong></div>
        <div class="mini-kpi"><span>iOS (Escrita / Vitrine)</span><strong>${fmtDec(b.nota_media_apple_app_store)}★ / ${fmtDec(b.nota_vitrine_ios)}★</strong></div>
        <div class="mini-kpi"><span>Resp. Google Play</span><strong>${fmtPct(b.taxa_resposta_google_pct)}</strong></div>
        <div class="mini-kpi"><span>Reclamações (1-3★)</span><strong>${fmtNum(b.total_reclamacoes_texto)}</strong></div>
      `;

      const segRef = DADOS.segmentos_dores.find(s => s.segmento === b.segmento);
      if (chartRaioXDoresInst) chartRaioXDoresInst.destroy();
      chartRaioXDoresInst = new Chart(document.getElementById("chartRaioXDores"), {
        type: "bar",
        data: {
          labels: DADOS.categorias_nomes,
          datasets: [
            { label: b.banco_app, data: DADOS.categorias_cols.map(c => b[c] || 0), backgroundColor: "#1D4ED8", borderRadius: 4 },
            { label: `Média ${b.segmento}`, data: DADOS.categorias_cols.map(c => segRef ? segRef[c] : 0), backgroundColor: "#CBD5E1", borderRadius: 4 }
          ]
        },
        options: { indexAxis: "y", responsive: true, maintainAspectRatio: false }
      });

      const meses = [...new Set(DADOS.mensal.map(m => m.ano_mes))].sort();
      const mapGP = Object.fromEntries(DADOS.mensal.filter(m => m.banco_app === nome && m.loja === "google_play").map(m => [m.ano_mes, m.pct_detratores]));
      const mapIOS = Object.fromEntries(DADOS.mensal.filter(m => m.banco_app === nome && m.loja === "apple_app_store").map(m => [m.ano_mes, m.pct_detratores]));

      if (chartRaioXMensalInst) chartRaioXMensalInst.destroy();
      chartRaioXMensalInst = new Chart(document.getElementById("chartRaioXMensal"), {
        type: "line",
        data: {
          labels: meses,
          datasets: [
            { label: "Detratores Android (%)", data: meses.map(m => mapGP[m] ?? null), borderColor: "#2563EB", backgroundColor: "#2563EB", tension: 0.25 },
            { label: "Detratores iOS (%)", data: meses.map(m => mapIOS[m] ?? null), borderColor: "#E11D48", backgroundColor: "#E11D48", tension: 0.25 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: { y: { beginAtZero: true, max: 100 } }
        }
      });

      const vBanco = DADOS.verbatims.filter(v => v.banco_app === nome).slice(0, 6);
      document.getElementById("raiox-verbatims").innerHTML = vBanco.map(v => `
        <div class="verb-card">
          <div class="verb-meta">
            <span><b>${v.loja === "google_play" ? "Android" : "iOS"}</b> • ${esc(String(v.data_avaliacao).slice(0,10))}</span>
            <span>★ ${v.nota} • 👍 ${fmtNum(v.curtidas)}</span>
          </div>
          <div class="verb-text">"${esc(v.texto_completo)}"</div>
          <div class="verb-tags">${esc(v.categorias_encontradas)}</div>
        </div>
      `).join("");
    }
    selectRaioX.addEventListener("change", renderRaioX);
    renderRaioX();

    document.getElementById("crises-grid").innerHTML = DADOS.crises_detalhes.map(c => `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <h3 style="margin:0;">${esc(c.banco_app)} <span style="font-weight:400;color:var(--muted);font-size:0.9rem;">(${c.loja} • ${c.ano_mes})</span></h3>
          <span class="pill" style="background:var(--danger-soft);color:var(--danger);">${fmtPct(c.pct_detratores)} detratores</span>
        </div>
        <p style="margin:8px 0 12px;color:var(--muted);font-size:0.9rem;">
          <b>${esc(c.descricao)}</b> — Volume no mês: <b>${fmtNum(c.qtd_mes)}</b> | Nota média no mês: <b>${fmtDec(c.nota_mes)}★</b>
        </p>
        ${c.exemplos.map(ex => `<div style="background:var(--surface-alt);padding:10px 12px;border-radius:8px;font-size:0.84rem;margin-bottom:8px;font-style:italic;">"${esc(ex)}"</div>`).join("")}
      </div>
    `).join("");

    const selVerbBanco = document.getElementById("filtro-verb-banco");
    bancosOrdenados.forEach(b => {
      const opt = document.createElement("option");
      opt.value = b.banco_app;
      opt.textContent = b.banco_app;
      selVerbBanco.appendChild(opt);
    });

    function renderVerbatims() {
      const b = selVerbBanco.value;
      const q = document.getElementById("busca-verb-texto").value.toLowerCase().trim();
      const lista = DADOS.verbatims
        .filter(v => (b === "TODOS" || v.banco_app === b) && (v.texto_completo.toLowerCase().includes(q) || v.categorias_encontradas.toLowerCase().includes(q)))
        .sort((a, z) => z.curtidas - a.curtidas)
        .slice(0, 18);

      document.getElementById("lista-verbatims").innerHTML = lista.map(v => `
        <div class="verb-card">
          <div class="verb-meta">
            <span><b>${esc(v.banco_app)}</b> (${v.loja === "google_play" ? "Android" : "iOS"})</span>
            <span>★ ${v.nota} • 👍 ${fmtNum(v.curtidas)}</span>
          </div>
          <div class="verb-text">"${esc(v.texto_completo)}"</div>
          <div class="verb-tags">${esc(v.categorias_encontradas)}</div>
        </div>
      `).join("");
    }
    selVerbBanco.addEventListener("change", renderVerbatims);
    document.getElementById("busca-verb-texto").addEventListener("input", renderVerbatims);
    renderVerbatims();
  </script>
</body>
</html>
"""

html_final = HTML_TEMPLATE.replace("__DATA_JSON__", json_str)
arq_html = os.path.join(PASTA_RELATORIO, "index.html")
with open(arq_html, "w", encoding="utf-8") as f:
    f.write(html_final)

print("\n" + "=" * 68)
print("TUDO ATUALIZADO E PRONTO!")
print("=" * 68)
print(f"1) 6 Gráficos PNG: {PASTA_GRAFICOS}/")
print(f"2) Relatório Interativo HTML: {arq_html}")
print("\nComportamento real de texto por loja (2026):")
print(comp_loja.to_string(index=False))