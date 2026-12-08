import { appState, saveState, getActiveProject, isSheetsConnected } from '../state.js';
import {
  EASE_SCALE_META,
  getEaseMetaForScore,
  formatParticipantDisplay,
  formatResultDateTime,
  downloadFile,
  escapeHtml
} from '../utils.js';
import { openDialog, closeDialog, showSnackbar } from '../main.js';
import {
  driveImageCache,
  extractGoogleDriveId,
  fetchDriveImageViaAppsScript,
  handleScreenImgError,
  clearTaskSessionsInSheets
} from '../services/sheetsApi.js';

function csvSafeCell(val) {
  const str = String(val ?? '');
  const escaped = /^[=+\-@\t\r]/.test(str) ? "'" + str : str;
  return `"${escaped.replace(/"/g, '""')}"`;
}

export function selectAnalyticsProject(projectId) {
  appState.analyticsProjectId = projectId;
  const proj = appState.projects.find(p => p.id === projectId) || appState.projects[0];
  appState.analyticsTaskId = proj?.tasks[0]?.id || '';
  appState.analyticsParticipantId = 'ALL';
  appState.selectedAnalyticsScreenIndex = 0;
  renderAnalytics();
}

export function selectAnalyticsTask(taskId) {
  appState.analyticsTaskId = taskId;
  appState.selectedAnalyticsScreenIndex = 0;
  renderAnalytics();
}

export function selectAnalyticsParticipant(participantId) {
  appState.analyticsParticipantId = participantId || 'ALL';
  renderAnalytics();
}

function resetAnalyticsEmptyState() {
  document.getElementById('analytics-task-select').innerHTML = '<option value="">Nenhuma tarefa cadastrada</option>';
  document.getElementById('analytics-participant-select').innerHTML = '<option value="ALL">Resumo Geral (0)</option>';
  document.getElementById('participant-detail-banner').classList.add('hidden');
  document.getElementById('kpi-sessions').textContent = '0';
  document.getElementById('kpi-success-rate').textContent = '0%';
  const successCardSub = document.getElementById('kpi-success-rate')?.nextElementSibling;
  if (successCardSub) successCardSub.textContent = 'Concluíram esta tarefa';
  document.getElementById('kpi-avg-time').textContent = '0.0s';
  document.getElementById('kpi-misclick-rate').textContent = '0%';
  document.getElementById('kpi-ease-emoji').textContent = '😐';
  document.getElementById('kpi-ease-score').textContent = '—';
  document.getElementById('kpi-ease-label').textContent = 'Sem avaliações';
  document.getElementById('heatmap-screen-tabs').innerHTML = '';
  drawHeatmapForSelectedScreen({ deviceType: 'mobile' }, { screens: [] }, []);
  renderSessionsLog([]);
}

export function renderAnalytics() {
  const projSelect = document.getElementById('analytics-project-select');

  if (!appState.projects.length) {
    projSelect.innerHTML = appState.isSyncingSheets
      ? '<option value="">Sincronizando da planilha...</option>'
      : '<option value="">Nenhum projeto na planilha</option>';
    resetAnalyticsEmptyState();
    return;
  }

  projSelect.innerHTML = appState.projects.map(p =>
    `<option value="${p.id}" ${p.id === appState.analyticsProjectId ? 'selected' : ''}>${escapeHtml(p.name)}</option>`
  ).join('');

  const proj = appState.projects.find(p => p.id === appState.analyticsProjectId) || appState.projects[0];
  if (!proj) {
    resetAnalyticsEmptyState();
    return;
  }
  appState.analyticsProjectId = proj.id;

  const taskSelect = document.getElementById('analytics-task-select');
  if (!proj.tasks.length) {
    resetAnalyticsEmptyState();
    return;
  }

  taskSelect.innerHTML = proj.tasks.map((t, idx) =>
    `<option value="${t.id}" ${t.id === appState.analyticsTaskId ? 'selected' : ''}>Tarefa ${idx + 1}: ${escapeHtml(t.title)}</option>`
  ).join('');

  const task = proj.tasks.find(t => t.id === appState.analyticsTaskId) || proj.tasks[0];
  appState.analyticsTaskId = task.id;

  const projectSessions = appState.sessions.filter(s => s.projectId === proj.id);
  const participantsMap = new Map();
  projectSessions.forEach(s => {
    const pId = s.participantCode || s.participantId || s.id;
    if (!participantsMap.has(pId)) {
      const dateTimeStr = formatResultDateTime(s.timestamp);
      const baseName = formatParticipantDisplay(pId, s.participantRawName || s.participantName || '');
      participantsMap.set(pId, {
        id: pId,
        name: baseName,
        fullLabel: `${baseName}  ${dateTimeStr}`,
        sessions: []
      });
    }
    participantsMap.get(pId).sessions.push(s);
  });

  const partSelect = document.getElementById('analytics-participant-select');
  const participantsList = Array.from(participantsMap.values()).sort((a, b) => a.id.localeCompare(b.id));
  if (appState.analyticsParticipantId !== 'ALL' && !participantsMap.has(appState.analyticsParticipantId)) {
    appState.analyticsParticipantId = 'ALL';
  }

  partSelect.innerHTML = [
    `<option value="ALL" ${appState.analyticsParticipantId === 'ALL' ? 'selected' : ''}>Resumo Geral — Todos (${participantsList.length})</option>`,
    ...participantsList.map(p =>
      `<option value="${escapeHtml(p.id)}" ${appState.analyticsParticipantId === p.id ? 'selected' : ''}>${escapeHtml(p.fullLabel)}</option>`
    )
  ].join('');

  const detailBanner = document.getElementById('participant-detail-banner');
  if (appState.analyticsParticipantId !== 'ALL' && participantsMap.has(appState.analyticsParticipantId)) {
    const selectedPart = participantsMap.get(appState.analyticsParticipantId);
    const partCompleted = selectedPart.sessions.filter(s => s.completed).length;
    const partTotalSec = (selectedPart.sessions.reduce((acc, s) => acc + s.durationMs, 0) / 1000).toFixed(1);
    const partRated = selectedPart.sessions.filter(s => typeof s.easeRating === 'number');
    const partAvgEase = partRated.length
      ? (partRated.reduce((acc, s) => acc + s.easeRating, 0) / partRated.length).toFixed(1) + '/5'
      : 'N/A';

    detailBanner.classList.remove('hidden');
    document.getElementById('participant-banner-name').textContent = selectedPart.fullLabel;
    document.getElementById('participant-banner-meta').textContent =
      `Concluiu ${partCompleted}/${selectedPart.sessions.length} tarefa(s) • Tempo total no estudo: ${partTotalSec}s • Facilidade média: ${partAvgEase}`;
  } else {
    detailBanner.classList.add('hidden');
  }

  const filteredSessions = appState.sessions.filter(s => {
    const matchProjAndTask = s.projectId === proj.id && s.taskId === task.id;
    if (!matchProjAndTask) return false;
    if (appState.analyticsParticipantId === 'ALL') return true;
    return (s.participantCode || s.participantId || s.id) === appState.analyticsParticipantId;
  });

  const totalSessions = filteredSessions.length;
  const completedSessions = filteredSessions.filter(s => s.completed);
  const directSuccessCount = completedSessions.filter(s => Array.isArray(s.taps) && s.taps.every(t => t.hitHotspot)).length;
  const successRate = totalSessions ? Math.round((completedSessions.length / totalSessions) * 100) : 0;
  const avgTimeMs = totalSessions
    ? filteredSessions.reduce((acc, s) => acc + s.durationMs, 0) / totalSessions
    : 0;

  const allTaps = filteredSessions.flatMap(s => Array.isArray(s.taps) ? s.taps : []);
  const misclicks = allTaps.filter(t => !t.hitHotspot).length;
  const misclickRate = allTaps.length ? Math.round((misclicks / allTaps.length) * 100) : 0;

  const ratedSessions = filteredSessions.filter(s => typeof s.easeRating === 'number' && s.easeRating >= 1 && s.easeRating <= 5);
  const avgEase = ratedSessions.length
    ? ratedSessions.reduce((acc, s) => acc + s.easeRating, 0) / ratedSessions.length
    : null;
  const easeMeta = getEaseMetaForScore(avgEase);

  document.getElementById('kpi-sessions').textContent = totalSessions;
  document.getElementById('kpi-success-rate').textContent = `${successRate}%`;
  const successCardSub = document.getElementById('kpi-success-rate')?.nextElementSibling;
  if (successCardSub) {
    successCardSub.textContent = totalSessions
      ? `${directSuccessCount} direto • ${completedSessions.length - directSuccessCount} indireto`
      : 'Concluíram esta tarefa';
  }
  document.getElementById('kpi-avg-time').textContent = `${(avgTimeMs / 1000).toFixed(1)}s`;
  document.getElementById('kpi-misclick-rate').textContent = `${misclickRate}%`;
  document.getElementById('kpi-ease-emoji').textContent = easeMeta.emoji;
  document.getElementById('kpi-ease-score').textContent = avgEase !== null ? `${avgEase.toFixed(1)}/5` : '—';
  document.getElementById('kpi-ease-label').textContent = avgEase !== null ? easeMeta.label : 'Sem avaliações';

  const heatmapFrameBox = document.getElementById('heatmap-frame-box');
  if (proj.deviceType === 'desktop') {
    heatmapFrameBox.className = 'relative w-full max-w-[480px] aspect-[16/10] rounded-2xl overflow-hidden shadow-lg border bg-black transition-all';
  } else {
    heatmapFrameBox.className = 'relative w-full max-w-[300px] aspect-[9/19.2] rounded-2xl overflow-hidden shadow-lg border bg-black transition-all';
  }

  if (appState.selectedAnalyticsScreenIndex >= task.screens.length) {
    appState.selectedAnalyticsScreenIndex = 0;
  }

  const tabsEl = document.getElementById('heatmap-screen-tabs');
  tabsEl.innerHTML = '';
  task.screens.forEach((scr, idx) => {
    const count = allTaps.filter(t => t.screenId === scr.id || t.screenIndex === idx).length;
    const btn = document.createElement('button');
    btn.className = `m3-chip shrink-0 ${idx === appState.selectedAnalyticsScreenIndex ? 'selected' : ''}`;
    btn.innerHTML = `<span>Tela ${idx + 1}</span> <span class="opacity-75">(${count})</span>`;
    btn.onclick = () => {
      appState.selectedAnalyticsScreenIndex = idx;
      renderAnalytics();
    };
    tabsEl.appendChild(btn);
  });

  drawHeatmapForSelectedScreen(proj, task, filteredSessions);
  renderSessionsLog(filteredSessions);
}

export function toggleHeatmapMarkers() {
  appState.showHeatmapMarkers = !appState.showHeatmapMarkers;
  document.getElementById('toggle-markers-chip').classList.toggle('selected', appState.showHeatmapMarkers);
  renderAnalytics();
}

export function toggleHeatmapHotspotOverlay() {
  appState.showHeatmapHotspot = !appState.showHeatmapHotspot;
  document.getElementById('toggle-hotspot-overlay-chip').classList.toggle('selected', appState.showHeatmapHotspot);
  renderAnalytics();
}

function drawHeatmapForSelectedScreen(proj, task, filteredSessions) {
  const idx = appState.selectedAnalyticsScreenIndex;
  const screen = task.screens[idx];
  const frameBox = document.getElementById('heatmap-frame-box');
  const imgEl = document.getElementById('heatmap-bg-img');
  const hsBox = document.getElementById('heatmap-hotspot-box');
  const markersLayer = document.getElementById('heatmap-markers-layer');
  const canvas = document.getElementById('heatmap-canvas');
  const ctx = canvas.getContext('2d');

  hsBox.classList.add('hidden');
  let multiHsLayer = document.getElementById('heatmap-hotspots-layer');
  if (!multiHsLayer) {
    multiHsLayer = document.createElement('div');
    multiHsLayer.id = 'heatmap-hotspots-layer';
    multiHsLayer.className = 'absolute inset-0 pointer-events-none';
    frameBox.insertBefore(multiHsLayer, markersLayer);
  }
  multiHsLayer.innerHTML = '';

  if (!screen) {
    imgEl.onload = null;
    imgEl.src = 'https://placehold.co/360x720/282A2F/C5C6D0?text=Sem+Telas';
    markersLayer.innerHTML = '';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    return;
  }

  frameBox.style.aspectRatio = proj.deviceType === 'desktop' ? '16 / 10' : '9 / 19.2';

  const screenTaps = [];
  filteredSessions.forEach(sess => {
    (sess.taps || []).forEach((tap, tapIdx) => {
      if (tap.screenId === screen.id || tap.screenIndex === idx) {
        screenTaps.push({ ...tap, order: tapIdx + 1 });
      }
    });
  });

  const paintHeatmapCanvas = () => {
    const baseW = proj.deviceType === 'desktop' ? 480 : 300;
    let baseH = proj.deviceType === 'desktop' ? 300 : 640;
    if (imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
      frameBox.style.aspectRatio = `${imgEl.naturalWidth} / ${imgEl.naturalHeight}`;
      baseH = Math.max(120, Math.round(baseW * (imgEl.naturalHeight / imgEl.naturalWidth)));
    }

    const w = canvas.width = baseW;
    const h = canvas.height = baseH;
    ctx.clearRect(0, 0, w, h);

    screenTaps.forEach(tap => {
      const cx = (tap.x / 100) * w;
      const cy = (tap.y / 100) * h;
      const radius = 34;

      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius);
      grad.addColorStop(0, 'rgba(239, 68, 68, 0.78)');
      grad.addColorStop(0.4, 'rgba(234, 179, 8, 0.55)');
      grad.addColorStop(0.75, 'rgba(34, 197, 94, 0.28)');
      grad.addColorStop(1, 'rgba(59, 130, 246, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    });
  };

  imgEl.onload = paintHeatmapCanvas;

  const driveId = extractGoogleDriveId(screen.imageUrl);
  if (driveId && driveImageCache.has(driveId)) {
    imgEl.src = driveImageCache.get(driveId);
  } else {
    imgEl.onerror = () => handleScreenImgError(imgEl, 'https://placehold.co/360x720/282A2F/C5C6D0?text=Erro+no+Link');
    imgEl.src = screen.imageUrl || 'https://placehold.co/360x720/282A2F/C5C6D0?text=Sem+Imagem';
    if (driveId && appState.googleSheetsUrl) {
      fetchDriveImageViaAppsScript(driveId).then(base64Url => {
        if (base64Url && imgEl.isConnected) imgEl.src = base64Url;
      });
    }
  }

  if (appState.showHeatmapHotspot && !screen.isGoal) {
    const activeHotspots = (Array.isArray(screen.hotspots) && screen.hotspots.length > 0)
      ? screen.hotspots
      : (screen.hotspot ? [screen.hotspot] : []);

    multiHsLayer.innerHTML = activeHotspots.map(hs => `
      <div class="absolute border-2 border-dashed border-emerald-400 bg-emerald-400/15 pointer-events-none rounded-lg"
           style="left:${hs.x}%; top:${hs.y}%; width:${hs.w}%; height:${hs.h}%;"></div>
    `).join('');
  }

  paintHeatmapCanvas();

  markersLayer.innerHTML = '';
  if (appState.showHeatmapMarkers) {
    screenTaps.forEach(tap => {
      const pin = document.createElement('div');
      pin.className = 'absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center text-white shadow-md border-2 border-white';
      pin.style.left = `${tap.x}%`;
      pin.style.top = `${tap.y}%`;
      pin.style.backgroundColor = tap.hitHotspot ? '#1B6D38' : '#BA1A1A';
      pin.textContent = tap.order;
      markersLayer.appendChild(pin);
    });
  }
}

function renderSessionsLog(filteredSessions) {
  const container = document.getElementById('sessions-list-container');
  container.innerHTML = '';

  if (!filteredSessions.length) {
    container.innerHTML = `
      <div class="p-8 text-center rounded-2xl border border-dashed" style="border-color: var(--md-sys-color-outline-variant);">
        <span class="material-symbols-rounded text-4xl mb-2" style="color: var(--md-sys-color-outline);">touch_app</span>
        <p class="md-title-medium">Nenhuma sessão nesta tarefa</p>
        <p class="md-body-small mt-1" style="color: var(--md-sys-color-on-surface-variant);">
          Execute o teste ou clique em "Sincronizar Planilha" para puxar respostas remotas.
        </p>
      </div>
    `;
    return;
  }

  filteredSessions.forEach((sess, i) => {
    const dateStr = formatResultDateTime(sess.timestamp);
    const item = document.createElement('div');
    item.className = 'p-4 rounded-2xl border flex flex-col gap-3';
    item.style.backgroundColor = 'var(--md-sys-color-surface-container-low)';
    item.style.borderColor = 'var(--md-sys-color-outline-variant)';

    const pId = sess.participantCode || sess.participantId || sess.id;
    const baseName = formatParticipantDisplay(pId, sess.participantRawName || sess.participantName || `Sessão #${filteredSessions.length - i}`);
    const fullHeaderLabel = `${baseName}  ${dateStr}`;

    const taps = Array.isArray(sess.taps) ? sess.taps : [];
    const isDirectSuccess = sess.completed && taps.every(t => t.hitHotspot);
    const statusLabel = sess.completed
      ? (isDirectSuccess ? 'Sucesso Direto' : 'Sucesso Indireto')
      : 'Abandonada';

    const hasRating = typeof sess.easeRating === 'number' && EASE_SCALE_META[sess.easeRating];
    const ratingBadge = hasRating
      ? `<span class="px-2.5 py-0.5 rounded-full md-label-small inline-flex items-center gap-1"
               style="background-color: var(--md-sys-color-secondary-container); color: var(--md-sys-color-on-secondary-container);">
           <span>${EASE_SCALE_META[sess.easeRating].emoji}</span>
           <span>${sess.easeRating}/5 (${EASE_SCALE_META[sess.easeRating].label})</span>
         </span>`
      : '';

    const tapsBadges = taps.map((t, idx) => `
      <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium"
            style="background-color: ${t.hitHotspot ? 'var(--md-sys-color-success-container)' : 'var(--md-sys-color-error-container)'};
                   color: ${t.hitHotspot ? 'var(--md-sys-color-on-success-container)' : 'var(--md-sys-color-on-error-container)'};">
        #${idx + 1} T${t.screenIndex + 1} (${t.x}%, ${t.y}%) • ${(t.timeSinceStartMs / 1000).toFixed(1)}s
      </span>
    `).join('');

    item.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onclick="selectAnalyticsParticipant('${escapeHtml(pId)}')"
                class="md-title-small underline decoration-dotted hover:opacity-80 bg-transparent border-none p-0 cursor-pointer text-left"
                style="color: var(--md-sys-color-primary);"
                title="Filtrar resultados apenas deste participante">
          ${escapeHtml(fullHeaderLabel)}
        </button>
        <div class="flex flex-wrap items-center gap-1.5">
          ${ratingBadge}
          <span class="px-2.5 py-0.5 rounded-full md-label-small"
                style="background-color: ${sess.completed ? 'var(--md-sys-color-success-container)' : 'var(--md-sys-color-error-container)'};
                       color: ${sess.completed ? 'var(--md-sys-color-on-success-container)' : 'var(--md-sys-color-on-error-container)'};">
            ${statusLabel} • ${(sess.durationMs / 1000).toFixed(1)}s
          </span>
        </div>
      </div>
      <div class="flex flex-wrap gap-1.5">
        ${tapsBadges || '<span class="md-body-small opacity-70">Sem toques registrados</span>'}
      </div>
    `;
    container.appendChild(item);
  });
}

export function importParticipantSessionDialog() {
  document.getElementById('dialog-title').textContent = 'Importar Sessão Remota (JSON)';
  document.getElementById('dialog-body').innerHTML = `
    <p class="md-body-small">Selecione o arquivo <code>.json</code> baixado pelo participante:</p>
    <input type="file" id="import-json-file" accept=".json,application/json" class="m3-input !p-3" />
  `;
  document.getElementById('dialog-actions').innerHTML = `
    <button type="button" onclick="closeDialog()" class="m3-btn m3-btn-text">Cancelar</button>
    <button type="button" id="confirm-import-json-btn" class="m3-btn m3-btn-filled">Importar</button>
  `;
  openDialog();

  document.getElementById('confirm-import-json-btn').onclick = () => {
    const file = document.getElementById('import-json-file').files[0];
    if (!file) return showSnackbar('Selecione um arquivo JSON primeiro.');
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        const incoming = Array.isArray(parsed.sessions) ? parsed.sessions : [];
        let added = 0;
        incoming.forEach(s => {
          if (!appState.sessions.some(existing => existing.id === s.id)) {
            appState.sessions.unshift(s);
            added++;
          }
        });
        saveState();
        closeDialog();
        renderAnalytics();
        showSnackbar(`${added} sessão(ões) importada(s)!`);
      } catch (err) {
        showSnackbar('Arquivo JSON inválido.');
      }
    };
    reader.readAsText(file);
  };
}

export function exportData(format) {
  const proj = appState.projects.find(p => p.id === appState.analyticsProjectId) || getActiveProject();
  if (!proj) {
    showSnackbar('Nenhum projeto selecionado para exportar.');
    return;
  }
  const projSessions = appState.sessions.filter(s => s.projectId === proj.id);

  if (!projSessions.length) {
    showSnackbar('Não há sessões registradas neste projeto para exportar.');
    return;
  }

  if (format === 'json') {
    downloadFile(
      JSON.stringify({ project: proj.name, exportedAt: new Date().toISOString(), sessions: projSessions }, null, 2),
      'application/json',
      `touchmaze-${proj.id}.json`
    );
  } else {
    const rows = [[
      'project_name',
      'device_type',
      'participant_id',
      'participant_name',
      'task_title',
      'session_id',
      'timestamp',
      'completed',
      'duration_ms',
      'facilidade_nota_1_a_5',
      'tap_order',
      'screen_number',
      'x_percent',
      'y_percent',
      'time_ms',
      'hit_target'
    ]];

    projSessions.forEach(s => {
      const pCode = s.participantCode || s.participantId || s.id;
      const pName = s.participantRawName || s.participantName || pCode;
      const taps = Array.isArray(s.taps) ? s.taps : [];

      if (taps.length === 0) {
        rows.push([
          csvSafeCell(proj.name),
          proj.deviceType || 'mobile',
          csvSafeCell(pCode),
          csvSafeCell(pName),
          csvSafeCell(s.taskTitle || ''),
          csvSafeCell(s.id),
          csvSafeCell(s.timestamp),
          s.completed,
          s.durationMs,
          s.easeRating ?? '',
          '',
          '',
          '',
          '',
          '',
          ''
        ]);
      } else {
        taps.forEach((t, idx) => {
          rows.push([
            csvSafeCell(proj.name),
            proj.deviceType || 'mobile',
            csvSafeCell(pCode),
            csvSafeCell(pName),
            csvSafeCell(s.taskTitle || ''),
            csvSafeCell(s.id),
            csvSafeCell(s.timestamp),
            s.completed,
            s.durationMs,
            s.easeRating ?? '',
            idx + 1,
            t.screenIndex + 1,
            t.x,
            t.y,
            t.timeSinceStartMs,
            t.hitHotspot
          ]);
        });
      }
    });
    downloadFile(rows.map(r => r.join(',')).join('\n'), 'text/csv;charset=utf-8;', `touchmaze-${proj.id}.csv`);
  }
  showSnackbar(`Relatório ${format.toUpperCase()} exportado!`);
}

export function confirmClearSessions() {
  if (!appState.analyticsProjectId || !appState.analyticsTaskId) {
    return showSnackbar('Nenhuma tarefa selecionada.');
  }
  const connected = isSheetsConnected();
  document.getElementById('dialog-title').textContent = connected
    ? 'Limpar Resultados desta Tarefa na Planilha?'
    : 'Limpar Resultados Locais desta Tarefa?';
  document.getElementById('dialog-body').innerHTML = `
    <p class="md-body-medium">
      ${connected
        ? 'As sessões registradas para a tarefa selecionada serão removidas da aba <strong>Sessoes_e_Toques</strong> e os resumos serão recalculados no Google Sheets.'
        : 'As sessões armazenadas localmente para a tarefa selecionada serão removidas deste navegador.'}
    </p>
  `;
  document.getElementById('dialog-actions').innerHTML = `
    <button type="button" onclick="closeDialog()" class="m3-btn m3-btn-text">Cancelar</button>
    <button type="button" onclick="clearCurrentTaskSessions()" class="m3-btn m3-btn-filled"
            style="background-color: var(--md-sys-color-error); color: var(--md-sys-color-on-error);">Limpar</button>
  `;
  openDialog();
}

export async function clearCurrentTaskSessions() {
  const projectId = appState.analyticsProjectId;
  const taskId = appState.analyticsTaskId;
  const connected = isSheetsConnected();

  appState.sessions = appState.sessions.filter(
    s => !(s.projectId === projectId && s.taskId === taskId)
  );
  saveState();
  closeDialog();
  renderAnalytics();

  if (connected) {
    showSnackbar('Removendo sessões da planilha...');
    const res = await clearTaskSessionsInSheets(projectId, taskId);
    showSnackbar(res && res.ok ? 'Sessões removidas do Google Sheets!' : 'Removido localmente (verifique a conexão com a planilha).');
  } else {
    showSnackbar('Sessões locais removidas.');
  }
}