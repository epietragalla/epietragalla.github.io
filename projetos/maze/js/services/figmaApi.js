import { saveState, getActiveProject, getActiveTask, touchProject } from '../state.js';
import { escapeHtml } from '../utils.js';
import { openDialog, closeDialog, showSnackbar } from '../main.js';
import { renderBuilder } from '../views/builderView.js';

export function parseFigmaUrl(rawUrl) {
  const fileMatch = rawUrl.match(/figma\.com\/(?:file|design|proto)\/([a-zA-Z0-9]+)/);
  if (!fileMatch) return null;
  const fileKey = fileMatch[1];

  let startNodeId = null;
  try {
    const u = new URL(rawUrl);
    const nid = u.searchParams.get('node-id') || u.searchParams.get('starting-point-node-id');
    if (nid) startNodeId = decodeURIComponent(nid).replace(/-/g, ':');
  } catch (_) {}

  return { fileKey, startNodeId };
}

export function openFigmaImportDialog() {
  const savedToken = localStorage.getItem('touchmaze_figma_token') || '';
  document.getElementById('dialog-title').textContent = 'Importar Protótipo do Figma';
  document.getElementById('dialog-body').innerHTML = `
    <p class="md-body-small" style="color: var(--md-sys-color-on-surface-variant);">
      Cole o link do arquivo ou protótipo do Figma e seu <strong>Personal Access Token</strong>. O sistema importará as telas e todas as interações (cliques e destinos) automaticamente.
    </p>

    <div class="m3-field-group">
      <label for="figma-url-input" class="md-label-medium">Link do Arquivo ou Protótipo Figma *</label>
      <input id="figma-url-input" type="url" class="m3-input font-mono text-xs"
             placeholder="https://www.figma.com/proto/AbCdEf123456/Nome-do-Projeto?node-id=1-2" />
    </div>

    <div class="m3-field-group">
      <label for="figma-token-input" class="md-label-medium">Personal Access Token do Figma (figd_...) *</label>
      <input id="figma-token-input" type="password" class="m3-input font-mono text-xs"
             value="${escapeHtml(savedToken)}"
             placeholder="figd_xxxxxxxxxxxxxxxxxxxxxxxxxxxx" />
      <span class="md-body-small opacity-75">Gerado em: Figma → Settings → Security → Personal access tokens (Read-only).</span>
    </div>

    <label class="flex items-center gap-2 text-xs cursor-pointer select-none" style="color: var(--md-sys-color-on-surface-variant);">
      <input id="figma-remember-token" type="checkbox" ${savedToken ? 'checked' : ''} class="w-4 h-4 accent-[#4A5D9E]" />
      <span>Lembrar token neste navegador (não marque em computadores públicos)</span>
    </label>

    <div class="p-3 rounded-xl text-xs flex items-start gap-2"
         style="background-color: var(--md-sys-color-surface-container); color: var(--md-sys-color-on-surface-variant);">
      <span class="material-symbols-rounded text-[18px] shrink-0 mt-0.5">info</span>
      <span>As imagens exportadas pela API do Figma têm links temporários que expiram após cerca de 14 a 30 dias. Para estudos longos, prefira hospedar no Google Drive.</span>
    </div>

    <div id="figma-import-status" class="hidden p-3.5 rounded-2xl text-xs flex items-center gap-2.5"
         style="background-color: var(--md-sys-color-secondary-container); color: var(--md-sys-color-on-secondary-container);">
      <span id="figma-import-spinner" class="material-symbols-rounded animate-spin text-[20px]">progress_activity</span>
      <span id="figma-import-status-text">Lendo estrutura e interações do Figma...</span>
    </div>
  `;

  document.getElementById('dialog-actions').innerHTML = `
    <button type="button" onclick="closeDialog()" class="m3-btn m3-btn-text">Cancelar</button>
    <button type="button" id="confirm-figma-import-btn" class="m3-btn m3-btn-filled">
      <span class="material-symbols-rounded text-[18px]">cloud_download</span>
      <span>Importar Telas e Interações</span>
    </button>
  `;

  openDialog();

  document.getElementById('confirm-figma-import-btn').onclick = async () => {
    const figmaUrl = document.getElementById('figma-url-input').value.trim();
    const figmaToken = document.getElementById('figma-token-input').value.trim();
    const rememberToken = document.getElementById('figma-remember-token').checked;

    if (!figmaUrl || !figmaToken) {
      showSnackbar('Preencha o link do Figma e o Personal Access Token.');
      return;
    }

    if (rememberToken) {
      localStorage.setItem('touchmaze_figma_token', figmaToken);
    } else {
      localStorage.removeItem('touchmaze_figma_token');
    }

    const btn = document.getElementById('confirm-figma-import-btn');
    const statusBox = document.getElementById('figma-import-status');
    const spinner = document.getElementById('figma-import-spinner');
    const statusText = document.getElementById('figma-import-status-text');

    btn.disabled = true;
    statusBox.classList.remove('hidden');
    statusBox.style.backgroundColor = 'var(--md-sys-color-secondary-container)';
    statusBox.style.color = 'var(--md-sys-color-on-secondary-container)';
    spinner.classList.remove('hidden');

    try {
      await importPrototypeFromFigma(figmaUrl, figmaToken, (msg) => {
        statusText.textContent = msg;
      });
      closeDialog();
    } catch (err) {
      statusBox.style.backgroundColor = 'var(--md-sys-color-error-container)';
      statusBox.style.color = 'var(--md-sys-color-on-error-container)';
      spinner.classList.add('hidden');
      statusText.textContent = err.message || 'Erro ao importar do Figma.';
      btn.disabled = false;
    }
  };
}

function collectTopLevelFramesFromContainer(nodes, outMap) {
  if (!Array.isArray(nodes)) return;
  nodes.forEach(node => {
    if (!node) return;
    if (node.type === 'SECTION' && Array.isArray(node.children)) {
      collectTopLevelFramesFromContainer(node.children, outMap);
    } else if ((node.type === 'FRAME' || node.type === 'COMPONENT') && node.absoluteBoundingBox) {
      outMap.set(node.id, node);
    }
  });
}

export async function importPrototypeFromFigma(figmaUrl, token, onProgress) {
  const parsed = parseFigmaUrl(figmaUrl);
  if (!parsed) {
    throw new Error('Link inválido. Use um link figma.com/file/..., /design/... ou /proto/...');
  }

  const { fileKey, startNodeId } = parsed;
  const headers = { 'X-Figma-Token': token };

  onProgress('1/3 • Lendo frames e conexões do protótipo no Figma...');
  const fileResp = await fetch(`https://api.figma.com/v1/files/${fileKey}`, { headers });
  if (!fileResp.ok) {
    if (fileResp.status === 403) throw new Error('Token inválido ou sem permissão de leitura neste arquivo Figma.');
    if (fileResp.status === 404) throw new Error('Arquivo Figma não encontrado. Verifique a URL.');
    throw new Error(`Erro na API do Figma (${fileResp.status}).`);
  }
  const fileData = await fileResp.json();

  const allFramesMap = new Map();
  const pages = (fileData.document && fileData.document.children) || [];
  let detectedStartId = startNodeId;

  pages.forEach(page => {
    if (Array.isArray(page.flowStartingPoints) && page.flowStartingPoints.length > 0 && !detectedStartId) {
      detectedStartId = page.flowStartingPoints[0].nodeId;
    }
    collectTopLevelFramesFromContainer(page.children, allFramesMap);
  });

  if (allFramesMap.size === 0) {
    throw new Error('Nenhum Frame (tela) encontrado neste arquivo Figma.');
  }

  let orderedFrames = [];
  if (detectedStartId && allFramesMap.has(detectedStartId)) {
    const visited = new Set();
    const queue = [detectedStartId];
    while (queue.length > 0) {
      const currId = queue.shift();
      if (visited.has(currId) || !allFramesMap.has(currId)) continue;
      visited.add(currId);
      const frameNode = allFramesMap.get(currId);
      orderedFrames.push(frameNode);

      const targets = extractFigmaDestinationsFromNode(frameNode);
      targets.forEach(tId => {
        if (tId && allFramesMap.has(tId) && !visited.has(tId)) {
          queue.push(tId);
        }
      });
    }
  }

  if (orderedFrames.length === 0) {
    const firstPageMap = new Map();
    if (pages[0]) collectTopLevelFramesFromContainer(pages[0].children, firstPageMap);
    orderedFrames = Array.from(firstPageMap.values());
  }

  if (orderedFrames.length === 0) {
    throw new Error('Não foi possível localizar telas válidas para importar.');
  }

  onProgress(`2/3 • Renderizando ${orderedFrames.length} tela(s) em alta resolução...`);
  const idsParam = orderedFrames.map(f => f.id).join(',');
  const imgResp = await fetch(
    `https://api.figma.com/v1/images/${fileKey}?ids=${encodeURIComponent(idsParam)}&format=png&scale=2`,
    { headers }
  );
  if (!imgResp.ok) {
    throw new Error('Falha ao gerar imagens das telas no Figma.');
  }
  const imgData = await imgResp.json();
  const imageUrlsById = imgData.images || {};

  onProgress('3/3 • Mapeando hotspots e rotas de navegação...');
  const frameIdToScreenId = new Map();
  const stamp = Date.now();
  orderedFrames.forEach((f, idx) => {
    frameIdToScreenId.set(f.id, `figma-${stamp}-${idx}`);
  });

  const importedScreens = orderedFrames.map((frame, idx) => {
    const fBox = frame.absoluteBoundingBox;
    const rawHotspots = extractFigmaHotspots(frame, fBox, frameIdToScreenId);
    const primaryHs = rawHotspots[0] || { x: 15, y: 75, w: 70, h: 14, targetScreenId: null };

    return {
      id: frameIdToScreenId.get(frame.id),
      figmaNodeId: frame.id,
      name: frame.name || `Tela ${idx + 1}`,
      imageUrl: imageUrlsById[frame.id] || '',
      isGoal: rawHotspots.length === 0 && idx > 0,
      hotspot: { x: primaryHs.x, y: primaryHs.y, w: primaryHs.w, h: primaryHs.h },
      hotspots: rawHotspots
    };
  });

  if (!importedScreens.some(s => s.isGoal) && importedScreens.length > 0) {
    importedScreens[importedScreens.length - 1].isGoal = true;
  }

  const proj = getActiveProject();
  let task = getActiveTask();
  if (!task) {
    task = {
      id: 'task-' + Date.now(),
      title: fileData.name || 'Tarefa 1: Protótipo Figma',
      description: 'Descreva o cenário e o objetivo que o participante deve alcançar.',
      advanceMode: 'hotspot',
      screens: []
    };
    proj.tasks.push(task);
  }

  task.screens = importedScreens;
  if (!task.title || task.title.includes('Primeira missão') || task.title.includes('Nova missão')) {
    task.title = fileData.name || task.title;
  }

  touchProject(proj);
  saveState();
  renderBuilder();

  const totalLinks = importedScreens.reduce((acc, s) => acc + (s.hotspots ? s.hotspots.length : 0), 0);
  showSnackbar(`✓ ${importedScreens.length} tela(s) e ${totalLinks} interação(ões) importadas do Figma!`);
}

function extractFigmaDestinationsFromNode(node) {
  const destinations = [];
  function walk(n) {
    if (!n) return;
    if (n.transitionNodeID) destinations.push(n.transitionNodeID);
    if (Array.isArray(n.reactions)) {
      n.reactions.forEach(r => {
        if (r.action && r.action.destinationId && r.action.navigation !== 'SCROLL_TO') {
          destinations.push(r.action.destinationId);
        }
        if (Array.isArray(r.actions)) {
          r.actions.forEach(a => {
            if (a && a.destinationId && a.navigation !== 'SCROLL_TO') {
              destinations.push(a.destinationId);
            }
          });
        }
      });
    }
    if (Array.isArray(n.children)) n.children.forEach(walk);
  }
  walk(node);
  return destinations;
}

function extractFigmaHotspots(frameNode, frameBox, frameIdToScreenId) {
  const results = [];

  function walk(n) {
    if (!n || n.visible === false) return;

    let destId = n.transitionNodeID || null;
    let navType = 'NAVIGATE';

    if (Array.isArray(n.reactions) && n.reactions.length > 0) {
      for (const r of n.reactions) {
        const triggerType = r.trigger && r.trigger.type;
        if (triggerType && triggerType !== 'ON_CLICK' && triggerType !== 'ON_TAP') continue;

        const act = r.action || (Array.isArray(r.actions) && r.actions[0]);
        if (act) {
          if (act.type === 'BACK') {
            navType = 'BACK';
            destId = '__BACK__';
            break;
          }
          if (act.destinationId && act.navigation !== 'SCROLL_TO') {
            destId = act.destinationId;
            navType = act.navigation || 'NAVIGATE';
            break;
          }
        }
      }
    }

    if (destId && n.absoluteBoundingBox && frameBox.width > 0 && frameBox.height > 0) {
      const b = n.absoluteBoundingBox;
      const x = Math.max(0, Math.min(100, ((b.x - frameBox.x) / frameBox.width) * 100));
      const y = Math.max(0, Math.min(100, ((b.y - frameBox.y) / frameBox.height) * 100));
      const w = Math.max(4, Math.min(100 - x, (b.width / frameBox.width) * 100));
      const h = Math.max(4, Math.min(100 - y, (b.height / frameBox.height) * 100));

      results.push({
        label: n.name || 'Interação',
        x: Number(x.toFixed(1)),
        y: Number(y.toFixed(1)),
        w: Number(w.toFixed(1)),
        h: Number(h.toFixed(1)),
        navType,
        targetScreenId: destId === '__BACK__' ? '__BACK__' : (frameIdToScreenId.get(destId) || null)
      });
    }

    if (Array.isArray(n.children)) {
      n.children.forEach(walk);
    }
  }

  walk(frameNode);
  return results;
}