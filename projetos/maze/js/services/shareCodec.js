import { appState } from '../state.js';

export function encodeSharePayload(project) {
  const compact = {
    v: 5,
    gs: appState.googleSheetsUrl || '',
    id: project.id,
    n: project.name,
    d: project.deviceType || 'mobile',
    t: project.tasks.map(task => ({
      id: task.id,
      ti: task.title,
      de: task.description,
      am: task.advanceMode,
      s: task.screens.map(scr => ({
        id: scr.id,
        na: scr.name,
        u: scr.imageUrl,
        g: scr.isGoal ? 1 : 0,
        h: [scr.hotspot.x, scr.hotspot.y, scr.hotspot.w, scr.hotspot.h],
        hs: Array.isArray(scr.hotspots)
          ? scr.hotspots.map(item => [item.x, item.y, item.w, item.h, item.targetScreenId || ''])
          : []
      }))
    }))
  };
  const jsonStr = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(jsonStr);
  let binStr = '';
  bytes.forEach(b => { binStr += String.fromCharCode(b); });
  return btoa(binStr).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeSharePayload(encoded) {
  try {
    let b64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const binStr = atob(b64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    const jsonStr = new TextDecoder().decode(bytes);
    const c = JSON.parse(jsonStr);
    if (!c || !Array.isArray(c.t)) return null;

    return {
      googleSheetsUrl: c.gs || '',
      project: {
        id: c.id || 'remote-proj-' + Date.now(),
        name: c.n || 'Estudo de Usabilidade',
        deviceType: c.d === 'desktop' ? 'desktop' : 'mobile',
        createdAt: new Date().toISOString(),
        tasks: c.t.map((tk, idx) => ({
          id: tk.id || `remote-task-${idx + 1}`,
          title: tk.ti || `Tarefa ${idx + 1}`,
          description: tk.de || '',
          advanceMode: tk.am || 'hotspot',
          screens: (tk.s || []).map((sc, sIdx) => ({
            id: sc.id || `remote-scr-${sIdx + 1}`,
            name: sc.na || `Tela ${sIdx + 1}`,
            imageUrl: sc.u || '',
            isGoal: Boolean(sc.g),
            hotspot: Array.isArray(sc.h)
              ? { x: sc.h[0], y: sc.h[1], w: sc.h[2], h: sc.h[3] }
              : { x: 15, y: 70, w: 70, h: 15 },
            hotspots: Array.isArray(sc.hs)
              ? sc.hs.map(arr => ({
                  x: arr[0],
                  y: arr[1],
                  w: arr[2],
                  h: arr[3],
                  targetScreenId: arr[4] || null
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