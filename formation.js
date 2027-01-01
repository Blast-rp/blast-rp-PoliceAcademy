(function () {
  const DEFAULT_COURSES = [
    {
      id: "test_psychologique",
      titre: "Test Psychologique",
      categorie: "Évaluation initiale",
      resume: "Évaluation de la stabilité émotionnelle, de la prise de décision et de la gestion du stress.",
      docUrl: "",
      contenu: "# Test Psychologique\n\n## Objectifs\n- Évaluer la maîtrise de soi en situation de pression.\n- Vérifier la capacité d'analyse et d'écoute active.\n\n## Déroulement\n1. Entretien individuel.\n2. Mises en situation verbales.\n3. Débriefing et avis de l'instructeur."
    },
    {
      id: "istc",
      titre: "I.S.T.C",
      categorie: "Fondamentaux",
      resume: "Introduction et standardisation des techniques de commandement et de discipline.",
      docUrl: "",
      contenu: "# I.S.T.C\n\n## Points clés\n- Règles de tenue, de discipline et de chaîne de commandement.\n- Procédures de base de l'Académie.\n\n## Critères de validation\n- Respect des consignes et ponctualité."
    },
    {
      id: "radio_communication",
      titre: "Radio & Communication",
      categorie: "Opérations",
      resume: "Codes radio, clarté des transmissions, priorité des messages et comptes rendus.",
      docUrl: "",
      contenu: "# Radio & Communication\n\n## Règles de transmission\n- Parler calmement, clairement et brièvement.\n- Annoncer l'indicatif, la position et la nature de l'intervention.\n\n## Exercices pratiques\n- Patrouille simulée avec trafic radio soutenu."
    },
    {
      id: "procedure",
      titre: "Procédure",
      categorie: "Cadre légal",
      resume: "Contrôles d'identité, fouilles, interpellations, droits et rédaction des rapports.",
      docUrl: "",
      contenu: "# Procédure\n\n## Étapes d'intervention\n1. Sécurisation du périmètre.\n2. Prise de contact et notification du motif.\n3. Respect strict des droits de la personne.\n4. Traçabilité dans le rapport d'intervention."
    },
    {
      id: "intervention",
      titre: "Intervention",
      categorie: "Terrain",
      resume: "Gestion des situations sensibles, placement des unités, périmètres et coordination.",
      docUrl: "",
      contenu: "# Intervention\n\n## Principes tactiques\n- Communication entre binômes et unités de soutien.\n- Adaptation de la posture au niveau de menace.\n- Sécurisation des civils et des blessés."
    },
    {
      id: "first_lincoln",
      titre: "First Lincoln",
      categorie: "Patrouille",
      resume: "Première patrouille encadrée en unité standard : conduite, observation et application.",
      docUrl: "",
      contenu: "# First Lincoln\n\n## Objectif de la patrouille\n- Appliquer l'ensemble des modules précédents en conditions réelles.\n\n## Évaluation finale\n- Autonomie opérationnelle, rigueur et esprit d'équipe."
    }
  ];

  const LOCAL_STORAGE_KEY = "mdt_pa_formations_doc_v2";
  let coursesCache = [];
  let activeCourseId = null;
  let searchQuery = "";
  let categoryFilter = "ALL";

  function getCtx() {
    return window.MDTApp || {};
  }

  function canManageCourses() {
    const p = getCtx().currentPermissions || {};
    return !!(p.can_manage_courses || p.can_edit_permissions);
  }

  function sanitizeUrl(raw) {
    const val = String(raw || "").trim();
    if (!val) return "";
    try {
      const parsed = new URL(val);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.toString();
      }
      return "";
    } catch (_) {
      return "";
    }
  }

  function normalizeCourse(raw, idx = 0) {
    return {
      id: String(raw?.id ?? raw?.slug ?? raw?.titre ?? `course_${idx + 1}`),
      titre: String(raw?.titre || "Formation sans titre").trim(),
      categorie: String(raw?.categorie || "Formation P.A.").trim(),
      resume: String(raw?.resume || "").trim(),
      docUrl: sanitizeUrl(raw?.docUrl ?? raw?.doc_url ?? raw?.goc_url ?? raw?.goc ?? ""),
      contenu: String(raw?.contenu ?? ""),
      ordre: Number.isFinite(Number(raw?.ordre)) ? Number(raw.ordre) : idx + 1,
      updated_at: raw?.updated_at || null
    };
  }

  function loadLocalCourses() {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (!raw) return DEFAULT_COURSES.map((c, i) => normalizeCourse(c, i));
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length
        ? parsed.map((c, i) => normalizeCourse(c, i))
        : DEFAULT_COURSES.map((c, i) => normalizeCourse(c, i));
    } catch (_) {
      return DEFAULT_COURSES.map((c, i) => normalizeCourse(c, i));
    }
  }

  function saveLocalCourses(list) {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  async function fetchCourses() {
    const { supabaseClient } = getCtx();
    const localList = loadLocalCourses();
    if (!supabaseClient) return localList;

    const { data, error } = await supabaseClient
      .from("pa_formations")
      .select("*")
      .order("ordre", { ascending: true })
      .order("titre", { ascending: true });

    if (error || !Array.isArray(data) || !data.length) {
      return localList;
    }

    const localById = new Map(localList.map((item) => [String(item.id), item]));
    const mapped = data.map((row, idx) => {
      const id = String(row.id ?? row.slug ?? row.titre ?? idx);
      const localMatch = localById.get(id);
      return normalizeCourse(
        {
          ...row,
          id,
          docUrl: row.docUrl ?? row.doc_url ?? row.goc_url ?? row.goc ?? localMatch?.docUrl ?? ""
        },
        idx
      );
    });

    saveLocalCourses(mapped);
    return mapped;
  }

  async function persistCourse(course) {
    const { supabaseClient } = getCtx();
    const normalized = normalizeCourse(course);
    coursesCache = coursesCache.map((item) =>
      String(item.id) === String(normalized.id) ? normalized : item
    );
    saveLocalCourses(coursesCache);

    if (!supabaseClient) return { savedRemote: false };

    const basePayload = {
      id: normalized.id,
      titre: normalized.titre,
      categorie: normalized.categorie,
      resume: normalized.resume,
      contenu: normalized.contenu,
      updated_at: new Date().toISOString()
    };

    const fullPayload = {
      ...basePayload,
      doc_url: normalized.docUrl || null
    };

    let { error } = await supabaseClient
      .from("pa_formations")
      .upsert(fullPayload, { onConflict: "id" });

    if (error && /column|schema cache|doc_url/i.test(error.message || "")) {
      const retry = await supabaseClient
        .from("pa_formations")
        .upsert(basePayload, { onConflict: "id" });
      error = retry.error;
    }

    if (error) {
      return { savedRemote: false, error: error.message };
    }
    return { savedRemote: true };
  }

  function getCategoryAccent(category) {
    const cat = String(category || "").toLowerCase();
    if (cat.includes("éval") || cat.includes("eval") || cat.includes("psy")) {
      return { accent: "#38bdf8", soft: "rgba(56, 189, 248, 0.14)", code: "PSY-01" };
    }
    if (cat.includes("fond") || cat.includes("istc")) {
      return { accent: "#818cf8", soft: "rgba(129, 140, 248, 0.14)", code: "FND-02" };
    }
    if (cat.includes("op") || cat.includes("radio")) {
      return { accent: "#2dd4bf", soft: "rgba(45, 212, 191, 0.14)", code: "COM-03" };
    }
    if (cat.includes("légal") || cat.includes("legal") || cat.includes("proc")) {
      return { accent: "#fbbf24", soft: "rgba(251, 191, 36, 0.14)", code: "LEG-04" };
    }
    if (cat.includes("terrain") || cat.includes("interv")) {
      return { accent: "#f87171", soft: "rgba(248, 113, 113, 0.14)", code: "TAC-05" };
    }
    if (cat.includes("patrouille") || cat.includes("lincoln")) {
      return { accent: "#34d399", soft: "rgba(52, 211, 153, 0.14)", code: "PAT-06" };
    }
    return { accent: "#60a5fa", soft: "rgba(96, 165, 250, 0.14)", code: "MOD-PA" };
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
      s = s.replace(/`([^`]+)`/g, "<code style=\"padding:2px 6px;border-radius:5px;background:rgba(56,189,248,0.12);color:#7dd3fc\">$1</code>");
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
        html.push("<hr style=\"border:0;border-top:1px solid rgba(148,163,184,0.18);margin:18px 0\">");
        continue;
      }
      if (trimmed.startsWith("# ")) {
        closeList();
        html.push(`<h1 style="font-size:21px;font-weight:800;letter-spacing:-0.02em;margin:14px 0 10px;color:#f8fafc;word-break:break-word">${formatInline(trimmed.slice(2))}</h1>`);
        continue;
      }
      if (trimmed.startsWith("## ")) {
        closeList();
        html.push(`<h2 style="font-size:15.5px;font-weight:700;margin:16px 0 8px;color:#93c5fd;word-break:break-word">${formatInline(trimmed.slice(3))}</h2>`);
        continue;
      }
      if (trimmed.startsWith("### ")) {
        closeList();
        html.push(`<h3 style="font-size:13.5px;font-weight:700;margin:12px 0 6px;color:#e2e8f0;word-break:break-word">${formatInline(trimmed.slice(4))}</h3>`);
        continue;
      }
      if (/^[-*]\s+/.test(trimmed)) {
        if (!inList) {
          html.push("<ul style=\"margin:8px 0 14px 20px;display:grid;gap:6px;color:#e2e8f0\">");
          inList = true;
        }
        html.push(`<li style="word-break:break-word">${formatInline(trimmed.replace(/^[-*]\s+/, ""))}</li>`);
        continue;
      }
      if (/^\d+\.\s+/.test(trimmed)) {
        closeList();
        html.push(`<div style="margin:7px 0;padding-left:10px;border-left:2px solid rgba(96,165,250,0.35);color:#e2e8f0;word-break:break-word">${formatInline(trimmed)}</div>`);
        continue;
      }
      closeList();
      html.push(`<p style="margin:8px 0;line-height:1.68;color:#cbd5e1;word-break:break-word">${formatInline(trimmed)}</p>`);
    }

    closeList();
    return html.join("") || `<div class="empty">Document vide. Passez en mode Édition pour rédiger la formation ou renseignez le lien Google Doc.</div>`;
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
    const { $, pageContent, crumb, escapeHTML } = getCtx();
    if (crumb) crumb.textContent = "Formations";
    activeCourseId = null;

    pageContent.innerHTML = `
      <div class="page-heading" style="border-bottom:1px solid var(--line);padding-bottom:18px;margin-bottom:20px">
        <div>
          <div class="eyebrow" style="letter-spacing:0.12em;text-transform:uppercase">Académie · Référentiel &amp; Docs</div>
          <h1 class="page-title" style="font-size:26px;font-weight:850;letter-spacing:-0.025em">Formations</h1>
          <p class="page-desc">Accédez directement aux documents de formation (Google Doc) ou ouvrez la fiche complète de chaque module.</p>
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          ${canManageCourses() ? `<button class="btn-primary" type="button" id="createCourseBtn">+ Nouvelle formation</button>` : ""}
          <div class="date-chip" id="coursesCountChip">CHARGEMENT…</div>
        </div>
      </div>

      <div id="newCourseModal" class="panel hidden" style="margin-bottom:20px;border-left:4px solid var(--blue)">
        <div class="panel-head">
          <h2>Créer une carte de formation</h2>
          <span>NOUVEAU MODULE</span>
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
              <div class="field">
                <label for="newCourseDocUrl">Lien Google Doc (GDOC)</label>
                <input id="newCourseDocUrl" type="url" placeholder="https://docs.google.com/document/d/...">
              </div>
              <div class="field">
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

      <div class="panel" style="margin-bottom:20px;background:linear-gradient(180deg, rgba(255,255,255,0.02), rgba(255,255,255,0.0))">
        <div class="panel-body" style="padding:14px 18px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:space-between">
          <input
            type="search"
            id="courseSearchInput"
            value="${escapeHTML(searchQuery)}"
            placeholder="Rechercher une formation, un thème ou un mot-clé…"
            style="flex:1 1 200px;min-width:0;padding:9px 12px;border-radius:var(--radius-sm);border:1px solid var(--line);background:var(--bg);color:var(--text)"
          >
          <div id="courseCategoryPills" style="display:flex;gap:6px;flex-wrap:wrap"></div>
        </div>
      </div>

      <div id="coursesGrid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr));gap:18px">
        <div class="panel"><div class="panel-body"><div class="empty">Chargement des formations…</div></div></div>
      </div>
    `;

    coursesCache = await fetchCourses();
    if ($("coursesCountChip")) {
      $("coursesCountChip").textContent = `${coursesCache.length} MODULE(S)`;
    }

    renderCategoryPills();
    renderCards();

    $("courseSearchInput")?.addEventListener("input", (e) => {
      searchQuery = e.target.value || "";
      renderCards();
    });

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
        const docUrl = sanitizeUrl($("newCourseDocUrl")?.value || "");
        const resume = $("newCourseSummary").value.trim() || "Document de formation de l'Académie.";
        const id = titre
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_|_$/g, "") + "_" + Date.now().toString().slice(-4);

        const newCourse = normalizeCourse({
          id,
          titre,
          categorie,
          resume,
          docUrl,
          contenu: `# ${titre}\n\n## Objectifs\n- \n\n## Déroulement\n- `
        });
        coursesCache.push(newCourse);
        await persistCourse(newCourse);
        openCourseDoc(newCourse.id);
      });
    }
  }

  function renderCategoryPills() {
    const { $, escapeHTML } = getCtx();
    const host = $("courseCategoryPills");
    if (!host) return;

    const categories = ["ALL", ...new Set(coursesCache.map((c) => c.categorie || "Formation P.A."))];
    host.innerHTML = categories.map((cat) => {
      const active = categoryFilter === cat;
      const label = cat === "ALL" ? "Toutes" : cat;
      return `
        <button
          type="button"
          class="${active ? "btn-primary" : "btn-ghost"}"
          data-cat-filter="${escapeHTML(cat)}"
          style="padding:6px 11px;font-size:12px"
        >${escapeHTML(label)}</button>
      `;
    }).join("");

    host.querySelectorAll("[data-cat-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        categoryFilter = btn.getAttribute("data-cat-filter") || "ALL";
        renderCategoryPills();
        renderCards();
      });
    });
  }

  function renderCards() {
    const { $, escapeHTML } = getCtx();
    const grid = $("coursesGrid");
    if (!grid) return;

    const q = searchQuery.trim().toLowerCase();
    const filtered = coursesCache.filter((c) => {
      const matchesCat = categoryFilter === "ALL" || (c.categorie || "Formation P.A.") === categoryFilter;
      const matchesText = !q
        || String(c.titre || "").toLowerCase().includes(q)
        || String(c.categorie || "").toLowerCase().includes(q)
        || String(c.resume || "").toLowerCase().includes(q);
      return matchesCat && matchesText;
    });

    if (!filtered.length) {
      grid.innerHTML = `<div class="panel" style="grid-column:1 / -1"><div class="panel-body"><div class="empty">Aucune formation ne correspond aux critères sélectionnés.</div></div></div>`;
      return;
    }

    grid.innerHTML = filtered.map((c) => {
      const style = getCategoryAccent(c.categorie);
      const hasDoc = Boolean(c.docUrl);
      const docBadge = hasDoc
        ? `<span style="display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:600;background:rgba(52,211,153,0.14);color:#6ee7b7;border:1px solid rgba(52,211,153,0.35)">GDOC lié</span>`
        : `<span style="display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:600;background:rgba(148,163,184,0.12);color:var(--muted);border:1px solid var(--line)">GDOC à ajouter</span>`;

      return `
        <article
          class="panel"
          style="display:flex;flex-direction:column;justify-content:space-between;border-top:3px solid ${style.accent};border-radius:12px;overflow:hidden;transition:transform 0.15s ease,border-color 0.15s ease"
        >
          <div>
            <div class="panel-head" style="background:${style.soft};border-bottom:1px solid var(--line)">
              <span class="grade-tag" style="border-color:${style.accent};color:${style.accent}">${escapeHTML(c.categorie || "Formation P.A.")}</span>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                ${docBadge}
                <span style="font-size:11px;opacity:0.75">${escapeHTML(style.code)}</span>
              </div>
            </div>
            <div class="panel-body" style="padding:18px">
              <h3 style="font-size:17px;font-weight:800;color:#f8fafc;margin-bottom:8px;letter-spacing:-0.015em;word-break:break-word">${escapeHTML(c.titre)}</h3>
              <p style="font-size:12.5px;color:var(--muted);line-height:1.6;margin-bottom:14px">${escapeHTML(c.resume || "Document de formation et ressources associées.")}</p>
              ${hasDoc ? `
                <div style="padding:9px 11px;border-radius:8px;background:var(--bg);border:1px solid var(--line);font-size:11.5px;color:#93c5fd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
                  Google Doc : ${escapeHTML(c.docUrl)}
                </div>
              ` : ""}
            </div>
          </div>
          <div style="padding:12px 18px;border-top:1px solid var(--line);display:flex;gap:8px;justify-content:space-between;align-items:center;flex-wrap:wrap;background:rgba(0,0,0,0.14)">
            <button class="btn-ghost" type="button" onclick="window.FormationModule.openCourseDoc('${escapeHTML(c.id)}')">Fiche &amp; lien</button>
            ${hasDoc
              ? `<a class="btn-primary" href="${escapeHTML(c.docUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-flex;align-items:center;gap:6px">Ouvrir le GDOC ↗</a>`
              : `<button class="btn-primary" type="button" onclick="window.FormationModule.openCourseDoc('${escapeHTML(c.id)}')">${canManageCourses() ? "+ Ajouter le lien GDOC" : "Voir la fiche"}</button>`
            }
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
    const style = getCategoryAccent(course.categorie);

    pageContent.innerHTML = `
      <div class="page-heading" style="border-bottom:1px solid var(--line);padding-bottom:18px;margin-bottom:20px">
        <div>
          <button class="btn-ghost" type="button" id="backToCoursesBtn" style="margin-bottom:10px">← Retour aux formations</button>
          <div class="eyebrow" style="color:${style.accent}">${escapeHTML(course.categorie || "DOCUMENT DE FORMATION")}</div>
          <h1 class="page-title" id="docHeadingTitle" style="font-size:25px;font-weight:850">${escapeHTML(course.titre)}</h1>
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <span id="docSaveStatus" style="font-size:12px;color:var(--muted)"></span>
          ${course.docUrl
            ? `<a class="btn-primary" id="directGocLink" href="${escapeHTML(course.docUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">Ouvrir le Google Doc (GDOC) ↗</a>`
            : ""
          }
          ${editable ? `<button class="btn-ghost" type="button" id="saveCourseDocBtn">Enregistrer</button>` : `<div class="date-chip">LECTURE SEULE</div>`}
        </div>
      </div>

      ${editable ? `
        <section class="panel" style="margin-bottom:18px;border-left:4px solid ${style.accent}">
          <div class="panel-head">
            <h2>Lien Google Doc (GOC) &amp; métadonnées de la carte</h2>
            <span>PARAMÈTRES</span>
          </div>
          <div class="panel-body" style="padding:16px 18px">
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
                <label for="docUrlInput">Lien Google Doc (GDOC)</label>
                <input id="docUrlInput" type="url" value="${escapeHTML(course.docUrl || "")}" placeholder="https://docs.google.com/document/d/...">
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

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:16px;align-items:start">
          <section class="panel">
            <div class="panel-head">
              <h2>Notes / Contenu de secours</h2>
              <span>ÉDITION</span>
            </div>
            <div class="panel-body" style="padding:0">
              <textarea id="docEditorTextarea" style="width:100%;min-height:360px;padding:18px;border:0;background:var(--bg);color:var(--text);font-size:13px;line-height:1.7;resize:vertical;outline:none">${escapeHTML(course.contenu || "")}</textarea>
            </div>
          </section>

          <section class="panel">
            <div class="panel-head">
              <h2>Aperçu</h2>
              <span>RENDU EN DIRECT</span>
            </div>
            <div class="panel-body" id="docPreviewPane" style="min-height:360px;background:var(--bg);padding:18px">
              ${escapeMarkdownToHTML(course.contenu || "")}
            </div>
          </section>
        </div>
      ` : `
        <section class="panel" style="border-top:3px solid ${style.accent}">
          <div class="panel-head">
            <h2>Présentation &amp; ressources</h2>
            <span>${escapeHTML(course.categorie || "Formation")}</span>
          </div>
          <div class="panel-body" style="padding:20px;background:var(--bg)">
            ${course.docUrl
              ? `<div style="margin-bottom:20px;padding:14px 16px;border-radius:10px;border:1px solid var(--line);background:var(--surface);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
                  <div style="min-width:0;flex:1 1 200px">
                    <div style="font-size:12px;color:var(--muted)">Document Google Doc officiel</div>
                    <div style="font-size:13px;color:#93c5fd;word-break:break-all">${escapeHTML(course.docUrl)}</div>
                  </div>
                  <a class="btn-primary" href="${escapeHTML(course.docUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">Ouvrir le GDOC ↗</a>
                </div>`
              : ""
            }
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
        const docUrl = sanitizeUrl($("docUrlInput")?.value || "");
        const resume = ($("docSummaryInput")?.value || "").trim();
        const contenu = $("docEditorTextarea")?.value ?? course.contenu;

        const updated = normalizeCourse({ ...course, titre, categorie, docUrl, resume, contenu });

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
            statusEl.textContent = "Enregistré localement.";
            statusEl.style.color = "var(--gold)";
          }
        }
      });
    }
  }

  window.FormationModule = { render, openCourseDoc, getActiveCourseId: () => activeCourseId };
})();
