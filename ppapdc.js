(function () {
  const DEFAULT_EXAM_SETS = {
    ppa: {
      id: "ppa",
      title: "PPA",
      category: "Évaluation",
      summary: "Évaluation dédiée au module PPA : règles, mise en situation et conformité.",
      questions: [
        {
          id: "ppa_q1",
          question: "Quel est l'objectif principal de l'évaluation PPA ?",
          options: [
            "Vérifier la maîtrise des règles et la rigueur d'application",
            "Aller le plus vite possible sans vérifier les consignes",
            "Ignorer les étapes de contrôle"
          ],
          correctIndex: 0
        },
        {
          id: "ppa_q2",
          question: "Quelle attitude adopter si un point de règle PPA prête à confusion ?",
          options: [
            "Appliquer une règle inventée sur le moment",
            "Demander clarification à l'encadrement et vérifier le protocole officiel",
            "Ne pas en tenir compte"
          ],
          correctIndex: 1
        },
        {
          id: "ppa_q3",
          question: "Comment conclure correctement une mise en situation PPA ?",
          options: [
            "Quitter la zone sans informer personne",
            "Vérifier la sécurité finale, rendre compte et rédiger un retour clair",
            "Attendre qu'un supérieur devine le résultat"
          ],
          correctIndex: 1
        }
      ]
    },
    pdc: {
      id: "pdc",
      title: "PDC",
      category: "Évaluation",
      summary: "Évaluation dédiée au module PDC : vigilance, maîtrise et exécution sur le terrain.",
      questions: [
        {
          id: "pdc_q1",
          question: "Quel réflexe est indispensable dès le début d'une épreuve PDC ?",
          options: [
            "Analyser l'environnement, les consignes et les conditions de sécurité",
            "Démarrer sans écouter les instructions",
            "Négliger les angles morts et la signalisation"
          ],
          correctIndex: 0
        },
        {
          id: "pdc_q2",
          question: "Comment réagir face à un imprévu durant une session PDC ?",
          options: [
            "Garder son calme, adapter sa conduite/action au cadre prévu et annoncer si nécessaire",
            "Paniquer et brusquer les manœuvres",
            "Quitter l'exercice sans prévenir"
          ],
          correctIndex: 0
        },
        {
          id: "pdc_q3",
          question: "Pourquoi le débriefing après un test PDC est-il important ?",
          options: [
            "Pour identifier les points forts, corriger les erreurs et valider les acquis",
            "Uniquement pour noter la durée totale",
            "Il n'apporte rien de particulier"
          ],
          correctIndex: 0
        }
      ]
    }
  };

  const LOCAL_SETS_KEY = "mdt_pa_ppapdc_sets_v1";
  const LOCAL_CODES_KEY = "mdt_pa_ppapdc_codes_v1";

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
            let corr = Number(q?.correctIndex);
            if (!Number.isInteger(corr) || corr < 0 || corr >= opts.length) {
              corr = 0;
            }
            return {
              id: String(q?.id || `${key}_q${qIdx + 1}`),
              question: String(q?.question ?? ""),
              options: opts,
              correctIndex: corr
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
      console.warn("[PPA/PDC] Erreur chargement local des cartes :", err);
    }

    return base;
  }

  function saveExamSets(setsObj) {
    try {
      localStorage.setItem(LOCAL_SETS_KEY, JSON.stringify(setsObj));
    } catch (err) {
      console.warn("[PPA/PDC] Erreur sauvegarde local des cartes :", err);
    }
  }

  let examSets = loadExamSets();
  let selectedCardSetId = "ppa";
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
      .select("id, data")
      .in("id", ["ppa", "pdc"]);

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
      console.error("[PPA/PDC] Échec UPSERT pa_exam_sets :", error.message, error);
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
      console.warn("[PPA/PDC] Erreur DELETE reset pa_exam_sets :", error.message, error);
      return { ok: true, remote: false, error: error.message };
    }

    return { ok: true, remote: true };
  }

  function getExamSetList() {
    return [examSets.ppa, examSets.pdc].filter(Boolean);
  }

  function getExamSetById(setId) {
    return examSets[setId] || examSets.ppa;
  }

  function detectSetIdFromText(text) {
    const t = String(text || "").toLowerCase();
    if (!t) return null;
    if (/\bppa\b/.test(t)) return "ppa";
    if (/\bpdc\b/.test(t)) return "pdc";
    return null;
  }

  function resolveSetIdFromRecord(rec) {
    if (!rec) return null;
    const explicitId = String(rec.exam_set_id || "").trim();
    if (explicitId && DEFAULT_EXAM_SETS[explicitId]) return explicitId;
    return detectSetIdFromText(rec.exam_title);
  }

  function isPpaPdcRecord(rec) {
    if (!rec) return false;
    const id = String(rec.exam_set_id || "").trim().toLowerCase();
    if (id === "ppa" || id === "pdc") return true;
    const title = String(rec.exam_title || "").toLowerCase();
    return /\bppa\b/.test(title) || /\bpdc\b/.test(title);
  }

  function loadLocalCodes() {
    try {
      const raw = localStorage.getItem(LOCAL_CODES_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (err) {
      console.warn("[PPA/PDC] Erreur lecture localStorage des codes :", err);
      return [];
    }
  }

  function saveLocalCodes(list) {
    try {
      localStorage.setItem(LOCAL_CODES_KEY, JSON.stringify(list));
    } catch (err) {
      console.warn("[PPA/PDC] Erreur écriture localStorage des codes :", err);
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
        exam_set_title: record.exam_set_title || record.answers?._questionnaire_title || record.exam_title || "PPA / PDC",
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
    return "PP-" + part;
  }

  function formatRemaining(expiresAtIso) {
    const diffMs = new Date(expiresAtIso).getTime() - Date.now();
    if (Number.isNaN(diffMs) || diffMs <= 0) return "Expiré";
    const totalMin = Math.floor(diffMs / 60000);
    const sec = Math.floor((diffMs % 60000) / 1000);
    return `${totalMin}m ${String(sec).padStart(2, "0")}s`;
  }

  function parseAnswerIndex(rawVal, optionsLength) {
    if (rawVal === null || rawVal === undefined || rawVal === "" || typeof rawVal === "boolean") {
      return null;
    }
    const num = Number(rawVal);
    if (!Number.isInteger(num) || num < 0 || num >= optionsLength) {
      return null;
    }
    return num;
  }

  function computeScore(examSet, answersObj) {
    const questions = examSet?.questions || [];
    let good = 0;

    questions.forEach((q) => {
      const chosenIdx = parseAnswerIndex(answersObj?.[q.id], q.options.length);
      if (chosenIdx !== null && chosenIdx === q.correctIndex) {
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
      exam_title: (examTitle || (setObj ? `Examen ${setObj.title}` : "Session PPA / PDC")).trim(),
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
        console.error("[PPA/PDC] Échec INSERT pa_exam_codes :", error.message, error);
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
      console.warn("[PPA/PDC] Erreur SELECT pa_exam_codes :", error.message, error);
      return localList;
    }

    if (!Array.isArray(data)) {
      return localList;
    }

    const localByCode = new Map();
    localList.forEach((row) => localByCode.set(String(row.code).toUpperCase(), row));

    const byCode = new Map();
    data.filter(isPpaPdcRecord).forEach((row) => {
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
      alert("Vous n'avez pas la permission de supprimer une session PPA / PDC.");
      return;
    }

    const { supabaseClient } = getCtx();
    if (!record) return;
    const targetCode = String(record.code || "").toUpperCase();

    const filteredLocal = loadLocalCodes().filter((item) => String(item.code).toUpperCase() !== targetCode);
    saveLocalCodes(filteredLocal);

    if (supabaseClient && targetCode && targetCode !== "DIRECT-PP") {
      const query = record.id
        ? supabaseClient.from("pa_exam_codes").delete().eq("id", record.id)
        : supabaseClient.from("pa_exam_codes").delete().eq("code", record.code);
      const { error } = await query;
      if (error) {
        console.warn("[PPA/PDC] Erreur DELETE pa_exam_codes :", error.message, error);
      }
    }

    document.querySelector("#ppapdcAnswersDrawer")?.remove();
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

    if (supabaseClient && targetCode && targetCode !== "DIRECT-PP") {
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
        console.warn("[PPA/PDC] Erreur UPDATE soumission pa_exam_codes :", error.message, error);
      }
    }

    document.querySelector("#ppapdcAnswersDrawer")?.remove();
    await refreshTable();
  }

  async function verifyCodeForRookie(rawCode) {
    const { supabaseClient } = getCtx();
    const cleanCode = String(rawCode || "").trim().toUpperCase();
    if (!cleanCode) {
      return { ok: false, error: "Veuillez saisir un code PPA / PDC." };
    }

    const localList = loadLocalCodes();
    let rec = localList.find((item) => String(item.code || "").trim().toUpperCase() === cleanCode);

    if (supabaseClient) {
      const { data, error } = await supabaseClient
        .from("pa_exam_codes")
        .select("*")
        .ilike("code", cleanCode)
        .maybeSingle();

      if (!error && data && isPpaPdcRecord(data)) {
        const mergedSetId = resolveSetIdFromRecord(data) || resolveSetIdFromRecord(rec) || null;
        rec = { ...rec, ...data, exam_set_id: mergedSetId };
        saveLocalCodes([rec, ...localList.filter((item) => String(item.code).toUpperCase() !== cleanCode)]);
      }
    }

    if (rec) {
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

    return { ok: false, error: "Code PPA / PDC introuvable." };
  }

  async function submitExamForRookie(code, candidateName, examSet, answersObj) {
    const { supabaseClient } = getCtx();
    const cleanCode = String(code || "").trim().toUpperCase();

    const enrichedAnswers = {
      ...(answersObj || {}),
      _questionnaire_id: examSet.id,
      _questionnaire_title: examSet.title
    };

    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc("submit_exam_attempt", {
        p_code: cleanCode,
        p_candidate_name: `${candidateName} [${examSet.title}]`,
        p_answers: enrichedAnswers,
        p_score: null
      });

      if (error) {
        return { ok: false, error: error.message || "Erreur lors de la soumission côté serveur." };
      }

      if (data && typeof data === "object" && data.ok !== false) {
        const serverScore = String(data.score || "0 / " + (examSet.questions?.length || 0));
        const submittedAt = new Date().toISOString();
        const entry = {
          candidate_name: candidateName,
          exam_set_id: examSet.id,
          exam_set_title: examSet.title,
          score: serverScore,
          answers: enrichedAnswers,
          submitted_at: submittedAt
        };
        const localList = loadLocalCodes().map((item) => {
          if (String(item.code).toUpperCase() !== cleanCode) return item;
          const prevSubs = normalizeSubmissions(item);
          return {
            ...item,
            submissions: [...prevSubs, entry],
            candidate_name: candidateName,
            answers: enrichedAnswers,
            score: serverScore,
            submitted_at: submittedAt
          };
        });
        saveLocalCodes(localList);
        return { ok: true, score: serverScore };
      }
    }

    const score = computeScore(examSet, answersObj);
    return { ok: true, score };
  }

  function selectCard(setId, syncSelect = true) {
    const { $ } = getCtx();
    selectedCardSetId = DEFAULT_EXAM_SETS[setId] ? setId : "ppa";
    const chosenSet = getExamSetById(selectedCardSetId);

    document.querySelectorAll("[data-ppapdc-card]").forEach((card) => {
      const isSelected = card.getAttribute("data-ppapdc-card") === selectedCardSetId;
      card.style.borderColor = isSelected ? "var(--blue)" : "var(--line)";
      card.style.boxShadow = isSelected ? "0 0 0 1px var(--blue)" : "none";
      const badge = card.querySelector("[data-card-selected-badge]");
      if (badge) badge.classList.toggle("hidden", !isSelected);
      const chooseBtn = card.querySelector("[data-choose-ppapdc-card]");
      if (chooseBtn) chooseBtn.textContent = isSelected ? "✓ Carte sélectionnée" : "Sélectionner";
    });

    if ($("selectedPpaPdcBanner")) {
      $("selectedPpaPdcBanner").innerHTML = `Questionnaire sélectionné : <strong>${chosenSet.title}</strong> (${chosenSet.questions.length} questions)`;
    }
    if (syncSelect && $("ppapdcSetSelect")) {
      $("ppapdcSetSelect").value = selectedCardSetId;
    }
    if ($("ppapdcTitleInput")) {
      $("ppapdcTitleInput").value = `Examen ${chosenSet.title}`;
    }
  }

  async function openCardEditor(setId, draftQuestions = null) {
    const perms = getExamPerms();
    if (!perms.canOpenCard) {
      alert("Vous n'avez pas la permission d'ouvrir ou modifier cette carte.");
      return;
    }

    await syncExamSetsFromRemote();
    const { escapeHTML, pageContent, crumb } = getCtx();
    const targetId = DEFAULT_EXAM_SETS[setId] ? setId : "ppa";
    selectedCardSetId = targetId;
    const baseSet = getExamSetById(targetId);
    const questions = Array.isArray(draftQuestions) ? cloneSet(draftQuestions) : cloneSet(baseSet.questions);

    if (crumb) crumb.textContent = `PPA / PDC / Carte ${baseSet.title}`;

    pageContent.innerHTML = `
      <div class="page-heading">
        <div>
          <button class="btn-ghost" type="button" id="backFromPpaPdcEditorBtn" style="margin-bottom:10px">← Retour aux cartes PPA / PDC</button>
          <div class="eyebrow">ÉDITION DE CARTE · ${escapeHTML(baseSet.id.toUpperCase())}</div>
          <h1 class="page-title">Ouvrir Carte : ${escapeHTML(baseSet.title)}</h1>
          <p class="page-desc">Gérez les questions, choix et bonnes réponses selon vos permissions.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn-ghost" type="button" id="resetPpaPdcDefaultBtn">Réinitialiser par défaut</button>
        </div>
      </div>

      <form id="ppapdcEditorForm">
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
          <button class="btn-primary" type="submit" id="saveCardChangesBtn">Enregistrer toutes les modifications</button>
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
        const correctSelectVal = Number(block.querySelector("[data-q-correct]")?.value ?? 0);
        const safeCorrect = Number.isInteger(correctSelectVal) && correctSelectVal >= 0 && correctSelectVal < options.length
          ? correctSelectVal
          : 0;
        currentQuestions.push({ id: qId, question: qText, options, correctIndex: safeCorrect });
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
          if (draft[qIdx].correctIndex >= draft[qIdx].options.length) draft[qIdx].correctIndex = 0;
          rerenderQuestionsList(draft);
        });
      });

      pageContent.querySelectorAll("[data-q-option]").forEach((inp) => {
        inp.addEventListener("input", () => {
          const block = inp.closest("[data-q-block]");
          if (!block) return;
          const selectEl = block.querySelector("[data-q-correct]");
          if (!selectEl) return;
          const currentSelected = Number(selectEl.value || 0);
          const allOpts = Array.from(block.querySelectorAll("[data-q-option]")).map((el, i) =>
            (el.value || "").trim() || `Choix ${i + 1}`
          );
          selectEl.innerHTML = allOpts.map((label, idx) =>
            `<option value="${idx}" ${idx === currentSelected ? "selected" : ""}>Choix ${idx + 1} — ${escapeHTML(label)}</option>`
          ).join("");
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
        correctIndex: 0
      });
      rerenderQuestionsList(draft);
    });

    pageContent.querySelector("#resetPpaPdcDefaultBtn")?.addEventListener("click", async () => {
      if (!confirm(`Réinitialiser la carte ${baseSet.title} avec les questions par défaut ?`)) return;
      await resetExamSetToDefault(targetId);
      openCardEditor(targetId);
    });

    pageContent.querySelector("#backFromPpaPdcEditorBtn")?.addEventListener("click", render);
    pageContent.querySelector("#cancelCardEditorBtn")?.addEventListener("click", render);

    pageContent.querySelector("#ppapdcEditorForm")?.addEventListener("submit", async (e) => {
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
        const validCorrect = perms.canEditAnswer
          ? (q.correctIndex >= 0 && q.correctIndex < cleanOptions.length ? q.correctIndex : 0)
          : (Number.isInteger(Number(origQ.correctIndex)) ? Number(origQ.correctIndex) : 0);

        return {
          id: q.id || `${targetId}_q${idx + 1}`,
          question: perms.canEditQuestion ? (String(q.question || "").trim() || `Question ${idx + 1}`) : (origQ.question ?? q.question),
          options: cleanOptions,
          correctIndex: validCorrect
        };
      });

      const saved = await persistExamSet(targetId, {
        id: targetId,
        title: newTitle,
        category: newCategory,
        summary: newSummary,
        questions: draftQuestions
      });

      if (saveBtn) saveBtn.disabled = false;
      const fb = pageContent.querySelector("#cardEditorFeedback");
      if (fb) {
        fb.classList.remove("hidden");
        fb.textContent = !saved.ok
          ? (saved.error || "Enregistrement refusé.")
          : saved.remote
            ? `Modifications enregistrées dans la base de données pour "${newTitle}" (${draftQuestions.length} question(s)).`
            : `Modifications enregistrées en local pour "${newTitle}".`;
      }
    });
  }

  function renderQuestionEditorCard(q, qIdx, escapeHTML, perms) {
    const options = Array.isArray(q.options) && q.options.length >= 2 ? q.options : ["Choix 1", "Choix 2"];
    const correctIndex = Number.isInteger(Number(q.correctIndex)) && Number(q.correctIndex) >= 0 && Number(q.correctIndex) < options.length
      ? Number(q.correctIndex)
      : 0;

    return `
      <div data-q-block data-q-id="${escapeHTML(q.id || `q_${qIdx + 1}`)}" style="padding:14px;border:1px solid var(--line);border-radius:9px;background:#0b1420">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px">
          <strong style="font-size:12px;color:#edf3fa">Question ${qIdx + 1}</strong>
          ${perms.canDeleteQuestion ? `<button class="btn-danger" type="button" data-del-q="${qIdx}">Supprimer la question</button>` : ""}
        </div>

        <div class="field" style="margin-bottom:12px">
          <label>Énoncé de la question *</label>
          <input type="text" data-q-text required value="${escapeHTML(q.question || "")}" placeholder="Saisissez la question…" ${perms.canEditQuestion ? "" : "disabled"}>
        </div>

        <div style="display:grid;gap:8px;margin-bottom:12px">
          <label style="font-size:10px;color:var(--muted);text-transform:uppercase;letter-spacing:.7px">Choix de réponses</label>
          ${options.map((opt, oIdx) => `
            <div style="display:flex;gap:8px;align-items:center">
              <span class="grade-tag">${oIdx + 1}</span>
              <input type="text" data-q-option required value="${escapeHTML(opt)}" placeholder="Option ${oIdx + 1}" ${perms.canEditQuestion ? "" : "disabled"} style="flex:1;padding:8px 10px;border:1px solid var(--line);border-radius:7px;background:#101a29;color:#edf3fa;font-size:12px">
              ${(perms.canDeleteChoice && options.length > 2) ? `<button class="btn-ghost" type="button" data-del-opt="${oIdx}" data-del-opt-q="${qIdx}">✕</button>` : ""}
            </div>
          `).join("")}
          ${perms.canAddChoice ? `<div><button class="btn-ghost" type="button" data-add-opt="${qIdx}">+ Ajouter un choix</button></div>` : ""}
        </div>

        <div class="field" style="margin-bottom:0">
          <label>Bonne réponse *</label>
          <select data-q-correct ${perms.canEditAnswer ? "" : "disabled"}>
            ${options.map((opt, oIdx) => `
              <option value="${oIdx}" ${oIdx === correctIndex ? "selected" : ""}>Choix ${oIdx + 1} — ${escapeHTML((opt || "").trim() || `Choix ${oIdx + 1}`)}</option>
            `).join("")}
          </select>
        </div>
      </div>
    `;
  }

  function openSubmissionAnswersModal(recordCode, subIndex) {
    const { escapeHTML, pageContent } = getCtx();
    const record = lastFetchedRows.find((r) => String(r.code) === String(recordCode));
    if (!record) return;
    const subs = normalizeSubmissions(record);
    const sub = subs[Number(subIndex)];
    if (!sub) return;

    const answers = sub.answers || {};
    const resolvedSetId = sub.exam_set_id || answers._questionnaire_id || resolveSetIdFromRecord(record) || "ppa";
    const examSet = getExamSetById(resolvedSetId);

    pageContent.querySelector("#ppapdcAnswersDrawer")?.remove();

    const drawer = document.createElement("section");
    drawer.id = "ppapdcAnswersDrawer";
    drawer.className = "panel page-panel";
    drawer.innerHTML = `
      <div class="panel-head">
        <h2>Réponses de ${escapeHTML(sub.candidate_name || "Candidat")} · ${escapeHTML(sub.exam_set_title || examSet.title)}</h2>
        <div style="display:flex;align-items:center;gap:10px">
          <span class="status-pill ok">Note : ${escapeHTML(sub.score || computeScore(examSet, answers))}</span>
          <button class="btn-ghost" type="button" id="closePpaPdcAnswersDrawerBtn">✕ Fermer</button>
        </div>
      </div>
      <div class="panel-body" style="display:grid;gap:12px">
        ${examSet.questions.map((q, idx) => {
          const chosenIdx = parseAnswerIndex(answers[q.id], q.options.length);
          const chosenLabel = chosenIdx !== null ? q.options[chosenIdx] : "Aucune réponse enregistrée";
          const correctLabel = q.options[q.correctIndex] || "";
          const isCorrect = chosenIdx !== null && chosenIdx === q.correctIndex;

          return `
            <div style="padding:12px 14px;border:1px solid ${isCorrect ? "rgba(85,201,154,.35)" : "rgba(228,119,119,.35)"};border-radius:8px;background:#0b1420">
              <div style="display:flex;justify-content:space-between;gap:10px;margin-bottom:6px">
                <strong style="font-size:12px;color:#edf3fa">${idx + 1}. ${escapeHTML(q.question)}</strong>
                <span class="status-pill ${isCorrect ? "ok" : "bad"}">${isCorrect ? "Correct" : "Incorrect"}</span>
              </div>
              <div style="font-size:12px;color:${isCorrect ? "var(--green)" : "var(--red)"}">
                Réponse donnée : <strong>${escapeHTML(chosenLabel)}</strong>
              </div>
              ${!isCorrect ? `<div style="font-size:11px;color:var(--muted);margin-top:4px">Bonne réponse : <strong style="color:#dbe5f1">${escapeHTML(correctLabel)}</strong></div>` : ""}
            </div>
          `;
        }).join("")}
      </div>
    `;

    pageContent.appendChild(drawer);
    drawer.querySelector("#closePpaPdcAnswersDrawerBtn")?.addEventListener("click", () => drawer.remove());
    drawer.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  async function renderRookieExamScreen(sessionInfo, containerEl, preselectedSetId = null) {
    const { escapeHTML } = getCtx();
    const rawLockedId = resolveSetIdFromRecord(sessionInfo) || preselectedSetId || null;
    const lockedSetId = rawLockedId && DEFAULT_EXAM_SETS[rawLockedId] ? rawLockedId : null;
    const setList = getExamSetList();

    if (!lockedSetId) {
      containerEl.innerHTML = `
        <div class="auth-card" style="width:min(760px,100%);text-align:left">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px">
            <div>
              <div class="eyebrow">CODE ACTIF · ${escapeHTML(sessionInfo.code)}</div>
              <h1 style="font-size:20px;margin-top:4px;text-transform:none;letter-spacing:0">Choisissez votre carte PPA / PDC</h1>
              <p class="page-desc" style="margin-top:4px">Sélectionnez le questionnaire à passer.</p>
            </div>
            <span class="status-pill warn">Valide jusqu'à ${new Date(sessionInfo.expires_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</span>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:14px;margin-bottom:18px">
            ${setList.map((set) => `
              <div class="panel" style="display:flex;flex-direction:column;justify-content:space-between;background:#0b1420">
                <div>
                  <div class="panel-head">
                    <span class="grade-tag">${escapeHTML(set.category)}</span>
                    <span>${set.questions.length} QUESTIONS</span>
                  </div>
                  <div class="panel-body">
                    <h2 style="font-size:15px;text-transform:none;letter-spacing:0;color:#edf3fa;margin-bottom:6px">${escapeHTML(set.title)}</h2>
                    <p style="font-size:12px;color:var(--muted);line-height:1.5">${escapeHTML(set.summary)}</p>
                  </div>
                </div>
                <div style="padding:12px 18px;border-top:1px solid var(--line);display:flex;justify-content:flex-end">
                  <button class="btn-primary" type="button" data-select-set="${escapeHTML(set.id)}">Passer ${escapeHTML(set.title)} →</button>
                </div>
              </div>
            `).join("")}
          </div>

          <div class="form-actions" style="justify-content:flex-start">
            <button class="btn-ghost" type="button" id="rookieQuitCardsBtn">← Quitter</button>
          </div>
        </div>
      `;

      containerEl.querySelector("#rookieQuitCardsBtn")?.addEventListener("click", () => window.location.reload());
      containerEl.querySelectorAll("[data-select-set]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const chosenId = btn.getAttribute("data-select-set");
          renderRookieExamScreen({ ...sessionInfo, exam_set_id: chosenId }, containerEl, chosenId);
        });
      });
      return;
    }

    const examSet = await fetchRookieExamSet(lockedSetId);

    containerEl.innerHTML = `
      <div class="auth-card" style="width:min(680px,100%);text-align:left">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px">
          <div>
            <div class="eyebrow">PPA / PDC · CODE ${escapeHTML(sessionInfo.code)} · ${escapeHTML(examSet.title)}</div>
            <h1 style="font-size:20px;margin-top:4px;text-transform:none;letter-spacing:0">Questionnaire : ${escapeHTML(examSet.title)}</h1>
          </div>
          <span class="status-pill warn">Valide jusqu'à ${new Date(sessionInfo.expires_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</span>
        </div>

        <form id="rookiePpaPdcForm">
          <div class="field" style="margin-bottom:16px">
            <label for="rookieCandidateName">Votre nom / prénom RP *</label>
            <input id="rookieCandidateName" type="text" required placeholder="Ex. Lucas Martin">
          </div>

          <div style="display:grid;gap:14px;margin-bottom:18px">
            ${examSet.questions.map((q, qIdx) => `
              <div style="padding:14px;border:1px solid var(--line);border-radius:9px;background:#0b1420">
                <div style="font-size:12px;font-weight:700;color:#edf3fa;margin-bottom:10px">${qIdx + 1}. ${escapeHTML(q.question)}</div>
                <div style="display:grid;gap:8px">
                  ${q.options.map((opt, oIdx) => `
                    <label style="display:flex;align-items:center;gap:9px;font-size:12px;color:#dbe5f1;cursor:pointer">
                      <input type="radio" name="${escapeHTML(q.id)}" value="${oIdx}" ${oIdx === 0 ? "required" : ""}>
                      <span>${escapeHTML(opt)}</span>
                    </label>
                  `).join("")}
                </div>
              </div>
            `).join("")}
          </div>

          <div id="rookieExamError" style="color:var(--red);font-size:12px;margin-bottom:12px"></div>
          <div class="form-actions" style="justify-content:space-between">
            <button class="btn-ghost" type="button" id="rookieQuitExamBtn">← Quitter</button>
            <button class="btn-primary" type="submit" id="rookieSubmitBtn">Soumettre l'examen</button>
          </div>
        </form>
      </div>
    `;

    containerEl.querySelector("#rookieQuitExamBtn")?.addEventListener("click", () => window.location.reload());
    containerEl.querySelector("#rookiePpaPdcForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const candidateName = (containerEl.querySelector("#rookieCandidateName")?.value || "").trim();
      const errEl = containerEl.querySelector("#rookieExamError");
      const submitBtn = containerEl.querySelector("#rookieSubmitBtn");

      if (!candidateName) {
        if (errEl) errEl.textContent = "Veuillez renseigner votre nom RP.";
        return;
      }

      const answersObj = {};
      examSet.questions.forEach((q) => {
        const checked = containerEl.querySelector(`input[name="${q.id}"]:checked`);
        answersObj[q.id] = checked ? parseAnswerIndex(checked.value, q.options.length) : null;
      });

      if (submitBtn) submitBtn.disabled = true;
      const res = await submitExamForRookie(sessionInfo.code, candidateName, { ...examSet, id: lockedSetId }, answersObj);
      if (submitBtn) submitBtn.disabled = false;

      if (!res?.ok) {
        if (errEl) errEl.textContent = res?.error || "Impossible de soumettre l'examen.";
        return;
      }

      containerEl.innerHTML = `
        <div class="auth-card" style="width:min(480px,100%);text-align:center">
          <div class="crest">✓</div>
          <h1>Examen transmis</h1>
          <div class="sub">${escapeHTML(examSet.title)} · RÉSULTATS ENVOYÉS</div>
          <div class="auth-message">
            Merci <strong>${escapeHTML(candidateName)}</strong>. Votre questionnaire <strong>${escapeHTML(examSet.title)}</strong> (code <strong>${escapeHTML(sessionInfo.code)}</strong>) a bien été enregistré et transmis aux membres P.A.
          </div>
          <button class="auth-action" type="button" onclick="window.location.reload()">Retour à l'accueil</button>
        </div>
      `;
    });
  }

  async function render() {
    await syncExamSetsFromRemote();
    const { $, escapeHTML, pageContent, crumb } = getCtx();
    const perms = getExamPerms();
    if (crumb) crumb.textContent = "PPA / PDC";
    const initialSet = getExamSetById(selectedCardSetId);
    const setList = getExamSetList();

    pageContent.innerHTML = `
      <div class="page-heading">
        <div>
          <div class="eyebrow">Formation &amp; évaluations · Police Academy</div>
          <h1 class="page-title">PPA / PDC</h1>
          <p class="page-desc">Sélectionnez la carte PPA ou PDC pour générer un code rookie (1h) verrouillé sur cette carte${perms.canOpenCard ? ', ou cliquez sur "Ouvrir Carte" pour gérer les questions et réponses' : ""}.</p>
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <span class="date-chip" id="selectedPpaPdcBanner">Questionnaire sélectionné : <strong>${escapeHTML(initialSet.title)}</strong> (${initialSet.questions.length} questions)</span>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;margin-bottom:20px">
        ${setList.map((set) => {
          const isSel = set.id === selectedCardSetId;
          return `
            <article data-ppapdc-card="${escapeHTML(set.id)}" class="panel" style="display:flex;flex-direction:column;justify-content:space-between;cursor:pointer;border-color:${isSel ? "var(--blue)" : "var(--line)"};box-shadow:${isSel ? "0 0 0 1px var(--blue)" : "none"}">
              <div>
                <div class="panel-head">
                  <div style="display:flex;align-items:center;gap:6px">
                    <span class="grade-tag">${escapeHTML(set.category)}</span>
                    <span class="status-pill ok ${isSel ? "" : "hidden"}" data-card-selected-badge>Sélectionnée</span>
                  </div>
                  <span>${set.questions.length} Q.</span>
                </div>
                <div class="panel-body">
                  <h2 style="font-size:15px;text-transform:none;letter-spacing:0;color:#edf3fa;margin-bottom:6px">${escapeHTML(set.title)}</h2>
                  <p style="font-size:12px;color:var(--muted);line-height:1.5">${escapeHTML(set.summary)}</p>
                </div>
              </div>
              <div style="padding:12px 18px;border-top:1px solid var(--line);display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
                ${perms.canOpenCard ? `<button class="btn-ghost" type="button" data-open-ppapdc-card="${escapeHTML(set.id)}">Ouvrir Carte</button>` : `<span></span>`}
                <button class="btn-primary" type="button" data-choose-ppapdc-card="${escapeHTML(set.id)}">${isSel ? "✓ Carte sélectionnée" : "Sélectionner"}</button>
              </div>
            </article>
          `;
        }).join("")}
      </div>

      ${perms.canGenerateCode ? `
        <section class="panel" id="generatePpaPdcCodeSection" style="margin-bottom:18px">
          <div class="panel-head">
            <h2>Générer un code PPA / PDC rookie</h2>
            <span>EXPIRATION AUTOMATIQUE +1H</span>
          </div>
          <div class="panel-body">
            <form id="generatePpaPdcCodeForm" style="display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap">
              <div class="field" style="flex:1;min-width:200px;margin-bottom:0">
                <label for="ppapdcSetSelect">Questionnaire concerné</label>
                <select id="ppapdcSetSelect">
                  ${setList.map((s) => `<option value="${escapeHTML(s.id)}" ${s.id === selectedCardSetId ? "selected" : ""}>${escapeHTML(s.title)}</option>`).join("")}
                  <option value="">Au choix du rookie (2 cartes)</option>
                </select>
              </div>
              <div class="field" style="flex:1;min-width:220px;margin-bottom:0">
                <label for="ppapdcTitleInput">Intitulé de la session</label>
                <input id="ppapdcTitleInput" type="text" value="${escapeHTML(`Examen ${initialSet.title}`)}" required>
              </div>
              <button class="btn-primary" type="submit" id="genPpaPdcCodeBtn">+ Générer un code (1h)</button>
            </form>
            <div id="generatedPpaPdcCodeBox" class="hidden" style="margin-top:14px;padding:12px 14px;border:1px solid #28644f;border-radius:8px;background:#102b25;color:#7ce0b5;font-size:12px"></div>
          </div>
        </section>
      ` : ""}

      <section class="panel">
        <div class="panel-head">
          <h2>Codes générés, notes &amp; réponses reçues</h2>
          <span id="ppapdcCodesCount">CHARGEMENT…</span>
        </div>
        <div id="ppapdcCodesList"><div class="empty">Chargement des sessions PPA / PDC…</div></div>
      </section>
    `;

    pageContent.querySelectorAll("[data-ppapdc-card]").forEach((card) => {
      card.addEventListener("click", (e) => {
        if (e.target.closest("[data-choose-ppapdc-card]") || e.target.closest("[data-open-ppapdc-card]")) return;
        selectCard(card.getAttribute("data-ppapdc-card"), true);
      });
    });

    pageContent.querySelectorAll("[data-open-ppapdc-card]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        openCardEditor(btn.getAttribute("data-open-ppapdc-card"));
      });
    });

    pageContent.querySelectorAll("[data-choose-ppapdc-card]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        selectCard(btn.getAttribute("data-choose-ppapdc-card"), true);
      });
    });

    $("ppapdcSetSelect")?.addEventListener("change", (e) => {
      const val = e.target.value;
      if (val && DEFAULT_EXAM_SETS[val]) {
        selectCard(val, false);
      } else if ($("ppapdcTitleInput")) {
        $("ppapdcTitleInput").value = "Session PPA / PDC (Au choix)";
      }
    });

    $("generatePpaPdcCodeForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const title = $("ppapdcTitleInput")?.value || "Session PPA / PDC";
      const chosenSetId = $("ppapdcSetSelect")?.value ?? "";
      const btn = $("genPpaPdcCodeBtn");
      if (btn) btn.disabled = true;
      const { record, remote, error } = await createExamCode(title, chosenSetId || null);
      if (btn) btn.disabled = false;

      const box = $("generatedPpaPdcCodeBox");
      if (!record) {
        if (box) {
          box.classList.remove("hidden");
          box.textContent = error || "Impossible de générer le code.";
        }
        return;
      }

      const resolvedLinkedId = resolveSetIdFromRecord(record) || (chosenSetId && DEFAULT_EXAM_SETS[chosenSetId] ? chosenSetId : null);
      const linkedSet = resolvedLinkedId ? getExamSetById(resolvedLinkedId).title : "Au choix du rookie";
      if (box) {
        box.classList.remove("hidden");
        box.innerHTML = `Code généré (valable 1h) : <strong style="font-size:14px;letter-spacing:1px">${escapeHTML(record.code)}</strong> · Questionnaire verrouillé : <strong>${escapeHTML(linkedSet)}</strong> · Expire à ${new Date(record.expires_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} ${remote ? "· <em>Synchronisé Supabase</em>" : `· <em>Stockage local${error ? ` (${escapeHTML(error)})` : ""}</em>`}`;
      }
      await refreshTable();
    });

    await refreshTable();
  }

  async function refreshTable() {
    const { $, escapeHTML } = getCtx();
    const perms = getExamPerms();
    const rows = await fetchExamCodes();
    lastFetchedRows = rows;
    if ($("ppapdcCodesCount")) {
      $("ppapdcCodesCount").textContent = `${rows.length} SESSION(S)`;
    }
    const container = $("ppapdcCodesList");
    if (!container) return;

    if (!rows.length) {
      container.innerHTML = `<div class="empty">Aucun code PPA / PDC généré pour le moment.</div>`;
      return;
    }

    container.innerHTML = `
      <div style="overflow-x:auto">
        <table class="member-table">
          <thead>
            <tr>
              <th>Code / Session</th>
              <th>Type</th>
              <th>Validité</th>
              <th>Candidats, Note &amp; Réponses</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((r) => {
              const subs = normalizeSubmissions(r);
              const isDirect = String(r.code) === "DIRECT-PP";
              const isExpired = !isDirect && new Date(r.expires_at).getTime() <= Date.now();
              const statusHtml = isDirect
                ? `<span class="status-pill ok">Direct</span>`
                : isExpired
                  ? `<span class="status-pill bad">Expiré</span>`
                  : `<span class="status-pill warn">Actif (${escapeHTML(formatRemaining(r.expires_at))})</span>`;

              const resolvedSessionSetId = resolveSetIdFromRecord(r);
              const sessionSetLabel = resolvedSessionSetId ? getExamSetById(resolvedSessionSetId).title : "Au choix";

              const resultsHtml = subs.length
                ? `<div style="display:grid;gap:8px">
                    ${subs.map((s, idx) => {
                      const timeStr = s.submitted_at
                        ? new Date(s.submitted_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
                        : "";
                      const resolvedSetId = s.exam_set_id || s.answers?._questionnaire_id || resolvedSessionSetId || "ppa";
                      const examSet = getExamSetById(resolvedSetId);
                      const setLabel = s.exam_set_title || s.answers?._questionnaire_title || examSet.title || "";
                      const computedNote = s.score || (s.answers ? computeScore(examSet, s.answers) : "Reçu");
                      return `
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border:1px solid var(--line);border-radius:6px;background:#0b1420;flex-wrap:wrap">
                          <div>
                            <strong>${escapeHTML(s.candidate_name || "Candidat")}</strong>
                            ${setLabel ? `<span class="grade-tag" style="margin-left:6px">${escapeHTML(setLabel)}</span>` : ""}
                            ${timeStr ? `<span style="color:var(--muted);font-size:10px;margin-left:6px">(${timeStr})</span>` : ""}
                          </div>
                          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                            <strong style="color:var(--green)">${escapeHTML(computedNote)}</strong>
                            <button class="btn-ghost" type="button" data-view-ppapdc-answers="${escapeHTML(r.code)}" data-sub-index="${idx}">Voir les réponses</button>
                            ${perms.canDeleteSubmission ? `<button class="btn-danger" type="button" data-del-ppapdc-sub-code="${escapeHTML(r.code)}" data-sub-index="${idx}">Supprimer</button>` : ""}
                          </div>
                        </div>
                      `;
                    }).join("")}
                   </div>`
                : `<span style="color:var(--muted)">Aucune soumission pour le moment</span>`;

              return `
                <tr>
                  <td style="vertical-align:top">
                    <strong>${escapeHTML(r.code)}</strong>
                    <div style="font-size:11px;color:#dbe5f1;margin-top:2px">${escapeHTML(r.exam_title || "PPA / PDC")}</div>
                    <div style="font-size:10px;color:var(--muted)">Par ${escapeHTML(r.created_by_name || "P.A.")}</div>
                  </td>
                  <td style="vertical-align:top">
                    <span class="grade-tag">${escapeHTML(sessionSetLabel)}</span>
                    <div style="font-size:10px;color:var(--muted);margin-top:4px">${subs.length} résultat(s)</div>
                  </td>
                  <td style="vertical-align:top">${statusHtml}</td>
                  <td>${resultsHtml}</td>
                  <td style="vertical-align:top;white-space:nowrap">
                    ${perms.canDeleteSession ? `<button class="btn-danger" type="button" data-del-ppapdc-session="${escapeHTML(r.code)}">Supprimer la session</button>` : `<span style="color:var(--muted);font-size:10px">—</span>`}
                  </td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    `;

    container.querySelectorAll("[data-view-ppapdc-answers]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openSubmissionAnswersModal(btn.getAttribute("data-view-ppapdc-answers"), btn.getAttribute("data-sub-index"));
      });
    });

    container.querySelectorAll("[data-del-ppapdc-sub-code]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const code = btn.getAttribute("data-del-ppapdc-sub-code");
        const subIdx = Number(btn.getAttribute("data-sub-index"));
        const record = lastFetchedRows.find((item) => String(item.code) === String(code));
        if (!record) return;
        const sub = normalizeSubmissions(record)[subIdx];
        if (!confirm(`Supprimer le résultat de ${sub?.candidate_name || "ce candidat"} ?`)) return;
        await deleteSubmissionFromSession(record, subIdx);
      });
    });

    container.querySelectorAll("[data-del-ppapdc-session]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const code = btn.getAttribute("data-del-ppapdc-session");
        const record = lastFetchedRows.find((item) => String(item.code) === String(code));
        if (!record) return;
        if (!confirm(`Supprimer la session / le code ${record.code} et ses résultats associés ?`)) return;
        await deleteExamCodeSession(record);
      });
    });
  }

  window.PPAPDCModule = {
    render,
    openCardEditor,
    verifyCodeForRookie,
    renderRookieExamScreen
  };
})();
