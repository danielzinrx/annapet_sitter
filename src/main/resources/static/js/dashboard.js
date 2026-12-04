(() => {
  const csrfToken = document.querySelector('meta[name="_csrf"]')?.content;
  const csrfHeader = document.querySelector('meta[name="_csrf_header"]')?.content;

  const state = {
    pets: [],
    appointments: [],
    currentMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    selectedDate: toIsoDate(new Date()),
    selectedRegion: "TODAS",
    searchQuery: "",
    openMenuPetId: null
  };

  const monthNames = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
  ];

  const serviceIconMap = {
    PASSEIO: "footprints",
    VISITA_PERSONALIZADA: "home",
    ALIMENTACAO: "utensils",
    CARINHO_COMPANHIA: "heart",
    MEDICACAO: "pill"
  };

  const calendarGrid = document.getElementById("calendarGrid");
  const calendarMonthLabel = document.getElementById("calendarMonthLabel");
  const dayAgendaList = document.getElementById("dayAgendaList");
  const selectedDateLabel = document.getElementById("selectedDateLabel");
  const selectedDateSub = document.getElementById("selectedDateSub");
  const petsGrid = document.getElementById("petsGrid");
  const toastContainer = document.getElementById("toastContainer");

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons();
    }
  }

  function toIsoDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function formatBrDate(isoDate) {
    const [y, m, d] = isoDate.split("-");
    return `${d}/${m}/${y}`;
  }

  function formatWeekdayDate(isoDate) {
    const [y, m, d] = isoDate.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    const weekday = date.toLocaleDateString("pt-BR", { weekday: "long" });
    return `${weekday.charAt(0).toUpperCase() + weekday.slice(1)}, ${formatBrDate(isoDate)}`;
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

  function showToast(message, type = "success") {
    if (!toastContainer) return;
    const toast = document.createElement("div");
    toast.className = `toast toast--${type}`;
    const iconName = type === "success" ? "check-circle-2" : "alert-circle";
    const iconColor = type === "success" ? "var(--sage-600)" : "var(--terracotta-600)";
    toast.innerHTML = `
      <i data-lucide="${iconName}" style="width:16px;height:16px;color:${iconColor};flex-shrink:0;"></i>
      <span>${escapeHtml(message)}</span>
    `;
    toastContainer.appendChild(toast);
    refreshIcons();
    setTimeout(() => {
      toast.remove();
    }, 3600);
  }

  function setButtonLoading(button, isLoading, loadingText = "Salvando...") {
    if (!button) return;
    if (isLoading) {
      button.dataset.originalHtml = button.innerHTML;
      button.disabled = true;
      button.textContent = loadingText;
    } else {
      button.disabled = false;
      if (button.dataset.originalHtml) {
        button.innerHTML = button.dataset.originalHtml;
        delete button.dataset.originalHtml;
        refreshIcons();
      }
    }
  }

  async function apiFetch(url, options = {}) {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    if (csrfToken && csrfHeader && options.method && options.method !== "GET") {
      headers[csrfHeader] = csrfToken;
    }
    const response = await fetch(url, { ...options, headers });
    if (!response.ok) {
      let msg = "Não foi possível concluir a operação.";
      try {
        const err = await response.json();
        if (err.message) msg = err.message;
      } catch (_) {}
      throw new Error(msg);
    }
    if (response.status === 204) return null;
    return response.json();
  }

  async function loadPets() {
    const params = new URLSearchParams();
    if (state.selectedRegion && state.selectedRegion !== "TODAS") {
      params.set("region", state.selectedRegion);
    }
    if (state.searchQuery.trim()) {
      params.set("q", state.searchQuery.trim());
    }
    const query = params.toString();
    state.pets = await apiFetch(`/api/pets${query ? `?${query}` : ""}`);
    renderPets();
    populatePetSelect();
    updateStats();
  }

  async function loadAppointments() {
    const year = state.currentMonth.getFullYear();
    const month = state.currentMonth.getMonth() + 1;
    state.appointments = await apiFetch(`/api/appointments?year=${year}&month=${month}`);
    renderCalendar();
    renderDayAgenda();
    updateStats();
  }

  function updateStats() {
    document.getElementById("statTotalPets").textContent = state.pets.length;
    document.getElementById("statMonthAppointments").textContent = state.appointments.length;
    const todayIso = toIsoDate(new Date());
    const todayCount = state.appointments.filter(a => a.serviceDate === todayIso && a.status !== "CANCELADO").length;
    const doneCount = state.appointments.filter(a => a.status === "CONCLUIDO").length;
    document.getElementById("statTodayAppointments").textContent = todayCount;
    document.getElementById("statDoneAppointments").textContent = doneCount;
  }

  function renderCalendar() {
    const year = state.currentMonth.getFullYear();
    const month = state.currentMonth.getMonth();
    calendarMonthLabel.textContent = `${monthNames[month]} ${year}`;

    const firstDay = new Date(year, month, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayIso = toIsoDate(new Date());

    const byDate = new Map();
    for (const appt of state.appointments) {
      if (!byDate.has(appt.serviceDate)) byDate.set(appt.serviceDate, []);
      byDate.get(appt.serviceDate).push(appt);
    }

    calendarGrid.innerHTML = "";

    for (let i = 0; i < startWeekday; i++) {
      const emptyCell = document.createElement("div");
      emptyCell.className = "calendar-day is-outside";
      calendarGrid.appendChild(emptyCell);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const dayAppts = byDate.get(iso) || [];

      const cell = document.createElement("div");
      cell.className = "calendar-day";
      if (iso === todayIso) cell.classList.add("is-today");
      if (iso === state.selectedDate) cell.classList.add("is-selected");

      const header = document.createElement("div");
      header.className = "day-header";

      const num = document.createElement("span");
      num.className = "day-number";
      num.textContent = day;
      header.appendChild(num);

      if (dayAppts.length > 0) {
        const count = document.createElement("span");
        count.className = "day-count";
        count.textContent = `${dayAppts.length}`;
        header.appendChild(count);
      }
      cell.appendChild(header);

      dayAppts.slice(0, 2).forEach(appt => {
        const chip = document.createElement("div");
        chip.className = `day-chip service-${appt.serviceType} status-${appt.status}`;
        chip.textContent = `${appt.startTime.slice(0, 5)} ${appt.petName}`;
        chip.title = `${appt.petName} — ${appt.serviceTypeLabel} (${appt.statusLabel})`;
        cell.appendChild(chip);
      });

      if (dayAppts.length > 2) {
        const more = document.createElement("div");
        more.className = "day-more";
        more.textContent = `+${dayAppts.length - 2} outro(s)`;
        cell.appendChild(more);
      }

      cell.addEventListener("click", () => {
        state.selectedDate = iso;
        renderCalendar();
        renderDayAgenda();
      });

      calendarGrid.appendChild(cell);
    }
  }

  function renderDayAgenda() {
    selectedDateLabel.textContent = formatWeekdayDate(state.selectedDate);
    const dayAppts = state.appointments.filter(a => a.serviceDate === state.selectedDate);
    selectedDateSub.textContent = dayAppts.length === 0
      ? "Sem atendimentos programados"
      : `${dayAppts.length} cuidado(s) programado(s)`;

    if (dayAppts.length === 0) {
      dayAgendaList.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon"><i data-lucide="calendar-check"></i></div>
          <div class="empty-state-title">Agenda livre neste dia</div>
          <div class="empty-state-desc">Nenhum passeio ou visita marcada para ${formatBrDate(state.selectedDate)}.</div>
          <button type="button" class="btn btn-secondary btn-sm" onclick="window.annaPanel.scheduleOnSelectedDay()">
            <i data-lucide="plus"></i>
            <span>Agendar neste dia</span>
          </button>
        </div>
      `;
      refreshIcons();
      return;
    }

    dayAgendaList.innerHTML = dayAppts.map(appt => {
      const iconName = serviceIconMap[appt.serviceType] || "paw-print";
      const mapsQuery = encodeURIComponent(`${appt.pickupAddress}, ${appt.petRegion}, Brasília - DF`);

      return `
        <article class="agenda-item service-${appt.serviceType}">
          <div class="agenda-top">
            <div style="min-width: 0;">
              <div class="agenda-pet-name">${escapeHtml(appt.petName)}</div>
              <div class="agenda-meta">
                <i data-lucide="clock"></i>
                <span>${appt.startTime.slice(0, 5)}${appt.endTime ? " – " + appt.endTime.slice(0, 5) : ""}</span>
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
            <span>${escapeHtml(appt.petRegion)} — ${escapeHtml(appt.pickupAddress)}</span>
          </div>

          <div class="checklist-row">
            <label class="check-pill ${appt.checklistFed ? "is-checked" : ""}">
              <input type="checkbox" ${appt.checklistFed ? "checked" : ""} onchange="window.annaPanel.toggleCheck(${appt.id}, 'checklistFed', this.checked)">
              <span>Ração/Água</span>
            </label>
            <label class="check-pill ${appt.checklistWalked ? "is-checked" : ""}">
              <input type="checkbox" ${appt.checklistWalked ? "checked" : ""} onchange="window.annaPanel.toggleCheck(${appt.id}, 'checklistWalked', this.checked)">
              <span>Passeio</span>
            </label>
            <label class="check-pill ${appt.checklistAffection ? "is-checked" : ""}">
              <input type="checkbox" ${appt.checklistAffection ? "checked" : ""} onchange="window.annaPanel.toggleCheck(${appt.id}, 'checklistAffection', this.checked)">
              <span>Carinho</span>
            </label>
          </div>

          ${appt.notes ? `
            <div class="agenda-notes">
              <i data-lucide="file-text"></i>
              <span>${escapeHtml(appt.notes)}</span>
            </div>
          ` : ""}

          <div class="agenda-actions">
            <div class="agenda-actions-group">
              ${appt.status !== "CONCLUIDO" ? `
                <button type="button" class="btn btn-sage btn-sm" onclick="window.annaPanel.markStatus(${appt.id}, 'CONCLUIDO')">
                  <i data-lucide="check"></i>
                  <span>Concluir</span>
                </button>
              ` : ""}
              <a class="btn btn-ghost btn-sm btn-icon" href="https://www.google.com/maps/search/?api=1&query=${mapsQuery}" target="_blank" rel="noopener" title="Abrir endereço no Mapa">
                <i data-lucide="navigation"></i>
              </a>
            </div>
            <div class="agenda-actions-group">
              <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="window.annaPanel.editAppointment(${appt.id})" title="Editar agendamento">
                <i data-lucide="pencil"></i>
              </button>
              <button type="button" class="btn btn-ghost btn-sm btn-icon" style="color: var(--terracotta-600);" onclick="window.annaPanel.deleteAppointment(${appt.id})" title="Excluir agendamento">
                <i data-lucide="trash-2"></i>
              </button>
            </div>
          </div>
        </article>
      `;
    }).join("");

    refreshIcons();
  }

  function renderPets() {
    if (state.pets.length === 0) {
      const hasFilter = state.searchQuery.trim() || state.selectedRegion !== "TODAS";
      petsGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <div class="empty-state-icon"><i data-lucide="${hasFilter ? "search-x" : "paw-print"}"></i></div>
          <div class="empty-state-title">${hasFilter ? "Nenhum pet encontrado para este filtro" : "Nenhum pet cadastrado ainda"}</div>
          <div class="empty-state-desc">
            ${hasFilter
              ? "Tente buscar por outro termo ou limpe o filtro de região para ver todos os pets."
              : "Cadastre o primeiro pet usando o botão '+ Cadastrar Pet' no topo da tela."}
          </div>
          ${hasFilter
            ? `<button type="button" class="btn btn-secondary btn-sm" onclick="window.annaPanel.clearPetFilters()">Limpar filtros</button>`
            : `<button type="button" class="btn btn-primary btn-sm" onclick="window.annaPanel.openNewPet()"><i data-lucide="plus"></i><span>Cadastrar primeiro pet</span></button>`}
        </div>
      `;
      refreshIcons();
      return;
    }

    petsGrid.innerHTML = state.pets.map(pet => {
      const initials = pet.name ? pet.name.charAt(0).toUpperCase() : "P";
      const mapsQuery = encodeURIComponent(`${pet.pickupAddress}, ${pet.region}, Brasília - DF`);
      const whatsappDigits = (pet.tutorPhone || "").replace(/\D/g, "");
      const whatsappLink = whatsappDigits ? `https://wa.me/55${whatsappDigits}` : null;
      const detailsParts = [pet.speciesLabel, pet.breed, pet.ageText, pet.weightKg ? `${pet.weightKg} kg` : null].filter(Boolean);
      const isMenuOpen = state.openMenuPetId === pet.id;

      return `
        <article class="pet-card">
          <div class="pet-card-top">
            <div class="pet-identity">
              <div class="pet-avatar" style="background-color: ${escapeHtml(pet.avatarColor || "#8C5A35")};">
                ${escapeHtml(initials)}
              </div>
              <div style="min-width: 0;">
                <h3 class="pet-name">${escapeHtml(pet.name)}</h3>
                <div class="pet-meta-row">
                  <span>${escapeHtml(detailsParts.join(" • "))}</span>
                </div>
                <div style="margin-top: 4px;">
                  <span class="region-tag">
                    <i data-lucide="map-pin"></i>
                    <span>${escapeHtml(pet.region)}</span>
                  </span>
                </div>
              </div>
            </div>

            <div class="card-menu-wrapper">
              <button type="button" class="btn btn-ghost btn-sm btn-icon"
                      aria-label="Mais opções para ${escapeHtml(pet.name)}"
                      aria-expanded="${isMenuOpen}"
                      onclick="window.annaPanel.togglePetMenu(${pet.id}, event)">
                <i data-lucide="more-vertical"></i>
              </button>
              <div class="card-menu-dropdown ${isMenuOpen ? "open" : ""}" data-pet-menu="${pet.id}">
                <button type="button" class="menu-item" onclick="window.annaPanel.viewPet(${pet.id})">
                  <i data-lucide="file-text"></i>
                  <span>Ver ficha completa</span>
                </button>
                <button type="button" class="menu-item" onclick="window.annaPanel.editPet(${pet.id})">
                  <i data-lucide="pencil"></i>
                  <span>Editar cadastro</span>
                </button>
                <a class="menu-item" href="https://www.google.com/maps/search/?api=1&query=${mapsQuery}" target="_blank" rel="noopener">
                  <i data-lucide="navigation"></i>
                  <span>Abrir endereço no Mapa</span>
                </a>
                ${whatsappLink ? `
                  <a class="menu-item" href="${whatsappLink}" target="_blank" rel="noopener">
                    <i data-lucide="message-circle"></i>
                    <span>WhatsApp do tutor</span>
                  </a>
                ` : ""}
                <div class="menu-divider"></div>
                <button type="button" class="menu-item menu-item--danger" onclick="window.annaPanel.deletePet(${pet.id})">
                  <i data-lucide="trash-2"></i>
                  <span>Remover pet</span>
                </button>
              </div>
            </div>
          </div>

          <div class="pet-sections">
            <div class="pet-section-box">
              <div class="pet-section-label">
                <i data-lucide="home"></i>
                <span>Endereço e Acesso</span>
              </div>
              <div class="pet-section-text">
                ${escapeHtml(pet.pickupAddress)}${pet.addressComplement ? ` — ${escapeHtml(pet.addressComplement)}` : ""}
              </div>
              ${pet.accessNotes ? `<div class="pet-section-sub">Acesso: ${escapeHtml(pet.accessNotes)}</div>` : ""}
            </div>

            <div class="pet-section-box">
              <div class="pet-section-label">
                <i data-lucide="user"></i>
                <span>Tutor</span>
              </div>
              <div class="pet-section-text">${escapeHtml(pet.tutorName)} • ${escapeHtml(pet.tutorPhone)}</div>
            </div>

            ${(pet.feedingNotes || pet.walkNotes) ? `
              <div class="pet-section-box">
                <div class="pet-section-label">
                  <i data-lucide="utensils"></i>
                  <span>Alimentação e Rotina</span>
                </div>
                ${pet.feedingNotes ? `<div class="pet-section-text">${escapeHtml(pet.feedingNotes)}</div>` : ""}
                ${pet.walkNotes ? `<div class="pet-section-sub">Passeio: ${escapeHtml(pet.walkNotes)}</div>` : ""}
              </div>
            ` : ""}

            ${pet.medications ? `
              <div class="pet-section-box pet-section-box--alert">
                <div class="pet-section-label">
                  <i data-lucide="alert-circle"></i>
                  <span>Medicação / Alerta</span>
                </div>
                <div class="pet-section-text">${escapeHtml(pet.medications)}</div>
              </div>
            ` : ""}
          </div>

          <div class="pet-card-footer">
            <button type="button" class="btn btn-primary btn-sm" onclick="window.annaPanel.scheduleForPet(${pet.id})">
              <i data-lucide="calendar-plus"></i>
              <span>Agendar Cuidado</span>
            </button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="window.annaPanel.viewPet(${pet.id})">
              <i data-lucide="eye"></i>
              <span>Ficha</span>
            </button>
          </div>
        </article>
      `;
    }).join("");

    refreshIcons();
  }

  function populatePetSelect() {
    const select = document.getElementById("apptPetId");
    if (!select) return;
    if (state.pets.length === 0) {
      select.innerHTML = `<option value="">Cadastre um pet primeiro</option>`;
      return;
    }
    select.innerHTML = state.pets
      .map(p => `<option value="${p.id}">${escapeHtml(p.name)} (${escapeHtml(p.region)})</option>`)
      .join("");
  }

  function openModal(id) {
    document.getElementById(id).classList.add("open");
    refreshIcons();
  }

  function closeModal(id) {
    document.getElementById(id).classList.remove("open");
  }

  function closeAllPetMenus() {
    if (state.openMenuPetId !== null) {
      state.openMenuPetId = null;
      document.querySelectorAll(".card-menu-dropdown.open").forEach(el => el.classList.remove("open"));
    }
  }

  function resetPetForm() {
    document.getElementById("petForm").reset();
    document.getElementById("petId").value = "";
    document.getElementById("petModalTitle").textContent = "Cadastrar Novo Pet";
  }

  function openEditPet(petId) {
    closeAllPetMenus();
    const pet = state.pets.find(p => p.id === petId);
    if (!pet) return;
    document.getElementById("petModalTitle").textContent = `Editar Pet • ${pet.name}`;
    document.getElementById("petId").value = pet.id;
    document.getElementById("petName").value = pet.name || "";
    document.getElementById("petSpecies").value = pet.species || "CACHORRO";
    document.getElementById("petBreed").value = pet.breed || "";
    document.getElementById("petAge").value = pet.ageText || "";
    document.getElementById("petWeight").value = pet.weightKg ?? "";
    document.getElementById("petSex").value = pet.sex || "";
    document.getElementById("petNeutered").checked = !!pet.neutered;
    document.getElementById("petTutorName").value = pet.tutorName || "";
    document.getElementById("petTutorPhone").value = pet.tutorPhone || "";
    document.getElementById("petEmergency").value = pet.emergencyContact || "";
    document.getElementById("petRegion").value = pet.region || "Arniqueiras";
    document.getElementById("petAddress").value = pet.pickupAddress || "";
    document.getElementById("petComplement").value = pet.addressComplement || "";
    document.getElementById("petAccessNotes").value = pet.accessNotes || "";
    document.getElementById("petFeeding").value = pet.feedingNotes || "";
    document.getElementById("petWalk").value = pet.walkNotes || "";
    document.getElementById("petMedications").value = pet.medications || "";
    document.getElementById("petPersonality").value = pet.personalityNotes || "";
    document.getElementById("petVetInfo").value = pet.vetInfo || "";
    document.getElementById("petColor").value = pet.avatarColor || "#8C5A35";
    openModal("petModal");
  }

  async function openViewPet(petId) {
    closeAllPetMenus();
    const pet = state.pets.find(p => p.id === petId);
    if (!pet) return;
    try {
      const appts = await apiFetch(`/api/appointments/pet/${petId}`);
      document.getElementById("petDetailTitle").textContent = `Ficha • ${pet.name}`;
      document.getElementById("petDetailBody").innerHTML = `
        <div class="pet-sections">
          <div class="pet-section-box">
            <div class="pet-section-label"><i data-lucide="paw-print"></i> Dados Gerais</div>
            <div class="pet-section-text">
              <strong>Espécie / Raça:</strong> ${escapeHtml(pet.speciesLabel)}${pet.breed ? ` (${escapeHtml(pet.breed)})` : ""}<br>
              <strong>Idade / Peso / Sexo:</strong> ${escapeHtml(pet.ageText || "—")} • ${pet.weightKg ? pet.weightKg + " kg" : "—"} • ${escapeHtml(pet.sex || "—")}${pet.neutered ? " (Castrado)" : ""}
            </div>
          </div>

          <div class="pet-section-box">
            <div class="pet-section-label"><i data-lucide="user-round"></i> Tutor e Contatos</div>
            <div class="pet-section-text">
              <strong>Tutor:</strong> ${escapeHtml(pet.tutorName)} • ${escapeHtml(pet.tutorPhone)}<br>
              <strong>Emergência:</strong> ${escapeHtml(pet.emergencyContact || "Não informado")}<br>
              <strong>Veterinário:</strong> ${escapeHtml(pet.vetInfo || "Não informado")}
            </div>
          </div>

          <div class="pet-section-box">
            <div class="pet-section-label"><i data-lucide="map-pin"></i> Endereço e Acesso</div>
            <div class="pet-section-text">
              <strong>Região:</strong> ${escapeHtml(pet.region)}<br>
              <strong>Endereço:</strong> ${escapeHtml(pet.pickupAddress)}${pet.addressComplement ? ` — ${escapeHtml(pet.addressComplement)}` : ""}<br>
              <strong>Acesso:</strong> ${escapeHtml(pet.accessNotes || "Não informado")}
            </div>
          </div>

          <div class="pet-section-box">
            <div class="pet-section-label"><i data-lucide="heart-pulse"></i> Cuidados e Rotina</div>
            <div class="pet-section-text">
              <strong>Alimentação e Água:</strong> ${escapeHtml(pet.feedingNotes || "Não informado")}<br>
              <strong>Passeios e Brincadeiras:</strong> ${escapeHtml(pet.walkNotes || "Não informado")}<br>
              <strong>Temperamento e Carinho:</strong> ${escapeHtml(pet.personalityNotes || "Não informado")}
            </div>
          </div>

          ${pet.medications ? `
            <div class="pet-section-box pet-section-box--alert">
              <div class="pet-section-label"><i data-lucide="alert-circle"></i> Medicações / Alergias</div>
              <div class="pet-section-text">${escapeHtml(pet.medications)}</div>
            </div>
          ` : ""}
        </div>

        <h4 class="form-section-title" style="margin: 18px 0 10px;">
          <i data-lucide="calendar-days"></i> Dias Agendados (${appts.length})
        </h4>
        <div class="agenda-list">
          ${appts.length === 0
            ? `<div class="empty-state"><div class="empty-state-title">Nenhum agendamento registrado</div><div class="empty-state-desc">Use o botão "Agendar Cuidado" no card do pet para marcar um dia.</div></div>`
            : appts.map(a => `
              <div class="agenda-item service-${a.serviceType}">
                <div class="agenda-top">
                  <div>
                    <strong>${formatBrDate(a.serviceDate)}</strong> às ${a.startTime.slice(0, 5)}
                    <div class="agenda-meta">${escapeHtml(a.serviceTypeLabel)}</div>
                  </div>
                  <span class="badge badge-${a.status}">${escapeHtml(a.statusLabel)}</span>
                </div>
                ${a.notes ? `<div class="agenda-notes"><i data-lucide="file-text"></i><span>${escapeHtml(a.notes)}</span></div>` : ""}
              </div>
            `).join("")}
        </div>
      `;
      openModal("petDetailModal");
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function openNewAppointment(petId = null, dateIso = null) {
    if (state.pets.length === 0) {
      showToast("Cadastre pelo menos um pet antes de criar um agendamento.", "error");
      resetPetForm();
      openModal("petModal");
      return;
    }
    document.getElementById("appointmentForm").reset();
    document.getElementById("appointmentId").value = "";
    document.getElementById("appointmentModalTitle").textContent = "Novo Agendamento";
    document.getElementById("apptDate").value = dateIso || state.selectedDate;
    document.getElementById("apptStartTime").value = "09:00";
    document.getElementById("apptStatus").value = "AGENDADO";
    if (petId) document.getElementById("apptPetId").value = String(petId);
    openModal("appointmentModal");
  }

  function openEditAppointment(apptId) {
    const appt = state.appointments.find(a => a.id === apptId);
    if (!appt) return;
    document.getElementById("appointmentModalTitle").textContent = "Editar Agendamento";
    document.getElementById("appointmentId").value = appt.id;
    document.getElementById("apptPetId").value = String(appt.petId);
    document.getElementById("apptDate").value = appt.serviceDate;
    document.getElementById("apptServiceType").value = appt.serviceType;
    document.getElementById("apptStartTime").value = appt.startTime.slice(0, 5);
    document.getElementById("apptEndTime").value = appt.endTime ? appt.endTime.slice(0, 5) : "";
    document.getElementById("apptStatus").value = appt.status;
    document.getElementById("apptNotes").value = appt.notes || "";
    openModal("appointmentModal");
  }

  // Event listeners
  document.getElementById("btnOpenNewPet").addEventListener("click", () => {
    resetPetForm();
    openModal("petModal");
  });

  document.getElementById("btnOpenNewAppointment").addEventListener("click", () => openNewAppointment());
  document.getElementById("btnAddOnSelectedDay").addEventListener("click", () => openNewAppointment(null, state.selectedDate));

  document.getElementById("btnPrevMonth").addEventListener("click", async () => {
    state.currentMonth = new Date(state.currentMonth.getFullYear(), state.currentMonth.getMonth() - 1, 1);
    await loadAppointments();
  });

  document.getElementById("btnNextMonth").addEventListener("click", async () => {
    state.currentMonth = new Date(state.currentMonth.getFullYear(), state.currentMonth.getMonth() + 1, 1);
    await loadAppointments();
  });

  document.getElementById("btnToday").addEventListener("click", async () => {
    const now = new Date();
    state.currentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    state.selectedDate = toIsoDate(now);
    await loadAppointments();
  });

  document.getElementById("petSearchInput").addEventListener("input", async (e) => {
    state.searchQuery = e.target.value;
    await loadPets();
  });

  document.querySelectorAll("#regionPills .pill-filter").forEach(btn => {
    btn.addEventListener("click", async () => {
      document.querySelectorAll("#regionPills .pill-filter").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.selectedRegion = btn.dataset.region;
      await loadPets();
    });
  });

  document.querySelectorAll("[data-close-modal]").forEach(btn => {
    btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
  });

  document.querySelectorAll(".modal-backdrop").forEach(backdrop => {
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal(backdrop.id);
    });
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".card-menu-wrapper")) {
      closeAllPetMenus();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeAllPetMenus();
      document.querySelectorAll(".modal-backdrop.open").forEach(m => m.classList.remove("open"));
    }
  });

  document.getElementById("petForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById("btnSavePet");
    const id = document.getElementById("petId").value;
    const weightRaw = document.getElementById("petWeight").value;
    const payload = {
      name: document.getElementById("petName").value,
      species: document.getElementById("petSpecies").value,
      breed: document.getElementById("petBreed").value,
      ageText: document.getElementById("petAge").value,
      weightKg: weightRaw ? Number(weightRaw) : null,
      sex: document.getElementById("petSex").value,
      neutered: document.getElementById("petNeutered").checked,
      tutorName: document.getElementById("petTutorName").value,
      tutorPhone: document.getElementById("petTutorPhone").value,
      emergencyContact: document.getElementById("petEmergency").value,
      region: document.getElementById("petRegion").value,
      pickupAddress: document.getElementById("petAddress").value,
      addressComplement: document.getElementById("petComplement").value,
      accessNotes: document.getElementById("petAccessNotes").value,
      feedingNotes: document.getElementById("petFeeding").value,
      walkNotes: document.getElementById("petWalk").value,
      medications: document.getElementById("petMedications").value,
      personalityNotes: document.getElementById("petPersonality").value,
      vetInfo: document.getElementById("petVetInfo").value,
      avatarColor: document.getElementById("petColor").value
    };

    try {
      setButtonLoading(saveBtn, true);
      await apiFetch(id ? `/api/pets/${id}` : "/api/pets", {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(payload)
      });
      closeModal("petModal");
      await Promise.all([loadPets(), loadAppointments()]);
      showToast(id ? "Cadastro do pet atualizado!" : "Pet cadastrado com sucesso!");
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setButtonLoading(saveBtn, false);
    }
  });

  document.getElementById("appointmentForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById("btnSaveAppointment");
    const id = document.getElementById("appointmentId").value;
    const existing = id ? state.appointments.find(a => a.id === Number(id)) : null;
    const payload = {
      petId: Number(document.getElementById("apptPetId").value),
      serviceDate: document.getElementById("apptDate").value,
      startTime: document.getElementById("apptStartTime").value,
      endTime: document.getElementById("apptEndTime").value || null,
      serviceType: document.getElementById("apptServiceType").value,
      status: document.getElementById("apptStatus").value,
      checklistFed: existing ? existing.checklistFed : false,
      checklistWalked: existing ? existing.checklistWalked : false,
      checklistAffection: existing ? existing.checklistAffection : false,
      notes: document.getElementById("apptNotes").value
    };

    try {
      setButtonLoading(saveBtn, true);
      await apiFetch(id ? `/api/appointments/${id}` : "/api/appointments", {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(payload)
      });
      state.selectedDate = payload.serviceDate;
      const [y, m] = payload.serviceDate.split("-").map(Number);
      state.currentMonth = new Date(y, m - 1, 1);
      closeModal("appointmentModal");
      await loadAppointments();
      showToast(id ? "Agendamento atualizado!" : "Cuidado agendado com sucesso!");
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setButtonLoading(saveBtn, false);
    }
  });

  window.annaPanel = {
    openNewPet: () => {
      resetPetForm();
      openModal("petModal");
    },
    clearPetFilters: async () => {
      state.searchQuery = "";
      state.selectedRegion = "TODAS";
      document.getElementById("petSearchInput").value = "";
      document.querySelectorAll("#regionPills .pill-filter").forEach(b => {
        b.classList.toggle("active", b.dataset.region === "TODAS");
      });
      await loadPets();
    },
    togglePetMenu: (petId, event) => {
      event.stopPropagation();
      const next = state.openMenuPetId === petId ? null : petId;
      closeAllPetMenus();
      state.openMenuPetId = next;
      if (next !== null) {
        document.querySelector(`.card-menu-dropdown[data-pet-menu="${petId}"]`)?.classList.add("open");
      }
    },
    editPet: openEditPet,
    viewPet: openViewPet,
    scheduleForPet: (petId) => {
      closeAllPetMenus();
      openNewAppointment(petId, state.selectedDate);
    },
    scheduleOnSelectedDay: () => openNewAppointment(null, state.selectedDate),
    deletePet: async (petId) => {
      closeAllPetMenus();
      const pet = state.pets.find(p => p.id === petId);
      if (!confirm(`Remover "${pet?.name || "este pet"}" da lista ativa?`)) return;
      try {
        await apiFetch(`/api/pets/${petId}`, { method: "DELETE" });
        await Promise.all([loadPets(), loadAppointments()]);
        showToast("Pet removido da lista ativa.");
      } catch (err) {
        showToast(err.message, "error");
      }
    },
    editAppointment: openEditAppointment,
    deleteAppointment: async (apptId) => {
      if (!confirm("Excluir este agendamento?")) return;
      try {
        await apiFetch(`/api/appointments/${apptId}`, { method: "DELETE" });
        await loadAppointments();
        showToast("Agendamento excluído.");
      } catch (err) {
        showToast(err.message, "error");
      }
    },
    markStatus: async (apptId, status) => {
      try {
        await apiFetch(`/api/appointments/${apptId}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status })
        });
        await loadAppointments();
        showToast("Cuidado marcado como concluído!");
      } catch (err) {
        showToast(err.message, "error");
      }
    },
    toggleCheck: async (apptId, field, checked) => {
      try {
        await apiFetch(`/api/appointments/${apptId}/status`, {
          method: "PATCH",
          body: JSON.stringify({ [field]: checked })
        });
        await loadAppointments();
      } catch (err) {
        showToast(err.message, "error");
      }
    }
  };

  window.addEventListener("DOMContentLoaded", () => {
    refreshIcons();
    Promise.all([loadPets(), loadAppointments()]).catch(err => {
      console.error("Erro ao carregar painel:", err);
      showToast("Erro ao carregar dados do painel.", "error");
    });
  });
})();
