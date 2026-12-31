(function () {
  const EXAM_QUESTIONS = [
    {
      id: "q1",
      question: "Quelle est la priorité absolue lors de l'arrivée sur une intervention ?",
      options: [
        "Sécuriser les personnes et les lieux avant d'engager",
        "Engager immédiatement sans attendre de renfort",
        "Ignorer le périmètre tant que personne n'est blessé"
      ],
      correctIndex: 0
    },
    {
      id: "q2",
      question: "Comment doit être effectuée une communication radio en situation active ?",
      options: [
        "Longue et détaillée avec des expressions familières",
        "Courte, claire, calme, avec indicatif, position et motif",
        "Uniquement par message écrit après l'intervention"
      ],
      correctIndex: 1
    },
    {
      id: "q3",
      question: "Que doit faire un stagiaire / rookie face à une situation dépassant son cadre ?",
      options: [
        "Improviser seul pour prouver son autonomie",
        "Couper sa radio pour se concentrer",
        "Rendre compte immédiatement au supérieur ou à l'instructeur et appliquer le protocole"
      ],
      correctIndex: 2
    },
    {
      id: "q4",
      question: "Pourquoi rédiger un compte rendu précis après une intervention ou un contrôle ?",
      options: [
        "Uniquement pour allonger le dossier",
        "Assurer la traçabilité, la transparence et la cohérence opérationnelle",
        "Remplacer l'appel radio"
      ],
      correctIndex: 1
    }
  ];

  const LOCAL_CODES_KEY = "mdt_pa_exam_codes_v1";

  function getCtx() {
    return window.MDTApp || {};
  }

  function loadLocalCodes() {
    try {
      const raw = localStorage.getItem(LOCAL_CODES_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  function saveLocalCodes(list) {
    try {
      localStorage.setItem(LOCAL_CODES_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  function normalizeSubmissions(record) {
    if (Array.isArray(record?.submissions) && record.submissions.length) {
      return record.submissions;
    }
    if (record?.submitted_at || record?.candidate_name || record?.score) {
      return [{
        candidate_name: record.candidate_name || "Candidat",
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

  function computeScore(answersObj) {
    let good = 0;
    EXAM_QUESTIONS.forEach((q) => {
      if (Number(answersObj[q.id]) === q.correctIndex) {
        good += 1;
      }
    });
    return `${good} / ${EXAM_QUESTIONS.length}`;
  }

  async function createExamCode(examTitle) {
    const { supabaseClient, currentMember } = getCtx();
    const code = generateRandomCode();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 60 * 60 * 1000).toISOString();

    const record = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + "_" + Math.random().toString(36).slice(2, 7),
      code,
      exam_title: (examTitle || "Examen Théorique Rookie").trim(),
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
      if (!error && data) {
        const merged = [data, ...localList.filter((r) => r.code !== data.code)];
        saveLocalCodes(merged);
        return { record: data, remote: true };
      }
      return { record, remote: false, error: error?.message };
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

    if (error || !Array.isArray(data)) {
      return localList;
    }

    const byCode = new Map();
    data.forEach((row) => byCode.set(String(row.code).toUpperCase(), row));
    localList.forEach((row) => {
      const key = String(row.code).toUpperCase();
      if (!byCode.has(key)) byCode.set(key, row);
    });

    const combined = Array.from(byCode.values()).sort(
      (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );
    saveLocalCodes(combined);
    return combined;
  }

  async function verifyCodeForRookie(rawCode) {
    const { supabaseClient } = getCtx();
    const cleanCode = String(rawCode || "").trim().toUpperCase();
    if (!cleanCode) {
      return { ok: false, error: "Veuillez saisir un code d'examen." };
    }

    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc("verify_exam_code", { p_code: cleanCode });
      if (!error && data && typeof data === "object") {
        return data;
      }
    }

    const localList = loadLocalCodes();
    const rec = localList.find((item) => String(item.code).toUpperCase() === cleanCode);
    if (!rec) {
      return { ok: false, error: "Code d'examen introuvable." };
    }
    if (new Date(rec.expires_at).getTime() <= Date.now()) {
      return { ok: false, error: "Ce code a expiré (durée de validité : 1 heure)." };
    }
    return {
      ok: true,
      code: rec.code,
      exam_title: rec.exam_title,
      expires_at: rec.expires_at
    };
  }

  async function submitExamForRookie(code, candidateName, answersObj) {
    const { supabaseClient } = getCtx();
    const cleanCode = String(code || "").trim().toUpperCase();
    const score = computeScore(answersObj);
    const submittedAt = new Date().toISOString();
    const entry = {
      candidate_name: candidateName,
      score,
      answers: answersObj,
      submitted_at: submittedAt
    };

    if (supabaseClient) {
      const { data, error } = await supabaseClient.rpc("submit_exam_attempt", {
        p_code: cleanCode,
        p_candidate_name: candidateName,
        p_answers: answersObj,
        p_score: score
      });
      if (!error && data && typeof data === "object") {
        if (data.ok) {
          const localList = loadLocalCodes().map((item) => {
            if (String(item.code).toUpperCase() !== cleanCode) return item;
            const prevSubs = normalizeSubmissions(item);
            return {
              ...item,
              submissions: [...prevSubs, entry],
              candidate_name: candidateName,
              answers: answersObj,
              score,
              submitted_at: submittedAt
            };
          });
          saveLocalCodes(localList);
        }
        return data;
      }
    }

    const localList = loadLocalCodes();
    const idx = localList.findIndex((item) => String(item.code).toUpperCase() === cleanCode);
    if (idx === -1) return { ok: false, error: "Code introuvable." };
    if (new Date(localList[idx].expires_at).getTime() <= Date.now()) {
      return { ok: false, error: "Le délai d'1 heure est dépassé." };
    }

    const prevSubs = normalizeSubmissions(localList[idx]);
    localList[idx] = {
      ...localList[idx],
      submissions: [...prevSubs, entry],
      candidate_name: candidateName,
      answers: answersObj,
      score,
      submitted_at: submittedAt
    };
    saveLocalCodes(localList);
    return { ok: true };
  }

  function renderRookieExamScreen(sessionInfo, containerEl) {
    const { escapeHTML } = getCtx();
    containerEl.innerHTML = `
      <div class="auth-card" style="width:min(680px,100%);text-align:left">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px">
          <div>
            <div class="eyebrow">EXAMEN ROOKIE · CODE ${escapeHTML(sessionInfo.code)}</div>
            <h1 style="font-size:20px;margin-top:4px;text-transform:none;letter-spacing:0">${escapeHTML(sessionInfo.exam_title || "Examen Police Academy")}</h1>
          </div>
          <span class="status-pill warn">Valide jusqu'à ${new Date(sessionInfo.expires_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</span>
        </div>

        <form id="rookieExamForm">
          <div class="field" style="margin-bottom:16px">
            <label for="rookieCandidateName">Votre nom / prénom RP *</label>
            <input id="rookieCandidateName" type="text" required placeholder="Ex. Lucas Martin">
          </div>

          <div style="display:grid;gap:14px;margin-bottom:18px">
            ${EXAM_QUESTIONS.map((q, qIdx) => `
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
            <button class="btn-ghost" type="button" id="rookieQuitBtn">Quitter</button>
            <button class="btn-primary" type="submit" id="rookieSubmitBtn">Soumettre l'examen</button>
          </div>
        </form>
      </div>
    `;

    containerEl.querySelector("#rookieQuitBtn")?.addEventListener("click", () => {
      window.location.reload();
    });

    containerEl.querySelector("#rookieExamForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nameInput = containerEl.querySelector("#rookieCandidateName");
      const errEl = containerEl.querySelector("#rookieExamError");
      const submitBtn = containerEl.querySelector("#rookieSubmitBtn");
      const candidateName = (nameInput?.value || "").trim();

      if (!candidateName) {
        if (errEl) errEl.textContent = "Veuillez renseigner votre nom RP.";
        return;
      }

      const answersObj = {};
      EXAM_QUESTIONS.forEach((q) => {
        const checked = containerEl.querySelector(`input[name="${q.id}"]:checked`);
        answersObj[q.id] = checked ? Number(checked.value) : null;
      });

      if (errEl) errEl.textContent = "";
      if (submitBtn) submitBtn.disabled = true;

      const res = await submitExamForRookie(sessionInfo.code, candidateName, answersObj);

      if (submitBtn) submitBtn.disabled = false;

      if (!res?.ok) {
        if (errEl) errEl.textContent = res?.error || "Impossible de soumettre l'examen.";
        return;
      }

      containerEl.innerHTML = `
        <div class="auth-card" style="width:min(480px,100%);text-align:center">
          <div class="crest">✓</div>
          <h1>Examen transmis</h1>
          <div class="sub">RÉSULTATS ENVOYÉS À LA POLICE ACADEMY</div>
          <div class="auth-message">
            Merci <strong>${escapeHTML(candidateName)}</strong>. Votre examen (code <strong>${escapeHTML(sessionInfo.code)}</strong>) a bien été enregistré et transmis aux membres P.A.
          </div>
          <button class="auth-action" type="button" onclick="window.location.reload()">Retour à l'accueil</button>
        </div>
      `;
    });
  }

  async function render() {
    const { $, escapeHTML, pageContent, crumb } = getCtx();
    if (crumb) crumb.textContent = "Examens";

    pageContent.innerHTML = `
      <div class="page-heading">
        <div>
          <div class="eyebrow">Formation &amp; évaluations · Rookie</div>
          <h1 class="page-title">Examens &amp; Codes d'accès (1h)</h1>
          <p class="page-desc">Un même code est valable 1 heure pour plusieurs rookies et regroupe tous les résultats reçus.</p>
        </div>
        <div class="date-chip">VALIDITÉ CODE : 1 HEURE (MULTI-ROOKIES)</div>
      </div>

      <section class="panel" style="margin-bottom:18px">
        <div class="panel-head">
          <h2>Générer un code d'examen rookie</h2>
          <span>EXPIRATION AUTOMATIQUE +1H</span>
        </div>
        <div class="panel-body">
          <form id="generateExamCodeForm" style="display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap">
            <div class="field" style="flex:1;min-width:240px;margin-bottom:0">
              <label for="examTitleInput">Intitulé de l'examen</label>
              <input id="examTitleInput" type="text" value="Examen Théorique Rookie" required>
            </div>
            <button class="btn-primary" type="submit" id="genCodeBtn">+ Générer un code (1h)</button>
          </form>
          <div id="generatedCodeBox" class="hidden" style="margin-top:14px;padding:12px 14px;border:1px solid #28644f;border-radius:8px;background:#102b25;color:#7ce0b5;font-size:12px"></div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2>Codes générés &amp; résultats reçus</h2>
          <span id="examCodesCount">CHARGEMENT…</span>
        </div>
        <div id="examCodesList"><div class="empty">Chargement des examens…</div></div>
      </section>
    `;

    $("generateExamCodeForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const title = $("examTitleInput")?.value || "Examen Théorique Rookie";
      const btn = $("genCodeBtn");
      if (btn) btn.disabled = true;
      const { record, remote } = await createExamCode(title);
      if (btn) btn.disabled = false;

      const box = $("generatedCodeBox");
      if (box) {
        box.classList.remove("hidden");
        box.innerHTML = `Code généré (valable 1h pour plusieurs rookies) : <strong style="font-size:14px;letter-spacing:1px">${escapeHTML(record.code)}</strong> · Expire à ${new Date(record.expires_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} ${remote ? "" : "· <em>Stockage local</em>"}`;
      }
      await refreshTable();
    });

    await refreshTable();
  }

  async function refreshTable() {
    const { $, escapeHTML } = getCtx();
    const rows = await fetchExamCodes();
    if ($("examCodesCount")) {
      $("examCodesCount").textContent = `${rows.length} CODE(S)`;
    }
    const container = $("examCodesList");
    if (!container) return;

    if (!rows.length) {
      container.innerHTML = `<div class="empty">Aucun code d'examen généré pour le moment.</div>`;
      return;
    }

    container.innerHTML = `
      <div style="overflow-x:auto">
        <table class="member-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Examen</th>
              <th>Validité (1h)</th>
              <th>Candidats &amp; Résultats</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((r) => {
              const subs = normalizeSubmissions(r);
              const isExpired = new Date(r.expires_at).getTime() <= Date.now();
              const statusHtml = isExpired
                ? `<span class="status-pill bad">Expiré</span>`
                : `<span class="status-pill warn">Actif (${escapeHTML(formatRemaining(r.expires_at))})</span>`;

              const resultsHtml = subs.length
                ? `<div style="display:grid;gap:6px">
                    ${subs.map((s) => {
                      const timeStr = s.submitted_at
                        ? new Date(s.submitted_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
                        : "";
                      return `
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 10px;border:1px solid var(--line);border-radius:6px;background:#0b1420">
                          <span><strong>${escapeHTML(s.candidate_name || "Candidat")}</strong> ${timeStr ? `<span style="color:var(--muted);font-size:10px">(${timeStr})</span>` : ""}</span>
                          <strong style="color:var(--green)">${escapeHTML(s.score || "Reçu")}</strong>
                        </div>
                      `;
                    }).join("")}
                   </div>`
                : `<span style="color:var(--muted)">Aucune soumission pour le moment</span>`;

              return `
                <tr>
                  <td style="vertical-align:top">
                    <strong>${escapeHTML(r.code)}</strong>
                    <div style="font-size:10px;color:var(--muted)">Par ${escapeHTML(r.created_by_name || "P.A.")}</div>
                  </td>
                  <td style="vertical-align:top">
                    <div>${escapeHTML(r.exam_title || "Examen")}</div>
                    <div style="font-size:10px;color:var(--muted);margin-top:2px">${subs.length} résultat(s)</div>
                  </td>
                  <td style="vertical-align:top">${statusHtml}</td>
                  <td>${resultsHtml}</td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  window.ExamensModule = {
    render,
    verifyCodeForRookie,
    renderRookieExamScreen
  };
})();
