window.ExamensModule = (function () {
  const DEFAULT_EXAM_SETS = {
    istc: {
      id: "istc",
      title: "I.S.T.C",
      category: "Fondamentaux",
      summary: "Discipline, chaîne de commandement, tenue et standardisation de base.",
      questions: [
        {
          id: "istc_q1",
          question: "Quelle règle encadre la chaîne de commandement au sein de la Police Academy ?",
          options: [
            "Respecter la hiérarchie et rendre compte aux grades supérieurs",
            "Contourner les responsables dès qu'une consigne semble longue",
            "Décider seul de modifier les règles internes"
          ],
          correctIndices: [0],
          correctIndex: 0
        },
        {
          id: "istc_q2",
          question: "Pourquoi la ponctualité et la tenue réglementaire sont-elles exigées ?",
          options: [
            "Uniquement pour l'esthétique des photos",
            "Pour garantir le sérieux, l'organisation et l'image de l'institution",
            "Pour éviter de patrouiller"
          ],
          correctIndices: [1],
          correctIndex: 1
        },
        {
          id: "istc_q3",
          question: "Quelle attitude adopter lors d'un briefing ou d'un débriefing ?",
          options: [
            "Couper la parole pour montrer qu'on connaît déjà le sujet",
            "Écouter attentivement, prendre note et poser ses questions au bon moment",
            "Quitter la salle avant la fin"
          ],
          correctIndices: [1],
          correctIndex: 1
        }
      ]
    },
    procedure: {
      id: "procedure",
      title: "Procédure",
      category: "Cadre légal",
      summary: "Contrôles, interpellations, droits, fouilles et rédaction des rapports.",
      questions: [
        {
          id: "proc_q1",
          question: "Quel est le premier réflexe lors d'un contrôle ou d'une interpellation ?",
          options: [
            "Sécuriser la zone et adopter une posture de vigilance",
            "Fouiller immédiatement sans vérifier la sécurité",
            "Ignorer le contexte autour de la personne"
          ],
          correctIndices: [0],
          correctIndex: 0
        },
        {
          id: "proc_q2",
          question: "Pourquoi respecter scrupuleusement la procédure lors d'une interpellation ?",
          options: [
            "Pour gagner du temps sur le rapport",
            "Pour protéger les personnes, sécuriser l'intervention et éviter les vices de procédure",
            "Uniquement si un supérieur regarde"
          ],
          correctIndices: [1],
          correctIndex: 1
        },
        {
          id: "proc_q3",
          question: "Que doit contenir un compte rendu d'intervention fiable ?",
          options: [
            "Des suppositions personnelles sans faits précis",
            "Les faits observés, le déroulé chronologique, le lieu et les actions effectuées",
            "Uniquement le résultat final en une ligne"
          ],
          correctIndices: [1],
          correctIndex: 1
        }
      ]
    },
    intervention: {
      id: "intervention",
      title: "Intervention",
      category: "Terrain",
      summary: "Gestion du terrain, périmètres, coordination d'équipe et maîtrise du risque.",
      questions: [
        {
          id: "int_q1",
          question: "Quelle est la priorité absolue à l'arrivée sur une intervention ?",
          options: [
            "Sécuriser les personnes et les lieux avant d'engager",
            "Engager immédiatement sans attendre de renfort",
            "Ignorer le périmètre tant que personne n'est blessé"
          ],
          correctIndices: [0],
          correctIndex: 0
        },
        {
          id: "int_q2",
          question: "Comment coordonner efficacement plusieurs unités sur le terrain ?",
          options: [
            "Chacun agit dans son coin sans prévenir",
            "Définir les rôles, annoncer ses déplacements et maintenir un périmètre clair",
            "Bloquer l'accès sans informer les autres unités"
          ],
          correctIndices: [1],
          correctIndex: 1
        },
        {
          id: "int_q3",
          question: "Que faire face à une situation dépassant le cadre d'un rookie ?",
          options: [
            "Improviser seul pour prouver son autonomie",
            "Couper sa radio pour se concentrer",
            "Rendre compte immédiatement à l'encadrement et appliquer le protocole"
          ],
          correctIndices: [2],
          correctIndex: 2
        }
      ]
    },
    radio_communication: {
      id: "radio_communication",
      title: "Radio & Communication",
      category: "Opérations",
      summary: "Clarté des messages, codes radio, priorité des transmissions et comptes rendus.",
      questions: [
        {
          id: "rad_q1",
          question: "Comment doit être effectuée une communication radio en situation active ?",
          options: [
            "Longue et détaillée avec des expressions familières",
            "Courte, claire, calme, avec indicatif, position et motif",
            "Uniquement par message écrit après l'intervention"
          ],
          correctIndices: [1],
          correctIndex: 1
        },
        {
          id: "rad_q2",
          question: "Quand faut-il laisser la priorité sur la fréquence radio ?",
          options: [
            "Lors d'une urgence, d'une poursuite ou d'une demande de renfort active",
            "Jamais, tous les messages se valent",
            "Uniquement pendant les pauses"
          ],
          correctIndices: [0],
          correctIndex: 0
        },
        {
          id: "rad_q3",
          question: "Pourquoi éviter les phrases longues et ambiguës à la radio ?",
          options: [
            "Pour ne pas fatiguer l'émetteur",
            "Pour éviter les incompréhensions et garder la fréquence disponible",
            "Parce que les chiffres sont interdits"
          ],
          correctIndices: [1],
          correctIndex: 1
        }
      ]
    }
  };

  const LOCAL_SETS_KEY = "mdt_pa_exam_sets_v1";
  const LOCAL_CODES_KEY = "mdt_pa_exam_codes_v1";

  function cloneSet(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function makeUuid() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function normalizeCorrectIndices(rawQuestion, optionsLength) {
    const maxLen = Math.max(1, Number(optionsLength) || 1);
    const collected = new Set();

    if (Array.isArray(rawQuestion?.correctIndices)) {
      rawQuestion.correctIndices.forEach((item) => {
        const n = Number(item);
        if (Number.isInteger(n) && n >= 0 && n < maxLen) {
          collected.add(n);
        }
      });
    } else if (Array.isArray(rawQuestion?.correct_answers)) {
      rawQuestion.correct_answers.forEach((item) => {
        const n = Number(item);
        if (Number.isInteger(n) && n >= 0 && n < maxLen) {
          collected.add(n);
        }
      });
    }

    if (collected.size === 0 && rawQuestion?.correctIndex !== undefined && rawQuestion?.correctIndex !== null) {
      const single = Number(rawQuestion.correctIndex);
      if (Number.isInteger(single) && single >= 0 && single < maxLen) {
        collected.add(single);
      }
    }

    if (collected.size === 0) {
      collected.add(0);
    }

    return Array.from(collected).sort((a, b) => a - b);
  }

  function sanitizeSingleSet(key, customSet, fallbackSet) {
    return {
      id: key,
      title: String(customSet?.title || fallbackSet.title).trim() || fallbackSet.title,
      category: String(customSet?.category || fallbackSet.category).trim() || fallbackSet.category,
      summary: String(customSet?.summary ?? fallbackSet.summary),
      questions: Array.isArray(customSet?.questions) && customSet.questions.length
        ? customSet.questions.map((q, qIdx) => {
            const opts = Array.isArray(q?.options) && q.options.length >= 2
              ? q.options.map((o) => String(o ?? ""))
              : ["Option 1", "Option 2"];
            const corrIndices = normalizeCorrectIndices(q, opts.length);
            return {
              id: String(q?.id || `${key}_q${qIdx + 1}`),
              question: String(q?.question ?? ""),
              options: opts,
              correctIndices: corrIndices,
              correctIndex: corrIndices[0]
            };
          })
        : cloneSet(fallbackSet.questions)
    };
  }

  function loadExamSets() {
    const base = {};
    Object.keys(DEFAULT_EXAM_SETS).forEach((key) => {
      base[key] = cloneSet(DEFAULT_EXAM_SETS[key]);
    });

    try {
      const raw = localStorage.getItem(LOCAL_SETS_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        Object.keys(base).forEach((key) => {
          if (parsed[key] && typeof parsed[key] === "object") {
            base[key] = sanitizeSingleSet(key, parsed[key], base[key]);
          }
        });
      }
    } catch (err) {
      console.warn("[Examens] Erreur chargement local des cartes :", err);
    }

    return base;
  }

  function saveExamSets(setsObj) {
    try {
      localStorage.setItem(LOCAL_SETS_KEY, JSON.stringify(setsObj));
    } catch (err) {
      console.warn("[Examens] Erreur sauvegarde local des cartes :", err);
    }
  }

  let examSets = loadExamSets();
  let selectedCardSetId = "istc";
  let lastFetchedRows = [];

  function getCtx() {
    return window.MDTApp || {};
  }

  function getExamPerms() {
    const p = getCtx().currentPermissions || {};
    const canAddQuestion = Boolean(p.can_add_exam_question);
    const canDeleteQuestion = Boolean(p.can_delete_exam_question);
    const canAddChoice = Boolean(p.can_add_exam_choice);
    const canDeleteChoice = Boolean(p.can_delete_exam_choice);
    const canEditQuestion = Boolean(p.can_edit_exam_question);
    const canEditAnswer = Boolean(p.can_edit_exam_answer);
    const canGenerateCode = Boolean(p.can_generate_exam_code);
    const canDeleteSession = Boolean(p.can_delete_exam_session);
    const canDeleteSubmission = Boolean(p.can_delete_exam_submission);

    const canOpenCard =
      canAddQuestion ||
      canDeleteQuestion ||
      canAddChoice ||
      canDeleteChoice ||
      canEditQuestion ||
      canEditAnswer;

    return {
      canAddQuestion,
      canDeleteQuestion,
      canAddChoice,
      canDeleteChoice,
      canEditQuestion,
      canEditAnswer,
      canGenerateCode,
      canDeleteSession,
      canDeleteSubmission,
      canOpenCard
    };
  }

  async function syncExamSetsFromRemote() {
    const { supabaseClient } = getCtx();
    if (!supabaseClient) return examSets;

    const { data, error } = await supabaseClient
      .from("pa_exam_sets")
      .select("id, data");

    if (error) {
      return examSets;
    }

    if (Array.isArray(data)) {
      const next = {};
      Object.keys(DEFAULT_EXAM_SETS).forEach((key) => {
        next[key] = cloneSet(DEFAULT_EXAM_SETS[key]);
      });

      data.forEach((row) => {
        const key = String(row?.id || "").trim();
        if (next[key] && row?.data && typeof row.data === "object") {
          next[key] = sanitizeSingleSet(key, row.data, next[key]);
        }
      });

      examSets = next;
      saveExamSets(examSets);
    }

    return examSets;
  }

  async function fetchRookieExamSet(setId) {
    const { supabaseClient } = getCtx();
    const fallback = getExamSetById(setId);

    if (!supabaseClient) {
      return {
        ...fallback,
        questions: fallback.questions.map((q) => ({
          id: q.id,
          question: q.question,
          options: q.options
        }))
      };
    }

    const { data, error } = await supabaseClient.rpc("get_exam_questions_for_rookie", {
      p_set_id: setId
    });

    if (!error && data && typeof data === "object" && data.ok === true && Array.isArray(data.questions)) {
      return {
        id: String(data.id || setId),
        title: String(data.title || fallback.title),
        category: String(data.category || fallback.category),
        summary: String(data.summary ?? fallback.summary),
        questions: data.questions.map((q, idx) => ({
          id: String(q?.id || `${setId}_q${idx + 1}`),
          question: String(q?.question ?? ""),
          options: Array.isArray(q?.options) ? q.options.map((o) => String(o ?? "")) : []
        }))
      };
    }

    return {
      ...fallback,
      questions: fallback.questions.map((q) => ({
        id: q.id,
        question: q.question,
        options: q.options
      }))
    };
  }

  async function persistExamSet(setId, setObj) {
    if (!getExamPerms().canOpenCard) {
      return { ok: false, remote: false, error: "Permission refusée pour modifier les cartes." };
    }

    const { supabaseClient } = getCtx();
    examSets[setId] = sanitizeSingleSet(setId, setObj, DEFAULT_EXAM_SETS[setId] || setObj);
    saveExamSets(examSets);

    if (!supabaseClient) {
      return { ok: true, remote: false };
    }

    const { error } = await supabaseClient
      .from("pa_exam_sets")
      .upsert(
        [{
          id: setId,
          data: examSets[setId],
          updated_at: new Date().toISOString()
        }],
        { onConflict: "id" }
      );

    if (error) {
      console.error("[Examens] Échec UPSERT pa_exam_sets :", error.message, error);
      return { ok: true, remote: false, error: error.message };
    }

    return { ok: true, remote: true };
  }

  async function resetExamSetToDefault(setId) {
    if (!getExamPerms().canOpenCard) {
      return { ok: false, remote: false, error: "Permission refusée pour réinitialiser la carte." };
    }

    const { supabaseClient } = getCtx();
    examSets[setId] = cloneSet(DEFAULT_EXAM_SETS[setId]);
    saveExamSets(examSets);

    if (!supabaseClient) {
      return { ok: true, remote: false };
    }

    const { error } = await supabaseClient
      .from("pa_exam_sets")
      .delete()
      .eq("id", setId);

    if (error) {
      console.warn("[Examens] Erreur DELETE reset pa_exam_sets :", error.message, error);
      return { ok: true, remote: false, error: error.message };
    }

    return { ok: true, remote: true };
  }

  function getExamSetList() {
    return [
      examSets.istc,
      examSets.procedure,
      examSets.intervention,
      examSets.radio_communication
    ].filter(Boolean);
  }

  function getExamSetById(setId) {
    return examSets[setId] || examSets.istc;
  }

  function detectSetIdFromText(text) {
    const t = String(text || "").toLowerCase();
    if (!t) return null;
    if (t.includes("procédure") || t.includes("procedure")) return "procedure";
    if (t.includes("intervention")) return "intervention";
    if (t.includes("radio") || t.includes("communication")) return "radio_communication";
    if (t.includes("istc") || t.includes("i.s.t.c")) return "istc";
    return null;
  }

  function resolveSetIdFromRecord(rec) {
    if (!rec) return null;
    const explicitId = String(rec.exam_set_id || "").trim();
    if (explicitId && DEFAULT_EXAM_SETS[explicitId]) return explicitId;
    return detectSetIdFromText(rec.exam_title);
  }

  function loadLocalCodes() {
    try {
      const raw = localStorage.getItem(LOCAL_CODES_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (err) {
      console.warn("[Examens] Erreur lecture localStorage des codes :", err);
      return [];
    }
  }

  function saveLocalCodes(list) {
    try {
      localStorage.setItem(LOCAL_CODES_KEY, JSON.stringify(list));
    } catch (err) {
      console.warn("[Examens] Erreur écriture localStorage des codes :", err);
    }
  }

  function normalizeSubmissions(record) {
    if (Array.isArray(record?.submissions) && record.submissions.length) {
      return record.submissions;
    }
    if (record?.submitted_at || record?.candidate_name || record?.score) {
      return [{
        candidate_name: record.candidate_name || "Candidat",
        exam_set_id: record.exam_set_id || record.answers?._questionnaire_id || resolveSetIdFromRecord(record),
        exam_set_title: record.exam_set_title || record.answers?._questionnaire_title || record.exam_title || "Examen",
        score: record.score || "Reçu",
        answers: record.answers || null,
        submitted_at: record.submitted_at || null
      }];
    }
    return [];
  }

  function generateRandomCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let part = "";
    for (let i = 0; i < 6; i++) {
      part += chars[Math.floor(Math.random() * chars.length)];
    }
    return "PA-" + part;
  }

  function formatRemaining(expiresAtIso) {
    const diffMs = new Date(expiresAtIso).getTime() - Date.now();
    if (Number.isNaN(diffMs) || diffMs <= 0) return "Expiré";
    const totalMin = Math.floor(diffMs / 60000);
    const sec = Math.floor((diffMs % 60000) / 1000);
    return `${totalMin}m ${String(sec).padStart(2, "0")}s`;
  }

  function parseChosenIndices(rawVal, optionsLength) {
    const maxLen = Math.max(0, Number(optionsLength) || 0);
    const set = new Set();

    const addIfValid = (val) => {
      if (val === null || val === undefined || val === "" || typeof val === "boolean") return;
      const num = Number(val);
      if (Number.isInteger(num) && num >= 0 && num < maxLen) {
        set.add(num);
      }
    };

    if (Array.isArray(rawVal)) {
      rawVal.forEach(addIfValid);
    } else {
      addIfValid(rawVal);
    }

    return Array.from(set).sort((a, b) => a - b);
  }

  function isQuestionAnswerCorrect(question, rawAnswer) {
    const options = Array.isArray(question?.options) ? question.options : [];
    const expected = normalizeCorrectIndices(question, options.length);
    const chosen = parseChosenIndices(rawAnswer, options.length);

    if (!expected.length || chosen.length !== expected.length) {
      return false;
    }

    return expected.every((idx, i) => chosen[i] === idx);
  }

  function computeScore(examSet, answersObj) {
    const questions = examSet?.questions || [];
    let good = 0;

    questions.forEach((q) => {
      if (isQuestionAnswerCorrect(q, answersObj?.[q.id])) {
        good += 1;
      }
    });

    return `${good} / ${questions.length}`;
  }

  async function createExamCode(examTitle, selectedSetId = null) {
    if (!getExamPerms().canGenerateCode) {
      return { record: null, remote: false, error: "Permission refusée pour générer un code." };
    }

    const { supabaseClient, currentMember } = getCtx();
    const code = generateRandomCode();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 60 * 60 * 1000).toISOString();
    const effectiveSetId = (selectedSetId && DEFAULT_EXAM_SETS[selectedSetId])
      ? selectedSetId
      : detectSetIdFromText(examTitle);
    const setObj = effectiveSetId ? getExamSetById(effectiveSetId) : null;

    const record = {
      id: makeUuid(),
      code,
      exam_title: (examTitle || (setObj ? `Examen ${setObj.title}` : "Session Examens Rookie")).trim(),
      exam_set_id: setObj ? setObj.id : null,
      created_by_discord_id: String(currentMember?.discord_id || ""),
      created_by_name: String(currentMember?.display_name || "Membre P.A."),
      created_at: now.toISOString(),
      expires_at: expiresAt,
      submissions: [],
      submitted_at: null,
      candidate_name: null,
      answers: null,
      score: null
    };

    const localList = loadLocalCodes();
    localList.unshift(record);
    saveLocalCodes(localList);

    if (supabaseClient) {
      const { data, error } = await supabaseClient
        .from("pa_exam_codes")
        .insert([record])
        .select()
        .maybeSingle();

      if (error) {
        console.error("[Examens] Échec INSERT pa_exam_codes :", error.message, error.details, error.hint, error);
        return { record, remote: false, error: error.message };
      }

      if (data) {
        const mergedRow = {
          ...record,
          ...data,
          exam_set_id: resolveSetIdFromRecord(data) || record.exam_set_id || null
        };
        const merged = [mergedRow, ...localList.filter((r) => r.code !== mergedRow.code)];
        saveLocalCodes(merged);
        return { record: mergedRow, remote: true };
      }
    }

    return { record, remote: false };
  }

  async function fetchExamCodes() {
    const { supabaseClient } = getCtx();
    const localList = loadLocalCodes();

    if (!supabaseClient) return localList;

    const { data, error } = await supabaseClient
      .from("pa_exam_codes")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.warn("[Examens] Erreur SELECT pa_exam_codes :", error.message, error);
      return localList;
    }

    if (!Array.isArray(data)) {
      return localList;
    }

    const localByCode = new Map();
    localList.forEach((row) => localByCode.set(String(row.code).toUpperCase(), row));

    const byCode = new Map();
    data.forEach((row) => {
      const key = String(row.code).toUpperCase();
      const localMatch = localByCode.get(key);
      const resolvedId = resolveSetIdFromRecord(row) || resolveSetIdFromRecord(localMatch) || null;
      byCode.set(key, {
        ...localMatch,
        ...row,
        exam_set_id: resolvedId
      });
    });
    localList.forEach((row) => {
      const key = String(row.code).toUpperCase();
      if (!byCode.has(key)) {
        byCode.set(key, {
          ...row,
          exam_set_id: resolveSetIdFromRecord(row) || null
        });
      }
    });

    const combined = Array.from(byCode.values()).sort(
      (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );
    saveLocalCodes(combined);
    return combined;
  }

  async function deleteExamCodeSession(record) {
    if (!getExamPerms().canDeleteSession) {
      alert("Vous n'avez pas la permission de supprimer une session d'examen.");
      return;
    }

    const { supabaseClient } = getCtx();
    if (!record) return;
    const targetCode = String(record.code || "").toUpperCase();

    const filteredLocal = loadLocalCodes().filter((item) => String(item.code).toUpperCase() !== targetCode);
    saveLocalCodes(filteredLocal);
    lastFetchedRows = lastFetchedRows.filter((item) => String(item.code).toUpperCase() !== targetCode);

    if (supabaseClient && targetCode && targetCode !== "DIRECT-PA") {
      const query = record.id
        ? supabaseClient.from("pa_exam_codes").delete().eq("id", record.id).select()
        : supabaseClient.from("pa_exam_codes").delete().ilike("code", targetCode).select();

      const { data, error } = await query;
      if (error) {
        alert("Erreur suppression BDD : " + error.message);
        return;
      }
      if (!Array.isArray(data) || data.length === 0) {
        alert("La session n'a pas été supprimée en BDD (vérifiez les droits RLS DELETE sur pa_exam_codes).");
        return;
      }
    }

    document.querySelector("#submissionAnswersDrawer")?.remove();
    await refreshTable();
  }

  async function deleteSubmissionFromSession(record, subIndex) {
    if (!getExamPerms().canDeleteSubmission) {
      alert("Vous n'avez pas la permission de supprimer la réponse d'un candidat.");
      return;
    }

    const { supabaseClient } = getCtx();
    if (!record) return;
    const idx = Number(subIndex);
    const currentSubs = normalizeSubmissions(record);
    if (idx < 0 || idx >= currentSubs.length) return;

    const nextSubs = currentSubs.filter((_, i) => i !== idx);
    const lastSub = nextSubs.length ? nextSubs[nextSubs.length - 1] : null;
    const targetCode = String(record.code || "").toUpperCase();

    const updatedRecord = {
      ...record,
      submissions: nextSubs,
      candidate_name: lastSub ? lastSub.candidate_name : null,
      score: lastSub ? lastSub.score : null,
      answers: lastSub ? lastSub.answers : null,
      submitted_at: lastSub ? lastSub.submitted_at : null
    };

    const nextLocal = loadLocalCodes().map((item) =>
      String(item.code).toUpperCase() === targetCode ? updatedRecord : item
    );
    saveLocalCodes(nextLocal);

    if (supabaseClient && targetCode && targetCode !== "DIRECT-PA") {
      const patch = {
        submissions: nextSubs,
        candidate_name: updatedRecord.candidate_name,
        score: updatedRecord.score,
        answers: updatedRecord.answers,
        submitted_at: updatedRecord.submitted_at
      };
      const query = record.id
        ? supabaseClient.from("pa_exam_codes").update(patch).eq("id", record.id)
        : supabaseClient.from("pa_exam_codes").update(patch).eq("code", record.code);
      const { error } = await query;
      if (error) {
        console.warn("[Examens] Erreur UPDATE soumission pa_exam_codes :", error.message, error);
      }
    }

    document.querySelector("#submissionAnswersDrawer")?.remove();
    await refreshTable();
  }

  async function verifyCodeForRookie(rawCode) {
    const { supabaseClient } = getCtx();
    const cleanCode = String(rawCode || "").trim().toUpperCase();
    if (!cleanCode) {
      return { ok: false, error: "Veuillez saisir un code d'examen." };
    }

    if (!supabaseClient) {
      const localList = loadLocalCodes();
      const rec = localList.find((item) => String(item.code || "").trim().toUpperCase() === cleanCode);
      if (!rec) {
        return { ok: false, error: "Code d'examen introuvable ou session supprimée." };
      }
      if (new Date(rec.expires_at).getTime() <= Date.now()) {
        return { ok: false, error: "Ce code a expiré (durée de validité : 1 heure)." };
      }
      return {
        ok: true,
        code: rec.code,
        exam_title: rec.exam_title,
        exam_set_id: resolveSetIdFromRecord(rec),
        expires_at: rec.expires_at
      };
    }

    const { data, error } = await supabaseClient
      .from("pa_exam_codes")
      .select("*")
      .ilike("code", cleanCode)
      .maybeSingle();

    if (error) {
      console.warn("[Examens] Erreur SELECT vérification pa_exam_codes :", error.message, error);
      return { ok: false, error: "Erreur de vérification : " + error.message };
    }

    if (!data) {
      const localList = loadLocalCodes();
      saveLocalCodes(localList.filter((item) => String(item.code || "").trim().toUpperCase() !== cleanCode));
      return { ok: false, error: "Code d'examen introuvable ou session supprimée." };
    }

    if (new Date(data.expires_at).getTime() <= Date.now()) {
      return { ok: false, error: "Ce code a expiré (durée de validité : 1 heure)." };
    }

    const resolvedSetId = resolveSetIdFromRecord(data);
    return {
      ok: true,
      id: data.id,
      code: data.code,
      exam_title: data.exam_title,
      exam_set_id: resolvedSetId,
      expires_at: data.expires_at
    };
  }

  async function submitExamForRookie(code, candidateName, examSet, answersObj, options = {}) {
    const { supabaseClient } = getCtx();
    const cleanCode = String(code || "").trim().toUpperCase();

    if (!options.directMemberSession) {
      const localListCheck = loadLocalCodes();
      const targetRec = localListCheck.find((item) => String(item.code || "").toUpperCase() === cleanCode);
      const lockedSetId = resolveSetIdFromRecord(targetRec);
      if (lockedSetId && examSet?.id !== lockedSetId) {
        return {
          ok: false,
          error: `Ce code correspond uniquement au questionnaire "${getExamSetById(lockedSetId).title}".`
        };
      }
    }

    const enrichedAnswers = {
      ...(answersObj || {}),
      _questionnaire_id: examSet.id,
      _questionnaire_title: examSet.title
    };

    const score = computeScore(examSet, answersObj);
    const submittedAt = new Date().toISOString();
    const entry = {
      candidate_name: candidateName,
      exam_set_id: examSet.id,
      exam_set_title: examSet.title,
      score,
      answers: enrichedAnswers,
      submitted_at: submittedAt
    };

    if (supabaseClient && !options.directMemberSession) {
      const { data: existing, error: fetchErr } = await supabaseClient
        .from("pa_exam_codes")
        .select("*")
        .ilike("code", cleanCode)
        .maybeSingle();

      if (fetchErr || !existing) {
        return { ok: false, error: fetchErr?.message || "Session introuvable ou supprimée dans la base." };
      }

      if (new Date(existing.expires_at).getTime() <= Date.now()) {
        return { ok: false, error: "Ce code a expiré." };
      }

      const prevSubs = normalizeSubmissions(existing);
      const nextSubs = [...prevSubs, entry];

      const { error: updateErr } = await supabaseClient
        .from("pa_exam_codes")
        .update({
          submissions: nextSubs,
          candidate_name: candidateName,
          answers: enrichedAnswers,
          score,
          submitted_at: submittedAt
        })
        .eq("id", existing.id);

      if (updateErr) {
        return { ok: false, error: "Erreur d'enregistrement en BDD : " + updateErr.message };
      }

      return { ok: true, score };
    }

    const localList = loadLocalCodes();
    const directRecord = {
      id: makeUuid(),
      code: "DIRECT-PA",
      exam_title: `Examen ${examSet.title}`,
      exam_set_id: examSet.id,
      created_by_discord_id: String(getCtx().currentMember?.discord_id || ""),
      created_by_name: String(getCtx().currentMember?.display_name || "Membre P.A."),
      created_at: submittedAt,
      expires_at: submittedAt,
      submissions: [entry],
      submitted_at: submittedAt,
      candidate_name: candidateName,
      answers: enrichedAnswers,
      score
    };
    localList.unshift(directRecord);
    saveLocalCodes(localList);
    return { ok: true, score };
  }

  function selectCard(setId, syncSelect = true) {
    const { $ } = getCtx();
    selectedCardSetId = DEFAULT_EXAM_SETS[setId] ? setId : "istc";
    const chosenSet = getExamSetById(selectedCardSetId);

    document.querySelectorAll("[data-exam-card]").forEach((card) => {
      const isSelected = card.getAttribute("data-exam-card") === selectedCardSetId;
      card.style.borderColor = isSelected ? "var(--blue)" : "var(--line)";
      card.style.boxShadow = isSelected ? "0 0 0 1px var(--blue)" : "none";
      const badge = card.querySelector("[data-card-selected-badge]");
      if (badge) {
        badge.classList.toggle("hidden", !isSelected);
      }
      const chooseBtn = card.querySelector("[data-choose-card]");
      if (chooseBtn) {
        chooseBtn.textContent = isSelected ? "✓ Carte sélectionnée" : "Sélectionner";
      }
    });

    if ($("selectedCardBanner")) {
      $("selectedCardBanner").innerHTML = `Questionnaire sélectionné : <strong>${chosenSet.title}</strong> (${chosenSet.questions.length} questions)`;
    }
    if (syncSelect && $("examSetSelect")) {
      $("examSetSelect").value = selectedCardSetId;
    }
    if ($("examTitleInput")) {
      $("examTitleInput").value = `Examen ${chosenSet.title}`;
    }
  }

  function formatChoiceSummary(question, indices) {
    const opts = Array.isArray(question?.options) ? question.options : [];
    const list = Array.isArray(indices) ? indices : [];
    if (!list.length) return "Aucune réponse";
    return list
      .map((idx) => `Choix ${idx + 1} (${opts[idx] ?? `Option ${idx + 1}`})`)
      .join(", ");
  }

  function renderQuestionEditorCard(q, qIdx, escapeHTML, perms) {
    const options = Array.isArray(q.options) && q.options.length >= 2 ? q.options : ["Choix 1", "Choix 2"];
    const correctSet = new Set(normalizeCorrectIndices(q, options.length));

    return `
      <div data-q-block data-q-id="${escapeHTML(q.id || `q_${qIdx + 1}`)}" style="padding:18px;border:1px solid var(--line);border-radius:var(--radius-md);background:var(--bg)">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px">
          <strong style="color:#fff;font-size:13.5px">Question ${qIdx + 1}</strong>
          ${perms.canDeleteQuestion ? `<button class="btn-danger" type="button" data-del-q="${qIdx}">Supprimer la question</button>` : ""}
        </div>

        <div class="field" style="margin-bottom:14px">
          <label>Énoncé de la question</label>
          <input type="text" data-q-text value="${escapeHTML(q.question || "")}" placeholder="Saisir l'intitulé de la question…" ${perms.canEditQuestion ? "" : "disabled"}>
        </div>

        <div style="display:grid;gap:10px;margin-bottom:14px">
          ${options.map((opt, oIdx) => {
            const isGood = correctSet.has(oIdx);
            return `
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                <span class="grade-tag">${oIdx + 1}</span>
                <input type="text" data-q-option value="${escapeHTML(opt)}" placeholder="Choix ${oIdx + 1}" style="flex:1;min-width:180px;padding:9px 12px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--surface);color:var(--text)" ${perms.canEditQuestion ? "" : "disabled"}>
                <label style="display:inline-flex;align-items:center;gap:6px;padding:7px 10px;border:1px solid ${isGood ? "rgba(43,182,115,.45)" : "var(--line)"};border-radius:var(--radius-sm);background:${isGood ? "var(--green-soft)" : "var(--surface)"};color:${isGood ? "#58d499" : "var(--muted)"};font-size:11.5px;font-weight:600;cursor:${perms.canEditAnswer ? "pointer" : "not-allowed"}">
                  <input type="checkbox" data-q-correct-cb value="${oIdx}" ${isGood ? "checked" : ""} ${perms.canEditAnswer ? "" : "disabled"}>
                  <span>Bonne réponse</span>
                </label>
                ${perms.canDeleteChoice && options.length > 2 ? `<button class="btn-danger" type="button" data-del-opt="${oIdx}" data-del-opt-q="${qIdx}">✕</button>` : ""}
              </div>
            `;
          }).join("")}
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
          <div style="font-size:12px;color:var(--muted)">
            Si plusieurs bonnes réponses sont cochées, toutes doivent être sélectionnées pour que la question soit comptée juste.
          </div>
          ${perms.canAddChoice ? `<button class="btn-ghost" type="button" data-add-opt="${qIdx}">+ Ajouter un choix</button>` : ""}
        </div>
      </div>
    `;
  }

  async function openCardEditor(setId, draftQuestions = null) {
    const perms = getExamPerms();
    if (!perms.canOpenCard) {
      alert("Vous n'avez pas la permission d'ouvrir ou modifier cette carte.");
      return;
    }

    await syncExamSetsFromRemote();
    const { escapeHTML, pageContent, crumb } = getCtx();
    const targetId = DEFAULT_EXAM_SETS[setId] ? setId : "istc";
    selectedCardSetId = targetId;
    const baseSet = getExamSetById(targetId);
    const questions = Array.isArray(draftQuestions) ? cloneSet(draftQuestions) : cloneSet(baseSet.questions);

    if (crumb) crumb.textContent = `Examens / Carte ${baseSet.title}`;

    pageContent.innerHTML = `
      <div class="page-heading">
        <div>
          <button class="btn-ghost" type="button" id="backFromCardEditorBtn" style="margin-bottom:10px">← Retour aux cartes d'examen</button>
          <div class="eyebrow">ÉDITION DE CARTE · ${escapeHTML(baseSet.id.toUpperCase())}</div>
          <h1 class="page-title">Ouvrir Carte : ${escapeHTML(baseSet.title)}</h1>
          <p class="page-desc">Gérez les questions, choix et bonnes réponses (une ou plusieurs) selon vos permissions.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn-ghost" type="button" id="resetCardDefaultBtn">Réinitialiser par défaut</button>
        </div>
      </div>

      <form id="cardEditorForm">
        <section class="panel" style="margin-bottom:18px">
          <div class="panel-head">
            <h2>Paramètres de la carte</h2>
            <span>${questions.length} QUESTION(S)</span>
          </div>
          <div class="panel-body">
            <div class="form-grid">
              <div class="field">
                <label for="cardTitleInput">Titre de la carte *</label>
                <input id="cardTitleInput" type="text" required value="${escapeHTML(baseSet.title)}" ${perms.canEditQuestion ? "" : "disabled"}>
              </div>
              <div class="field">
                <label for="cardCategoryInput">Catégorie *</label>
                <input id="cardCategoryInput" type="text" required value="${escapeHTML(baseSet.category)}" ${perms.canEditQuestion ? "" : "disabled"}>
              </div>
            </div>
            <div class="field">
              <label for="cardSummaryInput">Description</label>
              <textarea id="cardSummaryInput" ${perms.canEditQuestion ? "" : "disabled"}>${escapeHTML(baseSet.summary)}</textarea>
            </div>
          </div>
        </section>

        <section class="panel" style="margin-bottom:18px">
          <div class="panel-head">
            <h2>Questions &amp; Bonnes réponses</h2>
            ${perms.canAddQuestion ? `<button class="btn-primary" type="button" id="addQuestionBtn">+ Ajouter une question</button>` : `<span></span>`}
          </div>
          <div class="panel-body" id="questionsEditorContainer" style="display:grid;gap:16px">
            ${questions.map((q, qIdx) => renderQuestionEditorCard(q, qIdx, escapeHTML, perms)).join("")}
          </div>
        </section>

        <div id="cardEditorFeedback" class="hidden" style="margin-bottom:14px;padding:12px 14px;border:1px solid #28644f;border-radius:8px;background:#102b25;color:#7ce0b5;font-size:12px"></div>
        <div class="form-actions">
          <button class="btn-ghost" type="button" id="cancelCardEditorBtn">Retour</button>
          <button class="btn-primary" type="submit" id="saveCardChangesBtn">Enregistrer dans la BDD</button>
        </div>
      </form>
    `;

    function collectCurrentDraft() {
      const currentQuestions = [];
      pageContent.querySelectorAll("[data-q-block]").forEach((block, idx) => {
        const qId = block.getAttribute("data-q-id") || `${targetId}_q${idx + 1}`;
        const qText = block.querySelector("[data-q-text]")?.value ?? "";
        const optInputs = Array.from(block.querySelectorAll("[data-q-option]"));
        const options = optInputs.map((inp) => inp.value ?? "");
        const checkedIndices = Array.from(block.querySelectorAll("[data-q-correct-cb]:checked"))
          .map((cb) => Number(cb.value))
          .filter((n) => Number.isInteger(n) && n >= 0 && n < options.length);
        const safeCorrectIndices = checkedIndices.length
          ? Array.from(new Set(checkedIndices)).sort((a, b) => a - b)
          : [0];

        currentQuestions.push({
          id: qId,
          question: qText,
          options,
          correctIndices: safeCorrectIndices,
          correctIndex: safeCorrectIndices[0]
        });
      });
      return currentQuestions;
    }

    function rerenderQuestionsList(nextQs) {
      const container = pageContent.querySelector("#questionsEditorContainer");
      if (!container) return;
      container.innerHTML = nextQs.map((q, idx) => renderQuestionEditorCard(q, idx, escapeHTML, perms)).join("");
      bindQuestionEvents();
    }

    function bindQuestionEvents() {
      pageContent.querySelectorAll("[data-del-q]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (!perms.canDeleteQuestion) return;
          const idxToDel = Number(btn.getAttribute("data-del-q"));
          const draft = collectCurrentDraft();
          if (draft.length <= 1) {
            alert("La carte doit conserver au moins une question.");
            return;
          }
          rerenderQuestionsList(draft.filter((_, i) => i !== idxToDel));
        });
      });

      pageContent.querySelectorAll("[data-add-opt]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (!perms.canAddChoice) return;
          const qIdx = Number(btn.getAttribute("data-add-opt"));
          const draft = collectCurrentDraft();
          if (!draft[qIdx]) return;
          draft[qIdx].options.push(`Choix ${draft[qIdx].options.length + 1}`);
          rerenderQuestionsList(draft);
        });
      });

      pageContent.querySelectorAll("[data-del-opt]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (!perms.canDeleteChoice) return;
          const qIdx = Number(btn.getAttribute("data-del-opt-q"));
          const oIdx = Number(btn.getAttribute("data-del-opt"));
          const draft = collectCurrentDraft();
          if (!draft[qIdx] || draft[qIdx].options.length <= 2) {
            alert("Chaque question doit avoir au moins 2 choix.");
            return;
          }
          draft[qIdx].options.splice(oIdx, 1);
          const remaining = (draft[qIdx].correctIndices || [])
            .filter((idx) => idx !== oIdx)
            .map((idx) => (idx > oIdx ? idx - 1 : idx));
          draft[qIdx].correctIndices = remaining.length ? remaining : [0];
          draft[qIdx].correctIndex = draft[qIdx].correctIndices[0];
          rerenderQuestionsList(draft);
        });
      });

      pageContent.querySelectorAll("[data-q-correct-cb]").forEach((cb) => {
        cb.addEventListener("change", () => {
          const lbl = cb.closest("label");
          const isGood = !!cb.checked;
          if (lbl) {
            lbl.style.borderColor = isGood ? "rgba(43,182,115,.45)" : "var(--line)";
            lbl.style.background = isGood ? "var(--green-soft)" : "var(--surface)";
            lbl.style.color = isGood ? "#58d499" : "var(--muted)";
          }
        });
      });
    }

    bindQuestionEvents();

    pageContent.querySelector("#addQuestionBtn")?.addEventListener("click", () => {
      if (!perms.canAddQuestion) return;
      const draft = collectCurrentDraft();
      draft.push({
        id: `${targetId}_q_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        question: "",
        options: ["Réponse 1", "Réponse 2", "Réponse 3"],
        correctIndices: [0],
        correctIndex: 0
      });
      rerenderQuestionsList(draft);
    });

    pageContent.querySelector("#resetCardDefaultBtn")?.addEventListener("click", async () => {
      if (!confirm(`Réinitialiser la carte ${baseSet.title} avec les questions par défaut ?`)) return;
      await resetExamSetToDefault(targetId);
      openCardEditor(targetId);
    });

    pageContent.querySelector("#backFromCardEditorBtn")?.addEventListener("click", render);
    pageContent.querySelector("#cancelCardEditorBtn")?.addEventListener("click", render);

    pageContent.querySelector("#cardEditorForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const saveBtn = pageContent.querySelector("#saveCardChangesBtn");
      if (saveBtn) saveBtn.disabled = true;

      const newTitle = perms.canEditQuestion
        ? ((pageContent.querySelector("#cardTitleInput")?.value || "").trim() || baseSet.title)
        : baseSet.title;
      const newCategory = perms.canEditQuestion
        ? ((pageContent.querySelector("#cardCategoryInput")?.value || "").trim() || baseSet.category)
        : baseSet.category;
      const newSummary = perms.canEditQuestion
        ? ((pageContent.querySelector("#cardSummaryInput")?.value || "").trim())
        : baseSet.summary;

      const draftQuestions = collectCurrentDraft().map((q, idx) => {
        const origQ = baseSet.questions[idx] || {};
        const cleanOptions = q.options.map((opt, oIdx) =>
          perms.canEditQuestion ? (String(opt || "").trim() || `Choix ${oIdx + 1}`) : (origQ.options?.[oIdx] ?? opt)
        );
        const validCorrectIndices = perms.canEditAnswer
          ? normalizeCorrectIndices({ correctIndices: q.correctIndices }, cleanOptions.length)
          : normalizeCorrectIndices(origQ, cleanOptions.length);

        return {
          id: q.id || `${targetId}_q${idx + 1}`,
          question: perms.canEditQuestion ? (String(q.question || "").trim() || `Question ${idx + 1}`) : (origQ.question ?? q.question),
          options: cleanOptions,
          correctIndices: validCorrectIndices,
          correctIndex: validCorrectIndices[0]
        };
      });

      const res = await persistExamSet(targetId, {
        id: targetId,
        title: newTitle,
        category: newCategory,
        summary: newSummary,
        questions: draftQuestions
      });

      const fb = pageContent.querySelector("#cardEditorFeedback");
      if (fb) {
        fb.classList.remove("hidden");
        if (res.remote) {
          fb.style.borderColor = "#28644f";
          fb.style.background = "#102b25";
          fb.style.color = "#7ce0b5";
          fb.textContent = "✓ Carte enregistrée dans la base de données pour tout le monde.";
        } else {
          fb.style.borderColor = "#6a5824";
          fb.style.background = "#2b2410";
          fb.style.color = "#f3d078";
          fb.textContent = "Enregistré localement. Base non synchronisée : " + (res.error || "vérifiez Supabase");
        }
      }
      if (saveBtn) saveBtn.disabled = false;
    });
  }

  function openSubmissionModal(record, subIndex) {
    const { escapeHTML } = getCtx();
    const perms = getExamPerms();
    const subs = normalizeSubmissions(record);
    const idx = Number(subIndex);
    const sub = subs[idx];
    if (!sub) return;

    const setId = sub.exam_set_id || sub.answers?._questionnaire_id || resolveSetIdFromRecord(record) || "istc";
    const examSet = getExamSetById(setId);
    const answers = sub.answers || {};

    document.querySelector("#submissionAnswersDrawer")?.remove();

    const drawer = document.createElement("div");
    drawer.id = "submissionAnswersDrawer";
    drawer.style.cssText = "position:fixed;inset:0;z-index:90;background:rgba(4,6,10,.78);backdrop-filter:blur(4px);display:grid;place-items:center;padding:24px;overflow-y:auto";

    drawer.innerHTML = `
      <div class="panel" style="width:min(760px,100%);max-height:88vh;display:flex;flex-direction:column;margin:auto">
        <div class="panel-head">
          <div>
            <h2>Copies &amp; réponses · ${escapeHTML(sub.candidate_name || "Candidat")}</h2>
            <span>Code ${escapeHTML(record.code)} · ${escapeHTML(examSet.title)} · Score : ${escapeHTML(sub.score || "—")}</span>
          </div>
          <button type="button" class="btn-ghost" id="closeExamSubDrawerBtn">Fermer</button>
        </div>
        <div class="panel-body" style="overflow-y:auto;display:grid;gap:14px">
          ${examSet.questions.map((q, qIdx) => {
            const chosenList = parseChosenIndices(answers[q.id], q.options.length);
            const expectedList = normalizeCorrectIndices(q, q.options.length);
            const isCorrect = isQuestionAnswerCorrect(q, answers[q.id]);
            return `
              <div style="padding:14px 16px;border:1px solid var(--line);border-radius:var(--radius-md);background:var(--bg)">
                <div style="font-weight:700;color:#fff;margin-bottom:6px">${qIdx + 1}. ${escapeHTML(q.question)}</div>
                <div style="font-size:13px;color:${isCorrect ? "#58d499" : "#f59e9e"}">Réponse candidat : ${escapeHTML(formatChoiceSummary(q, chosenList))}</div>
                <div style="font-size:12.5px;color:var(--muted);margin-top:4px">Réponse(s) attendue(s) : ${escapeHTML(formatChoiceSummary(q, expectedList))}</div>
              </div>
            `;
          }).join("")}
        </div>
        <div class="panel-head" style="border-top:1px solid var(--line);border-bottom:0;justify-content:flex-end;gap:10px">
          ${perms.canDeleteSubmission ? `<button type="button" class="btn-danger" id="delExamSubDrawerBtn">Supprimer cette copie</button>` : ""}
          <button type="button" class="btn-primary" id="okExamSubDrawerBtn">Fermer</button>
        </div>
      </div>
    `;

    document.body.appendChild(drawer);

    const closeDrawer = () => drawer.remove();
    drawer.querySelector("#closeExamSubDrawerBtn")?.addEventListener("click", closeDrawer);
    drawer.querySelector("#okExamSubDrawerBtn")?.addEventListener("click", closeDrawer);
    drawer.addEventListener("click", (e) => {
      if (e.target === drawer) closeDrawer();
    });

    drawer.querySelector("#delExamSubDrawerBtn")?.addEventListener("click", async () => {
      if (!confirm("Supprimer la soumission de ce candidat ?")) return;
      await deleteSubmissionFromSession(record, idx);
    });
  }

  async function refreshTable() {
    const { $, escapeHTML } = getCtx();
    const perms = getExamPerms();
    const tbody = $("examCodesTbody");
    if (!tbody) return;

    tbody.innerHTML = `<tr><td colspan="6"><div class="empty">Chargement des sessions d'examen…</div></td></tr>`;
    const rows = await fetchExamCodes();
    lastFetchedRows = rows;

    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="6"><div class="empty">Aucune session d'examen générée pour le moment.</div></td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map((rec, idx) => {
      const expired = new Date(rec.expires_at).getTime() <= Date.now();
      const setId = resolveSetIdFromRecord(rec);
      const setObj = setId ? getExamSetById(setId) : null;
      const subs = normalizeSubmissions(rec);

      const candidatesHtml = subs.length
        ? subs.map((s, sIdx) => `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border:1px solid var(--line);border-radius:6px;background:var(--bg);margin-bottom:6px">
              <div>
                <strong style="color:#fff;font-size:12.5px">${escapeHTML(s.candidate_name || "Candidat")}</strong>
                <span class="grade-tag" style="margin-left:6px">${escapeHTML(s.score || "—")}</span>
              </div>
              <button type="button" class="btn-ghost" style="padding:5px 9px;font-size:11.5px" data-open-sub-row="${idx}" data-open-sub-idx="${sIdx}">Voir</button>
            </div>
          `).join("")
        : `<span style="color:var(--muted);font-size:12px">Aucune copie reçue</span>`;

      return `
        <tr>
          <td><span class="grade-tag">${escapeHTML(rec.code)}</span></td>
          <td>
            <div style="font-weight:700;color:#fff">${escapeHTML(rec.exam_title || "Session Examens")}</div>
            <small style="color:var(--muted)">Carte : ${escapeHTML(setObj ? setObj.title : "Questionnaire")}</small>
          </td>
          <td>${escapeHTML(rec.created_by_name || "Membre P.A.")}</td>
          <td>
            <span class="status-pill ${expired ? "bad" : "ok"}">${expired ? "Expiré" : escapeHTML(formatRemaining(rec.expires_at))}</span>
          </td>
          <td style="min-width:210px">${candidatesHtml}</td>
          <td style="text-align:right;white-space:nowrap">
            <button type="button" class="btn-ghost" data-copy-exam-code="${escapeHTML(rec.code)}">Copier</button>
            ${perms.canDeleteSession ? `<button type="button" class="btn-danger" data-del-exam-session="${idx}">Suppr.</button>` : ""}
          </td>
        </tr>
      `;
    }).join("");

    tbody.querySelectorAll("[data-copy-exam-code]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const codeText = btn.getAttribute("data-copy-exam-code") || "";
        try {
          await navigator.clipboard.writeText(codeText);
          btn.textContent = "Copié ✓";
          setTimeout(() => { btn.textContent = "Copier"; }, 1400);
        } catch (_) {
          alert("Code : " + codeText);
        }
      });
    });

    tbody.querySelectorAll("[data-open-sub-row]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const rIdx = Number(btn.getAttribute("data-open-sub-row"));
        const sIdx = Number(btn.getAttribute("data-open-sub-idx"));
        if (lastFetchedRows[rIdx]) openSubmissionModal(lastFetchedRows[rIdx], sIdx);
      });
    });

    tbody.querySelectorAll("[data-del-exam-session]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const rIdx = Number(btn.getAttribute("data-del-exam-session"));
        const target = lastFetchedRows[rIdx];
        if (!target) return;
        if (!confirm(`Supprimer la session ${target.code} ?`)) return;
        await deleteExamCodeSession(target);
      });
    });
  }

  async function render() {
    const { pageContent, escapeHTML } = getCtx();
    const perms = getExamPerms();

    await syncExamSetsFromRemote();
    const sets = getExamSetList();
    if (!DEFAULT_EXAM_SETS[selectedCardSetId]) selectedCardSetId = "istc";
    const activeSet = getExamSetById(selectedCardSetId);

    pageContent.innerHTML = `
      <div class="page-heading">
        <div>
          <div class="eyebrow">Police Academy · Évaluations</div>
          <h1 class="page-title">Examens</h1>
          <p class="page-desc">Gestion des cartes d'examen, génération de codes temporaires (1h) et suivi des copies.</p>
        </div>
        <button type="button" class="btn-ghost" id="refreshExamensBtn">Actualiser</button>
      </div>

      <section class="panel" style="margin-bottom:22px">
        <div class="panel-head">
          <h2>Cartes d'examen</h2>
          <span id="selectedCardBanner">Questionnaire sélectionné : <strong>${escapeHTML(activeSet.title)}</strong> (${activeSet.questions.length} questions)</span>
        </div>
        <div class="panel-body">
          <div class="module-grid">
            ${sets.map((s) => {
              const isSel = s.id === selectedCardSetId;
              return `
                <div data-exam-card="${escapeHTML(s.id)}" style="padding:20px;border:1px solid ${isSel ? "var(--blue)" : "var(--line)"};border-radius:var(--radius-md);background:var(--bg);${isSel ? "box-shadow:0 0 0 1px var(--blue)" : ""}">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px">
                    <span class="grade-tag">${escapeHTML(s.category)}</span>
                    <span class="status-pill ok ${isSel ? "" : "hidden"}" data-card-selected-badge>Sélectionnée</span>
                  </div>
                  <h3 style="font-size:18px;font-weight:800;color:#fff;margin-bottom:6px">${escapeHTML(s.title)}</h3>
                  <p style="font-size:13px;color:var(--muted);margin-bottom:14px">${escapeHTML(s.summary)}</p>
                  <div style="font-size:12px;color:var(--accent-bright);margin-bottom:16px">${s.questions.length} question(s) à choix multiples</div>
                  <div style="display:flex;gap:10px;flex-wrap:wrap">
                    <button type="button" class="btn-primary" data-choose-card="${escapeHTML(s.id)}">${isSel ? "✓ Carte sélectionnée" : "Sélectionner"}</button>
                    ${perms.canOpenCard ? `<button type="button" class="btn-ghost" data-open-card="${escapeHTML(s.id)}">Ouvrir / Modifier</button>` : ""}
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      </section>

      ${perms.canGenerateCode ? `
      <section class="panel" style="margin-bottom:22px">
        <div class="panel-head">
          <h2>Générer un code d'examen candidat</h2>
          <span>EXPIRATION 1 HEURE</span>
        </div>
        <div class="panel-body">
          <form id="examGenerateForm" class="form-grid" style="margin-bottom:0;align-items:end">
            <div class="field">
              <label for="examSetSelect">Questionnaire associé</label>
              <select id="examSetSelect">
                ${sets.map((s) => `<option value="${escapeHTML(s.id)}" ${s.id === selectedCardSetId ? "selected" : ""}>${escapeHTML(s.title)} (${s.questions.length} questions)</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label for="examTitleInput">Libellé de session</label>
              <input id="examTitleInput" type="text" value="Examen ${escapeHTML(activeSet.title)}" placeholder="Ex. Examen I.S.T.C">
            </div>
            <div class="form-actions" style="grid-column:1 / -1;justify-content:flex-start">
              <button type="submit" class="btn-primary" id="examGenerateBtn">Générer un code PA-</button>
            </div>
          </form>
          <div id="examGeneratedBox" class="hidden" style="margin-top:14px"></div>
        </div>
      </section>` : ""}

      <section class="panel">
        <div class="panel-head">
          <h2>Sessions &amp; copies reçues</h2>
          <span>EXAMENS</span>
        </div>
        <div style="overflow-x:auto">
          <table class="member-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Session</th>
                <th>Créé par</th>
                <th>Validité</th>
                <th>Candidats &amp; scores</th>
                <th style="text-align:right">Actions</th>
              </tr>
            </thead>
            <tbody id="examCodesTbody"></tbody>
          </table>
        </div>
      </section>
    `;

    pageContent.querySelectorAll("[data-choose-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectCard(btn.getAttribute("data-choose-card"), true);
      });
    });

    pageContent.querySelectorAll("[data-open-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openCardEditor(btn.getAttribute("data-open-card"));
      });
    });

    pageContent.querySelector("#examSetSelect")?.addEventListener("change", (e) => {
      selectCard(e.target.value, false);
    });

    pageContent.querySelector("#refreshExamensBtn")?.addEventListener("click", render);

    pageContent.querySelector("#examGenerateForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = pageContent.querySelector("#examGenerateBtn");
      const setId = pageContent.querySelector("#examSetSelect")?.value || selectedCardSetId;
      const titleVal = pageContent.querySelector("#examTitleInput")?.value || "";
      if (btn) btn.disabled = true;

      const res = await createExamCode(titleVal, setId);
      const box = pageContent.querySelector("#examGeneratedBox");

      if (btn) btn.disabled = false;
      if (!box) return;

      box.classList.remove("hidden");
      if (!res.record) {
        box.innerHTML = `<div class="notice" style="border-left-color:var(--red);color:#f59e9e">${escapeHTML(res.error || "Erreur lors de la génération.")}</div>`;
        return;
      }

      box.innerHTML = `
        <div class="notice">
          Code généré : <strong>${escapeHTML(res.record.code)}</strong> (${escapeHTML(res.record.exam_title)}) — valide 1 heure.
          ${res.remote ? "" : `<span style="color:#f0c36d"> · Sauvegardé en local (${escapeHTML(res.error || "hors ligne")})</span>`}
        </div>
      `;
      await refreshTable();
    });

    await refreshTable();
  }

  async function renderRookieExamScreen(codeInfo, container) {
    const { escapeHTML } = window.MDTApp || {};
    const esc = escapeHTML || ((v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));
    const targetContainer = container || document.getElementById("authScreen");
    if (!targetContainer) return;

    const setId = codeInfo.exam_set_id || "istc";
    const examSet = await fetchRookieExamSet(setId);

    targetContainer.innerHTML = `
      <div class="auth-card tac-frame" style="width:min(680px,100%);text-align:left">
        <div class="auth-sys-bar"><i></i> SESSION CANDIDAT · ${esc(codeInfo.code)}</div>
        <h1 style="font-size:20px;margin-bottom:4px">${esc(codeInfo.exam_title || examSet.title)}</h1>
        <div class="sub" style="margin-bottom:18px">Questionnaire ${esc(examSet.title)} · ${examSet.questions.length} questions</div>

        <form id="rookieExamForm">
          <div class="field" style="margin-bottom:18px">
            <label for="rookieCandidateName">Nom et Prénom du candidat *</label>
            <input id="rookieCandidateName" type="text" required placeholder="Ex. Alex Martin">
          </div>

          <div style="display:grid;gap:14px;margin-bottom:20px">
            ${examSet.questions.map((q, qIdx) => `
              <div style="padding:14px;border:1px solid var(--line);border-radius:var(--radius-md);background:var(--bg)">
                <div style="font-weight:700;color:#fff;margin-bottom:10px;font-size:13.5px">${qIdx + 1}. ${esc(q.question)}</div>
                <div style="display:grid;gap:8px">
                  ${q.options.map((opt, oIdx) => `
                    <label style="display:flex;align-items:center;gap:10px;font-size:13px;color:#d6dce6;cursor:pointer">
                      <input type="checkbox" name="q_${esc(q.id)}" value="${oIdx}">
                      <span>${esc(opt)}</span>
                    </label>
                  `).join("")}
                </div>
              </div>
            `).join("")}
          </div>

          <div id="rookieSubmitMsg" style="margin-bottom:12px;font-size:13px"></div>
          <div style="display:flex;gap:10px;justify-content:flex-end">
            <button type="button" class="btn-ghost" onclick="window.location.reload()">Quitter</button>
            <button type="submit" class="btn-primary" id="rookieSubmitBtn">Valider l'examen</button>
          </div>
        </form>
      </div>
    `;

    targetContainer.querySelector("#rookieExamForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const candName = (targetContainer.querySelector("#rookieCandidateName")?.value || "").trim();
      if (!candName) return;

      const answersObj = {};
      examSet.questions.forEach((q) => {
        const checkedList = Array.from(targetContainer.querySelectorAll(`input[name="q_${q.id}"]:checked`))
          .map((el) => Number(el.value))
          .filter((n) => Number.isInteger(n) && n >= 0 && n < q.options.length);
        answersObj[q.id] = Array.from(new Set(checkedList)).sort((a, b) => a - b);
      });

      const btn = targetContainer.querySelector("#rookieSubmitBtn");
      const msgEl = targetContainer.querySelector("#rookieSubmitMsg");
      if (btn) btn.disabled = true;

      const res = await submitExamForRookie(codeInfo.code, candName, examSet, answersObj);
      if (btn) btn.disabled = false;

      if (!res.ok) {
        if (msgEl) msgEl.innerHTML = `<span style="color:var(--red)">${esc(res.error || "Erreur lors de l'envoi.")}</span>`;
        return;
      }

      targetContainer.innerHTML = `
        <div class="auth-card tac-frame" style="width:min(480px,100%)">
          <div class="auth-sys-bar"><i></i> EXAMEN TRANSMIS</div>
          <h1>Examen envoyé</h1>
          <div class="auth-message">
            Merci <strong>${esc(candName)}</strong>, votre évaluation <strong>${esc(examSet.title)}</strong> a bien été enregistrée.<br>
            Résultat : <strong>${esc(res.score)}</strong>
          </div>
          <button type="button" class="auth-action" onclick="window.location.reload()">Retour à l'accueil</button>
        </div>
      `;
    });
  }

  return {
    render,
    verifyCodeForRookie,
    renderRookieExamScreen
  };
})();
```[cite: 1]
