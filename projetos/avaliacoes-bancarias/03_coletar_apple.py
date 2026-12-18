import os
import random
import time
from datetime import datetime, timedelta, timezone
import requests
import pandas as pd

# ==========================================================
# CONFIGURAÇÕES ANTI-BLOQUEIO (APPLE APP STORE - BRASIL)
# ==========================================================
DATA_CORTE = datetime(2026, 1, 1, 0, 0, 0)
PASTA_SAIDA = "dados_brutos/apple_app_store"

PAUSA_PAGINA_MIN = 3.5      # segundos mínimos entre páginas
PAUSA_PAGINA_MAX = 5.5      # segundos máximos entre páginas
PAUSA_APP_MIN = 8.0         # segundos mínimos entre bancos
PAUSA_APP_MAX = 12.0        # segundos máximos entre bancos
PAUSA_LOTE_CADA_N_REQ = 50  # faz uma pausa maior a cada N requisições
PAUSA_LOTE_SEGUNDOS = 30    # duração da pausa maior (segundos)
MAX_PAGINAS = 10            # limite do feed RSS oficial da Apple (10 x 50 = 500)

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "application/json, text/plain, */*",
    "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
}

os.makedirs(PASTA_SAIDA, exist_ok=True)

df_alvo = pd.read_csv("bancos_alvo.csv", sep=";", encoding="utf-8-sig")
df_alvo["incluir_norm"] = df_alvo["incluir"].astype(str).str.strip().str.upper()

df_apple = df_alvo[
    (df_alvo["incluir_norm"] == "SIM") & (df_alvo["loja"] == "apple_app_store")
].copy()

print(f"Total de apps da Apple App Store para coletar: {len(df_apple)}")
print(f"Período: desde {DATA_CORTE.strftime('%d/%m/%Y')} até hoje.")
print(f"Modo lento seguro ativado ({PAUSA_PAGINA_MIN}-{PAUSA_PAGINA_MAX}s/pág | pausa de {PAUSA_LOTE_SEGUNDOS}s a cada {PAUSA_LOTE_CADA_N_REQ} req).\n")

sessao = requests.Session()
sessao.headers.update(HEADERS)
contador_requisicoes = 0


def parse_data_apple(iso_str):
    if not iso_str:
        return None
    s = str(iso_str).strip().replace("Z", "+00:00")
    dt = datetime.fromisoformat(s)
    if dt.tzinfo is not None:
        fuso_br = timezone(timedelta(hours=-3))
        dt = dt.astimezone(fuso_br).replace(tzinfo=None)
    return dt


def controlar_cadencia():
    global contador_requisicoes
    contador_requisicoes += 1
    if contador_requisicoes % PAUSA_LOTE_CADA_N_REQ == 0:
        print(f"\n  [Respiro] {contador_requisicoes} requisições feitas. Pausando {PAUSA_LOTE_SEGUNDOS}s para evitar bloqueio...")
        time.sleep(PAUSA_LOTE_SEGUNDOS)
    else:
        time.sleep(random.uniform(PAUSA_PAGINA_MIN, PAUSA_PAGINA_MAX))


def buscar_pagina_apple(app_id, page, sortby, tentativas=3):
    url = (
        f"https://itunes.apple.com/br/rss/customerreviews/"
        f"page={page}/id={app_id}/sortby={sortby}/json"
    )
    for tentativa in range(1, tentativas + 1):
        controlar_cadencia()
        try:
            resp = sessao.get(url, timeout=25)

            # Página 11+ ou inexistente retorna 400
            if resp.status_code == 400:
                return []

            # Rate limit / bloqueio temporário -> espera longa (90s, 180s)
            if resp.status_code in (403, 429):
                espera = 90 * tentativa
                print(f"\n  [!] Apple limitou o acesso (HTTP {resp.status_code}). Descansando {espera}s...")
                time.sleep(espera)
                continue

            if resp.status_code in (500, 502, 503, 504):
                espera = 15 * tentativa
                print(f"\n  [!] Instabilidade Apple (HTTP {resp.status_code}). Tentando em {espera}s...")
                time.sleep(espera)
                continue

            resp.raise_for_status()
            data = resp.json()
            entries = data.get("feed", {}).get("entry", [])
            if isinstance(entries, dict):
                entries = [entries]
            return [e for e in entries if isinstance(e, dict) and "im:rating" in e]

        except requests.RequestException as e:
            espera = 20 * tentativa
            print(f"\n  [!] Erro de conexão ({sortby} p.{page}): {e}. Tentando em {espera}s...")
            time.sleep(espera)

    raise RuntimeError(f"Falha após {tentativas} tentativas na página {page} ({sortby})")


COLUNAS_SAIDA = [
    "loja",
    "termo_busca",
    "nome_app",
    "app_id",
    "review_id",
    "data_avaliacao",
    "nota",
    "titulo_comentario",
    "comentario",
    "curtidas",
    "versao_app_review",
    "origem_ordenacao",
]

for idx, row in enumerate(df_apple.itertuples(index=False), start=1):
    app_id = str(row.app_id).strip()
    nome_app = str(row.nome_app).strip()
    termo_busca = str(row.termo_busca).strip()

    arquivo_app = os.path.join(PASTA_SAIDA, f"{app_id}.csv")

    if os.path.exists(arquivo_app):
        print(f"[{idx}/{len(df_apple)}] PULANDO {termo_busca} ({app_id}) -> já coletado.")
        continue

    print(f"\n[{idx}/{len(df_apple)}] Coletando: {termo_busca} | {nome_app} (ID: {app_id})")

    reviews_dict = {}
    erro_fatal = False

    for sortby in ("mostrecent", "mosthelpful"):
        for page in range(1, MAX_PAGINAS + 1):
            try:
                entries = buscar_pagina_apple(app_id, page, sortby)
            except Exception as e:
                print(f"\n  [X] Abortando {app_id} ({sortby}): {e}")
                erro_fatal = True
                break

            if not entries:
                break

            datas_pagina = []
            for e in entries:
                rid = str(e.get("id", {}).get("label", "")).strip()
                if not rid:
                    continue

                dt = parse_data_apple(e.get("updated", {}).get("label"))
                if dt is None:
                    continue
                datas_pagina.append(dt)

                if dt < DATA_CORTE:
                    continue

                if rid in reviews_dict:
                    if sortby not in reviews_dict[rid]["origem_ordenacao"]:
                        reviews_dict[rid]["origem_ordenacao"] = "ambos"
                    continue

                nota_raw = e.get("im:rating", {}).get("label", "")
                votos_raw = e.get("im:voteSum", {}).get("label", 0)

                reviews_dict[rid] = {
                    "loja": "apple_app_store",
                    "termo_busca": termo_busca,
                    "nome_app": nome_app,
                    "app_id": app_id,
                    "review_id": rid,
                    "data_avaliacao": dt.strftime("%Y-%m-%d %H:%M:%S"),
                    "nota": int(nota_raw) if str(nota_raw).isdigit() else None,
                    "titulo_comentario": e.get("title", {}).get("label", ""),
                    "comentario": e.get("content", {}).get("label", ""),
                    "curtidas": int(votos_raw) if str(votos_raw).lstrip("-").isdigit() else 0,
                    "versao_app_review": e.get("im:version", {}).get("label", ""),
                    "origem_ordenacao": sortby,
                }

            print(
                f"  [{sortby:11s}] Pág {page:02d}/{MAX_PAGINAS} | Únicos 2026 até agora: {len(reviews_dict):4d}",
                end="\r",
            )

            # Na ordenação cronológica, se toda a página for de 2025 ou antes, encerra cedo
            if sortby == "mostrecent" and datas_pagina and max(datas_pagina) < DATA_CORTE:
                break

        if erro_fatal:
            break

    print()  # quebra linha do progresso

    if not erro_fatal:
        lista_reviews = list(reviews_dict.values())
        df_app = pd.DataFrame(lista_reviews, columns=COLUNAS_SAIDA)
        df_app.to_csv(arquivo_app, index=False, encoding="utf-8-sig", sep=";")
        print(f"  -> Salvo! {len(df_app)} avaliações únicas de 2026 em '{arquivo_app}'")
    else:
        print("  -> Não foi salvo como completo para evitar dados parciais.")

    pausa_app = random.uniform(PAUSA_APP_MIN, PAUSA_APP_MAX)
    time.sleep(pausa_app)

print("\nColeta da Apple App Store finalizada!")