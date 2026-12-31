(function () {
  function getCtx() {
    return window.MDTApp || {};
  }

  function statusBadge(statut) {
    if (statut === "Validé") return `<span class="status-pill ok">Validé</span>`;
    if (statut === "À revoir") return `<span class="status-pill warn">À revoir</span>`;
    if (statut === "Abandon") return `<span class="status-pill bad">Abandon</span>`;
    return `<span class="status-pill">En formation</span>`;
  }

  async function render() {
    const { $, canManageEleves, pageContent, crumb } = getCtx();
    if (crumb) crumb.textContent = "Suivi des élèves";
    const allowManage = typeof canManageEleves === "function" ? canManageEleves() : false;

    pageContent.innerHTML = `
      <div class="page-heading">
        <div><div class="eyebrow">Formation &amp; élèves · P.A.</div><h1 class="page-title">Suivi des élèves</h1><p class="page-desc">Suivi de la progression, du statut et des évaluations des stagiaires.</p></div>
        ${allowManage ? '<button class="btn-primary" id="toggleEleveFormBtn" type="button">+ Ajouter un élève</button>' : '<div class="date-chip">LECTURE SEULE</div>'}
      </div>
      <section class="panel hidden" id="eleveFormPanel" style="margin-bottom:16px">
        <div class="panel-head"><h2 id="eleveFormTitle">Nouvel élève</h2><span>FICHE STAGIAIRE</span></div>
        <div class="panel-body">
          <form id="eleveForm">
            <div class="form-grid">
              <div class="field"><label for="eleveNom">Nom complet *</label><input id="eleveNom" type="text" required placeholder="Ex. John Doe"></div>
              <div class="field"><label for="eleveMatricule">Matricule</label><input id="eleveMatricule" type="text" placeholder="Ex. CD-104"></div>
              <div class="field"><label for="eleveStatut">Statut</label>
                <select id="eleveStatut">
                  <option value="En formation">En formation</option>
                  <option value="Validé">Validé</option>
                  <option value="À revoir">À revoir</option>
                  <option value="Abandon">Abandon</option>
                </select>
              </div>
              <div class="field"><label for="eleveProgression">Progression (0 - 100 %)</label><input id="eleveProgression" type="number" min="0" max="100" value="0"></div>
              <div class="field" style="grid-column:1 / -1"><label for="eleveInstructeur">Instructeur référent</label><input id="eleveInstructeur" type="text" placeholder="Nom de l'instructeur"></div>
              <div class="field" style="grid-column:1 / -1"><label for="eleveNotes">Notes / Observations</label><textarea id="eleveNotes" placeholder="Remarques sur la conduite, la radio, le code pénal…"></textarea></div>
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
    $("eleveProgression").value = eleve?.progression ?? 0;
    $("eleveInstructeur").value = eleve?.instructeur || currentMember?.display_name || "";
    $("eleveNotes").value = eleve?.notes || "";
    $("eleveFormError").textContent = "";
    $("eleveNom").focus();
  }

  function closeForm() {
    const { $, setEditingEleveId } = getCtx();
    setEditingEleveId?.(null);
    $("eleveFormPanel")?.classList.add("hidden");
    $("eleveForm")?.reset();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const { $, supabaseClient, canManageEleves, editingEleveId } = getCtx();
    if (!canManageEleves?.()) return;

    const nom = $("eleveNom").value.trim();
    const matricule = $("eleveMatricule").value.trim() || null;
    const statut = $("eleveStatut").value;
    let progression = parseInt($("eleveProgression").value, 10);
    if (Number.isNaN(progression)) progression = 0;
    progression = Math.max(0, Math.min(100, progression));
    const instructeur = $("eleveInstructeur").value.trim() || null;
    const notes = $("eleveNotes").value.trim() || null;

    if (!nom) {
      $("eleveFormError").textContent = "Le nom de l'élève est obligatoire.";
      return;
    }

    const payload = { nom, matricule, statut, progression, instructeur, notes, updated_at: new Date().toISOString() };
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

    $("eleveResults").innerHTML = `<div style="overflow-x:auto"><table class="member-table"><thead><tr><th>Élève</th><th>Statut</th><th>Progression</th><th>Instructeur</th><th>Notes</th>${allowManage ? "<th>Actions</th>" : ""}</tr></thead><tbody>${filtered.map((e) => {
      const pct = Math.max(0, Math.min(100, Number(e.progression ?? 0)));
      return `<tr>
        <td><div class="member-name"><span class="member-avatar">${escapeHTML((e.nom || "?").slice(0, 1).toUpperCase())}</span><div><div>${escapeHTML(e.nom)}</div><div style="font-size:10px;color:var(--muted)">${escapeHTML(e.matricule || "Sans matricule")}</div></div></div></td>
        <td>${statusBadge(e.statut)}</td>
        <td><div class="progress-wrap"><div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div><span style="font-size:10px;color:var(--muted)">${pct}%</span></div></td>
        <td>${escapeHTML(e.instructeur || "—")}</td>
        <td style="max-width:220px;color:var(--muted)">${escapeHTML(e.notes || "—")}</td>
        ${allowManage ? `<td style="white-space:nowrap"><button class="btn-ghost" type="button" onclick='window.SuiviElevesModule.openForm(${JSON.stringify(e).replace(/'/g, "&#39;")})'>Modifier</button> <button class="btn-danger" type="button" onclick="window.SuiviElevesModule.remove('${escapeHTML(e.id)}')">Suppr.</button></td>` : ""}
      </tr>`;
    }).join("")}</tbody></table></div>`;
  }

  window.SuiviElevesModule = { render, openForm, remove };
})();
