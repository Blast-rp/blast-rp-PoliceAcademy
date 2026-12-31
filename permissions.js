(function () {
  const PERM_FIELDS = [
    { key: "can_view_academy", label: "Consulter l'académie", group: "Général" },
    { key: "can_manage_members", label: "Gérer les membres", group: "Général" },
    { key: "can_edit_permissions", label: "Modifier les permissions", group: "Général" },
    { key: "can_manage_courses", label: "Gérer les formations", group: "Général" },
    { key: "can_add_eleve", label: "Suivi des élèves — Ajouter un élève", group: "Suivi des élèves" },
    { key: "can_edit_eleve_tp", label: "Suivi des élèves — Modifier Théorique & Pratique", group: "Suivi des élèves" },
    { key: "can_edit_eleve_dates", label: "Suivi des élèves — Modifier dates de réussite / échec", group: "Suivi des élèves" },
    { key: "can_add_eleve_comment", label: "Suivi des élèves — Ajouter un commentaire", group: "Suivi des élèves" },
    { key: "can_delete_eleve_comment", label: "Suivi des élèves — Supprimer un commentaire", group: "Suivi des élèves" },
    { key: "can_delete_eleve_fiche", label: "Suivi des élèves — Supprimer la fiche", group: "Suivi des élèves" }
  ];

  let allRowsByGroup = {};
  let selectedGrade = "";

  function getCtx() {
    return window.MDTApp || {};
  }

  function getGradeMap() {
    return getCtx().gradePermissions || {
      "Chef Suprême P.A": "Admin",
      "Superviseurs P.A": "Chef",
      "Etat Major": "Chef",
      "Lead P.A": "Chef",
      "Membre P.A": "Membre",
      "Stagiaire P.A": "Stagiaire"
    };
  }

  function getGroupForGrade(grade) {
    const map = getGradeMap();
    return map[String(grade || "").trim()] || "Membre";
  }

  function buildFlagsObject(sourceRow) {
    const flags = {};
    PERM_FIELDS.forEach((f) => {
      flags[f.key] = !!(sourceRow && sourceRow[f.key]);
    });
    return flags;
  }

  async function loadAllPermissions() {
    const { supabaseClient } = getCtx();
    const { data, error } = await supabaseClient.from("pa_permissions").select("*");
    if (error) throw error;
    const map = {};
    (data || []).forEach((row) => {
      if (row.perm_group) map[row.perm_group] = row;
    });
    allRowsByGroup = map;
  }

  function renderCheckboxes(groupName) {
    const { escapeHTML } = getCtx();
    const row = allRowsByGroup[groupName] || {};
    const flags = buildFlagsObject(row);

    return PERM_FIELDS.map((field) => {
      const checked = flags[field.key] ? "checked" : "";
      return `
        <label style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 13px;border:1px solid var(--line);border-radius:8px;background:#0d1624;cursor:pointer">
          <div>
            <div style="font-size:12px;font-weight:650;color:#dbe5f1">${escapeHTML(field.label)}</div>
            <div style="font-size:10px;color:var(--muted);margin-top:2px">${escapeHTML(field.group)} · <code>${escapeHTML(field.key)}</code></div>
          </div>
          <input type="checkbox" data-perm-key="${escapeHTML(field.key)}" ${checked} style="width:16px;height:16px;accent-color:var(--blue);cursor:pointer">
        </label>`;
    }).join("");
  }

  function syncFormForGrade(grade) {
    const { $, escapeHTML } = getCtx();
    selectedGrade = grade;
    const groupName = getGroupForGrade(grade);
    if ($("permGroupBadge")) {
      $("permGroupBadge").textContent = "GROUPE : " + groupName;
    }
    if ($("permCheckboxesList")) {
      $("permCheckboxesList").innerHTML = renderCheckboxes(groupName);
    }
    if ($("permSaveStatus")) {
      $("permSaveStatus").textContent = "";
      $("permSaveStatus").style.color = "var(--muted)";
    }
    if ($("permTargetInfo")) {
      $("permTargetInfo").innerHTML = `Grade sélectionné : <strong>${escapeHTML(grade)}</strong> → Groupe Supabase : <strong>${escapeHTML(groupName)}</strong>`;
    }
  }

  async function handleSave(event) {
    event.preventDefault();
    const { $, supabaseClient, currentMember, currentPermissions, setCurrentPermissions } = getCtx();
    if (!currentPermissions?.can_edit_permissions) return;

    const grade = $("permGradeSelect")?.value || selectedGrade;
    const groupName = getGroupForGrade(grade);
    const payload = { perm_group: groupName };

    PERM_FIELDS.forEach((field) => {
      const cb = document.querySelector(`input[data-perm-key="${field.key}"]`);
      payload[field.key] = !!(cb && cb.checked);
    });

    const statusEl = $("permSaveStatus");
    const saveBtn = $("savePermsBtn");
    if (saveBtn) saveBtn.disabled = true;
    if (statusEl) {
      statusEl.textContent = "Enregistrement dans Supabase…";
      statusEl.style.color = "var(--muted)";
    }

    const { data, error } = await supabaseClient
      .from("pa_permissions")
      .upsert(payload, { onConflict: "perm_group" })
      .select()
      .maybeSingle();

    if (saveBtn) saveBtn.disabled = false;

    if (error) {
      if (statusEl) {
        statusEl.textContent = "Erreur : " + error.message;
        statusEl.style.color = "var(--red)";
      }
      return;
    }

    const savedRow = data || payload;
    allRowsByGroup[groupName] = savedRow;

    const myGroup = getGroupForGrade(currentMember?.grade);
    if (myGroup === groupName && typeof setCurrentPermissions === "function") {
      setCurrentPermissions({ ...currentPermissions, ...savedRow });
    }

    if (statusEl) {
      statusEl.textContent = "Autorisations enregistrées pour le groupe " + groupName + ".";
      statusEl.style.color = "var(--green)";
    }
  }

  async function render() {
    const { $, escapeHTML, currentMember, currentPermissions, pageContent, crumb } = getCtx();
    if (crumb) crumb.textContent = "Gestion des permissions";

    if (!currentPermissions?.can_edit_permissions) {
      pageContent.innerHTML = `<div class="panel"><div class="panel-body"><div class="notice">Accès refusé : vous n'avez pas la permission de modifier les permissions.</div></div></div>`;
      return;
    }

    const grades = Object.keys(getGradeMap());
    if (!grades.includes(selectedGrade)) {
      selectedGrade = grades[0] || "";
    }

    pageContent.innerHTML = `
      <div class="page-heading">
        <div>
          <div class="eyebrow">Administration · Sécurité</div>
          <h1 class="page-title">Gestion des permissions</h1>
          <p class="page-desc">Configurez les autorisations par grade / groupe directement dans Supabase.</p>
        </div>
        <div class="date-chip" id="permGroupBadge">GROUPE : ${escapeHTML(getGroupForGrade(selectedGrade))}</div>
      </div>

      <section class="panel" style="margin-bottom:18px">
        <div class="panel-head">
          <h2>Autorisations par grade</h2>
          <span>SUPABASE · PA_PERMISSIONS</span>
        </div>
        <div class="panel-body">
          <form id="permissionsForm">
            <div class="field" style="margin-bottom:14px;max-width:360px">
              <label for="permGradeSelect">Grade à configurer</label>
              <select id="permGradeSelect">
                ${grades.map((g) => `<option value="${escapeHTML(g)}" ${g === selectedGrade ? "selected" : ""}>${escapeHTML(g)}</option>`).join("")}
              </select>
            </div>
            <div id="permTargetInfo" style="font-size:11px;color:var(--muted);margin-bottom:12px"></div>
            <div id="permCheckboxesList" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:8px;margin-bottom:16px">
              <div class="empty">Chargement des permissions…</div>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
              <div id="permSaveStatus" style="font-size:11px;color:var(--muted)"></div>
              <button class="btn-primary" type="submit" id="savePermsBtn">Enregistrer les permissions</button>
            </div>
          </form>
        </div>
      </section>

      <section class="panel page-panel">
        <div class="panel-head"><h2>Compte authentifié</h2></div>
        <div class="panel-body">
          <div class="info-list">
            <div class="info-row"><span>Nom affiché</span><strong>${escapeHTML(currentMember?.display_name || "—")}</strong></div>
            <div class="info-row"><span>Grade</span><strong>${escapeHTML(currentMember?.grade || "—")}</strong></div>
            <div class="info-row"><span>Identifiant Discord</span><strong>${escapeHTML(currentMember?.discord_id || "—")}</strong></div>
          </div>
        </div>
      </section>`;

    try {
      await loadAllPermissions();
      syncFormForGrade($("permGradeSelect")?.value || selectedGrade);
      $("permGradeSelect")?.addEventListener("change", (e) => syncFormForGrade(e.target.value));
      $("permissionsForm")?.addEventListener("submit", handleSave);
    } catch (err) {
      if ($("permCheckboxesList")) {
        $("permCheckboxesList").innerHTML = `<div class="empty" style="color:var(--red)">Impossible de charger les permissions : ${escapeHTML(err.message)}</div>`;
      }
    }
  }

  window.PermissionsModule = { render };
})();
