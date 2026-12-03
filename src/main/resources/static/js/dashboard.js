(() => {
  const csrfToken = document.querySelector('meta[name="_csrf"]')?.content;
  const csrfHeader = document.querySelector('meta[name="_csrf_header"]')?.content;

  const state = {
    pets: [],
    appointments: [],
    currentMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    selectedDate: toIsoDate(new Date()),
    selectedRegion: "TODAS",
    searchQuery: ""
  };

  const monthNames = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
  ];

  // Elements
  const calendarGrid = document.getElementById("calendarGrid");
  const calendarMonthLabel = document.getElementById("calendarMonthLabel");
  const dayAgendaList = document.getElementById("dayAgendaList");
  const selectedDateLabel = document.getElementById("selectedDateLabel");
  const selectedDateSub = document.getElementById("selectedDateSub");
  const petsGrid = document.getElementById("petsGrid");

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

  function escapeHtml(value) {
    if (value == null) return "";
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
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

      const num = document.createElement("div");
      num.className = "day-number";
      num.textContent = day;
      cell.appendChild(num);

      dayAppts.slice(0, 2).forEach(appt => {
        const chip = document.createElement("div");
        chip.className = `day-chip status-${appt.status}`;
        chip.textContent = `${appt.startTime.slice(0, 5)} ${appt.petName}`;
        chip.title = `${appt.petName} — ${appt.serviceTypeLabel}`;
        cell.appendChild(chip);
      });

      if (dayAppts.length > 2) {
        const more = document.createElement("div");
        more.className = "day-more";
        more.textContent = `+${dayAppts.length - 2} mais`;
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
    selectedDateLabel.textContent = `Agenda • ${formatBrDate(state.selectedDate)}`;
    const dayAppts = state.appointments.filter(a => a.serviceDate === state.selectedDate);
    selectedDateSub.textContent = dayAppts.length === 0
      ? "Nenhum passeio ou visita agendada para este dia."
      : `${dayAppts.length} cuidado(s) programado(s)`;

    if (dayAppts.length === 0) {
      dayAgendaList.innerHTML = `<div class="empty-state">Clique em "+ Neste dia" para agendar um pet.</div>`;
      return;
    }

    dayAgendaList.innerHTML = dayAppts.map(appt => `
      <article class="agenda-item">
        <div class="agenda-top">
          <div>
            <strong>${escapeHtml(appt.petName)}</strong>
            <div class="pet-meta">${appt.startTime.slice(0, 5)}${appt.endTime ? " - " + appt.endTime.slice(0, 5) : ""} • ${escapeHtml(appt.serviceTypeLabel)}</div>
            <div class="pet-meta">📍 ${escapeHtml(appt.petRegion)} — ${escapeHtml(appt.pickupAddress)}</div>
          </div>
          <span class="badge badge-${appt.status}">${escapeHtml(appt.statusLabel)}</span>
        </div>

        <div class="checklist-row">
          <label><input type="checkbox" ${appt.checklistFed ? "checked" : ""} onchange="window.annaPanel.toggleCheck(${appt.id}, 'checklistFed', this.checked)"> Ração/Água</label>
          <label><input type="checkbox" ${appt.checklistWalked ? "checked" : ""} onchange="window.annaPanel.toggleCheck(${appt.id}, 'checklistWalked', this.checked)"> Passeio</label>
          <label><input type="checkbox" ${appt.checklistAffection ? "checked" : ""} onchange="window.annaPanel.toggleCheck(${appt.id}, 'checklistAffection', this.checked)"> Carinho</label>
        </div>

        ${appt.notes ? `<div class="pet-meta">📝 ${escapeHtml(appt.notes)}</div>` : ""}

        <div class="pet-actions">
          ${appt.status !== "CONCLUIDO" ? `<button type="button" class="btn btn-secondary btn-sm" onclick="window.annaPanel.markStatus(${appt.id}, 'CONCLUIDO')">✓ Concluir</button>` : ""}
          <button type="button" class="btn btn-secondary btn-sm" onclick="window.annaPanel.editAppointment(${appt.id})">Editar</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="window.annaPanel.deleteAppointment(${appt.id})">Excluir</button>
        </div>
      </article>
    `).join("");
  }

  function renderPets() {
    if (state.pets.length === 0) {
      petsGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          Nenhum pet encontrado. Use o botão <strong>"+ Cadastrar Pet"</strong> no canto superior direito para começar.
        </div>
      `;
      return;
    }

    petsGrid.innerHTML = state.pets.map(pet => {
      const initials = pet.name ? pet.name.charAt(0).toUpperCase() : "P";
      const mapsQuery = encodeURIComponent(`${pet.pickupAddress}, ${pet.region}, Brasília - DF`);
      const whatsappDigits = (pet.tutorPhone || "").replace(/\D/g, "");
      const whatsappLink = whatsappDigits ? `https://wa.me/55${whatsappDigits}` : null;

      return `
        <article class="pet-card">
          <div class="pet-card-header">
            <div class="pet-avatar" style="background-color: ${escapeHtml(pet.avatarColor || "#C6976A")};">${escapeHtml(initials)}</div>
            <div>
              <h3 class="pet-name">${escapeHtml(pet.name)}</h3>
              <div class="pet-meta">
                ${escapeHtml(pet.speciesLabel)}${pet.breed ? ` • ${escapeHtml(pet.breed)}` : ""}${pet.ageText ? ` • ${escapeHtml(pet.ageText)}` : ""}
              </div>
            </div>
          </div>

          <div class="pet-info-block">
            <div><strong>📍 Busca/Visita (${escapeHtml(pet.region)}):</strong> ${escapeHtml(pet.pickupAddress)}${pet.addressComplement ? ` (${escapeHtml(pet.addressComplement)})` : ""}</div>
            ${pet.accessNotes ? `<div><strong>🔑 Acesso:</strong> ${escapeHtml(pet.accessNotes)}</div>` : ""}
            <div><strong>👤 Tutor:</strong> ${escapeHtml(pet.tutorName)} • ${escapeHtml(pet.tutorPhone)}</div>
            ${pet.feedingNotes ? `<div><strong>🥣 Ração:</strong> ${escapeHtml(pet.feedingNotes)}</div>` : ""}
            ${pet.medications ? `<div style="color: var(--accent-terracotta);"><strong>💊 Medicação/Alerta:</strong> ${escapeHtml(pet.medications)}</div>` : ""}
          </div>

          <div class="pet-actions">
            <button type="button" class="btn btn-primary btn-sm" onclick="window.annaPanel.scheduleForPet(${pet.id})">+ Agendar</button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="window.annaPanel.viewPet(${pet.id})">Ficha</button>
            <button type="button" class="btn btn-secondary btn-sm" onclick="window.annaPanel.editPet(${pet.id})">Editar</button>
            <a class="btn btn-secondary btn-sm" href="https://www.google.com/maps/search/?api=1&query=${mapsQuery}" target="_blank" rel="noopener">Mapa</a>
            ${whatsappLink ? `<a class="btn btn-secondary btn-sm" href="${whatsappLink}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
            <button type="button" class="btn btn-danger btn-sm" onclick="window.annaPanel.deletePet(${pet.id})">Excluir</button>
          </div>
        </article>
      `;
    }).join("");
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
  }

  function closeModal(id) {
    document.getElementById(id).classList.remove("open");
  }

  function resetPetForm() {
    document.getElementById("petForm").reset();
    document.getElementById("petId").value = "";
    document.getElementById("petModalTitle").textContent = "Cadastrar Novo Pet";
  }

  function openEditPet(petId) {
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
    document.getElementById("petColor").value = pet.avatarColor || "#C6976A";
    openModal("petModal");
  }

  async function openViewPet(petId) {
    const pet = state.pets.find(p => p.id === petId);
    if (!pet) return;
    const appts = await apiFetch(`/api/appointments/pet/${petId}`);
    document.getElementById("petDetailTitle").textContent = `Ficha • ${pet.name}`;
    document.getElementById("petDetailBody").innerHTML = `
      <div class="pet-info-block" style="gap: 8px; font-size: 0.92rem;">
        <div><strong>Espécie / Raça:</strong> ${escapeHtml(pet.speciesLabel)} ${pet.breed ? `(${escapeHtml(pet.breed)})` : ""}</div>
        <div><strong>Idade / Peso / Sexo:</strong> ${escapeHtml(pet.ageText || "-")} • ${pet.weightKg ? pet.weightKg + " kg" : "-"} • ${escapeHtml(pet.sex || "-")} ${pet.neutered ? "(Castrado)" : ""}</div>
        <div><strong>Tutor:</strong> ${escapeHtml(pet.tutorName)} • ${escapeHtml(pet.tutorPhone)}</div>
        <div><strong>Emergência:</strong> ${escapeHtml(pet.emergencyContact || "Não informado")}</div>
        <div><strong>Endereço (${escapeHtml(pet.region)}):</strong> ${escapeHtml(pet.pickupAddress)} ${pet.addressComplement ? `— ${escapeHtml(pet.addressComplement)}` : ""}</div>
        <div><strong>Acesso / Chave:</strong> ${escapeHtml(pet.accessNotes || "Não informado")}</div>
        <div><strong>Alimentação e Água:</strong> ${escapeHtml(pet.feedingNotes || "Não informado")}</div>
        <div><strong>Passeios e Brincadeiras:</strong> ${escapeHtml(pet.walkNotes || "Não informado")}</div>
        <div><strong>Medicações / Alergias:</strong> ${escapeHtml(pet.medications || "Nenhuma")}</div>
        <div><strong>Temperamento / Carinho:</strong> ${escapeHtml(pet.personalityNotes || "Não informado")}</div>
        <div><strong>Veterinário:</strong> ${escapeHtml(pet.vetInfo || "Não informado")}</div>
      </div>
      <h4 style="margin: 16px 0 8px; color: var(--brand-chestnut);">Dias Agendados (${appts.length})</h4>
      <div class="agenda-list">
        ${appts.length === 0
          ? `<div class="empty-state">Nenhum agendamento registrado para este pet.</div>`
          : appts.map(a => `
            <div class="agenda-item">
              <div class="agenda-top">
                <span><strong>${formatBrDate(a.serviceDate)}</strong> às ${a.startTime.slice(0, 5)} — ${escapeHtml(a.serviceTypeLabel)}</span>
                <span class="badge badge-${a.status}">${escapeHtml(a.statusLabel)}</span>
              </div>
              ${a.notes ? `<div class="pet-meta">${escapeHtml(a.notes)}</div>` : ""}
            </div>
          `).join("")}
      </div>
    `;
    openModal("petDetailModal");
  }

  function openNewAppointment(petId = null, dateIso = null) {
    if (state.pets.length === 0) {
      alert("Cadastre pelo menos um pet antes de criar um agendamento.");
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

  document.getElementById("petForm").addEventListener("submit", async (e) => {
    e.preventDefault();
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
      await apiFetch(id ? `/api/pets/${id}` : "/api/pets", {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(payload)
      });
      closeModal("petModal");
      await Promise.all([loadPets(), loadAppointments()]);
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById("appointmentForm").addEventListener("submit", async (e) => {
    e.preventDefault();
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
      await apiFetch(id ? `/api/appointments/${id}` : "/api/appointments", {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(payload)
      });
      state.selectedDate = payload.serviceDate;
      const [y, m] = payload.serviceDate.split("-").map(Number);
      state.currentMonth = new Date(y, m - 1, 1);
      closeModal("appointmentModal");
      await loadAppointments();
    } catch (err) {
      alert(err.message);
    }
  });

  window.annaPanel = {
    editPet: openEditPet,
    viewPet: openViewPet,
    scheduleForPet: (petId) => openNewAppointment(petId, state.selectedDate),
    deletePet: async (petId) => {
      const pet = state.pets.find(p => p.id === petId);
      if (!confirm(`Remover "${pet?.name || "este pet"}" da lista ativa?`)) return;
      try {
        await apiFetch(`/api/pets/${petId}`, { method: "DELETE" });
        await Promise.all([loadPets(), loadAppointments()]);
      } catch (err) {
        alert(err.message);
      }
    },
    editAppointment: openEditAppointment,
    deleteAppointment: async (apptId) => {
      if (!confirm("Excluir este agendamento?")) return;
      try {
        await apiFetch(`/api/appointments/${apptId}`, { method: "DELETE" });
        await loadAppointments();
      } catch (err) {
        alert(err.message);
      }
    },
    markStatus: async (apptId, status) => {
      try {
        await apiFetch(`/api/appointments/${apptId}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status })
        });
        await loadAppointments();
      } catch (err) {
        alert(err.message);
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
        alert(err.message);
      }
    }
  };

  Promise.all([loadPets(), loadAppointments()]).catch(err => {
    console.error("Erro ao carregar painel:", err);
  });
})();

