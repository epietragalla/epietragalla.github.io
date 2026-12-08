import { appState, loadState, isSheetsConnected } from './state.js';
import {
  updateSheetsStatusIndicator,
  openSheetsConfigDialog,
  syncActiveProjectToSheets,
  pullSessionsFromGoogleSheets,
  fetchRemoteProjectFromSheets
} from './services/sheetsApi.js';
import * as builderView from './views/builderView.js';
import * as playerView from './views/playerView.js';
import * as analyticsView from './views/analyticsView.js';

const THEME_STORAGE_KEY = 'touchmaze_m3_theme';

export function openDialog() {
  document.getElementById('m3-dialog-backdrop').classList.remove('hidden');
}

export function closeDialog() {
  document.getElementById('m3-dialog-backdrop').classList.add('hidden');
}

let snackbarTimeout = null;
export function showSnackbar(message) {
  const sb = document.getElementById('m3-snackbar');
  document.getElementById('snackbar-text').textContent = message;
  sb.classList.remove('opacity-0', 'translate-y-4', 'pointer-events-none');
  clearTimeout(snackbarTimeout);
  snackbarTimeout = setTimeout(() => {
    sb.classList.add('opacity-0', 'translate-y-4', 'pointer-events-none');
  }, 3200);
}

export function applyTheme(theme) {
  appState.theme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', appState.theme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, appState.theme);
  } catch (_) {}

  const icon = document.getElementById('theme-toggle-icon');
  const btn = document.getElementById('theme-toggle-btn');
  if (appState.theme === 'light') {
    icon.textContent = 'dark_mode';
    btn.setAttribute('aria-label', 'Alternar para tema escuro');
  } else {
    icon.textContent = 'light_mode';
    btn.setAttribute('aria-label', 'Alternar para tema claro');
  }
}

export function toggleTheme() {
  const next = appState.theme === 'light' ? 'dark' : 'light';
  applyTheme(next);
  showSnackbar(next === 'dark' ? 'Tema escuro ativado' : 'Tema claro ativado');
}

export function switchTab(tabName) {
  if (appState.isRemoteParticipantMode && tabName !== 'player') tabName = 'player';
  playerView.cleanupActiveRunIfLeavingTab(tabName);
  appState.activeTab = tabName;

  ['builder', 'player', 'analytics'].forEach(t => {
    const el = document.getElementById(`view-${t}`);
    if (t === tabName) el.classList.remove('hidden');
    else el.classList.add('hidden');
  });

  document.querySelectorAll('.nav-dest').forEach(btn => {
    const isTarget = btn.id.endsWith(tabName);
    const pill = btn.querySelector('.nav-pill');
    const icon = btn.querySelector('.material-symbols-rounded');
    if (isTarget) {
      pill.style.backgroundColor = 'var(--md-sys-color-secondary-container)';
      pill.style.color = 'var(--md-sys-color-on-secondary-container)';
      icon.classList.add('icon-filled');
    } else {
      pill.style.backgroundColor = 'transparent';
      pill.style.color = 'var(--md-sys-color-on-surface-variant)';
      icon.classList.remove('icon-filled');
    }
  });

  if (tabName === 'builder') builderView.renderBuilder();
  if (tabName === 'player') playerView.resetPlayerToWelcome();
  if (tabName === 'analytics') {
    analyticsView.renderAnalytics();
    if (isSheetsConnected()) {
      pullSessionsFromGoogleSheets(true);
    }
  }
}

Object.assign(window, {
  switchTab,
  toggleTheme,
  openDialog,
  closeDialog,
  openSheetsConfigDialog,
  syncActiveProjectToSheets,
  pullSessionsFromGoogleSheets,
  ...builderView,
  ...playerView,
  ...analyticsView
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const backdrop = document.getElementById('m3-dialog-backdrop');
    if (backdrop && !backdrop.classList.contains('hidden')) {
      closeDialog();
    }
  }
});

window.addEventListener('DOMContentLoaded', async () => {
  loadState();
  updateSheetsStatusIndicator();

  let savedTheme = 'light';
  try {
    savedTheme = localStorage.getItem(THEME_STORAGE_KEY) || 'light';
  } catch (_) {}
  applyTheme(savedTheme);

  if (appState.isRemoteParticipantMode) {
    switchTab('player');
    if (appState.remoteProjectId && appState.googleSheetsUrl) {
      await fetchRemoteProjectFromSheets(appState.remoteProjectId);
      const welcomeVisible = !document.getElementById('player-stage-welcome').classList.contains('hidden');
      if (welcomeVisible) {
        playerView.resetPlayerToWelcome();
      }
    }
  } else {
    if (isSheetsConnected()) {
      appState.isSyncingSheets = true;
    }
    switchTab('builder');
    if (isSheetsConnected()) {
      await pullSessionsFromGoogleSheets(true);
      if (appState.activeTab === 'player') playerView.resetPlayerToWelcome();
    }
  }
});