import os
import re

ARQ_HTML = "relatorio/index.html"

if not os.path.exists(ARQ_HTML):
    raise FileNotFoundError("Arquivo 'relatorio/index.html' não encontrado.")

PERG_CSS = """
/* START_PERG_CSS */
    .qa-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
      gap: 20px;
    }
    .qa-item {
      background: var(--surface-alt);
      border-left: 4px solid var(--primary);
      border-radius: 0 10px 10px 0;
      padding: 14px 16px;
      margin-bottom: 12px;
    }
    .qa-item:last-child { margin-bottom: 0; }
    .qa-q {
      font-weight: 800;
      color: var(--text);
      font-size: 0.94rem;
      margin-bottom: 6px;
    }
    .qa-a {
      font-size: 0.88rem;
      color: var(--muted);
      margin: 0;
    }
/* END_PERG_CSS */
"""

SEC_PERGUNTAS = """<!-- START_PERGUNTAS -->
    <section id="perguntas-estrategicas">
      <span class="sec-tag">Síntese Estratégica • Perguntas &amp; Respostas</span>
      <h2>O que Estes Dados Respondem na Prática (Mercado &amp; UX)</h2>
      <p class="sec-lead">
        Tradução direta das 843 mil avaliações em respostas baseadas em evidência para as principais perguntas de negócio, produto, interface e serviço.
      </p>

      <div class="qa-grid">
        <!-- PILAR 1: MERCADO & POSICIONAMENTO -->
        <div class="card">
          <h3 style="margin-top:0;color:var(--primary);">📈 Mercado &amp; Posicionamento</h3>

          <div class="qa-item">
            <div class="qa-q">“Escala e nota alta na vitrine significam satisfação real?”</div>
            <p class="qa-a">
              <b>Não necessariamente.</b> A comparação entre <b>Nota Vitrine</b>, <b>Nota Escrita iOS</b> e o percentual de elogios ultra-curtos (<b>41,2%</b> no Android vs. <b>19,6%</b> no iOS) prova quando um aplicativo está sustentado por prompts internos de avaliação ou por qualidade consistente nas duas lojas (como <b>Banco do Brasil</b> e <b>PicPay</b>).
            </p>
          </div>

          <div class="qa-item">
            <div class="qa-q">“Responder 99% dos clientes na loja resolve a percepção?”</div>
            <p class="qa-a">
              <b>Não.</b> Bancos como <b>Next (99,6%)</b> e <b>banco BV (99,9%)</b> respondem praticamente todas as avaliações na Google Play e continuam negativos (~2,4★). Responder em escala sem corrigir os gargalos do produto gera apenas ruído operacional.
            </p>
          </div>
        </div>

        <!-- PILAR 2: PRODUTO & UX -->
        <div class="card">
          <h3 style="margin-top:0;color:var(--purple);">🔍 Produto &amp; UX</h3>

          <div class="qa-item" style="border-left-color:var(--purple);">
            <div class="qa-q">“Onde cada segmento realmente quebra?”</div>
            <p class="qa-a">
              A matriz <b>ABSA</b> mostra com precisão se a dor de um banco está no <b>Core Job</b> (<i>Pix, Cartão, Boleto</i>), na <b>porta de entrada</b> (<i>Login, Biometria, CPF</i>), na <b>estabilidade</b> (<i>bugs/crashes</i>) ou nas <b>regras de serviço/tarifas</b>.
            </p>
          </div>

          <div class="qa-item" style="border-left-color:var(--purple);">
            <div class="qa-q">“O que ainda incomoda quem dá 4 ou 5 estrelas?”</div>
            <p class="qa-a">
              As <b>25.610 Críticas Ocultas</b> identificadas pelo modelo de NLP revelam fricções reais em notas altas antes que elas se transformem em queda na nota média da vitrine.
            </p>
          </div>

          <div class="qa-item" style="border-left-color:var(--purple);">
            <div class="qa-q">“Vale substituir um app legado por um novo app unificado?”</div>
            <p class="qa-a">
              Os casos <b>Sicredi vs. Sicredi X</b> e <b>CAIXA vs. Novo App CAIXA</b> demonstram o custo imediato em nota e confiança quando a migração acontece com atrito de login e falta de paridade de recursos.
            </p>
          </div>
        </div>

        <!-- PILAR 3: UI & SERVICE DESIGN -->
        <div class="card">
          <h3 style="margin-top:0;color:var(--success);">🎨 UI &amp; Service Design</h3>

          <div class="qa-item" style="border-left-color:var(--success);">
            <div class="qa-q">“Assistentes de IA na Home e banners promocionais geram valor ou atrito?”</div>
            <p class="qa-a">
              O ranking de curtidas mostra rejeição massiva quando a IA é imposta sem opção de ocultar (<b>10.237 curtidas</b> no comentário nº 1 do país) e quando banners interrompem tarefas rápidas e críticas como o <b>Copia e Cola</b>.
            </p>
          </div>

          <div class="qa-item" style="border-left-color:var(--success);">
            <div class="qa-q">“Onde o digital vira custo operacional físico?”</div>
            <p class="qa-a">
              Onde o aplicativo falha na autenticação ou no bloqueio de segurança e força o cliente a ir até a agência (<b>Tradicionais</b>), ou o deixa preso em chatbots sem transbordo humano (<b>Digitais</b>).
            </p>
          </div>
        </div>
      </div>
    </section>
<!-- END_PERGUNTAS -->"""

with open(ARQ_HTML, "r", encoding="utf-8") as f:
    html = f.read()

# 1. Link na barra de navegação superior
if 'href="#perguntas-estrategicas"' not in html:
    html = html.replace(
        '<a href="#recomendacoes">Recomendações</a>',
        '<a href="#perguntas-estrategicas">Perguntas-Chave</a>\n      <a href="#recomendacoes">Recomendações</a>',
    )

# 2. CSS da seção (idempotente)
if "/* START_PERG_CSS */" in html:
    html = re.sub(r"/\* START_PERG_CSS \*/.*?/\* END_PERG_CSS \*/", lambda _: PERG_CSS.strip(), html, flags=re.DOTALL)
else:
    html = html.replace("  </style>", PERG_CSS + "\n  </style>", 1)

# 3. Seção #perguntas-estrategicas (logo antes de #recomendacoes)
if "<!-- START_PERGUNTAS -->" in html:
    html = re.sub(r"<!-- START_PERGUNTAS -->.*?<!-- END_PERGUNTAS -->", lambda _: SEC_PERGUNTAS, html, flags=re.DOTALL)
else:
    html = html.replace('    <section id="recomendacoes">', SEC_PERGUNTAS + '\n\n    <section id="recomendacoes">', 1)

with open(ARQ_HTML, "w", encoding="utf-8") as f:
    f.write(html)

print("Seção 'O que Estes Dados Respondem na Prática (Perguntas-Chave)' adicionada em relatorio/index.html!")