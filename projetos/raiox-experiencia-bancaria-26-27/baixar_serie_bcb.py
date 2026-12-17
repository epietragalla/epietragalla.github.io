import io
import requests
import pandas as pd

# Vamos baixar de 2024 a 2026 para ter histórico robusto (até o 3º tri de 2026, ou 4º se já tiver saído)
anos = [2024, 2025, 2026]
periodos = [1, 2, 3, 4]

url_base = "https://www3.bcb.gov.br/rdrweb/rest/ext/ranking/arquivo"

lista_dfs = []
print("Baixando série histórica oficial do Ranking do BCB (2024–2026)...\n")

for ano in anos:
    for tri in periodos:
        params = {
            "ano": ano,
            "periodicidade": "TRIMESTRAL",
            "periodo": tri,
            "tipo": "Bancos e financeiras",
        }
        try:
            resp = requests.get(url_base, params=params, timeout=30)
            if resp.status_code == 200 and len(resp.content) > 200:
                df_tri = pd.read_csv(
                    io.BytesIO(resp.content),
                    sep=";",
                    encoding="latin1",
                    decimal=",",
                    thousands=".",
                    low_memory=False
                )
                # Remove colunas vazias tipo 'Unnamed: 15'
                df_tri = df_tri.loc[:, ~df_tri.columns.str.contains("^Unnamed")]
                # Limpa espaços extras nos nomes das colunas
                df_tri.columns = [c.strip().replace("  ", " ") for c in df_tri.columns]
                
                lista_dfs.append(df_tri)
                print(f"  [OK] {ano} - {tri}º Trimestre ({len(df_tri)} instituições)")
            else:
                print(f"  [--] {ano} - {tri}º Trimestre (ainda não disponível)")
        except Exception as e:
            print(f"  [ERRO] {ano} - {tri}º Trimestre: {e}")

if not lista_dfs:
    print("\nNenhum dado baixado.")
    raise SystemExit()

df_all = pd.concat(lista_dfs, ignore_index=True)

# Garante que a coluna Índice seja numérica
df_all["Índice"] = pd.to_numeric(
    df_all["Índice"].astype(str).str.replace(",", ".", regex=False).str.strip(),
    errors="coerce"
)

# Cria uma coluna de período ordenável (ex.: "2025-T1")
df_all["Trimestre_num"] = df_all["Trimestre"].astype(str).str.extract(r"(\d+)").astype(int)
df_all["Periodo"] = df_all["Ano"].astype(str) + "-T" + df_all["Trimestre_num"].astype(str)

# Salva a base consolidada limpa
arquivo_saida = "ranking_bcb_2024_2026.csv"
df_all.to_csv(arquivo_saida, index=False, encoding="utf-8-sig")

print(f"\nSucesso! Total consolidado: {len(df_all):,} registros.")
print(f"Arquivo salvo em: {arquivo_saida}")
print("\nPeríodos baixados:")
print(sorted(df_all["Periodo"].unique()))