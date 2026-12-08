import {
  appState,
  saveState,
  getActiveProject,
  getNextLocalSequentialUserId
} from '../state.js';
import {
  EASE_SCALE_META,
  formatParticipantDisplay,
  isRealMobileDevice,
  setNativeMobileImmersive,
  downloadFile,
  escapeHtml
} from '../utils.js';
import { openDialog, closeDialog, showSnackbar } from '../main.js';
import {
  driveImageCache,
  extractGoogleDriveId,
  normalizeImageUrl,
  fetchDriveImageViaAppsScript,
  sendToGoogleSheets
} from '../services/sheetsApi.js';

let projectRunState = null;
let activeTaskRun = null;
let pendingRatingSession = null;
let timerInterval = null;
let isFullscreenPlayer = false;

export function cleanupActiveRunIfLeavingTab(targetTab) {
  if (activeTaskRun && targetTab !== 'player') {
    clearInterval(timerInterval);
    activeTaskRun = null;
    setNativeMobileImmersive(false);
    if (isFullscreenPlayer) toggleFullscreenPlayer(false);
  }
}

export function applyChassisDeviceLayout(deviceType) {
  const isDesktop = deviceType === 'desktop';
  const chassis = document.getElementById('phone-chassis-container');
  const mobileBar = document.getElementById('chassis-mobile-bar');
  const mobileHome = document.getElementById('chassis-mobile-home');
  const desktopBar = document.getElementById('chassis-desktop-bar');

  chassis.classList.toggle('desktop-mode', isDesktop);
  if (isDesktop) {
    mobileBar.classList.add('hidden');
    mobileHome.classList.add('hidden');
    desktopBar.classList.remove('hidden');
  } else {
    mobileBar.classList.remove('hidden');
    mobileHome.classList.remove('hidden');
    desktopBar.classList.add('hidden');
  }
}

export function resetPlayerToWelcome() {
  clearInterval(timerInterval);
  activeTaskRun = null;
  projectRunState = null;
  pendingRatingSession = null;
  setNativeMobileImmersive(false);
  if (isFullscreenPlayer) toggleFullscreenPlayer(false);

  const proj = getActiveProject();
  const validTasks = proj.tasks.filter(t => t.screens && t.screens.length > 0);
  const isDesktop = proj.deviceType === 'desktop';

  applyChassisDeviceLayout(proj.deviceType);

  document.getElementById('player-stage-welcome').classList.remove('hidden');
  document.getElementById('player-stage-intro').classList.add('hidden');
  document.getElementById('player-stage-active').classList.add('hidden');
  document.getElementById('player-stage-rating').classList.add('hidden');
  document.getElementById('player-stage-complete').classList.add('hidden');

  document.getElementById('welcome-project-title').textContent = proj.name;
  document.getElementById('welcome-tasks-badge').textContent = `${validTasks.length} tarefa${validTasks.length !== 1 ? 's' : ''}`;

  const devBadge = document.getElementById('welcome-device-badge');
  devBadge.innerHTML = isDesktop
    ? `<span class="material-symbols-rounded text-[15px]">desktop_windows</span> Desktop`
    : `<span class="material-symbols-rounded text-[15px]">smartphone</span> Celular`;

  document.getElementById('welcome-description-text').innerHTML =
    `Você realizará uma sequência de <strong>${validTasks.length} tarefa${validTasks.length !== 1 ? 's' : ''}</strong> interativas em tela de <strong>${isDesktop ? 'computador (desktop)' : 'celular'}</strong>. Leia a instrução de cada missão antes de começar.`;
}

export function beginProjectSequence(useFullscreen = false) {
  const proj = getActiveProject();
  const runnableTasks = proj.tasks.filter(t => t.screens && t.screens.length > 0);
  if (!runnableTasks.length) {
    showSnackbar('Este projeto ainda não possui tarefas com telas configuradas.');
    return;
  }

  const nameInput = document.getElementById('participant-name-input');
  const rawName = nameInput ? nameInput.value.trim() : '';
  const sessionGroupId = 'run-' + Date.now() + '-' + Math.floor(Math.random() * 1000);

  projectRunState = {
    project: proj,
    sessionGroupId,
    participantCode: '',
    participantId: sessionGroupId,
    participantRawName: rawName,
    participantName: rawName || 'Participante',
    tasks: runnableTasks,
    taskIndex: 0,
    completedTasksCount: 0,
    totalDurationMs: 0,
    totalTapsCount: 0,
    lastBatchResults: []
  };

  if (useFullscreen) toggleFullscreenPlayer(true);
  showTaskIntroScreen();
}

export function showTaskIntroScreen() {
  if (!projectRunState) return;
  setNativeMobileImmersive(false);

  const idx = projectRunState.taskIndex;
  const total = projectRunState.tasks.length;
  const task = projectRunState.tasks[idx];

  document.getElementById('player-stage-welcome').classList.add('hidden');
  document.getElementById('player-stage-active').classList.add('hidden');
  document.getElementById('player-stage-rating').classList.add('hidden');
  document.getElementById('player-stage-complete').classList.add('hidden');
  document.getElementById('player-stage-intro').classList.remove('hidden');

  document.getElementById('intro-task-step-pill').textContent = `Tarefa ${idx + 1} de ${total}`;
  document.getElementById('intro-steps-badge').textContent = `${task.screens.length} tela${task.screens.length !== 1 ? 's' : ''}`;
  document.getElementById('intro-task-title').textContent = task.title;
  document.getElementById('intro-task-desc').textContent = task.description || 'Explore a tela e conclua o objetivo.';
}

export function startCurrentTaskSession() {
  if (!projectRunState) return;
  const idx = projectRunState.taskIndex;
  const task = projectRunState.tasks[idx];

  activeTaskRun = {
    task,
    taskIndex: idx,
    startTime: performance.now(),
    timestamp: new Date().toISOString(),
    currentScreenIndex: 0,
    navigationStack: [0],
    taps: []
  };

  const shouldUseNativeMobileImmersive = (projectRunState.project.deviceType !== 'desktop') && isRealMobileDevice();
  setNativeMobileImmersive(shouldUseNativeMobileImmersive);

  document.getElementById('player-stage-intro').classList.add('hidden');
  document.getElementById('player-stage-active').classList.remove('hidden');
  window.scrollTo(0, 0);

  renderPlayerScreen();

  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    if (!activeTaskRun) return;
    const elapsedSec = Math.floor((performance.now() - activeTaskRun.startTime) / 1000);
    const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
    const secs = String(elapsedSec % 60).padStart(2, '0');
    document.getElementById('player-timer-display').textContent = `${mins}:${secs}`;
  }, 250);
}

export function renderPlayerScreen() {
  if (!activeTaskRun || !projectRunState) return;
  const sIdx = activeTaskRun.currentScreenIndex;
  const task = activeTaskRun.task;
  const screen = task.screens[sIdx];

  const tNum = projectRunState.taskIndex + 1;
  const tTotal = projectRunState.tasks.length;
  document.getElementById('player-progress-label').textContent =
    `Tarefa ${tNum}/${tTotal} • Tela ${sIdx + 1}/${task.screens.length}`;

  const imgEl = document.getElementById('player-screen-img');
  const loaderEl = document.getElementById('player-img-loader');
  loaderEl.classList.remove('hidden');

  imgEl.setAttribute('referrerpolicy', 'no-referrer');
  delete imgEl.dataset.triedAppsScript;
  delete imgEl.dataset.triedLh3;

  imgEl.onload = () => loaderEl.classList.add('hidden');
  imgEl.onerror = async () => {
    const driveId = extractGoogleDriveId(imgEl.src);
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
    loaderEl.classList.add('hidden');
    imgEl.onerror = null;
    imgEl.src = 'https://placehold.co/360x720/282A2F/FFB4AB?text=Imagem+Indisponivel';
  };

  const initialUrl = normalizeImageUrl(screen.imageUrl);
  const driveId = extractGoogleDriveId(initialUrl);
  if (driveId && driveImageCache.has(driveId)) {
    imgEl.src = driveImageCache.get(driveId);
  } else {
    imgEl.src = initialUrl;
  }
  window.scrollTo(0, 0);

  const helperBadge = document.getElementById('player-goal-badge');
  if (task.advanceMode === 'any') helperBadge.classList.remove('hidden');
  else helperBadge.classList.add('hidden');

  if (screen.isGoal && task.screens.length > 1) {
    setTimeout(() => {
      if (activeTaskRun && activeTaskRun.currentScreenIndex === sIdx) {
        completeCurrentTaskAndAdvance(true);
      }
    }, 1050);
  }
}

export function handlePhoneScreenTap(event) {
  if (!activeTaskRun) return;
  const surface = document.getElementById('phone-touch-surface');
  const rect = surface.getBoundingClientRect();

  const xPct = Number((((event.clientX - rect.left) / rect.width) * 100).toFixed(1));
  const yPct = Number((((event.clientY - rect.top) / rect.height) * 100).toFixed(1));
  const timeSinceStartMs = Math.round(performance.now() - activeTaskRun.startTime);

  const sIdx = activeTaskRun.currentScreenIndex;
  const task = activeTaskRun.task;
  const currentScreen = task.screens[sIdx];

  const candidates = (Array.isArray(currentScreen.hotspots) && currentScreen.hotspots.length > 0)
    ? currentScreen.hotspots
    : [currentScreen.hotspot];

  const matchedHotspot = candidates.find(hs =>
    hs &&
    xPct >= hs.x &&
    xPct <= (hs.x + hs.w) &&
    yPct >= hs.y &&
    yPct <= (hs.y + hs.h)
  );

  const isInsideHotspot = Boolean(matchedHotspot);
  const hitSuccess = task.advanceMode === 'any' ? true : isInsideHotspot;

  activeTaskRun.taps.push({
    screenIndex: sIdx,
    screenId: currentScreen.id,
    x: xPct,
    y: yPct,
    timeSinceStartMs,
    hitHotspot: isInsideHotspot
  });

  const ripple = document.createElement('div');
  ripple.className = 'touch-ripple-dot';
  ripple.style.left = `${xPct}%`;
  ripple.style.top = `${yPct}%`;
  ripple.style.backgroundColor = hitSuccess ? 'rgba(27, 109, 56, 0.45)' : 'rgba(74, 93, 158, 0.42)';
  ripple.style.border = hitSuccess ? '2px solid rgba(27, 109, 56, 0.9)' : '2px solid rgba(74, 93, 158, 0.85)';
  surface.appendChild(ripple);
  setTimeout(() => ripple.remove(), 700);

  if (hitSuccess) {
    if (currentScreen.isGoal) {
      setTimeout(() => completeCurrentTaskAndAdvance(true), 250);
      return;
    }

    let nextIndex = -1;
    if (matchedHotspot && matchedHotspot.targetScreenId) {
      if (matchedHotspot.targetScreenId === '__BACK__') {
        if (activeTaskRun.navigationStack && activeTaskRun.navigationStack.length > 1) {
          activeTaskRun.navigationStack.pop();
          nextIndex = activeTaskRun.navigationStack[activeTaskRun.navigationStack.length - 1];
        } else {
          nextIndex = Math.max(0, sIdx - 1);
        }
      } else {
        nextIndex = task.screens.findIndex(sc => sc.id === matchedHotspot.targetScreenId);
      }
    }

    if (nextIndex === -1) {
      nextIndex = sIdx + 1;
    }

    if (nextIndex >= task.screens.length) {
      setTimeout(() => completeCurrentTaskAndAdvance(true), 250);
    } else {
      setTimeout(() => {
        if (!activeTaskRun) return;
        activeTaskRun.currentScreenIndex = nextIndex;
        if (activeTaskRun.navigationStack) activeTaskRun.navigationStack.push(nextIndex);
        renderPlayerScreen();
      }, 210);
    }
  }
}

export function completeCurrentTaskAndAdvance(completed = true) {
  if (!activeTaskRun || !projectRunState) return;
  clearInterval(timerInterval);
  setNativeMobileImmersive(false);

  const durationMs = Math.round(performance.now() - activeTaskRun.startTime);
  const sessionRecord = {
    id: 'sess-' + Date.now() + '-' + projectRunState.taskIndex + '-' + Math.floor(Math.random() * 1000),
    participantCode: projectRunState.participantCode || '',
    participantId: projectRunState.sessionGroupId,
    participantRawName: projectRunState.participantRawName || '',
    participantName: projectRunState.participantRawName || 'Participante',
    projectId: projectRunState.project.id,
    projectName: projectRunState.project.name,
    deviceType: projectRunState.project.deviceType || 'mobile',
    taskId: activeTaskRun.task.id,
    taskTitle: activeTaskRun.task.title,
    timestamp: activeTaskRun.timestamp,
    durationMs,
    completed,
    easeRating: null,
    taps: activeTaskRun.taps
  };

  if (completed) projectRunState.completedTasksCount++;
  projectRunState.totalDurationMs += durationMs;
  projectRunState.totalTapsCount += activeTaskRun.taps.length;

  activeTaskRun = null;

  if (!completed) {
    projectRunState.lastBatchResults.push(sessionRecord);
    showSnackbar('Tarefa abandonada (registrada como não concluída).');

    if (projectRunState.taskIndex + 1 < projectRunState.tasks.length) {
      projectRunState.taskIndex++;
      showTaskIntroScreen();
    } else {
      finishFullProjectStudy();
    }
    return;
  }

  pendingRatingSession = sessionRecord;
  showPostTaskRatingScreen(sessionRecord);
}

export function showPostTaskRatingScreen(sessionRecord) {
  if (!projectRunState) return;
  setNativeMobileImmersive(false);
  if (isFullscreenPlayer) toggleFullscreenPlayer(false);

  document.getElementById('player-stage-active').classList.add('hidden');
  document.getElementById('player-stage-intro').classList.add('hidden');
  document.getElementById('player-stage-complete').classList.add('hidden');
  document.getElementById('player-stage-rating').classList.remove('hidden');

  document.querySelectorAll('.ease-rating-btn').forEach(b => b.classList.remove('selected'));

  const tNum = projectRunState.taskIndex + 1;
  const tTotal = projectRunState.tasks.length;
  document.getElementById('rating-task-progress').textContent = `Tarefa ${tNum} de ${tTotal}`;
  document.getElementById('rating-completed-task-name').textContent = sessionRecord.taskTitle;
}

export function submitTaskEaseRating(ratingValue, btnEl) {
  if (!pendingRatingSession || !projectRunState) return;

  if (btnEl) {
    document.querySelectorAll('.ease-rating-btn').forEach(b => b.classList.remove('selected'));
    btnEl.classList.add('selected');
  }

  const completedSession = {
    ...pendingRatingSession,
    easeRating: Number(ratingValue)
  };
  pendingRatingSession = null;

  projectRunState.lastBatchResults.push(completedSession);

  const chosen = EASE_SCALE_META[ratingValue];
  showSnackbar(`Avaliação registrada: ${chosen.emoji} ${ratingValue}/5 (${chosen.label})`);

  setTimeout(() => {
    if (!projectRunState) return;
    if (projectRunState.taskIndex + 1 < projectRunState.tasks.length) {
      projectRunState.taskIndex++;
      showTaskIntroScreen();
    } else {
      finishFullProjectStudy();
    }
  }, 280);
}

export async function finishFullProjectStudy() {
  setNativeMobileImmersive(false);
  if (isFullscreenPlayer) toggleFullscreenPlayer(false);

  document.getElementById('player-stage-active').classList.add('hidden');
  document.getElementById('player-stage-intro').classList.add('hidden');
  document.getElementById('player-stage-rating').classList.add('hidden');
  document.getElementById('player-stage-complete').classList.remove('hidden');

  document.getElementById('complete-tasks-val').textContent =
    `${projectRunState.completedTasksCount}/${projectRunState.tasks.length}`;
  document.getElementById('complete-time-val').textContent =
    (projectRunState.totalDurationMs / 1000).toFixed(1) + 's';
  document.getElementById('complete-taps-val').textContent =
    projectRunState.totalTapsCount;

  let assignedCode = getNextLocalSequentialUserId(projectRunState.project.id);
  const rawName = projectRunState.participantRawName || '';

  const syncPill = document.getElementById('sheets-sync-status-pill');
  const syncText = document.getElementById('sheets-sync-status-text');

  if (appState.googleSheetsUrl) {
    syncPill.classList.remove('hidden');
    syncPill.classList.add('inline-flex');
    syncText.textContent = 'Salvando respostas na planilha...';

    const res = await sendToGoogleSheets({
      action: 'save_participant_study',
      projectId: projectRunState.project.id,
      projectName: projectRunState.project.name,
      deviceType: projectRunState.project.deviceType || 'mobile',
      participantRawName: rawName,
      fallbackCode: assignedCode,
      sessions: projectRunState.lastBatchResults
    });

    if (res && res.ok && res.participantCode) {
      assignedCode = res.participantCode;
      syncText.textContent = `Dados salvos na planilha (${assignedCode})!`;
    } else {
      syncText.textContent = 'Dados salvos localmente.';
    }
  } else {
    syncPill.classList.add('hidden');
    syncPill.classList.remove('inline-flex');
  }

  const displayName = formatParticipantDisplay(assignedCode, rawName);
  projectRunState.participantCode = assignedCode;
  projectRunState.participantId = assignedCode;
  projectRunState.participantName = displayName;

  projectRunState.lastBatchResults = projectRunState.lastBatchResults.map(s => ({
    ...s,
    participantCode: assignedCode,
    participantId: assignedCode,
    participantRawName: rawName,
    participantName: displayName
  }));

  [...projectRunState.lastBatchResults].reverse().forEach(s => {
    appState.sessions.unshift(s);
  });
  saveState();
}

export function abandonSession() {
  if (activeTaskRun) completeCurrentTaskAndAdvance(false);
  else resetPlayerToWelcome();
}

export function toggleFullscreenPlayer(forceState) {
  const stage = document.getElementById('player-stage-active');
  const icon = document.getElementById('fullscreen-icon');
  isFullscreenPlayer = typeof forceState === 'boolean' ? forceState : !isFullscreenPlayer;
  if (isFullscreenPlayer) {
    stage.classList.add('fullscreen-player-active');
    icon.textContent = 'fullscreen_exit';
  } else {
    stage.classList.remove('fullscreen-player-active');
    icon.textContent = 'fullscreen';
  }
}

export function openTaskReminderDialog() {
  if (!activeTaskRun) return;
  document.getElementById('dialog-title').textContent = 'Instrução da Tarefa';
  document.getElementById('dialog-body').innerHTML = `
    <p class="md-title-medium">${escapeHtml(activeTaskRun.task.title)}</p>
    <p class="md-body-medium" style="color: var(--md-sys-color-on-surface-variant);">
      ${escapeHtml(activeTaskRun.task.description)}
    </p>
  `;
  document.getElementById('dialog-actions').innerHTML = `
    <button type="button" onclick="closeDialog()" class="m3-btn m3-btn-filled">Continuar Tarefa</button>
  `;
  openDialog();
}

export function exportLastRunReport() {
  if (!projectRunState || !projectRunState.lastBatchResults.length) {
    showSnackbar('Nenhum resultado recente para baixar.');
    return;
  }
  const payload = {
    projectId: projectRunState.project.id,
    projectName: projectRunState.project.name,
    participantCode: projectRunState.participantCode,
    participantName: projectRunState.participantName,
    exportedAt: new Date().toISOString(),
    sessions: projectRunState.lastBatchResults
  };
  downloadFile(JSON.stringify(payload, null, 2), 'application/json', `sessao-${projectRunState.participantCode}-${projectRunState.project.id}.json`);
  showSnackbar('Arquivo JSON da sessão baixado!');
}