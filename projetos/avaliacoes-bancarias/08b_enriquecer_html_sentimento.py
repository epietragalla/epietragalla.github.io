import json
import math
import os
import re
import numpy as np
import pandas as pd

PASTA_DADOS = "dados_consolidados"
ARQ_HTML = "relatorio/index.html"

if not os.path.exists(ARQ_HTML):
    raise FileNotFoundError("Arquivo 'relatorio/index.html' não encontrado.")


def limpar_json(obj):
    if isinstance(obj, dict):
        return {k: limpar_json(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [limpar_json(v) for v in obj]
    if isinstance(obj, float) and (math.isnan(obj) or math.isinf(obj)):
        return None
    if isinstance(obj, (np.integer,)):
        return int(obj)
    if isinstance(obj, (np.floating,)):
        val = float(obj)
        return None if (math.isnan(val) or math.isinf(val)) else val
    if isinstance(obj, (np.bool_,)):
        return bool(obj)
    return obj


sent_banco = pd.read_csv(os.path.join(PASTA_DADOS, "sentimento_por_banco.csv"), sep=";", encoding="utf-8-sig")
sent_seg = pd.read_csv(os.path.join(PASTA_DADOS, "sentimento_por_segmento.csv"), sep=";", encoding="utf-8-sig")
df_absa = pd.read_csv(os.path.join(PASTA_DADOS, "sentimento_banco_x_produto.csv"), sep=";", encoding="utf-8-sig")
df_div = pd.read_csv(os.path.join(PASTA_DADOS, "divergencias_nota_vs_texto.csv"), sep=";", encoding="utf-8-sig")

with open(ARQ_HTML, "r", encoding="utf-8") as f:
    html = f.read()

# Recupera métricas do modelo já gravadas no HTML (ou usa os valores validados)
acc, f1, auc = 94.84, 94.78, 97.76
m_json = re.search(r"const SENT = (\{.*?\});", html, flags=re.DOTALL)
if m_json:
    try:
        antigo = json.loads(m_json.group(1).replace("<\\/", "</"))
        acc = antigo["modelo"].get("acuracia", acc)
        f1 = antigo["modelo"].get("f1", f1)
        auc = antigo["modelo"].get("roc_auc", auc)
    except Exception:
        pass

total_geral = int(sent_banco["total"].sum())
pos_ponderado = round(float((sent_banco["total"] * sent_banco["pct_positivo"]).sum() / total_geral), 1)
neu_ponderado = round(float((sent_banco["total"] * sent_banco["pct_neutro"]).sum() / total_geral), 1)
neg_ponderado = round(float((sent_banco["total"] * sent_banco["pct_negativo"]).sum() / total_geral), 1)
total_ocultas = int(sent_banco["qtd_critica_oculta"].sum())

# Matriz ABSA agregada por Segmento x Produto (ponderada pelo número de menções)
df_absa["qtd_pos"] = df_absa["mencoes"] * df_absa["pct_positivo"] / 100.0
df_absa["qtd_neg"] = df_absa["mencoes"] * df_absa["pct_negativo"] / 100.0
seg_prod = df_absa.groupby(["segmento", "produto_pilar"], as_index=False).agg(
    mencoes=("mencoes", "sum"),
    qtd_pos=("qtd_pos", "sum"),
    qtd_neg=("qtd_neg", "sum"),
)
seg_prod["net_sentiment"] = ((seg_prod["qtd_pos"] - seg_prod["qtd_neg"]) / seg_prod["mencoes"] * 100).round(1)

ordem_prods = [
    "Estabilidade & Performance",
    "Acesso, Login & Segurança",
    "Pix & Transferências",
    "Cartões, Fatura & Limite",
    "Pagamentos, Boletos & Serviços",
    "UI, Usabilidade & Navegação",
    "Atendimento, Bot & Service Design",
    "Tarifas, Cobrança & Políticas",
    "Migração / Novo App",
]

payload_sent = {
    "modelo": {
        "algoritmo": "TF-IDF (1–2 gramas) + Regressão Logística Balanceada por Banco",
        "acuracia": acc,
        "f1": f1,
        "roc_auc": auc,
        "total_pontuado": total_geral,
        "pct_pos_geral": pos_ponderado,
        "pct_neu_geral": neu_ponderado,
        "pct_neg_geral": neg_ponderado,
        "total_criticas_ocultas": total_ocultas,
    },
    "por_segmento": sent_seg.to_dict(orient="records"),
    "por_banco": sent_banco.sort_values("net_sentiment", ascending=False).to_dict(orient="records"),
    "absa": df_absa.drop(columns=["qtd_pos", "qtd_neg"]).to_dict(orient="records"),
    "seg_prod": seg_prod.drop(columns=["qtd_pos", "qtd_neg"]).to_dict(orient="records"),
    "produtos": ordem_prods,
    "divergencias": df_div.head(18).to_dict(orient="records"),
}
sent_json = json.dumps(limpar_json(payload_sent), ensure_ascii=False).replace("</", "<\\/")

EXTRA_SENT_CSS = """
/* START_SENT_CSS */
    .chart-box.xtall { height: 760px; }
    .heat-cell {
      text-align: center;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      border-radius: 4px;
      font-size: 0.8rem;
      white-space: nowrap;
    }
    .rank-list { list-style: none; padding: 0; margin: 0; }
    .rank-list li {
      display: flex; justify-content: space-between; align-items: center;
      padding: 7px 0; border-bottom: 1px solid var(--border); font-size: 0.88rem;
    }
    .rank-list li:last-child { border-bottom: none; }
/* END_SENT_CSS */
"""

SEC_SENTIMENTO = """<!-- START_SENTIMENTO -->
    <section id="sentimento">
      <span class="sec-tag">Capítulo 9 • NLP &amp; ABSA (Análise de Sentimento por Banco e Produto)</span>
      <h2>Sentimento Textual por Banco, Segmento e Produto (843 mil avaliações)</h2>
      <p class="sec-lead">
        Treinamos um modelo supervisionado de domínio bancário brasileiro (<code>TF-IDF 1–2 gramas + Regressão Logística</code> balanceada por banco) e pontuamos todas as <b>843.038 avaliações (1 a 5★)</b>, cruzando o sentimento geral com o desempenho de cada <b>produto/jornada (ABSA)</b>.
      </p>

      <div class="raiox-kpis" id="sent-kpis"></div>

      <!-- Destaques Executivos: Top 5, Bottom 5 e Segmentos -->
      <div class="grid-3" style="margin-top:18px;">
        <div class="card">
          <h3 style="margin-top:0;color:var(--success);">🏆 Top 5 em Net Sentiment</h3>
          <p style="font-size:0.82rem;color:var(--muted);margin-top:0;">Maior saldo líquido entre elogios e críticas textuais (%Pos − %Neg):</p>
          <ul class="rank-list" id="sent-top5"></ul>
        </div>
        <div class="card">
          <h3 style="margin-top:0;color:var(--danger);">⚠️ Bottom 5 em Net Sentiment</h3>
          <p style="font-size:0.82rem;color:var(--muted);margin-top:0;">Bancos com maior concentração líquida de sentimento negativo no texto:</p>
          <ul class="rank-list" id="sent-bottom5"></ul>
        </div>
        <div class="card">
          <h3 style="margin-top:0;color:var(--primary);">📊 Sentimento por Segmento</h3>
          <div class="chart-box" style="height:240px;">
            <canvas id="chartSentSegmento"></canvas>
          </div>
        </div>
      </div>

      <!-- Gráfico + Tabela Completa dos 32 Bancos -->
      <div class="card" style="margin-top:20px;">
        <h3 style="margin-top:0;">Ranking Completo de Sentimento por Banco (32 Aplicativos)</h3>
        <div class="controls">
          <label><b>Segmento:</b>
            <select id="filtro-sent-seg">
              <option value="TODOS">Todos os Segmentos (32 apps)</option>
              <option value="Tradicional / Público">Tradicional / Público</option>
              <option value="Digital / Fintech">Digital / Fintech</option>
              <option value="Investimentos / Private">Investimentos / Private</option>
              <option value="Cooperativa">Cooperativa</option>
            </select>
          </label>
          <input type="text" id="busca-sent-banco" placeholder="Buscar banco..." />
        </div>

        <div class="grid-2" style="align-items:start;">
          <div>
            <div class="chart-box xtall">
              <canvas id="chartSentBancos"></canvas>
            </div>
          </div>
          <div class="table-wrap">
            <table id="tabela-sent-bancos">
              <thead>
                <tr>
                  <th data-col="banco_app">Banco / App</th>
                  <th data-col="total" class="num">Total</th>
                  <th data-col="pct_positivo" class="num">% Pos</th>
                  <th data-col="pct_neutro" class="num">% Neu</th>
                  <th data-col="pct_negativo" class="num">% Neg</th>
                  <th data-col="net_sentiment" class="num">Net Sent.</th>
                  <th data-col="pct_critica_oculta" class="num">Crít. Oculta</th>
                </tr>
              </thead>
              <tbody></tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- ABSA por Segmento x Produto -->
      <div class="card" style="margin-top:20px;">
        <h3 style="margin-top:0;">ABSA por Segmento: Onde cada Modelo de Negócio Ganha ou Perde</h3>
        <p style="font-size:0.86rem;color:var(--muted);margin-top:0;">
          Sentimento Líquido (<code>Net Sentiment</code> de −100 a +100) ponderado por produto/jornada dentro de cada segmento de mercado:
        </p>
        <div class="table-wrap">
          <table id="tabela-absa-segmento">
            <thead><tr id="head-absa-seg"></tr></thead>
            <tbody></tbody>
          </table>
        </div>
      </div>

      <!-- Matriz Completa ABSA (32 Bancos x 9 Produtos) -->
      <div class="card" style="margin-top:20px;">
        <h3 style="margin-top:0;">Matriz ABSA Completa: Sentimento Líquido por Banco × Produto</h3>
        <p style="font-size:0.86rem;color:var(--muted);margin-top:0;">
          Cada célula mostra o <b>Net Sentiment (%Pos − %Neg)</b> daquele produto dentro do banco (células com menos de 15 menções ficam neutras como <code>n&lt;15</code>). Passe o mouse para ver o total de menções.
        </p>
        <div class="controls">
          <label><b>Segmento:</b>
            <select id="filtro-absa-matriz-seg">
              <option value="TODOS">Todos os Segmentos (32 apps)</option>
              <option value="Tradicional / Público">Tradicional / Público</option>
              <option value="Digital / Fintech">Digital / Fintech</option>
              <option value="Investimentos / Private">Investimentos / Private</option>
              <option value="Cooperativa">Cooperativa</option>
            </select>
          </label>
        </div>
        <div class="table-wrap">
          <table id="tabela-absa-matriz">
            <thead><tr id="head-absa-matriz"></tr></thead>
            <tbody></tbody>
          </table>
        </div>
      </div>

      <!-- Comparador por Produto + Raio-X Individual de Produto -->
      <div class="grid-2" style="margin-top:20px;">
        <div class="card">
          <h3 style="margin-top:0;">Comparador entre Bancos por Produto</h3>
          <p style="font-size:0.85rem;color:var(--muted);margin-top:0;">Escolha um produto/jornada para ranquear todos os bancos (mín. 15 menções):</p>
          <div class="controls">
            <select id="select-absa-produto" style="min-width:260px;font-weight:700;"></select>
          </div>
          <div class="chart-box" style="height:520px;">
            <canvas id="chartAbsaProduto"></canvas>
          </div>
        </div>

        <div class="card">
          <h3 style="margin-top:0;">Detalhe de Produtos dentro de 1 Banco</h3>
          <p style="font-size:0.85rem;color:var(--muted);margin-top:0;">Selecione um banco para inspecionar menções, nota média e sentimento de cada área:</p>
          <div class="controls">
            <select id="select-absa-banco" style="min-width:240px;font-weight:700;"></select>
          </div>
          <div class="table-wrap">
            <table id="tabela-absa-banco">
              <thead>
                <tr>
                  <th>Produto / Pilar</th>
                  <th class="num">Menções</th>
                  <th class="num">Nota</th>
                  <th class="num">% Pos</th>
                  <th class="num">% Neg</th>
                  <th class="num">Net Sent.</th>
                </tr>
              </thead>
              <tbody></tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Críticas Ocultas -->
      <div class="card" style="margin-top:20px;">
        <h3 style="margin-top:0;">Exemplos Reais de "Crítica Oculta" (Nota 4–5★ com Texto Negativo)</h3>
        <p style="font-size:0.86rem;color:var(--muted);margin-top:0;">
          O modelo detectou <b><span id="txt-qtd-ocultas"></span></b> avaliações com nota 4 ou 5 estrelas cujo texto expressa insatisfação — um ponto cego comum de dashboards baseados apenas em estrelas.
        </p>
        <div class="grid-3" id="grid-divergencias"></div>
      </div>
    </section>
<!-- END_SENTIMENTO -->"""

SENT_JS = f"""<!-- START_SENT_JS -->
  <script>
    (function() {{
      const SENT = {sent_json};
      const fmtN = (n) => (n === null || n === undefined) ? "—" : Number(n).toLocaleString("pt-BR");
      const fmtP = (n) => (n === null || n === undefined) ? "—" : Number(n).toFixed(1).replace(".", ",") + "%";
      const fmtNet = (n) => (n === null || n === undefined) ? "—" : (n > 0 ? "+" : "") + Number(n).toFixed(1).replace(".", ",");
      const escH = (s) => String(s || "").replace(/[&<>"']/g, m => ({{ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }}[m]));

      const m = SENT.modelo;
      document.getElementById("sent-kpis").innerHTML = `
        <div class="mini-kpi"><span>Acurácia / F1 (Validação)</span><strong>${{fmtP(m.acuracia)}} / ${{fmtP(m.f1)}}</strong></div>
        <div class="mini-kpi"><span>ROC-AUC do Modelo</span><strong>${{fmtP(m.roc_auc)}}</strong></div>
        <div class="mini-kpi"><span>Geral: Pos / Neu / Neg</span><strong>${{fmtP(m.pct_pos_geral)}} / ${{fmtP(m.pct_neu_geral)}} / ${{fmtP(m.pct_neg_geral)}}</strong></div>
        <div class="mini-kpi"><span>Total Pontuado (1–5★)</span><strong>${{fmtN(m.total_pontuado)}}</strong></div>
        <div class="mini-kpi"><span>Críticas Ocultas (4–5★)</span><strong>${{fmtN(m.total_criticas_ocultas)}}</strong></div>
      `;
      document.getElementById("txt-qtd-ocultas").textContent = fmtN(m.total_criticas_ocultas);

      // Top 5 e Bottom 5
      document.getElementById("sent-top5").innerHTML = SENT.por_banco.slice(0, 5).map((b, i) => `
        <li>
          <span><b>${{i+1}}. ${{escH(b.banco_app)}}</b> <small style="color:var(--muted);">(${{fmtP(b.pct_positivo)}} pos)</small></span>
          <span class="delta-pos">${{fmtNet(b.net_sentiment)}}</span>
        </li>
      `).join("");
      document.getElementById("sent-bottom5").innerHTML = [...SENT.por_banco].slice(-5).reverse().map((b, i) => `
        <li>
          <span><b>${{escH(b.banco_app)}}</b> <small style="color:var(--muted);">(${{fmtP(b.pct_negativo)}} neg)</small></span>
          <span class="delta-neg">${{fmtNet(b.net_sentiment)}}</span>
        </li>
      `).join("");

      // Gráfico Segmentos
      new Chart(document.getElementById("chartSentSegmento"), {{
        type: "bar",
        data: {{
          labels: SENT.por_segmento.map(s => s.segmento.replace(" / ", "\\n")),
          datasets: [
            {{ label: "Positivo (%)", data: SENT.por_segmento.map(s => s.pct_positivo), backgroundColor: "#10B981", borderRadius: 3 }},
            {{ label: "Neutro (%)", data: SENT.por_segmento.map(s => s.pct_neutro), backgroundColor: "#CBD5E1", borderRadius: 3 }},
            {{ label: "Negativo (%)", data: SENT.por_segmento.map(s => s.pct_negativo), backgroundColor: "#E11D48", borderRadius: 3 }}
          ]
        }},
        options: {{
          responsive: true, maintainAspectRatio: false,
          plugins: {{ legend: {{ position: "bottom", labels: {{ boxWidth: 12, font: {{ size: 11 }} }} }} }},
          scales: {{ x: {{ stacked: true }}, y: {{ stacked: true, max: 100 }} }}
        }}
      }});

      // Gráfico + Tabela dos 32 Bancos
      let sortSentCol = "net_sentiment";
      let sortSentAsc = false;
      let chartSentBancosInst = null;

      function renderSentBancos() {{
        const seg = document.getElementById("filtro-sent-seg").value;
        const q = document.getElementById("busca-sent-banco").value.toLowerCase().trim();
        let lista = SENT.por_banco.filter(b =>
          (seg === "TODOS" || b.segmento === seg) &&
          b.banco_app.toLowerCase().includes(q)
        );
        lista.sort((a, b) => {{
          const va = a[sortSentCol], vb = b[sortSentCol];
          if (typeof va === "string") return sortSentAsc ? va.localeCompare(vb) : vb.localeCompare(va);
          return sortSentAsc ? va - vb : vb - va;
        }});

        document.querySelector("#tabela-sent-bancos tbody").innerHTML = lista.map(b => {{
          const cls = b.net_sentiment >= 0 ? "delta-pos" : "delta-neg";
          return `
            <tr>
              <td><b>${{escH(b.banco_app)}}</b></td>
              <td class="num">${{fmtN(b.total)}}</td>
              <td class="num">${{fmtP(b.pct_positivo)}}</td>
              <td class="num">${{fmtP(b.pct_neutro)}}</td>
              <td class="num">${{fmtP(b.pct_negativo)}}</td>
              <td class="num ${{cls}}">${{fmtNet(b.net_sentiment)}}</td>
              <td class="num">${{fmtN(b.qtd_critica_oculta)}} <small style="color:var(--muted);">(${{fmtP(b.pct_critica_oculta)}})</small></td>
            </tr>
          `;
        }}).join("");

        const listaChart = [...lista].sort((a, b) => b.net_sentiment - a.net_sentiment);
        if (chartSentBancosInst) chartSentBancosInst.destroy();
        chartSentBancosInst = new Chart(document.getElementById("chartSentBancos"), {{
          type: "bar",
          data: {{
            labels: listaChart.map(b => b.banco_app),
            datasets: [
              {{ label: "Positivo (%)", data: listaChart.map(b => b.pct_positivo), backgroundColor: "#10B981" }},
              {{ label: "Neutro (%)", data: listaChart.map(b => b.pct_neutro), backgroundColor: "#CBD5E1" }},
              {{ label: "Negativo (%)", data: listaChart.map(b => b.pct_negativo), backgroundColor: "#E11D48" }}
            ]
          }},
          options: {{
            indexAxis: "y",
            responsive: true,
            maintainAspectRatio: false,
            scales: {{ x: {{ stacked: true, max: 100 }}, y: {{ stacked: true }} }}
          }}
        }});
      }}

      document.querySelectorAll("#tabela-sent-bancos th").forEach(th => {{
        th.addEventListener("click", () => {{
          const col = th.dataset.col;
          if (sortSentCol === col) sortSentAsc = !sortSentAsc; else {{ sortSentCol = col; sortSentAsc = false; }}
          renderSentBancos();
        }});
      }});
      document.getElementById("filtro-sent-seg").addEventListener("change", renderSentBancos);
      document.getElementById("busca-sent-banco").addEventListener("input", renderSentBancos);
      renderSentBancos();

      // Função auxiliar de cor para Heatmap
      function corHeatmap(val) {{
        if (val === null || val === undefined) return "background:#F1F5F9;color:#94A3B8;";
        if (val >= 50) return "background:#059669;color:#FFFFFF;";
        if (val >= 20) return "background:#34D399;color:#064E3B;";
        if (val >= 0) return "background:#D1FAE5;color:#065F46;";
        if (val > -25) return "background:#FFE4E6;color:#9F1239;";
        if (val > -55) return "background:#FB7185;color:#FFFFFF;";
        return "background:#E11D48;color:#FFFFFF;";
      }}

      const nomesCurtosProd = (p) => p
        .replace("Estabilidade & Performance", "Estabilidade")
        .replace("Acesso, Login & Segurança", "Acesso/Login")
        .replace("Pix & Transferências", "Pix")
        .replace("Cartões, Fatura & Limite", "Cartões")
        .replace("Pagamentos, Boletos & Serviços", "Pagtos/Serv.")
        .replace("UI, Usabilidade & Navegação", "UI/Usab.")
        .replace("Atendimento, Bot & Service Design", "Atend./Bot")
        .replace("Tarifas, Cobrança & Políticas", "Tarifas")
        .replace("Migração / Novo App", "Migração");

      // Tabela ABSA Segmento x Produto
      document.getElementById("head-absa-seg").innerHTML =
        `<th>Segmento</th>` + SENT.produtos.map(p => `<th class="num">${{escH(nomesCurtosProd(p))}}</th>`).join("");
      const segsOrdem = ["Tradicional / Público", "Digital / Fintech", "Investimentos / Private", "Cooperativa"];
      document.querySelector("#tabela-absa-segmento tbody").innerHTML = segsOrdem.map(seg => {{
        const cols = SENT.produtos.map(prod => {{
          const item = SENT.seg_prod.find(x => x.segmento === seg && x.produto_pilar === prod);
          if (!item || item.mencoes < 15) return `<td class="heat-cell" style="${{corHeatmap(null)}}">n&lt;15</td>`;
          return `<td class="heat-cell" style="${{corHeatmap(item.net_sentiment)}}" title="${{fmtN(item.mencoes)}} menções">${{fmtNet(item.net_sentiment)}}</td>`;
        }}).join("");
        return `<tr><td><b>${{escH(seg)}}</b></td>${{cols}}</tr>`;
      }}).join("");

      // Matriz ABSA Completa (32 Bancos x 9 Produtos)
      document.getElementById("head-absa-matriz").innerHTML =
        `<th>Banco / App</th>` + SENT.produtos.map(p => `<th class="num">${{escH(nomesCurtosProd(p))}}</th>`).join("");

      function renderAbsaMatriz() {{
        const seg = document.getElementById("filtro-absa-matriz-seg").value;
        const bancosFiltrados = SENT.por_banco.filter(b => seg === "TODOS" || b.segmento === seg);
        document.querySelector("#tabela-absa-matriz tbody").innerHTML = bancosFiltrados.map(b => {{
          const cells = SENT.produtos.map(prod => {{
            const item = SENT.absa.find(x => x.banco_app === b.banco_app && x.produto_pilar === prod);
            if (!item || item.mencoes < 15) {{
              const n = item ? item.mencoes : 0;
              return `<td class="heat-cell" style="${{corHeatmap(null)}}" title="${{n}} menções">n&lt;15</td>`;
            }}
            return `<td class="heat-cell" style="${{corHeatmap(item.net_sentiment)}}" title="${{escH(b.banco_app)}} • ${{escH(prod)}}: ${{fmtN(item.mencoes)}} menções (${{fmtP(item.pct_positivo)}} pos / ${{fmtP(item.pct_negativo)}} neg)">${{fmtNet(item.net_sentiment)}}</td>`;
          }}).join("");
          return `<tr><td><b>${{escH(b.banco_app)}}</b></td>${{cells}}</tr>`;
        }}).join("");
      }}
      document.getElementById("filtro-absa-matriz-seg").addEventListener("change", renderAbsaMatriz);
      renderAbsaMatriz();

      // Comparador por Produto
      const selProd = document.getElementById("select-absa-produto");
      SENT.produtos.forEach(p => {{
        const opt = document.createElement("option");
        opt.value = p; opt.textContent = p;
        selProd.appendChild(opt);
      }});
      selProd.value = "Pix & Transferências";

      let chartAbsaProdInst = null;
      function renderAbsaProd() {{
        const prod = selProd.value;
        const rows = SENT.absa
          .filter(r => r.produto_pilar === prod && r.mencoes >= 15)
          .sort((a, b) => b.net_sentiment - a.net_sentiment);

        if (chartAbsaProdInst) chartAbsaProdInst.destroy();
        chartAbsaProdInst = new Chart(document.getElementById("chartAbsaProduto"), {{
          type: "bar",
          data: {{
            labels: rows.map(r => `${{r.banco_app}} (n=${{r.mencoes}})`),
            datasets: [{{
              label: "Net Sentiment (%Pos - %Neg)",
              data: rows.map(r => r.net_sentiment),
              backgroundColor: rows.map(r => r.net_sentiment >= 0 ? "#10B981" : "#E11D48"),
              borderRadius: 4
            }}]
          }},
          options: {{
            indexAxis: "y",
            responsive: true,
            maintainAspectRatio: false,
            scales: {{ x: {{ min: -100, max: 100 }} }}
          }}
        }});
      }}
      selProd.addEventListener("change", renderAbsaProd);
      renderAbsaProd();

      // Raio-X Produtos de 1 Banco
      const selBanco = document.getElementById("select-absa-banco");
      const bancosLista = [...new Set(SENT.por_banco.map(b => b.banco_app))].sort();
      bancosLista.forEach(b => {{
        const opt = document.createElement("option");
        opt.value = b; opt.textContent = b;
        selBanco.appendChild(opt);
      }});
      selBanco.value = "Nubank";

      function renderAbsaBanco() {{
        const b = selBanco.value;
        const rows = SENT.absa
          .filter(r => r.banco_app === b)
          .sort((a, z) => z.net_sentiment - a.net_sentiment);

        document.querySelector("#tabela-absa-banco tbody").innerHTML = rows.map(r => {{
          const cls = r.net_sentiment >= 0 ? "delta-pos" : "delta-neg";
          const aviso = r.mencoes < 15 ? " <small style='color:var(--muted);'>(n&lt;15)</small>" : "";
          return `
            <tr>
              <td><b>${{escH(r.produto_pilar)}}</b>${{aviso}}</td>
              <td class="num">${{fmtN(r.mencoes)}}</td>
              <td class="num">${{Number(r.nota_media).toFixed(2).replace(".", ",")}}★</td>
              <td class="num">${{fmtP(r.pct_positivo)}}</td>
              <td class="num">${{fmtP(r.pct_negativo)}}</td>
              <td class="num ${{cls}}">${{fmtNet(r.net_sentiment)}}</td>
            </tr>
          `;
        }}).join("");
      }}
      selBanco.addEventListener("change", renderAbsaBanco);
      renderAbsaBanco();

      // Críticas Ocultas
      document.getElementById("grid-divergencias").innerHTML = SENT.divergencias.slice(0, 9).map(d => `
        <div class="verb-card">
          <div class="verb-meta">
            <span><b>${{escH(d.banco_app)}}</b> (${{d.loja === "google_play" ? "Android" : "iOS"}})</span>
            <span>Nota: <b>${{d.nota}}★</b> | Prob. Pos: <b>${{fmtP(d.prob_positivo)}}</b></span>
          </div>
          <div class="verb-text">"${{escH(String(d.texto_completo).slice(0, 280))}}"</div>
          <div class="verb-tags">👍 ${{fmtN(d.curtidas)}} curtidas • ${{escH(String(d.data_avaliacao).slice(0, 10))}}</div>
        </div>
      `).join("");
    }})();
  </script>
<!-- END_SENT_JS -->"""

# 1. Injeta CSS extra
if "/* START_SENT_CSS */" in html:
    html = re.sub(r"/\* START_SENT_CSS \*/.*?/\* END_SENT_CSS \*/", lambda _: EXTRA_SENT_CSS.strip(), html, flags=re.DOTALL)
else:
    html = html.replace("  </style>", EXTRA_SENT_CSS + "\n  </style>", 1)

# 2. Atualiza seção #sentimento
if "<!-- START_SENTIMENTO -->" in html:
    html = re.sub(r"<!-- START_SENTIMENTO -->.*?<!-- END_SENTIMENTO -->", lambda _: SEC_SENTIMENTO, html, flags=re.DOTALL)
else:
    html = html.replace('    <section id="graficos-png">', SEC_SENTIMENTO + '\n\n    <section id="graficos-png">', 1)

# 3. Atualiza JS de #sentimento
if "<!-- START_SENT_JS -->" in html:
    html = re.sub(r"<!-- START_SENT_JS -->.*?<!-- END_SENT_JS -->", lambda _: SENT_JS, html, flags=re.DOTALL)
else:
    html = html.replace("</body>", SENT_JS + "\n</body>", 1)

# 4. Atualiza Linhagem (Etapa 6) se ainda não estiver na seção #governanca
ETAPA_6_HTML = """          <div class="lineage-step" style="border-top-color:#0EA5E9;">
            <div class="step-num">Etapa 6 • Sentimento &amp; ABSA</div>
            <b>Modelo NLP &amp; Segmentação</b><br/>
            Treino balanceado por banco (<code>TF-IDF + Regressão Logística</code>, Acurácia 94,8% / AUC 97,8%) pontuando <b>843.038 textos</b> + segmentação por produto (<code>Net Sentiment</code>) e detecção de <b>25.610 críticas ocultas</b>.
            <br/><code>08_sentimento_e_produtos.py</code>
          </div>"""

if "Etapa 6 • Sentimento" not in html and "<!-- START_GOVERNANCA -->" in html:
    html = html.replace(
        "<code>07_gerar_relatorio_e_graficos.py</code>\n          </div>\n        </div>",
        "<code>07_gerar_relatorio_e_graficos.py</code>\n          </div>\n" + ETAPA_6_HTML + "\n        </div>",
        1,
    )

# 5. Adiciona campos de Sentimento & ABSA no Dicionário de Dados
NOVOS_CAMPOS_DIC = """
        { campo: "prob_positivo", grupo: "Métricas Derivadas", tipo: "float", origem: "Modelo NLP", desc: "Probabilidade estimada (0 a 100%) de o texto expressar sentimento positivo pelo classificador bancário." },
        { campo: "sentimento_nlp", grupo: "Métricas Derivadas", tipo: "string", origem: "Modelo NLP", desc: "Positivo (prob >= 65%), Negativo (prob <= 35%) ou Neutro / Misto (35% < prob < 65%)." },
        { campo: "net_sentiment", grupo: "Métricas Derivadas", tipo: "float", origem: "ABSA", desc: "Saldo líquido de sentimento (% Positivo - % Negativo), variando de -100 a +100 por banco ou produto." },
        { campo: "critica_oculta", grupo: "Métricas Derivadas", tipo: "boolean", origem: "Modelo NLP", desc: "Verdadeiro quando nota >= 4 estrelas, mas sentimento_nlp == 'Negativo' com texto >= 35 caracteres." },"""

if '"net_sentiment"' not in html and '{ campo: "fator_volume"' in html:
    html = html.replace(
        '{ campo: "fator_volume"',
        NOVOS_CAMPOS_DIC.strip() + '\n        { campo: "fator_volume"',
        1,
    )

with open(ARQ_HTML, "w", encoding="utf-8") as f:
    f.write(html)

print("Relatório relatorio/index.html atualizado com sucesso com:")
print("- Top 5 / Bottom 5 + Sentimento por Segmento")
print("- Gráfico empilhado + Tabela ordenável completa dos 32 bancos")
print("- Matriz ABSA Segmento x Produto e Matriz Completa (32 bancos x 9 produtos)")
print("- Linhagem (Etapa 6) e Dicionário atualizados!")