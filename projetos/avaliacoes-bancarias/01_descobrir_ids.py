import time
import requests
import pandas as pd
from google_play_scraper import search

# Lista inicial de bancos e instituições financeiras no Brasil
# Você pode adicionar ou remover nomes nesta lista livremente!
BANCOS_PARA_BUSCAR = [
    # Bancos Tradicionais e Públicos
    "Banco do Brasil",
    "CAIXA",
    "CAIXA Tem",
    "Banco Itaú",
    "Itaú Personnalité",
    "Banco Bradesco",
    "Santander Brasil",
    "Banrisul",
    "BRB Banco de Brasília",
    # Bancos Digitais e Fintechs
    "Nubank",
    "Banco Inter",
    "C6 Bank",
    "PicPay",
    "Mercado Pago",
    "PagBank",
    "Neon",
    "Next",
    "Will Bank",
    "Banco Pan",
    "banco BV",
    "Banco Original",
    "Agibank",
    "Banco BMG",
    "Digio",
    "Sofisa Direto",
    # Investimentos e Private
    "BTG Pactual Banking",
    "XP Investimentos",
    "Banco Safra",
    "Banco Daycoval",
    # Cooperativas
    "Sicredi",
    "Sicoob",
]

resultados = []

print("Iniciando busca de aplicativos nas lojas (Brasil)...\n")

for idx, termo in enumerate(BANCOS_PARA_BUSCAR, start=1):
    print(f"[{idx}/{len(BANCOS_PARA_BUSCAR)}] Buscando: {termo}")

    # 1. Busca na Google Play Store (BR)
    try:
        hits_google = search(termo, lang="pt", country="br", n_hits=5)
        for pos, app in enumerate(hits_google, start=1):
            app_id = app.get("appId")
            if not app_id:
                continue
            resultados.append({
                "termo_busca": termo,
                "loja": "google_play",
                "posicao_busca": pos,
                "app_id": str(app_id),
                "nome_app": app.get("title", ""),
                "desenvolvedor": app.get("developer", ""),
                "nota_media": app.get("score", ""),
                "qtd_avaliacoes_ou_instalacoes": app.get("installs", ""),
                "url": f"https://play.google.com/store/apps/details?id={app_id}&hl=pt_BR&gl=BR"
            })
    except Exception as e:
        print(f"  [!] Erro na Google Play para '{termo}': {e}")

    time.sleep(1)  # Pausa leve para evitar bloqueios na Google Play

    # 2. Busca na Apple App Store (BR) via iTunes Search API
    try:
        resp = requests.get(
            "https://itunes.apple.com/search",
            params={
                "term": termo,
                "country": "br",
                "entity": "software",
                "limit": 5
            },
            timeout=15
        )
        resp.raise_for_status()
        hits_apple = resp.json().get("results", [])
        for pos, app in enumerate(hits_apple, start=1):
            app_id = app.get("trackId")
            if not app_id:
                continue
            resultados.append({
                "termo_busca": termo,
                "loja": "apple_app_store",
                "posicao_busca": pos,
                "app_id": str(app_id),
                "nome_app": app.get("trackName", ""),
                "desenvolvedor": app.get("sellerName") or app.get("artistName", ""),
                "nota_media": app.get("averageUserRating", ""),
                "qtd_avaliacoes_ou_instalacoes": app.get("userRatingCount", ""),
                "url": app.get("trackViewUrl", "")
            })
    except Exception as e:
        print(f"  [!] Erro na App Store para '{termo}': {e}")

    # A Apple recomenda cerca de 20 req/min na Search API; 3s garante estabilidade
    time.sleep(3)

# Salva o resultado em CSV formatado para Excel (utf-8-sig preserva acentos)
df = pd.DataFrame(resultados)
caminho_saida = "dados_brutos/apps_descobertos.csv"
df.to_csv(caminho_saida, index=False, encoding="utf-8-sig", sep=";")

print(f"\nConcluído! Foram encontrados {len(df)} registros candidatos.")
print(f"Arquivo salvo em: {caminho_saida}")