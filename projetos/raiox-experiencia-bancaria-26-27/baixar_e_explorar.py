import io
import requests
import pandas as pd

# 1. Lê o catálogo que você acabou de salvar
df_cat = pd.read_csv("catalogo_csvs_bcb.csv")

# Seleciona o recurso "Bancos e Financeiras"
url_bancos = df_cat.loc[
    df_cat["nome"].str.contains("Bancos e Financeiras", case=False, na=False),
    "url"
].values[0]

print(f"1. Baixando dados oficiais de:\n   {url_bancos}\n")

resp = requests.get(url_bancos, timeout=60)
resp.raise_for_status()

# 2. Tenta ler o CSV (tratando encoding e separador padrão do BCB)
df = None
for enc in ("utf-8-sig", "latin1", "cp1252"):
    for sep in (";", ","):
        try:
            temp = pd.read_csv(io.BytesIO(resp.content), sep=sep, encoding=enc, low_memory=False)
            if len(temp.columns) > 1:
                df = temp
                print(f"OK! Lido com encoding='{enc}' e sep='{sep}'.")
                break
        except Exception:
            continue
    if df is not None:
        break

if df is None:
    print("Não foi possível ler o CSV automaticamente. Primeiros bytes do arquivo:")
    print(resp.content[:500])
    raise SystemExit()

# 3. Salva uma cópia local para não precisar baixar de novo
df.to_csv("ranking_bancos_completo.csv", index=False, encoding="utf-8-sig")

print(f"\n2. Total de linhas: {len(df):,} | Total de colunas: {len(df.columns)}")
print("\n3. Colunas encontradas:")
for col in df.columns:
    print(f"   - {col}")

print("\n4. Primeiras 5 linhas:")
print(df.head(5).to_string())

# 5. Verifica se há coluna de Ano para conferir 2025 e 2026
col_ano = next((c for c in df.columns if "ano" in c.lower()), None)
if col_ano:
    print(f"\n5. Anos disponíveis na coluna '{col_ano}':")
    print(sorted(df[col_ano].dropna().unique()))