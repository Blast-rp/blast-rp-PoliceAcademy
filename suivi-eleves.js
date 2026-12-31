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

  function todayISO() {
    return new Date().toISOString().slice(0, 10);
  }

  function formatDateFR(isoDate) {
    if (!isoDate) return "—";
    const parts = String(isoDate).slice(0, 10).split("-");
    if (parts.length !== 3) return String(isoDate);
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function defaultPart() {
    return { etat: "a_faire", date: null };
  }

  function normalizePart(rawPart) {
    if (!rawPart) return defaultPart();
    // Compatibilité si une ancienne donnée avait une chaîne ("reussi", "rate", "a_faire")
    if (typeof rawPart === "string") {
      return {
        etat: ["a_faire", "reussi", "rate"].includes(rawPart) ? rawPart : "a_faire",
        date: null
      };
    }
    if (typeof rawPart === "object") {
      const etat = ["a_faire", "reussi", "rate"].includes(rawPart.etat) ? rawPart.etat : "a_faire";
      const date = etat === "a_faire" ? null : (rawPart.date ? String(rawPart.date).slice(0, 10) : null);
      return { etat, date };
    }
    return defaultPart();
  }

  function defaultFormations() {
    const obj = {};
    FORMATIONS_DEF.forEach((f) => {
      obj[f.key] = { theorie: defaultPart(), pratique: defaultPart() };
    });
    return obj;
  }

  function normalizeFormations(raw) {
    const base = defaultFormations();
    if (!raw || typeof raw !== "object") return base;
    FORMATIONS_DEF.forEach((f) => {
      if (raw[f.key] && typeof raw[f.key] === "object") {
        base[f.key] = {
          theorie: normalizePart(raw[f.key].theorie),
          pratique: normalizePart(raw[f.key].pratique)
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
      if (f[item.key].theorie.etat === "reussi") passed++;
      if (f[item.key].pratique.etat === "reussi") passed++;
    });
    return Math.round((passed / total) * 100);
  }

  function stateLabel(etat) {
    if (etat === "reussi") return "Réussi";
    if (etat === "rate") return "Raté";
    return "À faire";
  }

  function stateStyle(etat) {
    if (etat === "reussi") return "color:var(--green);border-color:#28644f;background:#102b25";
    if (etat === "rate") return "color:#e99da5;border-color:#653a42;background:#2b171d";
    return "color:var(--muted);border-color:var(--line);background:#0f1927";
  }

  function statusBadge(statut) {
    if (statut === "Validé") return `<span class="status-pill ok">Validé</span>`;
    if (statut === "À revoir") return `<span class="status-pill warn">À revoir</span>`;
    if (statut === "Abandon") return `<span class="status-pill bad">Abandon</span>`;
    return `<span class="status-pill">En formation</span>`;
  }

  function renderPartDetail(tagLetter, partNameFR, partObj) {
    const { escapeHTML } = getCtx();
    const dateTxt = partObj.etat === "a_faire" ? "" : ` (${formatDateFR(partObj.date)})`;
    return `<span title="${escapeHTML(partNameFR)} : ${stateLabel(partObj.etat)}${partObj.date ? " le " + formatDateFR(partObj.date) : ""}" style="display:inline-flex;align-items:center;gap:3px;padding:1px 5px;border-radius:4px;border:1px solid;font-size:9px;${stateStyle(partObj.etat)}">
      <strong>${tagLetter}</strong><span>${stateLabel(partObj.etat)}${escapeHTML(dateTxt)}</span>
    </span>`;
  }

  function renderFormationsSummary(formations) {
    const { escapeHTML } = getCtx();
    const f = normalizeFormations(formations);
    return `<div style="display:grid;grid-template-columns:repeat(2,minmax(190px,1fr));gap:6px;min-width:390px">` +
      FORMATIONS_DEF.map((item) => {
        const th = f[item.key].theorie;
        const pr = f[item.key].pratique;
        return `<div style="padding:6px 8px;border:1px solid var(--line);border-radius:6px;background:#0e1826;display:flex;flex-direction:column;gap:4px">
          <div style="font-size:10px;font-weight:700;color:#dbe5f1">${escapeHTML(item.label)}</div>
          <div style="display:flex;flex-wrap:wrap;gap:4px">
            ${renderPartDetail("T", "Théorie", th)}
            ${renderPartDetail("P", "Pratique", pr)}
          </div>
        </div>`;
      }).join("") +
      `</div>`;
  }

  function renderFormationsFields() {
    const { escapeHTML } = getCtx();
    return FORMATIONS_DEF.map((item) => `
      <div style="padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:#0d1624;display:grid;gap:8px">
        <div style="font-size:11px;font-weight:700;color:#dcecff">${escapeHTML(item.label)}</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;align-items:center">
          <div style="display:flex;gap:6px;align-items:center">
            <select data-f-key="${item.key}" data-f-part="theorie" data-f-field="etat" style="flex:1;padding:6px 8px;border:1px solid var(--line);border-radius:6px;background:#0b1420;color:#edf3fa;font-size:11px">
              <option value="a_faire">Théorie : À faire</option>
              <option value="reussi">Théorie : Réussi</option>
              <option value="rate">Théorie : Raté</option>
            </select>
            <input type="date" data-f-key="${item.key}" data-f-part="theorie" data-f-field="date" title="Date réussite ou échec théorie" style="padding:5px 7px;border:1px solid var(--line);border-radius:6px;background:#0b1420;color:#edf3fa;font-size:11px">
          </div>
          <div style="display:flex;gap:6px;align-items:center">
            <select data-f-key="${item.key}" data-f-part="pratique" data-f-field="etat" style="flex:1;padding:6px 8px;border:1px solid var(--line);border-radius:6px;background:#0b1420;color:#edf3fa;font-size:11px">
              <option value="a_faire">Pratique : À faire</option>
              <option value="reussi">Pratique : Réussi</option>
              <option value="rate">Pratique : Raté</option>
            </select>
            <input type="date" data-f-key="${item.key}" data-f-part="pratique" data-f-field="date" title="Date réussite ou échec pratique" style="padding:5px 7px;border:1px solid var(--line);border-radius:6px;background:#0b1420;color:#edf3fa;font-size:11px">
          </div>
        </div>
      </div>
    `).join("");
  }

  function bindFormationDateAutoFill() {
    document.querySelectorAll('select[data-f-field="etat"]').forEach((sel) => {
      sel.addEventListener("change", () => {
        const key = sel.getAttribute("data-f-key");
        const part = sel.getAttribute("data-f-part");
        const dateInput = document.querySelector(`input[data-f-key="${key}"][data-f-part="${part}"][data-f-field="date"]`);
        if (!dateInput) return;
        if (sel.value === "a_faire") {
          dateInput.value = "";
        } else if (!dateInput.value) {
          dateInput.value = todayISO();
        }
      });
    });
  }

  async function render() {
    const { $, canManageEleves, pageContent, crumb } = getCtx();
    if (crumb) crumb.textContent = "Suivi des élèves";
    const allowManage = typeof canManageEleves === "function" ? canManageEleves() : false;

    pageContent.innerHTML = `
      <div class="page-heading">
        <div><div class="eyebrow">Formation &amp; élèves · P.A.</div><h1 class="page-title">Suivi des élèves</h1><p class="page-desc">Date d'arrivée, résultats et dates des formations (Théorie &amp; Pratique) et commentaires.</p></div>
        ${allowManage ? '<button class="btn-primary" id="toggleEleveFormBtn" type="button">+ Ajouter un élève</button>' : '<div class="date-chip">LECTURE SEULE</div>'}
      </div>
      <section class="panel hidden" id="eleveFormPanel" style="margin-bottom:16px">
        <div class="panel-head"><h2 id="eleveFormTitle">Nouvel élève</h2><span>FICHE STAGIAIRE</span></div>
        <div class="panel-body">
          <form id="eleveForm">
            <div class="form-grid">
              <div class="field"><label for="eleveNom">Nom complet *</label><input id="eleveNom" type="text" required placeholder="Ex. John Doe"></div>
              <div class="field"><label for="eleveMatricule">Matricule</label><input id="eleveMatricule" type="text" placeholder="Ex. CD-104"></div>
              <div class="field"><label for="eleveDateArrivee">Date d'arrivée</label><input id="eleveDateArrivee" type="date"></div>
              <div class="field"><label for="eleveStatut">Statut global</label>
                <select id="eleveStatut">
                  <option value="En formation">En formation</option>
                  <option value="Validé">Validé</option>
                  <option value="À revoir">À revoir</option>
                  <option value="Abandon">Abandon</option>
                </select>
              </div>
              <div class="field" style="grid-column:1 / -1"><label for="eleveInstructeur">Instructeur référent</label><input id="eleveInstructeur" type="text" placeholder="Nom de l'instructeur"></div>
              <div class="field" style="grid-column:1 / -1">
                <label>Formations — État &amp; Date (Réussi / Raté / À faire)</label>
                <div id="formationsFields" style="display:grid;gap:7px;margin-top:4px">${renderFormationsFields()}</div>
              </div>
              <div class="field" style="grid-column:1 / -1"><label for="eleveCommentaire">Espace commentaire</label><textarea id="eleveCommentaire" placeholder="Commentaire général, points forts, points à travailler…"></textarea></div>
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
          <input id="eleveSearch" type="search" placeholder="Rechercher un élève, matricule, instructeur ou commentaire…">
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
      bindFormationDateAutoFill();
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
    $("eleveDateArrivee").value = (eleve?.date_arrivee || todayISO()).slice(0, 10);
    $("eleveStatut").value = eleve?.statut || "En formation";
    $("eleveInstructeur").value = eleve?.instructeur || currentMember?.display_name || "";
    $("eleveCommentaire").value = eleve?.commentaire || eleve?.notes || "";

    const norm = normalizeFormations(eleve?.formations);
    FORMATIONS_DEF.forEach((item) => {
      ["theorie", "pratique"].forEach((part) => {
        const pObj = norm[item.key][part];
        const sel = document.querySelector(`select[data-f-key="${item.key}"][data-f-part="${part}"][data-f-field="etat"]`);
        const dt = document.querySelector(`input[data-f-key="${item.key}"][data-f-part="${part}"][data-f-field="date"]`);
        if (sel) sel.value = pObj.etat;
        if (dt) dt.value = pObj.date || "";
      });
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
    FORMATIONS_DEF.forEach((item) => {
      ["theorie", "pratique"].forEach((part) => {
        const sel = document.querySelector(`select[data-f-key="${item.key}"][data-f-part="${part}"][data-f-field="etat"]`);
        const dt = document.querySelector(`input[data-f-key="${item.key}"][data-f-part="${part}"][data-f-field="date"]`);
        const etat = sel ? sel.value : "a_faire";
        let dateVal = dt && dt.value ? dt.value : null;
        if (etat === "a_faire") {
          dateVal = null;
        } else if (!dateVal) {
          dateVal = todayISO();
        }
        f[item.key][part] = { etat, date: dateVal };
      });
    });
    return f;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const { $, supabaseClient, canManageEleves, editingEleveId } = getCtx();
    if (!canManageEleves?.()) return;

    const nom = $("eleveNom").value.trim();
    const matricule = $("eleveMatricule").value.trim() || null;
    const date_arrivee = $("eleveDateArrivee").value || todayISO();
    const instructeur = $("eleveInstructeur").value.trim() || null;
    const commentaire = $("eleveCommentaire").value.trim() || null;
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
      date_arrivee,
      statut,
      progression,
      instructeur,
      commentaire,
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
      const comm = e.commentaire || e.notes || "";
      const matchText = !q ||
        (e.nom || "").toLowerCase().includes(q) ||
        (e.matricule || "").toLowerCase().includes(q) ||
        (e.instructeur || "").toLowerCase().includes(q) ||
        comm.toLowerCase().includes(q);
      const matchStatut = !st || e.statut === st;
      return matchText && matchStatut;
    });

    if ($("eleveCount")) $("eleveCount").textContent = filtered.length + " / " + (elevesList || []).length + " ÉLÈVE(S)";
    if (!filtered.length) {
      $("eleveResults").innerHTML = '<div class="empty">Aucun élève trouvé.</div>';
      return;
    }

    $("eleveResults").innerHTML = `<div style="overflow-x:auto"><table class="member-table"><thead><tr><th>Élève</th><th>Arrivée</th><th>Statut</th><th>Progression</th><th>Formations &amp; dates</th><th>Commentaire</th>${allowManage ? "<th>Actions</th>" : ""}</tr></thead><tbody>${filtered.map((e) => {
      const pct = e.formations ? computeProgress(e.formations) : Math.max(0, Math.min(100, Number(e.progression ?? 0)));
      const comm = e.commentaire || e.notes || "—";
      return `<tr>
        <td><div class="member-name"><span class="member-avatar">${escapeHTML((e.nom || "?").slice(0, 1).toUpperCase())}</span><div><div>${escapeHTML(e.nom)}</div><div style="font-size:10px;color:var(--muted)">${escapeHTML(e.matricule || "Sans matricule")} · ${escapeHTML(e.instructeur || "—")}</div></div></div></td>
        <td style="white-space:nowrap">${escapeHTML(formatDateFR(e.date_arrivee || e.created_at))}</td>
        <td>${statusBadge(e.statut)}</td>
        <td><div class="progress-wrap"><div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div><span style="font-size:10px;color:var(--muted)">${pct}%</span></div></td>
        <td>${renderFormationsSummary(e.formations)}</td>
        <td style="max-width:220px;color:#c7d6e8">${escapeHTML(comm)}</td>
        ${allowManage ? `<td style="white-space:nowrap"><button class="btn-ghost" type="button" onclick='window.SuiviElevesModule.openForm(${JSON.stringify(e).replace(/'/g, "&#39;")})'>Modifier</button> <button class="btn-danger" type="button" onclick="window.SuiviElevesModule.remove('${escapeHTML(e.id)}')">Suppr.</button></td>` : ""}
      </tr>`;
    }).join("")}</tbody></table></div>`;
  }

  window.SuiviElevesModule = { render, openForm, remove };
})();
