import time
import requests
import pandas as pd

# Configuração de busca segura para achar o app principal (PF) de cada banco na App Store BR
BUSCA_APPS_IOS = {
    "Nubank":          {"term": "Nubank",          "incluir": ["nubank"],            "excluir": ["pj", "empresas", "invest"]},
    "Itaú":            {"term": "Banco Itaú",      "incluir": ["banco itaú", "itaú"], "excluir": ["cartões", "empresas", "personnalité", "ion", "íon"]},
    "Bradesco":        {"term": "Banco Bradesco",  "incluir": ["banco bradesco"],    "excluir": ["cartões", "empresas", "prime", "next", "exclusive"]},
    "Banco do Brasil": {"term": "Banco do Brasil", "incluir": ["bb:", "banco do brasil"], "excluir": ["ourocard", "empresas", "investimentos"]},
    "Caixa":           {"term": "CAIXA",           "incluir": ["caixa"],             "excluir": ["tem", "fies", "habitação", "trabalhador", "meu caixa", "loterias", "fgts", "cartões"]},
    "Santander":       {"term": "Banco Santander Brasil", "incluir": ["santander"],  "excluir": ["way", "empresas", "amex", "esfera"]},
    "Inter":           {"term": "Inter Conta Cartão Pix", "incluir": ["inter:", "banco inter"], "excluir": ["empresas", "shop", "international", "internet", "interativa"]},
    "C6 Bank":         {"term": "C6 Bank",         "incluir": ["c6 bank"],           "excluir": ["yellow", "empresas", "pay"]},
    "PicPay":          {"term": "PicPay",          "incluir": ["picpay"],            "excluir": ["empresas", "negócios"]},
    "Mercado Pago":    {"term": "Mercado Pago",    "incluir": ["mercado pago"],      "excluir": ["mercado livre", "point"]},
    "PagBank":         {"term": "Banco PagBank",   "incluir": ["pagbank", "pagseguro"], "excluir": ["vendas"]},
    "Neon":            {"term": "Neon cartão de crédito", "incluir": ["neon"],       "excluir": ["mei", "empresas"]},
    "Sicoob":          {"term": "Sicoob Conta Cartão", "incluir": ["sicoob"],        "excluir": ["moob", "mapas", "coopcerto", "sipag"]},
    "Sicredi":         {"term": "Sicredi",         "incluir": ["sicredi"],           "excluir": ["empresas", "agro", "máquina"]},
}

CATEGORIAS_UX = {
    "UX_Design_Bugs": r"\b(?:bug|trava|travando|erro|lento|lentidão|fecha|fechando|atualiza|atualização|biometria|face id|faceid|facial|senha|login|acessar|entrar|tela|carrega|não abre|nao abre|caiu|instável)\b",
    "Service_Design_Atendimento": r"\b(?:atendimento|suporte|chat|robô|robo|bot|humano|atendente|demora|bloque|bloqueio|bloqueado|estorno|devolv|sac|ouvidoria|não resolve|nao resolve|cancelar|fila|retorno)\b",
    "UX_Writing_Clareza": r"\b(?:confus|entend|explica|taxa|tarifa|juros|fatura|cobrança|cobrou|indevid|aviso|mensagem|informação|informacao|escondid|engana|limite|parcela|contrato)\b",
    "Seguranca_Fraude": r"\b(?:golpe|fraude|clon|invad|roub|desconhec|invasão|segurança|seguranca|med|suspeit)\b",
}

def descobrir_app_ios(banco, cfg):
    r = requests.get(
        "https://itunes.apple.com/search",
        params={"term": cfg["term"], "country": "br", "entity": "software", "limit": 15},
        timeout=30,
    )
    r.raise_for_status()
    resultados = r.json().get("results", [])

    candidatos = []
    for item in resultados:
        nome = item.get("trackName", "").lower()
        if any(inc in nome for inc in cfg["incluir"]) and not any(exc in nome for exc in cfg["excluir"]):
            candidatos.append(item)

    if not candidatos:
        candidatos = resultados

    # Escolhe o app oficial mais avaliado entre os candidatos filtrados
    candidatos.sort(key=lambda x: x.get("userRatingCount", 0), reverse=True)
    return candidatos[0] if candidatos else None

def coletar_reviews_rss_ios(track_id, max_paginas=8):
    # Cada página do RSS oficial da Apple traz até 50 reviews (8 páginas = até 400 reviews)
    revs = []
    for page in range(1, max_paginas + 1):
        url = f"https://itunes.apple.com/br/rss/customerreviews/page={page}/id={track_id}/sortby=mostrecent/json"
        r = requests.get(url, timeout=30)
        if not r.ok:
            break
        entries = r.json().get("feed", {}).get("entry", [])
        if isinstance(entries, dict):
            entries = [entries]
        validos = [e for e in entries if "im:rating" in e]
        if not validos:
            break
        for e in validos:
            revs.append({
                "score": int(e["im:rating"]["label"]),
                "at": e.get("updated", {}).get("label", ""),
                "title": e.get("title", {}).get("label", ""),
                "content": e.get("content", {}).get("label", ""),
            })
        time.sleep(0.2)
    return revs

resumo_ios = []
todos_reviews_ios = []

print("Coletando nota oficial e até 400 reviews recentes por banco na Apple App Store (BR)...\n")

for banco, cfg in BUSCA_APPS_IOS.items():
    try:
        app_info = descobrir_app_ios(banco, cfg)
        if not app_info:
            print(f"  [AVISO] Não encontrado: {banco}")
            continue

        track_id = app_info["trackId"]
        track_name = app_info["trackName"]
        nota_ios = app_info.get("averageUserRating")
        qtd_aval_ios = app_info.get("userRatingCount")

        revs = coletar_reviews_rss_ios(track_id, max_paginas=8)
        df_r = pd.DataFrame(revs)
        if df_r.empty:
            print(f"  [AVISO] {banco} ({track_name}) retornou 0 reviews no RSS.")
            continue
        df_r["Banco"] = banco
        df_r["texto_full"] = (df_r["title"].astype(str) + " " + df_r["content"].astype(str)).str.lower()

        df_neg = df_r[df_r["score"] <= 3].copy()
        n_neg = len(df_neg)

        met = {
            "Banco": banco,
            "App_iOS_Nome": track_name,
            "App_iOS_ID": track_id,
            "Nota_AppStore": round(nota_ios, 2) if nota_ios else None,
            "Total_Avaliacoes_iOS": qtd_aval_ios,
            "Amostra_Reviews_iOS": len(df_r),
            "Pct_Negativos_iOS_1a3_%": round((n_neg / len(df_r)) * 100, 1) if len(df_r) else 0.0,
        }
        for cat, pat in CATEGORIAS_UX.items():
            hits = df_neg["texto_full"].str.contains(pat, regex=True, na=False).sum() if n_neg else 0
            met[cat + "_iOS_%"] = round((hits / n_neg) * 100, 1) if n_neg else 0.0

        resumo_ios.append(met)
        todos_reviews_ios.append(df_r[["Banco", "score", "at", "title", "content"]])

        print(f"  [OK] {banco:<16} | {track_name[:28]:<28} | Nota iOS: {met['Nota_AppStore']} | Negativos (1-3★): {met['Pct_Negativos_iOS_1a3_%']}% (n={len(df_r)})")
        time.sleep(0.3)

    except Exception as e:
        print(f"  [ERRO] {banco}: {e}")

df_ios = pd.DataFrame(resumo_ios)
pd.concat(todos_reviews_ios, ignore_index=True).to_csv("reviews_appstore_raw.csv", index=False, encoding="utf-8-sig")

# Cruza com a base consolidada anterior (BCB + Juros + Play Store)
df_base = pd.read_csv("cruzamento_completo_bcb_juros_playstore.csv")
df_master = df_base.merge(df_ios, on="Banco", how="left")
df_master["Gap_iOS_Android"] = (df_master["Nota_AppStore"] - df_master["Nota_PlayStore"]).round(2)

df_master.to_csv("base_master_bcb_juros_android_ios.csv", index=False, encoding="utf-8-sig")

cols_comparacao = [
    "Banco",
    "App_iOS_Nome",
    "Nota_PlayStore",
    "Nota_AppStore",
    "Gap_iOS_Android",
    "Pct_Reviews_Negativos_1a3_%",
    "Pct_Negativos_iOS_1a3_%",
    "UX_Design_Bugs_iOS_%",
    "Service_Design_Atendimento_iOS_%",
]
print("\n=== COMPARATIVO CROSS-PLATFORM: ANDROID (GOOGLE PLAY) x iOS (APP STORE) ===")
print(df_master[cols_comparacao].to_string(index=False))
print("\nBase final salva em: base_master_bcb_juros_android_ios.csv")