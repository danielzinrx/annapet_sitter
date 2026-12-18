(() => {
  "use strict";

  const csrfToken = document.querySelector('meta[name="_csrf"]')?.content;
  const csrfHeader = document.querySelector('meta[name="_csrf_header"]')?.content;

  const MONTH_NAMES = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
  ];
  const SERVICE_ICONS = {
    PASSEIO: "footprints",
    VISITA_PERSONALIZADA: "home",
    ALIMENTACAO: "utensils",
    CARINHO_COMPANHIA: "heart",
    MEDICACAO: "pill"
  };
  const PET_DEFAULT_COLOR = "#8C5A35";
  const DARK_TEXT = "#2B1D14";
  const DARK_TEXT_LUMINANCE = 0.0144; // luminância relativa de #2B1D14
  const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

  const $ = (id) => document.getElementById(id);

  const state = {
    pets: [],
    appointments: [],      // mês exibido no calendário
    todayAppointments: [], // sempre o dia de hoje
    finance: null,
    tutors: null,
    currentMonth: startOfMonth(new Date()),
    selectedDate: toIsoDate(new Date()),
    selectedRegion: "TODAS",
    searchQuery: "",
    lastLoadedAt: 0,
    loadedToday: toIsoDate(new Date())
  };
  const requestCounters = { pets: 0, month: 0, finance: 0 };

  // ---------------------------------------------------------------- utilidades

  class ApiError extends Error {
    constructor(message, status) {
      super(message);
      this.status = status;
    }
  }

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons();
    }
  }

  function startOfMonth(date) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  function toIsoDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function todayIso() {
    return toIsoDate(new Date());
  }

  function formatBrDate(isoDate) {
    const [y, m, d] = isoDate.split("-");
    return `${d}/${m}/${y}`;
  }

  function formatWeekdayDate(isoDate) {
    const [y, m, d] = isoDate.split("-").map(Number);
    const weekday = new Date(y, m - 1, d).toLocaleDateString("pt-BR", { weekday: "long" });
    return `${weekday.charAt(0).toUpperCase() + weekday.slice(1)}, ${formatBrDate(isoDate)}`;
  }

  function longDateLabel(isoDate) {
    const [y, m, d] = isoDate.split("-").map(Number);
    return new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" })
      .format(new Date(y, m - 1, d));
  }

  function hm(time) {
    return time ? time.slice(0, 5) : "";
  }

  function escapeHtml(value) {
    if (value == null) return "";
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  /** Número do WhatsApp com DDI 55, sem duplicar o 55 quando o tutor já o digitou. */
  function whatsappNumber(phone) {
    const digits = (phone || "").replace(/\D/g, "");
    if (digits.length < 10) return null;
    return digits.startsWith("55") && digits.length >= 12 ? digits : `55${digits}`;
  }

  function mapsLink(address, region) {
    const parts = [address];
    if (region && region !== "Outra") parts.push(region);
    parts.push("Brasília - DF");
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parts.join(", "))}`;
  }

  /** Escolhe texto escuro ou branco, o que tiver mais contraste sobre a cor do avatar. */
  function readableTextColor(hex) {
    const match = /^#?([0-9a-f]{6})$/i.exec(hex || "");
    if (!match) return DARK_TEXT;
    const n = parseInt(match[1], 16);
    const lin = (c) => {
      const v = c / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    const lum = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
    const withWhite = 1.05 / (lum + 0.05);
    const withDark = (lum + 0.05) / (DARK_TEXT_LUMINANCE + 0.05);
    return withWhite >= withDark ? "#FFFFFF" : DARK_TEXT;
  }

  function formatMoney(value) {
    return money.format(Number(value || 0));
  }

  async function apiFetch(url, options = {}) {
    const method = (options.method || "GET").toUpperCase();
    const headers = { Accept: "application/json", ...(options.headers || {}) };
    if (options.body) headers["Content-Type"] = "application/json";
    if (method !== "GET" && csrfToken && csrfHeader) headers[csrfHeader] = csrfToken;

    let response;
    try {
      response = await fetch(url, { ...options, method, headers, credentials: "same-origin" });
    } catch (_) {
      throw new ApiError("Sem conexão com o servidor. Verifique a internet e tente de novo.", 0);
    }

    if (response.redirected && new URL(response.url).pathname === "/login") {
      window.location.href = "/login";
      throw new ApiError("Sua sessão expirou. Entre novamente.", 401);
    }
    if (!response.ok) {
      let message = "Não foi possível concluir a operação.";
      try {
        const body = await response.json();
        if (body && body.message) message = body.message;
      } catch (_) { /* resposta sem JSON */ }
      throw new ApiError(message, response.status);
    }
    if (response.status === 204) return null;
    return response.json();
  }

  function toast(message, type = "success") {
    const container = $("toastContainer");
    const el = document.createElement("div");
    el.className = `toast toast--${type}`;
    const icon = type === "success" ? "check-circle-2" : "alert-circle";
    const color = type === "success" ? "var(--sage-600)" : "var(--terracotta-600)";
    el.innerHTML = `<i data-lucide="${icon}" style="width:16px;height:16px;color:${color};flex-shrink:0;"></i><span>${escapeHtml(message)}</span>`;
    container.appendChild(el);
    refreshIcons();
    setTimeout(() => el.remove(), type === "error" ? 7000 : 3600);
  }

  function reportError(err) {
    console.error(err);
    toast(err && err.message ? err.message : "Algo deu errado. Tente novamente.", "error");
  }

  /** Executa uma ação de clique/envio mostrando erros como aviso (nunca alert). */
  async function run(action) {
    try {
      return await action();
    } catch (err) {
      reportError(err);
      return undefined;
    }
  }

  async function withBusy(button, action, loadingText = "Salvando...") {
    if (button) {
      button.dataset.originalHtml = button.innerHTML;
      button.disabled = true;
      button.setAttribute("aria-busy", "true");
      button.textContent = loadingText;
    }
    try {
      return await action();
    } finally {
      if (button) {
        button.disabled = false;
        button.removeAttribute("aria-busy");
        if (button.dataset.originalHtml) {
          button.innerHTML = button.dataset.originalHtml;
          delete button.dataset.originalHtml;
          refreshIcons();
        }
      }
    }
  }

  // ------------------------------------------------------------------- modais

  const modalStack = [];
  const FOCUSABLE = [
    "a[href]", "button:not([disabled])", "input:not([type=hidden]):not([disabled])",
    "select:not([disabled])", "textarea:not([disabled])", '[tabindex]:not([tabindex="-1"])'
  ].join(",");

  function visibleFocusables(container) {
    return [...container.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
  }

  function openModal(id, opener, onDismiss) {
    closeAllMenus();
    const backdrop = $(id);
    backdrop.classList.add("open");
    backdrop.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    modalStack.push({ id, opener: opener || document.activeElement, onDismiss });
    refreshIcons();
    const box = backdrop.querySelector(".modal-box");
    const first = box.querySelector(
      "input:not([type=hidden]):not([type=checkbox]), select, textarea, #choiceActions button"
    );
    (first || box).focus();
  }

  function closeModal(id, dismissed = false) {
    const index = modalStack.map((m) => m.id).lastIndexOf(id);
    if (index === -1) return;
    const [entry] = modalStack.splice(index, 1);
    const backdrop = $(id);
    backdrop.classList.remove("open");
    backdrop.setAttribute("aria-hidden", "true");
    if (modalStack.length === 0) document.body.classList.remove("modal-open");
    if (dismissed && entry.onDismiss) entry.onDismiss();
    if (entry.opener && document.contains(entry.opener)) entry.opener.focus();
  }

  document.addEventListener("keydown", (event) => {
    if (modalStack.length === 0) {
      if (event.key === "Escape") {
        const openMenu = document.querySelector(".card-menu-dropdown.open");
        if (openMenu) {
          const toggle = openMenu.parentElement.querySelector('[data-action="toggle-menu"]');
          closeAllMenus();
          if (toggle) toggle.focus();
        }
      }
      return;
    }
    const top = modalStack[modalStack.length - 1];
    if (event.key === "Escape") {
      event.preventDefault();
      closeModal(top.id, true);
      return;
    }
    if (event.key === "Tab") {
      const box = $(top.id).querySelector(".modal-box");
      const items = visibleFocusables(box);
      if (items.length === 0) {
        event.preventDefault();
        box.focus();
        return;
      }
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === firstItem || document.activeElement === box)) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    }
  });

  document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
    backdrop.addEventListener("mousedown", (event) => {
      if (event.target === backdrop) closeModal(backdrop.id, true);
    });
  });

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.dataset.closeModal, true));
  });

  /** Mostra uma pergunta com botões; resolve com o `value` do botão escolhido (ou null se descartar). */
  function choiceDialog(title, message, choices) {
    return new Promise((resolve) => {
      $("choiceTitle").textContent = title;
      $("choiceMessage").textContent = message;
      const actions = $("choiceActions");
      actions.innerHTML = choices
        .map((c, i) => `<button type="button" class="btn btn-${c.variant || "secondary"}" data-choice="${i}">${escapeHtml(c.label)}</button>`)
        .join("");
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      actions.onclick = (event) => {
        const btn = event.target.closest("[data-choice]");
        if (!btn) return;
        finish(choices[Number(btn.dataset.choice)].value);
        closeModal("choiceModal");
      };
      openModal("choiceModal", document.activeElement, () => finish(null));
    });
  }

  async function confirmDialog(message, { title = "Confirmar", okLabel = "Confirmar", danger = false } = {}) {
    const result = await choiceDialog(title, message, [
      { value: false, label: "Cancelar", variant: "secondary" },
      { value: true, label: okLabel, variant: danger ? "danger" : "primary" }
    ]);
    return result === true;
  }

  // ----------------------------------------------------------------- menus

  function closeAllMenus() {
    document.querySelectorAll(".card-menu-dropdown.open").forEach((menu) => {
      menu.classList.remove("open");
      const toggle = menu.parentElement.querySelector('[data-action="toggle-menu"]');
      if (toggle) toggle.setAttribute("aria-expanded", "false");
    });
  }

  function toggleMenu(button) {
    const menu = button.parentElement.querySelector(".card-menu-dropdown");
    const wasOpen = menu.classList.contains("open");
    closeAllMenus();
    if (!wasOpen) {
      menu.classList.add("open");
      button.setAttribute("aria-expanded", "true");
    }
  }

  function menuItem(icon, label, attrs, variant = "") {
    return `<button type="button" class="menu-item ${variant}" ${attrs}><i data-lucide="${icon}"></i><span>${escapeHtml(label)}</span></button>`;
  }

  // ------------------------------------------------------------ carregamento

  async function loadPets() {
    const ticket = ++requestCounters.pets;
    const params = new URLSearchParams();
    if (state.selectedRegion && state.selectedRegion !== "TODAS") params.set("region", state.selectedRegion);
    if (state.searchQuery.trim()) params.set("q", state.searchQuery.trim());
    const query = params.toString();
    const pets = await apiFetch(`/api/pets${query ? `?${query}` : ""}`);
    if (ticket !== requestCounters.pets) return; // chegou uma busca mais nova
    state.pets = pets;
    renderPets();
    populatePetSelect();
  }

  async function loadMonth() {
    const ticket = ++requestCounters.month;
    const year = state.currentMonth.getFullYear();
    const month = state.currentMonth.getMonth() + 1;
    const appointments = await apiFetch(`/api/appointments?year=${year}&month=${month}`);
    if (ticket !== requestCounters.month) return;
    state.appointments = appointments;
    renderCalendar();
    renderDayAgenda();
    updateStats();
  }

  async function loadToday() {
    state.loadedToday = todayIso();
    state.todayAppointments = await apiFetch(`/api/appointments/day?date=${state.loadedToday}`);
    renderToday();
    updateStats();
  }

  async function loadFinance() {
    const ticket = ++requestCounters.finance;
    const year = state.currentMonth.getFullYear();
    const month = state.currentMonth.getMonth() + 1;
    const summary = await apiFetch(`/api/finance/summary?year=${year}&month=${month}`);
    if (ticket !== requestCounters.finance) return;
    state.finance = summary;
    renderFinance();
  }

  function showError(container, message) {
    container.innerHTML = `
      <div class="error-state" role="alert">
        <span>${escapeHtml(message)}</span>
        <button type="button" class="btn btn-secondary btn-sm" data-action="reload">Tentar novamente</button>
      </div>`;
  }

  async function loadSchedule() {
    const results = await Promise.allSettled([loadToday(), loadMonth(), loadFinance()]);
    const [today, month, finance] = results;
    if (today.status === "rejected") showError($("todayList"), today.reason.message);
    if (month.status === "rejected") {
      showError($("dayAgendaList"), month.reason.message);
      $("calendarGrid").innerHTML = "";
    }
    if (finance.status === "rejected") showError($("financeBody"), finance.reason.message);
    const failed = results.find((r) => r.status === "rejected");
    if (failed) console.error(failed.reason);
    state.lastLoadedAt = Date.now();
    refreshIcons();
  }

  async function loadAll() {
    const petsPromise = loadPets().catch((err) => showError($("petsGrid"), err.message));
    await Promise.all([petsPromise, loadSchedule()]);
    refreshIcons();
  }

  // ------------------------------------------------------------------ render

  function updateStats() {
    const active = state.todayAppointments.filter((a) => a.status !== "CANCELADO");
    const pending = active
      .filter((a) => a.status === "AGENDADO" || a.status === "EM_ANDAMENTO")
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    $("statTodayAppointments").textContent = active.length;
    $("statTodayHint").textContent = active.length === 0
      ? "Nenhuma visita hoje"
      : `${pending.length} ${pending.length === 1 ? "pendente" : "pendentes"}`;

    const now = new Date();
    const nowHm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const next = pending.find((a) => a.status === "EM_ANDAMENTO" || hm(a.startTime) >= nowHm) || pending[0];
    $("statNextVisit").textContent = next ? `${hm(next.startTime)} · ${next.petName}` : "Nada pendente";

    $("statMonthAppointments").textContent = state.appointments.filter((a) => a.status !== "CANCELADO").length;
    $("statDoneAppointments").textContent = state.appointments.filter((a) => a.status === "CONCLUIDO").length;
  }

  function visitSummaryMessage(appt) {
    const tutor = (appt.petTutorName || "").split(" ")[0];
    const lines = [`Oi${tutor ? `, ${tutor}` : ""}! Aqui é a Anna 🐾`];
    const when = `${formatBrDate(appt.serviceDate).slice(0, 5)}, ${hm(appt.startTime)}${appt.endTime ? `–${hm(appt.endTime)}` : ""}`;
    lines.push(`Resumo da visita do(a) ${appt.petName} (${when}):`);
    const done = [];
    if (appt.checklistFed) done.push("✅ Ração e água");
    if (appt.checklistWalked) done.push("✅ Passeio");
    if (appt.checklistAffection) done.push("✅ Carinho e brincadeira");
    if (done.length) lines.push(done.join("\n"));
    const report = appt.reportNotes || appt.notes;
    if (report) lines.push(report);
    lines.push("Qualquer dúvida é só chamar!");
    return lines.join("\n\n");
  }

  function checkPill(appt, field, label, disabled) {
    const checked = appt[field];
    return `
      <label class="check-pill ${checked ? "is-checked" : ""}">
        <input type="checkbox" data-action="toggle-check" data-field="${field}" data-id="${appt.id}" ${checked ? "checked" : ""} ${disabled ? "disabled" : ""}>
        <span>${label}</span>
      </label>`;
  }

  function appointmentCard(appt) {
    const wa = whatsappNumber(appt.petTutorPhone);
    const canceled = appt.status === "CANCELADO";
    const done = appt.status === "CONCLUIDO";
    const paid = appt.paymentStatus === "PAGO";
    const iconName = SERVICE_ICONS[appt.serviceType] || "paw-print";
    const time = `${hm(appt.startTime)}${appt.endTime ? ` – ${hm(appt.endTime)}` : ""}`;
    const exec = [];
    if (appt.startedAt) exec.push(`Iniciada às ${appt.startedAt.slice(11, 16)}`);
    if (appt.finishedAt) exec.push(`concluída às ${appt.finishedAt.slice(11, 16)}`);

    const primary = [];
    if (appt.status === "AGENDADO") {
      primary.push(`<button type="button" class="btn btn-primary btn-sm" data-action="start-appt" data-id="${appt.id}"><i data-lucide="play"></i><span>Iniciar</span></button>`);
      primary.push(`<button type="button" class="btn btn-sage btn-sm" data-action="finish-appt" data-id="${appt.id}"><i data-lucide="check"></i><span>Concluir</span></button>`);
    } else if (appt.status === "EM_ANDAMENTO") {
      primary.push(`<button type="button" class="btn btn-primary btn-sm" data-action="finish-appt" data-id="${appt.id}"><i data-lucide="check"></i><span>Concluir</span></button>`);
    }
    primary.push(`<a class="btn btn-ghost btn-sm btn-icon" href="${mapsLink(appt.pickupAddress, appt.petRegion)}" target="_blank" rel="noopener" title="Abrir endereço no Mapa" aria-label="Abrir endereço de ${escapeHtml(appt.petName)} no Mapa"><i data-lucide="navigation"></i></a>`);
    if (wa) {
      primary.push(`<a class="btn btn-ghost btn-sm btn-icon" href="https://wa.me/${wa}" target="_blank" rel="noopener" title="WhatsApp do tutor" aria-label="WhatsApp do tutor de ${escapeHtml(appt.petName)}"><i data-lucide="message-circle"></i></a>`);
      if (done) {
        primary.push(`<a class="btn btn-primary btn-sm" href="https://wa.me/${wa}?text=${encodeURIComponent(visitSummaryMessage(appt))}" target="_blank" rel="noopener"><i data-lucide="send"></i><span>Enviar resumo</span></a>`);
      }
    }

    const menu = [
      menuItem("pencil", "Editar agendamento", `data-action="edit-appt" data-id="${appt.id}"`),
      appt.price != null ? menuItem("banknote", paid ? "Marcar como pendente" : "Marcar como pago", `data-action="toggle-paid" data-id="${appt.id}"`) : "",
      !canceled && !done ? menuItem("circle-slash", "Cancelar visita", `data-action="cancel-appt" data-id="${appt.id}"`) : "",
      '<div class="menu-divider"></div>',
      menuItem("trash-2", "Excluir", `data-action="delete-appt" data-id="${appt.id}"`, "menu-item--danger")
    ].join("");

    return `
      <article class="agenda-item service-${appt.serviceType} status-${appt.status}" data-appt-id="${appt.id}">
        <div class="agenda-top">
          <div style="min-width: 0;">
            <div class="agenda-pet-name">${escapeHtml(appt.petName)}</div>
            <div class="agenda-meta">
              <i data-lucide="clock"></i>
              <span>${time}</span>
              ${appt.seriesId ? '<span class="series-tag"><i data-lucide="repeat"></i> recorrente</span>' : ""}
            </div>
            <span class="service-tag service-tag--${appt.serviceType}">
              <i data-lucide="${iconName}"></i>
              <span>${escapeHtml(appt.serviceTypeLabel)}</span>
            </span>
          </div>
          <span class="badge badge-${appt.status}">${escapeHtml(appt.statusLabel)}</span>
        </div>

        <div class="agenda-meta">
          <i data-lucide="map-pin"></i>
          <span>${escapeHtml(appt.petRegion)} — ${escapeHtml(appt.pickupAddress)}${appt.petAddressComplement ? ` (${escapeHtml(appt.petAddressComplement)})` : ""}</span>
        </div>
        ${appt.petAccessNotes ? `
          <div class="agenda-meta"><i data-lucide="key-round"></i><span>${escapeHtml(appt.petAccessNotes)}</span></div>` : ""}
        ${appt.petMedications ? `
          <div class="agenda-notes agenda-notes--alert"><i data-lucide="pill"></i><span><strong>Atenção:</strong> ${escapeHtml(appt.petMedications)}</span></div>` : ""}

        <div class="checklist-row">
          ${checkPill(appt, "checklistFed", "Ração/Água", canceled)}
          ${checkPill(appt, "checklistWalked", "Passeio", canceled)}
          ${checkPill(appt, "checklistAffection", "Carinho", canceled)}
        </div>

        ${appt.notes ? `<div class="agenda-notes"><i data-lucide="file-text"></i><span>${escapeHtml(appt.notes)}</span></div>` : ""}
        ${exec.length ? `<div class="agenda-meta agenda-meta--muted"><i data-lucide="timer"></i><span>${escapeHtml(exec.join(", "))}</span></div>` : ""}
        ${appt.price != null ? `
          <div class="money-line"><strong>${formatMoney(appt.price)}</strong><span class="pay-tag pay-${appt.paymentStatus}">${escapeHtml(appt.paymentStatusLabel)}</span></div>` : ""}

        <div class="agenda-actions">
          <div class="agenda-actions-group">${primary.join("")}</div>
          <div class="agenda-actions-group">
            <div class="card-menu-wrapper">
              <button type="button" class="btn btn-ghost btn-sm btn-icon" data-action="toggle-menu" aria-haspopup="true" aria-expanded="false"
                      aria-label="Mais ações de ${escapeHtml(appt.petName)}"><i data-lucide="more-vertical"></i></button>
              <div class="card-menu-dropdown">${menu}</div>
            </div>
          </div>
        </div>
      </article>`;
  }

  function emptyState(icon, title, desc, actionHtml = "") {
    return `
      <div class="empty-state">
        <div class="empty-state-icon"><i data-lucide="${icon}"></i></div>
        <div class="empty-state-title">${escapeHtml(title)}</div>
        <div class="empty-state-desc">${desc}</div>
        ${actionHtml}
      </div>`;
  }

  function renderToday() {
    const items = state.todayAppointments
      .filter((a) => a.status !== "CANCELADO")
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    const doneCount = items.filter((a) => a.status === "CONCLUIDO").length;

    $("todayTitle").textContent = `Hoje • ${longDateLabel(state.loadedToday)}`;
    $("todaySub").textContent = items.length === 0
      ? "Nenhuma visita marcada para hoje."
      : `${doneCount} de ${items.length} ${items.length === 1 ? "visita concluída" : "visitas concluídas"}`;
    const progress = $("todayProgress");
    progress.max = Math.max(items.length, 1);
    progress.value = doneCount;

    $("todayList").innerHTML = items.length === 0
      ? emptyState("sun", "Dia livre por enquanto", 'Use <strong>"Visita hoje"</strong> para marcar um cuidado.')
      : items.map(appointmentCard).join("");
    refreshIcons();
  }

  function renderCalendar() {
    const year = state.currentMonth.getFullYear();
    const month = state.currentMonth.getMonth();
    $("calendarMonthLabel").textContent = `${MONTH_NAMES[month]} ${year}`;

    const startWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = todayIso();

    const byDate = new Map();
    for (const appt of state.appointments) {
      if (!byDate.has(appt.serviceDate)) byDate.set(appt.serviceDate, []);
      byDate.get(appt.serviceDate).push(appt);
    }

    const grid = $("calendarGrid");
    grid.innerHTML = "";
    for (let i = 0; i < startWeekday; i++) {
      const empty = document.createElement("div");
      empty.className = "calendar-day is-outside";
      empty.setAttribute("aria-hidden", "true");
      grid.appendChild(empty);
    }

    const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;
    const selectedInMonth = state.selectedDate.startsWith(monthPrefix);
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${monthPrefix}-${String(day).padStart(2, "0")}`;
      const dayAppts = byDate.get(iso) || [];
      const activeCount = dayAppts.filter((a) => a.status !== "CANCELADO").length;

      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "calendar-day";
      cell.dataset.date = iso;
      if (iso === today) {
        cell.classList.add("is-today");
        cell.setAttribute("aria-current", "date");
      }
      const isSelected = iso === state.selectedDate;
      if (isSelected) cell.classList.add("is-selected");
      cell.setAttribute("aria-pressed", String(isSelected));
      cell.tabIndex = isSelected || (!selectedInMonth && day === 1) ? 0 : -1;
      cell.setAttribute(
        "aria-label",
        `${day} de ${MONTH_NAMES[month]}${iso === today ? ", hoje" : ""}, ` +
        (activeCount ? `${activeCount} ${activeCount === 1 ? "cuidado" : "cuidados"}` : "sem cuidados")
      );

      let html = `<span class="day-header"><span class="day-number">${day}</span>${dayAppts.length ? `<span class="day-count" aria-hidden="true">${dayAppts.length}</span>` : ""}</span>`;
      dayAppts.slice(0, 2).forEach((appt) => {
        html += `<span class="day-chip service-${appt.serviceType} status-${appt.status}">${escapeHtml(hm(appt.startTime))} ${escapeHtml(appt.petName)}</span>`;
      });
      if (dayAppts.length > 2) html += `<span class="day-more">+${dayAppts.length - 2} outro(s)</span>`;
      cell.innerHTML = html;
      grid.appendChild(cell);
    }
  }

  function markSelectedDay() {
    document.querySelectorAll("#calendarGrid .calendar-day[data-date]").forEach((cell) => {
      const selected = cell.dataset.date === state.selectedDate;
      cell.classList.toggle("is-selected", selected);
      cell.setAttribute("aria-pressed", String(selected));
      cell.tabIndex = selected ? 0 : -1;
    });
  }

  function renderDayAgenda() {
    $("selectedDateLabel").textContent = formatWeekdayDate(state.selectedDate);
    const dayAppts = state.appointments.filter((a) => a.serviceDate === state.selectedDate);
    $("selectedDateSub").textContent = dayAppts.length === 0
      ? "Sem atendimentos programados"
      : `${dayAppts.length} ${dayAppts.length === 1 ? "cuidado programado" : "cuidados programados"}`;

    $("dayAgendaList").innerHTML = dayAppts.length === 0
      ? emptyState(
          "calendar-check",
          "Agenda livre neste dia",
          `Nenhum passeio ou visita marcada para ${formatBrDate(state.selectedDate)}.`,
          `<button type="button" class="btn btn-secondary btn-sm" data-action="schedule-selected-day"><i data-lucide="plus"></i><span>Agendar neste dia</span></button>`
        )
      : dayAppts.map(appointmentCard).join("");
    refreshIcons();
  }

  function renderFinance() {
    const f = state.finance;
    const body = $("financeBody");
    if (!f) return;
    const monthLabel = `${MONTH_NAMES[f.month - 1]} ${f.year}`;
    $("financeSub").textContent = `${monthLabel} — acompanha o mês do calendário. Visitas canceladas não entram na conta.`;

    if (f.visits === 0) {
      body.innerHTML = emptyState("wallet", `Nenhuma visita em ${monthLabel}`, "Quando houver visitas no mês, os valores aparecem aqui.");
      refreshIcons();
      return;
    }

    const noPrice = Number(f.total) === 0
      ? `<p class="field-hint">Defina o <strong>valor padrão da visita</strong> no cadastro do pet (ou o valor em cada agendamento) para ver os totais.</p>`
      : "";

    body.innerHTML = `
      <div class="finance-cards">
        <div class="finance-card"><span class="stat-label">A receber</span><strong class="finance-value finance-value--pending">${formatMoney(f.pending)}</strong></div>
        <div class="finance-card"><span class="stat-label">Recebido</span><strong class="finance-value finance-value--paid">${formatMoney(f.paid)}</strong></div>
        <div class="finance-card"><span class="stat-label">Total do mês</span><strong class="finance-value">${formatMoney(f.total)}</strong></div>
        <div class="finance-card"><span class="stat-label">Visitas</span><strong class="finance-value">${f.visits}</strong></div>
      </div>
      ${noPrice}
      <div class="table-scroll">
        <table class="audit-table finance-table">
          <caption class="visually-hidden">Valores por pet em ${escapeHtml(monthLabel)}</caption>
          <thead><tr><th scope="col">Pet</th><th scope="col">Visitas</th><th scope="col">Total</th><th scope="col">Recebido</th><th scope="col">A receber</th></tr></thead>
          <tbody>
            ${f.pets.map((p) => `
              <tr>
                <th scope="row">${escapeHtml(p.petName)}</th>
                <td>${p.visits}</td>
                <td>${formatMoney(p.total)}</td>
                <td>${formatMoney(p.paid)}</td>
                <td>${Number(p.pending) > 0 ? `<strong>${formatMoney(p.pending)}</strong>` : formatMoney(p.pending)}</td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>`;
  }

  function renderPets() {
    const grid = $("petsGrid");
    $("petsSub").textContent = state.pets.length
      ? `${state.pets.length} ${state.pets.length === 1 ? "pet exibido" : "pets exibidos"} — tutor, endereço de acesso, rotina e observações médicas.`
      : "Fichas organizadas com tutor, endereço de acesso, alimentação, rotina e observações médicas.";

    if (state.pets.length === 0) {
      const hasFilter = state.searchQuery.trim() || state.selectedRegion !== "TODAS";
      grid.innerHTML = `<div style="grid-column: 1 / -1;">${hasFilter
        ? emptyState("search-x", "Nenhum pet encontrado para este filtro",
            "Tente buscar por outro termo ou limpe o filtro de região para ver todos os pets.",
            `<button type="button" class="btn btn-secondary btn-sm" data-action="clear-filters">Limpar filtros</button>`)
        : emptyState("paw-print", "Nenhum pet cadastrado ainda",
            'Cadastre o primeiro pet usando o botão "Cadastrar Pet" no topo da tela.',
            `<button type="button" class="btn btn-primary btn-sm" data-action="new-pet"><i data-lucide="plus"></i><span>Cadastrar primeiro pet</span></button>`)}</div>`;
      refreshIcons();
      return;
    }

    grid.innerHTML = state.pets.map((pet) => {
      const initials = pet.name ? pet.name.charAt(0).toUpperCase() : "P";
      const color = pet.avatarColor || PET_DEFAULT_COLOR;
      const wa = whatsappNumber(pet.tutorPhone);
      const detailsParts = [pet.speciesLabel, pet.breed, pet.ageText, pet.weightKg ? `${pet.weightKg} kg` : null].filter(Boolean);
      if (pet.defaultPrice != null) detailsParts.push(`${formatMoney(pet.defaultPrice)}/visita`);

      return `
        <article class="pet-card">
          <div class="pet-card-top">
            <div class="pet-identity">
              <div class="pet-avatar" style="background-color: ${escapeHtml(color)}; color: ${readableTextColor(color)};" aria-hidden="true">
                ${escapeHtml(initials)}
              </div>
              <div style="min-width: 0;">
                <h3 class="pet-name">${escapeHtml(pet.name)}</h3>
                <div class="pet-meta-row"><span>${escapeHtml(detailsParts.join(" • "))}</span></div>
                <div style="margin-top: 4px;">
                  <span class="region-tag"><i data-lucide="map-pin"></i><span>${escapeHtml(pet.region)}</span></span>
                </div>
              </div>
            </div>

            <div class="card-menu-wrapper">
              <button type="button" class="btn btn-ghost btn-sm btn-icon" data-action="toggle-menu" aria-haspopup="true" aria-expanded="false"
                      aria-label="Mais opções para ${escapeHtml(pet.name)}"><i data-lucide="more-vertical"></i></button>
              <div class="card-menu-dropdown">
                ${menuItem("file-text", "Ver ficha completa", `data-action="view-pet" data-id="${pet.id}"`)}
                ${menuItem("pencil", "Editar cadastro", `data-action="edit-pet" data-id="${pet.id}"`)}
                <a class="menu-item" href="${mapsLink(pet.pickupAddress, pet.region)}" target="_blank" rel="noopener"><i data-lucide="navigation"></i><span>Abrir endereço no Mapa</span></a>
                ${wa ? `<a class="menu-item" href="https://wa.me/${wa}" target="_blank" rel="noopener"><i data-lucide="message-circle"></i><span>WhatsApp do tutor</span></a>` : ""}
                <div class="menu-divider"></div>
                ${menuItem("trash-2", "Remover pet", `data-action="delete-pet" data-id="${pet.id}"`, "menu-item--danger")}
              </div>
            </div>
          </div>

          <div class="pet-sections">
            <div class="pet-section-box">
              <div class="pet-section-label"><i data-lucide="home"></i><span>Endereço e Acesso</span></div>
              <div class="pet-section-text">${escapeHtml(pet.pickupAddress)}${pet.addressComplement ? ` — ${escapeHtml(pet.addressComplement)}` : ""}</div>
              ${pet.accessNotes ? `<div class="pet-section-sub">Acesso: ${escapeHtml(pet.accessNotes)}</div>` : ""}
            </div>

            <div class="pet-section-box">
              <div class="pet-section-label"><i data-lucide="user"></i><span>Tutor</span></div>
              <div class="pet-section-text">${escapeHtml(pet.tutorName)} • ${escapeHtml(pet.tutorPhone)}</div>
            </div>

            ${(pet.feedingNotes || pet.walkNotes) ? `
              <div class="pet-section-box">
                <div class="pet-section-label"><i data-lucide="utensils"></i><span>Alimentação e Rotina</span></div>
                ${pet.feedingNotes ? `<div class="pet-section-text">${escapeHtml(pet.feedingNotes)}</div>` : ""}
                ${pet.walkNotes ? `<div class="pet-section-sub">Passeio: ${escapeHtml(pet.walkNotes)}</div>` : ""}
              </div>` : ""}

            ${pet.medications ? `
              <div class="pet-section-box pet-section-box--alert">
                <div class="pet-section-label"><i data-lucide="alert-circle"></i><span>Medicação / Alerta</span></div>
                <div class="pet-section-text">${escapeHtml(pet.medications)}</div>
              </div>` : ""}
          </div>

          <div class="pet-card-footer">
            <button type="button" class="btn btn-primary btn-sm" data-action="schedule-pet" data-id="${pet.id}"><i data-lucide="calendar-plus"></i><span>Agendar Cuidado</span></button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="view-pet" data-id="${pet.id}"><i data-lucide="eye"></i><span>Ficha</span></button>
          </div>
        </article>`;
    }).join("");
    refreshIcons();
  }

  function populatePetSelect() {
    const select = $("apptPetId");
    if (!select) return;
    const previous = select.value;
    select.innerHTML = state.pets.length === 0
      ? `<option value="">Cadastre um pet primeiro</option>`
      : state.pets.map((p) => `<option value="${p.id}">${escapeHtml(p.name)} (${escapeHtml(p.region)})</option>`).join("");
    if (previous && [...select.options].some((o) => o.value === previous)) select.value = previous;
  }

  // ----------------------------------------------- busca de agendamentos em memória

  function findAppointment(id) {
    const numeric = Number(id);
    return state.appointments.find((a) => a.id === numeric)
      || state.todayAppointments.find((a) => a.id === numeric);
  }

  function replaceAppointment(updated) {
    const swap = (list) => {
      const idx = list.findIndex((a) => a.id === updated.id);
      if (idx !== -1) list[idx] = updated;
    };
    swap(state.appointments);
    swap(state.todayAppointments);
  }

  /** Re-renderiza as listas mantendo o foco no mesmo controle (útil para o checklist). */
  function renderScheduleKeepingFocus() {
    const active = document.activeElement;
    const key = active && active.dataset && active.dataset.action
      ? { action: active.dataset.action, id: active.dataset.id, field: active.dataset.field, list: active.closest("#todayList, #dayAgendaList")?.id }
      : null;
    renderToday();
    renderCalendar();
    renderDayAgenda();
    updateStats();
    if (key && key.list) {
      const selector = `#${key.list} [data-action="${key.action}"][data-id="${key.id}"]` + (key.field ? `[data-field="${key.field}"]` : "");
      document.querySelector(selector)?.focus();
    }
  }

  // ------------------------------------------------------------------ pets

  function resetPetForm() {
    $("petForm").reset();
    $("petId").value = "";
    $("petModalTitle").textContent = "Cadastrar Novo Pet";
  }

  async function loadTutorSuggestions() {
    try {
      const all = await apiFetch("/api/pets");
      const byName = new Map();
      all.forEach((p) => { if (!byName.has(p.tutorName)) byName.set(p.tutorName, p); });
      state.tutors = byName;
      $("tutorList").innerHTML = [...byName.keys()].map((n) => `<option value="${escapeHtml(n)}"></option>`).join("");
    } catch (_) { /* sugestões são opcionais */ }
  }

  function openNewPet(opener) {
    resetPetForm();
    openModal("petModal", opener);
    loadTutorSuggestions();
  }

  function openEditPet(petId, opener) {
    const pet = state.pets.find((p) => p.id === Number(petId));
    if (!pet) return;
    $("petModalTitle").textContent = `Editar Pet • ${pet.name}`;
    $("petId").value = pet.id;
    $("petName").value = pet.name || "";
    $("petSpecies").value = pet.species || "CACHORRO";
    $("petBreed").value = pet.breed || "";
    $("petAge").value = pet.ageText || "";
    $("petWeight").value = pet.weightKg ?? "";
    $("petSex").value = pet.sex || "";
    $("petNeutered").checked = !!pet.neutered;
    $("petTutorName").value = pet.tutorName || "";
    $("petTutorPhone").value = pet.tutorPhone || "";
    $("petEmergency").value = pet.emergencyContact || "";
    $("petRegion").value = pet.region || "Arniqueiras";
    $("petAddress").value = pet.pickupAddress || "";
    $("petComplement").value = pet.addressComplement || "";
    $("petAccessNotes").value = pet.accessNotes || "";
    $("petFeeding").value = pet.feedingNotes || "";
    $("petWalk").value = pet.walkNotes || "";
    $("petMedications").value = pet.medications || "";
    $("petVaccines").value = pet.vaccineNotes || "";
    $("petPersonality").value = pet.personalityNotes || "";
    $("petVetInfo").value = pet.vetInfo || "";
    $("petDefaultPrice").value = pet.defaultPrice ?? "";
    // Pets antigos podem ter uma cor que não está mais na lista; cai na cor padrão da marca.
    const colorSelect = $("petColor");
    colorSelect.value = pet.avatarColor || PET_DEFAULT_COLOR;
    if (colorSelect.value !== (pet.avatarColor || PET_DEFAULT_COLOR)) colorSelect.value = PET_DEFAULT_COLOR;
    openModal("petModal", opener);
    loadTutorSuggestions();
  }

  async function openViewPet(petId, opener) {
    const pet = state.pets.find((p) => p.id === Number(petId));
    if (!pet) return;
    const appts = await apiFetch(`/api/appointments/pet/${pet.id}`);
    const e = escapeHtml;
    $("petDetailTitle").textContent = `Ficha • ${pet.name}`;
    $("petDetailBody").innerHTML = `
      <div class="pet-sections">
        <div class="pet-section-box">
          <div class="pet-section-label"><i data-lucide="paw-print"></i> Dados Gerais</div>
          <div class="pet-section-text">
            <strong>Espécie / Raça:</strong> ${e(pet.speciesLabel)}${pet.breed ? ` (${e(pet.breed)})` : ""}<br>
            <strong>Idade / Peso / Sexo:</strong> ${e(pet.ageText || "—")} • ${pet.weightKg ? pet.weightKg + " kg" : "—"} • ${e(pet.sex || "—")}${pet.neutered ? " (Castrado)" : ""}<br>
            <strong>Valor padrão da visita:</strong> ${pet.defaultPrice != null ? formatMoney(pet.defaultPrice) : "Não definido"}
          </div>
        </div>

        <div class="pet-section-box">
          <div class="pet-section-label"><i data-lucide="user-round"></i> Tutor e Contatos</div>
          <div class="pet-section-text">
            <strong>Tutor:</strong> ${e(pet.tutorName)} • ${e(pet.tutorPhone)}<br>
            <strong>Emergência:</strong> ${e(pet.emergencyContact || "Não informado")}<br>
            <strong>Veterinário:</strong> ${e(pet.vetInfo || "Não informado")}
          </div>
        </div>

        <div class="pet-section-box">
          <div class="pet-section-label"><i data-lucide="map-pin"></i> Endereço e Acesso</div>
          <div class="pet-section-text">
            <strong>Região:</strong> ${e(pet.region)}<br>
            <strong>Endereço:</strong> ${e(pet.pickupAddress)}${pet.addressComplement ? ` — ${e(pet.addressComplement)}` : ""}<br>
            <strong>Como entrar:</strong> ${e(pet.accessNotes || "Não informado")}
          </div>
        </div>

        <div class="pet-section-box">
          <div class="pet-section-label"><i data-lucide="heart-pulse"></i> Cuidados e Rotina</div>
          <div class="pet-section-text">
            <strong>Alimentação e Água:</strong> ${e(pet.feedingNotes || "Não informado")}<br>
            <strong>Passeios e Brincadeiras:</strong> ${e(pet.walkNotes || "Não informado")}<br>
            <strong>Temperamento e Carinho:</strong> ${e(pet.personalityNotes || "Não informado")}<br>
            <strong>Vacinas:</strong> ${e(pet.vaccineNotes || "Não informado")}
          </div>
        </div>

        ${pet.medications ? `
          <div class="pet-section-box pet-section-box--alert">
            <div class="pet-section-label"><i data-lucide="alert-circle"></i> Medicações / Alergias</div>
            <div class="pet-section-text">${e(pet.medications)}</div>
          </div>` : ""}
      </div>

      <h4 class="form-section-title" style="margin: 18px 0 10px;">
        <i data-lucide="calendar-days"></i> Dias Agendados (${appts.length})
      </h4>
      <div class="agenda-list">
        ${appts.length === 0
          ? emptyState("calendar-x", "Nenhum agendamento registrado", 'Use o botão "Agendar Cuidado" no card do pet para marcar um dia.')
          : appts.map((a) => `
            <div class="agenda-item service-${a.serviceType}">
              <div class="agenda-top">
                <div>
                  <strong>${formatBrDate(a.serviceDate)}</strong> às ${hm(a.startTime)}
                  <div class="agenda-meta">${e(a.serviceTypeLabel)}</div>
                </div>
                <span class="badge badge-${a.status}">${e(a.statusLabel)}</span>
              </div>
              ${a.notes ? `<div class="agenda-notes"><i data-lucide="file-text"></i><span>${e(a.notes)}</span></div>` : ""}
            </div>`).join("")}
      </div>`;
    openModal("petDetailModal", opener);
  }

  async function deletePet(petId) {
    const pet = state.pets.find((p) => p.id === Number(petId));
    const ok = await confirmDialog(
      `Remover "${pet?.name || "este pet"}" da lista ativa? As visitas dele deixam de aparecer na agenda.`,
      { title: "Remover pet", okLabel: "Remover", danger: true }
    );
    if (!ok) return;
    await apiFetch(`/api/pets/${petId}`, { method: "DELETE" });
    toast("Pet removido da lista ativa.");
    await Promise.all([loadPets(), loadSchedule()]);
  }

  // --------------------------------------------------------- agendamentos

  let priceTouched = false;

  function syncRecurrenceVisibility() {
    $("repeatFields").hidden = !$("apptRepeat").checked;
  }

  function prefillPriceFromPet() {
    if (priceTouched) return;
    const pet = state.pets.find((p) => p.id === Number($("apptPetId").value));
    $("apptPrice").value = pet && pet.defaultPrice != null ? pet.defaultPrice : "";
  }

  function openNewAppointment(petId = null, dateIso = null, opener) {
    if (state.pets.length === 0) {
      toast("Cadastre pelo menos um pet antes de criar um agendamento.", "error");
      openNewPet(opener);
      return;
    }
    $("appointmentForm").reset();
    $("appointmentId").value = "";
    $("appointmentModalTitle").textContent = "Novo Agendamento";
    $("apptDate").value = dateIso || state.selectedDate;
    $("apptStartTime").value = "09:00";
    $("apptStatus").value = "AGENDADO";
    $("apptPayment").value = "PENDENTE";
    if (petId) $("apptPetId").value = String(petId);
    $("recurrenceBox").hidden = false;
    $("apptRepeat").checked = false;
    syncRecurrenceVisibility();
    priceTouched = false;
    prefillPriceFromPet();
    openModal("appointmentModal", opener);
  }

  function openEditAppointment(apptId, opener) {
    const appt = findAppointment(apptId);
    if (!appt) return;
    $("appointmentForm").reset();
    $("appointmentModalTitle").textContent = "Editar Agendamento";
    $("appointmentId").value = appt.id;
    $("apptPetId").value = String(appt.petId);
    $("apptDate").value = appt.serviceDate;
    $("apptServiceType").value = appt.serviceType;
    $("apptStartTime").value = hm(appt.startTime);
    $("apptEndTime").value = appt.endTime ? hm(appt.endTime) : "";
    $("apptStatus").value = appt.status;
    $("apptPayment").value = appt.paymentStatus || "PENDENTE";
    $("apptPrice").value = appt.price ?? "";
    $("apptNotes").value = appt.notes || "";
    $("apptReport").value = appt.reportNotes || "";
    $("recurrenceBox").hidden = true; // recorrência só na criação
    $("apptRepeat").checked = false;
    syncRecurrenceVisibility();
    priceTouched = true;
    openModal("appointmentModal", opener);
  }

  async function saveAppointment(allowConflict = false) {
    const id = $("appointmentId").value;
    const existing = id ? findAppointment(id) : null;
    const repeat = !id && $("apptRepeat").checked;
    const priceRaw = $("apptPrice").value;

    const payload = {
      petId: Number($("apptPetId").value),
      serviceDate: $("apptDate").value,
      startTime: $("apptStartTime").value,
      endTime: $("apptEndTime").value || null,
      serviceType: $("apptServiceType").value,
      status: $("apptStatus").value,
      checklistFed: existing ? existing.checklistFed : false,
      checklistWalked: existing ? existing.checklistWalked : false,
      checklistAffection: existing ? existing.checklistAffection : false,
      notes: $("apptNotes").value,
      reportNotes: $("apptReport").value,
      price: priceRaw === "" ? null : Number(priceRaw),
      paymentStatus: $("apptPayment").value,
      allowConflict
    };

    if (repeat) {
      const weekdays = [...document.querySelectorAll('input[name="repeatWeekday"]:checked')].map((c) => c.value);
      const until = $("apptRepeatUntil").value;
      if (!until) {
        toast('Informe até quando a visita se repete ("Repetir até").', "error");
        $("apptRepeatUntil").focus();
        return;
      }
      payload.repeatWeekdays = weekdays;
      payload.repeatUntil = until;
    }

    try {
      await apiFetch(id ? `/api/appointments/${id}` : "/api/appointments", {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(payload)
      });
    } catch (err) {
      if (err.status === 409 && !allowConflict) {
        const proceed = await confirmDialog(`${err.message} Agendar mesmo assim?`, {
          title: "Conflito de horário",
          okLabel: "Agendar mesmo assim"
        });
        if (proceed) return saveAppointment(true);
        return;
      }
      throw err;
    }

    toast(repeat ? "Agenda recorrente criada!" : id ? "Agendamento atualizado!" : "Cuidado agendado com sucesso!");
    state.selectedDate = payload.serviceDate;
    const [y, m] = payload.serviceDate.split("-").map(Number);
    state.currentMonth = new Date(y, m - 1, 1);
    closeModal("appointmentModal");
    await loadSchedule();
  }

  async function patchAppointment(id, body, successMessage) {
    const updated = await apiFetch(`/api/appointments/${id}/status`, { method: "PATCH", body: JSON.stringify(body) });
    replaceAppointment(updated);
    renderScheduleKeepingFocus();
    if (successMessage) toast(successMessage);
    loadFinance().catch(reportError);
    return updated;
  }

  async function deleteAppointment(id) {
    const appt = findAppointment(id);
    let scope = "single";
    if (appt && appt.seriesId) {
      const choice = await choiceDialog(
        "Excluir visita recorrente",
        `A visita de ${appt.petName} em ${formatBrDate(appt.serviceDate)} faz parte de uma série. O que você quer excluir?`,
        [
          { value: null, label: "Cancelar", variant: "secondary" },
          { value: "single", label: "Só este dia", variant: "secondary" },
          { value: "series", label: "Este e os próximos", variant: "danger" }
        ]
      );
      if (!choice) return;
      scope = choice;
    } else {
      const ok = await confirmDialog("Excluir este agendamento? Essa ação não pode ser desfeita.", {
        title: "Excluir agendamento", okLabel: "Excluir", danger: true
      });
      if (!ok) return;
    }
    await apiFetch(`/api/appointments/${id}?scope=${scope}`, { method: "DELETE" });
    toast(scope === "series" ? "Visitas da série excluídas." : "Agendamento excluído.");
    await loadSchedule();
  }

  // ----------------------------------------------------------------- eventos

  document.addEventListener("click", (event) => {
    const el = event.target.closest("[data-action]");
    if (!el || !el.closest(".card-menu-wrapper")) {
      if (!event.target.closest(".card-menu-wrapper")) closeAllMenus();
    }
    if (!el || el.matches('input[type="checkbox"]')) return;

    const { action, id } = el.dataset;
    if (action === "toggle-menu") {
      toggleMenu(el);
      return;
    }
    const inMenu = !!el.closest(".card-menu-dropdown");
    const opener = inMenu ? el.closest(".card-menu-wrapper").querySelector('[data-action="toggle-menu"]') : el;
    if (inMenu) closeAllMenus();

    run(async () => {
      switch (action) {
        case "reload": return loadAll();
        case "new-pet": return openNewPet(el);
        case "clear-filters": return clearPetFilters();
        case "schedule-selected-day": return openNewAppointment(null, state.selectedDate, el);
        case "schedule-pet": return openNewAppointment(id, state.selectedDate, el);
        case "view-pet": return openViewPet(id, opener);
        case "edit-pet": return openEditPet(id, opener);
        case "delete-pet": return deletePet(id);
        case "edit-appt": return openEditAppointment(id, opener);
        case "delete-appt": return deleteAppointment(id);
        case "start-appt": return patchAppointment(id, { status: "EM_ANDAMENTO" }, "Visita iniciada.");
        case "finish-appt": return patchAppointment(id, { status: "CONCLUIDO" }, "Cuidado marcado como concluído! 🐾");
        case "cancel-appt": {
          const ok = await confirmDialog("Cancelar esta visita? Ela sai da conta do mês, mas continua no histórico.", {
            title: "Cancelar visita", okLabel: "Cancelar visita", danger: true
          });
          return ok ? patchAppointment(id, { status: "CANCELADO" }, "Visita cancelada.") : undefined;
        }
        case "toggle-paid": {
          const appt = findAppointment(id);
          const next = appt && appt.paymentStatus === "PAGO" ? "PENDENTE" : "PAGO";
          return patchAppointment(id, { paymentStatus: next }, next === "PAGO" ? "Marcado como pago." : "Marcado como pendente.");
        }
        default: return undefined;
      }
    });
  });

  document.addEventListener("change", (event) => {
    const box = event.target;
    if (!box.matches || !box.matches('[data-action="toggle-check"]')) return;
    run(async () => {
      try {
        await patchAppointment(box.dataset.id, { [box.dataset.field]: box.checked });
      } catch (err) {
        box.checked = !box.checked; // desfaz a marcação na tela se o servidor recusou
        throw err;
      }
    });
  });

  $("btnOpenNewPet").addEventListener("click", (e) => openNewPet(e.currentTarget));
  $("btnOpenNewAppointment").addEventListener("click", (e) => openNewAppointment(null, state.selectedDate, e.currentTarget));
  $("btnAddOnSelectedDay").addEventListener("click", (e) => openNewAppointment(null, state.selectedDate, e.currentTarget));
  $("btnAddToday").addEventListener("click", (e) => openNewAppointment(null, todayIso(), e.currentTarget));

  async function changeMonth(date, selected) {
    state.currentMonth = date;
    if (selected) state.selectedDate = selected;
    renderCalendar();
    await Promise.all([loadMonth(), loadFinance()]);
    refreshIcons();
  }

  $("btnPrevMonth").addEventListener("click", () => run(() =>
    changeMonth(new Date(state.currentMonth.getFullYear(), state.currentMonth.getMonth() - 1, 1))));
  $("btnNextMonth").addEventListener("click", () => run(() =>
    changeMonth(new Date(state.currentMonth.getFullYear(), state.currentMonth.getMonth() + 1, 1))));
  $("btnToday").addEventListener("click", () => run(() =>
    changeMonth(startOfMonth(new Date()), todayIso())));

  // Calendário: seleção de dia e navegação por setas
  $("calendarGrid").addEventListener("click", (event) => {
    const cell = event.target.closest(".calendar-day[data-date]");
    if (!cell) return;
    state.selectedDate = cell.dataset.date;
    markSelectedDay();
    renderDayAgenda();
  });

  $("calendarGrid").addEventListener("keydown", (event) => {
    const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    const cells = [...document.querySelectorAll("#calendarGrid .calendar-day[data-date]")];
    const current = cells.indexOf(document.activeElement);
    if (current === -1) return;
    let target = null;
    if (event.key in steps) target = current + steps[event.key];
    else if (event.key === "Home") target = 0;
    else if (event.key === "End") target = cells.length - 1;
    if (target === null) return;
    event.preventDefault();
    target = Math.max(0, Math.min(cells.length - 1, target));
    cells.forEach((c) => { c.tabIndex = -1; });
    cells[target].tabIndex = 0;
    cells[target].focus();
  });

  // Busca (com debounce) e filtro por região
  function setRegion(region) {
    document.querySelectorAll("#regionPills .pill-filter").forEach((b) => {
      const active = b.dataset.region === region;
      b.classList.toggle("active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    state.selectedRegion = region;
  }

  async function clearPetFilters() {
    state.searchQuery = "";
    $("petSearchInput").value = "";
    setRegion("TODAS");
    await loadPets();
  }

  let searchTimer = null;
  $("petSearchInput").addEventListener("input", (event) => {
    state.searchQuery = event.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => run(loadPets), 250);
  });

  document.querySelectorAll("#regionPills .pill-filter").forEach((btn) => {
    btn.addEventListener("click", () => {
      setRegion(btn.dataset.region);
      run(loadPets);
    });
  });

  // Formulário de pet
  $("petTutorName").addEventListener("change", (event) => {
    const known = state.tutors && state.tutors.get(event.target.value);
    if (known) {
      if (!$("petTutorPhone").value) $("petTutorPhone").value = known.tutorPhone || "";
      if (!$("petEmergency").value) $("petEmergency").value = known.emergencyContact || "";
    }
  });

  $("petForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const submit = $("btnSavePet");
    run(() => withBusy(submit, async () => {
      const id = $("petId").value;
      const weightRaw = $("petWeight").value;
      const priceRaw = $("petDefaultPrice").value;
      const payload = {
        name: $("petName").value,
        species: $("petSpecies").value,
        breed: $("petBreed").value,
        ageText: $("petAge").value,
        weightKg: weightRaw ? Number(weightRaw) : null,
        sex: $("petSex").value,
        neutered: $("petNeutered").checked,
        tutorName: $("petTutorName").value,
        tutorPhone: $("petTutorPhone").value,
        emergencyContact: $("petEmergency").value,
        region: $("petRegion").value,
        pickupAddress: $("petAddress").value,
        addressComplement: $("petComplement").value,
        accessNotes: $("petAccessNotes").value,
        feedingNotes: $("petFeeding").value,
        walkNotes: $("petWalk").value,
        medications: $("petMedications").value,
        personalityNotes: $("petPersonality").value,
        vetInfo: $("petVetInfo").value,
        vaccineNotes: $("petVaccines").value,
        defaultPrice: priceRaw === "" ? null : Number(priceRaw),
        avatarColor: $("petColor").value
      };
      await apiFetch(id ? `/api/pets/${id}` : "/api/pets", {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(payload)
      });
      toast(id ? "Cadastro do pet atualizado!" : "Pet cadastrado com sucesso!");
      closeModal("petModal");
      await Promise.all([loadPets(), loadSchedule()]);
    }));
  });

  // Formulário de agendamento
  $("apptRepeat").addEventListener("change", syncRecurrenceVisibility);
  $("apptPetId").addEventListener("change", prefillPriceFromPet);
  $("apptPrice").addEventListener("input", () => { priceTouched = true; });

  $("appointmentForm").addEventListener("submit", (event) => {
    event.preventDefault();
    run(() => withBusy($("btnSaveAppointment"), () => saveAppointment(false)));
  });

  // Ao voltar para a aba (ex.: celular desbloqueado), atualiza se o dia mudou ou passou tempo
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    const dayChanged = state.loadedToday !== todayIso();
    if (dayChanged || Date.now() - state.lastLoadedAt > 5 * 60 * 1000) run(loadSchedule);
  });

  run(loadAll);
})();
