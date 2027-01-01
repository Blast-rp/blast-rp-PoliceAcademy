(function () {
  const LOCAL_STORAGE_KEY = "mdt_pa_recrutement_candidats_v2";
  const LOCAL_CONFIG_KEY = "mdt_pa_recrutement_config_v1";

  const DEFAULT_ENTRETIEN_QUESTIONS = [
    {
      id: "ent_1",
      label: "Présentation & motivation",
      prompt: "Présentez-vous brièvement et expliquez ce qui vous motive à intégrer le LSPD.",
      maxPoints: 5
    },
    {
      id: "ent_2",
      label: "Gestion du stress & sang-froid",
      prompt: "Comment réagissez-vous face à une situation tendue ou imprévue sur le terrain ?",
      maxPoints: 5
    },
    {
      id: "ent_3",
      label: "Discipline & chaîne de commandement",
      prompt: "Quelle est votre vision de la hiérarchie et du respect des ordres ?",
      maxPoints: 5
    },
    {
      id: "ent_4",
      label: "Esprit d'équipe & communication",
      prompt: "Comment travaillez-vous en binôme ou avec d'autres unités en intervention ?",
      maxPoints: 5
    }
  ];

  const DEFAULT_VEHICULE_QUESTIONS = [
    {
      id: "veh_1",
      label: "Contrôle du véhicule & trajectoires",
      prompt: "Maîtrise de l'accélération, du freinage et des trajectoires sans perte de contrôle.",
      maxPoints: 5
    },
    {
      id: "veh_2",
      label: "Respect du code & sécurité routière",
      prompt: "Vigilance envers les autres usagers, piétons et zones sensibles.",
      maxPoints: 5
    },
    {
      id: "veh_3",
      label: "Communication radio en conduite",
      prompt: "Clarté et concision des annonces pendant les manœuvres ou poursuites.",
      maxPoints: 5
    },
    {
      id: "veh_4",
      label: "Gestion des incidents / sorties de route",
      prompt: "Réactivité et remise en sécurité rapide après un choc ou une erreur.",
      maxPoints: 5
    }
  ];

  const DEFAULT_CONFIG = {
    entretienQuestions: DEFAULT_ENTRETIEN_QUESTIONS,
    vehiculeQuestions: DEFAULT_VEHICULE_QUESTIONS,
    seuilValidation: 24,
    seuilRevue: 16
  };

  let candidatsCache = [];
  let configCache = cloneConfig(DEFAULT_CONFIG);
  let activeCandidatId = null;
  let searchQuery = "";
  let decisionFilter = "ALL";
  let showConfigPanel = false;
  let showCreatePanel = false;
  let remoteTableAvailable = null;

  function getCtx() {
    return window.MDTApp || {};
  }

  function perms() {
    const p = getCtx().currentPermissions || {};
    return {
      canAddCandidat: !!p.can_add_recrutement_candidat,
      canDeleteCandidat: !!p.can_delete_recrutement_candidat,
      canEditPoints: !!p.can_edit_recrutement_points,
      canEditInfos: !!p.can_edit_recrutement_infos,
      canEditQuestions: !!p.can_edit_recrutement_questions
    };
  }

  function cloneConfig(cfg) {
    return {
      entretienQuestions: (Array.isArray(cfg?.entretienQuestions) && cfg.entretienQuestions.length
        ? cfg.entretienQuestions
        : DEFAULT_ENTRETIEN_QUESTIONS
      ).map((q, i) => ({
        id: String(q.id || `ent_${i + 1}`),
        label: String(q.label || `Question ${i + 1}`).trim(),
        prompt: String(q.prompt || "").trim(),
        maxPoints: Math.max(1, Number(q.maxPoints) || 5)
      })),
      vehiculeQuestions: (Array.isArray(cfg?.vehiculeQuestions) && cfg.vehiculeQuestions.length
        ? cfg.vehiculeQuestions
        : DEFAULT_VEHICULE_QUESTIONS
      ).map((q, i) => ({
        id: String(q.id || `veh_${i + 1}`),
        label: String(q.label || `Critère ${i + 1}`).trim(),
        prompt: String(q.prompt || "").trim(),
        maxPoints: Math.max(1, Number(q.maxPoints) || 5)
      })),
      seuilValidation: Math.max(0, Number(cfg?.seuilValidation ?? 24) || 0),
      seuilRevue: Math.max(0, Number(cfg?.seuilRevue ?? 16) || 0)
    };
  }

  function getMaxEntretienPoints(cfg = configCache) {
    return (cfg.entretienQuestions || []).reduce((sum, q) => sum + (Number(q.maxPoints) || 0), 0);
  }

  function getMaxVehiculePoints(cfg = configCache) {
    return (cfg.vehiculeQuestions || []).reduce((sum, q) => sum + (Number(q.maxPoints) || 0), 0);
  }

  function getMaxTotalPoints(cfg = configCache) {
    return getMaxEntretienPoints(cfg) + getMaxVehiculePoints(cfg);
  }

  function clampPoints(val, maxPts) {
    const num = Number(val);
    if (!Number.isFinite(num)) return 0;
    const max = Math.max(0, Number(maxPts) || 0);
    return Math.max(0, Math.min(max, Math.round(num * 10) / 10));
  }

  function normalizeScoresMap(rawMap, questionsList, fallbackTotal = 0) {
    const out = {};
    const list = Array.isArray(questionsList) ? questionsList : [];
    list.forEach((q) => {
      const rawVal = rawMap && typeof rawMap === "object" ? rawMap[q.id] : undefined;
      out[q.id] = rawVal !== undefined && rawVal !== null && rawVal !== ""
        ? clampPoints(rawVal, q.maxPoints)
        : 0;
    });

    const hasAnyExplicit = list.some((q) => rawMap && typeof rawMap === "object" && rawMap[q.id] !== undefined && rawMap[q.id] !== null && rawMap[q.id] !== "");
    if (!hasAnyExplicit && Number(fallbackTotal) > 0 && list.length > 0) {
      let remaining = Number(fallbackTotal);
      for (let i = 0; i < list.length; i++) {
        const q = list[i];
        const alloc = Math.min(q.maxPoints, Math.max(0, remaining));
        out[q.id] = clampPoints(alloc, q.maxPoints);
        remaining -= out[q.id];
      }
    }
    return out;
  }

  function sumScoresMap(scoresMap, questionsList) {
    const list = Array.isArray(questionsList) ? questionsList : [];
    const total = list.reduce((acc, q) => acc + clampPoints(scoresMap?.[q.id] ?? 0, q.maxPoints), 0);
    return Math.round(total * 10) / 10;
  }

  function computeDecision(totalPoints, cfg = configCache) {
    const pts = Number(totalPoints) || 0;
    if (pts >= cfg.seuilValidation) return "Retenu";
    if (pts >= cfg.seuilRevue) return "En attente";
    return "Refusé";
  }

  function normalizeCandidat(raw, idx = 0) {
    const entretienScores = normalizeScoresMap(
      raw?.entretienScores ?? raw?.entretien_scores,
      configCache.entretienQuestions,
      raw?.pointsEntretien ?? raw?.points_entretien ?? 0
    );
    const vehiculeScores = normalizeScoresMap(
      raw?.vehiculeScores ?? raw?.vehicule_scores,
      configCache.vehiculeQuestions,
      raw?.pointsVehicule ?? raw?.points_vehicule ?? 0
    );

    const pointsEntretien = sumScoresMap(entretienScores, configCache.entretienQuestions);
    const pointsVehicule = sumScoresMap(vehiculeScores, configCache.vehiculeQuestions);
    const totalPoints = Math.round((pointsEntretien + pointsVehicule) * 10) / 10;
    const decision = raw?.decision || computeDecision(totalPoints, configCache);

    return {
      id: String(raw?.id ?? `cand_${Date.now()}_${idx}`),
      nom: String(raw?.nom || "Candidat sans nom").trim(),
      telephone: String(raw?.telephone || "").trim(),
      discord: String(raw?.discord || "").trim(),
      recruteur: String(raw?.recruteur || "").trim(),
      dateEntretien: String(raw?.dateEntretien ?? raw?.date_entretien ?? new Date().toISOString().slice(0, 10)),
      entretienScores,
      vehiculeScores,
      pointsEntretien,
      pointsVehicule,
      totalPoints,
      decision,
      notes: String(raw?.notes ?? ""),
      updated_at: raw?.updated_at || new Date().toISOString()
    };
  }

  function loadLocalConfig() {
    try {
      const raw = localStorage.getItem(LOCAL_CONFIG_KEY);
      if (!raw) return cloneConfig(DEFAULT_CONFIG);
      return cloneConfig(JSON.parse(raw));
    } catch (_) {
      return cloneConfig(DEFAULT_CONFIG);
    }
  }

  function saveLocalConfig(cfg) {
    try {
      localStorage.setItem(LOCAL_CONFIG_KEY, JSON.stringify(cloneConfig(cfg)));
    } catch (_) {}
  }

  function loadLocalCandidats() {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map((c, i) => normalizeCandidat(c, i)) : [];
    } catch (_) {
      return [];
    }
  }

  function saveLocalCandidats(list) {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  async function fetchConfig() {
    const { supabaseClient } = getCtx();
    const localCfg = loadLocalConfig();
    if (!supabaseClient) return localCfg;

    const { data, error } = await supabaseClient
      .from("pa_recrutement_config")
      .select("*")
      .eq("id", "default")
      .maybeSingle();

    if (error || !data) return localCfg;

    const merged = cloneConfig({
      entretienQuestions: data.entretien_questions ?? data.entretienQuestions ?? localCfg.entretienQuestions,
      vehiculeQuestions: data.vehicule_questions ?? data.vehiculeQuestions ?? localCfg.vehiculeQuestions,
      seuilValidation: data.seuil_validation ?? data.seuilValidation ?? localCfg.seuilValidation,
      seuilRevue: data.seuil_revue ?? data.seuilRevue ?? localCfg.seuilRevue
    });
    saveLocalConfig(merged);
    return merged;
  }

  async function persistConfig(nextCfg) {
    if (!perms().canEditQuestions) {
      return { ok: false, remote: false, error: "Permission refusée pour modifier Questions & Barème." };
    }

    const { supabaseClient } = getCtx();
    const normalized = cloneConfig(nextCfg);
    configCache = normalized;
    saveLocalConfig(normalized);

    candidatsCache = candidatsCache.map((c) => normalizeCandidat(c));
    saveLocalCandidats(candidatsCache);

    if (!supabaseClient) return { ok: true, remote: false };

    const { error } = await supabaseClient
      .from("pa_recrutement_config")
      .upsert(
        {
          id: "default",
          entretien_questions: normalized.entretienQuestions,
          vehicule_questions: normalized.vehiculeQuestions,
          seuil_validation: normalized.seuilValidation,
          seuil_revue: normalized.seuilRevue,
          updated_at: new Date().toISOString()
        },
        { onConflict: "id" }
      );

    if (error) return { ok: true, remote: false, error: error.message };
    return { ok: true, remote: true };
  }

  async function fetchCandidats() {
    const { supabaseClient } = getCtx();
    const localList = loadLocalCandidats();
    if (!supabaseClient) {
      remoteTableAvailable = false;
      return localList;
    }

    const { data, error } = await supabaseClient
      .from("pa_recrutement")
      .select("*")
      .order("updated_at", { ascending: false });

    if (error) {
      remoteTableAvailable = false;
      return localList;
    }

    remoteTableAvailable = true;
    const mapped = (data || []).map((row, i) => normalizeCandidat(row, i));
    saveLocalCandidats(mapped);
    return mapped;
  }

  async function persistCandidat(cand) {
    const isNew = !candidatsCache.some((item) => String(item.id) === String(cand.id));
    if (isNew && !perms().canAddCandidat) {
      return { ok: false, remote: false, error: "Permission refusée pour ajouter un candidat." };
    }
    if (!isNew && !perms().canEditPoints && !perms().canEditInfos) {
      return { ok: false, remote: false, error: "Permission refusée pour modifier ce candidat." };
    }

    const { supabaseClient } = getCtx();
    const normalized = normalizeCandidat(cand);
    const exists = candidatsCache.some((item) => String(item.id) === String(normalized.id));
    candidatsCache = exists
      ? candidatsCache.map((item) => (String(item.id) === String(normalized.id) ? normalized : item))
      : [normalized, ...candidatsCache];
    saveLocalCandidats(candidatsCache);

    if (!supabaseClient || remoteTableAvailable === false) {
      return { ok: true, remote: false };
    }

    const payload = {
      id: normalized.id,
      nom: normalized.nom,
      telephone: normalized.telephone,
      discord: normalized.discord,
      recruteur: normalized.recruteur,
      date_entretien: normalized.dateEntretien,
      entretien_scores: normalized.entretienScores,
      vehicule_scores: normalized.vehiculeScores,
      points_entretien: normalized.pointsEntretien,
      points_vehicule: normalized.pointsVehicule,
      total_points: normalized.totalPoints,
      decision: normalized.decision,
      notes: normalized.notes,
      updated_at: new Date().toISOString()
    };

    const { error } = await supabaseClient
      .from("pa_recrutement")
      .upsert(payload, { onConflict: "id" });

    if (error) {
      return { ok: true, remote: false, error: error.message };
    }
    return { ok: true, remote: true };
  }

  async function deleteCandidat(id) {
    if (!perms().canDeleteCandidat) {
      return { ok: false, remote: false, error: "Permission refusée pour supprimer un candidat." };
    }

    const { supabaseClient } = getCtx();
    candidatsCache = candidatsCache.filter((item) => String(item.id) !== String(id));
    saveLocalCandidats(candidatsCache);

    if (!supabaseClient || remoteTableAvailable === false) {
      return { ok: true, remote: false };
    }

    const { error } = await supabaseClient
      .from("pa_recrutement")
      .delete()
      .eq("id", id);

    if (error) return { ok: true, remote: false, error: error.message };
    return { ok: true, remote: true };
  }

  function getDecisionBadge(decision) {
    if (decision === "Retenu") {
      return `<span class="status-pill ok">Retenu</span>`;
    }
    if (decision === "Refusé") {
      return `<span class="status-pill bad">Refusé</span>`;
    }
    return `<span class="status-pill warn">En attente</span>`;
  }

  function formatDateFR(isoDate) {
    if (!isoDate) return "—";
    const parts = String(isoDate).slice(0, 10).split("-");
    if (parts.length !== 3) return String(isoDate);
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  async function render() {
    const { $, pageContent, crumb, escapeHTML, currentMember } = getCtx();
    const { canAddCandidat, canEditQuestions } = perms();
    if (crumb) crumb.textContent = "Recrutement";
    activeCandidatId = null;

    if (!canAddCandidat) showCreatePanel = false;
    if (!canEditQuestions) showConfigPanel = false;

    pageContent.innerHTML = `
      <div class="page-heading" style="border-bottom:1px solid var(--line);padding-bottom:18px;margin-bottom:20px">
        <div>
          <div class="eyebrow" style="letter-spacing:0.12em;text-transform:uppercase">Académie · Sélection &amp; Entretiens</div>
          <h1 class="page-title" style="font-size:26px;font-weight:850;letter-spacing:-0.025em">Recrutement</h1>
          <p class="page-desc">Suivi des candidats : questions &amp; barème configurables, points d'entretien et de conduite (véhicule).</p>
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          ${canEditQuestions ? `<button class="btn-ghost" type="button" id="toggleConfigBtn">${showConfigPanel ? "Fermer Questions & Barème" : "Questions & Barème"}</button>` : ""}
          ${canAddCandidat ? `<button class="btn-primary" type="button" id="openNewCandidatBtn">+ Nouveau candidat</button>` : ""}
          <div class="date-chip" id="recrutementCountChip">CHARGEMENT…</div>
        </div>
      </div>

      ${canEditQuestions ? `<div id="configPanelContainer" class="${showConfigPanel ? "" : "hidden"}" style="margin-bottom:20px"></div>` : ""}

      ${canAddCandidat ? `
        <div id="newCandidatPanel" class="panel ${showCreatePanel ? "" : "hidden"}" style="margin-bottom:20px;border-left:4px solid var(--blue)">
          <div class="panel-head">
            <h2>Ajouter un candidat</h2>
            <span>NOUVEAU DOSSIER</span>
          </div>
          <div class="panel-body">
            <form id="newCandidatForm">
              <div class="form-grid">
                <div class="field">
                  <label for="candNom">Nom / Prénom du candidat *</label>
                  <input id="candNom" type="text" required placeholder="Ex. Alex Mercer">
                </div>
                <div class="field">
                  <label for="candDiscord">Pseudo / ID Discord</label>
                  <input id="candDiscord" type="text" placeholder="Ex. alex.mercer#0001">
                </div>
                <div class="field">
                  <label for="candTel">Téléphone IC</label>
                  <input id="candTel" type="text" placeholder="Ex. 555-0194">
                </div>
                <div class="field">
                  <label for="candRecruteur">Recruteur / Instructeur</label>
                  <input id="candRecruteur" type="text" value="${escapeHTML(currentMember?.display_name || "")}" placeholder="Nom du recruteur">
                </div>
                <div class="field">
                  <label for="candDate">Date d'entretien</label>
                  <input id="candDate" type="date" value="${new Date().toISOString().slice(0, 10)}">
                </div>
              </div>
              <div class="form-actions">
                <button class="btn-ghost" type="button" id="cancelNewCandidatBtn">Annuler</button>
                <button class="btn-primary" type="submit">Créer et évaluer</button>
              </div>
            </form>
          </div>
        </div>
      ` : ""}

      <div class="kpi-grid" id="recrutementKpis" style="margin-bottom:20px">
        <div class="kpi-card"><div class="kpi-head"><span>Candidats</span></div><div class="kpi-value" id="kpiCandTotal">0</div><div class="kpi-sub">Dossiers enregistrés</div></div>
        <div class="kpi-card"><div class="kpi-head"><span>Retenus</span></div><div class="kpi-value ok" id="kpiCandRetenus">0</div><div class="kpi-sub">Validés</div></div>
        <div class="kpi-card"><div class="kpi-head"><span>En attente</span></div><div class="kpi-value sm" id="kpiCandAttente" style="color:var(--gold)">0</div><div class="kpi-sub">À revoir / indécis</div></div>
        <div class="kpi-card"><div class="kpi-head"><span>Refusés</span></div><div class="kpi-value sm" id="kpiCandRefuses" style="color:var(--red)">0</div><div class="kpi-sub">Non retenus</div></div>
      </div>

      <div class="panel" style="margin-bottom:18px">
        <div class="panel-body" style="padding:14px 18px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:space-between">
          <input
            type="search"
            id="candidatSearchInput"
            value="${escapeHTML(searchQuery)}"
            placeholder="Rechercher un candidat, Discord, recruteur…"
            style="flex:1 1 200px;min-width:0;padding:9px 12px;border-radius:var(--radius-sm);border:1px solid var(--line);background:var(--bg);color:var(--text)"
          >
          <div id="decisionFilterPills" style="display:flex;gap:6px;flex-wrap:wrap"></div>
        </div>
      </div>

      <div id="candidatsListContainer">
        <div class="panel"><div class="panel-body"><div class="empty">Chargement des candidats…</div></div></div>
      </div>
    `;

    configCache = await fetchConfig();
    candidatsCache = await fetchCandidats();

    updateKpis();
    renderDecisionPills();
    renderCandidatsList();
    if (showConfigPanel && canEditQuestions) {
      renderConfigPanel();
    }

    $("candidatSearchInput")?.addEventListener("input", (e) => {
      searchQuery = e.target.value || "";
      renderCandidatsList();
    });

    if (canEditQuestions) {
      $("toggleConfigBtn")?.addEventListener("click", () => {
        showConfigPanel = !showConfigPanel;
        if (showConfigPanel) showCreatePanel = false;
        render();
      });
    }

    if (canAddCandidat) {
      $("openNewCandidatBtn")?.addEventListener("click", () => {
        showCreatePanel = !showCreatePanel;
        if (showCreatePanel) showConfigPanel = false;
        render();
      });
      $("cancelNewCandidatBtn")?.addEventListener("click", () => {
        showCreatePanel = false;
        render();
      });
      $("newCandidatForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const nom = $("candNom").value.trim();
        if (!nom) return;
        const newCand = normalizeCandidat({
          id: "cand_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
          nom,
          discord: $("candDiscord").value.trim(),
          telephone: $("candTel").value.trim(),
          recruteur: $("candRecruteur").value.trim() || currentMember?.display_name || "",
          dateEntretien: $("candDate").value || new Date().toISOString().slice(0, 10),
          entretienScores: {},
          vehiculeScores: {},
          notes: ""
        });
        showCreatePanel = false;
        await persistCandidat(newCand);
        openCandidatFiche(newCand.id);
      });
    }
  }

  function renderQuestionConfigRows(list, prefix, escapeHTML) {
    return list.map((q, idx) => `
      <div data-cfg-row="${prefix}" style="padding:12px;border-radius:8px;border:1px solid var(--line);background:var(--surface);display:grid;gap:8px;min-width:0">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <span class="grade-tag">${idx + 1}</span>
          <input type="text" data-cfg-label value="${escapeHTML(q.label)}" placeholder="Intitulé de la question / critère" style="flex:1 1 180px;min-width:0;padding:8px 10px;border-radius:6px;border:1px solid var(--line);background:var(--bg);color:var(--text)">
          <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
            <span style="font-size:11.5px;color:var(--muted)">Barème :</span>
            <input type="number" data-cfg-max min="1" max="100" step="0.5" value="${escapeHTML(q.maxPoints)}" style="width:74px;padding:7px 8px;border-radius:6px;border:1px solid var(--line);background:var(--bg);color:var(--text);font-weight:700">
            <span style="font-size:11.5px;color:var(--muted)">pts</span>
          </div>
          <button type="button" class="btn-danger" data-cfg-remove style="padding:6px 10px;font-size:12px">Suppr.</button>
        </div>
        <input type="text" data-cfg-prompt value="${escapeHTML(q.prompt || "")}" placeholder="Consigne ou détail d'évaluation (optionnel)" style="width:100%;padding:7px 10px;border-radius:6px;border:1px solid var(--line);background:var(--bg);color:var(--muted);font-size:12.5px">
      </div>
    `).join("");
  }

  function renderConfigPanel() {
    const { $, escapeHTML } = getCtx();
    if (!perms().canEditQuestions) return;
    const host = $("configPanelContainer");
    if (!host) return;

    const maxEnt = getMaxEntretienPoints(configCache);
    const maxVeh = getMaxVehiculePoints(configCache);
    const maxTot = getMaxTotalPoints(configCache);

    host.innerHTML = `
      <div class="panel" style="border-left:4px solid var(--gold)">
        <div class="panel-head">
          <h2>Questions d'entretien, épreuve véhicule &amp; barème</h2>
          <span id="cfgTotalSummary">Total max : ${maxTot} pts (${maxEnt} entretien + ${maxVeh} véhicule)</span>
        </div>
        <div class="panel-body">
          <form id="recrutementConfigForm">
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:18px;margin-bottom:18px">
              <div style="padding:14px;border-radius:10px;border:1px solid var(--line);background:var(--bg);min-width:0">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">
                  <strong style="color:#93c5fd;font-size:14px">Questions d'entretien</strong>
                  <button type="button" class="btn-ghost" id="addEntQuestionBtn" style="padding:5px 10px;font-size:12px">+ Ajouter une question</button>
                </div>
                <div id="cfgEntretienList" style="display:grid;gap:8px">
                  ${renderQuestionConfigRows(configCache.entretienQuestions, "ent", escapeHTML)}
                </div>
              </div>

              <div style="padding:14px;border-radius:10px;border:1px solid var(--line);background:var(--bg);min-width:0">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">
                  <strong style="color:#6ee7b7;font-size:14px">Épreuve conduite / véhicule</strong>
                  <button type="button" class="btn-ghost" id="addVehQuestionBtn" style="padding:5px 10px;font-size:12px">+ Ajouter un critère</button>
                </div>
                <div id="cfgVehiculeList" style="display:grid;gap:8px">
                  ${renderQuestionConfigRows(configCache.vehiculeQuestions, "veh", escapeHTML)}
                </div>
              </div>
            </div>

            <div class="form-grid" style="margin-bottom:14px">
              <div class="field">
                <label for="cfgSeuilValidation">Seuil « Retenu » (points min)</label>
                <input id="cfgSeuilValidation" type="number" min="0" step="0.5" value="${escapeHTML(configCache.seuilValidation)}">
              </div>
              <div class="field">
                <label for="cfgSeuilRevue">Seuil « En attente » (points min)</label>
                <input id="cfgSeuilRevue" type="number" min="0" step="0.5" value="${escapeHTML(configCache.seuilRevue)}">
              </div>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
              <button type="button" class="btn-ghost" id="resetDefaultConfigBtn">Réinitialiser le barème par défaut</button>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button type="button" class="btn-ghost" id="closeConfigBtn">Fermer</button>
                <button type="submit" class="btn-primary">Enregistrer Questions &amp; Barème</button>
              </div>
            </div>
          </form>
        </div>
      </div>
    `;

    const bindRemoveButtons = () => {
      host.querySelectorAll("[data-cfg-remove]").forEach((btn) => {
        btn.onclick = () => {
          const row = btn.closest("[data-cfg-row]");
          const container = row?.parentElement;
          if (!container || container.children.length <= 1) {
            alert("Au moins une question/critère est requis dans chaque section.");
            return;
          }
          row.remove();
          refreshConfigSummary();
        };
      });
    };

    const refreshConfigSummary = () => {
      const sumList = (selector) => Array.from(host.querySelectorAll(`${selector} [data-cfg-max]`))
        .reduce((acc, inp) => acc + (Number(inp.value) || 0), 0);
      const ePts = sumList("#cfgEntretienList");
      const vPts = sumList("#cfgVehiculeList");
      if ($("cfgTotalSummary")) {
        $("cfgTotalSummary").textContent = `Total max : ${ePts + vPts} pts (${ePts} entretien + ${vPts} véhicule)`;
      }
    };

    bindRemoveButtons();
    host.querySelectorAll("[data-cfg-max]").forEach((inp) => inp.addEventListener("input", refreshConfigSummary));

    const appendRow = (containerId, prefix, defaultLabel, defaultMax) => {
      const container = $(containerId);
      if (!container) return;
      const idx = container.children.length + 1;
      const div = document.createElement("div");
      div.setAttribute("data-cfg-row", prefix);
      div.style.cssText = "padding:12px;border-radius:8px;border:1px solid var(--line);background:var(--surface);display:grid;gap:8px;min-width:0";
      div.innerHTML = `
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <span class="grade-tag">${idx}</span>
          <input type="text" data-cfg-label value="${escapeHTML(defaultLabel)}" placeholder="Intitulé de la question / critère" style="flex:1 1 180px;min-width:0;padding:8px 10px;border-radius:6px;border:1px solid var(--line);background:var(--bg);color:var(--text)">
          <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
            <span style="font-size:11.5px;color:var(--muted)">Barème :</span>
            <input type="number" data-cfg-max min="1" max="100" step="0.5" value="${defaultMax}" style="width:74px;padding:7px 8px;border-radius:6px;border:1px solid var(--line);background:var(--bg);color:var(--text);font-weight:700">
            <span style="font-size:11.5px;color:var(--muted)">pts</span>
          </div>
          <button type="button" class="btn-danger" data-cfg-remove style="padding:6px 10px;font-size:12px">Suppr.</button>
        </div>
        <input type="text" data-cfg-prompt value="" placeholder="Consigne ou détail d'évaluation (optionnel)" style="width:100%;padding:7px 10px;border-radius:6px;border:1px solid var(--line);background:var(--bg);color:var(--muted);font-size:12.5px">
      `;
      container.appendChild(div);
      div.querySelector("[data-cfg-max]")?.addEventListener("input", refreshConfigSummary);
      bindRemoveButtons();
      refreshConfigSummary();
    };

    $("addEntQuestionBtn")?.addEventListener("click", () => appendRow("cfgEntretienList", "ent", "Nouvelle question d'entretien", 5));
    $("addVehQuestionBtn")?.addEventListener("click", () => appendRow("cfgVehiculeList", "veh", "Nouveau critère véhicule", 5));
    $("closeConfigBtn")?.addEventListener("click", () => {
      showConfigPanel = false;
      render();
    });

    $("resetDefaultConfigBtn")?.addEventListener("click", async () => {
      if (!confirm("Réinitialiser les questions et le barème par défaut ?")) return;
      await persistConfig(DEFAULT_CONFIG);
      render();
    });

    $("recrutementConfigForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const readList = (containerId, prefix) => {
        const rows = Array.from(host.querySelectorAll(`#${containerId} [data-cfg-row]`));
        return rows.map((row, idx) => ({
          id: `${prefix}_${idx + 1}_${Date.now().toString(36).slice(-3)}`,
          label: (row.querySelector("[data-cfg-label]")?.value || "").trim() || `Critère ${idx + 1}`,
          prompt: (row.querySelector("[data-cfg-prompt]")?.value || "").trim(),
          maxPoints: Math.max(1, Number(row.querySelector("[data-cfg-max]")?.value) || 5)
        }));
      };

      const nextCfg = cloneConfig({
        entretienQuestions: readList("cfgEntretienList", "ent"),
        vehiculeQuestions: readList("cfgVehiculeList", "veh"),
        seuilValidation: Number($("cfgSeuilValidation")?.value ?? 24),
        seuilRevue: Number($("cfgSeuilRevue")?.value ?? 16)
      });

      showConfigPanel = false;
      await persistConfig(nextCfg);
      render();
    });
  }

  function updateKpis() {
    const { $ } = getCtx();
    const total = candidatsCache.length;
    const retenus = candidatsCache.filter((c) => c.decision === "Retenu").length;
    const attente = candidatsCache.filter((c) => c.decision === "En attente").length;
    const refuses = candidatsCache.filter((c) => c.decision === "Refusé").length;

    if ($("kpiCandTotal")) $("kpiCandTotal").textContent = String(total);
    if ($("kpiCandRetenus")) $("kpiCandRetenus").textContent = String(retenus);
    if ($("kpiCandAttente")) $("kpiCandAttente").textContent = String(attente);
    if ($("kpiCandRefuses")) $("kpiCandRefuses").textContent = String(refuses);
    if ($("recrutementCountChip")) $("recrutementCountChip").textContent = `${total} CANDIDAT(S)`;
  }

  function renderDecisionPills() {
    const { $, escapeHTML } = getCtx();
    const host = $("decisionFilterPills");
    if (!host) return;

    const options = [
      { key: "ALL", label: "Tous" },
      { key: "Retenu", label: "Retenus" },
      { key: "En attente", label: "En attente" },
      { key: "Refusé", label: "Refusés" }
    ];

    host.innerHTML = options.map((opt) => {
      const active = decisionFilter === opt.key;
      return `
        <button
          type="button"
          class="${active ? "btn-primary" : "btn-ghost"}"
          data-dec-filter="${escapeHTML(opt.key)}"
          style="padding:6px 11px;font-size:12px"
        >${escapeHTML(opt.label)}</button>
      `;
    }).join("");

    host.querySelectorAll("[data-dec-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        decisionFilter = btn.getAttribute("data-dec-filter") || "ALL";
        renderDecisionPills();
        renderCandidatsList();
      });
    });
  }

  function renderCandidatsList() {
    const { $, escapeHTML } = getCtx();
    const host = $("candidatsListContainer");
    if (!host) return;

    const q = searchQuery.trim().toLowerCase();
    const maxEnt = getMaxEntretienPoints(configCache);
    const maxVeh = getMaxVehiculePoints(configCache);
    const maxTot = getMaxTotalPoints(configCache);

    const filtered = candidatsCache.filter((c) => {
      const matchDec = decisionFilter === "ALL" || c.decision === decisionFilter;
      const matchText = !q
        || String(c.nom || "").toLowerCase().includes(q)
        || String(c.discord || "").toLowerCase().includes(q)
        || String(c.recruteur || "").toLowerCase().includes(q);
      return matchDec && matchText;
    });

    if (!filtered.length) {
      host.innerHTML = `<div class="panel"><div class="panel-body"><div class="empty">Aucun candidat trouvé. ${perms().canAddCandidat ? "Cliquez sur « + Nouveau candidat » pour démarrer une évaluation." : ""}</div></div></div>`;
      return;
    }

    host.innerHTML = `
      <div class="panel" style="overflow-x:auto">
        <table class="member-table">
          <thead>
            <tr>
              <th>Candidat</th>
              <th>Date</th>
              <th>Entretien (/${maxEnt})</th>
              <th>Véhicule (/${maxVeh})</th>
              <th>Total (/${maxTot})</th>
              <th>Décision</th>
              <th style="text-align:right">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map((c) => `
              <tr>
                <td>
                  <div style="font-weight:700;color:#fff">${escapeHTML(c.nom)}</div>
                  <small style="color:var(--muted)">${escapeHTML(c.discord || c.telephone || "—")}${c.recruteur ? " · " + escapeHTML(c.recruteur) : ""}</small>
                </td>
                <td style="white-space:nowrap">${escapeHTML(formatDateFR(c.dateEntretien))}</td>
                <td><span class="grade-tag">${escapeHTML(c.pointsEntretien)} / ${maxEnt}</span></td>
                <td><span class="grade-tag">${escapeHTML(c.pointsVehicule)} / ${maxVeh}</span></td>
                <td><strong style="color:#fff;font-size:14px">${escapeHTML(c.totalPoints)} / ${maxTot}</strong></td>
                <td>${getDecisionBadge(c.decision)}</td>
                <td style="text-align:right;white-space:nowrap">
                  <div style="display:inline-flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">
                    <button class="btn-primary" type="button" onclick="window.RecrutementModule.openCandidatFiche('${escapeHTML(c.id)}')">${perms().canEditPoints || perms().canEditInfos ? "Évaluer" : "Voir"}</button>
                    ${perms().canDeleteCandidat ? `<button class="btn-danger" type="button" onclick="window.RecrutementModule.removeCandidat('${escapeHTML(c.id)}')">Suppr.</button>` : ""}
                  </div>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderScoreQuestionInputs(questionsList, scoresMap, groupAttr, escapeHTML, disabled) {
    return questionsList.map((q) => {
      const val = clampPoints(scoresMap?.[q.id] ?? 0, q.maxPoints);
      return `
        <div style="padding:11px 12px;border-radius:8px;border:1px solid var(--line);background:var(--surface);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div style="flex:1 1 180px;min-width:0">
            <div style="font-weight:650;color:#f8fafc;font-size:13px;word-break:break-word">${escapeHTML(q.label)}</div>
            ${q.prompt ? `<div style="font-size:11.5px;color:var(--muted);margin-top:2px;word-break:break-word">${escapeHTML(q.prompt)}</div>` : ""}
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
            <input
              type="number"
              min="0"
              max="${escapeHTML(q.maxPoints)}"
              step="0.5"
              ${groupAttr}="${escapeHTML(q.id)}"
              data-max="${escapeHTML(q.maxPoints)}"
              value="${escapeHTML(val)}"
              ${disabled ? "disabled" : ""}
              style="width:76px;padding:7px 8px;border-radius:6px;border:1px solid var(--line);background:var(--bg);color:var(--text);font-weight:700;text-align:right"
            >
            <span style="font-size:12px;color:var(--muted);min-width:34px">/ ${escapeHTML(q.maxPoints)}</span>
          </div>
        </div>
      `;
    }).join("");
  }

  function openCandidatFiche(candidatId) {
    const { $, pageContent, crumb, escapeHTML } = getCtx();
    const { canEditPoints, canEditInfos } = perms();
    const cand = candidatsCache.find((item) => String(item.id) === String(candidatId));
    if (!cand) {
      render();
      return;
    }

    const normalizedCand = normalizeCandidat(cand);
    activeCandidatId = normalizedCand.id;
    if (crumb) crumb.textContent = `Recrutement / ${normalizedCand.nom}`;

    const maxEnt = getMaxEntretienPoints(configCache);
    const maxVeh = getMaxVehiculePoints(configCache);
    const maxTot = getMaxTotalPoints(configCache);

    pageContent.innerHTML = `
      <div class="page-heading" style="border-bottom:1px solid var(--line);padding-bottom:18px;margin-bottom:20px">
        <div>
          <button class="btn-ghost" type="button" id="backToRecrutementBtn" style="margin-bottom:10px">← Retour aux candidats</button>
          <div class="eyebrow">DOSSIER DE RECRUTEMENT · ${escapeHTML(formatDateFR(normalizedCand.dateEntretien))}</div>
          <h1 class="page-title" style="font-size:25px;font-weight:850">${escapeHTML(normalizedCand.nom)}</h1>
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <span id="liveDecisionBadge">${getDecisionBadge(normalizedCand.decision)}</span>
          <div class="date-chip" id="liveTotalChip">TOTAL : ${escapeHTML(normalizedCand.totalPoints)} / ${maxTot} PTS</div>
        </div>
      </div>

      <form id="candidatEvalForm">
        <section class="panel" style="margin-bottom:18px">
          <div class="panel-head">
            <h2>Informations du candidat</h2>
            <span>IDENTITÉ</span>
          </div>
          <div class="panel-body">
            <div class="form-grid">
              <div class="field">
                <label for="evalNom">Nom / Prénom *</label>
                <input id="evalNom" type="text" required value="${escapeHTML(normalizedCand.nom)}" ${canEditInfos ? "" : "disabled"}>
              </div>
              <div class="field">
                <label for="evalDiscord">Discord</label>
                <input id="evalDiscord" type="text" value="${escapeHTML(normalizedCand.discord)}" ${canEditInfos ? "" : "disabled"}>
              </div>
              <div class="field">
                <label for="evalTel">Téléphone IC</label>
                <input id="evalTel" type="text" value="${escapeHTML(normalizedCand.telephone)}" ${canEditInfos ? "" : "disabled"}>
              </div>
              <div class="field">
                <label for="evalRecruteur">Recruteur</label>
                <input id="evalRecruteur" type="text" value="${escapeHTML(normalizedCand.recruteur)}" ${canEditInfos ? "" : "disabled"}>
              </div>
              <div class="field">
                <label for="evalDate">Date d'entretien</label>
                <input id="evalDate" type="date" value="${escapeHTML(normalizedCand.dateEntretien)}" ${canEditInfos ? "" : "disabled"}>
              </div>
              <div class="field">
                <label for="evalDecision">Décision finale</label>
                <select id="evalDecision" ${canEditPoints ? "" : "disabled"}>
                  <option value="Retenu" ${normalizedCand.decision === "Retenu" ? "selected" : ""}>Retenu</option>
                  <option value="En attente" ${normalizedCand.decision === "En attente" ? "selected" : ""}>En attente</option>
                  <option value="Refusé" ${normalizedCand.decision === "Refusé" ? "selected" : ""}>Refusé</option>
                </select>
              </div>
            </div>
          </div>
        </section>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:18px;margin-bottom:18px">
          <section class="panel" style="border-top:3px solid #60a5fa">
            <div class="panel-head">
              <h2>Points d'entretien</h2>
              <span id="liveEntretienTotal">${escapeHTML(normalizedCand.pointsEntretien)} / ${maxEnt} PTS</span>
            </div>
            <div class="panel-body" style="display:grid;gap:10px;background:var(--bg)">
              ${renderScoreQuestionInputs(configCache.entretienQuestions, normalizedCand.entretienScores, "data-ent-q", escapeHTML, !canEditPoints)}
            </div>
          </section>

          <section class="panel" style="border-top:3px solid #34d399">
            <div class="panel-head">
              <h2>Points véhicule / conduite</h2>
              <span id="liveVehiculeTotal">${escapeHTML(normalizedCand.pointsVehicule)} / ${maxVeh} PTS</span>
            </div>
            <div class="panel-body" style="display:grid;gap:10px;background:var(--bg)">
              ${renderScoreQuestionInputs(configCache.vehiculeQuestions, normalizedCand.vehiculeScores, "data-veh-q", escapeHTML, !canEditPoints)}
            </div>
          </section>
        </div>

        <section class="panel" style="margin-bottom:18px">
          <div class="panel-head">
            <h2>Observations &amp; compte rendu</h2>
            <span>NOTES</span>
          </div>
          <div class="panel-body">
            <div class="field">
              <label for="evalNotes">Remarques du jury / instructeur</label>
              <textarea id="evalNotes" placeholder="Points forts, axes d'amélioration, comportement..." ${canEditPoints || canEditInfos ? "" : "disabled"}>${escapeHTML(normalizedCand.notes)}</textarea>
            </div>
          </div>
        </section>

        <div class="form-actions">
          <span id="evalSaveStatus" style="margin-right:auto;font-size:12px;color:var(--muted)"></span>
          <button class="btn-ghost" type="button" id="cancelEvalBtn">Fermer</button>
          ${canEditPoints || canEditInfos ? `<button class="btn-primary" type="submit">Enregistrer l'évaluation</button>` : ""}
        </div>
      </form>
    `;

    const collectScores = (selector, questionsList, fallbackMap) => {
      if (!canEditPoints) return { ...fallbackMap };
      const map = {};
      questionsList.forEach((q) => {
        const inp = pageContent.querySelector(`${selector}="${q.id}"`);
        map[q.id] = clampPoints(inp?.value ?? 0, q.maxPoints);
      });
      return map;
    };

    const recomputeLive = () => {
      const eMap = collectScores("[data-ent-q]", configCache.entretienQuestions, normalizedCand.entretienScores);
      const vMap = collectScores("[data-veh-q]", configCache.vehiculeQuestions, normalizedCand.vehiculeScores);
      const eSum = sumScoresMap(eMap, configCache.entretienQuestions);
      const vSum = sumScoresMap(vMap, configCache.vehiculeQuestions);
      const tot = Math.round((eSum + vSum) * 10) / 10;

      if ($("liveEntretienTotal")) $("liveEntretienTotal").textContent = `${eSum} / ${maxEnt} PTS`;
      if ($("liveVehiculeTotal")) $("liveVehiculeTotal").textContent = `${vSum} / ${maxVeh} PTS`;
      if ($("liveTotalChip")) $("liveTotalChip").textContent = `TOTAL : ${tot} / ${maxTot} PTS`;
    };

    pageContent.querySelectorAll("[data-ent-q], [data-veh-q]").forEach((inp) => {
      inp.addEventListener("input", recomputeLive);
    });

    $("evalDecision")?.addEventListener("change", (e) => {
      if ($("liveDecisionBadge")) $("liveDecisionBadge").innerHTML = getDecisionBadge(e.target.value);
    });

    $("backToRecrutementBtn")?.addEventListener("click", render);
    $("cancelEvalBtn")?.addEventListener("click", render);

    if (canEditPoints || canEditInfos) {
      $("candidatEvalForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const eMap = collectScores("[data-ent-q]", configCache.entretienQuestions, normalizedCand.entretienScores);
        const vMap = collectScores("[data-veh-q]", configCache.vehiculeQuestions, normalizedCand.vehiculeScores);
        const eSum = sumScoresMap(eMap, configCache.entretienQuestions);
        const vSum = sumScoresMap(vMap, configCache.vehiculeQuestions);
        const tot = Math.round((eSum + vSum) * 10) / 10;

        const updated = normalizeCandidat({
          ...normalizedCand,
          nom: canEditInfos ? (($("evalNom")?.value || "").trim() || normalizedCand.nom) : normalizedCand.nom,
          discord: canEditInfos ? (($("evalDiscord")?.value || "").trim()) : normalizedCand.discord,
          telephone: canEditInfos ? (($("evalTel")?.value || "").trim()) : normalizedCand.telephone,
          recruteur: canEditInfos ? (($("evalRecruteur")?.value || "").trim()) : normalizedCand.recruteur,
          dateEntretien: canEditInfos ? ($("evalDate")?.value || normalizedCand.dateEntretien) : normalizedCand.dateEntretien,
          entretienScores: eMap,
          vehiculeScores: vMap,
          pointsEntretien: eSum,
          pointsVehicule: vSum,
          totalPoints: tot,
          decision: canEditPoints ? ($("evalDecision")?.value || computeDecision(tot, configCache)) : normalizedCand.decision,
          notes: ($("evalNotes")?.value || "").trim(),
          updated_at: new Date().toISOString()
        });

        const statusEl = $("evalSaveStatus");
        if (statusEl) {
          statusEl.textContent = "Enregistrement…";
          statusEl.style.color = "var(--muted)";
        }

        const res = await persistCandidat(updated);
        if (statusEl) {
          statusEl.textContent = res.remote
            ? "Évaluation enregistrée dans Supabase."
            : "Évaluation enregistrée localement.";
          statusEl.style.color = "var(--green)";
        }
      });
    }
  }

  async function removeCandidat(id) {
    if (!perms().canDeleteCandidat) {
      alert("Vous n'avez pas la permission de supprimer un candidat.");
      return;
    }
    if (!confirm("Supprimer définitivement ce candidat ?")) return;
    await deleteCandidat(id);
    render();
  }

  window.RecrutementModule = {
    render,
    openCandidatFiche,
    removeCandidat,
    getActiveCandidatId: () => activeCandidatId
  };
})();
