window.RecrutementModule = (() => {
  const STORAGE_KEY = "mdt_pa_recrutement_candidats_v1";
  const QUESTIONS_STORAGE_KEY = "mdt_pa_recrutement_questions_v1";
  const QUESTIONS_TABLE = "pa_recrutement_questions";
  const CANDIDATES_TABLE = "pa_recrutement_candidats";

  const DEFAULT_QUESTIONS = [
    {
      id: "q1",
      cat: "Connaissance global",
      question: "Présentez-vous.",
      expected: "On attend ici une présentation détaillée et pas seulement : \"Coucou je m'appelle Jean-Jacques et j'ai 26 ans.\"",
      max: 1,
      isInfo: false
    },
    {
      id: "q2",
      cat: "Connaissance global",
      question: "Pourquoi souhaitez-vous rejoindre le SASP ?",
      expected: "Des vraies motivations sont attendues.",
      max: 1,
      isInfo: false
    },
    {
      id: "q3",
      cat: "Connaissance global",
      question: "Quelles sont les qualités qui feraient de vous un bon officier ?",
      expected: "On attend ici des qualités réelles, pas juste des qualités lancées au hasard.",
      max: 1,
      isInfo: false
    },
    {
      id: "q4",
      cat: "Connaissance global",
      question: "Avez-vous déjà occupé un poste dans les forces de l'ordre ou la sécurité ?",
      expected: "Oui ou non. Si oui, notez les informations dans le commentaire (n'impacte pas la note).",
      max: 0,
      isInfo: true
    },
    {
      id: "q5",
      cat: "Connaissance du métier",
      question: "Selon vous, quelle est la différence entre être autoritaire et abuser de son autorité ?",
      expected: "Être autoritaire : faire respecter les règles, donner des consignes claires et prendre des décisions en restant respectueux et professionnel. Abuser de son autorité : utiliser son statut de manière injustifiée (intimider, rabaisser, menacer, sanctionner sans raison).",
      max: 2,
      isInfo: false
    },
    {
      id: "q6",
      cat: "Connaissance du métier",
      question: "À quoi sert la radio SASP ?",
      expected: "Moyen de communication professionnel permettant la coordination sur le terrain. Transmet appels d'urgence, ordres hiérarchiques, infos tactiques et demandes de renfort. Usage clair, rapide et réglementé.",
      max: 1,
      isInfo: false
    },
    {
      id: "q7",
      cat: "Connaissance du métier",
      question: "Que connaissez-vous de la confidentialité au sein du SASP ?",
      expected: "Aucune info interne ne doit être divulguée. Les casiers judiciaires ne sont communiqués qu'aux avocats sur demande et au citoyen concerné dans un cadre professionnel.",
      max: 1,
      isInfo: false
    },
    {
      id: "q8",
      cat: "Connaissance du métier",
      question: "Quelle est la différence entre un délit de fuite et un refus d'obtempérer ? Donnez un exemple pour chaque.",
      expected: "Délit de fuite : quitter volontairement les lieux après un accident ou une infraction sans s'identifier. Refus d'obtempérer : ne pas répondre à un ordre direct et légitime d'un agent (refuser de s'arrêter lors d'un contrôle).",
      max: 2,
      isInfo: false
    },
    {
      id: "q9",
      cat: "Mises en situation",
      question: "Vous revenez au poste avec un détenu, mais plusieurs véhicules se mettent à votre poursuite, que faites-vous ?",
      expected: "Rester concentré sur la sécurité du détenu, informer immédiatement la centrale, identifier les véhicules et demander un appui. Ne prendre aucun risque d'arrêt ou de confrontation.",
      max: 2,
      isInfo: false
    },
    {
      id: "q10",
      cat: "Mises en situation",
      question: "Vous êtes en patrouille et vous entendez des coups de feu à proximité. Quelle est votre réaction ?",
      expected: "Signaler immédiatement en radio, demander des renforts, évaluer la situation de loin et éviter tout risque inutile.",
      max: 2,
      isInfo: false
    },
    {
      id: "q11",
      cat: "Mises en situation",
      question: "Prise d'otage : un individu armé revendique un agent du SASP contre l'entièreté des otages. Que faites-vous ?",
      expected: "Périmètre de sécurité, renforts SASP et EMS, évaluation (otages, preneurs, armes, véhicules, blessés), négociations. Rappel : IMPOSSIBLE d'échanger une vie contre une autre.",
      max: 3,
      isInfo: false
    },
    {
      id: "q12",
      cat: "Mises en situation",
      question: "Contrôle routier : le conducteur refuse de coopérer, remonte dans son véhicule et fuit en criant des insultes. Que faites-vous ?",
      expected: "Lancer la poursuite en annonçant en radio le départ et la raison. Une fois arrêté, suivre la procédure et appliquer les chefs d'inculpation.",
      max: 2,
      isInfo: false
    },
    {
      id: "q13",
      cat: "Mises en situation",
      question: "Un collègue vous demande de \"fermer les yeux\" sur une infraction mineure commise par un proche. Que faites-vous ?",
      expected: "Refus catégorique. L'égalité devant la loi s'applique à tous. Rappeler le devoir d'exemplarité. S'il insiste ou dissimule les faits, rapport circonstancié à la hiérarchie.",
      max: 2,
      isInfo: false
    }
  ];

  let activeTab = "liste";
  let editingId = null;
  let editingQuestionId = null;
  let searchFilter = "";
  let decisionFilter = "";
  let questionsCache = null;
  let candidatesCache = null;
  let dbSourceLabel = "local";

  function getSupabase() {
    return window.MDTApp?.supabaseClient || null;
  }

  function getCurrentAuthorName() {
    const app = window.MDTApp || {};
    const member = app.currentMember || {};
    const user = app.currentUser || {};
    const meta = user.user_metadata || {};

    const candidates = [
      member.display_name,
      member.displayName,
      member.username,
      member.name,
      member.discord_tag,
      meta.full_name,
      meta.name,
      meta.username,
      user.email,
      member.discord_id
    ];

    for (const val of candidates) {
      if (typeof val === "string" && val.trim()) {
        return val.trim();
      }
    }
    return "Membre P.A.";
  }

  function getPerms() {
    const p = window.MDTApp?.currentPermissions;
    if (!p) {
      return {
        canAddCandidat: true,
        canDeleteCandidat: true,
        canEditPoints: true,
        canEditInfos: true,
        canEditQuestions: true
      };
    }
    const fallbackManage = Boolean(p.can_manage_courses || p.can_manage_members || p.can_edit_permissions);
    return {
      canAddCandidat: p.can_add_recrutement_candidat !== undefined ? Boolean(p.can_add_recrutement_candidat) : fallbackManage,
      canDeleteCandidat: p.can_delete_recrutement_candidat !== undefined ? Boolean(p.can_delete_recrutement_candidat) : fallbackManage,
      canEditPoints: p.can_edit_recrutement_points !== undefined ? Boolean(p.can_edit_recrutement_points) : fallbackManage,
      canEditInfos: p.can_edit_recrutement_infos !== undefined ? Boolean(p.can_edit_recrutement_infos) : fallbackManage,
      canEditQuestions: p.can_edit_recrutement_questions !== undefined ? Boolean(p.can_edit_recrutement_questions) : fallbackManage
    };
  }

  function normalizeQuestion(row, fallbackIndex = 0) {
    const isInfo = Boolean(row.is_info ?? row.isInfo ?? false);
    const maxRaw = parseFloat(row.max_points ?? row.max ?? 0);
    return {
      id: String(row.id || `q_${Date.now()}_${fallbackIndex}`),
      cat: String(row.cat || "Connaissance global").trim() || "Connaissance global",
      question: String(row.question || "").trim(),
      expected: String(row.expected || "").trim(),
      max: isInfo ? 0 : (Number.isFinite(maxRaw) && maxRaw >= 0 ? maxRaw : 1),
      isInfo
    };
  }

  function loadLocalQuestions() {
    try {
      const raw = localStorage.getItem(QUESTIONS_STORAGE_KEY);
      if (!raw) return DEFAULT_QUESTIONS.map((q, i) => normalizeQuestion(q, i));
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length
        ? parsed.map((q, i) => normalizeQuestion(q, i))
        : DEFAULT_QUESTIONS.map((q, i) => normalizeQuestion(q, i));
    } catch (_) {
      return DEFAULT_QUESTIONS.map((q, i) => normalizeQuestion(q, i));
    }
  }

  function saveLocalQuestions(list) {
    try {
      localStorage.setItem(QUESTIONS_STORAGE_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  function loadLocalCandidates() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveLocalCandidates(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  function normalizeCandidateRow(row) {
    const addedBy = String(row.ajoute_par ?? row.added_by ?? row.created_by_name ?? row.modifie_par ?? "").trim();
    const modifiedBy = String(row.modifie_par ?? row.updated_by_name ?? addedBy).trim();
    return {
      id: String(row.id),
      nom: row.nom || "",
      experience: row.experience || "",
      vehicules: row.vehicules ?? "",
      decision_formateur: row.decision_formateur || "",
      decision_lead: row.decision_lead || "",
      commentaires: row.commentaires || "",
      ajoute_par: addedBy,
      modifie_par: modifiedBy,
      scores: row.scores && typeof row.scores === "object" ? row.scores : {},
      updated_at: row.updated_at || new Date().toISOString()
    };
  }

  async function syncDataFromDb() {
    const sb = getSupabase();
    const localQs = loadLocalQuestions();
    const localCs = loadLocalCandidates().map(normalizeCandidateRow);

    if (!sb) {
      questionsCache = localQs;
      candidatesCache = localCs;
      dbSourceLabel = "local";
      return;
    }

    try {
      const [qRes, cRes] = await Promise.all([
        sb.from(QUESTIONS_TABLE).select("*").order("sort_order", { ascending: true }),
        sb.from(CANDIDATES_TABLE).select("*").order("updated_at", { ascending: false })
      ]);

      if (!qRes.error && Array.isArray(qRes.data) && qRes.data.length > 0) {
        questionsCache = qRes.data.map((r, i) => normalizeQuestion(r, i));
        saveLocalQuestions(questionsCache);
        dbSourceLabel = "BDD";
      } else if (!qRes.error && Array.isArray(qRes.data) && qRes.data.length === 0) {
        const seedRows = DEFAULT_QUESTIONS.map((q, idx) => ({
          id: q.id,
          sort_order: idx,
          cat: q.cat,
          question: q.question,
          expected: q.expected,
          max_points: q.isInfo ? 0 : q.max,
          is_info: Boolean(q.isInfo),
          updated_at: new Date().toISOString()
        }));
        const ins = await sb.from(QUESTIONS_TABLE).upsert(seedRows, { onConflict: "id" });
        if (!ins.error) {
          questionsCache = DEFAULT_QUESTIONS.map((q, i) => normalizeQuestion(q, i));
          saveLocalQuestions(questionsCache);
          dbSourceLabel = "BDD";
        } else {
          questionsCache = localQs;
          dbSourceLabel = "local";
        }
      } else {
        questionsCache = localQs;
        dbSourceLabel = "local";
      }

      if (!cRes.error && Array.isArray(cRes.data)) {
        candidatesCache = cRes.data.map(normalizeCandidateRow);
        saveLocalCandidates(candidatesCache);
      } else {
        candidatesCache = localCs;
      }
    } catch (_) {
      questionsCache = localQs;
      candidatesCache = localCs;
      dbSourceLabel = "local";
    }
  }

  async function persistQuestions(list) {
    const perms = getPerms();
    if (!perms.canEditQuestions) {
      return { ok: false, error: "Permission refusée : modifier les questions et le barème." };
    }

    const normalized = list.map((q, i) => normalizeQuestion(q, i));
    questionsCache = normalized;
    saveLocalQuestions(normalized);

    const sb = getSupabase();
    if (!sb) return { ok: true, mode: "local" };

    try {
      const rows = normalized.map((q, idx) => ({
        id: q.id,
        sort_order: idx,
        cat: q.cat,
        question: q.question,
        expected: q.expected,
        max_points: q.isInfo ? 0 : q.max,
        is_info: Boolean(q.isInfo),
        updated_at: new Date().toISOString()
      }));

      const { data: existingRows, error: fetchErr } = await sb.from(QUESTIONS_TABLE).select("id");
      if (fetchErr) return { ok: false, error: fetchErr.message };

      const keepIds = new Set(rows.map(r => r.id));
      const toDelete = (existingRows || []).map(r => r.id).filter(id => !keepIds.has(id));
      if (toDelete.length > 0) {
        const { error: delErr } = await sb.from(QUESTIONS_TABLE).delete().in("id", toDelete);
        if (delErr) return { ok: false, error: delErr.message };
      }

      const { error: upErr } = await sb.from(QUESTIONS_TABLE).upsert(rows, { onConflict: "id" });
      if (upErr) return { ok: false, error: upErr.message };

      dbSourceLabel = "BDD";
      return { ok: true, mode: "BDD" };
    } catch (e) {
      return { ok: false, error: e.message || "Erreur BDD" };
    }
  }

  async function upsertCandidate(record, isExisting) {
    const perms = getPerms();
    if (!isExisting && !perms.canAddCandidat) {
      return { ok: false, error: "Permission refusée : ajouter un candidat." };
    }
    if (isExisting && !perms.canEditInfos && !perms.canEditPoints) {
      return { ok: false, error: "Permission refusée : modifier le candidat." };
    }

    const current = candidatesCache || loadLocalCandidates().map(normalizeCandidateRow);
    const exists = current.some(c => c.id === record.id);
    const nextList = exists
      ? current.map(c => (c.id === record.id ? record : c))
      : [record, ...current];

    candidatesCache = nextList;
    saveLocalCandidates(nextList);

    const sb = getSupabase();
    if (!sb) return { ok: true };

    const fullPayload = {
      id: record.id,
      nom: record.nom,
      experience: record.experience,
      vehicules: record.vehicules === "" ? 0 : parseFloat(record.vehicules) || 0,
      decision_formateur: record.decision_formateur,
      decision_lead: record.decision_lead,
      commentaires: record.commentaires,
      ajoute_par: record.ajoute_par || "",
      modifie_par: record.modifie_par || record.ajoute_par || "",
      scores: record.scores || {},
      updated_at: record.updated_at || new Date().toISOString()
    };

    try {
      let { error } = await sb.from(CANDIDATES_TABLE).upsert(fullPayload, { onConflict: "id" });
      if (error && /column|schema cache|ajoute_par|modifie_par/i.test(error.message || "")) {
        const fallbackPayload = { ...fullPayload };
        delete fallbackPayload.ajoute_par;
        delete fallbackPayload.modifie_par;
        const retry = await sb.from(CANDIDATES_TABLE).upsert(fallbackPayload, { onConflict: "id" });
        error = retry.error;
      }
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e.message || "Erreur BDD" };
    }
  }

  async function deleteCandidate(id) {
    const perms = getPerms();
    if (!perms.canDeleteCandidat) {
      return { ok: false, error: "Permission refusée : supprimer un candidat." };
    }

    const current = candidatesCache || loadLocalCandidates();
    const nextList = current.filter(x => x.id !== id);
    candidatesCache = nextList;
    saveLocalCandidates(nextList);

    const sb = getSupabase();
    if (!sb) return { ok: true };

    try {
      const { error } = await sb.from(CANDIDATES_TABLE).delete().eq("id", id);
      if (error) return { ok: false, error: error.message };
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e.message || "Erreur BDD" };
    }
  }

  function getQuestions() {
    if (!questionsCache) questionsCache = loadLocalQuestions();
    return questionsCache;
  }

  function getCandidates() {
    if (!candidatesCache) candidatesCache = loadLocalCandidates().map(normalizeCandidateRow);
    return candidatesCache;
  }

  function calcTotals(scores, vehicules, questions = getQuestions()) {
    const entretien = questions.reduce((sum, q) => {
      if (q.isInfo) return sum;
      const val = parseFloat(scores?.[q.id]);
      return sum + (Number.isFinite(val) ? val : 0);
    }, 0);
    const voitureVal = parseFloat(vehicules);
    const voiture = Number.isFinite(voitureVal) ? voitureVal : 0;
    const total30 = entretien + voiture;
    const total20 = (total30 / 30) * 20;
    return {
      entretien: Math.round(entretien * 100) / 100,
      voiture: Math.round(voiture * 100) / 100,
      total30: Math.round(total30 * 100) / 100,
      total20: Math.round(total20 * 100) / 100
    };
  }

  function decisionBadge(val) {
    const v = String(val || "").trim();
    if (v === "Oui") return `<span class="status-pill ok">Oui</span>`;
    if (v === "Non") return `<span class="status-pill bad">Non</span>`;
    if (v === "A voir") return `<span class="status-pill warn">À voir</span>`;
    return `<span class="status-pill">En attente</span>`;
  }

  async function render() {
    const { pageContent, escapeHTML } = window.MDTApp;
    await syncDataFromDb();

    const perms = getPerms();
    const candidates = getCandidates();
    const questions = getQuestions();

    if (activeTab === "form" && !editingId && !perms.canAddCandidat) {
      activeTab = "liste";
    }
    if (activeTab === "questions" && !perms.canEditQuestions) {
      activeTab = "liste";
    }

    const totalCount = candidates.length;
    const acceptedCount = candidates.filter(c => (c.decision_lead || c.decision_formateur) === "Oui").length;
    const pendingCount = candidates.filter(c => !c.decision_lead || c.decision_lead === "A voir").length;
    const avg20 = totalCount
      ? (candidates.reduce((s, c) => s + calcTotals(c.scores, c.vehicules, questions).total20, 0) / totalCount).toFixed(1)
      : "—";

    const showFormTab = editingId ? (perms.canEditInfos || perms.canEditPoints) : perms.canAddCandidat;

    pageContent.innerHTML = `
      <div class="page-heading">
        <div>
          <div class="eyebrow">Police Academy · Sélection</div>
          <h1 class="page-title">Recrutement</h1>
          <p class="page-desc">Entretien oral (20 pts), épreuve véhicules (10 pts), commentaires et décisions formateur / Lead P.A.</p>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button type="button" class="${activeTab === "liste" ? "btn-primary" : "btn-ghost"}" id="recTabListe">Suivi des candidats (${totalCount})</button>
          ${showFormTab ? `<button type="button" class="${activeTab === "form" ? "btn-primary" : "btn-ghost"}" id="recTabForm">${editingId ? "Modifier la fiche" : "+ Nouveau candidat"}</button>` : ""}
          ${perms.canEditQuestions ? `<button type="button" class="${activeTab === "questions" ? "btn-primary" : "btn-ghost"}" id="recTabQuestions">Questions &amp; Barème (${questions.length})</button>` : ""}
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-head">
            <span>Candidats</span>
            <span class="kpi-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></span>
          </div>
          <div class="kpi-value">${totalCount}</div>
          <div class="kpi-sub">Dossiers enregistrés (${escapeHTML(dbSourceLabel)})</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-head">
            <span>Retenus</span>
            <span class="kpi-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></span>
          </div>
          <div class="kpi-value ok">${acceptedCount}</div>
          <div class="kpi-sub">Décision Oui</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-head">
            <span>En attente / À voir</span>
            <span class="kpi-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></span>
          </div>
          <div class="kpi-value" style="color:var(--amber)">${pendingCount}</div>
          <div class="kpi-sub">À valider par Lead P.A.</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-head">
            <span>Moyenne / 20</span>
            <span class="kpi-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></span>
          </div>
          <div class="kpi-value">${escapeHTML(avg20)}</div>
          <div class="kpi-sub">Sur l'ensemble des fiches</div>
        </div>
      </div>

      <div id="recContainer"></div>
    `;

    document.getElementById("recTabListe").addEventListener("click", () => {
      activeTab = "liste";
      editingId = null;
      editingQuestionId = null;
      render();
    });

    document.getElementById("recTabForm")?.addEventListener("click", () => {
      activeTab = "form";
      editingQuestionId = null;
      render();
    });

    document.getElementById("recTabQuestions")?.addEventListener("click", () => {
      activeTab = "questions";
      editingId = null;
      editingQuestionId = null;
      render();
    });

    const container = document.getElementById("recContainer");
    if (activeTab === "form") {
      renderForm(container, candidates, questions, perms);
    } else if (activeTab === "questions") {
      renderQuestionsManager(container, questions, perms);
    } else {
      renderList(container, candidates, questions, perms);
    }
  }

  function renderList(container, candidates, questions, perms) {
    const { escapeHTML } = window.MDTApp;
    const canOpenFiche = perms.canEditInfos || perms.canEditPoints;
    const filtered = candidates.filter(c => {
      const qLower = searchFilter.toLowerCase();
      const matchSearch = !searchFilter
        || String(c.nom || "").toLowerCase().includes(qLower)
        || String(c.ajoute_par || "").toLowerCase().includes(qLower);
      const matchDecision = !decisionFilter || (c.decision_formateur === decisionFilter || c.decision_lead === decisionFilter);
      return matchSearch && matchDecision;
    });

    container.innerHTML = `
      <section class="panel">
        <div class="toolbar">
          <input type="text" id="recSearch" placeholder="Rechercher un candidat ou recruteur…" value="${escapeHTML(searchFilter)}">
          <select id="recFilterDecision">
            <option value="">Toutes les décisions</option>
            <option value="Oui" ${decisionFilter === "Oui" ? "selected" : ""}>Oui</option>
            <option value="A voir" ${decisionFilter === "A voir" ? "selected" : ""}>À voir</option>
            <option value="Non" ${decisionFilter === "Non" ? "selected" : ""}>Non</option>
          </select>
        </div>
        <div style="overflow-x:auto">
          ${filtered.length === 0 ? `<div class="empty">Aucun candidat enregistré pour le moment.${perms.canAddCandidat ? ` Clique sur <b>+ Nouveau candidat</b> pour commencer.` : ""}</div>` : `
          <table class="member-table">
            <thead>
              <tr>
                <th>Nom &amp; Prénom</th>
                <th>Ajouté par</th>
                <th>Entretien / 20</th>
                <th>Véhicules / 10</th>
                <th>Total / 30</th>
                <th>Note / 20</th>
                <th>Formateur</th>
                <th>Lead P.A</th>
                <th style="text-align:right">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map(c => {
                const t = calcTotals(c.scores, c.vehicules, questions);
                const addedBy = c.ajoute_par || "—";
                return `
                  <tr>
                    <td>
                      <div class="member-name">
                        <div class="member-avatar">${escapeHTML((c.nom || "??").trim().slice(0, 2).toUpperCase())}</div>
                        <div>
                          <div>${escapeHTML(c.nom)}</div>
                          ${c.experience ? `<small style="color:var(--muted);font-weight:400">Exp. : ${escapeHTML(c.experience)}</small>` : ""}
                        </div>
                      </div>
                    </td>
                    <td>
                      <div style="font-weight:600;color:#fff;font-size:13px">${escapeHTML(addedBy)}</div>
                      ${c.modifie_par && c.modifie_par !== c.ajoute_par ? `<small style="color:var(--muted)">MàJ : ${escapeHTML(c.modifie_par)}</small>` : ""}
                    </td>
                    <td><strong>${t.entretien}</strong> / 20</td>
                    <td><strong>${t.voiture}</strong> / 10</td>
                    <td><strong>${t.total30}</strong> / 30</td>
                    <td><span class="grade-tag">${t.total20} / 20</span></td>
                    <td>${decisionBadge(c.decision_formateur)}</td>
                    <td>${decisionBadge(c.decision_lead)}</td>
                    <td style="text-align:right;white-space:nowrap">
                      ${canOpenFiche ? `<button type="button" class="btn-ghost" data-edit="${escapeHTML(c.id)}">${perms.canEditInfos ? "Ouvrir" : "Noter"}</button>` : ""}
                      ${perms.canDeleteCandidat ? `<button type="button" class="btn-danger" data-del="${escapeHTML(c.id)}">Suppr.</button>` : ""}
                    </td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>`}
        </div>
      </section>
    `;

    document.getElementById("recSearch")?.addEventListener("input", (e) => {
      searchFilter = e.target.value;
      renderList(container, candidates, questions, perms);
    });
    document.getElementById("recFilterDecision")?.addEventListener("change", (e) => {
      decisionFilter = e.target.value;
      renderList(container, candidates, questions, perms);
    });
    container.querySelectorAll("[data-edit]").forEach(btn => {
      btn.addEventListener("click", () => {
        editingId = btn.getAttribute("data-edit");
        activeTab = "form";
        render();
      });
    });
    container.querySelectorAll("[data-del]").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-del");
        if (!confirm("Supprimer cette fiche candidat ?")) return;
        const res = await deleteCandidate(id);
        if (!res.ok) alert(res.error);
        render();
      });
    });
  }

  function renderForm(container, candidates, questions, perms) {
    const { escapeHTML } = window.MDTApp;
    const existing = editingId ? candidates.find(c => c.id === editingId) : null;
    const isExisting = Boolean(existing);
    const canEditInfos = isExisting ? perms.canEditInfos : perms.canAddCandidat;
    const canEditPoints = perms.canEditPoints;
    const scores = existing?.scores || {};
    const vehiculesVal = existing?.vehicules ?? "";
    const submitLabel = existing ? "Mettre à jour la fiche" : "Enregistrer le candidat";
    const authorDisplay = existing?.ajoute_par || getCurrentAuthorName();

    const categories = [...new Set(questions.map(q => q.cat))];

    container.innerHTML = `
      <form id="recForm">
        <section class="panel" style="margin-bottom:20px">
          <div class="panel-head" style="flex-wrap:wrap;gap:12px">
            <div>
              <h2>Identité &amp; Évaluation globale</h2>
              <span id="recLiveScore" style="color:var(--accent-bright);font-weight:600;display:inline-block;margin-top:4px">Total : 0 / 30 (0 / 20)</span>
              <div style="font-size:12px;color:var(--muted);margin-top:4px">${existing ? "Ajouté par" : "Sera ajouté par"} : <strong style="color:#fff">${escapeHTML(authorDisplay)}</strong></div>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap">
              <button type="button" class="btn-ghost" data-rec-cancel>Annuler</button>
              <button type="submit" class="btn-primary">${submitLabel}</button>
            </div>
          </div>
          <div class="panel-body">
            <div class="form-grid">
              <div class="field">
                <label for="recNom">Nom et Prénom *</label>
                <input id="recNom" type="text" required placeholder="Ex. John Doe" value="${escapeHTML(existing?.nom || "")}" ${canEditInfos ? "" : "disabled"}>
              </div>
              <div class="field">
                <label for="recExperience">Expérience antérieure (FDO / Sécurité)</label>
                <input id="recExperience" type="text" placeholder="Ex. Non / Oui (militaire)" value="${escapeHTML(existing?.experience || "")}" ${canEditInfos ? "" : "disabled"}>
              </div>
              <div class="field">
                <label for="recVehicules">Épreuve 2 : Véhicules (/ 10 pts)</label>
                <input id="recVehicules" type="number" min="0" max="10" step="0.5" placeholder="0 à 10" value="${escapeHTML(vehiculesVal)}" ${canEditPoints ? "" : "disabled"}>
              </div>
              <div class="field">
                <label for="recDecisionFormateur">Décision Formateur</label>
                <select id="recDecisionFormateur" ${canEditInfos ? "" : "disabled"}>
                  <option value="">En attente</option>
                  <option value="Oui" ${existing?.decision_formateur === "Oui" ? "selected" : ""}>Oui</option>
                  <option value="A voir" ${existing?.decision_formateur === "A voir" ? "selected" : ""}>À voir</option>
                  <option value="Non" ${existing?.decision_formateur === "Non" ? "selected" : ""}>Non</option>
                </select>
              </div>
              <div class="field">
                <label for="recDecisionLead">Décision Lead P.A</label>
                <select id="recDecisionLead" ${canEditInfos ? "" : "disabled"}>
                  <option value="">En attente</option>
                  <option value="Oui" ${existing?.decision_lead === "Oui" ? "selected" : ""}>Oui</option>
                  <option value="A voir" ${existing?.decision_lead === "A voir" ? "selected" : ""}>À voir</option>
                  <option value="Non" ${existing?.decision_lead === "Non" ? "selected" : ""}>Non</option>
                </select>
              </div>
            </div>
            <div class="field">
              <label for="recCommentaires">Commentaires (noter la moindre chose)</label>
              <textarea id="recCommentaires" placeholder="Attitude, sang-froid, points forts / faibles…" ${canEditInfos ? "" : "disabled"}>${escapeHTML(existing?.commentaires || "")}</textarea>
            </div>
          </div>
        </section>

        ${categories.map(cat => {
          const qs = questions.filter(q => q.cat === cat);
          return `
            <section class="panel" style="margin-bottom:20px">
              <div class="panel-head">
                <h2>${escapeHTML(cat)}</h2>
                <span>${qs.reduce((s, q) => s + (q.isInfo ? 0 : q.max), 0)} pts</span>
              </div>
              <div class="panel-body" style="display:grid;gap:14px">
                ${qs.map((q, idx) => `
                  <div style="padding:16px;border:1px solid var(--line);border-radius:var(--radius-md);background:var(--bg)">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap">
                      <div style="flex:1;min-width:240px">
                        <div style="font-weight:650;font-size:14px;color:#fff;margin-bottom:6px">${idx + 1}. ${escapeHTML(q.question)}</div>
                        <details style="font-size:12.5px;color:var(--muted)">
                          <summary style="cursor:pointer;color:var(--accent-bright)">Voir la réponse attendue</summary>
                          <div style="margin-top:8px;line-height:1.55;padding:10px 12px;border-left:2px solid var(--accent);background:var(--surface);border-radius:4px">
                            ${escapeHTML(q.expected)}
                          </div>
                        </details>
                      </div>
                      ${q.isInfo ? `<span class="status-pill">Info (0 pt)</span>` : `
                        <div class="field" style="width:125px;flex-shrink:0">
                          <label for="score_${escapeHTML(q.id)}">Points / ${q.max}</label>
                          <input class="rec-score-input" id="score_${escapeHTML(q.id)}" data-qid="${escapeHTML(q.id)}" type="number" min="0" max="${q.max}" step="0.25" value="${escapeHTML(scores[q.id] ?? "")}" placeholder="0 - ${q.max}" ${canEditPoints ? "" : "disabled"}>
                        </div>
                      `}
                    </div>
                  </div>
                `).join("")}
              </div>
            </section>
          `;
        }).join("")}

        <div id="recFormError" style="color:var(--red);font-size:13px;margin-bottom:12px"></div>

        <div class="form-actions" style="margin-top:16px">
          <button type="button" class="btn-ghost" data-rec-cancel>Annuler</button>
          <button type="submit" class="btn-primary">${submitLabel}</button>
        </div>
      </form>
    `;

    function updateLiveScore() {
      const tempScores = {};
      container.querySelectorAll(".rec-score-input").forEach(inp => {
        tempScores[inp.getAttribute("data-qid")] = inp.value;
      });
      const v = document.getElementById("recVehicules")?.value || 0;
      const t = calcTotals(tempScores, v, questions);
      const badge = document.getElementById("recLiveScore");
      if (badge) {
        badge.textContent = `Entretien : ${t.entretien}/20 · Total : ${t.total30}/30 (${t.total20}/20)`;
      }
    }

    container.querySelectorAll(".rec-score-input").forEach(inp => inp.addEventListener("input", updateLiveScore));
    document.getElementById("recVehicules")?.addEventListener("input", updateLiveScore);
    updateLiveScore();

    container.querySelectorAll("[data-rec-cancel]").forEach(btn => {
      btn.addEventListener("click", () => {
        activeTab = "liste";
        editingId = null;
        render();
      });
    });

    document.getElementById("recForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const errEl = document.getElementById("recFormError");
      if (errEl) errEl.textContent = "";

      const newScores = canEditPoints
        ? Object.fromEntries(
            Array.from(container.querySelectorAll(".rec-score-input")).map(inp => [
              inp.getAttribute("data-qid"),
              inp.value
            ])
          )
        : (existing?.scores || {});

      const currentActor = getCurrentAuthorName();
      const addedBy = existing?.ajoute_par || currentActor;

      const record = {
        id: existing ? existing.id : String(Date.now()),
        nom: canEditInfos ? document.getElementById("recNom").value.trim() : (existing?.nom || ""),
        experience: canEditInfos ? document.getElementById("recExperience").value.trim() : (existing?.experience || ""),
        vehicules: canEditPoints ? document.getElementById("recVehicules").value : (existing?.vehicules ?? ""),
        decision_formateur: canEditInfos ? document.getElementById("recDecisionFormateur").value : (existing?.decision_formateur || ""),
        decision_lead: canEditInfos ? document.getElementById("recDecisionLead").value : (existing?.decision_lead || ""),
        commentaires: canEditInfos ? document.getElementById("recCommentaires").value.trim() : (existing?.commentaires || ""),
        ajoute_par: addedBy,
        modifie_par: currentActor,
        scores: newScores,
        updated_at: new Date().toISOString()
      };

      const res = await upsertCandidate(record, isExisting);
      if (!res.ok) {
        if (errEl) errEl.textContent = res.error;
        return;
      }

      activeTab = "liste";
      editingId = null;
      render();
    });
  }

  function renderQuestionsManager(container, questions, perms) {
    const { escapeHTML } = window.MDTApp;
    const editingQ = editingQuestionId ? questions.find(q => q.id === editingQuestionId) : null;
    const totalEntretienMax = questions.reduce((sum, q) => sum + (q.isInfo ? 0 : q.max), 0);

    container.innerHTML = `
      <section class="panel" style="margin-bottom:20px">
        <div class="panel-head">
          <h2>${editingQ ? "Modifier une question" : "Ajouter une question"}</h2>
          <span>BARÈME ENTRETIEN : ${totalEntretienMax} PTS</span>
        </div>
        <div class="panel-body">
          <form id="recQuestionForm">
            <div class="form-grid">
              <div class="field">
                <label for="rqCat">Catégorie *</label>
                <input id="rqCat" type="text" required list="rqCatSuggestions" placeholder="Ex. Connaissance du métier" value="${escapeHTML(editingQ?.cat || "Connaissance global")}">
                <datalist id="rqCatSuggestions">
                  <option value="Connaissance global">
                  <option value="Connaissance du métier">
                  <option value="Mises en situation">
                </datalist>
              </div>
              <div class="field" style="display:flex;flex-direction:row;gap:12px;align-items:flex-end">
                <div class="field" style="flex:1">
                  <label for="rqMax">Points max</label>
                  <input id="rqMax" type="number" min="0" max="20" step="0.25" value="${escapeHTML(editingQ ? editingQ.max : 1)}" ${editingQ?.isInfo ? "disabled" : ""}>
                </div>
                <label style="display:inline-flex;align-items:center;gap:8px;padding:11px 12px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--bg);color:var(--muted);font-size:12.5px;cursor:pointer;white-space:nowrap">
                  <input id="rqIsInfo" type="checkbox" ${editingQ?.isInfo ? "checked" : ""}>
                  Question info (0 pt)
                </label>
              </div>
            </div>

            <div class="field" style="margin-bottom:16px">
              <label for="rqQuestion">Intitulé de la question *</label>
              <input id="rqQuestion" type="text" required placeholder="Ex. Quelle est la procédure lors d'un refus d'obtempérer ?" value="${escapeHTML(editingQ?.question || "")}">
            </div>

            <div class="field" style="margin-bottom:18px">
              <label for="rqExpected">Réponse attendue / grille d'évaluation</label>
              <textarea id="rqExpected" placeholder="Points clés attendus chez le candidat…">${escapeHTML(editingQ?.expected || "")}</textarea>
            </div>

            <div id="rqFeedback" style="margin-bottom:12px;font-size:13px"></div>

            <div class="form-actions">
              ${editingQ ? `<button type="button" class="btn-ghost" id="rqCancelEdit">Annuler l'édition</button>` : ""}
              <button type="button" class="btn-ghost" id="rqResetDefault">Réinitialiser par défaut</button>
              <button type="submit" class="btn-primary">${editingQ ? "Enregistrer la question" : "+ Ajouter la question"}</button>
            </div>
          </form>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2>Questions enregistrées (${questions.length})</h2>
          <span>ORDRE D'ENTRETIEN</span>
        </div>
        <div class="panel-body" style="display:grid;gap:12px">
          ${questions.map((q, idx) => `
            <div style="padding:16px;border:1px solid var(--line);border-radius:var(--radius-md);background:var(--bg);display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap">
              <div style="flex:1;min-width:250px">
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px">
                  <span class="grade-tag">#${idx + 1} · ${escapeHTML(q.cat)}</span>
                  <span class="status-pill">${q.isInfo ? "Info (0 pt)" : `${q.max} pt${q.max > 1 ? "s" : ""}`}</span>
                </div>
                <div style="font-weight:700;color:#fff;font-size:14px;margin-bottom:6px">${escapeHTML(q.question)}</div>
                <div style="font-size:12.5px;color:var(--muted);line-height:1.5">${escapeHTML(q.expected || "Aucune réponse attendue renseignée.")}</div>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;white-space:nowrap">
                <button type="button" class="btn-ghost" data-q-up="${escapeHTML(q.id)}" ${idx === 0 ? "disabled" : ""}>↑</button>
                <button type="button" class="btn-ghost" data-q-down="${escapeHTML(q.id)}" ${idx === questions.length - 1 ? "disabled" : ""}>↓</button>
                <button type="button" class="btn-ghost" data-q-edit="${escapeHTML(q.id)}">Modifier</button>
                <button type="button" class="btn-danger" data-q-del="${escapeHTML(q.id)}">Suppr.</button>
              </div>
            </div>
          `).join("")}
        </div>
      </section>
    `;

    const isInfoCheckbox = document.getElementById("rqIsInfo");
    const maxInput = document.getElementById("rqMax");
    const feedbackEl = document.getElementById("rqFeedback");

    isInfoCheckbox?.addEventListener("change", () => {
      if (!maxInput) return;
      if (isInfoCheckbox.checked) {
        maxInput.value = "0";
        maxInput.disabled = true;
      } else {
        maxInput.disabled = false;
        if (parseFloat(maxInput.value) === 0) maxInput.value = "1";
      }
    });

    document.getElementById("rqCancelEdit")?.addEventListener("click", () => {
      editingQuestionId = null;
      render();
    });

    document.getElementById("rqResetDefault")?.addEventListener("click", async () => {
      if (!confirm("Restaurer les 13 questions par défaut ?")) return;
      const res = await persistQuestions(DEFAULT_QUESTIONS);
      if (feedbackEl) {
        feedbackEl.style.color = res.ok ? "var(--green)" : "var(--red)";
        feedbackEl.textContent = res.ok
          ? `Questions réinitialisées (${res.mode}).`
          : `Erreur : ${res.error}`;
      }
      editingQuestionId = null;
      render();
    });

    document.getElementById("recQuestionForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const isInfo = Boolean(document.getElementById("rqIsInfo")?.checked);
      const rawMax = parseFloat(document.getElementById("rqMax")?.value);
      const item = normalizeQuestion({
        id: editingQ ? editingQ.id : `q_${Date.now()}`,
        cat: document.getElementById("rqCat").value,
        question: document.getElementById("rqQuestion").value,
        expected: document.getElementById("rqExpected").value,
        max: isInfo ? 0 : (Number.isFinite(rawMax) ? rawMax : 1),
        isInfo
      });

      const nextList = editingQ
        ? questions.map(q => (q.id === editingQ.id ? item : q))
        : [...questions, item];

      const res = await persistQuestions(nextList);
      if (feedbackEl) {
        feedbackEl.style.color = res.ok ? "var(--green)" : "var(--red)";
        feedbackEl.textContent = res.ok
          ? `Question sauvegardée (${res.mode}).`
          : `Erreur : ${res.error}`;
      }
      editingQuestionId = null;
      render();
    });

    container.querySelectorAll("[data-q-edit]").forEach(btn => {
      btn.addEventListener("click", () => {
        editingQuestionId = btn.getAttribute("data-q-edit");
        render();
      });
    });

    container.querySelectorAll("[data-q-del]").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-q-del");
        if (!confirm("Supprimer cette question ?")) return;
        const res = await persistQuestions(questions.filter(q => q.id !== id));
        if (!res.ok) alert(res.error);
        if (editingQuestionId === id) editingQuestionId = null;
        render();
      });
    });

    container.querySelectorAll("[data-q-up]").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-q-up");
        const idx = questions.findIndex(q => q.id === id);
        if (idx <= 0) return;
        const copy = [...questions];
        [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
        const res = await persistQuestions(copy);
        if (!res.ok) alert(res.error);
        render();
      });
    });

    container.querySelectorAll("[data-q-down]").forEach(btn => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-q-down");
        const idx = questions.findIndex(q => q.id === id);
        if (idx < 0 || idx >= questions.length - 1) return;
        const copy = [...questions];
        [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
        const res = await persistQuestions(copy);
        if (!res.ok) alert(res.error);
        render();
      });
    });
  }

  return { render };
})();
