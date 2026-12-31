(function () {
  const FORMATIONS_DEF = [
    { key: "test_psychologique", label: "Test Psychologique" },
    { key: "istc", label: "I.S.T.C" },
    { key: "radio_communication", label: "Radio & Communication" },
    { key: "procedure", label: "Procédure" },
    { key: "intervention", label: "Intervention" },
    { key: "first_lincoln", label: "First Lincoln" }
  ];

  function getCtx() {
    return window.MDTApp || {};
  }

  function defaultFormations() {
    const obj = {};
    FORMATIONS_DEF.forEach((f) => {
      obj[f.key] = { theorie: "a_faire", pratique: "a_faire" };
    });
    return obj;
  }

  function normalizeFormations(raw) {
    const base = defaultFormations();
    if (!raw || typeof raw !== "object") return base;
    FORMATIONS_DEF.forEach((f) => {
      if (raw[f.key] && typeof raw[f.key] === "object") {
        base[f.key] = {
          theorie: ["a_faire", "reussi", "rate"].includes(raw[f.key].theorie) ? raw[f.key].theorie : "a_faire",
          pratique: ["a_faire", "reussi", "rate"].includes(raw[f.key].pratique) ? raw[f.key].pratique : "a_faire"
        };
      }
    });
    return base;
  }

  function computeProgress(formations) {
    const f = normalizeFormations(formations);
    const total = FORMATIONS_DEF.length * 2;
    let passed = 0;
    FORMATIONS_DEF.forEach((item) => {
      if (f[item.key].theorie === "reussi") passed++;
      if (f[item.key].pratique === "reussi") passed++;
    });
    return Math.round((passed / total) * 100);
  }

  function stateLabel(state) {
    if (state === "reussi") return "Réussi";
    if (state === "rate") return "Raté";
    return "À faire";
  }

  function stateColor(state) {
    if (state === "reussi") return "color:var(--green);border-color:#28644f;background:#102b25";
    if (state === "rate") return "color:#e99da5;border-color:#653a42;background:#2b171d";
    return "color:var(--muted);border-color:var(--line);background:#0f1927";
  }

  function statusBadge(statut) {
    if (statut === "Validé") return `<span class="status-pill ok">Validé</span>`;
    if (statut === "À revoir") return `<span class="status-pill warn">À revoir</span>`;
    if (statut === "Abandon") return `<span class="status-pill bad">Abandon</span>`;
    return `<span class="status-pill">En formation</span>`;
  }

  function renderFormationsMatrix(formations) {
    const { escapeHTML } = getCtx();
    const f = normalizeFormations(formations);
    return `<div style="display:flex;flex-wrap:wrap;gap:4px;min-width:230px">` +
      FORMATIONS_DEF.map((item) => {
        const st = f[item.key];
        return `<span title="${escapeHTML(item.label)} — Théorie: ${stateLabel(st.theorie)} | Pratique: ${stateLabel(st.pratique)}" style="display:inline-flex;align-items:center;gap:4px;padding:3px 6px;border-radius:5px;border:1px solid var(--line);background:#0e1826;font-size:9px;white-space:nowrap">
          <span style="color:#c7d6e8">${escapeHTML(item.label.split(" ")[0])}</span>
          <span style="padding:1px 4px;border-radius:3px;border:1px solid;${stateColor(st.theorie)}">T</span>
          <span style="padding:1px 4px;border-radius:3px;border:1px solid;${stateColor(st.pratique)}">P</span>
        </span>`;
      }).join("") +
      `</div>`;
  }

  function renderFormationsFields() {
    const { escapeHTML } = getCtx();
    return FORMATIONS_DEF.map((item) => `
      <div style="display:grid;grid-template-columns:minmax(140px,1.2fr) 1fr 1fr;gap:8px;align-items:center;padding:8px 10px;border:1px solid var(--line);border-radius:7px;background:#0d1624">
        <div style="font-size:11px;font-weight:650;color:#dbe5f1">${escapeHTML(item.label)}</div>
        <select data-formation-key="${item.key}" data-formation-part="theorie" style="padding:6px 8px;border:1px solid var(--line);border-radius:6px;background:#0b1420;color:#edf3fa;font-size:11px">
          <option value="a_faire">Théorie : À faire</option>
          <option value="reussi">Théorie : Réussi</option>
          <option value="rate">Théorie : Raté</option>
        </select>
        <select data-formation-key="${item.key}" data-formation-part="pratique" style="padding:6px 8px;border:1px solid var(--line);border-radius:6px;background:#0b1420;color:#edf3fa;font-size:11px">
          <option value="a_faire">Pratique : À faire</option>
          <option value="reussi">Pratique : Réussi</option>
          <option value="rate">Pratique : Raté</option>
        </select>
      </div>
    `).join("");
  }

  async function render() {
    const { $, canManageEleves, pageContent, crumb } = getCtx();
    if (crumb) crumb.textContent = "Suivi des élèves";
    const allowManage = typeof canManageEleves === "function" ? canManageEleves() : false;

    pageContent.innerHTML = `
      <div class="page-heading">
        <div><div class="eyebrow">Formation &amp; élèves · P.A.</div><h1 class="page-title">Suivi des élèves</h1><p class="page-desc">Suivi des 6 formations (Théorique &amp; Pratique) et de la progression globale.</p></div>
        ${allowManage ? '<button class="btn-primary" id="toggleEleveFormBtn" type="button">+ Ajouter un élève</button>' : '<div class="date-chip">LECTURE SEULE</div>'}
      </div>
      <section class="panel hidden" id="eleveFormPanel" style="margin-bottom:16px">
        <div class="panel-head"><h2 id="eleveFormTitle">Nouvel élève</h2><span>FICHE STAGIAIRE</span></div>
        <div class="panel-body">
          <form id="eleveForm">
            <div class="form-grid">
              <div class="field"><label for="eleveNom">Nom complet *</label><input id="eleveNom" type="text" required placeholder="Ex. John Doe"></div>
              <div class="field"><label for="eleveMatricule">Matricule</label><input id="eleveMatricule" type="text" placeholder="Ex. CD-104"></div>
              <div class="field"><label for="eleveStatut">Statut global</label>
                <select id="eleveStatut">
                  <option value="En formation">En formation</option>
                  <option value="Validé">Validé</option>
                  <option value="À revoir">À revoir</option>
                  <option value="Abandon">Abandon</option>
                </select>
              </div>
              <div class="field"><label for="eleveInstructeur">Instructeur référent</label><input id="eleveInstructeur" type="text" placeholder="Nom de l'instructeur"></div>
              <div class="field" style="grid-column:1 / -1">
                <label>Modules de formation (Théorique / Pratique)</label>
                <div id="formationsFields" style="display:grid;gap:7px;margin-top:4px">${renderFormationsFields()}</div>
              </div>
              <div class="field" style="grid-column:1 / -1"><label for="eleveNotes">Notes / Observations</label><textarea id="eleveNotes" placeholder="Remarques sur les passages…"></textarea></div>
            </div>
            <div id="eleveFormError" style="color:var(--red);font-size:11px;margin-bottom:10px"></div>
            <div class="form-actions">
              <button class="btn-ghost" type="button" id="cancelEleveFormBtn">Annuler</button>
              <button class="btn-primary" type="submit" id="saveEleveBtn">Enregistrer</button>
            </div>
          </form>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head"><h2>Registre des élèves</h2><span id="eleveCount">CHARGEMENT…</span></div>
        <div class="toolbar">
          <input id="eleveSearch" type="search" placeholder="Rechercher un élève, matricule ou instructeur…">
          <select id="eleveStatutFilter">
            <option value="">Tous les statuts</option>
            <option value="En formation">En formation</option>
            <option value="Validé">Validé</option>
            <option value="À revoir">À revoir</option>
            <option value="Abandon">Abandon</option>
          </select>
        </div>
        <div id="eleveResults"><div class="empty">Chargement des élèves…</div></div>
      </section>`;

    if (allowManage) {
      $("toggleEleveFormBtn").addEventListener("click", () => openForm(null));
      $("cancelEleveFormBtn").addEventListener("click", closeForm);
      $("eleveForm").addEventListener("submit", handleSubmit);
    }
    await loadList();
  }

  function openForm(eleve) {
    const { $, currentMember, setEditingEleveId } = getCtx();
    setEditingEleveId?.(eleve?.id || null);
    $("eleveFormPanel").classList.remove("hidden");
    $("eleveFormTitle").textContent = eleve?.id ? "Modifier la fiche élève" : "Nouvel élève";
    $("eleveNom").value = eleve?.nom || "";
    $("eleveMatricule").value = eleve?.matricule || "";
    $("eleveStatut").value = eleve?.statut || "En formation";
    $("eleveInstructeur").value = eleve?.instructeur || currentMember?.display_name || "";
    $("eleveNotes").value = eleve?.notes || "";

    const norm = normalizeFormations(eleve?.formations);
    document.querySelectorAll("[data-formation-key]").forEach((sel) => {
      const k = sel.getAttribute("data-formation-key");
      const p = sel.getAttribute("data-formation-part");
      sel.value = norm[k]?.[p] || "a_faire";
    });

    $("eleveFormError").textContent = "";
    $("eleveNom").focus();
  }

  function closeForm() {
    const { $, setEditingEleveId } = getCtx();
    setEditingEleveId?.(null);
    $("eleveFormPanel")?.classList.add("hidden");
    $("eleveForm")?.reset();
  }

  function readFormationsFromForm() {
    const f = defaultFormations();
    document.querySelectorAll("[data-formation-key]").forEach((sel) => {
      const k = sel.getAttribute("data-formation-key");
      const p = sel.getAttribute("data-formation-part");
      if (f[k]) f[k][p] = sel.value;
    });
    return f;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const { $, supabaseClient, canManageEleves, editingEleveId } = getCtx();
    if (!canManageEleves?.()) return;

    const nom = $("eleveNom").value.trim();
    const matricule = $("eleveMatricule").value.trim() || null;
    const instructeur = $("eleveInstructeur").value.trim() || null;
    const notes = $("eleveNotes").value.trim() || null;
    const formations = readFormationsFromForm();
    const progression = computeProgress(formations);
    let statut = $("eleveStatut").value;

    if (progression === 100 && statut === "En formation") {
      statut = "Validé";
    }

    if (!nom) {
      $("eleveFormError").textContent = "Le nom de l'élève est obligatoire.";
      return;
    }

    const payload = {
      nom,
      matricule,
      statut,
      progression,
      instructeur,
      notes,
      formations,
      updated_at: new Date().toISOString()
    };

    $("saveEleveBtn").disabled = true;
    $("eleveFormError").textContent = "";

    const query = editingEleveId
      ? supabaseClient.from("pa_eleves").update(payload).eq("id", editingEleveId)
      : supabaseClient.from("pa_eleves").insert([payload]);

    const { error } = await query;
    $("saveEleveBtn").disabled = false;
    if (error) {
      $("eleveFormError").textContent = "Erreur d'enregistrement : " + error.message;
      return;
    }
    closeForm();
    await loadList();
  }

  async function remove(id) {
    const { supabaseClient, canManageEleves } = getCtx();
    if (!canManageEleves?.()) return;
    if (!confirm("Supprimer cette fiche élève ?")) return;
    const { error } = await supabaseClient.from("pa_eleves").delete().eq("id", id);
    if (error) {
      alert("Erreur de suppression : " + error.message);
      return;
    }
    await loadList();
  }

  async function loadList() {
    const { $, supabaseClient, escapeHTML, setElevesList } = getCtx();
    const { data, error } = await supabaseClient.from("pa_eleves").select("*").order("created_at", { ascending: false });
    if (error) {
      $("eleveResults").innerHTML = `<div class="empty" style="color:var(--red)">Impossible de charger les élèves : ${escapeHTML(error.message)}</div>`;
      return;
    }
    const list = data || [];
    setElevesList?.(list);
    $("eleveSearch")?.removeEventListener("input", filter);
    $("eleveStatutFilter")?.removeEventListener("change", filter);
    $("eleveSearch")?.addEventListener("input", filter);
    $("eleveStatutFilter")?.addEventListener("change", filter);
    filter();
  }

  function filter() {
    const { $, escapeHTML, canManageEleves, elevesList } = getCtx();
    const q = ($("eleveSearch")?.value || "").toLowerCase();
    const st = ($("eleveStatutFilter")?.value || "");
    const allowManage = canManageEleves?.() || false;

    const filtered = (elevesList || []).filter((e) => {
      const matchText = !q || (e.nom || "").toLowerCase().includes(q) || (e.matricule || "").toLowerCase().includes(q) || (e.instructeur || "").toLowerCase().includes(q);
      const matchStatut = !st || e.statut === st;
      return matchText && matchStatut;
    });

    if ($("eleveCount")) $("eleveCount").textContent = filtered.length + " / " + (elevesList || []).length + " ÉLÈVE(S)";
    if (!filtered.length) {
      $("eleveResults").innerHTML = '<div class="empty">Aucun élève trouvé.</div>';
      return;
    }

    $("eleveResults").innerHTML = `<div style="overflow-x:auto"><table class="member-table"><thead><tr><th>Élève</th><th>Statut</th><th>Progression</th><th>Formations (T = Théorie, P = Pratique)</th><th>Instructeur</th>${allowManage ? "<th>Actions</th>" : ""}</tr></thead><tbody>${filtered.map((e) => {
      const pct = e.formations ? computeProgress(e.formations) : Math.max(0, Math.min(100, Number(e.progression ?? 0)));
      return `<tr>
        <td><div class="member-name"><span class="member-avatar">${escapeHTML((e.nom || "?").slice(0, 1).toUpperCase())}</span><div><div>${escapeHTML(e.nom)}</div><div style="font-size:10px;color:var(--muted)">${escapeHTML(e.matricule || "Sans matricule")}</div></div></div></td>
        <td>${statusBadge(e.statut)}</td>
        <td><div class="progress-wrap"><div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div><span style="font-size:10px;color:var(--muted)">${pct}%</span></div></td>
        <td>${renderFormationsMatrix(e.formations)}</td>
        <td>${escapeHTML(e.instructeur || "—")}</td>
        ${allowManage ? `<td style="white-space:nowrap"><button class="btn-ghost" type="button" onclick='window.SuiviElevesModule.openForm(${JSON.stringify(e).replace(/'/g, "&#39;")})'>Modifier</button> <button class="btn-danger" type="button" onclick="window.SuiviElevesModule.remove('${escapeHTML(e.id)}')">Suppr.</button></td>` : ""}
      </tr>`;
    }).join("")}</tbody></table></div>`;
  }

  window.SuiviElevesModule = { render, openForm, remove };
})();
