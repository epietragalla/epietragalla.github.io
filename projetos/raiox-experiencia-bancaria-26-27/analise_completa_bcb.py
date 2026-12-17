import pandas as pd

# 1. Carrega a base consolidada (já salva com decimais padrão '.' pelo baixar_serie_bcb.py)
df = pd.read_csv("ranking_bcb_2024_2026.csv", low_memory=False)
df.columns = [c.strip().replace("  ", " ") for c in df.columns]

# 2. Localiza colunas relevantes (tratando travessão '–' no nome da coluna de clientes)
col_indice = "Índice"
col_proc = "Quantidade de reclamações procedentes"
col_proc_extrap = "Quantidade de reclamações procedentes extrapoladas"
col_analisadas = "Quantidade total de reclamações analisadas"
col_respondidas = "Quantidade total de reclamações respondidas"
col_clientes = next((c for c in df.columns if "total de clientes" in c.lower()), None)
col_ccs = next((c for c in df.columns if c.lower().endswith("ccs")), None)
col_scr = next((c for c in df.columns if c.lower().endswith("scr")), None)

def to_numeric_safe(serie):
    """Converte para float sem multiplicar valores que já usam '.' como decimal."""
    if pd.api.types.is_numeric_dtype(serie):
        return pd.to_numeric(serie, errors="coerce")
    s = serie.astype(str).str.strip()
    # Só remove '.' de milhar se a string também tiver ',' decimal (formato BR)
    mask_br = s.str.contains(",", na=False)
    s.loc[mask_br] = (
        s.loc[mask_br]
        .str.replace(".", "", regex=False)
        .str.replace(",", ".", regex=False)
    )
    return pd.to_numeric(s, errors="coerce")

for col in [col_indice, col_proc, col_proc_extrap, col_analisadas, col_respondidas, col_clientes, col_ccs, col_scr]:
    if col and col in df.columns:
        df[col] = to_numeric_safe(df[col])

# 3. Mapeamento EXATO dos conglomerados oficiais do BCB (2024–2026)
mapa_exato = {
    "ITAU (conglomerado)": ("Itaú", "Tradicional"),
    "BRADESCO (conglomerado)": ("Bradesco", "Tradicional"),
    "BB (conglomerado)": ("Banco do Brasil", "Tradicional"),
    "CAIXA ECONÔMICA FEDERAL (conglomerado)": ("Caixa", "Tradicional"),
    "SANTANDER (conglomerado)": ("Santander", "Tradicional"),
    "NUBANK (conglomerado)": ("Nubank", "Digital / Fintech"),
    "NU PAGAMENTOS (conglomerado)": ("Nubank", "Digital / Fintech"),
    "C6 BANK (conglomerado)": ("C6 Bank", "Digital / Fintech"),
    "BANCO C6 (conglomerado)": ("C6 Bank", "Digital / Fintech"),
    "INTER (conglomerado)": ("Inter", "Digital / Fintech"),
    "PICPAY (conglomerado)": ("PicPay", "Digital / Fintech"),
    "MERCADO PAGO (conglomerado)": ("Mercado Pago", "Digital / Fintech"),
    "MERCADO PAGO IP (conglomerado)": ("Mercado Pago", "Digital / Fintech"),
    "PAGBANK-PAGSEGURO (conglomerado)": ("PagBank", "Digital / Fintech"),
    "PAGSEGURO (conglomerado)": ("PagBank", "Digital / Fintech"),
    "NEON (conglomerado)": ("Neon", "Digital / Fintech"),
    "NEON PAGAMENTOS IP (conglomerado)": ("Neon", "Digital / Fintech"),
    "BANCO SICOOB (conglomerado)": ("Sicoob", "Cooperativa"),
    "SICREDI (conglomerado)": ("Sicredi", "Cooperativa"),
    "BCO COOPERATIVO SICREDI (conglomerado)": ("Sicredi", "Cooperativa"),
}

df["Instituicao_norm"] = df["Instituição financeira"].astype(str).str.strip()
df["Banco"] = df["Instituicao_norm"].map(lambda x: mapa_exato.get(x, (None, None))[0])
df["Modelo"] = df["Instituicao_norm"].map(lambda x: mapa_exato.get(x, (None, None))[1])

df_foco = df[df["Banco"].notna()].copy()

# 4. Raio-X 2026-T3 + Variação Anual (2025-T3 -> 2026-T3)
df_25_t3 = (
    df_foco[df_foco["Periodo"] == "2025-T3"][["Banco", col_indice]]
    .rename(columns={col_indice: "Indice_2025_T3"})
)

df_t3 = df_foco[df_foco["Periodo"] == "2026-T3"].copy()
df_t3 = df_t3.merge(df_25_t3, on="Banco", how="left")

df_t3["Clientes_Milhoes"] = df_t3[col_clientes] / 1_000_000
df_t3["Taxa_Procedencia_%"] = (df_t3[col_proc] / df_t3[col_analisadas]) * 100
df_t3["Respondidas_por_Milhao"] = df_t3[col_respondidas] / df_t3["Clientes_Milhoes"]
df_t3["Razao_SCR_CCS_%"] = (df_t3[col_scr] / df_t3[col_ccs]) * 100
df_t3["Variacao_Anual_%"] = ((df_t3[col_indice] - df_t3["Indice_2025_T3"]) / df_t3["Indice_2025_T3"]) * 100

df_t3 = df_t3.sort_values(col_indice, ascending=False, na_position="last")

cols_exibir = [
    "Banco",
    "Modelo",
    col_indice,
    "Clientes_Milhoes",
    col_respondidas,
    "Respondidas_por_Milhao",
    col_proc,
    col_analisadas,
    "Taxa_Procedencia_%",
    "Razao_SCR_CCS_%",
    "Variacao_Anual_%",
]

print("=== RAIO-X COMPLETO CORRIGIDO: 2026-T3 ===")
print(df_t3[cols_exibir].round(2).to_string(index=False))

df_t3.to_csv("raiox_2026_t3_final.csv", index=False, encoding="utf-8-sig")
df_foco.to_csv("serie_historica_foco.csv", index=False, encoding="utf-8-sig")
print("\nArquivos salvos: raiox_2026_t3_final.csv e serie_historica_foco.csv")