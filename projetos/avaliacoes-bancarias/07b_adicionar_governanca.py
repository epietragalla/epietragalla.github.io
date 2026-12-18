import os
import re
import pandas as pd

ARQ_HTML = "relatorio/index.html"
ARQ_DIAG = "dados_consolidados/resumo_diagnostico_bancos.csv"

if not os.path.exists(ARQ_HTML):
    raise FileNotFoundError("Arquivo 'relatorio/index.html' não encontrado. Rode o passo 07 antes.")

# Lê as datas reais da base para listar dinamicamente exceções de janela temporal
diag = pd.read_csv(ARQ_DIAG, sep=";", encoding="utf-8-sig")
diag["d_ini"] = diag["data_mais_antiga"].astype(str).str.slice(0, 10)
diag["d_fim"] = diag["data_mais_recente"].astype(str).str.slice(0, 10)

# Apps que começaram depois de 05/01/2026 ou terminaram antes de 14/12/2026 ou só existem em 1 loja
excecoes = diag[(diag["d_ini"] > "2026-01-05") | (diag["d_fim"] < "2026-12-14")].sort_values(["banco_app", "loja"])

linhas_excecoes_html = []
for _, r in excecoes.iterrows():
    loja_leg = "Google Play" if r["loja"] == "google_play" else "Apple App Store"
    obs = "Lançado no fim de 2026" if "Novo App" in r["banco_app"] else "Baixo volume no início/fim do período (sem novos reviews nessas datas)"
    linhas_excecoes_html.append(
        f"<tr><td><b>{r['banco_app']}</b></td><td>{loja_leg}</td>"
        f"<td>{r['d_ini']}</td><td>{r['d_fim']}</td><td class='num'>{int(r['total_avaliacoes']):,}</td>"
        f"<td>{obs}</td></tr>"
    )

# Adiciona explicitamente Will Bank (ausência no iOS)
will_gp = diag[(diag["banco_app"] == "Will Bank") & (diag["loja"] == "google_play")]
if not will_gp.empty:
    rw = will_gp.iloc[0]
    linhas_excecoes_html.append(
        f"<tr><td><b>Will Bank</b></td><td>Apple App Store</td><td>—</td><td>—</td>"
        f"<td class='num'>0</td><td>Liquidado pelo BC em jan/2026; app removido da App Store (presente apenas no Android: {rw['d_ini']} a {rw['d_fim']}).</td></tr>"
    )

tabela_excecoes_html = "\n".join(linhas_excecoes_html)

EXTRA_CSS = """
/* START_GOV_CSS */
    .lineage-flow {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 14px;
      margin: 18px 0;
    }
    .lineage-step {
      background: var(--surface-alt);
      border: 1px solid var(--border);
      border-top: 4px solid var(--primary);
      border-radius: 10px;
      padding: 14px 16px;
      font-size: 0.85rem;
    }
    .lineage-step .step-num {
      font-size: 0.72rem;
      font-weight: 800;
      text-transform: uppercase;
      color: var(--primary);
      letter-spacing: 0.05em;
      margin-bottom: 4px;
    }
    .lineage-step code {
      display: inline-block;
      background: white;
      border: 1px solid var(--border);
      padding: 1px 6px;
      border-radius: 5px;
      font-size: 0.76rem;
      margin-top: 4px;
    }
    .gov-sub { margin-top: 26px; }
    .gov-sub h3 { margin: 0 0 10px; font-size: 1.18rem; color: var(--text); }
/* END_GOV_CSS */
"""

SEC_GOVERNANCA = f"""<!-- START_GOVERNANCA -->
    <section id="governanca">
      <span class="sec-tag">Anexo Técnico • Governança &amp; Transparência</span>
      <h2>Linhagem dos Dados, Janelas Temporais, Vieses e Dicionário</h2>
      <p class="sec-lead">
        Documentação completa de rastreabilidade do pipeline de dados, recortes de período, limitações metodológicas
        e definição técnica de todos os campos gerados no estudo.
      </p>

      <!-- 1. LINHAGEM DOS DADOS -->
      <div class="card">
        <h3 style="margin-top:0;">1. Linhagem dos Dados (Data Lineage)</h3>
        <p style="font-size:0.9rem;color:var(--muted);margin-top:0;">
          Todo o conjunto de dados foi construído de forma reprodutível em 5 estágios encadeados, desde a descoberta dos identificadores nas lojas até a geração deste relatório:
        </p>

        <div class="lineage-flow">
          <div class="lineage-step">
            <div class="step-num">Etapa 1 • Descoberta</div>
            <b>Curadoria de Apps</b><br/>
            Busca de 30+ instituições na Google Play e iTunes Search API (301 candidatos). Auditoria de duplicados, remoção de apps PJ/Cartões e validação de <b>63 perfis oficiais</b> (32 apps de 28 instituições).
            <br/><code>01_descobrir_ids.py</code> <code>01c_corrigir_lista.py</code>
          </div>
          <div class="lineage-step" style="border-top-color:#2563EB;">
            <div class="step-num">Etapa 2 • Extração Android</div>
            <b>Google Play Store</b><br/>
            Paginação reversa (lotes de 200, ordenação <i>Newest</i>) via <code>google-play-scraper</code> até cruzar 01/01/2026. Descarte de <code>userName</code> na coleta (LGPD). Resultado: <b>781.107 registros</b>.
            <br/><code>02_coletar_google.py</code>
          </div>
          <div class="lineage-step" style="border-top-color:#E11D48;">
            <div class="step-num">Etapa 3 • Extração iOS</div>
            <b>Apple App Store (Dupla)</b><br/>
            Camada RSS (<code>mostrecent</code> + <code>mosthelpful</code>, até 500/ordem) preservando <code>im:version</code> + Camada Profunda via <code>MZStore userReviewsRow</code> (<code>X-Apple-Store-Front: 143503-15,29</code>) para superar o limite de 500. Resultado: <b>61.931 registros únicos</b>.
            <br/><code>03_coletar_apple.py</code> <code>03b_coletar_apple_profundo.py</code>
          </div>
          <div class="lineage-step" style="border-top-color:#7C3AED;">
            <div class="step-num">Etapa 4 • Consolidação</div>
            <b>Limpeza &amp; Enriquecimento</b><br/>
            União das 3 fontes, deduplicação por <code>(app_id, review_id)</code> priorizando registros RSS com versão do app, conversão de fuso para <code>UTC-3</code> (Brasília), filtro estrito de 2026 e mapeamento de Segmento/Instituição.
            <br/><code>04_consolidar_e_diagnostico.py</code>
          </div>
          <div class="lineage-step" style="border-top-color:#059669;">
            <div class="step-num">Etapa 5 • Analytics &amp; NLP</div>
            <b>Taxonomia &amp; Visualização</b><br/>
            Normalização Unicode (sem acentos), classificação multirrótulo em 9 pilares de UX/UI/Service Design sobre <b>239.382 reclamações (1–3★)</b>, detecção de crises e exportação dos 6 PNGs + HTML.
            <br/><code>05_classificar_e_analisar.py</code> <code>07_gerar_relatorio_e_graficos.py</code>
          </div>
        </div>
      </div>

      <!-- 2. JANELAS TEMPORAIS -->
      <div class="card gov-sub">
        <h3>2. Janelas Temporais e Cobertura</h3>
        <div class="grid-2">
          <div>
            <ul style="padding-left:18px;font-size:0.9rem;margin-top:0;">
              <li><b>Janela Principal da Pesquisa:</b> <code>01/01/2026</code> a <code>17/12/2026</code> (351 dias corridos, padronizados no fuso horário de Brasília <code>UTC-3</code>).</li>
              <li><b>Mês de Dezembro/2026 Parcial:</b> Como a extração foi encerrada entre <b>16 e 17/12/2026</b>, dezembro contém ~16 dias. Quedas de volume absoluto em <code>2026-12</code> são efeito de janela incompleta (não queda real de uso).</li>
              <li><b>Captura da Nota Vitrine:</b> As notas históricas consolidadas das lojas (<code>nota_vitrine</code> em <code>bancos_alvo.csv</code>) foram capturadas em <code>18/12/2026</code>.</li>
            </ul>
          </div>
          <div>
            <div class="insight-box warning" style="margin-top:0;">
              <strong>Atenção na Leitura Temporal</strong>
              Na detecção de crises de <code>2026-12</code> (como o <b>Banco Pan</b> no Android, que saltou para 74,0% de detratores com 1.190 avaliações), o sinal relevante é o salto percentual de detratores (<code>+42,3 pp</code>), mesmo com volume mensal ainda parcial.
            </div>
          </div>
        </div>

        <p style="font-size:0.86rem;color:var(--muted);margin:10px 0 8px;"><b>Exceções de Janela Observadas na Base (geradas automaticamente do diagnóstico):</b></p>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Banco / App</th>
                <th>Loja</th>
                <th>Data Mais Antiga</th>
                <th>Data Mais Recente</th>
                <th class="num">Total</th>
                <th>Motivo / Observação</th>
              </tr>
            </thead>
            <tbody>
              {tabela_excecoes_html}
            </tbody>
          </table>
        </div>
      </div>

      <!-- 3. VIESES E LIMITAÇÕES -->
      <div class="card gov-sub">
        <h3>3. Vieses, Limitações e Cuidados Metodológicos</h3>
        <div class="grid-2">
          <div class="insight-box" style="margin:0;">
            <strong>Viés de Plataforma e Autosseleção (Android vs. iOS)</strong>
            Os feeds públicos retornam apenas avaliações <b>com texto</b>. Na Apple App Store, o prompt nativo absorve notas 5★ silenciosas apenas na Vitrine, concentrando o feed escrito em usuários insatisfeitos (média de 93,9 caracteres e apenas 19,6% de elogios 5★ ultra-curtos vs. 41,2% no Android). <i>Cuidado: nunca compare volume absoluto Android vs. iOS sem contextualizar essa mecânica.</i>
          </div>
          <div class="insight-box" style="margin:0;border-left-color:var(--purple);background:#F5F3FF;">
            <strong>Assimetria de Metadados entre Lojas</strong>
            <ul>
              <li style="font-size:0.86rem;"><b>Respostas dos Bancos:</b> Apenas a Google Play expõe <code>resposta_banco</code>. A métrica de taxa de resposta refere-se exclusivamente ao Android.</li>
              <li style="font-size:0.86rem;"><b>Versão do App (iOS):</b> Disponível apenas para os registros capturados via camada RSS (~500 mais recentes/úteis); fica vazia na coleta histórica profunda (<code>userReviewsRow</code>).</li>
            </ul>
          </div>
          <div class="insight-box warning" style="margin:0;">
            <strong>Limitações da Classificação por Regras (NLP/Regex)</strong>
            A taxonomia multirrótulo em 9 pilares garante consistência e auditoria em 239 mil textos, mas depende de vocabulário mapeado: queixas muito genéricas (ex: <i>"lixo"</i>, <i>"péssimo"</i>) ficam sem tema, e sarcasmo/gírias raras podem escapar. Uma avaliação que cite dois temas (ex: Pix + Chatbot) soma em ambos.
          </div>
          <div class="insight-box" style="margin:0;border-left-color:var(--success);background:var(--success-soft);">
            <strong>Privacidade (LGPD) &amp; Viés Temporal de Curtidas</strong>
            Nomes públicos de usuários foram descartados na origem; apenas <code>review_id</code> e o conteúdo público da avaliação foram mantidos. Sobre <code>curtidas</code>: avaliações publicadas no início de 2026 tiveram mais meses de exposição para acumular votos úteis do que avaliações de novembro/dezembro.
          </div>
        </div>
      </div>

      <!-- 4. DICIONÁRIO DE DADOS -->
      <div class="card gov-sub">
        <h3>4. Dicionário de Dados</h3>
        <p style="font-size:0.88rem;color:var(--muted);margin-top:0;">
          Referência completa dos campos das tabelas em <code>dados_consolidados/</code>. Use a busca abaixo para localizar qualquer variável rapidamente.
        </p>
        <div class="controls">
          <input type="text" id="busca-dicionario" placeholder="Filtrar campo, tabela ou descrição (ex: review_id, cat_, delta)..." style="min-width:320px;" />
          <select id="filtro-tabela-dic">
            <option value="TODOS">Todas as Tabelas</option>
            <option value="Base Principal">Base Principal (avaliacoes_2026_completo)</option>
            <option value="Classificação NLP">Classificação NLP (reclamacoes_classificadas_2026)</option>
            <option value="Métricas Derivadas">Métricas Derivadas (Resumos / Gap / Crises)</option>
          </select>
        </div>
        <div class="table-wrap">
          <table id="tabela-dicionario">
            <thead>
              <tr>
                <th>Campo / Coluna</th>
                <th>Grupo / Arquivo</th>
                <th>Tipo</th>
                <th>Origem</th>
                <th>Descrição &amp; Regra de Negócio</th>
              </tr>
            </thead>
            <tbody></tbody>
          </table>
        </div>
      </div>
    </section>
<!-- END_GOVERNANCA -->"""

EXTRA_JS = """
<!-- START_GOV_JS -->
  <script>
    (function() {
      const DICIONARIO = [
        // Base Principal (04_consolidar_e_diagnostico.py)
        { campo: "loja", grupo: "Base Principal", tipo: "string", origem: "Coleta", desc: "Plataforma de origem: 'google_play' ou 'apple_app_store'." },
        { campo: "segmento", grupo: "Base Principal", tipo: "string", origem: "Enriquecimento", desc: "Classificação de mercado: Tradicional / Público, Digital / Fintech, Investimentos / Private ou Cooperativa." },
        { campo: "instituicao", grupo: "Base Principal", tipo: "string", origem: "Enriquecimento", desc: "Grupo controlador da instituição (ex: Caixa Econômica Federal agrupa CAIXA, Novo App CAIXA e CAIXA Tem)." },
        { campo: "banco_app", grupo: "Base Principal", tipo: "string", origem: "Curadoria", desc: "Nome padronizado do aplicativo analisado (32 apps únicos)." },
        { campo: "nome_app", grupo: "Base Principal", tipo: "string", origem: "Loja", desc: "Título oficial exibido na loja no momento da coleta." },
        { campo: "app_id", grupo: "Base Principal", tipo: "string", origem: "Loja", desc: "Identificador único do aplicativo (package name no Android; trackId numérico no iOS)." },
        { campo: "review_id", grupo: "Base Principal", tipo: "string", origem: "Loja", desc: "ID único da avaliação na loja; usado como chave de deduplicação (app_id + review_id)." },
        { campo: "data_avaliacao", grupo: "Base Principal", tipo: "datetime", origem: "Loja", desc: "Data e hora da avaliação convertida para Horário de Brasília (UTC-3), formato YYYY-MM-DD HH:MM:SS." },
        { campo: "ano_mes", grupo: "Base Principal", tipo: "string", origem: "Derivado", desc: "Ano e mês da avaliação (2026-01 a 2026-12) para agregações temporais." },
        { campo: "nota", grupo: "Base Principal", tipo: "integer", origem: "Loja", desc: "Nota atribuída pelo usuário na escala de 1 a 5 estrelas." },
        { campo: "grupo_nota", grupo: "Base Principal", tipo: "string", origem: "Derivado", desc: "Agrupamento: 'Detrator (1-2)', 'Neutro (3)' ou 'Promotor (4-5)'." },
        { campo: "texto_completo", grupo: "Base Principal", tipo: "string", origem: "Derivado", desc: "Comentário integral. Na Apple, concatena 'titulo_comentario — comentario' quando distintos." },
        { campo: "tem_texto", grupo: "Base Principal", tipo: "boolean", origem: "Derivado", desc: "Indica se texto_completo não está vazio após remoção de espaços." },
        { campo: "curtidas", grupo: "Base Principal", tipo: "integer", origem: "Loja", desc: "Quantidade de votos úteis/curtidas recebidos pela avaliação (thumbsUpCount / voteSum)." },
        { campo: "versao_app_review", grupo: "Base Principal", tipo: "string", origem: "Loja", desc: "Versão do aplicativo no momento do review (no iOS, disponível apenas para registros capturados via RSS)." },
        { campo: "foi_respondido", grupo: "Base Principal", tipo: "boolean", origem: "Derivado", desc: "Verdadeiro quando loja=='google_play' e resposta_banco não está vazio." },
        { campo: "resposta_banco", grupo: "Base Principal", tipo: "string", origem: "Google Play", desc: "Texto da réplica oficial do banco na Google Play Store (vazio na Apple)." },
        { campo: "data_resposta", grupo: "Base Principal", tipo: "datetime", origem: "Google Play", desc: "Data e hora da resposta do banco na Google Play Store." },

        // Classificação NLP (05_classificar_e_analisar.py)
        { campo: "cat_estabilidade_bugs", grupo: "Classificação NLP", tipo: "boolean", origem: "Regex NLP", desc: "Verdadeiro se cita travamento, lentidão, crash, tela branca, fora do ar ou erro após atualização." },
        { campo: "cat_acesso_seguranca", grupo: "Classificação NLP", tipo: "boolean", origem: "Regex NLP", desc: "Verdadeiro se cita login, senha, biometria, reconhecimento facial, token, troca de aparelho, bloqueio ou fraude." },
        { campo: "cat_pix_transferencias", grupo: "Classificação NLP", tipo: "boolean", origem: "Regex NLP", desc: "Verdadeiro se cita Pix, chave Pix, QR Code, transferência, TED ou comprovante." },
        { campo: "cat_cartoes_fatura", grupo: "Classificação NLP", tipo: "boolean", origem: "Regex NLP", desc: "Verdadeiro se cita cartão de crédito/débito, fatura, limite, cartão virtual, Apple/Google Pay ou anuidade." },
        { campo: "cat_pagamentos_servicos", grupo: "Classificação NLP", tipo: "boolean", origem: "Regex NLP", desc: "Verdadeiro se cita boletos, código de barras, extrato, saldo, investimentos, caixinhas ou empréstimos." },
        { campo: "cat_ui_usabilidade", grupo: "Classificação NLP", tipo: "boolean", origem: "Regex NLP", desc: "Verdadeiro se cita layout confuso, função escondida, banners/propagandas, pop-ups, botão ou acessibilidade." },
        { campo: "cat_atendimento_service", grupo: "Classificação NLP", tipo: "boolean", origem: "Regex NLP", desc: "Verdadeiro se cita atendimento, suporte, chat, chatbot/robô, humano, 0800, ouvidoria, agência ou gerente." },
        { campo: "cat_tarifas_politicas", grupo: "Classificação NLP", tipo: "boolean", origem: "Regex NLP", desc: "Verdadeiro se cita taxas, tarifas, juros, cobrança indevida, estorno, cancelamento ou dinheiro retido." },
        { campo: "cat_migracao_app", grupo: "Classificação NLP", tipo: "boolean", origem: "Regex NLP", desc: "Verdadeiro se cita migração de aplicativo, app antigo vs. novo app ou unificação forçada." },
        { campo: "qtd_categorias", grupo: "Classificação NLP", tipo: "integer", origem: "Derivado", desc: "Soma de pilares identificados na mesma reclamação (varia de 0 a 9 — classificação multirrótulo)." },
        { campo: "classificada", grupo: "Classificação NLP", tipo: "boolean", origem: "Derivado", desc: "Verdadeiro quando qtd_categorias > 0." },
        { campo: "categorias_encontradas", grupo: "Classificação NLP", tipo: "string", origem: "Derivado", desc: "Lista legível separada por ' | ' dos temas encontrados, ou 'Outras / Genérica'." },

        // Métricas Derivadas
        { campo: "nota_vitrine_gp / ios", grupo: "Métricas Derivadas", tipo: "float", origem: "bancos_alvo.csv", desc: "Nota histórica acumulada exibida na vitrine da loja em 18/12/2026 (inclui toques em estrelas sem texto)." },
        { campo: "pct_detratores", grupo: "Métricas Derivadas", tipo: "float", origem: "Agregação", desc: "Percentual de avaliações com nota 1 ou 2 estrelas sobre o total do recorte." },
        { campo: "taxa_resposta_google_pct", grupo: "Métricas Derivadas", tipo: "float", origem: "Agregação", desc: "Percentual de avaliações na Google Play respondidas pelo banco em 2026." },
        { campo: "delta_nota_ios_menos_android", grupo: "Métricas Derivadas", tipo: "float", origem: "Gap", desc: "Diferença entre a nota média escrita no iOS e no Android (valores negativos indicam nota menor no iOS)." },
        { campo: "desvio_detratores_pp", grupo: "Métricas Derivadas", tipo: "float", origem: "Crises", desc: "Diferença em pontos percentuais do % de detratores no mês frente à média anual daquele banco/loja." },
        { campo: "fator_volume", grupo: "Métricas Derivadas", tipo: "float", origem: "Crises", desc: "Razão entre o volume de avaliações no mês e a média mensal do próprio banco/loja no ano." }
      ];

      const tbody = document.querySelector("#tabela-dicionario tbody");
      const inp = document.getElementById("busca-dicionario");
      const sel = document.getElementById("filtro-tabela-dic");
      if (!tbody) return;

      const escHtml = (s) => String(s || "").replace(/[&<>"']/g, m => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[m]));

      function renderDic() {
        const q = inp.value.toLowerCase().trim();
        const g = sel.value;
        const filtrados = DICIONARIO.filter(d =>
          (g === "TODOS" || d.grupo === g) &&
          (d.campo.toLowerCase().includes(q) || d.desc.toLowerCase().includes(q) || d.origem.toLowerCase().includes(q))
        );
        tbody.innerHTML = filtrados.map(d => `
          <tr>
            <td><code><b>${escHtml(d.campo)}</b></code></td>
            <td>${escHtml(d.grupo)}</td>
            <td><span style="color:var(--muted);font-family:monospace;">${escHtml(d.tipo)}</span></td>
            <td>${escHtml(d.origem)}</td>
            <td>${escHtml(d.desc)}</td>
          </tr>
        `).join("");
      }

      inp.addEventListener("input", renderDic);
      sel.addEventListener("change", renderDic);
      renderDic();
    })();
  </script>
<!-- END_GOV_JS -->
"""

with open(ARQ_HTML, "r", encoding="utf-8") as f:
    html = f.read()

# 1. Link na barra de navegação superior
if 'href="#governanca"' not in html:
    html = html.replace(
        '<a href="#graficos-png">Gráficos PNG</a>',
        '<a href="#graficos-png">Gráficos PNG</a>\n      <a href="#governanca">Linhagem &amp; Dicionário</a>',
    )

# 2. CSS extra (idempotente)
if "/* START_GOV_CSS */" in html:
    html = re.sub(r"/\* START_GOV_CSS \*/.*?/\* END_GOV_CSS \*/", lambda _: EXTRA_CSS.strip(), html, flags=re.DOTALL)
else:
    html = html.replace("  </style>", EXTRA_CSS + "\n  </style>", 1)

# 3. Seção #governanca (idempotente)
if "<!-- START_GOVERNANCA -->" in html:
    html = re.sub(r"<!-- START_GOVERNANCA -->.*?<!-- END_GOVERNANCA -->", lambda _: SEC_GOVERNANCA, html, flags=re.DOTALL)
else:
    html = html.replace("  </main>", SEC_GOVERNANCA + "\n  </main>", 1)

# 4. JS do dicionário interativo (idempotente)
if "<!-- START_GOV_JS -->" in html:
    html = re.sub(r"<!-- START_GOV_JS -->.*?<!-- END_GOV_JS -->", lambda _: EXTRA_JS.strip(), html, flags=re.DOTALL)
else:
    html = html.replace("</body>", EXTRA_JS + "\n</body>", 1)

with open(ARQ_HTML, "w", encoding="utf-8") as f:
    f.write(html)

print(f"Seção 'Linhagem, Janelas Temporais, Vieses e Dicionário de Dados' adicionada com sucesso em: {ARQ_HTML}")
print(f"Exceções temporais listadas automaticamente: {len(excecoes)} registros + Will Bank iOS.")