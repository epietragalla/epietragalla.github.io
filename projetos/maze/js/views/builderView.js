import {
  appState,
  saveState,
  getActiveProject,
  getActiveTask,
  buildDefaultSampleProject
} from '../state.js';
import { isValidHttpUrl, escapeHtml } from '../utils.js';
import { openDialog, closeDialog, showSnackbar } from '../main.js';
import {
  driveImageCache,
  extractGoogleDriveId,
  normalizeImageUrl,
  fetchDriveImageViaAppsScript,
  handleScreenImgError,
  syncActiveProjectToSheets
} from '../services/sheetsApi.js';
import { openFigmaImportDialog } from '../services/figmaApi.js';
import { encodeSharePayload } from '../services/shareCodec.js';

export { openFigmaImportDialog, handleScreenImgError };

export function selectProject(projectId) {
  appState.activeProjectId = projectId;
  const proj = getActiveProject();
  appState.activeTaskId = proj.tasks[0]?.id || '';
  saveState();
  renderBuilder();
}

export function setProjectDeviceType(deviceType) {
  const proj = getActiveProject();
  proj.deviceType = deviceType === 'desktop' ? 'desktop' : 'mobile';
  saveState();
  renderBuilder();
  showSnackbar(`Formato do projeto alterado para ${proj.deviceType === 'desktop' ? 'Desktop' : 'Celular'}`);
}

export function createNewProject() {
  let selectedDevice = 'mobile';
  document.getElementById('dialog-title').textContent = 'Criar Novo Projeto';
  document.getElementById('dialog-body').innerHTML = `
    <div class="m3-field-group">
      <label for="new-project-name" class="md-label-medium">Nome do Projeto *</label>
      <input id="new-project-name" type="text" class="m3-input" placeholder="Ex: Redesign App Bancário" />
    </div>
    <div class="flex flex-col gap-2">
      <span class="md-label-medium">Tipo de Tela do Teste *</span>
      <div class="m3-segmented-group w-full">
        <button type="button" id="modal-dev-mobile" class="m3-segmented-btn active flex-1">
          <span class="material-symbols-rounded text-[18px]">smartphone</span>
          <span>Celular</span>
        </button>
        <button type="button" id="modal-dev-desktop" class="m3-segmented-btn flex-1">
          <span class="material-symbols-rounded text-[18px]">desktop_windows</span>
          <span>Desktop</span>
        </button>
      </div>
    </div>
  `;
  document.getElementById('dialog-actions').innerHTML = `
    <button type="button" onclick="closeDialog()" class="m3-btn m3-btn-text">Cancelar</button>
    <button type="button" id="confirm-create-proj-btn" class="m3-btn m3-btn-filled">Criar Projeto</button>
  `;
  openDialog();

  const btnMob = document.getElementById('modal-dev-mobile');
  const btnDesk = document.getElementById('modal-dev-desktop');
  btnMob.onclick = () => { selectedDevice = 'mobile'; btnMob.classList.add('active'); btnDesk.classList.remove('active'); };
  btnDesk.onclick = () => { selectedDevice = 'desktop'; btnDesk.classList.add('active'); btnMob.classList.remove('active'); };

  const input = document.getElementById('new-project-name');
  input.focus();
  document.getElementById('confirm-create-proj-btn').onclick = () => {
    const name = input.value.trim() || `Projeto ${appState.projects.length + 1}`;
    const newProj = {
      id: 'proj-' + Date.now(),
      name,
      deviceType: selectedDevice,
      createdAt: new Date().toISOString(),
      tasks: [{
        id: 'task-' + Date.now() + '-1',
        title: 'Tarefa 1: Primeira missão do usuário',
        description: 'Descreva aqui o que o participante deve fazer nesta primeira tarefa.',
        advanceMode: 'hotspot',
        screens: []
      }]
    };
    appState.projects.unshift(newProj);
    appState.activeProjectId = newProj.id;
    appState.activeTaskId = newProj.tasks[0].id;
    saveState();
    closeDialog();
    renderBuilder();
    showSnackbar(`Projeto "${name}" criado!`);
  };
}

export function openRenameProjectDialog() {
  const proj = getActiveProject();
  document.getElementById('dialog-title').textContent = 'Renomear Projeto';
  document.getElementById('dialog-body').innerHTML = `
    <div class="m3-field-group">
      <label for="rename-project-input" class="md-label-medium">Novo nome do projeto</label>
      <input id="rename-project-input" type="text" class="m3-input" value="${escapeHtml(proj.name)}" />
    </div>
  `;
  document.getElementById('dialog-actions').innerHTML = `
    <button type="button" onclick="closeDialog()" class="m3-btn m3-btn-text">Cancelar</button>
    <button type="button" id="confirm-rename-proj-btn" class="m3-btn m3-btn-filled">Salvar</button>
  `;
  openDialog();
  document.getElementById('confirm-rename-proj-btn').onclick = () => {
    const val = document.getElementById('rename-project-input').value.trim();
    if (val) {
      proj.name = val;
      saveState();
      renderBuilder();
      showSnackbar('Nome do projeto atualizado.');
    }
    closeDialog();
  };
}

export function deleteCurrentProject() {
  if (appState.projects.length <= 1) {
    showSnackbar('Você precisa manter pelo menos 1 projeto ativo.');
    return;
  }
  const proj = getActiveProject();
  document.getElementById('dialog-title').textContent = 'Excluir Projeto?';
  document.getElementById('dialog-body').innerHTML = `
    <p class="md-body-medium">Tem certeza que deseja excluir <strong>"${escapeHtml(proj.name)}"</strong>?</p>
  `;
  document.getElementById('dialog-actions').innerHTML = `
    <button type="button" onclick="closeDialog()" class="m3-btn m3-btn-text">Cancelar</button>
    <button type="button" id="confirm-del-proj-btn" class="m3-btn m3-btn-filled"
            style="background-color: var(--md-sys-color-error); color: var(--md-sys-color-on-error);">Excluir</button>
  `;
  openDialog();
  document.getElementById('confirm-del-proj-btn').onclick = () => {
    appState.projects = appState.projects.filter(p => p.id !== proj.id);
    appState.activeProjectId = appState.projects[0].id;
    appState.activeTaskId = appState.projects[0].tasks[0]?.id || '';
    saveState();
    closeDialog();
    renderBuilder();
    showSnackbar('Projeto excluído.');
  };
}

export function loadSampleProject() {
  const sample = buildDefaultSampleProject();
  sample.id = 'proj-' + Date.now();
  appState.projects.unshift(sample);
  appState.activeProjectId = sample.id;
  appState.activeTaskId = sample.tasks[0].id;
  saveState();
  renderBuilder();
  showSnackbar('Projeto de exemplo carregado!');
}

export function selectTask(taskId) {
  appState.activeTaskId = taskId;
  saveState();
  renderBuilder();
}

export function addNewTaskToProject() {
  const proj = getActiveProject();
  const num = proj.tasks.length + 1;
  const newTask = {
    id: 'task-' + Date.now(),
    title: `Tarefa ${num}: Nova missão`,
    description: 'Descreva o cenário e o objetivo que o participante deve alcançar.',
    advanceMode: 'hotspot',
    screens: []
  };
  proj.tasks.push(newTask);
  appState.activeTaskId = newTask.id;
  saveState();
  renderBuilder();
  showSnackbar(`Tarefa ${num} adicionada!`);
}

export function duplicateCurrentTask() {
  const proj = getActiveProject();
  const task = getActiveTask();
  if (!task) return;
  const copy = JSON.parse(JSON.stringify(task));
  copy.id = 'task-' + Date.now();
  copy.title = task.title + ' (Cópia)';
  copy.screens.forEach((s, i) => { s.id = 'scr-' + Date.now() + '-' + i; });
  proj.tasks.push(copy);
  appState.activeTaskId = copy.id;
  saveState();
  renderBuilder();
  showSnackbar('Tarefa duplicada!');
}

export function moveCurrentTask(dir) {
  const proj = getActiveProject();
  const idx = proj.tasks.findIndex(t => t.id === appState.activeTaskId);
  const target = idx + dir;
  if (idx < 0 || target < 0 || target >= proj.tasks.length) return;
  const tmp = proj.tasks[idx];
  proj.tasks[idx] = proj.tasks[target];
  proj.tasks[target] = tmp;
  saveState();
  renderBuilder();
}

export function deleteCurrentTask() {
  const proj = getActiveProject();
  if (proj.tasks.length <= 1) {
    showSnackbar('O projeto precisa ter pelo menos 1 tarefa.');
    return;
  }
  const idx = proj.tasks.findIndex(t => t.id === appState.activeTaskId);
  proj.tasks.splice(idx, 1);
  appState.activeTaskId = proj.tasks[Math.max(0, idx - 1)].id;
  saveState();
  renderBuilder();
  showSnackbar('Tarefa removida.');
}

export function updateTaskMeta(field, value) {
  const task = getActiveTask();
  if (!task) return;
  task[field] = value;
  saveState();
  if (field === 'title') {
    const chipLabel = document.getElementById(`task-chip-label-${task.id}`);
    if (chipLabel) chipLabel.textContent = value || 'Sem título';
  }
}

export function setAdvanceMode(mode) {
  const task = getActiveTask();
  if (!task) return;
  task.advanceMode = mode;
  saveState();
  renderBuilder();
}

export function addScreenFromSingleUrl() {
  const input = document.getElementById('single-screen-url-input');
  const url = normalizeImageUrl(input.value);
  if (!url || !isValidHttpUrl(url)) {
    showSnackbar('Informe uma URL válida começando com https:// ou http://');
    return;
  }
  const task = getActiveTask();
  task.screens.forEach(s => s.isGoal = false);
  const nextNum = task.screens.length + 1;
  task.screens.push({
    id: 'scr-' + Date.now(),
    name: `Tela ${nextNum}`,
    imageUrl: url,
    isGoal: true,
    hotspot: { x: 20, y: 75, w: 60, h: 14 }
  });
  input.value = '';
  saveState();
  renderBuilder();
  showSnackbar(`Tela ${nextNum} adicionada!`);
}

export function openBatchUrlDialog() {
  document.getElementById('dialog-title').textContent = 'Adicionar Várias Telas por Link';
  document.getElementById('dialog-body').innerHTML = `
    <p class="md-body-small">Cole os links diretos das imagens ou links compartilhados do Google Drive (um link por linha):</p>
    <textarea id="batch-urls-textarea" rows="6" class="m3-input font-mono text-xs resize-y"
              placeholder="https://drive.google.com/file/d/1ABC.../view?usp=sharing&#10;https://i.imgur.com/tela2.png"></textarea>
  `;
  document.getElementById('dialog-actions').innerHTML = `
    <button type="button" onclick="closeDialog()" class="m3-btn m3-btn-text">Cancelar</button>
    <button type="button" id="confirm-batch-urls-btn" class="m3-btn m3-btn-filled">Adicionar Telas</button>
  `;
  openDialog();
  document.getElementById('confirm-batch-urls-btn').onclick = () => {
    const lines = document.getElementById('batch-urls-textarea').value
      .split(/\r?\n/)
      .map(l => normalizeImageUrl(l))
      .filter(Boolean);
    const validUrls = lines.filter(isValidHttpUrl);
    if (!validUrls.length) {
      showSnackbar('Nenhuma URL válida encontrada.');
      return;
    }
    const task = getActiveTask();
    task.screens.forEach(s => s.isGoal = false);
    validUrls.forEach((u, idx) => {
      const num = task.screens.length + 1;
      task.screens.push({
        id: 'scr-' + Date.now() + '-' + idx,
        name: `Tela ${num}`,
        imageUrl: u,
        isGoal: idx === validUrls.length - 1,
        hotspot: { x: 20, y: 75, w: 60, h: 14 }
      });
    });
    saveState();
    closeDialog();
    renderBuilder();
    showSnackbar(`${validUrls.length} tela(s) adicionada(s)!`);
  };
}

export function updateScreenUrl(index, newUrl) {
  const trimmed = normalizeImageUrl(newUrl);
  if (!trimmed || !isValidHttpUrl(trimmed)) {
    showSnackbar('URL inválida.');
    return;
  }
  const task = getActiveTask();
  task.screens[index].imageUrl = trimmed;
  saveState();
  renderBuilder();
  showSnackbar('Link atualizado.');
}

export function moveScreen(index, direction) {
  const task = getActiveTask();
  const target = index + direction;
  if (target < 0 || target >= task.screens.length) return;
  const temp = task.screens[index];
  task.screens[index] = task.screens[target];
  task.screens[target] = temp;
  saveState();
  renderBuilder();
}

export function setGoalScreen(index) {
  const task = getActiveTask();
  task.screens.forEach((s, i) => { s.isGoal = (i === index); });
  saveState();
  renderBuilder();
  showSnackbar(`"${task.screens[index].name}" definida como tela final.`);
}

export function deleteScreen(index) {
  const task = getActiveTask();
  task.screens.splice(index, 1);
  if (task.screens.length && !task.screens.some(s => s.isGoal)) {
    task.screens[task.screens.length - 1].isGoal = true;
  }
  saveState();
  renderBuilder();
  showSnackbar('Tela removida.');
}

export function renameScreen(index, newName) {
  const task = getActiveTask();
  task.screens[index].name = newName;
  saveState();
}

export function renderBuilder() {
  const proj = getActiveProject();
  const task = getActiveTask();
  const isDesktop = proj.deviceType === 'desktop';

  const projSelect = document.getElementById('project-selector');
  projSelect.innerHTML = appState.projects.map(p => {
    const devLabel = p.deviceType === 'desktop' ? 'Desktop' : 'Celular';
    return `<option value="${p.id}" ${p.id === proj.id ? 'selected' : ''}>${escapeHtml(p.name)} • ${devLabel} (${p.tasks.length} tarefa${p.tasks.length > 1 ? 's' : ''})</option>`;
  }).join('');

  document.getElementById('device-mobile-btn').classList.toggle('active', !isDesktop);
  document.getElementById('device-desktop-btn').classList.toggle('active', isDesktop);

  document.getElementById('project-tasks-count').textContent = proj.tasks.length;
  const tasksBar = document.getElementById('project-tasks-bar');
  tasksBar.innerHTML = '';
  proj.tasks.forEach((t, idx) => {
    const isSelected = t.id === task.id;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `m3-chip shrink-0 ${isSelected ? 'selected' : ''}`;
    btn.onclick = () => selectTask(t.id);
    btn.innerHTML = `
      <span class="w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center"
            style="background-color: ${isSelected ? 'var(--md-sys-color-primary)' : 'var(--md-sys-color-surface-container-highest)'};
                   color: ${isSelected ? 'var(--md-sys-color-on-primary)' : 'var(--md-sys-color-on-surface)'};">
        ${idx + 1}
      </span>
      <span id="task-chip-label-${t.id}" class="max-w-[200px] truncate">${escapeHtml(t.title || `Tarefa ${idx + 1}`)}</span>
      <span class="opacity-70 text-xs">(${t.screens.length} telas)</span>
    `;
    tasksBar.appendChild(btn);
  });

  const taskIdx = proj.tasks.findIndex(t => t.id === task.id);
  document.getElementById('active-task-header-label').textContent = `Configuração da Tarefa ${taskIdx + 1} de ${proj.tasks.length}`;
  document.getElementById('task-move-left-btn').disabled = taskIdx <= 0;
  document.getElementById('task-move-right-btn').disabled = taskIdx >= proj.tasks.length - 1;
  document.getElementById('task-delete-btn').disabled = proj.tasks.length <= 1;

  document.getElementById('task-title-input').value = task.title;
  document.getElementById('task-desc-input').value = task.description;
  document.getElementById('screens-count').textContent = task.screens.length;

  const btnHotspot = document.getElementById('mode-hotspot-btn');
  const btnAny = document.getElementById('mode-any-btn');
  const helper = document.getElementById('advance-mode-helper');
  if (task.advanceMode === 'hotspot') {
    btnHotspot.classList.add('selected');
    btnAny.classList.remove('selected');
    helper.textContent = 'Registra todos os toques na tela, mas só avança quando o usuário tocar na área alvo (hotspot).';
  } else {
    btnAny.classList.add('selected');
    btnHotspot.classList.remove('selected');
    helper.textContent = 'Qualquer toque na tela avança imediatamente para a próxima imagem.';
  }

  const list = document.getElementById('builder-screens-list');
  list.innerHTML = '';

  if (!task.screens.length) {
    list.innerHTML = `
      <div class="m3-card-outlined p-8 text-center flex flex-col items-center gap-2 border-dashed">
        <span class="material-symbols-rounded text-4xl" style="color: var(--md-sys-color-outline);">add_link</span>
        <p class="md-title-medium">Nenhuma tela adicionada nesta tarefa</p>
        <p class="md-body-small max-w-md" style="color: var(--md-sys-color-on-surface-variant);">
          Cole o link de uma imagem ou clique em "Importar do Figma" para trazer seu protótipo completo.
        </p>
      </div>
    `;
    return;
  }

  task.screens.forEach((screen, idx) => {
    const card = document.createElement('div');
    card.className = 'm3-card-elevated p-4 flex flex-col sm:flex-row gap-4 items-center transition-all';
    const isDataUri = screen.imageUrl.startsWith('data:');
    const thumbClasses = isDesktop ? 'w-36 h-24' : 'w-24 h-44';
    const fallbackPlaceholder = isDesktop
      ? 'https://placehold.co/1280x800/282A2F/FFB4AB?text=Erro+no+Link'
      : 'https://placehold.co/360x720/282A2F/FFB4AB?text=Erro+no+Link';

    const driveId = extractGoogleDriveId(screen.imageUrl);
    const initialSrc = (driveId && driveImageCache.has(driveId))
      ? driveImageCache.get(driveId)
      : screen.imageUrl;

    const screenHotspots = (Array.isArray(screen.hotspots) && screen.hotspots.length > 0)
      ? screen.hotspots
      : [screen.hotspot];

    const hotspotsBoxesHtml = screenHotspots.map(h => `
      <div class="absolute border-2 border-dashed border-emerald-400 bg-emerald-400/25 rounded"
           style="left:${h.x}%; top:${h.y}%; width:${h.w}%; height:${h.h}%;"></div>
    `).join('');

    const hotspotBadgeText = screenHotspots.length > 1
      ? `${screenHotspots.length} interações (Figma)`
      : `Hotspot (${Math.round(screen.hotspot.w)}%×${Math.round(screen.hotspot.h)}%)`;

    card.innerHTML = `
      <div class="relative ${thumbClasses} rounded-xl overflow-hidden border shrink-0 bg-neutral-900 cursor-pointer group"
           style="border-color: var(--md-sys-color-outline-variant);"
           onclick="openHotspotEditor(${idx})">
        <img id="builder-thumb-${screen.id}" src="${initialSrc}" alt="${escapeHtml(screen.name)}"
             referrerpolicy="no-referrer"
             onerror="handleScreenImgError(this, '${fallbackPlaceholder}')"
             class="w-full h-full object-cover" />
        ${hotspotsBoxesHtml}
        <div class="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-medium text-center p-1">
          Editar Alvo
        </div>
      </div>

      <div class="flex-1 flex flex-col gap-2.5 w-full min-w-0">
        <div class="flex items-center gap-2">
          <span class="w-7 h-7 rounded-full flex items-center justify-center md-label-large shrink-0"
                style="background-color: var(--md-sys-color-primary-container); color: var(--md-sys-color-on-primary-container);">
            ${idx + 1}
          </span>
          <input type="text" value="${escapeHtml(screen.name)}"
                 onchange="renameScreen(${idx}, this.value)"
                 class="flex-1 min-w-0 px-3 py-1.5 rounded-lg border bg-transparent md-title-medium"
                 style="border-color: var(--md-sys-color-outline-variant); color: var(--md-sys-color-on-surface);" />
        </div>

        <div class="flex items-center gap-1.5">
          <span class="material-symbols-rounded text-[18px] shrink-0" style="color: var(--md-sys-color-on-surface-variant);">link</span>
          <input type="url"
                 value="${isDataUri ? '' : escapeHtml(screen.imageUrl)}"
                 placeholder="${isDataUri ? 'Imagem de exemplo embutida (cole uma URL para substituir)' : 'https://...'}"
                 onchange="updateScreenUrl(${idx}, this.value)"
                 class="flex-1 min-w-0 px-2.5 py-1 rounded-lg border bg-transparent md-body-small font-mono"
                 style="border-color: var(--md-sys-color-outline-variant); color: var(--md-sys-color-on-surface-variant);" />
        </div>

        <div class="flex flex-wrap items-center gap-2 pt-0.5">
          <button type="button" onclick="setGoalScreen(${idx})"
                  class="m3-chip ${screen.isGoal ? 'selected' : ''}">
            <span class="material-symbols-rounded text-[18px]">${screen.isGoal ? 'flag' : 'outlined_flag'}</span>
            <span>${screen.isGoal ? 'Tela Final (Sucesso)' : 'Marcar como Final'}</span>
          </button>

          ${!screen.isGoal ? `
            <button type="button" onclick="openHotspotEditor(${idx})" class="m3-chip">
              <span class="material-symbols-rounded text-[18px]">ads_click</span>
              <span>${hotspotBadgeText}</span>
            </button>
          ` : `
            <span class="md-body-small px-1" style="color: var(--md-sys-color-success);">✓ Conclui esta tarefa</span>
          `}
        </div>
      </div>

      <div class="flex sm:flex-col items-center gap-1 self-end sm:self-center">
        <button type="button" onclick="moveScreen(${idx}, -1)" ${idx === 0 ? 'disabled' : ''} class="m3-icon-btn" title="Subir">
          <span class="material-symbols-rounded">arrow_upward</span>
        </button>
        <button type="button" onclick="moveScreen(${idx}, 1)" ${idx === task.screens.length - 1 ? 'disabled' : ''} class="m3-icon-btn" title="Descer">
          <span class="material-symbols-rounded">arrow_downward</span>
        </button>
        <button type="button" onclick="deleteScreen(${idx})" class="m3-icon-btn" title="Remover">
          <span class="material-symbols-rounded" style="color: var(--md-sys-color-error);">delete</span>
        </button>
      </div>
    `;
    list.appendChild(card);

    if (driveId && !driveImageCache.has(driveId) && appState.googleSheetsUrl) {
      fetchDriveImageViaAppsScript(driveId).then(base64Url => {
        const thumbEl = document.getElementById(`builder-thumb-${screen.id}`);
        if (base64Url && thumbEl) thumbEl.src = base64Url;
      });
    }
  });
}

export function openShareParticipantDialog() {
  if (appState.googleSheetsUrl) {
    syncActiveProjectToSheets(false);
  }

  const proj = getActiveProject();
  const baseUrl = window.location.href.split('#')[0].split('?')[0];
  const encoded = encodeSharePayload(proj);
  const shareUrl = `${baseUrl}?mode=participant#study=${encoded}`;

  document.getElementById('dialog-title').textContent = 'Link Exclusivo do Participante';
  document.getElementById('dialog-body').innerHTML = `
    <p class="md-body-medium" style="color: var(--md-sys-color-on-surface-variant);">
      Envie este link para usuários remotos. Toda a área de configuração fica oculta e, ao concluir cada tarefa, <strong>os dados e toques vão direto para o seu Google Sheets</strong>${appState.googleSheetsUrl ? ' (conectado ✓)' : ' (configure o Google Sheets no topo para envio automático)'}.
    </p>
    <div class="m3-field-group">
      <label for="share-link-input" class="md-label-medium">URL do Teste Remoto (${escapeHtml(proj.name)})</label>
      <input id="share-link-input" type="text" readonly value="${shareUrl}" class="m3-input font-mono text-xs select-all" />
    </div>
  `;

  document.getElementById('dialog-actions').innerHTML = `
    <button type="button" onclick="closeDialog()" class="m3-btn m3-btn-text">Fechar</button>
    <a href="${shareUrl}" target="_blank" rel="noopener" class="m3-btn m3-btn-outlined">
      <span class="material-symbols-rounded text-[18px]">open_in_new</span>
      <span>Abrir Nova Aba</span>
    </a>
    <button type="button" onclick="copyShareLink()" class="m3-btn m3-btn-filled">
      <span class="material-symbols-rounded text-[18px]">content_copy</span>
      <span>Copiar Link</span>
    </button>
  `;
  openDialog();
}

export function copyShareLink() {
  const input = document.getElementById('share-link-input');
  input.select();
  input.setSelectionRange(0, 999999);
  document.execCommand('copy');
  showSnackbar('Link do participante copiado!');
}

export function openHotspotEditor(screenIndex) {
  const proj = getActiveProject();
  const task = getActiveTask();
  const screen = task.screens[screenIndex];
  const isDesktop = proj.deviceType === 'desktop';
  let draft = { ...screen.hotspot };
  let isDrawing = false;
  let startX = 0, startY = 0;

  const stageSizeClasses = isDesktop ? 'w-full max-w-[440px] aspect-[16/10]' : 'w-[240px] aspect-[9/19.2]';
  const fallbackUrl = isDesktop
    ? 'https://placehold.co/1280x800/282A2F/FFB4AB?text=Erro+no+Link'
    : 'https://placehold.co/360x720/282A2F/FFB4AB?text=Erro+no+Link';

  const driveId = extractGoogleDriveId(screen.imageUrl);
  const initialSrc = (driveId && driveImageCache.has(driveId))
    ? driveImageCache.get(driveId)
    : screen.imageUrl;

  document.getElementById('dialog-title').textContent = `Área Clicável — ${screen.name}`;
  document.getElementById('dialog-body').innerHTML = `
    <p class="md-body-small" style="color: var(--md-sys-color-on-surface-variant);">
      Clique e arraste sobre a tela abaixo para definir a região exata onde o participante deve tocar/clicar.
    </p>
    <div class="flex justify-center">
      <div id="hotspot-editor-stage"
           class="relative ${stageSizeClasses} rounded-2xl overflow-hidden border-2 cursor-crosshair select-none touch-none bg-black"
           style="border-color: var(--md-sys-color-primary);">
        <img id="hotspot-editor-img" src="${initialSrc}" referrerpolicy="no-referrer"
             onerror="handleScreenImgError(this, '${fallbackUrl}')"
             alt="Editor de hotspot" class="w-full h-full object-cover pointer-events-none" />
        <div id="hotspot-draft-box"
             class="absolute border-2 border-emerald-400 bg-emerald-400/30 rounded-md pointer-events-none flex items-center justify-center text-[10px] font-bold text-white shadow"
             style="left:${draft.x}%; top:${draft.y}%; width:${draft.w}%; height:${draft.h}%;">
          ALVO
        </div>
      </div>
    </div>
  `;

  document.getElementById('dialog-actions').innerHTML = `
    <button type="button" onclick="closeDialog()" class="m3-btn m3-btn-text">Cancelar</button>
    <button type="button" id="save-hotspot-btn" class="m3-btn m3-btn-filled">Salvar Área</button>
  `;

  openDialog();

  if (driveId && !driveImageCache.has(driveId) && appState.googleSheetsUrl) {
    fetchDriveImageViaAppsScript(driveId).then(base64Url => {
      const edImg = document.getElementById('hotspot-editor-img');
      if (base64Url && edImg) edImg.src = base64Url;
    });
  }

  const stage = document.getElementById('hotspot-editor-stage');
  const box = document.getElementById('hotspot-draft-box');

  const getRelCoords = (e) => {
    const rect = stage.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100))
    };
  };

  const updateBox = () => {
    box.style.left = draft.x + '%';
    box.style.top = draft.y + '%';
    box.style.width = draft.w + '%';
    box.style.height = draft.h + '%';
  };

  stage.addEventListener('pointerdown', (e) => {
    isDrawing = true;
    const pt = getRelCoords(e);
    startX = pt.x;
    startY = pt.y;
    draft = { x: startX, y: startY, w: 8, h: 6 };
    updateBox();
  });

  window.addEventListener('pointermove', (e) => {
    if (!isDrawing) return;
    const pt = getRelCoords(e);
    draft.x = Math.min(startX, pt.x);
    draft.y = Math.min(startY, pt.y);
    draft.w = Math.max(6, Math.abs(pt.x - startX));
    draft.h = Math.max(5, Math.abs(pt.y - startY));
    updateBox();
  });

  window.addEventListener('pointerup', () => { isDrawing = false; });

  document.getElementById('save-hotspot-btn').onclick = () => {
    task.screens[screenIndex].hotspot = {
      x: Number(draft.x.toFixed(1)),
      y: Number(draft.y.toFixed(1)),
      w: Number(draft.w.toFixed(1)),
      h: Number(draft.h.toFixed(1))
    };
    saveState();
    renderBuilder();
    closeDialog();
    showSnackbar('Área clicável atualizada!');
  };
}