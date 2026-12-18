import os
import pandas as pd

PASTA = "dados_consolidados"
SAIDA = os.path.join(PASTA, "resumo_para_analise.txt")

diag = pd.read_csv(os.path.join(PASTA, "resumo_diagnostico_bancos.csv"), sep=";", encoding="utf-8-sig")
seg_dores = pd.read_csv(os.path.join(PASTA, "ranking_dores_por_segmento.csv"), sep=";", encoding="utf-8-sig")
banco_dores = pd.read_csv(os.path.join(PASTA, "ranking_dores_por_banco.csv"), sep=";", encoding="utf-8-sig")
gap = pd.read_csv(os.path.join(PASTA, "gap_android_vs_ios.csv"), sep=";", encoding="utf-8-sig")
crises = pd.read_csv(os.path.join(PASTA, "detector_crises_2026.csv"), sep=";", encoding="utf-8-sig")
verbs = pd.read_csv(os.path.join(PASTA, "amostra_qualitativa_top_curtidas.csv"), sep=";", encoding="utf-8-sig")

linhas = []
linhas.append("=== 1. TOTAIS GERAIS ===")
total_geral = int(diag["total_avaliacoes"].sum())
por_loja = diag.groupby("loja")["total_avaliacoes"].sum().to_dict()
linhas.append(f"Total avaliacoes 2026: {total_geral:,} | Por loja: {por_loja}")
linhas.append(f"Total reclamacoes (1-3* com texto): {int(banco_dores['total_reclamacoes_texto'].sum()):,}")

linhas.append("\n=== 2. DIAGNOSTICO POR BANCO E LOJA ===")
for _, r in diag.iterrows():
    resp = f"{r['taxa_resposta_google_pct']:.1f}%" if pd.notna(r["taxa_resposta_google_pct"]) else "N/A"
    d_ini = str(r["data_mais_antiga"])[:10]
    d_fim = str(r["data_mais_recente"])[:10]
    linhas.append(
        f"{r['segmento']} | {r['banco_app']} | {r['loja']} | n={int(r['total_avaliacoes'])} | "
        f"nota={r['nota_media']} | detr={r['pct_detratores']}% | resp_gp={resp} | {d_ini}..{d_fim}"
    )

linhas.append("\n=== 3. DORES POR SEGMENTO (%) ===")
linhas.append(seg_dores.to_string(index=False))

linhas.append("\n=== 4. DORES POR BANCO (%) ===")
linhas.append(banco_dores.to_string(index=False))

linhas.append("\n=== 5. GAP ANDROID vs IOS ===")
linhas.append(gap.to_string(index=False))

linhas.append("\n=== 6. TOP 20 CRISES DETECTADAS EM 2026 ===")
linhas.append(crises.head(20).to_string(index=False))

linhas.append("\n=== 7. TOP 15 RECLAMACOES MAIS CURTIDAS (AMOSTRA) ===")
verbs_top = verbs.sort_values("curtidas", ascending=False).head(15)
for _, r in verbs_top.iterrows():
    txt = str(r["texto_completo"]).replace("\n", " ").replace("\r", " ")[:220]
    linhas.append(
        f"[{r['banco_app']} | {r['loja']} | {str(r['data_avaliacao'])[:10]} | "
        f"nota={r['nota']} | curtidas={r['curtidas']} | {r['categorias_encontradas']}] {txt}"
    )

texto_final = "\n".join(linhas)
with open(SAIDA, "w", encoding="utf-8") as f:
    f.write(texto_final)

print(f"Resumo gerado com sucesso em: {SAIDA} ({len(texto_final):,} caracteres)")