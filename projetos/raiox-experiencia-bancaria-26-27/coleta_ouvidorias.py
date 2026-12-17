import io
import requests
import pandas as pd

url_ckan = "https://dadosabertos.bcb.gov.br/api/3/action/package_show?id=ranking-de-qualidade-de-ouvidorias"

print("1. Consultando o pacote 'ranking-de-qualidade-de-ouvidorias' no BCB...")
resp = requests.get(url_ckan, timeout=30)
resp.raise_for_status()
dados = resp.json()

pacote = dados["result"]
print(f"Título: {pacote.get('title')}")
print(f"Descrição: {pacote.get('notes', '')[:300]}...\n")

recursos = pacote.get("resources", [])
print(f"2. Recursos encontrados: {len(recursos)}")

lista_recursos = []
for i, r in enumerate(recursos):
    lista_recursos.append({
        "idx": i,
        "nome": r.get("name"),
        "formato": r.get("format"),
        "url": r.get("url"),
        "modificado": r.get("last_modified")
    })
    print(f"  [{i}] Formato: {r.get('format')} | Nome: {r.get('name')}")
    print(f"      URL: {r.get('url')}")

# Salva o catálogo de ouvidorias para consulta
df_rec = pd.DataFrame(lista_recursos)
df_rec.to_csv("catalogo_ouvidorias_bcb.csv", index=False, encoding="utf-8-sig")

# Tenta baixar automaticamente se houver CSV ou JSON
alvo = next((r for r in lista_recursos if str(r["formato"]).upper() in ("CSV", "JSON")), None)
if alvo:
    print(f"\n3. Baixando recurso [{alvo['idx']}]: {alvo['nome']}...")
    r_dados = requests.get(alvo["url"], timeout=60)
    r_dados.raise_for_status()

    if str(alvo["formato"]).upper() == "CSV":
        for enc in ("utf-8-sig", "latin1", "cp1252"):
            for sep in (";", ","):
                try:
                    df_ouv = pd.read_csv(io.BytesIO(r_dados.content), sep=sep, encoding=enc, low_memory=False)
                    if len(df_ouv.columns) > 1:
                        print(f"OK! Lido com encoding='{enc}' e sep='{sep}'.")
                        df_ouv.to_csv("ouvidorias_bcb_raw.csv", index=False, encoding="utf-8-sig")
                        print(f"Total de linhas: {len(df_ouv):,}")
                        print("Colunas:", list(df_ouv.columns))
                        print("\nPrimeiras 5 linhas:")
                        print(df_ouv.head(5).to_string())
                        raise SystemExit()
                except Exception:
                    continue
    elif str(alvo["formato"]).upper() == "JSON":
        print("JSON retornado. Primeiros 500 caracteres:")
        print(r_dados.text[:500])
else:
    print("\nNenhum recurso CSV/JSON direto encontrado. Verifique as URLs listadas acima.")