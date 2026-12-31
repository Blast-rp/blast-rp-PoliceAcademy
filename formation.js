(function () {
  const DEFAULT_COURSES = [
    {
      id: "test_psychologique",
      titre: "Test Psychologique",
      categorie: "Évaluation initiale",
      resume: "Évaluation de la stabilité émotionnelle, de la prise de décision et de la gestion du stress.",
      contenu: "# Test Psychologique\n\n## Objectifs\n- Évaluer la maîtrise de soi en situation de pression.\n- Vérifier la capacité d'analyse et d'écoute active.\n\n## Déroulement\n1. Entretien individuel.\n2. Mises en situation verbales.\n3. Débriefing et avis de l'instructeur."
    },
    {
      id: "istc",
      titre: "I.S.T.C",
      categorie: "Fondamentaux",
      resume: "Introduction et standardisation des techniques de commandement et de discipline.",
      contenu: "# I.S.T.C\n\n## Points clés\n- Règles de tenue, de discipline et de chaîne de commandement.\n- Procédures de base de l'Académie.\n\n## Critères de validation\n- Respect des consignes et ponctualité."
    },
    {
      id: "radio_communication",
      titre: "Radio & Communication",
      categorie: "Opérations",
      resume: "Codes radio, clarté des transmissions, priorité des messages et comptes rendus.",
      contenu: "# Radio & Communication\n\n## Règles de transmission\n- Parler calmement, clairement et brièvement.\n- Annoncer l'indicatif, la position et la nature de l'intervention.\n\n## Exercices pratiques\n- Patrouille simulée avec trafic radio soutenu."
    },
    {
      id: "procedure",
      titre: "Procédure",
      categorie: "Cadre légal",
      resume: "Contrôles d'identité, fouilles, interpellations, droits et rédaction des rapports.",
      contenu: "# Procédure\n\n## Étapes d'intervention\n1. Sécurisation du périmètre.\n2. Prise de contact et notification du motif.\n3. Respect strict des droits de la personne.\n4. Traçabilité dans le rapport d'intervention."
    },
    {
      id: "intervention",
      titre: "Intervention",
      categorie: "Terrain",
      resume: "Gestion des situations sensibles, placement des unités, périmètres et coordination.",
      contenu: "# Intervention\n\n## Principes tactiques\n- Communication entre binômes et unités de soutien.\n- Adaptation de la posture au niveau de menace.\n- Sécurisation des civils et des blessés."
    },
    {
      id: "first_lincoln",
      titre: "First Lincoln",
      categorie: "Patrouille",
      resume: "Première patrouille encadrée en unité standard : conduite, observation et application.",
      contenu: "# First Lincoln\n\n## Objectif de la patrouille\n- Appliquer l'ensemble des modules précédents en conditions réelles.\n\n## Évaluation finale\n- Autonomie opérationnelle, rigueur et esprit d'équipe."
    }
  ];

  const LOCAL_STORAGE_KEY = "mdt_pa_formations_doc_v1";
  let coursesCache = [];
  let activeCourseId = null;

  function getCtx() {
    return window.MDTApp || {};
  }

  function canManageCourses() {
    const p = getCtx().currentPermissions || {};
    return !!(p.can_manage_courses || p.can_edit_permissions);
  }

  function loadLocalCourses() {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) return DEFAULT_COURSES.map((c) => ({ ...c }));
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_COURSES.map((c) => ({ ...c }));
    } catch (_) {
      return DEFAULT_COURSES.map((c) => ({ ...c }));
    }
  }

  function saveLocalCourses(list) {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  async function fetchCourses() {
    const { supabaseClient } = getCtx();
    if (!supabaseClient) return loadLocalCourses();

    const { data, error } = await supabaseClient
      .from("pa_formations")
      .select("*")
      .order("ordre", { ascending: true })
      .order("titre", { ascending: true });

    if (error) {
      return loadLocalCourses();
    }

    if (!data || !data.length) {
      return DEFAULT_COURSES.map((c, idx) => ({ ...c, ordre: idx + 1 }));
    }

    const mapped = data.map((row) => ({
      id: String(row.id ?? row.slug ?? row.titre),
      titre: row.titre || "Formation sans titre",
      categorie: row.categorie || "Formation P.A.",
      resume: row.resume || "",
      contenu: row.contenu || "",
      updated_at: row.updated_at || null
    }));
    saveLocalCourses(mapped);
    return mapped;
  }

  async function persistCourse(course) {
    const { supabaseClient } = getCtx();
    saveLocalCourses(coursesCache);

    if (!supabaseClient) return { savedRemote: false };

    const payload = {
      id: course.id,
      titre: course.titre,
      categorie: course.categorie,
      resume: course.resume,
      contenu: course.contenu,
      updated_at: new Date().toISOString()
    };

    const { error } = await supabaseClient
      .from("pa_formations")
      .upsert(payload, { onConflict: "id" });

    if (error) {
      return { savedRemote: false, error: error.message };
    }
    return { savedRemote: true };
  }

  function escapeMarkdownToHTML(md) {
    const { escapeHTML } = getCtx();
    const lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
    const html = [];
    let inList = false;

    const closeList = () => {
      if (inList) {
        html.push("</ul>");
        inList = false;
      }
    };

    const formatInline = (text) => {
      let s = escapeHTML(text);
      s = s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
      s = s.replace(/\*(.+?)\*/g, "<em>$1</em>");
      s = s.replace(/`([^`]+)`/g, "<code style=\"padding:1px 5px;border-radius:4px;background:#122033;color:#9cc5ff\">$1</code>");
      return s;
    };

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        closeList();
        continue;
      }
      if (trimmed === "---") {
        closeList();
        html.push("<hr style=\"border:0;border-top:1px solid var(--line);margin:16px 0\">");
        continue;
      }
      if (trimmed.startsWith("# ")) {
        closeList();
        html.push(`<h1 style="font-size:20px;margin:14px 0 8px;color:#edf3fa">${formatInline(trimmed.slice(2))}</h1>`);
        continue;
      }
      if (trimmed.startsWith("## ")) {
        closeList();
        html.push(`<h2 style="font-size:15px;margin:14px 0 6px;color:#a8ceff">${formatInline(trimmed.slice(3))}</h2>`);
        continue;
      }
      if (trimmed.startsWith("### ")) {
        closeList();
        html.push(`<h3 style="font-size:13px;margin:12px 0 4px;color:#dcecff">${formatInline(trimmed.slice(4))}</h3>`);
        continue;
      }
      if (/^[-*]\s+/.test(trimmed)) {
        if (!inList) {
          html.push("<ul style=\"margin:8px 0 12px 20px;display:grid;gap:5px;color:#dbe5f1\">");
          inList = true;
        }
        html.push(`<li>${formatInline(trimmed.replace(/^[-*]\s+/, ""))}</li>`);
        continue;
      }
      if (/^\d+\.\s+/.test(trimmed)) {
        closeList();
        html.push(`<div style="margin:6px 0;padding-left:8px;color:#dbe5f1">${formatInline(trimmed)}</div>`);
        continue;
      }
      closeList();
      html.push(`<p style="margin:8px 0;line-height:1.65;color:#dbe5f1">${formatInline(trimmed)}</p>`);
    }

    closeList();
    return html.join("") || `<div class="empty">Document vide. Passez en mode Édition pour rédiger la formation.</div>`;
  }

  function insertSnippet(snippet) {
    const { $ } = getCtx();
    const ta = $("docEditorTextarea");
    if (!ta) return;
    const start = ta.selectionStart ?? ta.value.length;
    const end = ta.selectionEnd ?? ta.value.length;
    ta.value = ta.value.slice(0, start) + snippet + ta.value.slice(end);
    ta.focus();
    const nextPos = start + snippet.length;
    ta.setSelectionRange(nextPos, nextPos);
    syncLivePreview();
  }

  function syncLivePreview() {
    const { $ } = getCtx();
    const ta = $("docEditorTextarea");
    const preview = $("docPreviewPane");
    if (ta && preview) {
      preview.innerHTML = escapeMarkdownToHTML(ta.value);
    }
  }

  async function render() {
    const { $, pageContent, crumb } = getCtx();
    if (crumb) crumb.textContent = "Formations";
    activeCourseId = null;

    pageContent.innerHTML = `
      <div class="page-heading">
        <div>
          <div class="eyebrow">Pôle pédagogique · Police Academy</div>
          <h1 class="page-title">Formations</h1>
          <p class="page-desc">Sélectionnez une carte de formation pour ouvrir son document complet.</p>
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          ${canManageCourses() ? `<button class="btn-primary" type="button" id="createCourseBtn">+ Nouvelle formation</button>` : ""}
          <div class="date-chip" id="coursesCountChip">CHARGEMENT…</div>
        </div>
      </div>

      <div id="newCourseModal" class="panel hidden" style="margin-bottom:18px">
        <div class="panel-head">
          <h2>Créer une formation</h2>
          <span>NOUVEAU DOCUMENT</span>
        </div>
        <div class="panel-body">
          <form id="newCourseForm">
            <div class="form-grid">
              <div class="field">
                <label for="newCourseTitle">Titre de la formation *</label>
                <input id="newCourseTitle" type="text" required placeholder="Ex. Conduite rapide">
              </div>
              <div class="field">
                <label for="newCourseCategory">Catégorie</label>
                <input id="newCourseCategory" type="text" placeholder="Ex. Terrain / Spécialisation">
              </div>
              <div class="field" style="grid-column:1 / -1">
                <label for="newCourseSummary">Résumé court (affiché sur la carte)</label>
                <input id="newCourseSummary" type="text" placeholder="Ex. Maîtrise du véhicule en intervention urgente.">
              </div>
            </div>
            <div class="form-actions">
              <button class="btn-ghost" type="button" id="cancelNewCourseBtn">Annuler</button>
              <button class="btn-primary" type="submit">Créer et ouvrir</button>
            </div>
          </form>
        </div>
      </div>

      <div id="coursesGrid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:16px">
        <div class="panel"><div class="panel-body"><div class="empty">Chargement des formations…</div></div></div>
      </div>
    `;

    coursesCache = await fetchCourses();
    if ($("coursesCountChip")) {
      $("coursesCountChip").textContent = `${coursesCache.length} FORMATION(S)`;
    }

    renderCards();

    if (canManageCourses()) {
      $("createCourseBtn")?.addEventListener("click", () => {
        $("newCourseModal")?.classList.toggle("hidden");
        $("newCourseTitle")?.focus();
      });
      $("cancelNewCourseBtn")?.addEventListener("click", () => {
        $("newCourseModal")?.classList.add("hidden");
      });
      $("newCourseForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const titre = $("newCourseTitle").value.trim();
        if (!titre) return;
        const categorie = $("newCourseCategory").value.trim() || "Formation P.A.";
        const resume = $("newCourseSummary").value.trim() || "Document de formation de la Police Academy.";
        const id = titre
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_|_$/g, "") + "_" + Date.now().toString().slice(-4);

        const newCourse = {
          id,
          titre,
          categorie,
          resume,
          contenu: `# ${titre}\n\n## Objectifs\n- \n\n## Déroulement\n- `
        };
        coursesCache.push(newCourse);
        await persistCourse(newCourse);
        openCourseDoc(newCourse.id);
      });
    }
  }

  function renderCards() {
    const { $, escapeHTML } = getCtx();
    const grid = $("coursesGrid");
    if (!grid) return;

    if (!coursesCache.length) {
      grid.innerHTML = `<div class="panel" style="grid-column:1 / -1"><div class="panel-body"><div class="empty">Aucune formation disponible.</div></div></div>`;
      return;
    }

    grid.innerHTML = coursesCache.map((c) => {
      const words = String(c.contenu || "").trim().split(/\s+/).filter(Boolean).length;
      return `
        <article class="panel" style="display:flex;flex-direction:column;justify-content:space-between">
          <div>
            <div class="panel-head">
              <span class="grade-tag">${escapeHTML(c.categorie || "Formation P.A.")}</span>
              <span>${words} MOTS</span>
            </div>
            <div class="panel-body">
              <h3 style="font-size:16px;font-weight:750;color:#edf3fa;margin-bottom:8px">${escapeHTML(c.titre)}</h3>
              <p style="font-size:12px;color:var(--muted);line-height:1.55">${escapeHTML(c.resume || "Ouvrir le document complet de cette formation.")}</p>
            </div>
          </div>
          <div style="padding:14px 18px;border-top:1px solid var(--line);display:flex;justify-content:flex-end">
            <button class="btn-primary" type="button" onclick="window.FormationModule.openCourseDoc('${escapeHTML(c.id)}')">Ouvrir le document →</button>
          </div>
        </article>
      `;
    }).join("");
  }

  function openCourseDoc(courseId) {
    const { $, escapeHTML, pageContent, crumb } = getCtx();
    const course = coursesCache.find((item) => String(item.id) === String(courseId));
    if (!course) {
      render();
      return;
    }

    activeCourseId = course.id;
    if (crumb) crumb.textContent = `Formations / ${course.titre}`;
    const editable = canManageCourses();

    pageContent.innerHTML = `
      <div class="page-heading">
        <div>
          <button class="btn-ghost" type="button" id="backToCoursesBtn" style="margin-bottom:10px">← Retour aux formations</button>
          <div class="eyebrow">${escapeHTML(course.categorie || "DOCUMENT DE FORMATION")}</div>
          <h1 class="page-title" id="docHeadingTitle">${escapeHTML(course.titre)}</h1>
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <span id="docSaveStatus" style="font-size:11px;color:var(--muted)"></span>
          ${editable ? `<button class="btn-primary" type="button" id="saveCourseDocBtn">Enregistrer</button>` : `<div class="date-chip">LECTURE SEULE</div>`}
        </div>
      </div>

      ${editable ? `
        <section class="panel" style="margin-bottom:16px">
          <div class="panel-body" style="padding:14px 18px">
            <div class="form-grid" style="margin-bottom:12px">
              <div class="field">
                <label for="docTitleInput">Titre du document</label>
                <input id="docTitleInput" type="text" value="${escapeHTML(course.titre)}">
              </div>
              <div class="field">
                <label for="docCategoryInput">Catégorie</label>
                <input id="docCategoryInput" type="text" value="${escapeHTML(course.categorie || "")}">
              </div>
              <div class="field" style="grid-column:1 / -1">
                <label for="docSummaryInput">Résumé de la carte</label>
                <input id="docSummaryInput" type="text" value="${escapeHTML(course.resume || "")}">
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;padding-top:10px;border-top:1px solid var(--line)">
              <button class="btn-ghost" type="button" data-snippet="## Titre de section\n">H2</button>
              <button class="btn-ghost" type="button" data-snippet="### Sous-titre\n">H3</button>
              <button class="btn-ghost" type="button" data-snippet="**Texte en gras**">Gras</button>
              <button class="btn-ghost" type="button" data-snippet="- Point de liste\n">Liste</button>
              <button class="btn-ghost" type="button" data-snippet="\n---\n">Séparateur</button>
              <button class="btn-ghost" type="button" data-snippet="${new Date().toLocaleDateString("fr-FR")}">Date du jour</button>
            </div>
          </div>
        </section>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:16px;align-items:start">
          <section class="panel">
            <div class="panel-head">
              <h2>Éditeur (type Google Doc)</h2>
              <span>BROUILLON / RÉDACTION</span>
            </div>
            <div class="panel-body" style="padding:0">
              <textarea id="docEditorTextarea" style="width:100%;min-height:460px;padding:24px;border:0;background:#0b1420;color:#edf3fa;font-size:13px;line-height:1.7;resize:vertical;outline:none">${escapeHTML(course.contenu || "")}</textarea>
            </div>
          </section>

          <section class="panel">
            <div class="panel-head">
              <h2>Aperçu du document</h2>
              <span>RENDU EN DIRECT</span>
            </div>
            <div class="panel-body" id="docPreviewPane" style="min-height:460px;background:#0d1624;padding:24px">
              ${escapeMarkdownToHTML(course.contenu || "")}
            </div>
          </section>
        </div>
      ` : `
        <section class="panel">
          <div class="panel-head">
            <h2>Document de formation</h2>
            <span>${escapeHTML(course.categorie || "P.A.")}</span>
          </div>
          <div class="panel-body" style="padding:28px;background:#0d1624">
            ${escapeMarkdownToHTML(course.contenu || "")}
          </div>
        </section>
      `}
    `;

    $("backToCoursesBtn")?.addEventListener("click", render);

    if (editable) {
      $("docTitleInput")?.addEventListener("input", (e) => {
        if ($("docHeadingTitle")) $("docHeadingTitle").textContent = e.target.value || "Formation";
      });
      $("docEditorTextarea")?.addEventListener("input", syncLivePreview);

      document.querySelectorAll("[data-snippet]").forEach((btn) => {
        btn.addEventListener("click", () => insertSnippet(btn.getAttribute("data-snippet")));
      });

      $("saveCourseDocBtn")?.addEventListener("click", async () => {
        const titre = ($("docTitleInput")?.value || "").trim() || course.titre;
        const categorie = ($("docCategoryInput")?.value || "").trim() || "Formation P.A.";
        const resume = ($("docSummaryInput")?.value || "").trim();
        const contenu = $("docEditorTextarea")?.value ?? course.contenu;

        const updated = { ...course, titre, categorie, resume, contenu };
        coursesCache = coursesCache.map((item) => (String(item.id) === String(course.id) ? updated : item));

        const statusEl = $("docSaveStatus");
        if (statusEl) {
          statusEl.textContent = "Enregistrement…";
          statusEl.style.color = "var(--muted)";
        }

        const res = await persistCourse(updated);
        if (statusEl) {
          if (res.savedRemote) {
            statusEl.textContent = "Enregistré dans Supabase.";
            statusEl.style.color = "var(--green)";
          } else {
            statusEl.textContent = "Enregistré localement (table pa_formations absente ou RLS).";
            statusEl.style.color = "var(--gold)";
          }
        }
      });
    }
  }

  window.FormationModule = { render, openCourseDoc, getActiveCourseId: () => activeCourseId };
})();
