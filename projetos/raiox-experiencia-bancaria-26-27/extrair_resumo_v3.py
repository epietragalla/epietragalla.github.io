import re
import pandas as pd

print("1. Lendo bases locais já coletadas...")
df_master = pd.read_csv("base_master_bcb_juros_android_ios.csv")
df_and = pd.read_csv("reviews_playstore_raw.csv")
df_ios_raw = pd.read_csv("reviews_appstore_raw.csv")

# Tabela iOS completa (4 disciplinas + SCR/CCS)
cols_ios = [
    c for c in [
        "Banco",
        "Razao_SCR_CCS_%",
        "Amostra_Reviews_iOS",
        "Pct_Negativos_iOS_1a3_%",
        "UX_Design_Bugs_iOS_%",
        "Service_Design_Atendimento_iOS_%",
        "UX_Writing_Clareza_iOS_%",
        "Seguranca_Fraude_iOS_%",
    ] if c in df_master.columns
]

print("\n=== TABELA iOS COMPLETA (4 DISCIPLINAS) + SCR/CCS ===")
print(df_master[cols_ios].round(2).to_string(index=False))

# Janela temporal dos reviews (Android vs iOS)
df_and["dt"] = pd.to_datetime(df_and["at"], errors="coerce", utc=True).dt.tz_localize(None)
df_ios_raw["dt"] = pd.to_datetime(df_ios_raw["at"], errors="coerce", utc=True).dt.tz_localize(None)

jan_and = df_and.groupby("Banco")["dt"].agg(["min", "max", "count"]).reset_index()
jan_ios = df_ios_raw.groupby("Banco")["dt"].agg(["min", "max", "count"]).reset_index()

janelas = jan_and.merge(jan_ios, on="Banco", how="left", suffixes=("_Android", "_iOS"))
for col in ["min_Android", "max_Android", "min_iOS", "max_iOS"]:
    janelas[col] = janelas[col].dt.strftime("%Y-%m-%d")

print("\n=== JANELA TEMPORAL DOS REVIEWS COLETADOS ===")
print(janelas.to_string(index=False))

# Seleção de citações reais representativas (1-2 estrelas, texto limpo entre 70 e 220 caracteres)
CATEGORIAS = {
    "UX_Design_Bugs": ("Caixa", "iOS", r"\b(?:bug|trava|erro|biometria|facial|login|atualiza|abre|fecha)\b"),
    "Service_Design_SAC": ("C6 Bank", "Android", r"\b(?:atendimento|suporte|chat|robô|humano|bloque|estorno|demora)\b"),
    "UX_Writing_Clareza": ("PicPay", "Android", r"\b(?:fatura|juros|taxa|cobrança|cobrou|confus|explica|limite|parcela)\b"),
    "UX_Writing_Nubank": ("Nubank", "Android", r"\b(?:bloque|aviso|explica|fatura|limite|juros|suporte|mensagem)\b"),
    "Seguranca_Fraude": ("Bradesco", "Android", r"\b(?:golpe|fraude|desconhec|invasão|invad|segurança|clon)\b"),
}

def limpar_texto(txt):
    t = re.sub(r"\s+", " ", str(txt)).strip()
    # Mascara eventuais números longos (CPF/telefone/conta) por segurança
    t = re.sub(r"\b\d{5,}\b", "[***]", t)
    return t

print("\n=== CITAÇÕES REAIS REPRESENTATIVAS (1–2 ESTRELAS) ===")
for tema, (banco, loja, pat) in CATEGORIAS.items():
    base = df_ios_raw if loja == "iOS" else df_and
    sub = base[(base["Banco"] == banco) & (base["score"] <= 2)].copy()
    if loja == "iOS":
        sub["full"] = sub["title"].astype(str) + ": " + sub["content"].astype(str)
    else:
        sub["full"] = sub["content"].astype(str)

    sub["clean"] = sub["full"].apply(limpar_texto)
    sub["len"] = sub["clean"].str.len()
    cand = sub[
        sub["clean"].str.lower().str.contains(pat, regex=True, na=False)
        & (sub["len"] >= 70)
        & (sub["len"] <= 220)
    ]
    if cand.empty:
        cand = sub[(sub["len"] >= 60) & (sub["len"] <= 240)]

    if not cand.empty:
        if "thumbsUpCount" in cand.columns:
            cand = cand.sort_values("thumbsUpCount", ascending=False)
        ex = cand.iloc[0]
        print(f"- [{tema}] {banco} ({loja}, {ex['score']}★): \"{ex['clean']}\"")