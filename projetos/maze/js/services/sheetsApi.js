import { appState, saveState, getActiveProject } from '../state.js';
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
    const resp = await fetch(`${scriptUrl}${sep}action=get_drive_image&id=${encodeURIComponent(driveId)}`);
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

export function updateSheetsStatusIndicator() {
  const dot = document.getElementById('sheets-status-dot');
  if (!dot) return;
  if (appState.googleSheetsUrl && appState.googleSheetsUrl.startsWith('https://script.google.com/')) {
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
  } catch (err) {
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
      const checkResp = await fetch(`${url}${sep}action=get_sessions`);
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

  return { ok: false, error: 'Não foi possível confirmar a gravação na planilha.' };
}

export async function syncActiveProjectToSheets(notifyUser = true) {
  if (!appState.googleSheetsUrl) {
    if (notifyUser) openSheetsConfigDialog();
    return;
  }
  const proj = getActiveProject();
  if (notifyUser) showSnackbar('Salvando projeto na planilha...');
  const res = await sendToGoogleSheets({
    action: 'sync_project',
    project: proj
  });
  if (notifyUser) {
    if (res && res.ok) {
      showSnackbar('✓ Projeto e tarefas salvos na aba Projetos_e_Tarefas!');
    } else {
      showSnackbar('Não foi possível confirmar o envio. Verifique a URL do Apps Script.');
    }
  }
}

export async function pullSessionsFromGoogleSheets(silent = false) {
  const url = (appState.googleSheetsUrl || '').trim();
  if (!url) {
    if (!silent) openSheetsConfigDialog();
    return;
  }
  if (!silent) showSnackbar('Sincronizando projetos e respostas do Google Sheets...');
  try {
    const sep = url.includes('?') ? '&' : '?';
    const resp = await fetch(`${url}${sep}action=get_all`, {
      method: 'GET',
      redirect: 'follow'
    });
    const text = await resp.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      if (!silent) showSnackbar('Erro de permissão no Apps Script. Verifique se o acesso está como "Qualquer pessoa".');
      return;
    }

    if (data && data.ok) {
      let addedProjects = 0;
      let addedSessions = 0;

      if (Array.isArray(data.projects) && data.projects.length > 0) {
        data.projects.forEach(remoteProj => {
          const localIdx = appState.projects.findIndex(p => p.id === remoteProj.id);
          if (localIdx === -1) {
            appState.projects.unshift(remoteProj);
            addedProjects++;
          } else if (!appState.projects[localIdx].tasks || appState.projects[localIdx].tasks.length === 0) {
            appState.projects[localIdx] = remoteProj;
          }
        });

        if (addedProjects > 0 && appState.activeProjectId === 'proj-sample-1') {
          const firstReal = appState.projects.find(p => p.id !== 'proj-sample-1');
          if (firstReal) {
            appState.activeProjectId = firstReal.id;
            appState.activeTaskId = firstReal.tasks[0]?.id || '';
            appState.analyticsProjectId = firstReal.id;
            appState.analyticsTaskId = firstReal.tasks[0]?.id || '';
          }
        }
      }

      if (Array.isArray(data.sessions)) {
        data.sessions.forEach(remoteSess => {
          if (!appState.sessions.some(local => local.id === remoteSess.id)) {
            appState.sessions.unshift(remoteSess);
            addedSessions++;
          }
        });
      }

      saveState();
      if (appState.activeTab === 'builder') renderBuilder();
      if (appState.activeTab === 'analytics') renderAnalytics();

      if (!silent) {
        showSnackbar(`✓ Sincronizado! +${addedProjects} projeto(s) e +${addedSessions} sessão(ões) carregada(s).`);
      }
    } else if (!silent) {
      showSnackbar('Erro ao ler dados: ' + (data && data.error ? data.error : 'verifique a implantação.'));
    }
  } catch (err) {
    if (!silent) showSnackbar('Falha de conexão com o Google Sheets: ' + err.message);
  }
}

export function openSheetsConfigDialog() {
  document.getElementById('dialog-title').textContent = 'Conectar Google Sheets';
  document.getElementById('dialog-body').innerHTML = `
    <p class="md-body-medium" style="color: var(--md-sys-color-on-surface-variant);">
      Cole abaixo a <strong>URL do App da Web</strong> gerada no Google Apps Script (terminada em <code>/exec</code>).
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
    appState.googleSheetsUrl = val;
    saveState();
    updateSheetsStatusIndicator();
    closeDialog();
    if (val) {
      await syncActiveProjectToSheets(true);
    } else {
      showSnackbar('URL do Google Sheets removida.');
    }
  };
}