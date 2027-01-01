(function () {
  const FORMATIONS_DEF = [
    { key: "test_psychologique", label: "Test Psychologique" },
    { key: "istc", label: "I.S.T.C" },
    { key: "radio_communication", label: "Radio & Communication" },
    { key: "procedure", label: "Procédure" },
    { key: "intervention", label: "Intervention" },
    { key: "first_lincoln", label: "First Lincoln" }
  ];

  const LOCAL_ARCHIVE_KEY = "mdt_pa_eleves_archives_v1";
  let fallbackArchiveIds = null;

  function getCtx() {
    return window.MDTApp || {};
  }

  function perms() {
    const p = getCtx().currentPermissions || {};
    return {
      canAddEleve: !!p.can_add_eleve,
      canEditTP: !!p.can_edit_eleve_tp,
      canEditDates: !!p.can_edit_eleve_dates,
      canAddComment: !!p.can_add_eleve_comment,
      canDeleteComment: !!p.can_delete_eleve_comment,
      canDeleteFiche: !!p.can_delete_eleve_fiche
    };
  }

  function canArchiveEleve() {
    const p = getCtx().currentPermissions || {};
    if (typeof p.can_archive_eleve === "boolean") {
      return p.can_archive_eleve;
    }
    return !!(
      p.can_manage_courses ||
      p.can_manage_members ||
      p.can_edit_permissions ||
      window.MDTApp?.canManageEleves?.()
    );
  }

  function loadFallbackArchives() {
    if (Array.isArray(fallbackArchiveIds)) return fallbackArchiveIds;
    try {
      const raw = localStorage.getItem(LOCAL_ARCHIVE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      fallbackArchiveIds = Array.isArray(parsed) ? parsed.map(String) : [];
    } catch (_) {
      fallbackArchiveIds = [];
    }
    return fallbackArchiveIds;
  }

  function saveFallbackArchives(ids) {
    fallbackArchiveIds = [...new Set(ids.map(String))];
    try {
      localStorage.setItem(LOCAL_ARCHIVE_KEY, JSON.stringify(fallbackArchiveIds));
    } catch (_) {}
  }

  function isArchived(eleve) {
    if (!eleve) return false;
    if (typeof eleve.archive === "boolean") return eleve.archive;
    if (typeof eleve.archived === "boolean") return eleve.archived;
    return loadFallbackArchives().includes(String(eleve.id));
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

  function formatDateTimeFR(isoStr) {
    if (!isoStr) return "—";
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return formatDateFR(isoStr);
    return d.toLocaleString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function defaultPart() {
    return { etat: "a_faire", date: null };
  }

  function normalizePart(rawPart) {
    if (!rawPart) return defaultPart();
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

  function normalizeCommentaires(eleve) {
    if (!eleve) return [];
    if (Array.isArray(eleve.commentaires)) {
      return eleve.commentaires.map((c, idx) => ({
        id: c.id || `cmt_${idx}_${c.date || ""}`,
        texte: String(c.texte || ""),
        auteur: c.auteur || "Instructeur",
        date: c.date || eleve.updated_at || eleve.created_at || new Date().toISOString()
      }));
    }
    const legacy = eleve.commentaire || eleve.notes;
    if (legacy && String(legacy).trim()) {
      return [{
        id: "cmt_legacy",
        texte: String(legacy).trim(),
        auteur: eleve.instructeur || "Instructeur",
        date: eleve.updated_at || eleve.created_at || new Date().toISOString()
      }];
    }
    return [];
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

  function statusBadge(statut, archived = false) {
    const archTag = archived ? ` <span class="status-pill" style="margin-left:4px;opacity:.85">Archivé</span>` : "";
    if (statut === "Validé") return `<span class="status-pill ok">Validé</span>${archTag}`;
    if (statut === "À revoir") return `<span class="status-pill warn">À revoir</span>${archTag}`;
    if (statut === "Abandon") return `<span class="status-pill bad">Abandon</span>${archTag}`;
    return `<span class="status-pill">En formation</span>${archTag}`;
  }

  function renderFormationsCompact(formations) {
    const { escapeHTML } = getCtx();
    const f = normalizeFormations(formations);
    return `<div style="display:flex;flex-wrap:wrap;gap:4px;min-width:190px">` +
      FORMATIONS_DEF.map((item) => {
        const th = f[item.key].theorie;
        const pr = f[item.key].pratique;
        return `<span title="${escapeHTML(item.label)} — T: ${stateLabel(th.etat)} (${formatDateFR(th.date)}) | P: ${stateLabel(pr.etat)} (${formatDateFR(pr.date)})" style="display:inline-flex;align-items:center;gap:3px;padding:3px 6px;border-radius:5px;border:1px solid var(--line);background:#0e1826;font-size:9px;white-space:nowrap">
          <span style="color:#c7d6e8">${escapeHTML(item.label.split(" ")[0])}</span>
          <span style="padding:1px 4px;border-radius:3px;border:1px solid;${stateStyle(th.etat)}">T</span>
          <span style="padding:1px 4px;border-radius:3px;border:1px solid;${stateStyle(pr.etat)}">P</span>
        </span>`;
      }).join("") +
      `</div>`;
  }

  function renderFormationsFields(formations, isNew) {
    const { escapeHTML } = getCtx();
    const { canEditTP, canEditDates } = perms();
    const allowTP = isNew ? true : canEditTP;
    const allowDates = isNew ? true : canEditDates;
    const norm = normalizeFormations(formations);

    return FORMATIONS_DEF.map((item) => {
      const th = norm[item.key].theorie;
      const pr = norm[item.key].pratique;
      return `
        <div style="padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:#0d1624;display:grid;gap:8px;min-width:0">
          <div style="font-size:11px;font-weight:700;color:#dcecff">${escapeHTML(item.label)}</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,195px),1fr));gap:8px;align-items:center">
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;min-width:0">
              <select data-f-key="${item.key}" data-f-part="theorie" data-f-field="etat" ${allowTP ? "" : "disabled"} style="flex:1 1 115px;min-width:0;padding:6px 8px;border:1px solid var(--line);border-radius:6px;background:#0b1420;color:#edf3fa;font-size:11px">
                <option value="a_faire" ${th.etat === "a_faire" ? "selected" : ""}>Théorie : À faire</option>
                <option value="reussi" ${th.etat === "reussi" ? "selected" : ""}>Théorie : Réussi</option>
                <option value="rate" ${th.etat === "rate" ? "selected" : ""}>Théorie : Raté</option>
              </select>
              <input type="date" data-f-key="${item.key}" data-f-part="theorie" data-f-field="date" value="${escapeHTML(th.date || "")}" ${allowDates ? "" : "disabled"} title="Date réussite ou échec théorie" style="flex:0 1 125px;min-width:0;padding:5px 7px;border:1px solid var(--line);border-radius:6px;background:#0b1420;color:#edf3fa;font-size:11px">
            </div>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;min-width:0">
              <select data-f-key="${item.key}" data-f-part="pratique" data-f-field="etat" ${allowTP ? "" : "disabled"} style="flex:1 1 115px;min-width:0;padding:6px 8px;border:1px solid var(--line);border-radius:6px;background:#0b1420;color:#edf3fa;font-size:11px">
                <option value="a_faire" ${pr.etat === "a_faire" ? "selected" : ""}>Pratique : À faire</option>
                <option value="reussi" ${pr.etat === "reussi" ? "selected" : ""}>Pratique : Réussi</option>
                <option value="rate" ${pr.etat === "rate" ? "selected" : ""}>Pratique : Raté</option>
              </select>
              <input type="date" data-f-key="${item.key}" data-f-part="pratique" data-f-field="date" value="${escapeHTML(pr.date || "")}" ${allowDates ? "" : "disabled"} title="Date réussite ou échec pratique" style="flex:0 1 125px;min-width:0;padding:5px 7px;border:1px solid var(--line);border-radius:6px;background:#0b1420;color:#edf3fa;font-size:11px">
            </div>
          </div>
        </div>`;
    }).join("");
  }

  function renderCommentsList(eleve, commentaires) {
    const { escapeHTML } = getCtx();
    const { canDeleteComment } = perms();
    if (!commentaires.length) {
      return `<div class="empty" style="padding:14px">Aucun commentaire pour cet élève.</div>`;
    }
    return commentaires.slice().reverse().map((c) => `
      <div style="padding:10px 12px;border:1px solid var(--line);border-radius:7px;background:#0d1624;margin-bottom:8px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;font-size:10px;color:var(--muted)">
          <div><strong style="color:#a9c7eb">${escapeHTML(c.auteur || "Instructeur")}</strong> · <span>${escapeHTML(formatDateTimeFR(c.date))}</span></div>
          ${canDeleteComment && eleve?.id ? `<button class="btn-danger" type="button" onclick="window.SuiviElevesModule.deleteComment('${escapeHTML(eleve.id)}','${escapeHTML(c.id)}')">Supprimer</button>` : ""}
        </div>
        <div style="font-size:12px;color:#dbe5f1;white-space:pre-wrap;line-height:1.5;word-break:break-word">${escapeHTML(c.texte || "")}</div>
      </div>
    `).join("");
  }

  function bindFormationDateAutoFill(isNew) {
    const { canEditDates } = perms();
    const allowDates = isNew ? true : canEditDates;
    if (!allowDates) return;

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
    const { $, pageContent, crumb } = getCtx();
    const { canAddEleve } = perms();
    if (crumb) crumb.textContent = "Suivi des élèves";

    pageContent.innerHTML = `
      <div class="page-heading">
        <div><div class="eyebrow">Formation &amp; élèves · P.A.</div><h1 class="page-title">Suivi des élèves</h1><p class="page-desc">Cliquez sur « Ouvrir la fiche » pour consulter et gérer les formations, dates et commentaires.</p></div>
        ${canAddEleve ? '<button class="btn-primary" id="newEleveBtn" type="button">+ Ajouter un élève</button>' : ""}
      </div>
      <div id="eleveListView">
        <section class="panel">
          <div class="panel-head"><h2>Registre des élèves</h2><span id="eleveCount">CHARGEMENT…</span></div>
          <div class="toolbar">
            <input id="eleveSearch" type="search" placeholder="Rechercher un élève, matricule ou instructeur…">
            <select id="eleveArchiveFilter">
              <option value="actifs">Élèves actifs</option>
              <option value="archives">Archives</option>
              <option value="tous">Tous les dossiers</option>
            </select>
            <select id="eleveStatutFilter">
              <option value="">Tous les statuts</option>
              <option value="En formation">En formation</option>
              <option value="Validé">Validé</option>
              <option value="À revoir">À revoir</option>
              <option value="Abandon">Abandon</option>
            </select>
          </div>
          <div id="eleveResults"><div class="empty">Chargement des élèves…</div></div>
        </section>
      </div>
      <div id="eleveFicheView" class="hidden"></div>`;

    if (canAddEleve) {
      $("newEleveBtn").addEventListener("click", () => openFiche(null));
    }
    await loadList();
  }

  function backToList() {
    const { $ } = getCtx();
    $("eleveFicheView")?.classList.add("hidden");
    $("eleveListView")?.classList.remove("hidden");
    if ($("newEleveBtn")) $("newEleveBtn").classList.remove("hidden");
  }

  async function setArchiveState(eleveId, nextArchived) {
    const { supabaseClient, elevesList, setElevesList } = getCtx();
    if (!canArchiveEleve()) return;

    const currentList = elevesList || [];
    const target = currentList.find((e) => String(e.id) === String(eleveId));
    if (!target) return;

    const actionLabel = nextArchived ? "archiver" : "ressortir des archives";
    if (!confirm(`Voulez-vous vraiment ${actionLabel} la fiche de ${target.nom} ?`)) return;

    const updatedAt = new Date().toISOString();
    let updatedRecord = { ...target, archive: Boolean(nextArchived), updated_at: updatedAt };

    const { data, error } = await supabaseClient
      .from("pa_eleves")
      .update({ archive: Boolean(nextArchived), updated_at: updatedAt })
      .eq("id", eleveId)
      .select()
      .single();

    if (error) {
      const ids = loadFallbackArchives();
      if (nextArchived) {
        saveFallbackArchives([...ids, String(eleveId)]);
      } else {
        saveFallbackArchives(ids.filter((id) => String(id) !== String(eleveId)));
      }
    } else if (data) {
      updatedRecord = data;
    }

    const nextList = currentList.map((e) => (String(e.id) === String(eleveId) ? updatedRecord : e));
    setElevesList?.(nextList);

    const ficheVisible = !$("eleveFicheView")?.classList.contains("hidden");
    if (ficheVisible) {
      openFiche(updatedRecord);
    } else {
      filter();
    }
  }

  function openFiche(eleve) {
    const { $, escapeHTML, currentMember, setEditingEleveId } = getCtx();
    const { canEditTP, canEditDates, canAddComment, canDeleteFiche } = perms();
    const isNew = !eleve?.id;
    const canSaveFiche = isNew
      ? perms().canAddEleve
      : (canEditTP || canEditDates || canDeleteFiche || canArchiveEleve() || !!getCtx().currentPermissions?.can_manage_courses);
    setEditingEleveId?.(eleve?.id || null);

    $("eleveListView").classList.add("hidden");
    if ($("newEleveBtn")) $("newEleveBtn").classList.add("hidden");

    const pct = eleve?.formations ? computeProgress(eleve.formations) : Math.max(0, Math.min(100, Number(eleve?.progression ?? 0)));
    const commentaires = normalizeCommentaires(eleve);
    const archived = !isNew && isArchived(eleve);
    const showArchiveBtn = !isNew && canArchiveEleve();
    const showDeleteBtn = !isNew && canDeleteFiche;

    const fiche = $("eleveFicheView");
    fiche.classList.remove("hidden");
    fiche.innerHTML = `
      <div style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <button class="btn-ghost" type="button" id="backToElevesBtn">← Retour à la liste des élèves</button>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          ${!isNew ? `<div class="date-chip">PROGRESSION : ${pct}%</div>` : ""}
          ${archived ? `<span class="status-pill warn">ARCHIVÉ</span>` : ""}
        </div>
      </div>
      <section class="panel" style="margin-bottom:16px">
        <div class="panel-head">
          <h2>${isNew ? "Nouvelle fiche élève" : "Fiche de " + escapeHTML(eleve.nom)}</h2>
          <span>${isNew ? "CRÉATION" : "ARRIVÉ LE " + formatDateFR(eleve.date_arrivee || eleve.created_at)}</span>
        </div>
        <div class="panel-body">
          <form id="ficheForm">
            <div class="form-grid">
              <div class="field">
                <label for="fNom">Nom complet *</label>
                <input id="fNom" type="text" required value="${escapeHTML(eleve?.nom || "")}" ${canSaveFiche ? "" : "disabled"}>
              </div>
              <div class="field">
                <label for="fMatricule">Matricule</label>
                <input id="fMatricule" type="text" value="${escapeHTML(eleve?.matricule || "")}" placeholder="Ex. CD-104" ${canSaveFiche ? "" : "disabled"}>
              </div>
              <div class="field">
                <label for="fDateArrivee">Date d'arrivée</label>
                <input id="fDateArrivee" type="date" value="${escapeHTML((eleve?.date_arrivee || todayISO()).slice(0, 10))}" ${canSaveFiche ? "" : "disabled"}>
              </div>
              <div class="field">
                <label for="fStatut">Statut global</label>
                <select id="fStatut" ${canSaveFiche ? "" : "disabled"}>
                  <option value="En formation" ${(eleve?.statut || "En formation") === "En formation" ? "selected" : ""}>En formation</option>
                  <option value="Validé" ${eleve?.statut === "Validé" ? "selected" : ""}>Validé</option>
                  <option value="À revoir" ${eleve?.statut === "À revoir" ? "selected" : ""}>À revoir</option>
                  <option value="Abandon" ${eleve?.statut === "Abandon" ? "selected" : ""}>Abandon</option>
                </select>
              </div>
              <div class="field" style="grid-column:1 / -1">
                <label for="fInstructeur">Instructeur référent</label>
                <input id="fInstructeur" type="text" value="${escapeHTML(eleve?.instructeur || currentMember?.display_name || "")}" ${canSaveFiche ? "" : "disabled"}>
              </div>
              <div class="field" style="grid-column:1 / -1">
                <label>Formations (Théorique &amp; Pratique + dates de réussite / échec — modifiable à tout moment)</label>
                <div style="display:grid;gap:7px;margin-top:4px">${renderFormationsFields(eleve?.formations, isNew)}</div>
              </div>
            </div>
            <div id="ficheError" style="color:var(--red);font-size:11px;margin-bottom:10px"></div>
            <div class="form-actions" style="justify-content:space-between">
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                ${showArchiveBtn ? (
                  archived
                    ? `<button class="btn-ghost" type="button" id="toggleArchiveBtn">Ressortir la carte (Désarchiver)</button>`
                    : `<button class="btn-ghost" type="button" id="toggleArchiveBtn">Archiver l'élève</button>`
                ) : ""}
                ${showDeleteBtn ? `<button class="btn-danger" type="button" id="deleteFicheBtn">Supprimer la fiche</button>` : ""}
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button class="btn-ghost" type="button" id="cancelFicheBtn">Fermer</button>
                ${canSaveFiche ? `<button class="btn-primary" type="submit" id="saveFicheBtn">Enregistrer</button>` : ""}
              </div>
            </div>
          </form>
        </div>
      </section>

      ${!isNew ? `
        <section class="panel">
          <div class="panel-head"><h2>Commentaires (${commentaires.length})</h2><span>HISTORIQUE</span></div>
          <div class="panel-body">
            ${canAddComment ? `
              <div style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap">
                <textarea id="newCommentText" placeholder="Ajouter un commentaire sur cet élève…" style="flex:1 1 200px;min-width:0;min-height:60px;padding:9px 11px;border:1px solid var(--line);border-radius:7px;background:#0b1420;color:#edf3fa;font-size:12px;resize:vertical"></textarea>
                <button class="btn-primary" type="button" id="addCommentBtn" style="align-self:flex-end">Ajouter</button>
              </div>` : ""}
            <div id="commentsContainer">${renderCommentsList(eleve, commentaires)}</div>
          </div>
        </section>` : ""}
    `;

    $("backToElevesBtn").addEventListener("click", backToList);
    $("cancelFicheBtn").addEventListener("click", backToList);

    if (canSaveFiche) {
      bindFormationDateAutoFill(isNew);
      $("ficheForm").addEventListener("submit", (e) => handleSaveFiche(e, eleve));
    }
    if (!isNew) {
      if (showArchiveBtn) {
        $("toggleArchiveBtn")?.addEventListener("click", () => setArchiveState(eleve.id, !archived));
      }
      if (showDeleteBtn) {
        $("deleteFicheBtn")?.addEventListener("click", () => remove(eleve.id));
      }
      if (canAddComment) {
        $("addCommentBtn")?.addEventListener("click", () => handleAddComment(eleve));
      }
    }
  }

  function readFormationsFromFiche(existingFormations, isNew) {
    const { canEditTP, canEditDates } = perms();
    const allowTP = isNew ? true : canEditTP;
    const allowDates = isNew ? true : canEditDates;
    const prev = normalizeFormations(existingFormations);
    const f = defaultFormations();

    FORMATIONS_DEF.forEach((item) => {
      ["theorie", "pratique"].forEach((part) => {
        const prevPart = prev[item.key][part];
        const sel = document.querySelector(`select[data-f-key="${item.key}"][data-f-part="${part}"][data-f-field="etat"]`);
        const dt = document.querySelector(`input[data-f-key="${item.key}"][data-f-part="${part}"][data-f-field="date"]`);

        const etat = allowTP && sel ? sel.value : prevPart.etat;
        let dateVal = allowDates && dt ? (dt.value || null) : prevPart.date;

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

  async function handleSaveFiche(event, existingEleve) {
    event.preventDefault();
    const { $, supabaseClient, editingEleveId } = getCtx();
    const isNew = !editingEleveId;
    if (isNew && !perms().canAddEleve) return;

    const nom = $("fNom").value.trim();
    const matricule = $("fMatricule").value.trim() || null;
    const date_arrivee = $("fDateArrivee").value || todayISO();
    const instructeur = $("fInstructeur").value.trim() || null;
    const formations = readFormationsFromFiche(existingEleve?.formations, isNew);
    const progression = computeProgress(formations);
    const statut = $("fStatut").value;

    if (!nom) {
      $("ficheError").textContent = "Le nom de l'élève est obligatoire.";
      return;
    }

    const payload = {
      nom,
      matricule,
      date_arrivee,
      statut,
      progression,
      instructeur,
      formations,
      updated_at: new Date().toISOString()
    };

    if (isNew) {
      payload.commentaires = [];
      payload.archive = false;
    }

    $("saveFicheBtn").disabled = true;
    $("ficheError").textContent = "";

    const query = editingEleveId
      ? supabaseClient.from("pa_eleves").update(payload).eq("id", editingEleveId).select().single()
      : supabaseClient.from("pa_eleves").insert([payload]).select().single();

    const { data, error } = await query;
    $("saveFicheBtn").disabled = false;
    if (error) {
      $("ficheError").textContent = "Erreur d'enregistrement : " + error.message;
      return;
    }

    await loadList();
    openFiche(data || { ...existingEleve, ...payload });
  }

  async function handleAddComment(eleve) {
    const { $, supabaseClient, currentMember } = getCtx();
    if (!perms().canAddComment) return;
    const input = $("newCommentText");
    const texte = (input?.value || "").trim();
    if (!texte) return;

    const existing = normalizeCommentaires(eleve);
    const updated = [
      ...existing,
      {
        id: "cmt_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
        texte,
        auteur: currentMember?.display_name || "Instructeur",
        date: new Date().toISOString()
      }
    ];

    $("addCommentBtn").disabled = true;
    const { data, error } = await supabaseClient
      .from("pa_eleves")
      .update({
        commentaires: updated,
        commentaire: texte,
        updated_at: new Date().toISOString()
      })
      .eq("id", eleve.id)
      .select()
      .single();

    $("addCommentBtn").disabled = false;
    if (error) {
      alert("Erreur lors de l'ajout du commentaire : " + error.message);
      return;
    }

    await loadList();
    openFiche(data || { ...eleve, commentaires: updated, commentaire: texte });
  }

  async function deleteComment(eleveId, commentId) {
    const { supabaseClient, elevesList } = getCtx();
    if (!perms().canDeleteComment) return;
    if (!confirm("Supprimer ce commentaire ?")) return;

    const eleve = (elevesList || []).find((e) => String(e.id) === String(eleveId));
    if (!eleve) return;

    const remaining = normalizeCommentaires(eleve).filter((c) => String(c.id) !== String(commentId));
    const latestText = remaining.length ? remaining[remaining.length - 1].texte : null;

    const { data, error } = await supabaseClient
      .from("pa_eleves")
      .update({
        commentaires: remaining,
        commentaire: latestText,
        updated_at: new Date().toISOString()
      })
      .eq("id", eleveId)
      .select()
      .single();

    if (error) {
      alert("Erreur lors de la suppression du commentaire : " + error.message);
      return;
    }

    await loadList();
    openFiche(data || { ...eleve, commentaires: remaining, commentaire: latestText });
  }

  async function remove(id) {
    const { supabaseClient } = getCtx();
    if (!perms().canDeleteFiche) return;
    if (!confirm("Supprimer définitivement cette fiche élève ?")) return;
    const { error } = await supabaseClient.from("pa_eleves").delete().eq("id", id);
    if (error) {
      alert("Erreur de suppression : " + error.message);
      return;
    }
    saveFallbackArchives(loadFallbackArchives().filter((x) => String(x) !== String(id)));
    backToList();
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
    $("eleveArchiveFilter")?.removeEventListener("change", filter);
    $("eleveStatutFilter")?.removeEventListener("change", filter);
    $("eleveSearch")?.addEventListener("input", filter);
    $("eleveArchiveFilter")?.addEventListener("change", filter);
    $("eleveStatutFilter")?.addEventListener("change", filter);
    filter();
  }

  function filter() {
    const { $, escapeHTML, elevesList } = getCtx();
    const q = ($("eleveSearch")?.value || "").toLowerCase();
    const archMode = ($("eleveArchiveFilter")?.value || "actifs");
    const st = ($("eleveStatutFilter")?.value || "");

    const all = elevesList || [];
    const filtered = all.filter((e) => {
      const archived = isArchived(e);
      if (archMode === "actifs" && archived) return false;
      if (archMode === "archives" && !archived) return false;

      const matchText = !q ||
        (e.nom || "").toLowerCase().includes(q) ||
        (e.matricule || "").toLowerCase().includes(q) ||
        (e.instructeur || "").toLowerCase().includes(q);
      const matchStatut = !st || e.statut === st;
      return matchText && matchStatut;
    });

    const archCount = all.filter(isArchived).length;
    if ($("eleveCount")) {
      $("eleveCount").textContent = `${filtered.length} AFFICHÉ(S) · ${archCount} ARCHIVÉ(S)`;
    }
    if (!filtered.length) {
      $("eleveResults").innerHTML = archMode === "archives"
        ? '<div class="empty">Aucun élève archivé pour le moment.</div>'
        : '<div class="empty">Aucun élève trouvé.</div>';
      return;
    }

    $("eleveResults").innerHTML = `<div style="overflow-x:auto"><table class="member-table"><thead><tr><th>Élève</th><th>Arrivée</th><th>Statut</th><th>Progression</th><th>Formations</th><th>Action</th></tr></thead><tbody>${filtered.map((e) => {
      const pct = e.formations ? computeProgress(e.formations) : Math.max(0, Math.min(100, Number(e.progression ?? 0)));
      const archived = isArchived(e);
      return `<tr>
        <td><div class="member-name"><span class="member-avatar">${escapeHTML((e.nom || "?").slice(0, 1).toUpperCase())}</span><div><div>${escapeHTML(e.nom)}</div><div style="font-size:10px;color:var(--muted)">${escapeHTML(e.matricule || "Sans matricule")} · ${escapeHTML(e.instructeur || "—")}</div></div></div></td>
        <td style="white-space:nowrap">${escapeHTML(formatDateFR(e.date_arrivee || e.created_at))}</td>
        <td>${statusBadge(e.statut, archived)}</td>
        <td><div class="progress-wrap"><div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div><span style="font-size:10px;color:var(--muted)">${pct}%</span></div></td>
        <td>${renderFormationsCompact(e.formations)}</td>
        <td style="white-space:nowrap"><div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn-primary" type="button" onclick='window.SuiviElevesModule.openFiche(${JSON.stringify(e).replace(/'/g, "&#39;")})'>Ouvrir la fiche</button>
          ${canArchiveEleve() ? `<button class="btn-ghost" type="button" onclick="window.SuiviElevesModule.setArchiveState('${escapeHTML(e.id)}', ${!archived})">${archived ? "Ressortir" : "Archiver"}</button>` : ""}
        </div></td>
      </tr>`;
    }).join("")}</tbody></table></div>`;
  }

  window.SuiviElevesModule = { render, openFiche, remove, deleteComment, setArchiveState };
})();
