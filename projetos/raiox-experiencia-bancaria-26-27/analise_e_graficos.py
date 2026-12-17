import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns

sns.set_theme(style="whitegrid")
plt.rcParams["figure.dpi"] = 120

# 1. Carrega a base limpa gerada pelo analise_completa_bcb.py (ou gera a partir do raw)
try:
    df_foco = pd.read_csv("serie_historica_foco.csv", low_memory=False)
except FileNotFoundError:
    raise SystemExit("Execute primeiro 'python analise_completa_bcb.py' para gerar 'serie_historica_foco.csv'.")

col_indice = "Índice"
col_clientes = next((c for c in df_foco.columns if "total de clientes" in c.lower()), None)

df_foco[col_indice] = pd.to_numeric(df_foco[col_indice], errors="coerce")
df_foco[col_clientes] = pd.to_numeric(df_foco[col_clientes], errors="coerce")

# Ordena períodos cronologicamente e isola o período pós-mudança metodológica (2024-T2+)
ordem_periodos = sorted(df_foco["Periodo"].unique())
periodos_comparaveis = [p for p in ordem_periodos if p >= "2024-T2"]

df_comp_serie = df_foco[df_foco["Periodo"].isin(periodos_comparaveis)].copy()
df_comp_serie["Periodo"] = pd.Categorical(df_comp_serie["Periodo"], categories=periodos_comparaveis, ordered=True)

# ---------------------------------------------------------
# GRÁFICO 1: Evolução Ponderada por Clientes (2024-T2 a 2026-T3)
# ---------------------------------------------------------
df_valid = df_comp_serie.dropna(subset=[col_indice, col_clientes]).copy()
df_valid["prod_ponderado"] = df_valid[col_indice] * df_valid[col_clientes]

evolucao_modelo = (
    df_valid.groupby(["Periodo", "Modelo"], observed=True)
    .agg(
        soma_prod=("prod_ponderado", "sum"),
        soma_clientes=(col_clientes, "sum"),
        media_simples=(col_indice, "mean"),
    )
    .reset_index()
)
evolucao_modelo["indice_ponderado"] = evolucao_modelo["soma_prod"] / evolucao_modelo["soma_clientes"]

cores = {"Tradicional": "#2563eb", "Digital / Fintech": "#ea580c", "Cooperativa": "#16a34a"}

plt.figure(figsize=(12, 6))
sns.lineplot(
    data=evolucao_modelo,
    x="Periodo",
    y="indice_ponderado",
    hue="Modelo",
    palette=cores,
    marker="o",
    linewidth=2.5,
    markersize=7,
)
plt.title(
    "Evolução do Índice de Reclamações (Média Ponderada por Clientes) — 2024-T2 a 2026-T3",
    fontsize=13,
    fontweight="bold",
    pad=15,
)
plt.ylabel("Índice médio ponderado (Procedentes / milhão de clientes)")
plt.xlabel("Trimestre (série comparável pós-adoção de amostragem EEP pelo BCB)")
plt.xticks(rotation=30)
plt.legend(title="Modelo de Negócio")
plt.tight_layout()
plt.savefig("grafico_1_tradicionais_vs_digitais.png")
plt.close()

# ---------------------------------------------------------
# GRÁFICO 2: Ranking do Último Trimestre (2026-T3)
# ---------------------------------------------------------
df_2026_t3 = (
    df_foco[(df_foco["Periodo"] == "2026-T3") & (df_foco[col_indice].notna())]
    .sort_values(col_indice, ascending=True)
    .drop_duplicates(subset=["Banco"], keep="last")
)

plt.figure(figsize=(12, 6.5))
ax = sns.barplot(
    data=df_2026_t3,
    x=col_indice,
    y="Banco",
    hue="Modelo",
    dodge=False,
    palette=cores,
)
for p in ax.patches:
    w = p.get_width()
    if w > 0:
        ax.text(w + 0.7, p.get_y() + p.get_height() / 2, f"{w:.2f}".replace(".", ","), va="center", fontsize=9)

plt.xlim(0, df_2026_t3[col_indice].max() * 1.12)
plt.title("Índice de Reclamações no 3º Trimestre de 2026 (Instituições com Cálculo Oficial)", fontsize=13, fontweight="bold", pad=15)
plt.xlabel("Índice (Reclamações procedentes por milhão de clientes)\n*Nota: Sicredi teve < 30 procedentes na amostra e não recebe índice oficial no BCB.")
plt.ylabel("")
plt.legend(title="Modelo de Negócio", loc="lower right")
plt.tight_layout()
plt.savefig("grafico_2_top_instituicoes_2026.png")
plt.close()

# ---------------------------------------------------------
# GRÁFICO 3: Comparativo de Variação Anual (2025-T3 vs 2026-T3)
# ---------------------------------------------------------
df_var = df_foco[df_foco["Periodo"].isin(["2025-T3", "2026-T3"])].copy()
pivot_comp = df_var.pivot_table(index="Banco", columns="Periodo", values=col_indice, aggfunc="mean")

pivot_comp["Variacao_pct"] = ((pivot_comp["2026-T3"] - pivot_comp["2025-T3"]) / pivot_comp["2025-T3"]) * 100
pivot_comp = pivot_comp.dropna(subset=["Variacao_pct"]).sort_values("Variacao_pct")

plt.figure(figsize=(12, 6.5))
bar_colors = ["#16a34a" if v < 0 else "#dc2626" for v in pivot_comp["Variacao_pct"]]
bars = plt.barh(pivot_comp.index, pivot_comp["Variacao_pct"], color=bar_colors)
plt.axvline(0, color="black", linewidth=1)

for bar, v in zip(bars, pivot_comp["Variacao_pct"]):
    offset = -1.5 if v < 0 else 1.5
    ha = "right" if v < 0 else "left"
    plt.text(v + offset, bar.get_y() + bar.get_height() / 2, f"{v:+.1f}%".replace(".", ","), va="center", ha=ha, fontsize=9)

plt.xlim(pivot_comp["Variacao_pct"].min() * 1.15, pivot_comp["Variacao_pct"].max() * 1.25)
plt.title("Variação Anual do Índice de Reclamações: 2025-T3 vs. 2026-T3 (%)", fontsize=13, fontweight="bold", pad=15)
plt.xlabel("Variação % (Verde = Redução de reclamações / Vermelho = Aumento)")
plt.tight_layout()
plt.savefig("grafico_3_variacao_anual.png")
plt.close()

print("Gráficos atualizados gerados com sucesso:")
print(" - grafico_1_tradicionais_vs_digitais.png")
print(" - grafico_2_top_instituicoes_2026.png")
print(" - grafico_3_variacao_anual.png")