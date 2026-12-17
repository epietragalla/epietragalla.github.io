import os
import glob
import zipfile
import pandas as pd

PASTA_DADOS = "dados_consumidor"
os.makedirs(PASTA_DADOS, exist_ok=True)


def ler_csv_consumidor(caminho):
    for enc in ("utf-8-sig", "utf-8", "latin1", "cp1252"):
        for sep in (";", ","):
            try:
                df = pd.read_csv(caminho, sep=sep, encoding=enc, low_memory=False)
                if len(df.columns) > 5:
                    return df
            except Exception:
                continue
    return None


# Descompacta automaticamente se você tiver baixado arquivos .zip para dados_consumidor/
for arq_zip in glob.glob(os.path.join(PASTA_DADOS, "*.zip")):
    with zipfile.ZipFile(arq_zip, "r") as zf:
        for member in zf.namelist():
            if member.lower().endswith(".csv"):
                zf.extract(member, PASTA_DADOS)

arquivos_locais = sorted(glob.glob(os.path.join(PASTA_DADOS, "*.csv")))

if not arquivos_locais:
    print(
        f"Nenhum CSV encontrado em '{PASTA_DADOS}/'.\n"
        "1. Acesse https://www.consumidor.gov.br/pages/dadosabertos/externo\n"
        "2. Baixe os CSVs (ou ZIPs) de Julho, Agosto e Setembro de 2026\n"
        f"3. Salve em '{PASTA_DADOS}/' e rode novamente: python coleta_consumidor_gov.py"
    )
    raise SystemExit()

print(f"Lendo {len(arquivos_locais)} arquivo(s) de '{PASTA_DADOS}/'...")
dfs = []
for arq in arquivos_locais:
    temp = ler_csv_consumidor(arq)
    if temp is not None:
        temp.columns = [c.strip() for c in temp.columns]
        dfs.append(temp)
        print(f"  - {os.path.basename(arq)}: {len(temp):,} linhas")

df_cg = pd.concat(dfs, ignore_index=True)

# Garante recorte exato 2026-T3 se houver coluna de Data Finalização
col_data = next((c for c in df_cg.columns if "data finaliza" in c.lower()), None)
if col_data:
    dt = pd.to_datetime(df_cg[col_data], dayfirst=True, errors="coerce")
    print(f"  Janela encontrada: {dt.min().date()} até {dt.max().date()}")
    mask_t3 = (dt >= "2026-07-01") & (dt <= "2026-09-30")
    if mask_t3.sum() > 0:
        df_cg = df_cg[mask_t3].copy()
        print(f"  Recorte 2026-T3 aplicado: {len(df_cg):,} linhas.")

# Filtra segmento bancário/financeiro
col_seg = next((c for c in df_cg.columns if "segmento" in c.lower()), None)
if col_seg:
    df_cg = df_cg[df_cg[col_seg].astype(str).str.contains("Banco|Financeir|Cart|Pagamento", case=False, na=False)].copy()

mapa_cg = {
    "ITAU": "Itaú",
    "ITAÚ": "Itaú",
    "BRADESCO": "Bradesco",
    "BANCO DO BRASIL": "Banco do Brasil",
    "CAIXA ECONOMICA": "Caixa",
    "CAIXA ECONÔMICA": "Caixa",
    "SANTANDER": "Santander",
    "NUBANK": "Nubank",
    "C6 BANK": "C6 Bank",
    "BANCO INTER": "Inter",
    "INTER": "Inter",
    "PICPAY": "PicPay",
    "MERCADO PAGO": "Mercado Pago",
    "PAGBANK": "PagBank",
    "PAGSEGURO": "PagBank",
    "NEON": "Neon",
    "SICOOB": "Sicoob",
    "SICREDI": "Sicredi",
}

def mapear_cg(nome):
    n = str(nome).upper()
    for chave, padrao in mapa_cg.items():
        if chave in n:
            return padrao
    return None

col_empresa = next((c for c in df_cg.columns if "nome fantasia" in c.lower()), "Nome Fantasia")
df_cg["Banco"] = df_cg[col_empresa].apply(mapear_cg)
df_foco = df_cg[df_cg["Banco"].notna()].copy()

col_tempo = next((c for c in df_foco.columns if "tempo resposta" in c.lower()), "Tempo Resposta")
col_nota = next((c for c in df_foco.columns if "nota do consumidor" in c.lower()), "Nota do Consumidor")
col_aval = next((c for c in df_foco.columns if "avalia" in c.lower()), "Avaliação Reclamação")

df_foco[col_tempo] = pd.to_numeric(df_foco[col_tempo], errors="coerce")
df_foco[col_nota] = pd.to_numeric(df_foco[col_nota], errors="coerce")
df_foco["Resolvida_Flag"] = df_foco[col_aval].astype(str).str.strip().str.lower().eq("resolvida")
df_foco["Avaliada_Flag"] = df_foco[col_aval].astype(str).str.strip().str.lower().isin(["resolvida", "não resolvida", "nao resolvida"])

resumo_cg = (
    df_foco.groupby("Banco")
    .agg(
        Total_Reclamacoes_CG=("Banco", "count"),
        Avaliadas_CG=("Avaliada_Flag", "sum"),
        Resolvidas_CG=("Resolvida_Flag", "sum"),
        Tempo_Medio_Resposta_Dias=(col_tempo, "mean"),
        Nota_Media_CG=(col_nota, "mean"),
    )
    .reset_index()
)
resumo_cg["Indice_Solucao_%"] = (resumo_cg["Resolvidas_CG"] / resumo_cg["Avaliadas_CG"]) * 100

col_prob = next((c for c in df_foco.columns if c.lower() == "grupo problema"), None) or next((c for c in df_foco.columns if "problema" in c.lower()), "Problema")
heatmap = df_foco.groupby(["Banco", col_prob]).size().reset_index(name="Qtd")
heatmap["Pct_no_Banco_%"] = heatmap.groupby("Banco")["Qtd"].transform(lambda x: (x / x.sum()) * 100)
heatmap.to_csv("heatmap_problemas_consumidor.csv", index=False, encoding="utf-8-sig")

df_raiox = pd.read_csv("raiox_2026_t3_final.csv")
df_final = df_raiox.merge(resumo_cg, on="Banco", how="left")
df_final["CG_por_Milhao_Clientes"] = df_final["Total_Reclamacoes_CG"] / df_final["Clientes_Milhoes"]

cols_exibir = [
    "Banco",
    "Índice",
    "Taxa_Procedencia_%",
    "Total_Reclamacoes_CG",
    "CG_por_Milhao_Clientes",
    "Indice_Solucao_%",
    "Tempo_Medio_Resposta_Dias",
    "Nota_Media_CG",
]
print("\n=== CRUZAMENTO: BCB (2026-T3) x CONSUMIDOR.GOV.BR ===")
print(df_final[cols_exibir].round(2).to_string(index=False))

df_final.to_csv("cruzamento_bcb_consumidor.csv", index=False, encoding="utf-8-sig")
print("\nSalvos: cruzamento_bcb_consumidor.csv e heatmap_problemas_consumidor.csv")