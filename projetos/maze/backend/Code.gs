/**
 * ============================================================================
 * TOUCHMAZE M3 — GOOGLE APPS SCRIPT BACKEND (Code.gs)
 * ============================================================================
 * Grava automaticamente:
 * 1) Projetos_e_Tarefas (Projeto, Celular/Desktop, Tarefa, Cenário, Regra, Links e Hotspot/Alvo)
 * 2) Sessoes_e_Toques (Sessões, Nota 1-5, Tempo, Sucesso, Coordenadas X/Y, ID U01... e Nome)
 * 3) Resumo_Metricas (KPIs consolidados por tarefa)
 * 4) Resumo_por_Participante (KPIs consolidados por usuário U01, U02...)
 */

const SHEET_PROJECTS     = 'Projetos_e_Tarefas';
const SHEET_SESSIONS     = 'Sessoes_e_Toques';
const SHEET_SUMMARY      = 'Resumo_Metricas';
const SHEET_PARTICIPANTS = 'Resumo_por_Participante';

const EASE_LABELS = {
  1: '1 - Muito difícil 😫',
  2: '2 - Difícil 🙁',
  3: '3 - Neutro 😐',
  4: '4 - Fácil 🙂',
  5: '5 - Muito fácil 😄'
};

/**
 * Inicializa as 4 abas e seus cabeçalhos caso ainda não existam
 */
function ensureSheetsSetup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // Aba 1: Projetos e Tarefas (12 colunas)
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

  // Aba 2: Sessões e Toques (20 colunas - compatível com a sua planilha atual)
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

  // Aba 3: Resumo Consolidado por Tarefa (11 colunas)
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

  // Aba 4: Resumo Consolidado por Participante / Sessão (14 colunas)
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

/**
 * Gera o próximo ID sequencial (U01, U02, U03...) para um projeto específico
 */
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

/**
 * Recebe requisições POST enviadas pelo TouchMaze M3
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const payload = JSON.parse(raw);
    const action = payload.action;
    const { shProj, shSess, shSum, shPart } = ensureSheetsSetup();
    const nowStr = new Date().toISOString();

    // 1) Salvar estrutura do projeto e tarefas
    if (action === 'sync_project') {
      saveProjectStructure(shProj, payload.project, nowStr);
      return jsonResponse({ ok: true, message: 'Projeto sincronizado com sucesso.' });
    }

    // 2) Salvar estudo completo de um participante ao finalizar o teste (atribui U01, U02...)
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

    // 3) Compatibilidade para gravação de sessão individual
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

/**
 * Grava ou atualiza as tarefas de um projeto na aba Projetos_e_Tarefas
 */
function saveProjectStructure(shProj, project, nowStr) {
  if (!project || !project.id) return;

  const lastRow = shProj.getLastRow();
  if (lastRow > 1) {
    const data = shProj.getRange(2, 1, lastRow - 1, 12).getValues();
    const keptRows = data.filter(row => String(row[1]) !== String(project.id));
    shProj.getRange(2, 1, lastRow - 1, 12).clearContent();
    if (keptRows.length > 0) {
      shProj.getRange(2, 1, keptRows.length, 12).setValues(keptRows);
    }
  }

  const deviceLabel = project.deviceType === 'desktop' ? 'Desktop' : 'Celular';
  const tasks = project.tasks || [];

  tasks.forEach((task, idx) => {
    const screens = task.screens || [];
    const urlsList = screens.map((s, i) => `Tela ${i + 1} (${s.name}): ${s.imageUrl}`).join('\n');
    const detailsJson = JSON.stringify(screens.map((s, i) => ({
      tela: i + 1,
      nome: s.name,
      url: s.imageUrl,
      telaFinal: Boolean(s.isGoal),
      hotspot: s.hotspot
    })));

    shProj.appendRow([
      nowStr,
      project.id,
      project.name,
      deviceLabel,
      idx + 1,
      task.id,
      task.title,
      task.description,
      task.advanceMode === 'any' ? 'Qualquer Toque Avança' : 'Apenas no Hotspot',
      screens.length,
      urlsList,
      detailsJson
    ]);
  });
}

/**
 * Grava uma linha de sessão na aba Sessoes_e_Toques (20 colunas)
 */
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
    s.timestamp || new Date().toISOString(), // 1: Data/Hora Registro
    s.id,                                    // 2: ID Sessão
    s.projectId,                             // 3: ID Projeto
    projectName || s.projectName || '',      // 4: Nome do Projeto
    deviceLabel,                             // 5: Dispositivo
    s.taskId,                                // 6: ID Tarefa
    s.taskTitle || '',                       // 7: Título da Tarefa
    s.completed ? 'Sim' : 'Não',             // 8: Concluída (Sim/Não)
    durationSec,                             // 9: Tempo Total (s)
    Number(s.durationMs) || 0,               // 10: Duração (ms)
    easeVal,                                 // 11: Avaliação Facilidade (1-5)
    easeDesc,                                // 12: Descrição Avaliação
    taps.length,                             // 13: Total de Toques
    hits,                                    // 14: Toques no Alvo (Acertos)
    misclicks,                               // 15: Misclicks (Fora do Alvo)
    misclickPct,                             // 16: Taxa Misclick Sessão (%)
    JSON.stringify(taps),                    // 17: Mapa de Calor / Coordenadas Toques (JSON)
    readableTaps,                            // 18: Resumo Legível dos Toques
    userCode,                                // 19: ID Participante (U01, U02...)
    rawName                                  // 20: Nome Participante (igual ele digitou)
  ]);
}

/**
 * Recalcula os indicadores consolidados de uma tarefa na aba Resumo_Metricas
 */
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
    projectId,
    projectName,
    deviceLabel,
    taskId,
    taskTitle,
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

/**
 * Recalcula os indicadores consolidados por Participante/Sessão na aba Resumo_por_Participante
 */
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
    participantId,
    participantName,
    projectId,
    projectName,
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

/**
 * Permite que o TouchMaze M3 puxe de volta os resultados dos participantes remotos via GET
 */
function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'get_all';

    if (action === 'get_drive_image') {
      const fileId = String((e && e.parameter && e.parameter.id) || '').trim();
      if (!fileId) return jsonResponse({ ok: false, error: 'ID do arquivo não informado.' });

      const file = DriveApp.getFileById(fileId);
      const blob = file.getBlob();
      const mimeType = blob.getContentType() || 'image/png';
      const base64 = Utilities.base64Encode(blob.getBytes());

      return jsonResponse({
        ok: true,
        dataUrl: 'data:' + mimeType + ';base64,' + base64
      });
    }

    const { shProj, shSess } = ensureSheetsSetup();

    if (action === 'get_sessions' || action === 'get_all') {
      // 1) Lê Projetos e Tarefas da aba Projetos_e_Tarefas
      const projRows = shProj.getDataRange().getValues();
      const projectsMap = {};

      for (let i = 1; i < projRows.length; i++) {
        const r = projRows[i];
        const pId = String(r[1] || '').trim();
        if (!pId) continue;

        if (!projectsMap[pId]) {
          projectsMap[pId] = {
            id: pId,
            name: String(r[2] || 'Projeto'),
            deviceType: r[3] === 'Desktop' ? 'desktop' : 'mobile',
            createdAt: String(r[0] || new Date().toISOString()),
            tasks: []
          };
        }

        let screens = [];
        try {
          const parsedDetails = JSON.parse(r[11] || '[]');
          screens = parsedDetails.map((d, sIdx) => ({
            id: `scr-${pId}-${r[5]}-${sIdx + 1}`,
            name: d.nome || `Tela ${sIdx + 1}`,
            imageUrl: d.url || '',
            isGoal: Boolean(d.telaFinal),
            hotspot: d.hotspot || { x: 20, y: 75, w: 60, h: 14 },
            hotspots: d.hotspots || []
          }));
        } catch (_) {}

        projectsMap[pId].tasks.push({
          id: String(r[5] || `task-${i}`),
          order: Number(r[4]) || i,
          title: String(r[6] || `Tarefa ${i}`),
          description: String(r[7] || ''),
          advanceMode: String(r[8]).indexOf('Qualquer') !== -1 ? 'any' : 'hotspot',
          screens
        });
      }

      const projects = Object.keys(projectsMap).map(k => {
        const p = projectsMap[k];
        p.tasks.sort((a, b) => a.order - b.order);
        return p;
      });

      // 2) Lê Sessões e Toques da aba Sessoes_e_Toques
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

      return jsonResponse({ ok: true, projects, sessions });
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