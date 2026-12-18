import os
import time
from datetime import datetime
import pandas as pd
from google_play_scraper import Sort, reviews

# ==========================================================
# CONFIGURAÇÕES DA COLETA
# ==========================================================
DATA_CORTE = datetime(2026, 1, 1, 0, 0, 0)  # Coletar de 01/01/2026 em diante
PASTA_SAIDA = "dados_brutos/google_play"
PAUSA_ENTRE_LOTES = 1.0  # segundos entre chamadas (evita bloqueio de IP)
PAUSA_ENTRE_APPS = 3.0   # segundos entre um banco e outro

os.makedirs(PASTA_SAIDA, exist_ok=True)

# Lê a lista oficial e filtra apenas os marcados como SIM para Google Play
df_alvo = pd.read_csv("bancos_alvo.csv", sep=";", encoding="utf-8-sig")
df_alvo["incluir_norm"] = df_alvo["incluir"].astype(str).str.strip().str.upper()

df_google = df_alvo[
    (df_alvo["incluir_norm"] == "SIM") & (df_alvo["loja"] == "google_play")
].copy()

print(f"Total de apps da Google Play para coletar: {len(df_google)}")
print(f"Período: desde {DATA_CORTE.strftime('%d/%m/%Y')} até hoje.\n")


def buscar_lote_com_retentativa(app_id, token=None, tentativas=3):
    for tentativa in range(1, tentativas + 1):
        try:
            if token is None:
                return reviews(
                    app_id,
                    lang="pt",
                    country="br",
                    sort=Sort.NEWEST,
                    count=200,
                )
            else:
                return reviews(
                    app_id,
                    continuation_token=token,
                )
        except Exception as e:
            espera = tentativa * 5
            print(f"\n  [!] Erro na requisição ({e}). Tentando novamente em {espera}s...")
            time.sleep(espera)
    raise RuntimeError(f"Falha após {tentativas} tentativas para {app_id}")


COLUNAS_SAIDA = [
    "loja",
    "termo_busca",
    "nome_app",
    "app_id",
    "review_id",
    "data_avaliacao",
    "nota",
    "comentario",
    "curtidas",
    "versao_app_review",
    "resposta_banco",
    "data_resposta",
]

for idx, row in enumerate(df_google.itertuples(index=False), start=1):
    app_id = str(row.app_id).strip()
    nome_app = str(row.nome_app).strip()
    termo_busca = str(row.termo_busca).strip()

    arquivo_app = os.path.join(PASTA_SAIDA, f"{app_id}.csv")

    # Se já existe o arquivo salvo, pula (permite retomar de onde parou)
    if os.path.exists(arquivo_app):
        print(f"[{idx}/{len(df_google)}] PULANDO {termo_busca} ({app_id}) -> já coletado.")
        continue

    print(f"\n[{idx}/{len(df_google)}] Coletando: {termo_busca} | {nome_app} ({app_id})")

    reviews_app = []
    token = None
    lote_num = 0
    erro_fatal = False

    while True:
        lote_num += 1
        try:
            batch, token = buscar_lote_com_retentativa(app_id, token=token)
        except Exception as e:
            print(f"  [X] Abortando {app_id} por erro contínuo: {e}")
            erro_fatal = True
            break

        if not batch:
            break

        datas_lote = []
        for r in batch:
            dt = r.get("at")
            if dt is None:
                continue
            dt_naive = dt.replace(tzinfo=None)
            datas_lote.append(dt_naive)

            if dt_naive >= DATA_CORTE:
                reviews_app.append({
                    "loja": "google_play",
                    "termo_busca": termo_busca,
                    "nome_app": nome_app,
                    "app_id": app_id,
                    "review_id": r.get("reviewId", ""),
                    "data_avaliacao": dt_naive.strftime("%Y-%m-%d %H:%M:%S"),
                    "nota": r.get("score"),
                    "comentario": r.get("content", ""),
                    "curtidas": r.get("thumbsUpCount", 0),
                    "versao_app_review": r.get("reviewCreatedVersion") or r.get("appVersion") or "",
                    "resposta_banco": r.get("replyContent") or "",
                    "data_resposta": (
                        r["repliedAt"].replace(tzinfo=None).strftime("%Y-%m-%d %H:%M:%S")
                        if r.get("repliedAt") else ""
                    ),
                })

        if datas_lote:
            data_mais_antiga = min(datas_lote)
            print(
                f"  Lote {lote_num:03d} | Coletados >= 2026: {len(reviews_app):6d} "
                f"| Data no lote até: {data_mais_antiga.strftime('%d/%m/%Y')}",
                end="\r",
            )

            # Se até a data mais recente do lote já for menor que 01/01/2026, encerramos
            if max(datas_lote) < DATA_CORTE:
                break

        if token is None or getattr(token, "token", None) is None:
            break

        time.sleep(PAUSA_ENTRE_LOTES)

    print()  # quebra a linha do progresso

    if not erro_fatal:
        df_app = pd.DataFrame(reviews_app, columns=COLUNAS_SAIDA)
        # Remove duplicatas eventuais na paginação
        df_app = df_app.drop_duplicates(subset=["review_id"])
        df_app.to_csv(arquivo_app, index=False, encoding="utf-8-sig", sep=";")
        print(f"  -> Salvo! {len(df_app)} avaliações em '{arquivo_app}'")
    else:
        print(f"  -> Não foi salvo como completo para poder tentar novamente depois.")

    time.sleep(PAUSA_ENTRE_APPS)

print("\nColeta da Google Play finalizada!")