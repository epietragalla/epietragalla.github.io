import io
import requests
import pandas as pd

def buscar_pacotes_reclamacoes():
    """Busca no catálogo de Dados Abertos do BCB o ID exato do Ranking de Reclamações."""
    url_search = "https://dadosabertos.bcb.gov.br/api/3/action/package_search?q=reclamacoes&rows=10"
    resp = requests.get(url_search, timeout=30)
    resp.raise_for_status()
    dados = resp.json()
    
    pacotes = dados["result"]["results"]
    print("Pacotes encontrados no catálogo do BCB:")
    for p in pacotes:
        print(f" - ID: {p['name']} | Título: {p['title']}")
    return pacotes

def listar_csvs_do_pacote(pacote):
    recursos = []
    for r in pacote.get("resources", []):
        if r.get("format", "").upper() == "CSV":
            recursos.append({
                "pacote": pacote["name"],
                "nome": r.get("name"),
                "url": r.get("url"),
                "ultima_modificacao": r.get("last_modified")
            })
    return recursos

print("1. Pesquisando catálogo oficial do Banco Central...")
pacotes = buscar_pacotes_reclamacoes()

if not pacotes:
    print("Nenhum pacote encontrado com a busca 'reclamacoes'.")
    raise SystemExit()

todos_recursos = []
for p in pacotes:
    todos_recursos.extend(listar_csvs_do_pacote(p))

df_recursos = pd.DataFrame(todos_recursos)
print(f"\n2. Total de arquivos CSV encontrados: {len(df_recursos)}")
if not df_recursos.empty:
    print(df_recursos[["pacote", "nome"]].head(20).to_string())
    df_recursos.to_csv("catalogo_csvs_bcb.csv", index=False, encoding="utf-8-sig")
    print("\nLista completa salva em: catalogo_csvs_bcb.csv")