import requests
import pandas as pd

URL = "https://olinda.bcb.gov.br/olinda/servico/taxaJuros/versao/v2/odata/TaxasJurosDiariaPorInicioPeriodo?$top=10000&$format=json"

print("1. Baixando taxas de juros atuais da API Olinda (BCB)...")
resp = requests.get(URL, timeout=60)
resp.raise_for_status()
dados = resp.json().get("value", [])

df_juros = pd.DataFrame(dados)
print(f"   Registros baixados: {len(df_juros):,}")

# Garante apenas o período mais recente caso a API retorne mais de uma janela
if "InicioPeriodo" in df_juros.columns:
    ultima_data = df_juros["InicioPeriodo"].max()
    fim_data = df_juros.loc[df_juros["InicioPeriodo"] == ultima_data, "FimPeriodo"].max()
    df_juros = df_juros[df_juros["InicioPeriodo"] == ultima_data].copy()
    print(f"   Período de referência: {ultima_data} a {fim_data}")

mapa_bancos = {
    "ITAU": "Itaú",
    "ITAÚ": "Itaú",
    "BRADESCO": "Bradesco",
    "BCO DO BRASIL": "Banco do Brasil",
    "BANCO DO BRASIL": "Banco do Brasil",
    "CAIXA ECONOMICA": "Caixa",
    "SANTANDER": "Santander",
    "NU FINANCEIRA": "Nubank",
    "NU PAGAMENTOS": "Nubank",
    "BCO C6": "C6 Bank",
    "BANCO C6": "C6 Bank",
    "BANCO INTER": "Inter",
    "BCO INTER": "Inter",
    "PICPAY": "PicPay",
    "MERCADO PAGO": "Mercado Pago",
    "MERCADOPAGO": "Mercado Pago",
    "PAGBANK": "PagBank",
    "PAGSEGURO": "PagBank",
    "NEON": "Neon",
    "SICOOB": "Sicoob",
    "SICREDI": "Sicredi",
}

def identificar_banco(nome):
    n = str(nome).upper()
    for chave, padrao in mapa_bancos.items():
        if chave in n:
            return padrao
    return None

df_juros["Banco"] = df_juros["InstituicaoFinanceira"].apply(identificar_banco)
df_pf = df_juros[
    (df_juros["Banco"].notna())
    & (df_juros["Segmento"].str.contains("PESSOA FÍSICA", case=False, na=False))
].copy()

print("   Modalidades PF encontradas:", sorted(df_pf["Modalidade"].unique()))

modalidades_alvo = {
    "rotativo total": "Rotativo_Ano_%",
    "crédito pessoal não consignado": "Credito_Pessoal_Ano_%",
    "consignado inss": "Consignado_INSS_Ano_%",
    "cheque especial": "Cheque_Especial_Ano_%",
}

df_pf["Mod_Padrao"] = None
for termo, col_nome in modalidades_alvo.items():
    mask = df_pf["Modalidade"].str.contains(termo, case=False, na=False)
    df_pf.loc[mask, "Mod_Padrao"] = col_nome

df_pivot = (
    df_pf[df_pf["Mod_Padrao"].notna()]
    .pivot_table(index="Banco", columns="Mod_Padrao", values="TaxaJurosAoAno", aggfunc="mean")
    .reset_index()
)

df_raiox = pd.read_csv("raiox_2026_t3_final.csv")
df_cruzado = df_raiox.merge(df_pivot, on="Banco", how="left")

cols_show = ["Banco", "Índice", "Taxa_Procedencia_%", "Respondidas_por_Milhao"] + [
    c for c in ["Rotativo_Ano_%", "Cheque_Especial_Ano_%", "Credito_Pessoal_Ano_%", "Consignado_INSS_Ano_%"]
    if c in df_cruzado.columns
]

print("\n=== CRUZAMENTO: RECLAMAÇÕES BCB (2026-T3) x TAXAS DE JUROS ANUAIS (%) ===")
print(df_cruzado[cols_show].round(2).to_string(index=False))

df_cruzado.to_csv("cruzamento_bcb_juros.csv", index=False, encoding="utf-8-sig")
print("\nArquivo salvo: cruzamento_bcb_juros.csv")