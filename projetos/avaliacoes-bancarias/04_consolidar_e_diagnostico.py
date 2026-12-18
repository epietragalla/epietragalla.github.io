import glob
import os
import pandas as pd

PASTA_GOOGLE = "dados_brutos/google_play"
PASTA_APPLE_RSS = "dados_brutos/apple_app_store"
PASTA_APPLE_PROF = "dados_brutos/apple_app_store_profundo"
PASTA_SAIDA = "dados_consolidados"

os.makedirs(PASTA_SAIDA, exist_ok=True)

# Mapa oficial de Segmento e Instituição por termo_busca
MAPA_SEGMENTOS = {
    # Tradicionais e Públicos
    "Banco do Brasil": ("Banco do Brasil", "Tradicional / Público"),
    "CAIXA": ("Caixa Econômica Federal", "Tradicional / Público"),
    "Novo App CAIXA": ("Caixa Econômica Federal", "Tradicional / Público"),
    "CAIXA Tem": ("Caixa Econômica Federal", "Tradicional / Público"),
    "Banco Itaú": ("Itaú Unibanco", "Tradicional / Público"),
    "Itaú Personnalité": ("Itaú Unibanco", "Tradicional / Público"),
    "Banco Bradesco": ("Bradesco", "Tradicional / Público"),
    "Santander Brasil": ("Santander", "Tradicional / Público"),
    "Banrisul": ("Banrisul", "Tradicional / Público"),
    "BRB Banco de Brasília": ("BRB", "Tradicional / Público"),
    # Digitais, Fintechs e Crédito
    "Nubank": ("Nubank", "Digital / Fintech"),
    "Banco Inter": ("Inter", "Digital / Fintech"),
    "C6 Bank": ("C6 Bank", "Digital / Fintech"),
    "PicPay": ("PicPay", "Digital / Fintech"),
    "Mercado Pago": ("Mercado Pago", "Digital / Fintech"),
    "PagBank": ("PagBank", "Digital / Fintech"),
    "Neon": ("Neon", "Digital / Fintech"),
    "Next": ("Bradesco (Next)", "Digital / Fintech"),
    "Will Bank": ("Will Bank", "Digital / Fintech"),
    "Banco Pan": ("Banco Pan", "Digital / Fintech"),
    "banco BV": ("Banco BV", "Digital / Fintech"),
    "Agibank": ("Agibank", "Digital / Fintech"),
    "Banco BMG": ("Banco BMG", "Digital / Fintech"),
    "Digio": ("Digio (Bradesco)", "Digital / Fintech"),
    "Sofisa Direto": ("Banco Sofisa", "Digital / Fintech"),
    # Investimentos e Private
    "BTG Pactual Banking": ("BTG Pactual", "Investimentos / Private"),
    "XP Investimentos": ("XP Inc.", "Investimentos / Private"),
    "Banco Safra": ("Banco Safra", "Investimentos / Private"),
    "Banco Daycoval": ("Banco Daycoval", "Investimentos / Private"),
    # Cooperativas
    "Sicredi": ("Sicredi", "Cooperativa"),
    "Sicredi X": ("Sicredi", "Cooperativa"),
    "Sicoob": ("Sicoob", "Cooperativa"),
}


def carregar_pasta_csv(pasta):
    if not os.path.exists(pasta):
        return pd.DataFrame()
    arquivos = sorted(glob.glob(os.path.join(pasta, "*.csv")))
    dfs = []
    for arq in arquivos:
        try:
            df_tmp = pd.read_csv(
                arq, sep=";", encoding="utf-8-sig", dtype=str, keep_default_na=False
            )
            if not df_tmp.empty:
                dfs.append(df_tmp)
        except Exception as e:
            print(f"  [!] Aviso ao ler '{arq}': {e}")
    return pd.concat(dfs, ignore_index=True) if dfs else pd.DataFrame()


print("1/4 Carregando arquivos brutos...")
df_alvo = pd.read_csv(
    "bancos_alvo.csv", sep=";", encoding="utf-8-sig", dtype=str, keep_default_na=False
)
df_alvo["incluir_norm"] = df_alvo["incluir"].str.strip().str.upper()
df_alvo = df_alvo[df_alvo["incluir_norm"] == "SIM"].copy()
mapa_banco_por_id = dict(zip(df_alvo["app_id"].str.strip(), df_alvo["termo_busca"].str.strip()))

df_google = carregar_pasta_csv(PASTA_GOOGLE)
df_apple_rss = carregar_pasta_csv(PASTA_APPLE_RSS)
df_apple_prof = carregar_pasta_csv(PASTA_APPLE_PROF)

print(f"  - Google Play carregado:        {len(df_google):,} linhas")
print(f"  - Apple RSS carregado:          {len(df_apple_rss):,} linhas")
print(f"  - Apple Profundo carregado:     {len(df_apple_prof):,} linhas")

print("\n2/4 Unificando bases e removendo duplicados...")
# Combina Apple RSS (que tem versão do app) + Apple Profundo (histórico completo)
partes_apple = []
if not df_apple_rss.empty:
    df_apple_rss["prioridade_fonte"] = 1  # prioriza manter versão do app do RSS
    partes_apple.append(df_apple_rss)
if not df_apple_prof.empty:
    df_apple_prof["prioridade_fonte"] = 2
    partes_apple.append(df_apple_prof)

if partes_apple:
    df_apple = pd.concat(partes_apple, ignore_index=True)
    # Garante que versao_app_review não vazia do RSS seja preservada ao deduplicar
    df_apple["tem_versao"] = (df_apple["versao_app_review"].str.strip() != "").astype(int)
    df_apple = df_apple.sort_values(["tem_versao", "prioridade_fonte"], ascending=[False, True])
    df_apple = df_apple.drop_duplicates(subset=["app_id", "review_id"], keep="first")
    df_apple = df_apple.drop(columns=["prioridade_fonte", "tem_versao"], errors="ignore")
else:
    df_apple = pd.DataFrame()

if not df_google.empty:
    df_google = df_google.drop_duplicates(subset=["app_id", "review_id"], keep="first")

# Garante colunas padronizadas antes de juntar as duas lojas
colunas_base = [
    "loja", "termo_busca", "nome_app", "app_id", "review_id", "data_avaliacao",
    "nota", "titulo_comentario", "comentario", "curtidas",
    "versao_app_review", "resposta_banco", "data_resposta"
]

for df_part in (df_google, df_apple):
    if not df_part.empty:
        for col in colunas_base:
            if col not in df_part.columns:
                df_part[col] = ""

partes_finais = [d[colunas_base] for d in (df_google, df_apple) if not d.empty]
df = pd.concat(partes_finais, ignore_index=True)

# Filtra apenas os app_ids ativos em bancos_alvo.csv e aplica rótulo oficial
df["app_id"] = df["app_id"].str.strip()
df = df[df["app_id"].isin(mapa_banco_por_id)].copy()
df["banco_app"] = df["app_id"].map(mapa_banco_por_id)

# Enriquece com Instituição e Segmento
df["instituicao"] = df["banco_app"].map(lambda x: MAPA_SEGMENTOS.get(x, (x, "Outros"))[0])
df["segmento"] = df["banco_app"].map(lambda x: MAPA_SEGMENTOS.get(x, (x, "Outros"))[1])

print("3/4 Limpando datas, notas e textos...")
df["data_dt"] = pd.to_datetime(df["data_avaliacao"], errors="coerce")
df = df[df["data_dt"].notna()].copy()
df = df[(df["data_dt"] >= "2026-01-01") & (df["data_dt"] < "2027-01-01")].copy()

df["nota"] = pd.to_numeric(df["nota"], errors="coerce")
df = df[df["nota"].isin([1, 2, 3, 4, 5])].copy()
df["nota"] = df["nota"].astype(int)

df["curtidas"] = pd.to_numeric(df["curtidas"], errors="coerce").fillna(0).astype(int)
df["ano_mes"] = df["data_dt"].dt.strftime("%Y-%m")

# Classificação de sentimento por estrela
def classificar_nota(n):
    if n <= 2:
        return "Detrator (1-2)"
    elif n == 3:
        return "Neutro (3)"
    return "Promotor (4-5)"

df["grupo_nota"] = df["nota"].map(classificar_nota)

# Texto completo (junta título + comentário na Apple)
titulo = df["titulo_comentario"].astype(str).str.strip()
coment = df["comentario"].astype(str).str.strip()
df["texto_completo"] = coment
mask_ambos = (titulo != "") & (coment != "")
df.loc[mask_ambos, "texto_completo"] = titulo[mask_ambos] + " — " + coment[mask_ambos]
mask_so_titulo = (titulo != "") & (coment == "")
df.loc[mask_so_titulo, "texto_completo"] = titulo[mask_so_titulo]

df["tem_texto"] = df["texto_completo"].str.strip() != ""
df["foi_respondido"] = (df["loja"] == "google_play") & (df["resposta_banco"].str.strip() != "")

# Ordena do mais recente para o mais antigo
df = df.sort_values("data_dt", ascending=False).reset_index(drop=True)

print("4/4 Salvando bases consolidadas e resumos...")
colunas_export = [
    "loja", "segmento", "instituicao", "banco_app", "nome_app", "app_id",
    "review_id", "data_avaliacao", "ano_mes", "nota", "grupo_nota",
    "texto_completo", "tem_texto", "curtidas", "versao_app_review",
    "foi_respondido", "resposta_banco", "data_resposta"
]

arq_completo = os.path.join(PASTA_SAIDA, "avaliacoes_2026_completo.csv")
df[colunas_export].to_csv(arq_completo, index=False, encoding="utf-8-sig", sep=";")

# Base qualitativa: apenas reclamações/críticas (1 a 3 estrelas) com texto
df_recl = df[(df["nota"] <= 3) & (df["tem_texto"])].copy()
arq_recl = os.path.join(PASTA_SAIDA, "reclamacoes_2026_notas_1_a_3.csv")
df_recl[colunas_export].to_csv(arq_recl, index=False, encoding="utf-8-sig", sep=";")

# Tabela Diagnóstico por Banco e Loja
resumo = (
    df.groupby(["segmento", "banco_app", "loja", "app_id"], as_index=False)
    .agg(
        total_avaliacoes=("review_id", "count"),
        nota_media=("nota", "mean"),
        qtd_detratores_1_2=("nota", lambda s: (s <= 2).sum()),
        qtd_neutros_3=("nota", lambda s: (s == 3).sum()),
        qtd_promotores_4_5=("nota", lambda s: (s >= 4).sum()),
        qtd_com_texto=("tem_texto", "sum"),
        qtd_respondidos_google=("foi_respondido", "sum"),
        data_mais_antiga=("data_dt", "min"),
        data_mais_recente=("data_dt", "max"),
    )
)
resumo["pct_detratores"] = (resumo["qtd_detratores_1_2"] / resumo["total_avaliacoes"] * 100).round(2)
resumo["pct_promotores"] = (resumo["qtd_promotores_4_5"] / resumo["total_avaliacoes"] * 100).round(2)
resumo["nota_media"] = resumo["nota_media"].round(2)
resumo["taxa_resposta_google_pct"] = resumo.apply(
    lambda r: round(r["qtd_respondidos_google"] / r["total_avaliacoes"] * 100, 2)
    if r["loja"] == "google_play" else None,
    axis=1,
)
resumo = resumo.sort_values(["banco_app", "loja"])
arq_resumo = os.path.join(PASTA_SAIDA, "resumo_diagnostico_bancos.csv")
resumo.to_csv(arq_resumo, index=False, encoding="utf-8-sig", sep=";")

# Tabela Evolução Mensal 2026
mensal = (
    df.groupby(["ano_mes", "segmento", "banco_app", "loja"], as_index=False)
    .agg(
        total_avaliacoes=("review_id", "count"),
        nota_media=("nota", "mean"),
        qtd_detratores_1_2=("nota", lambda s: (s <= 2).sum()),
    )
)
mensal["pct_detratores"] = (mensal["qtd_detratores_1_2"] / mensal["total_avaliacoes"] * 100).round(2)
mensal["nota_media"] = mensal["nota_media"].round(2)
arq_mensal = os.path.join(PASTA_SAIDA, "resumo_mensal_2026.csv")
mensal.to_csv(arq_mensal, index=False, encoding="utf-8-sig", sep=";")

# ==========================================================
# RAIO-X NO TERMINAL
# ==========================================================
print("\n" + "=" * 70)
print("RAIO-X DA BASE CONSOLIDADA (2026)")
print("=" * 70)
print(f"Total geral de avaliações únicas em 2026: {len(df):,}")
print(f"  - Google Play Store:                    {(df['loja'] == 'google_play').sum():,}")
print(f"  - Apple App Store:                      {(df['loja'] == 'apple_app_store').sum():,}")
print(f"Reclamações/críticas com texto (1-3★):    {len(df_recl):,}")
print(f"Nota média geral da base:                 {df['nota'].mean():.2f}")

print("\n--- Por Segmento ---")
seg = df.groupby("segmento").agg(
    total=("review_id", "count"),
    nota_media=("nota", "mean"),
    pct_detratores=("nota", lambda s: (s <= 2).mean() * 100),
)
for nome_seg, r in seg.iterrows():
    print(f"  {nome_seg:25s} | Total: {int(r['total']):8,d} | Nota: {r['nota_media']:.2f} | Detratores (1-2★): {r['pct_detratores']:.1f}%")

print("\n--- Cobertura por Banco e Loja (Resumo) ---")
for r in resumo.itertuples(index=False):
    d_ini = r.data_mais_antiga.strftime("%d/%m")
    d_fim = r.data_mais_recente.strftime("%d/%m")
    print(
        f"  {r.banco_app:22s} | {r.loja:15s} | {r.total_avaliacoes:7,d} aval. "
        f"| Nota: {r.nota_media:.2f} | Detr: {r.pct_detratores:5.1f}% | Período: {d_ini} a {d_fim}"
    )

print("\nArquivos salvos em 'dados_consolidados/' com sucesso!")