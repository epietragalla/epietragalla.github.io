import pandas as pd

df = pd.read_csv("bancos_alvo.csv", sep=";", encoding="utf-8-sig")
df["app_id"] = df["app_id"].astype(str).str.strip()

# 1. Apps que estavam como NAO (por causa da busca cruzada) e devem ser SIM
ativar_ids = {
    "com.mercadopago.wallet",        # Mercado Pago (Google Play)
    "br.com.bancobmg.bancodigital",  # Banco BMG (Google Play)
    "1410400504",                    # Banco Pan (Apple)
    "1300713021",                    # XP Investimentos (Apple)
    "474507966",                     # Itaú Personnalité (Apple)
    "490813624",                     # CAIXA tradicional (Apple)
    "br.gov.caixa.superapp",         # Novo App CAIXA (Google Play)
    "br.com.sicredi.app",            # Sicredi X (Google Play)
    "1481471046",                    # Sicredi X (Apple)
}

# 2. Apps errados que estavam como SIM
desativar_ids = {
    "1487036191",  # App austríaco "WILL" (Raiffeisen) que entrou no lugar do Will Bank
}

df.loc[df["app_id"].isin(ativar_ids), "incluir"] = "SIM"
df.loc[df["app_id"].isin(desativar_ids), "incluir"] = "NAO"

# 3. Corrige o rótulo (termo_busca) dos apps que vieram na busca de outro banco
correcao_nome = {
    "com.mercadopago.wallet": "Mercado Pago",
    "br.com.bancobmg.bancodigital": "Banco BMG",
    "1410400504": "Banco Pan",
    "1300713021": "XP Investimentos",
    "474507966": "Itaú Personnalité",
    "br.gov.caixa.superapp": "Novo App CAIXA",
    "6752422663": "Novo App CAIXA",
    "br.com.sicredi.app": "Sicredi X",
    "1481471046": "Sicredi X",
}
for aid, nome_correto in correcao_nome.items():
    df.loc[df["app_id"] == aid, "termo_busca"] = nome_correto

df.to_csv("bancos_alvo.csv", index=False, encoding="utf-8-sig", sep=";")

# Exibe a lista final validada
df_sim = df[df["incluir"] == "SIM"].sort_values(["termo_busca", "loja"])
print(f"Lista corrigida! Total de apps marcados como SIM: {len(df_sim)}\n")
for row in df_sim.itertuples(index=False):
    print(f"- {row.termo_busca:22s} | {row.loja:15s} | {row.app_id:30s} | {row.nome_app}")