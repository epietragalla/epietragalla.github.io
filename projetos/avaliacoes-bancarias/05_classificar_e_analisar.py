import os
import re
import unicodedata
import pandas as pd

PASTA = "dados_consolidados"
ARQ_COMPLETO = os.path.join(PASTA, "avaliacoes_2026_completo.csv")
ARQ_RECLAMACOES = os.path.join(PASTA, "reclamacoes_2026_notas_1_a_3.csv")


def normalizar_texto(s):
    if not isinstance(s, str):
        return ""
    s_nfkd = unicodedata.normalize("NFKD", s.lower())
    return "".join(c for c in s_nfkd if not unicodedata.combining(c))


# Taxonomia de UX, UI, Produto e Service Design (palavras já sem acento)
TAXONOMIA = {
    "cat_estabilidade_bugs": (
        "Estabilidade & Performance",
        r"\b(trava\w*|lent[oa]|lentidao|demora\w* para abrir|fecha\w* sozinh\w*|crash\w*|"
        r"tela branca|tela preta|carregando|nao abre|nao carrega|erro inesperado|"
        r"bug\w*|instavel|instabilidade|fora do ar|caiu|indisponivel|atualiz\w*|"
        r"nao funciona|parou de funcionar|congela\w*|pessimo desempenho)\b"
    ),
    "cat_acesso_seguranca": (
        "Acesso, Login & Segurança",
        r"\b(senha|login|entrar|nao entra|acessar|acesso|biometria|digital|facial|"
        r"rosto|selfie|prova de vida|token|itoken|sms|codigo de verificacao|"
        r"trocar de celular|novo celular|outro aparelho|dispositivo|autoriz\w*|"
        r"bloquead\w*|bloqueio|bloquearam|desbloquear|fraude|golpe|invadiram|hack\w*|seguranca)\b"
    ),
    "cat_pix_transferencias": (
        "Pix & Transferências",
        r"\b(pix|chave pix|qr\s?code|qrcode|transferencia\w*|transferir|ted|comprovante|"
        r"limite do pix|pix automatico)\b"
    ),
    "cat_cartoes_fatura": (
        "Cartões, Fatura & Limite",
        r"\b(cartao|cartoes|fatura\w*|limite|credito|debito|cartao virtual|apple pay|"
        r"google pay|carteira digital|aproximacao|compra negada|anuidade|parcela\w*)\b"
    ),
    "cat_pagamentos_servicos": (
        "Pagamentos, Boletos & Serviços",
        r"\b(boleto\w*|pagar conta|codigo de barras|leitor|recarga|debito automatico|"
        r"extrato|saldo|rendimento|caixinha\w*|investimento\w*|cdb|emprestimo\w*|financiamento)\b"
    ),
    "cat_ui_usabilidade": (
        "UI, Usabilidade & Navegação",
        r"\b(confus\w*|dificil de achar|sumiu|esconderam|tiraram|mudaram tudo|layout|"
        r"interface|design|menu|botao|propaganda\w*|anuncio\w*|banner\w*|pop\s?up|"
        r"poluido|letra pequena|acessibilidade|mensagem de erro|pouco intuitivo|navegacao)\b"
    ),
    "cat_atendimento_service": (
        "Atendimento, Bot & Service Design",
        r"\b(atendimento|atendente\w*|suporte|chat|chatbot|robo\w*|bot|humano|"
        r"falar com alguem|ninguem resolve|sac|ouvidoria|0800|agencia|gerente|"
        r"fila|resposta automatica|mandam ligar|procurar uma agencia)\b"
    ),
    "cat_tarifas_politicas": (
        "Tarifas, Cobrança & Políticas",
        r"\b(taxa\w*|tarifa\w*|juros|cobranca indevida|cobraram|estorno|reembolso|"
        r"cancelamento|cancelar conta|encerrar conta|dinheiro preso|retencao|"
        r"nao devolvem|bloquearam meu dinheiro|fgc)\b"
    ),
    "cat_migracao_app": (
        "Migração / Novo App",
        r"\b(app antigo|aplicativo antigo|novo app|novo aplicativo|migrar|migracao|"
        r"obrigam a baixar|unificar|versao anterior)\b"
    ),
}

print("1/5 Carregando bases consolidadas...")
df_all = pd.read_csv(ARQ_COMPLETO, sep=";", encoding="utf-8-sig", dtype=str, keep_default_na=False)
df_all["nota"] = pd.to_numeric(df_all["nota"], errors="coerce")
df_all["curtidas"] = pd.to_numeric(df_all["curtidas"], errors="coerce").fillna(0).astype(int)
df_all["foi_respondido"] = df_all["foi_respondido"].str.lower() == "true"

df_recl = pd.read_csv(ARQ_RECLAMACOES, sep=";", encoding="utf-8-sig", dtype=str, keep_default_na=False)
df_recl["nota"] = pd.to_numeric(df_recl["nota"], errors="coerce")
df_recl["curtidas"] = pd.to_numeric(df_recl["curtidas"], errors="coerce").fillna(0).astype(int)

print(f"  - Base completa: {len(df_all):,} avaliações")
print(f"  - Base qualitativa (1-3★ com texto): {len(df_recl):,} reclamações\n")

print("2/5 Classificando reclamações na taxonomia de UX/UI/Service Design...")
texto_norm = df_recl["texto_completo"].map(normalizar_texto)

cols_cat = []
nomes_legiveis = {}
for col, (nome_legivel, padrao) in TAXONOMIA.items():
    regex = re.compile(padrao)
    df_recl[col] = texto_norm.str.contains(regex, regex=True, na=False)
    cols_cat.append(col)
    nomes_legiveis[col] = nome_legivel

df_recl["qtd_categorias"] = df_recl[cols_cat].sum(axis=1)
df_recl["classificada"] = df_recl["qtd_categorias"] > 0

def listar_categorias(row):
    achadas = [nomes_legiveis[c] for c in cols_cat if row[c]]
    return " | ".join(achadas) if achadas else "Outras / Genérica"

df_recl["categorias_encontradas"] = df_recl.apply(listar_categorias, axis=1)

arq_class = os.path.join(PASTA, "reclamacoes_classificadas_2026.csv")
df_recl.to_csv(arq_class, index=False, encoding="utf-8-sig", sep=";")

taxa_cobertura = df_recl["classificada"].mean() * 100
print(f"  - Taxa de classificação automática (com ao menos 1 tema): {taxa_cobertura:.1f}%")

print("\n3/5 Gerando matrizes de Benchmarking por Banco e Segmento...")
# Por Banco (% das reclamações do banco que mencionam cada tema)
agg_dict = {"review_id": "count"}
for c in cols_cat:
    agg_dict[c] = "mean"

por_banco = df_recl.groupby(["segmento", "banco_app"], as_index=False).agg(agg_dict)
por_banco = por_banco.rename(columns={"review_id": "total_reclamacoes_texto"})
for c in cols_cat:
    por_banco[nomes_legiveis[c] + " (%)"] = (por_banco[c] * 100).round(2)
    por_banco = por_banco.drop(columns=[c])
por_banco = por_banco.sort_values("total_reclamacoes_texto", ascending=False)
por_banco.to_csv(os.path.join(PASTA, "ranking_dores_por_banco.csv"), index=False, encoding="utf-8-sig", sep=";")

# Por Segmento
por_seg = df_recl.groupby("segmento", as_index=False).agg(agg_dict)
por_seg = por_seg.rename(columns={"review_id": "total_reclamacoes_texto"})
for c in cols_cat:
    por_seg[nomes_legiveis[c] + " (%)"] = (por_seg[c] * 100).round(2)
    por_seg = por_seg.drop(columns=[c])
por_seg.to_csv(os.path.join(PASTA, "ranking_dores_por_segmento.csv"), index=False, encoding="utf-8-sig", sep=";")

print("4/5 Calculando Gap Android vs. iOS e Detector de Crises 2026...")
# Gap Android vs iOS
gap_base = df_all.groupby(["segmento", "banco_app", "loja"], as_index=False).agg(
    qtd=("review_id", "count"),
    nota_media=("nota", "mean"),
    pct_detratores=("nota", lambda s: (s <= 2).mean() * 100),
)
gap_piv = gap_base.pivot(index=["segmento", "banco_app"], columns="loja", values=["qtd", "nota_media", "pct_detratores"])
gap_piv.columns = [f"{m}_{l}" for m, l in gap_piv.columns]
gap_piv = gap_piv.reset_index()

if "nota_media_apple_app_store" in gap_piv.columns and "nota_media_google_play" in gap_piv.columns:
    gap_piv["delta_nota_ios_menos_android"] = (
        gap_piv["nota_media_apple_app_store"] - gap_piv["nota_media_google_play"]
    ).round(2)
for col_num in gap_piv.select_dtypes(include="number").columns:
    if "nota" in col_num or "pct" in col_num:
        gap_piv[col_num] = gap_piv[col_num].round(2)

gap_piv.to_csv(os.path.join(PASTA, "gap_android_vs_ios.csv"), index=False, encoding="utf-8-sig", sep=";")

# Detector de Crises Mensais (meses com aumento forte de detratores vs média do banco)
mensal = df_all.groupby(["banco_app", "loja", "ano_mes"], as_index=False).agg(
    qtd_mes=("review_id", "count"),
    nota_mes=("nota", "mean"),
    pct_detratores_mes=("nota", lambda s: (s <= 2).mean() * 100),
)
baseline = mensal.groupby(["banco_app", "loja"], as_index=False).agg(
    media_detratores_ano=("pct_detratores_mes", "mean"),
    media_qtd_mes=("qtd_mes", "mean"),
)
crises = mensal.merge(baseline, on=["banco_app", "loja"])
crises["desvio_detratores_pp"] = (crises["pct_detratores_mes"] - crises["media_detratores_ano"]).round(2)
crises["fator_volume"] = (crises["qtd_mes"] / crises["media_qtd_mes"]).round(2)
# Filtra meses relevantes (pelo menos 30 avaliações e salto de >= +10 pontos percentuais de detratores OU 1.8x volume)
crises_destaque = crises[
    (crises["qtd_mes"] >= 30) & ((crises["desvio_detratores_pp"] >= 10) | (crises["fator_volume"] >= 1.8))
].sort_values(["desvio_detratores_pp", "fator_volume"], ascending=False)
crises_destaque.to_csv(os.path.join(PASTA, "detector_crises_2026.csv"), index=False, encoding="utf-8-sig", sep=";")

print("5/5 Separando Top 15 reclamações mais curtidas por banco (Verbatims)...")
top_verbatims = (
    df_recl.sort_values(["banco_app", "curtidas", "nota"], ascending=[True, False, True])
    .groupby("banco_app", as_index=False)
    .head(15)
)
cols_verb = [
    "segmento", "banco_app", "loja", "data_avaliacao", "nota",
    "curtidas", "versao_app_review", "categorias_encontradas", "texto_completo"
]
top_verbatims[cols_verb].to_csv(
    os.path.join(PASTA, "amostra_qualitativa_top_curtidas.csv"),
    index=False, encoding="utf-8-sig", sep=";"
)

# ==========================================================
# IMPRESSÃO DO SUMÁRIO EXECUTIVO NO TERMINAL
# ==========================================================
print("\n" + "=" * 72)
print("SUMÁRIO EXECUTIVO — TAXONOMIA & MERCADO (2026)")
print("=" * 72)

print("\n1) TOP DORES GERAIS NAS RECLAMAÇÕES (1-3★ com texto):")
for col in cols_cat:
    pct = df_recl[col].mean() * 100
    qtd = int(df_recl[col].sum())
    print(f"  - {nomes_legiveis[col]:35s}: {pct:5.1f}% ({qtd:,d} menções)")

print("\n2) DORES POR SEGMENTO (% dentro das reclamações de cada segmento):")
for row in por_seg.itertuples(index=False):
    print(f"\n  [{row.segmento}] (n={row.total_reclamacoes_texto:,d} reclamações)")
    for c in cols_cat:
        nome_col_pct = nomes_legiveis[c] + " (%)"
        val = getattr(row, por_seg.columns.get_loc(nome_col_pct) if False else "Index", None)
    # Impressão limpa usando dict
for _, r in por_seg.iterrows():
    print(f"\n  [{r['segmento']}] (n={int(r['total_reclamacoes_texto']):,d} reclamações)")
    pares = [(nomes_legiveis[c], r[nomes_legiveis[c] + " (%)"]) for c in cols_cat]
    for nome_tema, val in sorted(pares, key=lambda x: x[1], reverse=True)[:5]:
        print(f"     • {nome_tema:33s}: {val:5.1f}%")

if "delta_nota_ios_menos_android" in gap_piv.columns:
    print("\n3) MAIORES GAPS ANDROID vs. iOS (iOS melhor que Android / Android melhor que iOS):")
    valid_gap = gap_piv.dropna(subset=["delta_nota_ios_menos_android"]).sort_values(
        "delta_nota_ios_menos_android", ascending=False
    )
    print("  Top 5 onde iOS tem nota MUITO MAIOR que Android:")
    for _, r in valid_gap.head(5).iterrows():
        print(f"     • {r['banco_app']:22s} | iOS: {r['nota_media_apple_app_store']:.2f} vs Android: {r['nota_media_google_play']:.2f} (Δ {r['delta_nota_ios_menos_android']:+.2f})")
    print("  Top 5 onde Android tem nota MAIOR que iOS (ou menor gap):")
    for _, r in valid_gap.tail(5).iterrows():
        print(f"     • {r['banco_app']:22s} | iOS: {r['nota_media_apple_app_store']:.2f} vs Android: {r['nota_media_google_play']:.2f} (Δ {r['delta_nota_ios_menos_android']:+.2f})")

print("\n4) TOP 10 PICOS DE CRISE DETECTADOS EM 2026:")
for _, r in crises_destaque.head(10).iterrows():
    print(
        f"  • {r['ano_mes']} | {r['banco_app']:20s} ({r['loja']:15s}) | "
        f"Detratores: {r['pct_detratores_mes']:5.1f}% ({r['desvio_detratores_pp']:+.1f}pp vs média) | "
        f"Vol: {int(r['qtd_mes']):,d} ({r['fator_volume']:.1f}x média)"
    )

print("\nConcluído! Todos os arquivos analíticos estão em 'dados_consolidados/'.")