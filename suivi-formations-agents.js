window.SuiviFormationsAgentsModule = (() => {
  const TABLE_NAME = "pa_suivi_agents_formations";
  const STORAGE_KEY = "mdt_pa_suivi_agents_formations_v1";

  const FORMATIONS_COLS = [
    { key: "test_psy", label: "Test Psychologique" },
    { key: "istc", label: "I.S.T.C" },
    { key: "radio", label: "Radio & Communication" },
    { key: "procedure", label: "Procédure" },
    { key: "intervention", label: "Intervention" },
    { key: "first_lincoln", label: "First Lincoln" }
  ];

  const SEED_AGENTS = [
    { id: "a92", grade: "EM", nom: "Léa Ackerman", matricule: "92", referent: "", formations: { test_psy: "Approuvé", istc: "Approuvé", radio: "Approuvé", procedure: "Approuvé", intervention: "Approuvé", first_lincoln: "Approuvé" } },
    { id: "a44", grade: "EM", nom: "Frank Defoy", matricule: "44", referent: "", formations: { test_psy: "Approuvé", istc: "Approuvé", radio: "Approuvé", procedure: "Approuvé", intervention: "Approuvé", first_lincoln: "Approuvé" } },
    { id: "a62", grade: "EM", nom: "Kian Smith", matricule: "62", referent: "", formations: { test_psy: "Approuvé", istc: "Approuvé", radio: "Approuvé", procedure: "Approuvé", intervention: "Approuvé", first_lincoln: "Approuvé" } },
    { id: "a76", grade: "EM", nom: "Dimitar Berbotov", matricule: "76", referent: "", formations: { test_psy: "Approuvé", istc: "Approuvé", radio: "Approuvé", procedure: "Approuvé", intervention: "Approuvé", first_lincoln: "Approuvé" } },
    { id: "a11", grade: "EM", nom: "Lenny Cruz", matricule: "11", referent: "", formations: { test_psy: "Approuvé", istc: "Approuvé", radio: "Approuvé", procedure: "Approuvé", intervention: "Approuvé", first_lincoln: "Approuvé" } },
    { id: "a213", grade: "Superviseur", nom: "Djamel Montana", matricule: "213", referent: "", formations: { test_psy: "Approuvé", istc: "Approuvé", radio: "Approuvé", procedure: "Approuvé", intervention: "Approuvé", first_lincoln: "Approuvé" } },
    { id: "a16", grade: "Officier 3", nom: "Daiki Cho", matricule: "16", referent: "", formations: { test_psy: "Approuvé", istc: "Approuvé", radio: "Approuvé", procedure: "Approuvé", intervention: "Approuvé", first_lincoln: "Approuvé" } },
    { id: "a20", grade: "Officier 3", nom: "Harry Fletcher", matricule: "20", referent: "", formations: { test_psy: "Approuvé", istc: "Approuvé", radio: "Approuvé", procedure: "Approuvé", intervention: "Approuvé", first_lincoln: "Approuvé" } },
    { id: "a23", grade: "Officier 3", nom: "Aaliyah Essomba", matricule: "23", referent: "", formations: { test_psy: "Approuvé", istc: "Approuvé", radio: "Approuvé", procedure: "Approuvé", intervention: "Approuvé", first_lincoln: "Approuvé" } },
    { id: "a36", grade: "Officier 3", nom: "Jöakim Hatkins", matricule: "36", referent: "", formations: { test_psy: "Approuvé", istc: "Approuvé", radio: "Approuvé", procedure: "Approuvé", intervention: "Approuvé", first_lincoln: "Approuvé" } },
    { id: "a09", grade: "Officier 2", nom: "Ryan Becker", matricule: "09", referent: "", formations: { test_psy: "Approuvé", istc: "Approuvé", radio: "Approuvé", procedure: "Approuvé", intervention: "Approuvé", first_lincoln: "Approuvé" } },
    { id: "a12", grade: "Officier 2", nom: "Lewis Harrison", matricule: "12", referent: "", formations: { test_psy: "Approuvé", istc: "Approuvé", radio: "Approuvé", procedure: "Approuvé", intervention: "Approuvé", first_lincoln: "Approuvé" } },
    { id: "a17", grade: "Officier 2", nom: "Ariana Reed", matricule: "17", referent: "", formations: { test_psy: "Approuvé", istc: "Approuvé", radio: "Approuvé", procedure: "Approuvé", intervention: "Approuvé", first_lincoln: "Approuvé" } },
    { id: "a63", grade: "Officier 2", nom: "Nassim Bensalah", matricule: "63", referent: "", formations: { test_psy: "Approuvé", istc: "Approuvé", radio: "Approuvé", procedure: "Approuvé", intervention: "Approuvé", first_lincoln: "Approuvé" } },
    { id: "a195", grade: "Officier 1", nom: "Toufik Tarek", matricule: "195", referent: "", formations: { test_psy: "Approuvé", istc: "Approuvé", radio: "Approuvé", procedure: "Approuvé", intervention: "Approuvé", first_lincoln: "Approuvé" } },
    { id: "a24", grade: "Officier 1", nom: "Malcom Sterling", matricule: "24", referent: "", formations: { test_psy: "Approuvé", istc: "Approuvé", radio: "Approuvé", procedure: "Approuvé", intervention: "Approuvé", first_lincoln: "Approuvé" } },
    { id: "a27", grade: "Rookie", nom: "Jamal Bendaoui", matricule: "27", referent: "", formations: { test_psy: "Approuvé", istc: "Approuvé", radio: "Approuvé", procedure: "Approuvé", intervention: "A Faire", first_lincoln: "A Faire" } },
    { id: "a35", grade: "Rookie", nom: "Jules Petit", matricule: "35", referent: "", formations: { test_psy: "Approuvé", istc: "Approuvé", radio: "Approuvé", procedure: "A Faire", intervention: "A Faire", first_lincoln: "A Faire" } }
  ];

  let agentsCache = null;
  let searchFilter = "";
  let gradeFilter = "";
  let onlyPending = false;
  let editingAgentId = null;

  function getSupabase() {
    return window.MDTApp?.supabaseClient || null;
  }

  function loadLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return Array.isArray(parsed) && parsed.length ? parsed : SEED_AGENTS;
    } catch (_) {
      return SEED_AGENTS;
    }
  }

  function saveLocal(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  async function syncFromDb() {
    const sb = getSupabase();
    const local = loadLocal();
    if (!sb) {
      agentsCache = local;
      return;
    }
    try {
      const { data, error } = await sb.from(TABLE_NAME).select("*");
      if (!error && Array.isArray(data) && data.length > 0) {
        agentsCache = data.map(r => ({
          id: String(r.id),
          grade: r.grade || "Rookie",
          nom: r.nom || "",
          matricule: String(r.matricule || ""),
          referent: r.referent || "",
          formations: r.formations && typeof r.formations === "object" ? r.formations : {}
        }));
        saveLocal(agentsCache);
      } else {
        agentsCache = local;
      }
    } catch (_) {
      agentsCache = local;
    }
  }

  async function saveAgent(record) {
    const current = agentsCache || loadLocal();
    const exists = current.some(a => a.id === record.id);
    const next = exists ? current.map(a => (a.id === record.id ? record : a)) : [record, ...current];
    agentsCache = next;
    saveLocal(next);

    const sb = getSupabase();
    if (sb) {
      await sb.from(TABLE_NAME).upsert({
        id: record.id,
        grade: record.grade,
        nom: record.nom,
        matricule: record.matricule,
        referent: record.referent,
        formations: record.formations,
        updated_at: new Date().toISOString()
      }, { onConflict: "id" });
    }
  }

  function getApprovedCount(agent) {
    return FORMATIONS_COLS.filter(c => String(agent.formations?.[c.key] || "").toLowerCase() === "approuvé").length;
  }

  function statusBadge(val) {
    const v = String(val || "A Faire").trim();
    if (v.toLowerCase() === "approuvé") return `<span class="status-pill ok">Approuvé</span>`;
    return `<span class="status-pill warn">${window.MDTApp.escapeHTML(v)}</span>`;
  }

  async function render() {
    const { pageContent, escapeHTML, crumb } = window.MDTApp;
    if (crumb) crumb.textContent = "Suivi des agents";
    await syncFromDb();

    const agents = agentsCache || [];
    const grades = [...new Set(agents.map(a => a.grade).filter(Boolean))];
    const fullCount = agents.filter(a => getApprovedCount(a) === FORMATIONS_COLS.length).length;
    const pendingAgentsCount = agents.filter(a => getApprovedCount(a) < FORMATIONS_COLS.length).length;

    const filtered = agents.filter(a => {
      const q = searchFilter.trim().toLowerCase();
      const matchQ = !q || String(a.nom).toLowerCase().includes(q) || String(a.matricule).toLowerCase().includes(q);
      const matchG = !gradeFilter || a.grade === gradeFilter;
      const matchP = !onlyPending || getApprovedCount(a) < FORMATIONS_COLS.length;
      return matchQ && matchG && matchP;
    });

    const editingAgent = editingAgentId ? agents.find(a => a.id === editingAgentId) : null;

    pageContent.innerHTML = `
      <div class="page-heading">
        <div>
          <div class="eyebrow">Police Academy · Formations</div>
          <h1 class="page-title">Suivi des agents</h1>
          <p class="page-desc">Validation des 6 formations Police Academy, matricules, grades et référents.</p>
        </div>
        <div class="date-chip">SASP · ${agents.length} AGENTS</div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-head"><span>Effectif suivi</span></div>
          <div class="kpi-value">${agents.length}</div>
          <div class="kpi-sub">Agents dans le tableau</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-head"><span>Cursus complet</span></div>
          <div class="kpi-value ok">${fullCount}</div>
          <div class="kpi-sub">6 / 6 formations approuvées</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-head"><span>En cours</span></div>
          <div class="kpi-value" style="color:var(--amber)">${pendingAgentsCount}</div>
          <div class="kpi-sub">Au moins 1 formation à faire</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-head"><span>Modules</span></div>
          <div class="kpi-value">${FORMATIONS_COLS.length}</div>
          <div class="kpi-sub">Psycho · ISTC · Radio · Proc · Inter · 1L</div>
        </div>
      </div>

      ${editingAgent ? `
        <section class="panel" style="margin-bottom:20px">
          <div class="panel-head">
            <h2>Édition : ${escapeHTML(editingAgent.nom)} (#${escapeHTML(editingAgent.matricule)})</h2>
            <button type="button" class="btn-ghost" id="closeAgentEdit">Fermer</button>
          </div>
          <div class="panel-body">
            <form id="agentForm">
              <div class="form-grid">
                <div class="field">
                  <label>Grade</label>
                  <input id="agGrade" type="text" value="${escapeHTML(editingAgent.grade)}">
                </div>
                <div class="field">
                  <label>Référent</label>
                  <input id="agReferent" type="text" placeholder="Nom du référent" value="${escapeHTML(editingAgent.referent || "")}">
                </div>
              </div>
              <div class="form-grid">
                ${FORMATIONS_COLS.map(col => {
                  const cur = editingAgent.formations?.[col.key] || "A Faire";
                  return `
                    <div class="field">
                      <label>${escapeHTML(col.label)}</label>
                      <select id="agForm_${col.key}">
                        <option value="Approuvé" ${cur === "Approuvé" ? "selected" : ""}>Approuvé</option>
                        <option value="A Faire" ${cur !== "Approuvé" ? "selected" : ""}>A Faire</option>
                      </select>
                    </div>
                  `;
                }).join("")}
              </div>
              <div class="form-actions">
                <button type="submit" class="btn-primary">Enregistrer</button>
              </div>
            </form>
          </div>
        </section>
      ` : ""}

      <section class="panel">
        <div class="toolbar">
          <input type="text" id="agSearch" placeholder="Rechercher par nom ou matricule…" value="${escapeHTML(searchFilter)}">
          <select id="agGradeFilter">
            <option value="">Tous les grades</option>
            ${grades.map(g => `<option value="${escapeHTML(g)}" ${gradeFilter === g ? "selected" : ""}>${escapeHTML(g)}</option>`).join("")}
          </select>
          <button type="button" class="${onlyPending ? "btn-primary" : "btn-ghost"}" id="agPendingToggle">À faire uniquement</button>
        </div>
        <div style="overflow-x:auto">
          <table class="member-table">
            <thead>
              <tr>
                <th>Grade</th>
                <th>Nom Prénom</th>
                <th>Matricule</th>
                ${FORMATIONS_COLS.map(c => `<th>${escapeHTML(c.label)}</th>`).join("")}
                <th>Référent</th>
                <th style="text-align:right">Action</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map(a => `
                <tr>
                  <td><span class="grade-tag">${escapeHTML(a.grade)}</span></td>
                  <td><strong>${escapeHTML(a.nom)}</strong></td>
                  <td><code>${escapeHTML(a.matricule)}</code></td>
                  ${FORMATIONS_COLS.map(c => `<td>${statusBadge(a.formations?.[c.key] || "A Faire")}</td>`).join("")}
                  <td>${escapeHTML(a.referent || "—")}</td>
                  <td style="text-align:right"><button type="button" class="btn-ghost" data-ag-edit="${escapeHTML(a.id)}">Modifier</button></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </section>
    `;

    document.getElementById("agSearch")?.addEventListener("input", e => {
      searchFilter = e.target.value;
      render();
    });
    document.getElementById("agGradeFilter")?.addEventListener("change", e => {
      gradeFilter = e.target.value;
      render();
    });
    document.getElementById("agPendingToggle")?.addEventListener("click", () => {
      onlyPending = !onlyPending;
      render();
    });
    document.querySelectorAll("[data-ag-edit]").forEach(btn => {
      btn.addEventListener("click", () => {
        editingAgentId = btn.getAttribute("data-ag-edit");
        render();
      });
    });
    document.getElementById("closeAgentEdit")?.addEventListener("click", () => {
      editingAgentId = null;
      render();
    });
    document.getElementById("agentForm")?.addEventListener("submit", async e => {
      e.preventDefault();
      if (!editingAgent) return;
      const nextFormations = {};
      FORMATIONS_COLS.forEach(c => {
        nextFormations[c.key] = document.getElementById(`agForm_${c.key}`)?.value || "A Faire";
      });
      await saveAgent({
        ...editingAgent,
        grade: document.getElementById("agGrade")?.value.trim() || editingAgent.grade,
        referent: document.getElementById("agReferent")?.value.trim() || "",
        formations: nextFormations
      });
      editingAgentId = null;
      render();
    });
  }

  return { render };
})();
