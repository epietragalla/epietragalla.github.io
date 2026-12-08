/**
 * ============================================================================
 * TOUCHMAZE M3 — GOOGLE APPS SCRIPT BACKEND (Code.gs)
 * ============================================================================
 * Grava automaticamente:
 * 1) Projetos_e_Tarefas (Projeto, Celular/Desktop, Tarefa, Cenário, Regra, Links e Hotspots/Alvos)
 * 2) Sessoes_e_Toques (Sessões, Nota 1-5, Tempo, Sucesso, Coordenadas X/Y, ID U01... e Nome)
 * 3) Resumo_Metricas (KPIs consolidados por tarefa)
 * 4) Resumo_por_Participante (KPIs consolidados por usuário U01, U02...)
 */

const SHEET_PROJECTS     = 'Projetos_e_Tarefas';
const SHEET_SESSIONS     = 'Sessoes_e_Toques';
const SHEET_SUMMARY      = 'Resumo_Metricas';
const SHEET_PARTICIPANTS = 'Resumo_por_Participante';

const MAX_DRIVE_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

const EASE_LABELS = {
  1: '1 - Muito difícil 😫',
  2: '2 - Difícil 🙁',
  3: '3 - Neutro 😐',
  4: '4 - Fácil 🙂',
  5: '5 - Muito fácil 😄'
};

function sanitizeCellText(val) {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (/^[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function ensureSheetsSetup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  let shProj = ss.getSheetByName(SHEET_PROJECTS);
  if (!shProj) {
    shProj = ss.insertSheet(SHEET_PROJECTS);
    shProj.appendRow([
      'Atualizado Em',
      'ID Projeto',
      'Nome do Projeto',
      'Dispositivo (Celular/Desktop)',
      'Ordem Tarefa',
      'ID Tarefa',
      'Título da Tarefa',
      'Cenário / Instrução',
      'Regra de Avanço',
      'Qtd Telas',
      'Links das Imagens (URLs)',
      'Detalhes das Telas e Hotspots/Alvos (JSON)'
    ]);
    shProj.getRange(1, 1, 1, 12).setFontWeight('bold').setBackground('#DCE1FF');
    shProj.setFrozenRows(1);
  }

  let shSess = ss.getSheetByName(SHEET_SESSIONS);
  if (!shSess) {
    shSess = ss.insertSheet(SHEET_SESSIONS);
    shSess.appendRow([
      'Data/Hora Registro',
      'ID Sessão',
      'ID Projeto',
      'Nome do Projeto',
      'Dispositivo',
      'ID Tarefa',
      'Título da Tarefa',
      'Concluída (Sim/Não)',
      'Tempo Total (s)',
      'Duração (ms)',
      'Avaliação Facilidade (1-5)',
      'Descrição Avaliação',
      'Total de Toques',
      'Toques no Alvo (Acertos)',
      'Misclicks (Fora do Alvo)',
      'Taxa Misclick Sessão (%)',
      'Mapa de Calor / Coordenadas Toques (JSON)',
      'Resumo Legível dos Toques',
      'ID Participante',
      'Nome Participante'
    ]);
    shSess.getRange(1, 1, 1, 20).setFontWeight('bold').setBackground('#A4F5B3');
    shSess.setFrozenRows(1);
  }

  let shSum = ss.getSheetByName(SHEET_SUMMARY);
  if (!shSum) {
    shSum = ss.insertSheet(SHEET_SUMMARY);
    shSum.appendRow([
      'ID Projeto',
      'Nome do Projeto',
      'Dispositivo',
      'ID Tarefa',
      'Título da Tarefa',
      'Total de Sessões',
      'Taxa de Sucesso (%)',
      'Tempo Médio (s)',
      'Taxa de Misclick (%)',
      'Facilidade Média (1-5)',
      'Última Atualização'
    ]);
    shSum.getRange(1, 1, 1, 11).setFontWeight('bold').setBackground('#FED7F9');
    shSum.setFrozenRows(1);
  }

  let shPart = ss.getSheetByName(SHEET_PARTICIPANTS);
  if (!shPart) {
    shPart = ss.insertSheet(SHEET_PARTICIPANTS);
    shPart.appendRow([
      'ID Participante (U01...)',
      'Nome do Usuário',
      'ID Projeto',
      'Nome do Projeto',
      'Dispositivo',
      'Tarefas Realizadas',
      'Tarefas Concluídas',
      'Taxa de Sucesso (%)',
      'Tempo Total (s)',
      'Total de Toques',
      'Misclicks',
      'Taxa de Misclick (%)',
      'Facilidade Média (1-5)',
      'Última Atividade'
    ]);
    shPart.getRange(1, 1, 1, 14).setFontWeight('bold').setBackground('#DCE2F9');
    shPart.setFrozenRows(1);
  }

  return { shProj, shSess, shSum, shPart };
}

function filterSheetRows(sheet, totalCols, keepPredicate) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return;
  const data = sheet.getRange(2, 1, lastRow - 1, totalCols).getValues();
  const kept = data.filter(keepPredicate);
  sheet.getRange(2, 1, lastRow - 1, totalCols).clearContent();
  if (kept.length > 0) {
    sheet.getRange(2, 1, kept.length, totalCols).setValues(kept);
  }
}

function getNextSequentialUserId(shPart, shSess, projectId) {
  let maxNum = 0;

  const partRows = shPart.getDataRange().getValues();
  for (let i = 1; i < partRows.length; i++) {
    if (String(partRows[i][2]) === String(projectId)) {
      const m = String(partRows[i][0] || '').match(/^U(\d+)$/i);
      if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
    }
  }

  const sessRows = shSess.getDataRange().getValues();
  for (let i = 1; i < sessRows.length; i++) {
    if (String(sessRows[i][2]) === String(projectId)) {
      const m = String(sessRows[i][18] || '').match(/^U(\d+)$/i);
      if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
    }
  }

  const nextNum = maxNum + 1;
  return 'U' + (nextNum < 10 ? '0' + nextNum : String(nextNum));
}

function isDriveFileAuthorized(shProj, file, fileId) {
  try {
    const lastRow = shProj.getLastRow();
    if (lastRow > 1) {
      const urlsAndJson = shProj.getRange(2, 11, lastRow - 1, 2).getValues();
      for (let i = 0; i < urlsAndJson.length; i++) {
        const rowText = String(urlsAndJson[i][0] || '') + ' ' + String(urlsAndJson[i][1] || '');
        if (rowText.indexOf(fileId) !== -1) {
          return true;
        }
      }
    }
  } catch (_) {}

  try {
    const access = file.getSharingAccess();
    if (access === DriveApp.Access.ANYONE || access === DriveApp.Access.ANYONE_WITH_LINK) {
      return true;
    }
  } catch (_) {}

  return false;
}

function readProjectsFromSheet(shProj, filterProjectId) {
  const projRows = shProj.getDataRange().getValues();
  const projectsMap = {};

  for (let i = 1; i < projRows.length; i++) {
    const r = projRows[i];
    const pId = String(r[1] || '').trim();
    if (!pId) continue;
    if (filterProjectId && pId !== String(filterProjectId).trim()) continue;

    const rowUpdatedAt = String(r[0] || new Date().toISOString());

    if (!projectsMap[pId]) {
      projectsMap[pId] = {
        id: pId,
        name: String(r[2] || 'Projeto'),
        deviceType: r[3] === 'Desktop' ? 'desktop' : 'mobile',
        createdAt: rowUpdatedAt,
        updatedAt: rowUpdatedAt,
        tasks: []
      };
    } else if (rowUpdatedAt > projectsMap[pId].updatedAt) {
      projectsMap[pId].updatedAt = rowUpdatedAt;
    }

    let screens = [];
    try {
      const parsedDetails = JSON.parse(r[11] || '[]');
      screens = parsedDetails.map((d, sIdx) => ({
        id: d.id || (`scr-${pId}-${r[5]}-${sIdx + 1}`),
        figmaNodeId: d.figmaNodeId || undefined,
        name: d.nome || (`Tela ${sIdx + 1}`),
        imageUrl: d.url || '',
        isGoal: Boolean(d.telaFinal),
        hotspot: d.hotspot || { x: 20, y: 75, w: 60, h: 14 },
        hotspots: Array.isArray(d.hotspots) ? d.hotspots : []
      }));
    } catch (_) {}

    projectsMap[pId].tasks.push({
      id: String(r[5] || (`task-${i}`)),
      order: Number(r[4]) || i,
      title: String(r[6] || (`Tarefa ${i}`)),
      description: String(r[7] || ''),
      advanceMode: String(r[8]).indexOf('Qualquer') !== -1 ? 'any' : 'hotspot',
      screens: screens
    });
  }

  return Object.keys(projectsMap).map(k => {
    const p = projectsMap[k];
    p.tasks.sort((a, b) => a.order - b.order);
    return p;
  });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const payload = JSON.parse(raw);
    const action = payload.action;
    const { shProj, shSess, shSum, shPart } = ensureSheetsSetup();
    const nowStr = new Date().toISOString();

    if (action === 'sync_project') {
      saveProjectStructure(shProj, payload.project, nowStr);
      return jsonResponse({ ok: true, updatedAt: nowStr, message: 'Projeto sincronizado com sucesso.' });
    }

    if (action === 'delete_project') {
      const projectId = String(payload.projectId || '');
      if (!projectId) return jsonResponse({ ok: false, error: 'projectId não informado.' });

      filterSheetRows(shProj, 12, row => String(row[1]) !== projectId);
      if (payload.deleteSessions) {
        filterSheetRows(shSess, 20, row => String(row[2]) !== projectId);
        filterSheetRows(shSum, 11, row => String(row[0]) !== projectId);
        filterSheetRows(shPart, 14, row => String(row[2]) !== projectId);
      }
      return jsonResponse({ ok: true, message: 'Projeto removido da planilha.' });
    }

    if (action === 'clear_task_sessions') {
      const projectId = String(payload.projectId || '');
      const taskId = String(payload.taskId || '');
      if (!projectId || !taskId) {
        return jsonResponse({ ok: false, error: 'projectId ou taskId não informado.' });
      }

      filterSheetRows(shSess, 20, row => !(String(row[2]) === projectId && String(row[5]) === taskId));
      filterSheetRows(shSum, 11, row => !(String(row[0]) === projectId && String(row[3]) === taskId));
      rebuildProjectParticipantsSummary(shSess, shPart, projectId, nowStr);

      return jsonResponse({ ok: true, message: 'Sessões da tarefa removidas da planilha.' });
    }

    if (action === 'save_participant_study') {
      const projectId = String(payload.projectId || '');
      const projectName = String(payload.projectName || '');
      const deviceLabel = payload.deviceType === 'desktop' ? 'Desktop' : 'Celular';
      const assignedCode = getNextSequentialUserId(shPart, shSess, projectId);
      const rawName = String(payload.participantRawName || '').trim();
      const sessions = Array.isArray(payload.sessions) ? payload.sessions : [];

      const touchedTasks = {};

      sessions.forEach(sess => {
        const enrichedSession = {
          ...sess,
          participantCode: assignedCode,
          participantId: assignedCode,
          participantRawName: rawName
        };
        saveSingleSessionRow(shSess, projectName, deviceLabel, enrichedSession);
        touchedTasks[sess.taskId] = sess.taskTitle || '';
      });

      Object.keys(touchedTasks).forEach(tId => {
        recalculateTaskSummary(shSess, shSum, projectId, projectName, deviceLabel, tId, touchedTasks[tId], nowStr);
      });

      recalculateParticipantSummary(shSess, shPart, projectId, projectName, deviceLabel, assignedCode, rawName || assignedCode, nowStr);

      return jsonResponse({ ok: true, participantCode: assignedCode });
    }

    if (action === 'save_session') {
      const s = payload.session || {};
      const projectId = String(s.projectId || '');
      const projectName = String(payload.projectName || s.projectName || '');
      const deviceLabel = (payload.deviceType || s.deviceType) === 'desktop' ? 'Desktop' : 'Celular';
      const userCode = String(s.participantCode || s.participantId || getNextSequentialUserId(shPart, shSess, projectId));
      const rawName = String(s.participantRawName || s.participantName || '').trim();

      const enrichedSession = {
        ...s,
        participantCode: userCode,
        participantId: userCode,
        participantRawName: rawName
      };

      saveSingleSessionRow(shSess, projectName, deviceLabel, enrichedSession);
      recalculateTaskSummary(shSess, shSum, projectId, projectName, deviceLabel, s.taskId, s.taskTitle || '', nowStr);
      recalculateParticipantSummary(shSess, shPart, projectId, projectName, deviceLabel, userCode, rawName || userCode, nowStr);

      return jsonResponse({ ok: true, participantCode: userCode, message: 'Sessão gravada com sucesso.' });
    }

    return jsonResponse({ ok: false, error: 'Ação desconhecida: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function saveProjectStructure(shProj, project, nowStr) {
  if (!project || !project.id) return;

  const lastRow = shProj.getLastRow();
  let keptRows = [];

  if (lastRow > 1) {
    const data = shProj.getRange(2, 1, lastRow - 1, 12).getValues();
    keptRows = data.filter(row => String(row[1]) !== String(project.id));
  }

  const deviceLabel = project.deviceType === 'desktop' ? 'Desktop' : 'Celular';
  const tasks = Array.isArray(project.tasks) ? project.tasks : [];

  const newRows = tasks.map((task, idx) => {
    const screens = Array.isArray(task.screens) ? task.screens : [];
    const urlsList = screens.map((s, i) => `Tela ${i + 1} (${s.name}): ${s.imageUrl}`).join('\n');
    const detailsJson = JSON.stringify(screens.map((s, i) => ({
      id: s.id || (`scr-${project.id}-${task.id}-${i + 1}`),
      figmaNodeId: s.figmaNodeId || null,
      tela: i + 1,
      nome: s.name || (`Tela ${i + 1}`),
      url: s.imageUrl || '',
      telaFinal: Boolean(s.isGoal),
      hotspot: s.hotspot || { x: 20, y: 75, w: 60, h: 14 },
      hotspots: Array.isArray(s.hotspots) ? s.hotspots : []
    })));

    return [
      nowStr,
      String(project.id),
      sanitizeCellText(project.name || 'Projeto'),
      deviceLabel,
      idx + 1,
      String(task.id || (`task-${idx + 1}`)),
      sanitizeCellText(task.title || (`Tarefa ${idx + 1}`)),
      sanitizeCellText(task.description || ''),
      task.advanceMode === 'any' ? 'Qualquer Toque Avança' : 'Apenas no Hotspot',
      screens.length,
      sanitizeCellText(urlsList),
      detailsJson
    ];
  });

  const finalRows = keptRows.concat(newRows);
  if (lastRow > 1) {
    shProj.getRange(2, 1, lastRow - 1, 12).clearContent();
  }
  if (finalRows.length > 0) {
    shProj.getRange(2, 1, finalRows.length, 12).setValues(finalRows);
  }
}

function saveSingleSessionRow(shSess, projectName, deviceLabel, s) {
  if (!s || !s.id) return;

  if (shSess.getLastRow() > 1) {
    const existingIds = shSess.getRange(2, 2, shSess.getLastRow() - 1, 1).getValues().flat();
    if (existingIds.indexOf(s.id) !== -1) return;
  }

  const taps = Array.isArray(s.taps) ? s.taps : [];
  const hits = taps.filter(t => t.hitHotspot).length;
  const misclicks = taps.length - hits;
  const misclickPct = taps.length ? Math.round((misclicks / taps.length) * 100) : 0;
  const durationSec = Number(((Number(s.durationMs) || 0) / 1000).toFixed(2));
  const easeVal = (s.easeRating !== null && s.easeRating !== undefined && s.easeRating !== '') ? Number(s.easeRating) : '';
  const easeDesc = easeVal && EASE_LABELS[easeVal] ? EASE_LABELS[easeVal] : '';

  const readableTaps = taps.map((t, idx) =>
    `#${idx + 1} T${t.screenIndex + 1} (${t.x}%, ${t.y}%) ${(t.timeSinceStartMs / 1000).toFixed(1)}s [${t.hitHotspot ? 'Alvo' : 'Misclick'}]`
  ).join(' | ');

  const userCode = String(s.participantCode || s.participantId || 'U01');
  const rawName = String(s.participantRawName || '').trim();

  shSess.appendRow([
    s.timestamp || new Date().toISOString(),
    String(s.id),
    String(s.projectId || ''),
    sanitizeCellText(projectName || s.projectName || ''),
    deviceLabel,
    String(s.taskId || ''),
    sanitizeCellText(s.taskTitle || ''),
    s.completed ? 'Sim' : 'Não',
    durationSec,
    Number(s.durationMs) || 0,
    easeVal,
    easeDesc,
    taps.length,
    hits,
    misclicks,
    misclickPct,
    JSON.stringify(taps),
    sanitizeCellText(readableTaps),
    sanitizeCellText(userCode),
    sanitizeCellText(rawName)
  ]);
}

function recalculateTaskSummary(shSess, shSum, projectId, projectName, deviceLabel, taskId, taskTitle, nowStr) {
  const allRows = shSess.getDataRange().getValues();
  const taskRows = [];

  for (let i = 1; i < allRows.length; i++) {
    if (String(allRows[i][2]) === String(projectId) && String(allRows[i][5]) === String(taskId)) {
      taskRows.push(allRows[i]);
    }
  }

  if (!taskRows.length) return;

  const totalSessions = taskRows.length;
  const completedCount = taskRows.filter(r => r[7] === 'Sim').length;
  const successRate = Math.round((completedCount / totalSessions) * 100);

  const avgTimeSec = Number(
    (taskRows.reduce((acc, r) => acc + Number(r[8] || 0), 0) / totalSessions).toFixed(1)
  );

  const totalTaps = taskRows.reduce((acc, r) => acc + Number(r[12] || 0), 0);
  const totalMisclicks = taskRows.reduce((acc, r) => acc + Number(r[14] || 0), 0);
  const misclickRate = totalTaps ? Math.round((totalMisclicks / totalTaps) * 100) : 0;

  const ratedRows = taskRows.filter(r => r[10] !== '' && !isNaN(Number(r[10])));
  const avgEase = ratedRows.length
    ? Number((ratedRows.reduce((acc, r) => acc + Number(r[10]), 0) / ratedRows.length).toFixed(2))
    : '';

  const sumRows = shSum.getDataRange().getValues();
  let targetRowIndex = -1;
  for (let j = 1; j < sumRows.length; j++) {
    if (String(sumRows[j][0]) === String(projectId) && String(sumRows[j][3]) === String(taskId)) {
      targetRowIndex = j + 1;
      break;
    }
  }

  const rowValues = [
    String(projectId),
    sanitizeCellText(projectName),
    deviceLabel,
    String(taskId),
    sanitizeCellText(taskTitle),
    totalSessions,
    successRate,
    avgTimeSec,
    misclickRate,
    avgEase,
    nowStr
  ];

  if (targetRowIndex > 0) {
    shSum.getRange(targetRowIndex, 1, 1, rowValues.length).setValues([rowValues]);
  } else {
    shSum.appendRow(rowValues);
  }
}

function recalculateParticipantSummary(shSess, shPart, projectId, projectName, deviceLabel, participantId, participantName, nowStr) {
  const allRows = shSess.getDataRange().getValues();
  const partRows = [];

  for (let i = 1; i < allRows.length; i++) {
    const rowPartId = String(allRows[i][18] || allRows[i][1]);
    if (String(allRows[i][2]) === String(projectId) && rowPartId === String(participantId)) {
      partRows.push(allRows[i]);
    }
  }

  if (!partRows.length) return;

  const tasksCount = partRows.length;
  const completedCount = partRows.filter(r => r[7] === 'Sim').length;
  const successRate = Math.round((completedCount / tasksCount) * 100);
  const totalTimeSec = Number(partRows.reduce((acc, r) => acc + Number(r[8] || 0), 0).toFixed(1));
  const totalTaps = partRows.reduce((acc, r) => acc + Number(r[12] || 0), 0);
  const totalMisclicks = partRows.reduce((acc, r) => acc + Number(r[14] || 0), 0);
  const misclickRate = totalTaps ? Math.round((totalMisclicks / totalTaps) * 100) : 0;

  const ratedRows = partRows.filter(r => r[10] !== '' && !isNaN(Number(r[10])));
  const avgEase = ratedRows.length
    ? Number((ratedRows.reduce((acc, r) => acc + Number(r[10]), 0) / ratedRows.length).toFixed(2))
    : '';

  const partSheetRows = shPart.getDataRange().getValues();
  let targetRowIndex = -1;
  for (let j = 1; j < partSheetRows.length; j++) {
    if (String(partSheetRows[j][0]) === String(participantId) && String(partSheetRows[j][2]) === String(projectId)) {
      targetRowIndex = j + 1;
      break;
    }
  }

  const rowValues = [
    sanitizeCellText(participantId),
    sanitizeCellText(participantName),
    String(projectId),
    sanitizeCellText(projectName),
    deviceLabel,
    tasksCount,
    completedCount,
    successRate,
    totalTimeSec,
    totalTaps,
    totalMisclicks,
    misclickRate,
    avgEase,
    nowStr
  ];

  if (targetRowIndex > 0) {
    shPart.getRange(targetRowIndex, 1, 1, rowValues.length).setValues([rowValues]);
  } else {
    shPart.appendRow(rowValues);
  }
}

function rebuildProjectParticipantsSummary(shSess, shPart, projectId, nowStr) {
  filterSheetRows(shPart, 14, row => String(row[2]) !== String(projectId));

  const sessRows = shSess.getDataRange().getValues();
  const byPart = {};

  for (let i = 1; i < sessRows.length; i++) {
    const r = sessRows[i];
    if (String(r[2]) !== String(projectId)) continue;
    const pId = String(r[18] || r[1]);
    if (!byPart[pId]) {
      byPart[pId] = {
        participantId: pId,
        participantName: String(r[19] || pId),
        projectName: String(r[3] || ''),
        deviceLabel: String(r[4] || 'Celular'),
        rows: []
      };
    }
    byPart[pId].rows.push(r);
  }

  const newPartRows = Object.keys(byPart).map(pId => {
    const info = byPart[pId];
    const partRows = info.rows;
    const tasksCount = partRows.length;
    const completedCount = partRows.filter(r => r[7] === 'Sim').length;
    const successRate = Math.round((completedCount / tasksCount) * 100);
    const totalTimeSec = Number(partRows.reduce((acc, r) => acc + Number(r[8] || 0), 0).toFixed(1));
    const totalTaps = partRows.reduce((acc, r) => acc + Number(r[12] || 0), 0);
    const totalMisclicks = partRows.reduce((acc, r) => acc + Number(r[14] || 0), 0);
    const misclickRate = totalTaps ? Math.round((totalMisclicks / totalTaps) * 100) : 0;
    const ratedRows = partRows.filter(r => r[10] !== '' && !isNaN(Number(r[10])));
    const avgEase = ratedRows.length
      ? Number((ratedRows.reduce((acc, r) => acc + Number(r[10]), 0) / ratedRows.length).toFixed(2))
      : '';

    return [
      sanitizeCellText(info.participantId),
      sanitizeCellText(info.participantName),
      String(projectId),
      sanitizeCellText(info.projectName),
      info.deviceLabel,
      tasksCount,
      completedCount,
      successRate,
      totalTimeSec,
      totalTaps,
      totalMisclicks,
      misclickRate,
      avgEase,
      nowStr
    ];
  });

  if (newPartRows.length > 0) {
    const startRow = shPart.getLastRow() + 1;
    shPart.getRange(startRow, 1, newPartRows.length, 14).setValues(newPartRows);
  }
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'get_all';
    const { shProj, shSess } = ensureSheetsSetup();

    if (action === 'get_drive_image') {
      const fileId = String((e && e.parameter && e.parameter.id) || '').trim();
      if (!fileId || !/^[a-zA-Z0-9_-]{10,}$/.test(fileId)) {
        return jsonResponse({ ok: false, error: 'ID do arquivo inválido.' });
      }

      const file = DriveApp.getFileById(fileId);
      if (!isDriveFileAuthorized(shProj, file, fileId)) {
        return jsonResponse({ ok: false, error: 'Acesso negado: imagem não vinculada ou privada.' });
      }

      const blob = file.getBlob();
      const mimeType = blob.getContentType() || '';
      if (mimeType.indexOf('image/') !== 0) {
        return jsonResponse({ ok: false, error: 'O arquivo informado não é uma imagem válida.' });
      }

      const bytes = blob.getBytes();
      if (bytes.length > MAX_DRIVE_IMAGE_BYTES) {
        return jsonResponse({ ok: false, error: 'Imagem excede o limite de 10 MB.' });
      }

      const base64 = Utilities.base64Encode(bytes);
      return jsonResponse({
        ok: true,
        dataUrl: 'data:' + mimeType + ';base64,' + base64
      });
    }

    if (action === 'get_project') {
      const projectId = String((e && e.parameter && e.parameter.projectId) || '').trim();
      if (!projectId) {
        return jsonResponse({ ok: false, error: 'projectId não informado.' });
      }
      const projects = readProjectsFromSheet(shProj, projectId);
      if (!projects.length) {
        return jsonResponse({ ok: false, error: 'Projeto não encontrado na planilha.' });
      }
      return jsonResponse({ ok: true, project: projects[0] });
    }

    if (action === 'get_sessions' || action === 'get_all') {
      const projects = action === 'get_all' ? readProjectsFromSheet(shProj, null) : [];

      const rows = shSess.getDataRange().getValues();
      const sessions = [];

      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        if (!r[1]) continue;
        let parsedTaps = [];
        try {
          parsedTaps = JSON.parse(r[16] || '[]');
        } catch (_) {}

        const userCode = String(r[18] || r[1]);
        const rawName = String(r[19] || '').trim();

        sessions.push({
          id: String(r[1]),
          participantCode: userCode,
          participantId: userCode,
          participantRawName: rawName === userCode ? '' : rawName,
          participantName: rawName && rawName !== userCode ? `${userCode} - ${rawName}` : userCode,
          projectId: String(r[2]),
          projectName: String(r[3]),
          deviceType: r[4] === 'Desktop' ? 'desktop' : 'mobile',
          taskId: String(r[5]),
          taskTitle: String(r[6]),
          timestamp: String(r[0]),
          completed: r[7] === 'Sim',
          durationMs: Number(r[9] || 0),
          easeRating: r[10] !== '' ? Number(r[10]) : null,
          taps: parsedTaps
        });
      }

      return jsonResponse({ ok: true, projects: projects, sessions: sessions });
    }

    return jsonResponse({ ok: true, status: 'TouchMaze M3 Apps Script Online' });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}