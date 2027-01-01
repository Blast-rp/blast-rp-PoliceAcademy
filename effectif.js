(function () {
  const GRADE_ORDER = [
    "Chef Suprême P.A",
    "Superviseurs P.A",
    "Etat Major",
    "Lead P.A",
    "Membre P.A",
    "Stagiaire P.A"
  ];

  const GRADE_RANK = {
    "Chef Suprême P.A": 6,
    "Superviseurs P.A": 5,
    "Etat Major": 4,
    "Lead P.A": 3,
    "Membre P.A": 2,
    "Stagiaire P.A": 1
  };

  function getCtx() {
    return window.MDTApp || {};
  }

  function rankOf(grade) {
    return GRADE_RANK[String(grade || "").trim()] || 0;
  }

  function perms() {
    const p = getCtx().currentPermissions || {};
    return {
      canViewEffectif: !!p.can_view_effectif,
      canAddMember: !!p.can_add_member,
      canEditGrade: !!p.can_edit_member_grade,
      canFireMember: !!p.can_fire_member
    };
  }

  function assignableGradesFor(myGrade) {
    const myRank = rankOf(myGrade);
    return GRADE_ORDER.filter((g) => rankOf(g) < myRank);
  }

  function isBelowMyRank(targetMember) {
    const { currentMember } = getCtx();
    if (!currentMember || !targetMember) return false;
    if (String(targetMember.discord_id) === String(currentMember.discord_id)) return false;
    return rankOf(targetMember.grade) < rankOf(currentMember.grade);
  }

  function canEditMemberGrade(targetMember) {
    return perms().canEditGrade && isBelowMyRank(targetMember);
  }

  function canFireTargetMember(targetMember) {
    return perms().canFireMember && isBelowMyRank(targetMember);
  }

  let membersCache = [];
  let isAddPanelOpen = false;

  function toggleAddPanel(forceState) {
    const { $ } = getCtx();
    const panel = $("addMemberPanel");
    const btn = $("toggleAddMemberBtn");
    if (!panel) return;
    isAddPanelOpen = typeof forceState === "boolean" ? forceState : !isAddPanelOpen;
    panel.classList.toggle("hidden", !isAddPanelOpen);
    if (btn) {
      btn.textContent = isAddPanelOpen ? "✕ Fermer l'ajout" : "+ Ajouter un membre";
    }
    if (isAddPanelOpen) {
      $("newMemName")?.focus();
    }
  }

  async function render() {
    const { $, escapeHTML, currentMember, pageContent, crumb } = getCtx();
    if (crumb) crumb.textContent = "Effectif P.A.";

    const { canViewEffectif, canAddMember, canEditGrade, canFireMember } = perms();

    if (!canViewEffectif) {
      pageContent.innerHTML = `<div class="panel"><div class="panel-body"><div class="notice">Accès refusé : vous n'avez pas la permission de voir la catégorie Effectif.</div></div></div>`;
      return;
    }

    const assignable = assignableGradesFor(currentMember?.grade);
    const canShowAddButton = canAddMember && assignable.length > 0;
    if (!canShowAddButton) {
      isAddPanelOpen = false;
    }

    const hasAnyWriteRight = canAddMember || canEditGrade || canFireMember;

    pageContent.innerHTML = `
      <div class="page-heading">
        <div>
          <div class="eyebrow">Administration &amp; effectif · P.A.</div>
          <h1 class="page-title">Effectif de la Police Academy</h1>
          <p class="page-desc">Annuaire interne et gestion hiérarchique du personnel.</p>
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          ${canShowAddButton ? `<button class="btn-primary" type="button" id="toggleAddMemberBtn">${isAddPanelOpen ? "✕ Fermer l'ajout" : "+ Ajouter un membre"}</button>` : ""}
          <div class="date-chip">${hasAnyWriteRight ? "GESTION ACTIVE" : "LECTURE SEULE"}</div>
        </div>
      </div>

      ${canShowAddButton ? `
        <section class="panel ${isAddPanelOpen ? "" : "hidden"}" id="addMemberPanel" style="margin-bottom:18px">
          <div class="panel-head">
            <h2>Ajouter un nouveau membre</h2>
            <span>GRADE STRICTEMENT INFÉRIEUR AU VÔTRE</span>
          </div>
          <div class="panel-body">
            <form id="addMemberForm">
              <div class="form-grid">
                <div class="field">
                  <label for="newMemName">Nom / Pseudo affiché *</label>
                  <input id="newMemName" type="text" required placeholder="Ex. J. Miller">
                </div>
                <div class="field">
                  <label for="newMemDiscordId">Identifiant Discord *</label>
                  <input id="newMemDiscordId" type="text" required placeholder="Ex. 123456789012345678">
                </div>
                <div class="field" style="grid-column:1 / -1">
                  <label for="newMemGrade">Grade initial</label>
                  <select id="newMemGrade">
                    ${assignable.map((g) => `<option value="${escapeHTML(g)}">${escapeHTML(g)}</option>`).join("")}
                  </select>
                </div>
              </div>
              <div id="addMemberError" style="color:var(--red);font-size:11px;margin-bottom:10px"></div>
              <div class="form-actions">
                <button class="btn-ghost" type="button" id="cancelAddMemberBtn">Annuler</button>
                <button class="btn-primary" type="submit" id="addMemberBtn">+ Ajouter le membre</button>
              </div>
            </form>
          </div>
        </section>` : ""}

      <section class="panel">
        <div class="panel-head">
          <h2>Répertoire du personnel</h2>
          <span id="effectifCount">CHARGEMENT…</span>
        </div>
        <div class="toolbar">
          <input id="effectifSearch" type="search" placeholder="Rechercher un nom ou ID Discord…">
          <select id="effectifGrade">
            <option value="">Tous les grades</option>
            ${GRADE_ORDER.map((g) => `<option value="${escapeHTML(g)}">${escapeHTML(g)}</option>`).join("")}
          </select>
        </div>
        <div id="effectifResults"><div class="empty">Chargement de l'effectif…</div></div>
      </section>`;

    if (canShowAddButton) {
      $("toggleAddMemberBtn")?.addEventListener("click", () => toggleAddPanel());
      $("cancelAddMemberBtn")?.addEventListener("click", () => toggleAddPanel(false));
      $("addMemberForm")?.addEventListener("submit", handleAddMember);
    }
    await loadMembers();
  }

  async function loadMembers() {
    const { $, supabaseClient, escapeHTML } = getCtx();
    const { data, error } = await supabaseClient
      .from("pa_members")
      .select("discord_id,display_name,grade")
      .order("display_name");

    if (error) {
      $("effectifResults").innerHTML = `<div class="empty" style="color:var(--red)">Impossible de charger l'effectif : ${escapeHTML(error.message)}</div>`;
      return;
    }

    membersCache = data || [];
    $("effectifSearch")?.removeEventListener("input", filterMembers);
    $("effectifGrade")?.removeEventListener("change", filterMembers);
    $("effectifSearch")?.addEventListener("input", filterMembers);
    $("effectifGrade")?.addEventListener("change", filterMembers);
    filterMembers();
  }

  function filterMembers() {
    const { $, escapeHTML, currentMember } = getCtx();
    const { canEditGrade, canFireMember } = perms();
    const search = ($("effectifSearch")?.value || "").toLowerCase().trim();
    const gradeFilter = $("effectifGrade")?.value || "";
    const myRank = rankOf(currentMember?.grade);
    const assignable = assignableGradesFor(currentMember?.grade);

    const filtered = membersCache.filter((m) => {
      const matchText = !search ||
        (m.display_name || "").toLowerCase().includes(search) ||
        String(m.discord_id || "").toLowerCase().includes(search);
      const matchGrade = !gradeFilter || m.grade === gradeFilter;
      return matchText && matchGrade;
    });

    if ($("effectifCount")) {
      $("effectifCount").textContent = `${filtered.length} / ${membersCache.length} MEMBRE(S)`;
    }

    if (!filtered.length) {
      $("effectifResults").innerHTML = '<div class="empty">Aucun membre ne correspond à votre recherche.</div>';
      return;
    }

    $("effectifResults").innerHTML = `
      <div style="overflow-x:auto">
        <table class="member-table">
          <thead>
            <tr>
              <th>Membre</th>
              <th>Grade actuel</th>
              <th>Changer le grade</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map((m) => {
              const belowRank = isBelowMyRank(m);
              const allowGradeChange = canEditGrade && belowRank && assignable.length > 0;
              const allowFire = canFireMember && belowRank;
              const memberRank = rankOf(m.grade);

              let gradeCell = `<span style="font-size:10px;color:var(--muted)">${!canEditGrade ? "Non autorisé" : (memberRank >= myRank ? "Hiérarchie supérieure ou égale" : "Lecture seule")}</span>`;
              if (allowGradeChange) {
                gradeCell = `
                  <select data-member-grade-select="${escapeHTML(m.discord_id)}" onchange="window.EffectifModule.changeGrade('${escapeHTML(m.discord_id)}', this.value)" style="padding:6px 8px;border:1px solid var(--line);border-radius:6px;background:#0b1420;color:#edf3fa;font-size:11px;max-width:100%">
                    ${assignable.map((g) => `<option value="${escapeHTML(g)}" ${g === m.grade ? "selected" : ""}>${escapeHTML(g)}</option>`).join("")}
                  </select>`;
              }

              const fireCell = allowFire
                ? `<button class="btn-danger" type="button" onclick="window.EffectifModule.fireMember('${escapeHTML(m.discord_id)}','${escapeHTML(m.display_name)}')">Virer</button>`
                : `<span style="font-size:10px;color:var(--muted)">—</span>`;

              return `
                <tr>
                  <td>
                    <div class="member-name">
                      <span class="member-avatar">${escapeHTML((m.display_name || "?").slice(0, 1).toUpperCase())}</span>
                      <div style="min-width:0">
                        <div>${escapeHTML(m.display_name)}</div>
                        <div style="font-size:10px;color:var(--muted);word-break:break-all">ID : ${escapeHTML(m.discord_id)}</div>
                      </div>
                    </div>
                  </td>
                  <td><span class="grade-tag">${escapeHTML(m.grade)}</span></td>
                  <td>${gradeCell}</td>
                  <td style="white-space:nowrap">${fireCell}</td>
                </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>`;
  }

  async function handleAddMember(e) {
    e.preventDefault();
    const { $, supabaseClient, currentMember } = getCtx();
    if (!perms().canAddMember) return;

    const display_name = $("newMemName").value.trim();
    const discord_id = $("newMemDiscordId").value.trim();
    const grade = $("newMemGrade").value;
    const errEl = $("addMemberError");

    if (!display_name || !discord_id) {
      errEl.textContent = "Le nom et l'identifiant Discord sont obligatoires.";
      return;
    }

    if (rankOf(grade) >= rankOf(currentMember?.grade)) {
      errEl.textContent = "Vous ne pouvez pas attribuer un grade supérieur ou égal au vôtre.";
      return;
    }

    errEl.textContent = "";
    $("addMemberBtn").disabled = true;

    const { error } = await supabaseClient
      .from("pa_members")
      .insert([{ discord_id, display_name, grade }]);

    $("addMemberBtn").disabled = false;

    if (error) {
      errEl.textContent = "Erreur lors de l'ajout : " + error.message;
      return;
    }

    $("addMemberForm").reset();
    toggleAddPanel(false);
    await loadMembers();
  }

  async function changeGrade(discordId, newGrade) {
    const { supabaseClient, currentMember } = getCtx();
    const target = membersCache.find((m) => String(m.discord_id) === String(discordId));
    if (!target || !canEditMemberGrade(target)) {
      alert("Action refusée : permission manquante ou grade supérieur/égal au vôtre.");
      await loadMembers();
      return;
    }
    if (rankOf(newGrade) >= rankOf(currentMember?.grade)) {
      alert("Vous ne pouvez pas promouvoir un membre à un grade supérieur ou égal au vôtre.");
      await loadMembers();
      return;
    }

    const { error } = await supabaseClient
      .from("pa_members")
      .update({ grade: newGrade })
      .eq("discord_id", discordId);

    if (error) {
      alert("Erreur lors du changement de grade : " + error.message);
      await loadMembers();
      return;
    }

    await loadMembers();
  }

  async function fireMember(discordId, displayName) {
    const { supabaseClient } = getCtx();
    const target = membersCache.find((m) => String(m.discord_id) === String(discordId));
    if (!target || !canFireTargetMember(target)) {
      alert("Action refusée : permission manquante ou grade supérieur/égal au vôtre.");
      return;
    }
    if (!confirm(`Virer ${displayName || discordId} de la Police Academy ?`)) return;

    const { error } = await supabaseClient
      .from("pa_members")
      .delete()
      .eq("discord_id", discordId);

    if (error) {
      alert("Erreur lors de la suppression : " + error.message);
      return;
    }

    await loadMembers();
  }

  window.EffectifModule = { render, changeGrade, fireMember };
})();
