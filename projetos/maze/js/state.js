import { formatSequentialUserId } from './utils.js';
import { decodeSharePayload } from './services/shareCodec.js';

export const STORAGE_KEY = 'touchmaze_m3_multiproject_v3';

export const appState = {
  theme: 'light',
  activeTab: 'builder',
  googleSheetsUrl: '',
  projects: [],
  activeProjectId: '',
  activeTaskId: '',
  sessions: [],
  analyticsProjectId: '',
  analyticsTaskId: '',
  analyticsParticipantId: 'ALL',
  selectedAnalyticsScreenIndex: 0,
  showHeatmapMarkers: true,
  showHeatmapHotspot: true,
  isRemoteParticipantMode: false
};

export function makeMockScreenUrl(svgInner, width = 360, height = 720) {
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
      <defs>
        <linearGradient id="bgGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#F8F9FF"/>
          <stop offset="100%" stop-color="#EEF1FA"/>
        </linearGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="url(#bgGrad)"/>
      ${svgInner}
    </svg>
  `);
}

export function buildDefaultSampleProject() {
  const t1s1 = makeMockScreenUrl(`
    <rect x="0" y="0" width="360" height="64" fill="#FFFFFF"/>
    <text x="20" y="40" font-family="sans-serif" font-size="20" font-weight="bold" fill="#1A1B21">NovaRun Store</text>
    <rect x="20" y="80" width="320" height="120" rx="20" fill="#4A5D9E"/>
    <text x="38" y="122" font-family="sans-serif" font-size="13" fill="#DCE1FF">COLEÇÃO 2026</text>
    <text x="38" y="150" font-family="sans-serif" font-size="22" font-weight="bold" fill="#FFFFFF">Corrida &amp; Conforto</text>
    <text x="20" y="236" font-family="sans-serif" font-size="16" font-weight="bold" fill="#1A1B21">Destaques</text>
    <rect x="20" y="254" width="152" height="210" rx="16" fill="#FFFFFF" stroke="#C5C6D0"/>
    <rect x="32" y="266" width="128" height="100" rx="12" fill="#DCE1FF"/>
    <text x="72" y="326" font-family="sans-serif" font-size="42">👟</text>
    <text x="32" y="390" font-family="sans-serif" font-size="14" font-weight="bold" fill="#1A1B21">AeroPulse Pro</text>
    <text x="32" y="438" font-family="sans-serif" font-size="15" font-weight="bold" fill="#4A5D9E">R$ 499,90</text>
  `);

  const t1s2 = makeMockScreenUrl(`
    <rect x="0" y="0" width="360" height="64" fill="#FFFFFF"/>
    <text x="20" y="40" font-family="sans-serif" font-size="18" fill="#1A1B21">←  Detalhes do Produto</text>
    <rect x="20" y="80" width="320" height="230" rx="24" fill="#DCE1FF"/>
    <text x="135" y="218" font-family="sans-serif" font-size="88">👟</text>
    <text x="20" y="346" font-family="sans-serif" font-size="24" font-weight="bold" fill="#1A1B21">AeroPulse Pro</text>
    <rect x="20" y="618" width="320" height="56" rx="28" fill="#4A5D9E"/>
    <text x="108" y="652" font-family="sans-serif" font-size="16" font-weight="bold" fill="#FFFFFF">Adicionar à Sacola</text>
  `);

  const t1s3 = makeMockScreenUrl(`
    <circle cx="180" cy="240" r="56" fill="#A4F5B3"/>
    <text x="155" y="256" font-family="sans-serif" font-size="48" fill="#00210B">✓</text>
    <text x="64" y="340" font-family="sans-serif" font-size="24" font-weight="bold" fill="#1A1B21">Adicionado à Sacola!</text>
  `);

  return {
    id: 'proj-sample-1',
    name: 'App NovaRun E-commerce',
    deviceType: 'mobile',
    createdAt: new Date().toISOString(),
    tasks: [
      {
        id: 'task-1',
        title: 'Tarefa 1: Adicionar o tênis AeroPulse Pro à sacola',
        description: 'Encontre o modelo AeroPulse Pro na vitrine principal e adicione-o à sua sacola.',
        advanceMode: 'hotspot',
        screens: [
          { id: 't1-s1', name: 'Vitrine Inicial', imageUrl: t1s1, isGoal: false, hotspot: { x: 5, y: 35, w: 43, h: 30 } },
          { id: 't1-s2', name: 'Detalhes do Tênis', imageUrl: t1s2, isGoal: false, hotspot: { x: 5, y: 85, w: 90, h: 9 } },
          { id: 't1-s3', name: 'Confirmação na Sacola', imageUrl: t1s3, isGoal: true, hotspot: { x: 15, y: 30, w: 70, h: 35 } }
        ]
      }
    ]
  };
}

export function loadState() {
  const urlParams = new URLSearchParams(window.location.search);
  const hashStr = window.location.hash || '';
  const hashParams = new URLSearchParams(hashStr.startsWith('#') ? hashStr.slice(1) : hashStr);

  const encodedStudy = hashParams.get('study') || urlParams.get('study');
  const isParticipantParam = urlParams.get('mode') === 'participant' || Boolean(encodedStudy);

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      appState.googleSheetsUrl = parsed.googleSheetsUrl || '';
      if (Array.isArray(parsed.projects) && parsed.projects.length > 0) {
        appState.projects = parsed.projects.map(p => ({
          ...p,
          deviceType: p.deviceType === 'desktop' ? 'desktop' : 'mobile'
        }));
        appState.activeProjectId = parsed.activeProjectId || appState.projects[0].id;
        appState.activeTaskId = parsed.activeTaskId || appState.projects[0].tasks[0]?.id || '';
        appState.sessions = Array.isArray(parsed.sessions) ? parsed.sessions : [];
      }
    }
  } catch (e) {
    console.warn('Falha ao carregar armazenamento local:', e);
  }

  if (!appState.projects.length) {
    const sampleMobile = buildDefaultSampleProject();
    appState.projects = [sampleMobile];
    appState.activeProjectId = sampleMobile.id;
    appState.activeTaskId = sampleMobile.tasks[0].id;
  }

  if (isParticipantParam) {
    appState.isRemoteParticipantMode = true;
    document.body.classList.add('remote-participant-mode');
    document.getElementById('header-badge').textContent = 'Participante';
    document.getElementById('header-subtitle').textContent = 'Teste de usabilidade interativo';
    document.getElementById('remote-restart-btn').classList.remove('hidden');

    if (encodedStudy) {
      const decoded = decodeSharePayload(encodedStudy);
      if (decoded && decoded.project) {
        if (decoded.googleSheetsUrl) {
          appState.googleSheetsUrl = decoded.googleSheetsUrl;
        }
        const decodedProject = decoded.project;
        const existingIdx = appState.projects.findIndex(p => p.id === decodedProject.id);
        if (existingIdx >= 0) {
          appState.projects[existingIdx] = decodedProject;
        } else {
          appState.projects.unshift(decodedProject);
        }
        appState.activeProjectId = decodedProject.id;
        appState.activeTaskId = decodedProject.tasks[0]?.id || '';
      }
    }
  }

  appState.analyticsProjectId = appState.activeProjectId;
  appState.analyticsTaskId = appState.activeTaskId;
  appState.analyticsParticipantId = 'ALL';
}

export function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      googleSheetsUrl: appState.googleSheetsUrl,
      projects: appState.projects,
      activeProjectId: appState.activeProjectId,
      activeTaskId: appState.activeTaskId,
      sessions: appState.sessions
    }));
  } catch (e) {
    console.warn('Erro ao salvar no localStorage:', e);
  }
}

export function getActiveProject() {
  let proj = appState.projects.find(p => p.id === appState.activeProjectId);
  if (!proj) {
    proj = appState.projects[0];
    appState.activeProjectId = proj.id;
  }
  return proj;
}

export function getActiveTask() {
  const proj = getActiveProject();
  let task = proj.tasks.find(t => t.id === appState.activeTaskId);
  if (!task) {
    task = proj.tasks[0];
    appState.activeTaskId = task ? task.id : '';
  }
  return task;
}

export function getNextLocalSequentialUserId(projectId) {
  const existingIds = new Set();
  appState.sessions
    .filter(s => s.projectId === projectId)
    .forEach(s => {
      if (s.participantCode) existingIds.add(s.participantCode);
      else if (s.participantId) existingIds.add(s.participantId);
    });
  let maxNum = 0;
  existingIds.forEach(code => {
    const match = String(code).match(/^U(\d+)$/i);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  });
  const nextNum = Math.max(maxNum, existingIds.size) + 1;
  return formatSequentialUserId(nextNum);
}