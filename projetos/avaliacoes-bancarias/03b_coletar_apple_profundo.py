import json
import os
import random
import time
from datetime import datetime, timedelta, timezone
import requests
import pandas as pd

# ==========================================================
# COLETA PROFUNDA APPLE APP STORE (ENDPOINT userReviewsRow)
# ==========================================================
DATA_CORTE = datetime(2026, 1, 1, 0, 0, 0)
PASTA_SAIDA = "dados_brutos/apple_app_store_profundo"
TAMANHO_PAGINA = 100

PAUSA_PAGINA_MIN = 3.5
PAUSA_PAGINA_MAX = 5.5
PAUSA_APP_MIN = 8.0
PAUSA_APP_MAX = 12.0
PAUSA_LOTE_CADA_N_REQ = 50
PAUSA_LOTE_SEGUNDOS = 30

# Cabeçalho obrigatório da vitrine brasileira na Apple (143503 = Brasil, 15 = pt-BR, 29 = JSON)
STOREFRONT_BR = "143503-15,29"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/131.0.0.0 Safari/537.36"
    ),
    "X-Apple-Store-Front": STOREFRONT_BR,
    "Accept": "application/json, text/javascript, */*; q=0.01",
    "Accept-Language": "pt-BR,pt;q=0.9",
}

os.makedirs(PASTA_SAIDA, exist_ok=True)

df_alvo = pd.read_csv("bancos_alvo.csv", sep=";", encoding="utf-8-sig")
df_alvo["incluir_norm"] = df_alvo["incluir"].astype(str).str.strip().str.upper()

df_apple = df_alvo[
    (df_alvo["incluir_norm"] == "SIM") & (df_alvo["loja"] == "apple_app_store")
].copy()

print(f"Total de apps Apple para coleta profunda: {len(df_apple)}")
print(f"Período alvo: desde {DATA_CORTE.strftime('%d/%m/%Y')} até hoje.\n")

sessao = requests.Session()
sessao.headers.update(HEADERS)
contador_requisicoes = 0


def parse_data_mzstore(data_str):
    if not data_str:
        return None
    s = str(data_str).strip()
    try:
        s_iso = s.replace("Z", "+00:00")
        dt = datetime.fromisoformat(s_iso)
        if dt.tzinfo is not None:
            fuso_br = timezone(timedelta(hours=-3))
            dt = dt.astimezone(fuso_br).replace(tzinfo=None)
        return dt
    except ValueError:
        pass
    for fmt in ("%b %d, %Y", "%d/%m/%Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(s, fmt)
        except ValueError:
            continue
    return None


def controlar_cadencia():
    global contador_requisicoes
    contador_requisicoes += 1
    if contador_requisicoes % PAUSA_LOTE_CADA_N_REQ == 0:
        print(f"\n  [Respiro] {contador_requisicoes} reqs. Pausando {PAUSA_LOTE_SEGUNDOS}s...")
        time.sleep(PAUSA_LOTE_SEGUNDOS)
    else:
        time.sleep(random.uniform(PAUSA_PAGINA_MIN, PAUSA_PAGINA_MAX))


def buscar_janela_reviews(app_id, start_idx, tentativas=3):
    url = "https://itunes.apple.com/WebObjects/MZStore.woa/wa/userReviewsRow"
    params = {
        "id": app_id,
        "displayable-kind": "11",
        "startIndex": start_idx,
        "endIndex": start_idx + TAMANHO_PAGINA,
        "sort": "4",  # 4 = mais recentes primeiro
        "appVersion": "all",
    }

    for tentativa in range(1, tentativas + 1):
        controlar_cadencia()
        try:
            resp = sessao.get(url, params=params, timeout=25)

            if resp.status_code in (403, 429):
                espera = 90 * tentativa
                print(f"\n  [!] Apple limitou (HTTP {resp.status_code}). Descansando {espera}s...")
                time.sleep(espera)
                continue

            if resp.status_code == 400:
                raise RuntimeError(
                    "HTTP 400 recebido (o cabeçalho X-Apple-Store-Front pode ter sido rejeitado)."
                )

            if resp.status_code >= 500:
                espera = 15 * tentativa
                print(f"\n  [!] Erro servidor Apple ({resp.status_code}). Tentando em {espera}s...")
                time.sleep(espera)
                continue

            # A Apple às vezes retorna HTTP 200 com HTML de erro se bloquear ou rejeitar o header
            texto = resp.text.lstrip()
            if texto.startswith("<"):
                espera = 60 * tentativa
                print(f"\n  [!] Apple retornou HTML em vez de JSON (possível bloqueio/header). Pausando {espera}s...")
                time.sleep(espera)
                continue

            data = resp.json()
            if not isinstance(data, dict) or "userReviewList" not in data:
                return []
            return data.get("userReviewList", [])

        except (requests.RequestException, json.JSONDecodeError) as e:
            espera = 20 * tentativa
            print(f"\n  [!] Erro na janela {start_idx}: {e}. Tentando em {espera}s...")
            time.sleep(espera)

    raise RuntimeError(f"Falha após {tentativas} tentativas na janela {start_idx}")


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
    "total_votos",
    "versao_app_review",
]

for idx, row in enumerate(df_apple.itertuples(index=False), start=1):
    app_id = str(row.app_id).strip()
    nome_app = str(row.nome_app).strip()
    termo_busca = str(row.termo_busca).strip()

    arquivo_app = os.path.join(PASTA_SAIDA, f"{app_id}.csv")
    if os.path.exists(arquivo_app):
        print(f"[{idx}/{len(df_apple)}] PULANDO {termo_busca} ({app_id}) -> já coletado.")
        continue

    print(f"\n[{idx}/{len(df_apple)}] Coleta profunda: {termo_busca} | {nome_app} (ID: {app_id})")

    reviews_dict = {}
    start_idx = 0
    erro_fatal = False

    while True:
        try:
            lote = buscar_janela_reviews(app_id, start_idx)
        except Exception as e:
            print(f"\n  [X] Abortando {app_id}: {e}")
            erro_fatal = True
            break

        if not lote:
            break

        datas_lote = []
        for r in lote:
            rid = str(r.get("userReviewId", "")).strip()
            if not rid:
                continue

            dt = parse_data_mzstore(r.get("date"))
            if dt is None:
                continue
            datas_lote.append(dt)

            if dt < DATA_CORTE:
                continue

            if rid not in reviews_dict:
                reviews_dict[rid] = {
                    "loja": "apple_app_store",
                    "termo_busca": termo_busca,
                    "nome_app": nome_app,
                    "app_id": app_id,
                    "review_id": rid,
                    "data_avaliacao": dt.strftime("%Y-%m-%d %H:%M:%S"),
                    "nota": r.get("rating"),
                    "titulo_comentario": r.get("title") or "",
                    "comentario": r.get("body") or "",
                    "curtidas": r.get("voteSum", 0),
                    "total_votos": r.get("voteCount", 0),
                    "versao_app_review": "",  # userReviewsRow não retorna versão
                }

        if datas_lote:
            data_mais_antiga = min(datas_lote)
            print(
                f"  Índice {start_idx:6d} | Coletados >= 2026: {len(reviews_dict):6d} "
                f"| Data mais antiga: {data_mais_antiga.strftime('%d/%m/%Y')}",
                end="\r",
            )
            if max(datas_lote) < DATA_CORTE:
                break

        start_idx += TAMANHO_PAGINA
        time.sleep(0.1)

    print()

    if not erro_fatal:
        df_app = pd.DataFrame(list(reviews_dict.values()), columns=COLUNAS_SAIDA)
        df_app.to_csv(arquivo_app, index=False, encoding="utf-8-sig", sep=";")
        print(f"  -> Salvo! {len(df_app)} avaliações únicas de 2026 em '{arquivo_app}'")
    else:
        print("  -> Abortado sem salvar como completo.")

    time.sleep(random.uniform(PAUSA_APP_MIN, PAUSA_APP_MAX))

print("\nColeta profunda da Apple finalizada!")