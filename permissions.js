(function () {
  const PERMISSION_KEYS = [
    "can_view_academy",
    "can_manage_members",
    "can_edit_permissions",
    "can_manage_courses",
    "can_edit_course_color",
    "can_add_eleve",
    "can_edit_eleve_tp",
    "can_edit_eleve_dates",
    "can_add_eleve_comment",
    "can_delete_eleve_comment",
    "can_delete_eleve_fiche",
    "can_archive_eleve",
    "can_view_effectif",
    "can_add_member",
    "can_edit_member_grade",
    "can_fire_member",
    "can_manage_exams",
    "can_generate_exam_codes",
    "can_delete_exam_sessions",
    "can_delete_exam_submissions",
    "can_add_exam_question",
    "can_delete_exam_question",
    "can_add_exam_choice",
    "can_delete_exam_choice",
    "can_edit_exam_question",
    "can_edit_exam_answer",
    "can_generate_exam_code",
    "can_delete_exam_session",
    "can_delete_exam_submission",
    "can_add_recrutement_candidat",
    "can_delete_recrutement_candidat",
    "can_edit_recrutement_points",
    "can_edit_recrutement_infos",
    "can_edit_recrutement_questions"
  ];

  const PERMISSION_LABELS = {
    can_view_academy: "Voir l'Académie",
    can_manage_members: "Gérer les membres",
    can_edit_permissions: "Modifier les permissions",
    can_manage_courses: "Gérer les formations",
    can_edit_course_color: "Modifier la couleur des cartes"
  };

  function getCtx() {
    return window.MDTApp || {};
  }

  function hasPermission(key) {
    const p = getCtx().currentPermissions || {};
    if (p.can_edit_permissions) return true;
    return Boolean(p[key]);
  }

  function canEditCourseColor() {
    const p = getCtx().currentPermissions || {};
    if (p.can_edit_permissions) return true;
    if (typeof p.can_edit_course_color === "boolean") {
      return p.can_edit_course_color;
    }
    return Boolean(p.can_manage_courses);
  }

  function normalizePermissionsRow(row = {}) {
    const normalized = { ...row };
    for (const key of PERMISSION_KEYS) {
      if (typeof normalized[key] !== "boolean") {
        normalized[key] = Boolean(normalized[key]);
      }
    }
    return normalized;
  }

  window.PermissionsModule = {
    PERMISSION_KEYS,
    PERMISSION_LABELS,
    hasPermission,
    canEditCourseColor,
    normalizePermissionsRow
  };
})();

formation_2
(function () {
  const DEFAULT_COURSES = [
    {
      id: "test_psychologique",
      titre: "Test Psychologique",
      categorie: "Évaluation initiale",
      cardColor: "",
      resume: "Évaluation de la stabilité émotionnelle, de la prise de décision et de la gestion du stress.",
      docUrl: "",
      contenu: "# Test Psychologique\n\n## Objectifs\n- Évaluer la maîtrise de soi en situation de pression.\n- Vérifier la capacité d'analyse et d'écoute active.\n\n## Déroulement\n1. Entretien individuel.\n2. Mises en situation verbales.\n3. Débriefing et avis de l'instructeur."
    },
    {
      id: "istc",
      titre: "I.S.T.C",
      categorie: "Fondamentaux",
      cardColor: "",
      resume: "Introduction et standardisation des techniques de commandement et de discipline.",
      docUrl: "",
      contenu: "# I.S.T.C\n\n## Points clés\n- Règles de tenue, de discipline et de chaîne de commandement.\n- Procédures de base de l'Académie.\n\n## Critères de validation\n- Respect des consignes et ponctualité."
    },
    {
      id: "radio_communication",
      titre: "Radio & Communication",
      categorie: "Opérations",
      cardColor: "",
      resume: "Codes radio, clarté des transmissions, priorité des messages et comptes rendus.",
      docUrl: "",
      contenu: "# Radio & Communication\n\n## Règles de transmission\n- Parler calmement, clairement et brièvement.\n- Annoncer l'indicatif, la position et la nature de l'intervention.\n\n## Exercices pratiques\n- Patrouille simulée avec trafic radio soutenu."
    },
    {
      id: "procedure",
      titre: "Procédure",
      categorie: "Cadre légal",
      cardColor: "",
      resume: "Contrôles d'identité, fouilles, interpellations, droits et rédaction des rapports.",
      docUrl: "",
      contenu: "# Procédure\n\n## Étapes d'intervention\n1. Sécurisation du périmètre.\n2. Prise de contact et notification du motif.\n3. Respect strict des droits de la personne.\n4. Traçabilité dans le rapport d'intervention."
    },
    {
      id: "intervention",
      titre: "Intervention",
      categorie: "Terrain",
      cardColor: "",
      resume: "Gestion des situations sensibles, placement des unités, périmètres et coordination.",
      docUrl: "",
      contenu: "# Intervention\n\n## Principes tactiques\n- Communication entre binômes et unités de soutien.\n- Adaptation de la posture au niveau de menace.\n- Sécurisation des civils et des blessés."
    },
    {
      id: "first_lincoln",
      titre: "First Lincoln",
      categorie: "Patrouille",
      cardColor: "",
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
  let activeRgbCardId = null;

  function getCtx() {
    return window.MDTApp || {};
  }

  function canManageCourses() {
    const p = getCtx().currentPermissions || {};
    return !!(p.can_manage_courses || p.can_edit_permissions);
  }

  function canEditCourseColor() {
    if (window.PermissionsModule && typeof window.PermissionsModule.canEditCourseColor === "function") {
      return Boolean(window.PermissionsModule.canEditCourseColor());
    }
    const p = getCtx().currentPermissions || {};
    if (p.can_edit_permissions) return true;
    if (typeof p.can_edit_course_color === "boolean") {
      return p.can_edit_course_color;
    }
    return canManageCourses();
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

  function clampByte(n) {
    const num = Math.round(Number(n));
    if (!Number.isFinite(num)) return 0;
    return Math.max(0, Math.min(255, num));
  }

  function rgbToHex(r, g, b) {
    const rr = clampByte(r).toString(16).padStart(2, "0");
    const gg = clampByte(g).toString(16).padStart(2, "0");
    const bb = clampByte(b).toString(16).padStart(2, "0");
    return `#${rr}${gg}${bb}`.toLowerCase();
  }

  function hexToRgb(hex) {
    const clean = sanitizeHexColor(hex);
    if (!clean) return { r: 96, g: 165, b: 250 };
    return {
      r: parseInt(clean.slice(1, 3), 16),
      g: parseInt(clean.slice(3, 5), 16),
      b: parseInt(clean.slice(5, 7), 16)
    };
  }

  function sanitizeHexColor(raw) {
    const val = String(raw || "").trim();
    if (/^#[0-9a-fA-F]{6}$/.test(val)) {
      return val.toLowerCase();
    }
    if (/^#[0-9a-fA-F]{3}$/.test(val)) {
      const r = val[1], g = val[2], b = val[3];
      return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
    }
    return "";
  }

  function hexToRgba(hex, alpha = 0.14) {
    const clean = sanitizeHexColor(hex);
    if (!clean) return `rgba(96, 165, 250, ${alpha})`;
    const { r, g, b } = hexToRgb(clean);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function getCourseCardTheme(course) {
    const base = getCategoryAccent(course?.categorie);
    const custom = sanitizeHexColor(course?.cardColor);
    if (!custom) return base;
    return {
      accent: custom,
      soft: hexToRgba(custom, 0.15),
      surfaceTint: hexToRgba(custom, 0.05),
      code: base.code
    };
  }

  function normalizeCourse(raw, idx = 0) {
    return {
      id: String(raw?.id ?? raw?.slug ?? raw?.titre ?? `course_${idx + 1}`),
      titre: String(raw?.titre || "Formation sans titre").trim(),
      categorie: String(raw?.categorie || "Formation P.A.").trim(),
      cardColor: sanitizeHexColor(raw?.cardColor ?? raw?.card_color ?? ""),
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
          cardColor: row.cardColor ?? row.card_color ?? localMatch?.cardColor ?? "",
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
      doc_url: normalized.docUrl || null,
      card_color: normalized.cardColor || null
    };

    const docOnlyPayload = {
      ...basePayload,
      doc_url: normalized.docUrl || null
    };

    let { error } = await supabaseClient
      .from("pa_formations")
      .upsert(fullPayload, { onConflict: "id" });

    if (error && /column|schema cache|doc_url|card_color/i.test(error.message || "")) {
      const retryDoc = await supabaseClient
        .from("pa_formations")
        .upsert(docOnlyPayload, { onConflict: "id" });
      if (retryDoc.error && /column|schema cache|doc_url/i.test(retryDoc.error.message || "")) {
        const retryBase = await supabaseClient
          .from("pa_formations")
          .upsert(basePayload, { onConflict: "id" });
        error = retryBase.error;
      } else {
        error = retryDoc.error;
      }
    }

    if (error) {
      const missingColorCol = /card_color/i.test(error.message || "");
      return {
        savedRemote: false,
        missingColorColumn: missingColorCol,
        error: missingColorCol
          ? "Colonne card_color absente dans Supabase (pa_formations)."
          : error.message
      };
    }
    return { savedRemote: true, missingColorColumn: false };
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

  function buildRgbTableHTML(prefix, rgb, hexValue, escapeHTML) {
    const channels = [
      { key: "r", label: "Rouge (R)", val: rgb.r, color: "#f87171", track: "linear-gradient(90deg, #1e1b1b, #ef4444)" },
      { key: "g", label: "Vert (G)", val: rgb.g, color: "#4ade80", track: "linear-gradient(90deg, #142218, #22c55e)" },
      { key: "b", label: "Bleu (B)", val: rgb.b, color: "#60a5fa", track: "linear-gradient(90deg, #161d2b, #3b82f6)" }
    ];

    const rows = channels.map((ch) => `
      <tr>
        <td style="padding:7px 8px;border-bottom:1px solid var(--line);font-size:12px;font-weight:700;color:${ch.color};white-space:nowrap">${ch.label}</td>
        <td style="padding:7px 8px;border-bottom:1px solid var(--line);width:100%">
          <input
            type="range"
            min="0"
            max="255"
            value="${ch.val}"
            data-rgb-channel="${ch.key}"
            data-rgb-group="${escapeHTML(prefix)}"
            style="width:100%;accent-color:${ch.color};background:${ch.track};border-radius:999px;cursor:pointer"
          >
        </td>
        <td style="padding:7px 6px;border-bottom:1px solid var(--line);white-space:nowrap">
          <input
            type="number"
            min="0"
            max="255"
            value="${ch.val}"
            data-rgb-num="${ch.key}"
            data-rgb-group="${escapeHTML(prefix)}"
            style="width:62px;padding:4px 6px;border-radius:6px;border:1px solid var(--line);background:var(--bg);color:var(--text);font-size:12px;text-align:center"
          >
        </td>
      </tr>
    `).join("");

    return `
      <div data-rgb-panel="${escapeHTML(prefix)}" style="padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--bg)">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap">
          <div style="display:flex;align-items:center;gap:8px">
            <span data-rgb-swatch="${escapeHTML(prefix)}" style="width:20px;height:20px;border-radius:6px;border:1px solid rgba(255,255,255,0.28);background:${escapeHTML(hexValue)};display:inline-block"></span>
            <span data-rgb-text="${escapeHTML(prefix)}" style="font-size:11.5px;font-weight:700;color:var(--text)">rgb(${rgb.r}, ${rgb.g}, ${rgb.b}) · ${escapeHTML(hexValue.toUpperCase())}</span>
          </div>
          <span style="font-size:10.5px;color:var(--muted)">0 – 255</span>
        </div>
        <table style="width:100%;border-collapse:collapse">
          <thead>
            <tr>
              <th style="text-align:left;padding:0 8px 6px;font-size:10.5px;color:var(--muted);text-transform:uppercase">Canal</th>
              <th style="text-align:left;padding:0 8px 6px;font-size:10.5px;color:var(--muted);text-transform:uppercase">Curseur</th>
              <th style="text-align:center;padding:0 6px 6px;font-size:10.5px;color:var(--muted);text-transform:uppercase">Valeur</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>
      </div>
    `;
  }

  function bindRgbTable(container, prefix, onLiveChange, onCommitChange) {
    if (!container) return;
    const panel = container.querySelector(`[data-rgb-panel="${CSS.escape(prefix)}"]`);
    if (!panel) return;

    const getCurrentRgb = () => ({
      r: clampByte(panel.querySelector(`[data-rgb-num="r"]`)?.value ?? 0),
      g: clampByte(panel.querySelector(`[data-rgb-num="g"]`)?.value ?? 0),
      b: clampByte(panel.querySelector(`[data-rgb-num="b"]`)?.value ?? 0)
    });

    const syncUi = (rgb, commit) => {
      const r = clampByte(rgb.r);
      const g = clampByte(rgb.g);
      const b = clampByte(rgb.b);
      const hex = rgbToHex(r, g, b);

      const rangeR = panel.querySelector(`[data-rgb-channel="r"]`);
      const rangeG = panel.querySelector(`[data-rgb-channel="g"]`);
      const rangeB = panel.querySelector(`[data-rgb-channel="b"]`);
      const numR = panel.querySelector(`[data-rgb-num="r"]`);
      const numG = panel.querySelector(`[data-rgb-num="g"]`);
      const numB = panel.querySelector(`[data-rgb-num="b"]`);

      if (rangeR) rangeR.value = String(r);
      if (rangeG) rangeG.value = String(g);
      if (rangeB) rangeB.value = String(b);
      if (numR) numR.value = String(r);
      if (numG) numG.value = String(g);
      if (numB) numB.value = String(b);

      const swatch = panel.querySelector(`[data-rgb-swatch="${CSS.escape(prefix)}"]`);
      const label = panel.querySelector(`[data-rgb-text="${CSS.escape(prefix)}"]`);
      if (swatch) swatch.style.background = hex;
      if (label) label.textContent = `rgb(${r}, ${g}, ${b}) · ${hex.toUpperCase()}`;

      if (typeof onLiveChange === "function") {
        onLiveChange(hex, { r, g, b });
      }
      if (commit && typeof onCommitChange === "function") {
        onCommitChange(hex, { r, g, b });
      }
    };

    ["r", "g", "b"].forEach((ch) => {
      const rangeEl = panel.querySelector(`[data-rgb-channel="${ch}"]`);
      const numEl = panel.querySelector(`[data-rgb-num="${ch}"]`);

      rangeEl?.addEventListener("input", (e) => {
        e.stopPropagation();
        const current = getCurrentRgb();
        current[ch] = clampByte(e.target.value);
        syncUi(current, false);
      });

      rangeEl?.addEventListener("change", (e) => {
        e.stopPropagation();
        const current = getCurrentRgb();
        current[ch] = clampByte(e.target.value);
        syncUi(current, true);
      });

      numEl?.addEventListener("input", (e) => {
        e.stopPropagation();
        const current = getCurrentRgb();
        current[ch] = clampByte(e.target.value);
        syncUi(current, false);
      });

      numEl?.addEventListener("change", (e) => {
        e.stopPropagation();
        const current = getCurrentRgb();
        current[ch] = clampByte(e.target.value);
        syncUi(current, true);
      });
    });

    return {
      setHex(hex, commit = false) {
        syncUi(hexToRgb(hex), commit);
      }
    };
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
              <div class="field" style="grid-column:1 / -1">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px">
                  <label style="margin:0">Couleur RGB de la carte</label>
                  <button class="btn-ghost" type="button" id="resetNewCourseColorBtn" style="padding:5px 10px;font-size:11.5px">Auto</button>
                </div>
                <div id="newCourseRgbHost">
                  ${buildRgbTableHTML("new_course_rgb", { r: 96, g: 165, b: 250 }, "#60a5fa", escapeHTML)}
                </div>
              </div>
              <div class="field" style="grid-column:1 / -1">
                <label for="newCourseDocUrl">Lien Google Doc (GDOC)</label>
                <input id="newCourseDocUrl" type="url" placeholder="https://docs.google.com/document/d/...">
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
      let newCourseHex = "";
      const newRgbCtrl = bindRgbTable($("newCourseRgbHost"), "new_course_rgb", (hex) => {
        newCourseHex = hex;
      });

      $("createCourseBtn")?.addEventListener("click", () => {
        $("newCourseModal")?.classList.toggle("hidden");
        $("newCourseTitle")?.focus();
      });
      $("resetNewCourseColorBtn")?.addEventListener("click", () => {
        newCourseHex = "";
        const def = getCategoryAccent($("newCourseCategory")?.value || "");
        newRgbCtrl?.setHex(def.accent, false);
      });
      $("cancelNewCourseBtn")?.addEventListener("click", () => {
        $("newCourseModal")?.classList.add("hidden");
      });
      $("newCourseForm")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const titre = $("newCourseTitle").value.trim();
        if (!titre) return;
        const categorie = $("newCourseCategory").value.trim() || "Formation P.A.";
        const cardColor = sanitizeHexColor(newCourseHex);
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
          cardColor,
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

  function applyCardVisualTheme(articleEl, hexColor, category) {
    if (!articleEl) return;
    const base = getCategoryAccent(category);
    const clean = sanitizeHexColor(hexColor);
    const accent = clean || base.accent;
    const soft = clean ? hexToRgba(clean, 0.15) : base.soft;
    const tint = clean ? hexToRgba(clean, 0.05) : "rgba(255,255,255,0.02)";

    articleEl.style.borderTop = `3px solid ${accent}`;
    articleEl.style.background = `linear-gradient(180deg, ${tint}, var(--panel) 95px)`;

    const headEl = articleEl.querySelector("[data-card-head]");
    if (headEl) headEl.style.background = soft;

    const tagEl = articleEl.querySelector("[data-card-tag]");
    if (tagEl) {
      tagEl.style.borderColor = accent;
      tagEl.style.color = accent;
    }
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

    const editable = canManageCourses();
    const canColor = canEditCourseColor();

    grid.innerHTML = filtered.map((c) => {
      const style = getCourseCardTheme(c);
      const hasDoc = Boolean(c.docUrl);
      const isRgbOpen = canColor && String(activeRgbCardId) === String(c.id);
      const docBadge = hasDoc
        ? `<span style="display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:600;background:rgba(52,211,153,0.14);color:#6ee7b7;border:1px solid rgba(52,211,153,0.35)">GDOC lié</span>`
        : `<span style="display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:600;background:rgba(148,163,184,0.12);color:var(--muted);border:1px solid var(--line)">GDOC à ajouter</span>`;

      const rgbSection = canColor ? `
        <div style="margin-top:12px;padding-top:10px;border-top:1px dashed var(--line)">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
            <button
              type="button"
              class="btn-ghost"
              data-toggle-rgb="${escapeHTML(c.id)}"
              style="padding:5px 10px;font-size:11.5px;display:inline-flex;align-items:center;gap:6px"
            >
              <span style="width:11px;height:11px;border-radius:50%;background:${escapeHTML(style.accent)};border:1px solid rgba(255,255,255,0.35);display:inline-block"></span>
              <span>${isRgbOpen ? "Fermer RGB" : "Modifier RGB"}</span>
            </button>
            ${c.cardColor ? `<button type="button" data-clear-color="${escapeHTML(c.id)}" style="font-size:11px;padding:3px 8px;border-radius:6px;border:1px solid var(--line);background:var(--bg);color:var(--muted);cursor:pointer">Auto</button>` : ""}
          </div>
          <div data-rgb-drawer="${escapeHTML(c.id)}" style="margin-top:10px;display:${isRgbOpen ? "block" : "none"}">
            ${buildRgbTableHTML(`card_rgb_${c.id}`, hexToRgb(style.accent), style.accent, escapeHTML)}
          </div>
        </div>
      ` : "";

      return `
        <article
          class="panel"
          data-course-card="${escapeHTML(c.id)}"
          style="display:flex;flex-direction:column;justify-content:space-between;border-top:3px solid ${style.accent};border-radius:12px;overflow:hidden;background:linear-gradient(180deg, ${style.surfaceTint || "rgba(255,255,255,0.02)"}, var(--panel) 95px);transition:transform 0.15s ease,border-color 0.15s ease"
        >
          <div>
            <div class="panel-head" data-card-head style="background:${style.soft};border-bottom:1px solid var(--line)">
              <span class="grade-tag" data-card-tag style="border-color:${style.accent};color:${style.accent}">${escapeHTML(c.categorie || "Formation P.A.")}</span>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                ${docBadge}
                <span style="font-size:11px;opacity:0.75">${escapeHTML(style.code)}</span>
              </div>
            </div>
            <div class="panel-body" style="padding:18px">
              <h3 style="font-size:17px;font-weight:800;color:#f8fafc;margin-bottom:8px;letter-spacing:-0.015em;word-break:break-word">${escapeHTML(c.titre)}</h3>
              <p style="font-size:12.5px;color:var(--muted);line-height:1.6;margin-bottom:10px">${escapeHTML(c.resume || "Document de formation et ressources associées.")}</p>
              ${hasDoc ? `
                <div style="padding:9px 11px;border-radius:8px;background:var(--bg);border:1px solid var(--line);font-size:11.5px;color:#93c5fd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
                  Google Doc : ${escapeHTML(c.docUrl)}
                </div>
              ` : ""}
              ${rgbSection}
            </div>
          </div>
          <div style="padding:12px 18px;border-top:1px solid var(--line);display:flex;gap:8px;justify-content:space-between;align-items:center;flex-wrap:wrap;background:rgba(0,0,0,0.14)">
            <button class="btn-ghost" type="button" onclick="window.FormationModule.openCourseDoc('${escapeHTML(c.id)}')">Fiche &amp; lien</button>
            ${hasDoc
              ? `<a class="btn-primary" href="${escapeHTML(c.docUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-flex;align-items:center;gap:6px">Ouvrir le GDOC ↗</a>`
              : `<button class="btn-primary" type="button" onclick="window.FormationModule.openCourseDoc('${escapeHTML(c.id)}')">${editable ? "+ Ajouter le lien GDOC" : "Voir la fiche"}</button>`
            }
          </div>
        </article>
      `;
    }).join("");

    if (canColor) {
      grid.querySelectorAll("[data-toggle-rgb]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const cid = btn.getAttribute("data-toggle-rgb");
          activeRgbCardId = String(activeRgbCardId) === String(cid) ? null : cid;
          renderCards();
        });
      });

      grid.querySelectorAll("[data-clear-color]").forEach((btn) => {
        btn.addEventListener("click", async (e) => {
          e.stopPropagation();
          const cid = btn.getAttribute("data-clear-color");
          const target = coursesCache.find((item) => String(item.id) === String(cid));
          if (!target) return;
          const updated = normalizeCourse({ ...target, cardColor: "" });
          renderCards();
          await persistCourse(updated);
        });
      });

      grid.querySelectorAll("[data-rgb-drawer]").forEach((drawer) => {
        const cid = drawer.getAttribute("data-rgb-drawer");
        const target = coursesCache.find((item) => String(item.id) === String(cid));
        if (!target) return;
        const cardEl = grid.querySelector(`[data-course-card="${CSS.escape(cid)}"]`);

        bindRgbTable(
          drawer,
          `card_rgb_${cid}`,
          (hex) => {
            applyCardVisualTheme(cardEl, hex, target.categorie);
          },
          async (hex) => {
            const updated = normalizeCourse({ ...target, cardColor: hex });
            coursesCache = coursesCache.map((item) =>
              String(item.id) === String(updated.id) ? updated : item
            );
            saveLocalCourses(coursesCache);
            await persistCourse(updated);
          }
        );
      });
    }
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
    const style = getCourseCardTheme(course);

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
              ${canEditCourseColor() ? `
              <div class="field" style="grid-column:1 / -1">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px">
                  <label style="margin:0">Couleur RGB de la carte</label>
                  <button class="btn-ghost" type="button" id="clearDocColorBtn" style="padding:5px 10px;font-size:11.5px">Auto (catégorie)</button>
                </div>
                <div id="docRgbHost">
                  ${buildRgbTableHTML("doc_rgb", hexToRgb(style.accent), style.accent, escapeHTML)}
                </div>
              </div>` : ""}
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
      let docSelectedHex = sanitizeHexColor(course.cardColor);
      const docRgbCtrl = bindRgbTable($("docRgbHost"), "doc_rgb", (hex) => {
        docSelectedHex = hex;
      });

      $("docTitleInput")?.addEventListener("input", (e) => {
        if ($("docHeadingTitle")) $("docHeadingTitle").textContent = e.target.value || "Formation";
      });
      $("clearDocColorBtn")?.addEventListener("click", () => {
        docSelectedHex = "";
        const autoStyle = getCategoryAccent($("docCategoryInput")?.value || course.categorie);
        docRgbCtrl?.setHex(autoStyle.accent, false);
      });
      $("docEditorTextarea")?.addEventListener("input", syncLivePreview);

      document.querySelectorAll("[data-snippet]").forEach((btn) => {
        btn.addEventListener("click", () => insertSnippet(btn.getAttribute("data-snippet")));
      });

      $("saveCourseDocBtn")?.addEventListener("click", async () => {
        const titre = ($("docTitleInput")?.value || "").trim() || course.titre;
        const categorie = ($("docCategoryInput")?.value || "").trim() || "Formation P.A.";
        const cardColor = sanitizeHexColor(docSelectedHex);
        const docUrl = sanitizeUrl($("docUrlInput")?.value || "");
        const resume = ($("docSummaryInput")?.value || "").trim();
        const contenu = $("docEditorTextarea")?.value ?? course.contenu;

        const updated = normalizeCourse({ ...course, titre, categorie, cardColor, docUrl, resume, contenu });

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
