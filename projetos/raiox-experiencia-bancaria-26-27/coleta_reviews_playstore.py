import time
import re
import pandas as pd
from google_play_scraper import app as gp_app, reviews as gp_reviews, Sort

APPS_BANCOS = {
    "Nubank": "com.nu.production",
    "Itaú": "com.itau",
    "Bradesco": "com.bradesco",
    "Banco do Brasil": "br.com.bb.android",
    "Caixa": "br.com.gabba.Caixa",
    "Santander": "com.santander.app",
    "Inter": "br.com.intermedium",
    "C6 Bank": "com.c6bank.app",
    "PicPay": "com.picpay",
    "Mercado Pago": "com.mercadopago.wallet",
    "PagBank": "br.com.uol.ps.myaccount",
    "Neon": "br.com.neon",
    "Sicoob": "br.com.sicoobnet",
    "Sicredi": "br.com.sicredi.app",
}

# Regras de classificação por disciplina de UX (para reviews de 1 a 3 estrelas)
CATEGORIAS_UX = {
    "UX_Design_Bugs": r"\b(bug|trava|travando|erro|lento|lentidão|fecha|fechando|atualiza|atualização|biometria|facial|senha|login|acessar|entrar|tela|carrega|não abre|nao abre|caiu|instável)\b",
    "Service_Design_Atendimento": r"\b(atendimento|suporte|chat|robô|robo|bot|humano|atendente|demora|bloque|bloqueio|bloqueado|estorno|devolv|sac|ouvidoria|não resolve|nao resolve|cancelar|fila|retorno)\b",
    "UX_Writing_Clareza": r"\b(confus|entend|explica|taxa|tarifa|juros|fatura|cobrança|cobrou|indevid|aviso|mensagem|informação|informacao|escondid|engana|limite|parcela|contrato)\b",
    "Seguranca_Fraude": r"\b(golpe|fraude|clon|invad|roub|desconhec|invasão|segurança|seguranca|med|suspeit)\b",
}

QTD_REVIEWS_POR_BANCO = 400

resumo_apps = []
todos_reviews = []

print(f"Coletando nota oficial e últimos {QTD_REVIEWS_POR_BANCO} reviews por banco na Google Play (BR)...\n")

for banco, app_id in APPS_BANCOS.items():
    try:
        info = gp_app(app_id, lang="pt", country="br")
        nota_loja = info.get("score")
        total_aval = info.get("ratings")

        revs, _ = gp_reviews(
            app_id,
            lang="pt",
            country="br",
            sort=Sort.NEWEST,
            count=QTD_REVIEWS_POR_BANCO,
        )

        df_r = pd.DataFrame(revs)
        df_r["Banco"] = banco
        df_r["content_lower"] = df_r["content"].astype(str).str.lower()

        # Analisa queixas (reviews <= 3 estrelas)
        df_neg = df_r[df_r["score"] <= 3].copy()
        n_neg = len(df_neg)

        metricas = {
            "Banco": banco,
            "App_ID": app_id,
            "Nota_PlayStore": round(nota_loja, 2) if nota_loja else None,
            "Total_Avaliacoes_Play": total_aval,
            "Amostra_Reviews": len(df_r),
            "Pct_Reviews_Negativos_1a3_%": round((n_neg / len(df_r)) * 100, 1) if len(df_r) else 0,
        }

        for cat, pattern in CATEGORIAS_UX.items():
            hits = df_neg["content_lower"].str.contains(pattern, regex=True, na=False).sum()
            metricas[cat + "_%"] = round((hits / n_neg) * 100, 1) if n_neg else 0.0

        resumo_apps.append(metricas)
        todos_reviews.append(df_r[["Banco", "score", "at", "thumbsUpCount", "content"]])

        print(f"  [OK] {banco:<16} | Nota: {metricas['Nota_PlayStore']} | Negativos (1-3★): {metricas['Pct_Reviews_Negativos_1a3_%']}%")
        time.sleep(0.5)

    except Exception as e:
        print(f"  [ERRO] {banco} ({app_id}): {e}")

df_resumo = pd.DataFrame(resumo_apps)
df_reviews_all = pd.concat(todos_reviews, ignore_index=True)

# Salva base completa de reviews e resumo
df_reviews_all.to_csv("reviews_playstore_raw.csv", index=False, encoding="utf-8-sig")

# Cruza com BCB + Juros (se existir) ou Raio-X BCB
arquivo_base = "cruzamento_bcb_juros.csv"
try:
    df_bcb = pd.read_csv(arquivo_base)
except FileNotFoundError:
    df_bcb = pd.read_csv("raiox_2026_t3_final.csv")

df_final = df_bcb.merge(df_resumo, on="Banco", how="left")
df_final.to_csv("cruzamento_completo_bcb_juros_playstore.csv", index=False, encoding="utf-8-sig")

cols_show = [
    "Banco",
    "Índice",
    "Taxa_Procedencia_%",
    "Nota_PlayStore",
    "Pct_Reviews_Negativos_1a3_%",
    "UX_Design_Bugs_%",
    "Service_Design_Atendimento_%",
    "UX_Writing_Clareza_%",
    "Seguranca_Fraude_%",
]
print("\n=== CRUZAMENTO: BCB (2026-T3) x VOZ DO USUÁRIO (GOOGLE PLAY) ===")
print(df_final[cols_show].round(2).to_string(index=False))
print("\nArquivos salvos: cruzamento_completo_bcb_juros_playstore.csv e reviews_playstore_raw.csv")