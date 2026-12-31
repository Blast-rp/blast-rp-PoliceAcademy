window.RecrutementModule = (() => {
  const STORAGE_KEY = "mdt_pa_recrutement_candidats_v1";

  const QUESTIONS = [
    {
      id: "q1",
      cat: "Connaissance global",
      question: "Présentez-vous.",
      expected: "On attend ici une présentation détaillée et pas seulement : \"Coucou je m'appelle Jean-Jacques et j'ai 26 ans.\"",
      max: 1
    },
    {
      id: "q2",
      cat: "Connaissance global",
      question: "Pourquoi souhaitez-vous rejoindre le SASP ?",
      expected: "Des vraies motivations sont attendues.",
      max: 1
    },
    {
      id: "q3",
      cat: "Connaissance global",
      question: "Quelles sont les qualités qui feraient de vous un bon officier ?",
      expected: "On attend ici des qualités réelles, pas juste des qualités lancées au hasard.",
      max: 1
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
      max: 2
    },
    {
      id: "q6",
      cat: "Connaissance du métier",
      question: "À quoi sert la radio SASP ?",
      expected: "Moyen de communication professionnel permettant la coordination sur le terrain. Transmet appels d'urgence, ordres hiérarchiques, infos tactiques et demandes de renfort. Usage clair, rapide et réglementé.",
      max: 1
    },
    {
      id: "q7",
      cat: "Connaissance du métier",
      question: "Que connaissez-vous de la confidentialité au sein du SASP ?",
      expected: "Aucune info interne ne doit être divulguée. Les casiers judiciaires ne sont communiqués qu'aux avocats sur demande et au citoyen concerné dans un cadre professionnel.",
      max: 1
    },
    {
      id: "q8",
      cat: "Connaissance du métier",
      question: "Quelle est la différence entre un délit de fuite et un refus d'obtempérer ? Donnez un exemple pour chaque.",
      expected: "Délit de fuite : quitter volontairement les lieux après un accident ou une infraction sans s'identifier. Refus d'obtempérer : ne pas répondre à un ordre direct et légitime d'un agent (refuser de s'arrêter lors d'un contrôle).",
      max: 2
    },
    {
      id: "q9",
      cat: "Mises en situation",
      question: "Vous revenez au poste avec un détenu, mais plusieurs véhicules se mettent à votre poursuite, que faites-vous ?",
      expected: "Rester concentré sur la sécurité du détenu, informer immédiatement la centrale, identifier les véhicules et demander un appui. Ne prendre aucun risque d'arrêt ou de confrontation.",
      max: 2
    },
    {
      id: "q10",
      cat: "Mises en situation",
      question: "Vous êtes en patrouille et vous entendez des coups de feu à proximité. Quelle est votre réaction ?",
      expected: "Signaler immédiatement en radio, demander des renforts, évaluer la situation de loin et éviter tout risque inutile.",
      max: 2
    },
    {
      id: "q11",
      cat: "Mises en situation",
      question: "Prise d'otage : un individu armé revendique un agent du SASP contre l'entièreté des otages. Que faites-vous ?",
      expected: "Périmètre de sécurité, renforts SASP et EMS, évaluation (otages, preneurs, armes, véhicules, blessés), négociations. Rappel : IMPOSSIBLE d'échanger une vie contre une autre.",
      max: 3
    },
    {
      id: "q12",
      cat: "Mises en situation",
      question: "Contrôle routier : le conducteur refuse de coopérer, remonte dans son véhicule et fuit en criant des insultes. Que faites-vous ?",
      expected: "Lancer la poursuite en annonçant en radio le départ et la raison. Une fois arrêté, suivre la procédure et appliquer les chefs d'inculpation.",
      max: 2
    },
    {
      id: "q13",
      cat: "Mises en situation",
      question: "Un collègue vous demande de \"fermer les yeux\" sur une infraction mineure commise par un proche. Que faites-vous ?",
      expected: "Refus catégorique. L'égalité devant la loi s'applique à tous. Rappeler le devoir d'exemplarité. S'il insiste ou dissimule les faits, rapport circonstancié à la hiérarchie.",
      max: 2
    }
  ];

  let activeTab = "liste";
  let editingId = null;
  let searchFilter = "";
  let decisionFilter = "";

  function loadCandidates() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  }

  function saveCandidates(list) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  }

  function calcTotals(scores, vehicules) {
    const entretien = QUESTIONS.reduce((sum, q) => {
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

  function render() {
    const { pageContent, escapeHTML } = window.MDTApp;
    const candidates = loadCandidates();

    const totalCount = candidates.length;
    const acceptedCount = candidates.filter(c => (c.decision_lead || c.decision_formateur) === "Oui").length;
    const pendingCount = candidates.filter(c => !c.decision_lead || c.decision_lead === "A voir").length;
    const avg20 = totalCount
      ? (candidates.reduce((s, c) => s + calcTotals(c.scores, c.vehicules).total20, 0) / totalCount).toFixed(1)
      : "—";

    pageContent.innerHTML = `
      <div class="page-heading">
        <div>
          <div class="eyebrow">Police Academy · Sélection</div>
          <h1 class="page-title">Recrutement</h1>
          <p class="page-desc">Entretien oral (20 pts), épreuve véhicules (10 pts), commentaires et décisions formateur / Lead P.A.</p>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button type="button" class="${activeTab === "liste" ? "btn-primary" : "btn-ghost"}" id="recTabListe">Suivi des candidats (${totalCount})</button>
          <button type="button" class="${activeTab === "form" ? "btn-primary" : "btn-ghost"}" id="recTabForm">${editingId ? "Modifier la fiche" : "+ Nouveau candidat"}</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-head">
            <span>Candidats</span>
            <span class="kpi-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></span>
          </div>
          <div class="kpi-value">${totalCount}</div>
          <div class="kpi-sub">Dossiers enregistrés (local)</div>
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
      render();
    });

    document.getElementById("recTabForm").addEventListener("click", () => {
      activeTab = "form";
      if (!editingId) editingId = null;
      render();
    });

    const container = document.getElementById("recContainer");
    if (activeTab === "form") {
      renderForm(container, candidates);
    } else {
      renderList(container, candidates);
    }
  }

  function renderList(container, candidates) {
    const { escapeHTML } = window.MDTApp;
    const filtered = candidates.filter(c => {
      const matchSearch = !searchFilter || String(c.nom || "").toLowerCase().includes(searchFilter.toLowerCase());
      const matchDecision = !decisionFilter || (c.decision_formateur === decisionFilter || c.decision_lead === decisionFilter);
      return matchSearch && matchDecision;
    });

    container.innerHTML = `
      <section class="panel">
        <div class="toolbar">
          <input type="text" id="recSearch" placeholder="Rechercher un candidat (Nom et Prénom)…" value="${escapeHTML(searchFilter)}">
          <select id="recFilterDecision">
            <option value="">Toutes les décisions</option>
            <option value="Oui" ${decisionFilter === "Oui" ? "selected" : ""}>Oui</option>
            <option value="A voir" ${decisionFilter === "A voir" ? "selected" : ""}>À voir</option>
            <option value="Non" ${decisionFilter === "Non" ? "selected" : ""}>Non</option>
          </select>
        </div>
        <div style="overflow-x:auto">
          ${filtered.length === 0 ? `<div class="empty">Aucun candidat enregistré pour le moment. Clique sur <b>+ Nouveau candidat</b> pour commencer.</div>` : `
          <table class="member-table">
            <thead>
              <tr>
                <th>Nom &amp; Prénom</th>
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
                const t = calcTotals(c.scores, c.vehicules);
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
                    <td><strong>${t.entretien}</strong> / 20</td>
                    <td><strong>${t.voiture}</strong> / 10</td>
                    <td><strong>${t.total30}</strong> / 30</td>
                    <td><span class="grade-tag">${t.total20} / 20</span></td>
                    <td>${decisionBadge(c.decision_formateur)}</td>
                    <td>${decisionBadge(c.decision_lead)}</td>
                    <td style="text-align:right;white-space:nowrap">
                      <button type="button" class="btn-ghost" data-edit="${escapeHTML(c.id)}">Ouvrir</button>
                      <button type="button" class="btn-danger" data-del="${escapeHTML(c.id)}">Suppr.</button>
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
      renderList(container, candidates);
    });
    document.getElementById("recFilterDecision")?.addEventListener("change", (e) => {
      decisionFilter = e.target.value;
      renderList(container, candidates);
    });
    container.querySelectorAll("[data-edit]").forEach(btn => {
      btn.addEventListener("click", () => {
        editingId = btn.getAttribute("data-edit");
        activeTab = "form";
        render();
      });
    });
    container.querySelectorAll("[data-del]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-del");
        if (!confirm("Supprimer cette fiche candidat ?")) return;
        saveCandidates(candidates.filter(x => x.id !== id));
        render();
      });
    });
  }

  function renderForm(container, candidates) {
    const { escapeHTML } = window.MDTApp;
    const existing = editingId ? candidates.find(c => c.id === editingId) : null;
    const scores = existing?.scores || {};
    const vehiculesVal = existing?.vehicules ?? "";
    const submitLabel = existing ? "Mettre à jour la fiche" : "Enregistrer le candidat";

    const categories = [...new Set(QUESTIONS.map(q => q.cat))];

    container.innerHTML = `
      <form id="recForm">
        <section class="panel" style="margin-bottom:20px">
          <div class="panel-head" style="flex-wrap:wrap;gap:12px">
            <div>
              <h2>Identité &amp; Évaluation globale</h2>
              <span id="recLiveScore" style="color:var(--accent-bright);font-weight:600;display:inline-block;margin-top:4px">Total : 0 / 30 (0 / 20)</span>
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
                <input id="recNom" type="text" required placeholder="Ex. John Doe" value="${escapeHTML(existing?.nom || "")}">
              </div>
              <div class="field">
                <label for="recExperience">Expérience antérieure (FDO / Sécurité)</label>
                <input id="recExperience" type="text" placeholder="Ex. Non / Oui (militaire)" value="${escapeHTML(existing?.experience || "")}">
              </div>
              <div class="field">
                <label for="recVehicules">Épreuve 2 : Véhicules (/ 10 pts)</label>
                <input id="recVehicules" type="number" min="0" max="10" step="0.5" placeholder="0 à 10" value="${escapeHTML(vehiculesVal)}">
              </div>
              <div class="field">
                <label for="recDecisionFormateur">Décision Formateur</label>
                <select id="recDecisionFormateur">
                  <option value="">En attente</option>
                  <option value="Oui" ${existing?.decision_formateur === "Oui" ? "selected" : ""}>Oui</option>
                  <option value="A voir" ${existing?.decision_formateur === "A voir" ? "selected" : ""}>À voir</option>
                  <option value="Non" ${existing?.decision_formateur === "Non" ? "selected" : ""}>Non</option>
                </select>
              </div>
              <div class="field">
                <label for="recDecisionLead">Décision Lead P.A</label>
                <select id="recDecisionLead">
                  <option value="">En attente</option>
                  <option value="Oui" ${existing?.decision_lead === "Oui" ? "selected" : ""}>Oui</option>
                  <option value="A voir" ${existing?.decision_lead === "A voir" ? "selected" : ""}>À voir</option>
                  <option value="Non" ${existing?.decision_lead === "Non" ? "selected" : ""}>Non</option>
                </select>
              </div>
            </div>
            <div class="field">
              <label for="recCommentaires">Commentaires (noter la moindre chose)</label>
              <textarea id="recCommentaires" placeholder="Attitude, sang-froid, points forts / faibles…">${escapeHTML(existing?.commentaires || "")}</textarea>
            </div>
          </div>
        </section>

        ${categories.map(cat => {
          const qs = QUESTIONS.filter(q => q.cat === cat);
          return `
            <section class="panel" style="margin-bottom:20px">
              <div class="panel-head">
                <h2>${escapeHTML(cat)}</h2>
                <span>${qs.reduce((s, q) => s + q.max, 0)} pts</span>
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
                          <label for="score_${q.id}">Points / ${q.max}</label>
                          <input class="rec-score-input" id="score_${q.id}" data-qid="${q.id}" type="number" min="0" max="${q.max}" step="0.25" value="${escapeHTML(scores[q.id] ?? "")}" placeholder="0 - ${q.max}">
                        </div>
                      `}
                    </div>
                  </div>
                `).join("")}
              </div>
            </section>
          `;
        }).join("")}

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
      const t = calcTotals(tempScores, v);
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

    document.getElementById("recForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const newScores = {};
      container.querySelectorAll(".rec-score-input").forEach(inp => {
        newScores[inp.getAttribute("data-qid")] = inp.value;
      });
      const record = {
        id: existing ? existing.id : String(Date.now()),
        nom: document.getElementById("recNom").value.trim(),
        experience: document.getElementById("recExperience").value.trim(),
        vehicules: document.getElementById("recVehicules").value,
        decision_formateur: document.getElementById("recDecisionFormateur").value,
        decision_lead: document.getElementById("recDecisionLead").value,
        commentaires: document.getElementById("recCommentaires").value.trim(),
        scores: newScores,
        updated_at: new Date().toISOString()
      };

      const nextList = existing
        ? candidates.map(c => (c.id === existing.id ? record : c))
        : [record, ...candidates];

      saveCandidates(nextList);
      activeTab = "liste";
      editingId = null;
      render();
    });
  }

  return { render };
})();
