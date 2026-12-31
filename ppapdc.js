(function () {
  const STORAGE_PPA_PDC_KEY = "mdt_pa_ppa_pdc_sets_v1";
  const STORAGE_PPA_PDC_SUBS_KEY = "mdt_pa_ppa_pdc_submissions_v1";

  const DEFAULT_SETS = {
    ppa: {
      id: "ppa",
      title: "Questionnaire PPA",
      shortLabel: "PPA",
      category: "Module PPA",
      summary: "Évaluation complète dédiée au PPA : règles, vérifications et mise en situation.",
      questions: [
        {
          id: "ppa_q1",
          question: "Quel est le premier contrôle à effectuer avant de valider une étape PPA ?",
          options: [
            "Vérifier la conformité aux règles et les conditions de sécurité",
            "Valider immédiatement sans contrôle",
            "Ignorer la procédure en cours"
          ],
          correctIndex: 0
        },
        {
          id: "ppa_q2",
          question: "Que faire si un critère PPA n'est pas clairement rempli ?",
          options: [
            "Noter l'écart de façon objective et demander confirmation à l'encadrement",
            "Modifier la règle soi-même",
            "Passer à la suite sans le mentionner"
          ],
          correctIndex: 0
        },
        {
          id: "ppa_q3",
          question: "Comment conclure un passage PPA proprement ?",
          options: [
            "Rendre compte clairement, enregistrer le résultat et vérifier la clôture",
            "Quitter sans prévenir personne",
            "Attendre le lendemain pour faire le point"
          ],
          correctIndex: 0
        }
      ]
    },
    pdc: {
      id: "pdc",
      title: "Questionnaire PDC",
      shortLabel: "PDC",
      category: "Module PDC",
      summary: "Évaluation complète dédiée au PDC : maîtrise opérationnelle, vigilance et exécution.",
      questions: [
        {
          id: "pdc_q1",
          question: "Quelle attitude adopter dès le démarrage d'une épreuve PDC ?",
          options: [
            "Rester attentif aux consignes, analyser l'environnement et garder le contrôle",
            "Se précipiter sans écouter les instructions",
            "Négliger les règles de sécurité"
          ],
          correctIndex: 0
        },
        {
          id: "pdc_q2",
          question: "Comment réagir face à un imprévu pendant le PDC ?",
          options: [
            "Garder son calme, adapter sa réaction au cadre prévu et annoncer si nécessaire",
            "Paniquer ou forcer la manœuvre",
            "Interrompre sans rendre compte"
          ],
          correctIndex: 0
        },
        {
          id: "pdc_q3",
          question: "Quel est l'intérêt du débriefing à la fin d'un test PDC ?",
          options: [
            "Identifier les points à améliorer et valider les acquis de manière constructive",
            "Uniquement noter l'heure de fin",
            "Aucun intérêt particulier"
          ],
          correctIndex: 0
        }
      ]
    }
  };

  let activeTab = "ppa";
  let isEditing = false;

  function getCtx() {
    return window.MDTApp || {};
  }

  function cloneData(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function loadSets() {
    const base = {
      ppa: cloneData(DEFAULT_SETS.ppa),
      pdc: cloneData(DEFAULT_SETS.pdc)
    };
    try {
      const raw = localStorage.getItem(STORAGE_PPA_PDC_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      ["ppa", "pdc"].forEach((key) => {
        if (parsed?.[key] && typeof parsed[key] === "object") {
          base[key] = {
            ...base[key],
            title: String(parsed[key].title || base[key].title),
            summary: String(parsed[key].summary ?? base[key].summary),
            questions: Array.isArray(parsed[key].questions) && parsed[key].questions.length
              ? parsed[key].questions.map((q, idx) => {
                  const opts = Array.isArray(q?.options) && q.options.length >= 2
                    ? q.options.map((o) => String(o ?? ""))
                    : ["Choix 1", "Choix 2"];
                  let corr = Number(q?.correctIndex);
                  if (!Number.isInteger(corr) || corr < 0 || corr >= opts.length) corr = 0;
                  return {
                    id: String(q?.id || `${key}_q${idx + 1}`),
                    question: String(q?.question ?? ""),
                    options: opts,
                    correctIndex: corr
                  };
                })
              : base[key].questions
          };
        }
      });
    } catch (_) {}
    return base;
  }

  function saveSets(sets) {
    try {
      localStorage.setItem(STORAGE_PPA_PDC_KEY, JSON.stringify(sets));
    } catch (_) {}
  }

  function loadSubmissions() {
    try {
      const raw = localStorage.getItem(STORAGE_PPA_PDC_SUBS_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  function saveSubmissions(list) {
    try {
      localStorage.setItem(STORAGE_PPA_PDC_SUBS_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  function canEditSet() {
    const p = getCtx().currentPermissions || {};
    return Boolean(
      p.can_add_exam_question ||
      p.can_delete_exam_question ||
      p.can_add_exam_choice ||
      p.can_delete_exam_choice ||
      p.can_edit_exam_question ||
      p.can_edit_exam_answer ||
      p.can_manage_courses ||
      p.can_edit_permissions
    );
  }

  function computeScore(setObj, answers) {
    const qs = setObj?.questions || [];
    let good = 0;
    qs.forEach((q) => {
      const val = Number(answers?.[q.id]);
      if (Number.isInteger(val) && val === q.correctIndex) good += 1;
    });
    return `${good} / ${qs.length}`;
  }

  function render() {
    const { escapeHTML, pageContent, crumb, currentMember } = getCtx();
    if (!pageContent) return;
    if (crumb) crumb.textContent = "PPA / PDC";

    const sets = loadSets();
    const currentSet = sets[activeTab] || sets.ppa;
    const allowEdit = canEditSet();
    const subs = loadSubmissions().filter((s) => s.set_id === activeTab);

    pageContent.innerHTML = `
      <div class="page-heading">
        <div>
          <div class="eyebrow">Évaluations dédiées · Police Academy</div>
          <h1 class="page-title">Questionnaires PPA &amp; PDC</h1>
          <p class="page-desc">Deux questionnaires distincts : <strong>PPA</strong> et <strong>PDC</strong>.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="${activeTab === "ppa" ? "btn-primary" : "btn-ghost"}" type="button" id="tabPpaBtn">Questionnaire PPA</button>
          <button class="${activeTab === "pdc" ? "btn-primary" : "btn-ghost"}" type="button" id="tabPdcBtn">Questionnaire PDC</button>
          ${allowEdit ? `<button class="btn-ghost" type="button" id="toggleEditPpaPdcBtn">${isEditing ? "Quitter l'édition" : "Modifier les questions"}</button>` : ""}
        </div>
      </div>

      <section class="panel" style="margin-bottom:18px">
        <div class="panel-head">
          <h2>${escapeHTML(currentSet.title)}</h2>
          <span>${currentSet.questions.length} QUESTION(S)</span>
        </div>
        <div class="panel-body">
          <p style="color:var(--muted);font-size:13px;margin-bottom:16px">${escapeHTML(currentSet.summary)}</p>
          ${isEditing && allowEdit ? renderEditor(currentSet, escapeHTML) : renderQuizForm(currentSet, currentMember, escapeHTML)}
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2>Résultats enregistrés — ${escapeHTML(currentSet.shortLabel)}</h2>
          <span>${subs.length} SOUMISSION(S)</span>
        </div>
        <div class="panel-body" id="ppaPdcSubsList">
          ${subs.length ? subs.map((s) => `
            <div class="info-row">
              <div>
                <strong>${escapeHTML(s.candidate_name)}</strong>
                <small style="display:block;color:var(--muted)">${escapeHTML(s.submitted_at_label)}</small>
              </div>
              <strong style="color:var(--green)">${escapeHTML(s.score)}</strong>
            </div>
          `).join("") : `<div class="empty">Aucune réponse enregistrée pour ${escapeHTML(currentSet.shortLabel)}.</div>`}
        </div>
      </section>
    `;

    pageContent.querySelector("#tabPpaBtn")?.addEventListener("click", () => {
      activeTab = "ppa";
      isEditing = false;
      render();
    });

    pageContent.querySelector("#tabPdcBtn")?.addEventListener("click", () => {
      activeTab = "pdc";
      isEditing = false;
      render();
    });

    pageContent.querySelector("#toggleEditPpaPdcBtn")?.addEventListener("click", () => {
      isEditing = !isEditing;
      render();
    });

    if (isEditing && allowEdit) {
      bindEditor(currentSet, sets);
    } else {
      bindQuizForm(currentSet);
    }
  }

  function renderQuizForm(setObj, currentMember, escapeHTML) {
    const defaultName = currentMember?.display_name || "";
    return `
      <form id="ppaPdcQuizForm">
        <div class="field" style="margin-bottom:16px">
          <label for="ppaPdcCandidateInput">Nom / Prénom du candidat *</label>
          <input id="ppaPdcCandidateInput" type="text" required value="${escapeHTML(defaultName)}" placeholder="Ex. Alex Dupont">
        </div>
        <div style="display:grid;gap:14px;margin-bottom:18px">
          ${setObj.questions.map((q, qIdx) => `
            <div style="padding:14px;border:1px solid var(--line);border-radius:9px;background:#0b1420">
              <div style="font-weight:700;font-size:13px;margin-bottom:10px">${qIdx + 1}. ${escapeHTML(q.question)}</div>
              <div style="display:grid;gap:8px">
                ${q.options.map((opt, oIdx) => `
                  <label style="display:flex;align-items:center;gap:9px;font-size:13px;cursor:pointer">
                    <input type="radio" name="${escapeHTML(q.id)}" value="${oIdx}" ${oIdx === 0 ? "required" : ""}>
                    <span>${escapeHTML(opt)}</span>
                  </label>
                `).join("")}
              </div>
            </div>
          `).join("")}
        </div>
        <div id="ppaPdcQuizResult" class="hidden" style="margin-bottom:14px;padding:12px 14px;border:1px solid #28644f;border-radius:8px;background:#102b25;color:#7ce0b5;font-size:13px"></div>
        <div class="form-actions">
          <button class="btn-primary" type="submit">Valider le questionnaire ${escapeHTML(setObj.shortLabel)}</button>
        </div>
      </form>
    `;
  }

  function bindQuizForm(setObj) {
    const { pageContent } = getCtx();
    pageContent.querySelector("#ppaPdcQuizForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const candidateName = (pageContent.querySelector("#ppaPdcCandidateInput")?.value || "").trim() || "Candidat";
      const answers = {};
      setObj.questions.forEach((q) => {
        const checked = pageContent.querySelector(`input[name="${q.id}"]:checked`);
        answers[q.id] = checked ? Number(checked.value) : null;
      });
      const score = computeScore(setObj, answers);
      const list = loadSubmissions();
      list.unshift({
        set_id: setObj.id,
        candidate_name: candidateName,
        score,
        submitted_at_label: new Date().toLocaleString("fr-FR")
      });
      saveSubmissions(list);

      const resBox = pageContent.querySelector("#ppaPdcQuizResult");
      if (resBox) {
        resBox.classList.remove("hidden");
        resBox.innerHTML = `Questionnaire <strong>${setObj.shortLabel}</strong> enregistré pour <strong>${candidateName}</strong> — Résultat : <strong>${score}</strong>.`;
      }
      render();
    });
  }

  function renderEditor(setObj, escapeHTML) {
    return `
      <form id="ppaPdcEditorForm">
        <div class="form-grid">
          <div class="field">
            <label for="ppaPdcTitleInput">Titre du questionnaire</label>
            <input id="ppaPdcTitleInput" type="text" value="${escapeHTML(setObj.title)}" required>
          </div>
          <div class="field">
            <label for="ppaPdcSummaryInput">Description courte</label>
            <input id="ppaPdcSummaryInput" type="text" value="${escapeHTML(setObj.summary)}">
          </div>
        </div>
        <div style="display:grid;gap:12px;margin-bottom:16px">
          ${setObj.questions.map((q, qIdx) => `
            <div style="padding:14px;border:1px solid var(--line);border-radius:9px;background:#0b1420">
              <div class="field" style="margin-bottom:10px">
                <label>Question ${qIdx + 1}</label>
                <input type="text" data-edit-q="${qIdx}" value="${escapeHTML(q.question)}" required>
              </div>
              <div style="display:grid;gap:8px;margin-bottom:10px">
                ${q.options.map((opt, oIdx) => `
                  <input type="text" data-edit-opt="${qIdx}-${oIdx}" value="${escapeHTML(opt)}" required style="padding:8px 10px;border:1px solid var(--line);border-radius:7px;background:#101a29;color:var(--text);font-size:12.5px">
                `).join("")}
              </div>
              <div class="field" style="margin-bottom:0">
                <label>Bonne réponse</label>
                <select data-edit-corr="${qIdx}">
                  ${q.options.map((opt, oIdx) => `<option value="${oIdx}" ${oIdx === q.correctIndex ? "selected" : ""}>Option ${oIdx + 1} — ${escapeHTML(opt)}</option>`).join("")}
                </select>
              </div>
            </div>
          `).join("")}
        </div>
        <div class="form-actions">
          <button class="btn-primary" type="submit">Enregistrer le questionnaire</button>
        </div>
      </form>
    `;
  }

  function bindEditor(setObj, allSets) {
    const { pageContent } = getCtx();
    pageContent.querySelector("#ppaPdcEditorForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const newTitle = (pageContent.querySelector("#ppaPdcTitleInput")?.value || "").trim() || setObj.title;
      const newSummary = (pageContent.querySelector("#ppaPdcSummaryInput")?.value || "").trim();

      const updatedQuestions = setObj.questions.map((q, qIdx) => {
        const qText = (pageContent.querySelector(`[data-edit-q="${qIdx}"]`)?.value || "").trim() || q.question;
        const newOptions = q.options.map((opt, oIdx) =>
          (pageContent.querySelector(`[data-edit-opt="${qIdx}-${oIdx}"]`)?.value || "").trim() || opt
        );
        const corrVal = Number(pageContent.querySelector(`[data-edit-corr="${qIdx}"]`)?.value ?? 0);
        const corrIndex = Number.isInteger(corrVal) && corrVal >= 0 && corrVal < newOptions.length ? corrVal : 0;
        return {
          ...q,
          question: qText,
          options: newOptions,
          correctIndex: corrIndex
        };
      });

      allSets[setObj.id] = {
        ...setObj,
        title: newTitle,
        summary: newSummary,
        questions: updatedQuestions
      };
      saveSets(allSets);
      isEditing = false;
      render();
    });
  }

  window.PPAPDCModule = {
    render
  };
})();
