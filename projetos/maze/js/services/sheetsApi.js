import {
  appState,
  saveState,
  getActiveProject,
  normalizeProject,
  isSheetsConnected
} from '../state.js';
import { escapeHtml } from '../utils.js';
import { openDialog, closeDialog, showSnackbar } from '../main.js';
import { renderBuilder } from '../views/builderView.js';
import { renderAnalytics } from '../views/analyticsView.js';

export const driveImageCache = new Map();

export function extractGoogleDriveId(url) {
  const str = (url || '').trim();
  const fileMatch = str.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  const idParamMatch = str.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?.*[?&]?id=([a-zA-Z0-9_-]+)/);
  const lh3Match = str.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
  return (fileMatch && fileMatch[1]) || (idParamMatch && idParamMatch[1]) || (lh3Match && lh3Match[1]) || null;
}

export function normalizeImageUrl(rawUrl) {
  const url = (rawUrl || '').trim();
  if (!url) return '';

  const driveId = extractGoogleDriveId(url);
  if (driveId) {
    return `https://drive.google.com/thumbnail?id=${driveId}&sz=w1600`;
  }
  return url;
}

export async function fetchDriveImageViaAppsScript(driveId) {
  if (driveImageCache.has(driveId)) {
    return driveImageCache.get(driveId);
  }
  const scriptUrl = (appState.googleSheetsUrl || '').trim();
  if (!scriptUrl) return null;

  try {
    const sep = scriptUrl.includes('?') ? '&' : '?';
    const resp = await fetch(`${scriptUrl}${sep}action=get_drive_image&id=${encodeURIComponent(driveId)}`, {
      method: 'GET',
      redirect: 'follow'
    });
    const data = await resp.json();
    if (data && data.ok && data.dataUrl) {
      driveImageCache.set(driveId, data.dataUrl);
      return data.dataUrl;
    }
  } catch (err) {
    console.warn('Falha ao buscar imagem do Drive via Apps Script:', err);
  }
  return null;
}

export async function handleScreenImgError(imgEl, fallbackUrl) {
  if (!imgEl) return;
  const currentSrc = imgEl.src || '';
  const driveId = extractGoogleDriveId(currentSrc);

  if (driveId && !imgEl.dataset.triedAppsScript) {
    imgEl.dataset.triedAppsScript = '1';
    const base64Url = await fetchDriveImageViaAppsScript(driveId);
    if (base64Url) {
      imgEl.src = base64Url;
      return;
    }
  }

  if (driveId && !imgEl.dataset.triedLh3) {
    imgEl.dataset.triedLh3 = '1';
    imgEl.src = `https://lh3.googleusercontent.com/d/${driveId}=w1600`;
    return;
  }

  imgEl.onerror = null;
  imgEl.src = fallbackUrl;
}

export function isValidAppsScriptUrl(url) {
  const str = (url || '').trim();
  return /^https:\/\/script\.google\.com\/(?:a\/[^/]+\/)?macros\/s\/[^/]+\/exec(?:\?.*)?$/i.test(str);
}

export function updateSheetsStatusIndicator() {
  const dot = document.getElementById('sheets-status-dot');
  if (!dot) return;
  if (isValidAppsScriptUrl(appState.googleSheetsUrl)) {
    dot.className = 'w-2.5 h-2.5 rounded-full bg-emerald-500';
  } else {
    dot.className = 'w-2.5 h-2.5 rounded-full bg-neutral-400';
  }
}

export async function sendToGoogleSheets(payload) {
  const url = (appState.googleSheetsUrl || '').trim();
  if (!url) return { ok: false, reason: 'no_url' };

  try {
    const response = await fetch(url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    const text = await response.text();
    try {
      return JSON.parse(text);
    } catch (_) {}
  } catch (_) {
    try {
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
    } catch (e2) {
      return { ok: false, error: String(e2) };
    }
  }

  if (payload.action === 'save_participant_study' && Array.isArray(payload.sessions) && payload.sessions.length > 0) {
    await new Promise(r => setTimeout(r, 1500));
    try {
      const sep = url.includes('?') ? '&' : '?';
      const checkResp = await fetch(`${url}${sep}action=get_sessions&_t=${Date.now()}`, { redirect: 'follow' });
      const checkData = await checkResp.json();
      if (checkData && checkData.ok && Array.isArray(checkData.sessions)) {
        const targetId = payload.sessions[0].id;
        const found = checkData.sessions.find(s => s.id === targetId);
        if (found) {
          return { ok: true, participantCode: found.participantCode || found.participantId };
        }
      }
    } catch (_) {}
  }

  if (payload.action === 'sync_project' && payload.project && payload.project.id) {
    await new Promise(r => setTimeout(r, 1200));
    try {
      const sep = url.includes('?') ? '&' : '?';
      const checkResp = await fetch(
        `${url}${sep}action=get_project&projectId=${encodeURIComponent(payload.project.id)}&_t=${Date.now()}`,
        { redirect: 'follow' }
      );
      const checkData = await checkResp.json();
      if (checkData && checkData.ok && checkData.project) {
        return { ok: true, updatedAt: checkData.project.updatedAt || new Date().toISOString() };
      }
    } catch (_) {}
  }

  if (payload.action === 'delete_project' || payload.action === 'clear_task_sessions') {
    await new Promise(r => setTimeout(r, 1200));
    return { ok: true };
  }

  return { ok: false, error: 'Não foi possível confirmar a gravação na planilha.' };
}

export async function syncActiveProjectToSheets(notifyUser = true) {
  if (!isSheetsConnected()) {
    if (notifyUser) openSheetsConfigDialog();
    return false;
  }
  const proj = getActiveProject();
  if (!proj) {
    if (notifyUser) showSnackbar('Nenhum projeto ativo para salvar.');
    return false;
  }
  if (notifyUser) showSnackbar('Salvando projeto na planilha...');
  const res = await sendToGoogleSheets({
    action: 'sync_project',
    project: proj
  });
  if (res && res.ok) {
    proj.updatedAt = res.updatedAt || new Date().toISOString();
    saveState();
    if (notifyUser) {
      showSnackbar('✓ Projeto e tarefas salvos na aba Projetos_e_Tarefas!');
    }
    return true;
  }
  if (notifyUser) {
    showSnackbar('Não foi possível confirmar o envio. Verifique a URL do Apps Script.');
  }
  return false;
}

let projectSyncTimer = null;
export function scheduleProjectSyncToSheets(delayMs = 900) {
  if (!isSheetsConnected()) return;
  clearTimeout(projectSyncTimer);
  projectSyncTimer = setTimeout(() => {
    syncActiveProjectToSheets(false);
  }, delayMs);
}

export async function deleteProjectFromSheets(projectId, deleteSessions = true) {
  if (!isSheetsConnected() || !projectId) return { ok: false };
  return sendToGoogleSheets({
    action: 'delete_project',
    projectId,
    deleteSessions
  });
}

export async function clearTaskSessionsInSheets(projectId, taskId) {
  if (!isSheetsConnected() || !projectId || !taskId) return { ok: false };
  return sendToGoogleSheets({
    action: 'clear_task_sessions',
    projectId,
    taskId
  });
}

export async function fetchRemoteProjectFromSheets(projectId) {
  const url = (appState.googleSheetsUrl || '').trim();
  if (!url || !projectId) {
    appState.isLoadingRemoteProject = false;
    appState.remoteProjectError = 'Link sem endereço da planilha ou ID do projeto.';
    return { ok: false };
  }

  try {
    appState.isLoadingRemoteProject = true;
    appState.remoteProjectError = '';
    const sep = url.includes('?') ? '&' : '?';
    const resp = await fetch(
      `${url}${sep}action=get_project&projectId=${encodeURIComponent(projectId)}&_t=${Date.now()}`,
      { method: 'GET', redirect: 'follow' }
    );
    const data = await resp.json();

    if (data && data.ok && data.project) {
      const remoteProj = normalizeProject(data.project);
      appState.projects = [remoteProj];
      appState.activeProjectId = remoteProj.id;
      appState.activeTaskId = remoteProj.tasks[0]?.id || '';
      appState.isLoadingRemoteProject = false;
      return { ok: true, project: remoteProj };
    }

    appState.isLoadingRemoteProject = false;
    appState.remoteProjectError = (data && data.error) || 'Estudo não encontrado na planilha.';
    return { ok: false };
  } catch (err) {
    appState.isLoadingRemoteProject = false;
    appState.remoteProjectError = 'Falha ao carregar o estudo remoto. Verifique sua conexão.';
    return { ok: false };
  }
}

export async function pullSessionsFromGoogleSheets(silent = false) {
  const url = (appState.googleSheetsUrl || '').trim();
  if (!url) {
    if (!silent) openSheetsConfigDialog();
    return false;
  }

  appState.isSyncingSheets = true;
  appState.sheetsSyncError = '';
  if (!silent) showSnackbar('Sincronizando projetos e resultados da planilha...');

  try {
    const sep = url.includes('?') ? '&' : '?';
    const resp = await fetch(`${url}${sep}action=get_all&_t=${Date.now()}`, {
      method: 'GET',
      redirect: 'follow'
    });
    const text = await resp.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      appState.sheetsSyncError = 'Erro de permissão no Apps Script. Verifique se o acesso está como "Qualquer pessoa".';
      if (!silent) showSnackbar(appState.sheetsSyncError);
      return false;
    }

    if (data && data.ok) {
      const remoteProjects = Array.isArray(data.projects) ? data.projects.map(normalizeProject) : [];
      const remoteSessions = Array.isArray(data.sessions) ? data.sessions : [];

      // Fonte Única da Verdade: substitui integralmente pelo conteúdo atual da planilha
      appState.projects = remoteProjects;
      appState.sessions = remoteSessions;

      // Revalida seleções ativas do Builder
      const activeProj = appState.projects.find(p => p.id === appState.activeProjectId) || appState.projects[0] || null;
      appState.activeProjectId = activeProj ? activeProj.id : '';
      const activeTask = activeProj
        ? (activeProj.tasks.find(t => t.id === appState.activeTaskId) || activeProj.tasks[0] || null)
        : null;
      appState.activeTaskId = activeTask ? activeTask.id : '';

      // Revalida seleções ativas de Resultados
      const analyticsProj = appState.projects.find(p => p.id === appState.analyticsProjectId) || activeProj;
      appState.analyticsProjectId = analyticsProj ? analyticsProj.id : '';
      const analyticsTask = analyticsProj
        ? (analyticsProj.tasks.find(t => t.id === appState.analyticsTaskId) || analyticsProj.tasks[0] || null)
        : null;
      appState.analyticsTaskId = analyticsTask ? analyticsTask.id : '';
      appState.analyticsParticipantId = 'ALL';

      saveState();
      if (appState.activeTab === 'builder') renderBuilder();
      if (appState.activeTab === 'analytics') renderAnalytics();

      if (!silent) {
        showSnackbar(`✓ Planilha sincronizada: ${remoteProjects.length} projeto(s) • ${remoteSessions.length} sessão(ões)`);
      }
      return true;
    }

    appState.sheetsSyncError = (data && data.error) || 'Erro ao ler dados da planilha.';
    if (!silent) showSnackbar(appState.sheetsSyncError);
    return false;
  } catch (err) {
    appState.sheetsSyncError = 'Falha de conexão com o Google Sheets: ' + err.message;
    if (!silent) showSnackbar(appState.sheetsSyncError);
    return false;
  } finally {
    appState.isSyncingSheets = false;
  }
}

export function openSheetsConfigDialog() {
  document.getElementById('dialog-title').textContent = 'Conectar Google Sheets';
  document.getElementById('dialog-body').innerHTML = `
    <p class="md-body-medium" style="color: var(--md-sys-color-on-surface-variant);">
      Cole abaixo a <strong>URL do App da Web</strong> gerada no Google Apps Script (terminada em <code>/exec</code>).
      Quando conectado, todos os projetos e resultados passam a vir <strong>exclusivamente da planilha</strong>.
    </p>
    <div class="m3-field-group">
      <label for="sheets-url-input" class="md-label-medium">URL do Google Apps Script (/exec)</label>
      <input id="sheets-url-input" type="url" class="m3-input font-mono text-xs"
             value="${escapeHtml(appState.googleSheetsUrl || '')}"
             placeholder="https://script.google.com/macros/s/.../exec" />
    </div>
    <div class="p-3.5 rounded-2xl text-xs flex flex-col gap-1"
         style="background-color: var(--md-sys-color-surface-container); color: var(--md-sys-color-on-surface-variant);">
      <strong>O que será gravado automaticamente na planilha:</strong>
      <span>• Aba <b>Projetos_e_Tarefas</b>: Nome, Celular/Desktop, Tarefas, Cenários, Regras, Links e Hotspots.</span>
      <span>• Aba <b>Sessoes_e_Toques</b>: Participante (U01, U02...), Nome, Nota 1-5, Coordenadas X/Y e Histórico.</span>
      <span>• Aba <b>Resumo_Metricas</b> e <b>Resumo_por_Participante</b>: Indicadores gerais e por usuário.</span>
    </div>
  `;
  document.getElementById('dialog-actions').innerHTML = `
    <button type="button" onclick="closeDialog()" class="m3-btn m3-btn-text">Cancelar</button>
    <button type="button" id="save-sheets-url-btn" class="m3-btn m3-btn-filled">
      <span class="material-symbols-rounded text-[18px]">check</span>
      <span>Salvar e Sincronizar</span>
    </button>
  `;
  openDialog();

  document.getElementById('save-sheets-url-btn').onclick = async () => {
    const val = document.getElementById('sheets-url-input').value.trim();
    if (val && !isValidAppsScriptUrl(val)) {
      showSnackbar('URL inválida. Cole a URL do App da Web do Apps Script terminando em /exec.');
      return;
    }

    const hadCustomLocalProject = appState.projects.some(p => p.id !== 'proj-sample-1');
    appState.googleSheetsUrl = val;
    saveState();
    updateSheetsStatusIndicator();
    closeDialog();

    if (val) {
      if (hadCustomLocalProject) {
        await syncActiveProjectToSheets(false);
      }
      await pullSessionsFromGoogleSheets(false);
    } else {
      showSnackbar('Google Sheets desconectado. Usando armazenamento local.');
    }
  };
}