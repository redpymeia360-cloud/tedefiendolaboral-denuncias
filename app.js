const STORAGE_KEY = 'tdl_cases_database_v1';
const ADMIN_PASSWORD = 'admin123';
let selectedTicket = null;
let adminLogged = false;

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

function loadCases() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch (error) {
    console.error('Error al leer base interna:', error);
    return [];
  }
}

function saveCases(cases) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cases));
  updateHeroStats();
}

function sanitize(text) {
  return String(text || '').replace(/[<>&"']/g, (char) => ({
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    '"': '&quot;',
    "'": '&#039;'
  })[char]);
}

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('56')) return digits;
  if (digits.startsWith('9') && digits.length === 9) return `56${digits}`;
  return digits;
}

function formatDateTime(value) {
  const date = value ? new Date(value) : new Date();
  return date.toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' });
}

function todayForInput() {
  return new Date().toISOString().slice(0, 10);
}

function generateTicket() {
  const cases = loadCases();
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const todayCount = cases.filter((item) => item.ticket.includes(datePart)).length + 1;
  return `TDL-${datePart}-${String(todayCount).padStart(4, '0')}`;
}

function getStatusClass(status) {
  if (status === 'Ganado') return 'green';
  if (status === 'Perdido' || status === 'Cerrado') return 'red';
  if (status === 'En seguimiento' || status === 'Contestado') return 'yellow';
  return '';
}

function getCasesFiltered() {
  const cases = loadCases();
  const query = ($('#searchCases')?.value || '').toLowerCase().trim();
  const status = $('#filterStatus')?.value || 'all';
  return cases
    .filter((item) => status === 'all' || item.status === status)
    .filter((item) => {
      const searchable = [item.ticket, item.clientName, item.companyName, item.clientPhone, item.complaintType, item.jobRole].join(' ').toLowerCase();
      return !query || searchable.includes(query);
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function updateHeroStats() {
  const cases = loadCases();
  const open = cases.filter((item) => ['Nuevo', 'En seguimiento', 'Contestado'].includes(item.status)).length;
  const won = cases.filter((item) => item.status === 'Ganado').length;
  $('#statTotalHero').textContent = cases.length;
  $('#statOpenHero').textContent = open;
  $('#statWonHero').textContent = won;
  $('#previewTicket').textContent = generateTicket();
}

function updateAdminStats() {
  const cases = loadCases();
  const total = cases.length;
  const open = cases.filter((item) => ['Nuevo', 'En seguimiento', 'Contestado'].includes(item.status)).length;
  const won = cases.filter((item) => item.status === 'Ganado').length;
  const messages = cases.reduce((acc, item) => acc + (item.messages?.length || 0), 0);
  const attended = cases.filter((item) => item.attended).length;
  const closed = cases.filter((item) => ['Ganado', 'Perdido', 'Cerrado'].includes(item.status)).length;
  const rate = closed ? Math.round((won / closed) * 100) : 0;

  $('#statTotal').textContent = total;
  $('#statOpen').textContent = open;
  $('#statWon').textContent = won;
  $('#statMessages').textContent = messages;
  $('#statAttended').textContent = attended;
  $('#statRate').textContent = `${rate}%`;
}

function renderCasesList() {
  const list = $('#casesList');
  if (!list) return;
  const cases = getCasesFiltered();
  updateAdminStats();
  if (!cases.length) {
    list.innerHTML = `<div class="empty-state"><p>No hay casos con ese filtro.</p></div>`;
    return;
  }

  list.innerHTML = cases.map((item) => `
    <button class="case-item ${selectedTicket === item.ticket ? 'active' : ''}" data-ticket="${item.ticket}">
      <strong>${sanitize(item.ticket)}</strong>
      <small>${sanitize(item.clientName)} · ${sanitize(item.companyName)}</small>
      <small>${formatDateTime(item.createdAt)}</small>
      <div class="badge-row">
        <span class="badge ${getStatusClass(item.status)}">${sanitize(item.status)}</span>
        <span class="badge">${sanitize(item.urgency)}</span>
        <span class="badge">${item.messages.length}/10 mensajes</span>
      </div>
    </button>
  `).join('');

  $$('.case-item').forEach((button) => {
    button.addEventListener('click', () => {
      selectedTicket = button.dataset.ticket;
      renderCasesList();
      renderCaseDetail(selectedTicket);
    });
  });
}

function findCase(ticket) {
  return loadCases().find((item) => item.ticket === ticket);
}

function renderCaseDetail(ticket) {
  const detail = $('#caseDetail');
  const item = findCase(ticket);
  if (!item) {
    detail.innerHTML = `<div class="empty-state"><strong>Seleccione un caso</strong><p>No se encontró el ticket seleccionado.</p></div>`;
    return;
  }

  const phone = normalizePhone(item.clientPhone);
  const whatsappText = encodeURIComponent(`Hola ${item.clientName}, soy de Te Defiendo Laboral. Te contacto por tu denuncia laboral ticket ${item.ticket}. Queremos ayudarte con tu caso: ${item.complaintType}.`);
  const whatsappUrl = `https://web.whatsapp.com/send?phone=${phone}&text=${whatsappText}`;
  const messagesHtml = item.messages.length ? item.messages.map((msg, index) => `
    <div class="history-item">
      <small>#${index + 1} · ${sanitize(msg.author)} · ${formatDateTime(msg.createdAt)}</small>
      <div>${sanitize(msg.text)}</div>
    </div>
  `).join('') : '<p class="muted">El cliente aún no envía mensajes adicionales.</p>';

  const notesHtml = item.adminNotes?.length ? item.adminNotes.map((note, index) => `
    <div class="history-item">
      <small>Nota interna #${index + 1} · ${formatDateTime(note.createdAt)}</small>
      <div>${sanitize(note.text)}</div>
    </div>
  `).join('') : '<p class="muted">Sin notas internas registradas.</p>';

  detail.innerHTML = `
    <div class="detail-header">
      <div>
        <h3>${sanitize(item.ticket)}</h3>
        <p class="muted">Creado: ${formatDateTime(item.createdAt)}</p>
      </div>
      <span class="badge ${getStatusClass(item.status)}">${sanitize(item.status)}</span>
    </div>

    <div class="detail-grid">
      <div class="detail-box"><small>Cliente</small><strong>${sanitize(item.clientName)}</strong></div>
      <div class="detail-box"><small>WhatsApp</small><strong>${sanitize(item.clientPhone)}</strong></div>
      <div class="detail-box"><small>Correo</small><strong>${sanitize(item.clientEmail || 'No informado')}</strong></div>
      <div class="detail-box"><small>Empresa</small><strong>${sanitize(item.companyName)}</strong></div>
      <div class="detail-box"><small>Cargo</small><strong>${sanitize(item.jobRole)}</strong></div>
      <div class="detail-box"><small>Fecha del hecho</small><strong>${sanitize(item.incidentDate)}</strong></div>
      <div class="detail-box"><small>Tipo denuncia</small><strong>${sanitize(item.complaintType)}</strong></div>
      <div class="detail-box"><small>Urgencia</small><strong>${sanitize(item.urgency)}</strong></div>
    </div>

    <h4>Descripción del caso</h4>
    <div class="case-description">${sanitize(item.caseDescription)}</div>
    <h4>Evidencia mencionada</h4>
    <div class="case-description">${sanitize(item.evidence || 'No informado')}</div>

    <div class="detail-actions">
      <a class="btn secondary" href="${whatsappUrl}" target="_blank" rel="noopener">Abrir WhatsApp Web</a>
      <button class="btn ghost" id="markAttendedBtn" type="button">Marcar atendido</button>
      <button class="btn danger ghost" id="deleteCaseBtn" type="button">Eliminar caso</button>
    </div>

    <div class="admin-edit-grid">
      <label>Estado del caso
        <select id="statusUpdate">
          ${['Nuevo','En seguimiento','Contestado','Ganado','Perdido','Cerrado'].map((status) => `<option ${item.status === status ? 'selected' : ''}>${status}</option>`).join('')}
        </select>
      </label>
      <label>Resultado / monto referencial
        <input id="caseResult" value="${sanitize(item.caseResult || '')}" placeholder="Ej: acuerdo logrado, demanda presentada, $..." />
      </label>
    </div>
    <label style="display:block;margin-top:12px;">Nota interna del administrador
      <textarea id="adminNote" rows="4" placeholder="Escriba seguimiento, llamada realizada, documentos pedidos, próxima acción..."></textarea>
    </label>
    <button class="btn primary full" id="saveAdminChanges" type="button">Guardar seguimiento del administrador</button>

    <h4>Mensajes del cliente (${item.messages.length}/10)</h4>
    <div class="history">${messagesHtml}</div>
    <h4>Notas internas administrador</h4>
    <div class="history">${notesHtml}</div>
  `;

  $('#saveAdminChanges').addEventListener('click', () => saveAdminChanges(item.ticket));
  $('#markAttendedBtn').addEventListener('click', () => markAttended(item.ticket));
  $('#deleteCaseBtn').addEventListener('click', () => deleteCase(item.ticket));
}

function saveAdminChanges(ticket) {
  const cases = loadCases();
  const index = cases.findIndex((item) => item.ticket === ticket);
  if (index === -1) return;
  const status = $('#statusUpdate').value;
  const caseResult = $('#caseResult').value.trim();
  const note = $('#adminNote').value.trim();

  cases[index].status = status;
  cases[index].caseResult = caseResult;
  cases[index].updatedAt = new Date().toISOString();
  if (note) {
    cases[index].adminNotes = cases[index].adminNotes || [];
    cases[index].adminNotes.push({ text: note, createdAt: new Date().toISOString() });
  }
  saveCases(cases);
  renderCasesList();
  renderCaseDetail(ticket);
}

function markAttended(ticket) {
  const cases = loadCases();
  const index = cases.findIndex((item) => item.ticket === ticket);
  if (index === -1) return;
  cases[index].attended = true;
  cases[index].status = cases[index].status === 'Nuevo' ? 'En seguimiento' : cases[index].status;
  cases[index].updatedAt = new Date().toISOString();
  saveCases(cases);
  renderCasesList();
  renderCaseDetail(ticket);
}

function deleteCase(ticket) {
  const confirmed = confirm(`¿Desea eliminar el caso ${ticket}? Esta acción borra el registro local del navegador.`);
  if (!confirmed) return;
  const cases = loadCases().filter((item) => item.ticket !== ticket);
  saveCases(cases);
  selectedTicket = null;
  renderCasesList();
  $('#caseDetail').innerHTML = `<div class="empty-state"><strong>Seleccione un caso</strong><p>El caso fue eliminado de la base local.</p></div>`;
}

function handleCaseSubmit(event) {
  event.preventDefault();
  const cases = loadCases();
  const ticket = generateTicket();
  const newCase = {
    ticket,
    clientName: $('#clientName').value.trim(),
    clientPhone: $('#clientPhone').value.trim(),
    clientEmail: $('#clientEmail').value.trim(),
    companyName: $('#companyName').value.trim(),
    jobRole: $('#jobRole').value.trim(),
    incidentDate: $('#incidentDate').value,
    complaintType: $('#complaintType').value,
    urgency: $('#urgency').value,
    caseDescription: $('#caseDescription').value.trim(),
    evidence: $('#evidence').value.trim(),
    status: 'Nuevo',
    attended: false,
    caseResult: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    messages: [],
    adminNotes: []
  };
  cases.push(newCase);
  saveCases(cases);

  const success = $('#caseSuccess');
  success.classList.remove('hidden');
  success.innerHTML = `
    <strong>Denuncia ingresada correctamente.</strong><br>
    Su número de ticket es <b>${ticket}</b>. Guárdelo para seguimiento.<br>
    Puede consultar el estado y enviar mensajes adicionales en la sección “Seguimiento cliente”.
  `;
  $('#caseForm').reset();
  $('#incidentDate').value = todayForInput();
  if (adminLogged) renderCasesList();
}

function handleFollowSubmit(event) {
  event.preventDefault();
  const ticket = $('#followTicket').value.trim().toUpperCase();
  const phone = normalizePhone($('#followPhone').value);
  const text = $('#followMessage').value.trim();
  const result = $('#followResult');
  const cases = loadCases();
  const index = cases.findIndex((item) => item.ticket.toUpperCase() === ticket && normalizePhone(item.clientPhone) === phone);

  result.classList.remove('hidden');
  if (index === -1) {
    result.innerHTML = `<strong>No se encontró el ticket.</strong><br>Revise que el número de ticket y teléfono sean los mismos registrados en la denuncia.`;
    return;
  }
  if (cases[index].messages.length >= 10) {
    result.innerHTML = `<strong>Límite alcanzado.</strong><br>Este ticket ya tiene 10 mensajes del cliente. Espere respuesta del administrador por WhatsApp.`;
    return;
  }

  cases[index].messages.push({ author: 'Cliente', text, createdAt: new Date().toISOString() });
  cases[index].status = cases[index].status === 'Nuevo' ? 'En seguimiento' : cases[index].status;
  cases[index].updatedAt = new Date().toISOString();
  saveCases(cases);

  const remaining = 10 - cases[index].messages.length;
  result.innerHTML = `<strong>Mensaje guardado en el ticket ${cases[index].ticket}.</strong><br>Mensajes restantes disponibles: ${remaining}.`;
  $('#followForm').reset();
  if (adminLogged) {
    renderCasesList();
    if (selectedTicket === cases[index].ticket) renderCaseDetail(selectedTicket);
  }
}

function downloadCSV() {
  const cases = getCasesFiltered();
  const headers = ['Ticket','Cliente','Telefono','Correo','Empresa','Cargo','Fecha hecho','Tipo denuncia','Urgencia','Estado','Atendido','Mensajes','Resultado','Creado'];
  const rows = cases.map((item) => [
    item.ticket,
    item.clientName,
    item.clientPhone,
    item.clientEmail,
    item.companyName,
    item.jobRole,
    item.incidentDate,
    item.complaintType,
    item.urgency,
    item.status,
    item.attended ? 'Si' : 'No',
    item.messages.length,
    item.caseResult || '',
    formatDateTime(item.createdAt)
  ]);
  const csv = [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell || '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `reporte-denuncias-laborales-${new Date().toISOString().slice(0,10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function downloadPDF() {
  if (!window.jspdf) {
    alert('No se pudo cargar el generador PDF. Revise conexión a internet para usar jsPDF desde CDN.');
    return;
  }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const cases = getCasesFiltered();
  const total = cases.length;
  const won = cases.filter((item) => item.status === 'Ganado').length;
  const lost = cases.filter((item) => item.status === 'Perdido').length;
  const attended = cases.filter((item) => item.attended).length;
  const messages = cases.reduce((acc, item) => acc + item.messages.length, 0);
  const closed = cases.filter((item) => ['Ganado','Perdido','Cerrado'].includes(item.status)).length;
  const rate = closed ? Math.round((won / closed) * 100) : 0;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('Te Defiendo Laboral - Reporte de denuncias', 14, 18);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Fecha reporte: ${formatDateTime(new Date().toISOString())}`, 14, 26);

  doc.setFontSize(12);
  doc.text(`Total de casos: ${total}`, 14, 40);
  doc.text(`Clientes atendidos: ${attended}`, 14, 48);
  doc.text(`Casos ganados: ${won}`, 14, 56);
  doc.text(`Casos perdidos: ${lost}`, 14, 64);
  doc.text(`Mensajes de clientes: ${messages}`, 14, 72);
  doc.text(`Tasa de exito referencial: ${rate}%`, 14, 80);

  let y = 96;
  doc.setFont('helvetica', 'bold');
  doc.text('Detalle de casos', 14, y);
  y += 8;
  doc.setFont('helvetica', 'normal');
  cases.forEach((item, index) => {
    if (y > 270) {
      doc.addPage();
      y = 18;
    }
    doc.setFont('helvetica', 'bold');
    doc.text(`${index + 1}. ${item.ticket} - ${item.status}`, 14, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    const lines = [
      `Cliente: ${item.clientName} | WhatsApp: ${item.clientPhone}`,
      `Empresa: ${item.companyName} | Cargo: ${item.jobRole}`,
      `Tipo: ${item.complaintType} | Urgencia: ${item.urgency}`,
      `Mensajes: ${item.messages.length}/10 | Atendido: ${item.attended ? 'Si' : 'No'}`,
      `Resultado: ${item.caseResult || 'Sin resultado registrado'}`
    ];
    lines.forEach((line) => {
      doc.text(doc.splitTextToSize(line, 180), 18, y);
      y += 6;
    });
    y += 4;
  });
  doc.save(`reporte-denuncias-laborales-${new Date().toISOString().slice(0,10)}.pdf`);
}

function clearLocalData() {
  const confirmed = confirm('Esto borrará todos los tickets guardados en este navegador. ¿Desea continuar?');
  if (!confirmed) return;
  localStorage.removeItem(STORAGE_KEY);
  selectedTicket = null;
  updateHeroStats();
  if (adminLogged) {
    renderCasesList();
    $('#caseDetail').innerHTML = `<div class="empty-state"><strong>Base interna limpia</strong><p>No hay casos registrados.</p></div>`;
  }
}

function seedDemoIfEmpty() {
  const existing = loadCases();
  if (existing.length) return;
  const demo = [{
    ticket: 'TDL-20260616-0001',
    clientName: 'Cliente Demo Laboral',
    clientPhone: '+56912345678',
    clientEmail: 'cliente.demo@correo.cl',
    companyName: 'Constructora Demo SpA',
    jobRole: 'Supervisor de obra',
    incidentDate: '2026-06-16',
    complaintType: 'Despido injustificado',
    urgency: 'Alta',
    caseDescription: 'El trabajador indica que fue despedido sin carta formal y que no se han pagado remuneraciones pendientes. Solicita evaluación legal y cálculo de finiquito.',
    evidence: 'Contrato, liquidaciones, mensajes de WhatsApp y carta de término pendiente.',
    status: 'En seguimiento',
    attended: true,
    caseResult: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    messages: [{ author: 'Cliente', text: 'Necesito saber qué documentos debo enviar para revisar mi caso.', createdAt: new Date().toISOString() }],
    adminNotes: [{ text: 'Se solicitó contrato, últimas liquidaciones y carta de despido.', createdAt: new Date().toISOString() }]
  }];
  saveCases(demo);
}

function init() {
  $('#incidentDate').value = todayForInput();
  $('#caseForm').addEventListener('submit', handleCaseSubmit);
  $('#followForm').addEventListener('submit', handleFollowSubmit);
  $('#adminLogin').addEventListener('submit', (event) => {
    event.preventDefault();
    if ($('#adminPassword').value === ADMIN_PASSWORD) {
      adminLogged = true;
      $('#loginPanel').classList.add('hidden');
      $('#adminDashboard').classList.remove('hidden');
      $('#loginError').classList.add('hidden');
      renderCasesList();
    } else {
      $('#loginError').classList.remove('hidden');
    }
  });
  $('#searchCases').addEventListener('input', renderCasesList);
  $('#filterStatus').addEventListener('change', renderCasesList);
  $('#downloadPdfBtn').addEventListener('click', downloadPDF);
  $('#downloadCsvBtn').addEventListener('click', downloadCSV);
  $('#clearDataBtn').addEventListener('click', clearLocalData);
  $('#navToggle').addEventListener('click', () => $('#navLinks').classList.toggle('open'));

  // Carga un caso demo solo la primera vez para que el panel no aparezca vacío.
  seedDemoIfEmpty();
  updateHeroStats();
}

document.addEventListener('DOMContentLoaded', init);
