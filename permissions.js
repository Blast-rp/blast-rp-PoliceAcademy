(function () {
  const PERM_SECTIONS = [
    {
      title: "Général & Administration",
      subtitle: "Accès global au terminal et aux réglages",
      items: [
        { key: "can_view_academy", label: "Consulter l'académie" },
        { key: "can_edit_permissions", label: "Modifier les permissions" }
      ]
    },
    {
      title: "Effectif P.A.",
      subtitle: "Consultation de l'effectif, ajout, changement de grade et exclusion",
      items: [
        { key: "can_view_effectif", label: "Voir la catégorie effectif" },
        { key: "can_add_member", label: "Ajouter un membre" },
        { key: "can_edit_member_grade", label: "Changer le grade d'un membre" },
        { key: "can_fire_member", label: "Virer un membre" }
      ]
    },
    {
      title: "Formations",
      subtitle: "Gestion du catalogue, des parcours pédagogiques et des couleurs de cartes",
      items: [
        { key: "can_manage_courses", label: "Gérer les formations" },
        { key: "can_edit_course_color", label: "Modifier couleurs" }
      ]
    },
    {
      title: "Suivi des élèves",
      subtitle: "Fiches stagiaires, épreuves théoriques/pratiques, dates, archivage et commentaires",
      items: [
        { key: "can_add_eleve", label: "Ajouter un élève" },
        { key: "can_edit_eleve_tp", label: "Modifier Théorique & Pratique" },
        { key: "can_edit_eleve_dates", label: "Modifier dates de réussite / échec" },
        { key: "can_archive_eleve", label: "Archiver / ressortir un élève" },
        { key: "can_add_eleve_comment", label: "Ajouter un commentaire" },
        { key: "can_delete_eleve_comment", label: "Supprimer un commentaire" },
        { key: "can_delete_eleve_fiche", label: "Supprimer la fiche" }
      ]
    },
    {
      title: "Examens / PPA / PDC",
      subtitle: "Gestion des cartes d'examen, choix, bonnes réponses, codes et résultats",
      items: [
        { key: "can_add_exam_question", label: "Ajouter une question" },
        { key: "can_delete_exam_question", label: "Supprimer une question" },
        { key: "can_add_exam_choice", label: "Ajouter un choix de réponses" },
        { key: "can_delete_exam_choice", label: "Supprimer un choix de réponses" },
        { key: "can_edit_exam_question", label: "Modifier les questions" },
        { key: "can_edit_exam_answer", label: "Modifier les bonnes réponses" },
        { key: "can_generate_exam_code", label: "Générer un code" },
        { key: "can_delete_exam_session", label: "Supprimer une session" },
        { key: "can_delete_exam_submission", label: "Supprimer la réponse d'un candidat" }
      ]
    },
    {
      title: "Recrutement",
      subtitle: "Gestion des candidats, points d'entretien/véhicules, fiches et questions",
      items: [
        { key: "can_add_recrutement_candidat", label: "Ajouter un candidat" },
        { key: "can_delete_recrutement_candidat", label: "Supprimer un candidat" },
        { key: "can_edit_recrutement_points", label: "Ajouter / modifier les points d'un candidat" },
        { key: "can_edit_recrutement_infos", label: "Modifier les informations d'un candidat" },
        { key: "can_edit_recrutement_questions", label: "Modifier Questions & Barème" }
      ]
    }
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
      "Etat Major": "Chef +",
      "Lead P.A": "Chef",
      "Membre P.A": "Membre",
      "Stagiaire P.A": "Stagiaire"
    };
  }

  function getGroupForGrade(grade) {
    const map = getGradeMap();
    return map[String(grade || "").trim()] || "Membre";
  }

  function getAllPermKeys() {
    const keys = new Set();
    PERM_SECTIONS.forEach((sec) => {
      sec.items.forEach((item) => keys.add(item.key));
    });
    return Array.from(keys);
  }

  function buildFlagsObject(sourceRow) {
    const flags = {};
    getAllPermKeys().forEach((k) => {
      flags[k] = !!(sourceRow && sourceRow[k]);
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

  function renderSectionsUI(groupName) {
    const { escapeHTML } = getCtx();
    const row = allRowsByGroup[groupName] || {};
    const flags = buildFlagsObject(row);

    return PERM_SECTIONS.map((sec) => {
      const enabledCount = sec.items.filter((it) => flags[it.key]).length;
      const totalCount = sec.items.length;

      const rowsHTML = sec.items.map((item) => {
        const isChecked = !!flags[item.key];
        return `
          <label class="perm-row ${isChecked ? "is-on" : ""}" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:11px 14px;border-top:1px solid var(--line);background:${isChecked ? "rgba(28,71,124,.16)" : "#0d1624"};cursor:pointer;transition:background .15s">
            <div style="display:flex;flex-direction:column;gap:2px;min-width:0;flex:1 1 200px">
              <span style="font-size:12px;font-weight:650;color:#edf3fa;word-break:break-word">${escapeHTML(item.label)}</span>
              <code style="font-size:10px;color:var(--muted);word-break:break-all">${escapeHTML(item.key)}</code>
            </div>
            <div style="display:flex;align-items:center;gap:10px;flex-shrink:0">
              <span class="permission-pill ${isChecked ? "" : "no"}" data-pill-for="${escapeHTML(item.key)}">${isChecked ? "AUTORISÉ" : "REFUSÉ"}</span>
              <input type="checkbox" data-perm-key="${escapeHTML(item.key)}" ${isChecked ? "checked" : ""} style="width:17px;height:17px;accent-color:var(--blue);cursor:pointer;flex-shrink:0">
            </div>
          </label>`;
      }).join("");

      return `
        <div style="border:1px solid var(--line);border-radius:10px;background:#0b1420;overflow:hidden;min-width:0">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;background:#122033;flex-wrap:wrap">
            <div style="min-width:0;flex:1 1 200px">
              <div style="font-size:12px;font-weight:750;letter-spacing:.4px;color:#e6f0fc">${escapeHTML(sec.title)}</div>
              <div style="font-size:10px;color:var(--muted);margin-top:2px">${escapeHTML(sec.subtitle)}</div>
            </div>
            <span class="grade-tag">${enabledCount} / ${totalCount} ACTIF(S)</span>
          </div>
          <div>${rowsHTML}</div>
        </div>`;
    }).join("");
  }

  function syncDuplicateCheckboxes(key, checked) {
    document.querySelectorAll(`input[data-perm-key="${key}"]`).forEach((cb) => {
      cb.checked = checked;
      const row = cb.closest(".perm-row");
      if (row) {
        row.classList.toggle("is-on", checked);
        row.style.background = checked ? "rgba(28,71,124,.16)" : "#0d1624";
      }
    });
    document.querySelectorAll(`[data-pill-for="${key}"]`).forEach((pill) => {
      pill.textContent = checked ? "AUTORISÉ" : "REFUSÉ";
      pill.classList.toggle("no", !checked);
    });
  }

  function bindCheckboxLivePill() {
    document.querySelectorAll("input[data-perm-key]").forEach((cb) => {
      cb.addEventListener("change", () => {
        const key = cb.getAttribute("data-perm-key");
        if (!key) return;
        syncDuplicateCheckboxes(key, !!cb.checked);
      });
    });
  }

  function syncFormForGrade(grade) {
    const { $, escapeHTML } = getCtx();
    selectedGrade = grade;
    const groupName = getGroupForGrade(grade);
    if ($("permGroupBadge")) {
      $("permGroupBadge").textContent = "GROUPE : " + groupName;
    }
    if ($("permSectionsContainer")) {
      $("permSectionsContainer").innerHTML = renderSectionsUI(groupName);
      bindCheckboxLivePill();
    }
    if ($("permSaveStatus")) {
      $("permSaveStatus").textContent = "";
      $("permSaveStatus").style.color = "var(--muted)";
    }
    if ($("permTargetInfo")) {
      $("permTargetInfo").innerHTML = `Grade : <strong style="color:#edf3fa">${escapeHTML(grade)}</strong> · Groupe associé : <span class="grade-tag">${escapeHTML(groupName)}</span>`;
    }
  }

  async function handleSave(event) {
    event.preventDefault();
    const { $, supabaseClient, currentMember, currentPermissions, setCurrentPermissions } = getCtx();
    if (!currentPermissions?.can_edit_permissions) return;

    const grade = $("permGradeSelect")?.value || selectedGrade;
    const groupName = getGroupForGrade(grade);
    const payload = { perm_group: groupName };

    getAllPermKeys().forEach((key) => {
      const cb = document.querySelector(`input[data-perm-key="${key}"]`);
      payload[key] = !!(cb && cb.checked);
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
      statusEl.textContent = "Permissions enregistrées pour le groupe " + groupName + ".";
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
          <p class="page-desc">Configurez les autorisations par catégorie et par grade dans Supabase.</p>
        </div>
        <div class="date-chip" id="permGroupBadge">GROUPE : ${escapeHTML(getGroupForGrade(selectedGrade))}</div>
      </div>

      <section class="panel" style="margin-bottom:18px">
        <div class="panel-head">
          <h2>Matrice des autorisations</h2>
          <span>PAR CATÉGORIE</span>
        </div>
        <div class="panel-body">
          <form id="permissionsForm">
            <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:16px;padding-bottom:14px;border-bottom:1px solid var(--line)">
              <div class="field" style="flex:1 1 240px;max-width:340px">
                <label for="permGradeSelect">Grade à configurer</label>
                <select id="permGradeSelect">
                  ${grades.map((g) => `<option value="${escapeHTML(g)}" ${g === selectedGrade ? "selected" : ""}>${escapeHTML(g)}</option>`).join("")}
                </select>
              </div>
              <div id="permTargetInfo" style="font-size:11px;color:var(--muted);display:flex;align-items:center;gap:6px;flex-wrap:wrap"></div>
            </div>

            <div id="permSectionsContainer" style="display:grid;gap:14px;margin-bottom:18px">
              <div class="empty">Chargement des catégories…</div>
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
      if ($("permSectionsContainer")) {
        $("permSectionsContainer").innerHTML = `<div class="empty" style="color:var(--red)">Impossible de charger les permissions : ${escapeHTML(err.message)}</div>`;
      }
    }
  }

  window.PermissionsModule = { render };
})();
