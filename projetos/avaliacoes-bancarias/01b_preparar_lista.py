import pandas as pd

# Lê os 301 candidatos descobertos
df = pd.read_csv("dados_brutos/apps_descobertos.csv", sep=";", encoding="utf-8-sig")

# Mantém apenas os 2 primeiros resultados de cada busca por loja
df_top = df[df["posicao_busca"] <= 2].copy()

# Remove aplicativos repetidos (mantendo a primeira aparição)
df_top = df_top.drop_duplicates(subset=["loja", "app_id"], keep="first")

# Pré-marca SIM apenas para o 1º resultado da busca
df_top["incluir"] = df_top["posicao_busca"].apply(lambda x: "SIM" if x == 1 else "NAO")

# Organiza as colunas para leitura rápida no Excel
colunas = [
    "incluir",
    "termo_busca",
    "loja",
    "posicao_busca",
    "nome_app",
    "app_id",
    "desenvolvedor",
    "nota_media",
    "qtd_avaliacoes_ou_instalacoes",
    "url",
]
df_top = df_top[colunas]

df_top.to_csv("bancos_alvo.csv", index=False, encoding="utf-8-sig", sep=";")

print(f"Arquivo 'bancos_alvo.csv' criado com {len(df_top)} linhas para revisão.")
print(f"Apps pré-marcados como SIM: {(df_top['incluir'] == 'SIM').sum()}")