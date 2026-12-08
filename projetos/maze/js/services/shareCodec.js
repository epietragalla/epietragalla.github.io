import { appState } from '../state.js';

export function encodeSharePayload(project) {
  const compact = {
    v: 5,
    gs: appState.googleSheetsUrl || '',
    id: project.id,
    n: project.name,
    d: project.deviceType || 'mobile',
    t: (project.tasks || []).map(task => ({
      id: task.id,
      ti: task.title,
      de: task.description,
      am: task.advanceMode,
      s: (task.screens || []).map(scr => ({
        id: scr.id,
        na: scr.name,
        u: scr.imageUrl,
        g: scr.isGoal ? 1 : 0,
        h: [scr.hotspot.x, scr.hotspot.y, scr.hotspot.w, scr.hotspot.h],
        hs: Array.isArray(scr.hotspots)
          ? scr.hotspots.map(item => {
              const base = [item.x, item.y, item.w, item.h, item.targetScreenId || ''];
              if (item.navType && item.navType !== 'NAVIGATE') base.push(item.navType);
              return base;
            })
          : []
      }))
    }))
  };

  const jsonStr = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(jsonStr);
  const binStr = Array.from(bytes, b => String.fromCharCode(b)).join('');
  return btoa(binStr).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeSharePayload(encoded) {
  try {
    let b64 = String(encoded || '').trim().replace(/-/g, '+').replace(/_/g, '/');
    if (!b64) return null;
    while (b64.length % 4) b64 += '=';
    const binStr = atob(b64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    const jsonStr = new TextDecoder().decode(bytes);
    const c = JSON.parse(jsonStr);
    if (!c || !Array.isArray(c.t)) return null;

    const now = new Date().toISOString();

    return {
      googleSheetsUrl: c.gs || '',
      project: {
        id: c.id || 'remote-proj-' + Date.now(),
        name: c.n || 'Estudo de Usabilidade',
        deviceType: c.d === 'desktop' ? 'desktop' : 'mobile',
        createdAt: now,
        updatedAt: now,
        tasks: c.t.map((tk, idx) => ({
          id: tk.id || `remote-task-${idx + 1}`,
          title: tk.ti || `Tarefa ${idx + 1}`,
          description: tk.de || '',
          advanceMode: tk.am === 'any' ? 'any' : 'hotspot',
          screens: (tk.s || []).map((sc, sIdx) => ({
            id: sc.id || `remote-scr-${sIdx + 1}`,
            name: sc.na || `Tela ${sIdx + 1}`,
            imageUrl: sc.u || '',
            isGoal: Boolean(sc.g),
            hotspot: Array.isArray(sc.h)
              ? {
                  x: Number(sc.h[0] ?? 15),
                  y: Number(sc.h[1] ?? 70),
                  w: Number(sc.h[2] ?? 70),
                  h: Number(sc.h[3] ?? 15)
                }
              : { x: 15, y: 70, w: 70, h: 15 },
            hotspots: Array.isArray(sc.hs)
              ? sc.hs.map(arr => ({
                  x: Number(arr[0] ?? 0),
                  y: Number(arr[1] ?? 0),
                  w: Number(arr[2] ?? 10),
                  h: Number(arr[3] ?? 10),
                  targetScreenId: arr[4] || null,
                  navType: arr[5] || (arr[4] === '__BACK__' ? 'BACK' : 'NAVIGATE')
                }))
              : []
          }))
        }))
      }
    };
  } catch (err) {
    console.error('Erro ao decodificar link do participante:', err);
    return null;
  }
}

export function buildFullShareUrl(project) {
  const baseUrl = window.location.href.split('#')[0].split('?')[0];
  const encoded = encodeSharePayload(project);
  return `${baseUrl}?mode=participant#study=${encoded}`;
}

export function buildShortShareUrl(project) {
  const gsUrl = (appState.googleSheetsUrl || '').trim();
  if (!gsUrl || !project || !project.id) return '';
  const baseUrl = window.location.href.split('#')[0].split('?')[0];
  return `${baseUrl}?mode=participant&projectId=${encodeURIComponent(project.id)}&gs=${encodeURIComponent(gsUrl)}`;
}