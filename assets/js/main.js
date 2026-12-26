/* IMGC companion site: "Unlearning, audited."
   Plain ES5, served as static files from GitHub Pages. GSAP (vendored in
   assets/vendor) drives the headline splits and the scroll-linked stress
   charts; every motion has a static fallback and honours reduced motion.
   Data comes from data/studies.js, data/surveys.js and data/paper.js. */
(function () {
  "use strict";

  var STUDIES = window.STUDIES || [];
  var SV = window.SURVEYS || { surveys: [], criteria: [], groups: [], fullCounts: [] };
  var P = window.PAPER || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
  function icon(name) { return '<svg aria-hidden="true"><use href="#i-' + name + '"/></svg>'; }
  function paras(list) { return (list || []).map(function (t) { return "<p>" + esc(t) + "</p>"; }).join(""); }
  var REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var HAS_IO = "IntersectionObserver" in window;
  var G = window.gsap, ST = window.ScrollTrigger, SPLIT = window.SplitText;
  var MOTION = !REDUCED && !!G;
  if (G && ST) G.registerPlugin(ST);
  if (G && SPLIT) G.registerPlugin(SPLIT);
  var root = document.documentElement;

  /* ---------------- Vocabulary (codebook values and the evidence map's short labels) ---------------- */
  var NA = "not applicable (no method proposed)";
  var METHOD = "proposes an unlearning method";
  var TIER_ORDER = ["exact", "certified/distributional", "DP-bounded", "approximate", "no formal guarantee", NA];
  var TIER_LABEL = { "exact": "Exact", "certified/distributional": "Certified", "DP-bounded": "DP-bounded", "approximate": "Approximate", "no formal guarantee": "No formal guarantee" };
  TIER_LABEL[NA] = "No method proposed";
  var FORMAL = { "exact": 1, "certified/distributional": 1, "DP-bounded": 1 };
  var CTX_ORDER = ["centralized", "federated", "graph", "LLM/foundation-model", "generative/multimodal", "deployment-pipeline"];
  var CTX_SHORT = { "centralized": "Centralized", "federated": "Federated", "graph": "Graph", "LLM/foundation-model": "LLM", "generative/multimodal": "Generative", "deployment-pipeline": "Pipeline" };
  var MECH_ORDER = ["partitioned retraining", "influence or Newton correction", "gradient manipulation", "noise/certification",
    "distillation", "representation editing", "adapter or module deletion", "aggregation adjustment", "output filtering", "other", NA];
  var MECH_SHORT = { "partitioned retraining": "Partitioned retraining", "influence or Newton correction": "Influence or Newton", "gradient manipulation": "Gradient manipulation",
    "noise/certification": "Noise or certification", "distillation": "Distillation", "representation editing": "Representation editing", "adapter or module deletion": "Adapter or module deletion",
    "aggregation adjustment": "Aggregation adjustment", "output filtering": "Output filtering", "other": "Other mechanisms" };
  MECH_SHORT[NA] = "No method proposed";
  var INTENT_ORDER = ["record/sample", "user/client", "class", "graph element", "fact", "concept/style", "behavior/policy", "representation"];
  var TYPE_ORDER = [METHOD, "benchmark or evaluation study", "attack, stress test, or audit"];
  var EV_GROUPS = [
    { key: "ver", title: "Verification evidence", items: ["Retrained-reference comparison", "Membership inference", "Inversion or extraction", "Hypothesis test", "Relearning, resurgence, or adversarial prompting", "Backdoor or planted signal", "Proof or certificate", "Audit log or lineage", "Retained utility", "Efficiency"] },
    { key: "acc", title: "Access assumptions", items: ["Needs retained data", "Needs forget data", "Needs training-time preparation", "Needs training history"] },
    { key: "eva", title: "Evaluation strength", items: ["Compares with a retrained reference", "Tested under an adaptive or worst-case attack", "Public code", "Reports an operational deployment"] }
  ];
  var REC = 4; /* index of the recovery-test item in the verification evidence */
  var NOMETH_LABEL = "Benchmarks, attacks and audits";

  function isMethod(s) { return s.type === METHOD; }
  function mechLabel(m) { return m === NA ? "Not applicable" : cap(m); }
  function tierName(t) { return t === "certified/distributional" ? "Certified/distributional" : TIER_LABEL[t]; }
  function sw(t, k) { return '<span class="sw" data-t="' + esc(t) + '"' + (k != null ? ' style="--k:' + k + '"' : "") + ' aria-hidden="true"></span>'; }
  function shortAuthors(a) {
    var l = a.split(";").map(function (x) { return x.trim(); }).filter(Boolean);
    return l.length === 1 ? l[0] : l.length === 2 ? l[0] + " and " + l[1] : l[0] + " et al.";
  }
  function byTierYear(a, b) {
    var d = TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier);
    return d || (+a.year - +b.year) || (a.title < b.title ? -1 : 1);
  }
  STUDIES.forEach(function (s) { if (!s.intent) s.intent = NA; });
  var byId = {};
  STUDIES.forEach(function (s) { byId[s.id] = s; });
  var methods = STUDIES.filter(isMethod), nometh = STUDIES.filter(function (s) { return !isMethod(s); });
  function formalOf(items) { return items.filter(function (s) { return FORMAL[s.tier]; }).length; }
  function recOf(items) { return items.filter(function (s) { return s.ver[REC] === 1; }).length; }
  function countBy(list, key) { var m = {}; list.forEach(function (s) { m[s[key]] = (m[s[key]] || 0) + 1; }); return m; }
  function tierCount(t) { return STUDIES.filter(function (s) { return s.tier === t; }).length; }

  /* ---------------- Filters shared by the framework, the evidence table, the ladder and the explorer ---------------- */
  var FKEYS = ["intent", "mech", "tier", "ctx"];
  var filt = { intent: "", mech: "", tier: "", ctx: "" };
  function filtMatch(s, except) { return FKEYS.every(function (k) { return k === except || !filt[k] || s[k] === filt[k]; }); }
  function filtLabel(k, v) {
    return k === "intent" ? cap(v) : k === "mech" ? MECH_SHORT[v] : k === "tier" ? TIER_LABEL[v] : CTX_SHORT[v];
  }
  function anyFilt() { return FKEYS.some(function (k) { return filt[k]; }); }
  function setFilt(o) { FKEYS.forEach(function (k) { filt[k] = (o && o[k]) || ""; }); }
  function smoothTo(el) { el.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth" }); }
  function stripHtml() { return STUDIES.slice().sort(byTierYear).map(function (s) { return '<i data-t="' + esc(s.tier) + '" data-id="' + esc(s.id) + '"></i>'; }).join(""); }

  /* ---------------- Motion helpers ---------------- */
  function countUp(el, to, dur, from) {
    from = from || 0;
    if (REDUCED || !window.requestAnimationFrame) { el.textContent = to; return; }
    var t0 = null;
    dur = dur || 900;
    function f(t) {
      if (t0 === null) t0 = t;
      var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.round(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(f);
    }
    el.textContent = String(from);
    requestAnimationFrame(f);
  }
  var revealIO = HAS_IO && !REDUCED ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      if (e.target._onIn) e.target._onIn();
      revealIO.unobserve(e.target);
    });
  }, { rootMargin: "0px 0px -12% 0px", threshold: 0.08 }) : null;
  function onReveal(el, fn) {
    if (!el) return;
    if (fn) el._onIn = fn;
    if (revealIO) revealIO.observe(el);
    else { el.classList.add("in"); if (fn) fn(); }
  }

  /* ---------------- Theme ---------------- */
  var toggle = $("#themeToggle");
  function syncToggle() {
    var dark = root.getAttribute("data-theme") === "dark";
    toggle.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#111315" : "#f6f7f8");
  }
  toggle.addEventListener("click", function () {
    var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("theme", next); } catch (e) { /* private mode */ }
    syncToggle();
  });
  syncToggle();

  /* ---------------- The paper's own text ---------------- */
  var TEXT = {
    s2: paras(P.steps.s2), s3: paras(P.steps.s3), s4: paras(P.steps.s4), s5: paras(P.steps.s5), caveat: paras(P.steps.caveat),
    abstract: esc(P.abstract), caseIntro: esc(P.case.intro), conflictIntro: paras(P.conflictIntro)
  };
  $$("[data-text]").forEach(function (el) { el.innerHTML = TEXT[el.getAttribute("data-text")] || ""; });

  /* ---------------- Big numerals beside each chapter, computed from the coded data ---------------- */
  function stat(n, of, label, cls) {
    return '<div class="stat' + (cls ? " " + cls : "") + '"><b><span class="num" data-to="' + n + '">' + n + "</span>" +
      (of != null ? "<small>/ " + of + "</small>" : "") + "</b><span>" + esc(label) + "</span></div>";
  }
  (function () {
    var nf = methods.filter(function (s) { return s.tier === "no formal guarantee"; }).length;
    var fm = formalOf(methods);
    $("#stat-ladder").innerHTML = stat(fm, methods.length, "method studies reach a formal tier") + stat(nf, methods.length, "method studies have no formal guarantee");
    $("#stat-context").innerHTML = ["centralized", "federated", "LLM/foundation-model", "generative/multimodal"].map(function (c) {
      var g = methods.filter(function (s) { return s.ctx === c; }), f = formalOf(g);
      return stat(f, g.length, CTX_SHORT[c] + " method studies with a formal tier", f === 0 ? "zero" : "");
    }).join("");
    var gm = methods.filter(function (s) { return s.mech === "gradient manipulation"; });
    $("#stat-mechanism").innerHTML = stat(gm.length, null, "gradient manipulation studies, the largest family") + stat(formalOf(gm), gm.length, "of them reach a formal tier", formalOf(gm) === 0 ? "zero" : "");
    $("#stat-recovery").innerHTML = stat(recOf(methods), methods.length, "method studies test recovery") + stat(recOf(nometh), nometh.length, "benchmarks, attacks and audits do");
  })();
  var counted = {};
  function countStep(name) {
    if (counted[name]) return;
    counted[name] = true;
    $$('.step[data-step="' + name + '"] .num[data-to]').forEach(function (el) { countUp(el, +el.getAttribute("data-to"), 1100); });
  }
  if (!REDUCED) $$(".stats .num[data-to]").forEach(function (el) { el.textContent = "0"; });

  /* ---------------- Figures ---------------- */
  var viewer = $("#viewer"), vReturn = null;
  /* width / height of each PNG, so the gallery can reserve the space before the images load */
  var FIG_AR = { evidence_map: 1.718, tier_evidence_coded: 2.317, federated_space: 1.524, tier_evidence: 1.986, case_evidence: 1.591, conflict_pairs: 1.429 };
  function figHtml(name, cls) {
    var f = P.figs[name];
    return '<figure class="fig' + (cls ? " " + cls : "") + '" style="--ar:' + (FIG_AR[name] || 1.6) + '"><button type="button" data-fig="' + name + '" aria-label="Enlarge Figure ' + esc(f.number) + '">' +
      '<img src="figures/' + name + '.png" alt="' + esc(f.alt) + '" loading="lazy" decoding="async" draggable="false">' +
      '<span class="zoom">' + icon("arrows-out") + "</span></button>" +
      "<figcaption><b>Figure " + esc(f.number) + "</b>" + esc(f.caption) + "</figcaption></figure>";
  }
  function openFig(name, from) {
    var f = P.figs[name];
    vReturn = from || null;
    $("#v-img").src = "figures/" + name + ".png";
    $("#v-img").alt = f.alt;
    $("#v-title").textContent = "Figure " + f.number;
    $("#v-cap").textContent = f.caption;
    if (viewer.showModal) viewer.showModal(); else viewer.setAttribute("open", "");
    $("#v-close").focus();
  }
  var dragMoved = false;
  document.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-fig]");
    if (!b) return;
    if (dragMoved) { e.preventDefault(); return; }
    openFig(b.getAttribute("data-fig"), b);
  });
  $("#v-close").addEventListener("click", function () { viewer.close(); });
  viewer.addEventListener("close", function () { if (vReturn) vReturn.focus(); });
  viewer.addEventListener("click", function (e) { if (e.target === viewer) viewer.close(); });

  /* =====================================================================
     A stage: one square per coded study. The story and the explorer each
     own one; the layout engine and the keyboard model are shared.
     ===================================================================== */
  var mctx = document.createElement("canvas").getContext("2d");
  var SANS = "Archivo, system-ui, sans-serif";
  function tw(text, px, weight) { mctx.font = (weight || 400) + " " + px + "px " + SANS; return mctx.measureText(text).width * 1.02; }
  function twm(text, px) { return tw(text, px, 400); }
  var tierLegend = TIER_ORDER.map(function (t) {
    return "<li>" + sw(t) + esc(TIER_LABEL[t]) + ' <span class="n">' + tierCount(t) + "</span></li>";
  }).join("");
  $("#legend").innerHTML = tierLegend;
  $("#xlegend").innerHTML = TIER_ORDER.map(function (t) {
    var n = tierCount(t);
    return '<li><button type="button" aria-pressed="false" data-tier="' + esc(t) + '"' + (n ? "" : " disabled") + ">" + sw(t) + esc(TIER_LABEL[t]) + ' <span class="n">' + n + "</span></button></li>";
  }).join("");

  function groupsBy(list, order, get, label) {
    return order.map(function (v) {
      return { key: v, label: label(v), items: list.filter(function (s) { return get(s) === v; }).sort(byTierYear) };
    }).filter(function (g) { return g.items.length; });
  }
  function withCounts(g) { g.forEach(function (x) { x.count = formalOf(x.items) + " of " + x.items.length + " formal"; }); return g; }
  function nomethBand() { return { label: NOMETH_LABEL, count: plural(nometh.length, "study", "studies"), items: nometh.slice().sort(byTierYear) }; }
  function recFirst(a, b) { return (b.ver[REC] - a.ver[REC]) || byTierYear(a, b); }

  function makeStage(cfg) {
    var S = { field: cfg.field, marks: cfg.marks, labels: cfg.labels, tip: cfg.tip, scenes: cfg.scenes,
      markOf: {}, order: [], geom: {}, current: 0, scene: null, heroBox: null };
    var field = S.field, marksEl = S.marks, labelsEl = S.labels, tip = S.tip;
    STUDIES.forEach(function (s) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "mk";
      b.tabIndex = -1;
      b.setAttribute("data-t", s.tier);
      b.setAttribute("data-id", s.id);
      b.setAttribute("aria-label", s.title + ", " + s.year + ". " + TIER_LABEL[s.tier] + ".");
      b._stage = S;
      marksEl.appendChild(b);
      S.markOf[s.id] = b;
    });
    function labHtml(grp, extra, cls, style) {
      return '<div class="lab' + (cls ? " " + cls : "") + '" style="' + style + '"><b>' + esc(grp.label) + '</b><span class="n">' +
        esc(grp.count) + (extra && grp.sub ? ", " + esc(grp.sub) : "") + "</span></div>";
    }
    function countText(grp, extra) { return grp.count + (extra && grp.sub ? ", " + grp.sub : ""); }

    S.layout = function (name, animate) {
      S.scene = name;
      var sc = S.scenes[name]();
      if (cfg.stageEl) cfg.stageEl.classList.toggle("is-hero", sc.kind === "field");
      var tEl = cfg.titleEl;
      if (tEl && tEl.textContent !== sc.title) {
        tEl.textContent = sc.title;
        if (animate) { tEl.classList.remove("swap"); void tEl.offsetWidth; tEl.classList.add("swap"); }
      }
      if (sc.kind === "cols") {
        sc.groups = sc.groups.filter(function (g) { return g.items.length > 3; }).concat(sc.groups.filter(function (g) { return g.items.length <= 3; }));
      }
      var W = field.clientWidth, H = cfg.fitH ? cfg.fitH() : field.clientHeight, RX = 0, RY = 0;
      if (cfg.region && W) { var reg = cfg.region(sc.kind, W, H); RX = reg.x; RY = reg.y; W = reg.w; H = reg.h; }
      if (!(W > 0) || !(H > 0)) return;
      if (sc.kind === "map") W = Math.max(W, 960);
      var labels = [], pos = {}, ord = [];
      if (!animate) field.classList.add("no-anim");
      var narrow = W < 480;
      var lf = Math.max(12, Math.min(15, Math.round(9 + W / 120)));
      var lh = Math.round(lf * 1.3), nf = Math.round(lf * 0.86);
      labelsEl.style.setProperty("--lf", lf + "px");
      labelsEl.style.setProperty("--nf", nf + "px");
      var hero = false;
      S.heroBox = null;

      if (sc.kind === "field") {
        /* the wall: 132 squares in an exact rectangle (22 by 6 when it fits), strongest tier at the left */
        var items = sc.groups[0].items, n = items.length;
        labelsEl.innerHTML = '<p class="hero-cap">' + esc(sc.title) + '</p><ul class="legend hero-legend">' + tierLegend + "</ul>";
        var capEl = $(".hero-cap", labelsEl), legEl = $(".hero-legend", labelsEl);
        labelsEl.style.width = W + "px";
        legEl.style.position = "absolute";
        legEl.style.left = "0";
        legEl.style.width = W + "px";
        var capH = capEl.offsetHeight + 10, legH = legEl.offsetHeight;
        var avail = H - capH - legH - 14;
        var opts = narrow ? [12] : [22, 33, 44, 66], bestC = opts[opts.length - 1];
        for (var oi = 0; oi < opts.length; oi++) { if ((W / opts[oi]) * Math.ceil(n / opts[oi]) <= avail || cfg.fitH) { bestC = opts[oi]; break; } }
        var bestR = Math.ceil(n / bestC), gap = Math.max(3, Math.round((W / bestC) * 0.11));
        var sq = (W - gap * (bestC - 1)) / bestC, unit = sq + gap;
        var blockW = W, blockH = bestR * unit - gap;
        var y0 = cfg.fitH ? 0 : Math.max(0, Math.min(72, Math.round((H - capH - blockH - 14 - legH) * 0.6)));
        capEl.style.top = y0 + "px";
        legEl.style.top = (y0 + capH + blockH + 14) + "px";
        items.forEach(function (st, i) {
          var col = Math.floor(i / bestR), row = i % bestR;
          pos[st.id] = { x: col * unit, y: y0 + capH + row * unit, s: sq, d: col * 9 + row * 6 };
          ord.push([row, col, st.id]);
        });
        ord = ord.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (o) { return o[2]; });
        S.heroBox = { x: RX, y: RY + y0 + capH, w: blockW, h: blockH, bottom: y0 + capH + blockH + 14 + legH };
        hero = true;
      } else if (sc.kind === "map") {
        /* the evidence-gap map: mechanism by context, an empty cell is a gap */
        var tightM = W < 1040, lw = 0;
        sc.rows.forEach(function (r) { lw = Math.max(lw, tw(r.label, lf, 500)); });
        lw = Math.ceil(lw) + 20;
        var kOf = sc.cols.map(function (c, ci) {
          var m = 0; sc.rows.forEach(function (r) { m = Math.max(m, r.cells[ci].length); });
          return m <= 4 ? Math.max(2, m) : Math.ceil(m / 2) + 1;
        });
        var units = kOf.reduce(function (a, b) { return a + b; }, 0), cpad = tightM ? 26 : 44;
        var stM = Math.min(27, Math.floor((W - lw - cpad * kOf.length) / units)), gM = Math.max(2, Math.round(stM * 0.18)), sM = stM - gM;
        var spare = Math.max(0, (W - lw - cpad * kOf.length - units * stM) / kOf.length), cxs = [], acc = lw;
        kOf.forEach(function (k) { cxs.push(acc); acc += k * stM + cpad + spare; });
        cxs.push(W);
        sc.cols.forEach(function (c, ci) { labels.push(labHtml(c, false, "", "left:" + cxs[ci] + "px;top:0;width:" + (cxs[ci + 1] - cxs[ci] - 8) + "px")); });
        var yM = lh + nf + 18, dM = 0;
        sc.rows.forEach(function (r) {
          var linesM = 1;
          r.cells.forEach(function (list, ci) { linesM = Math.max(linesM, Math.ceil(list.length / kOf[ci])); });
          var hM = Math.max(lh, linesM * stM - gM) + 18;
          labels.push('<div class="' + (r.band ? "rule" : "colline") + '" style="left:0;width:' + W + "px;top:" + yM + 'px"></div>');
          labels.push('<div class="lab" style="left:0;top:' + (yM + 9 + Math.max(0, (sM - lh) / 2)) + 'px;white-space:nowrap"><b>' + esc(r.label) + "</b></div>");
          r.cells.forEach(function (list, ci) {
            labels.push('<span class="mcell' + (list.length ? "" : " zero") + '" style="left:' + (list.length ? cxs[ci] + Math.min(list.length, kOf[ci]) * stM + 5 : cxs[ci] + 3) + "px;top:" + (yM + 9 + (sM - 12) / 2) + 'px">' + list.length + "</span>");
            list.forEach(function (st, i) {
              pos[st.id] = { x: cxs[ci] + (i % kOf[ci]) * stM, y: yM + 9 + Math.floor(i / kOf[ci]) * stM, s: sM, d: Math.min(520, (dM++) * 3) };
              ord.push(st.id);
            });
          });
          yM += hM;
        });
      } else if (sc.kind === "cols" && !narrow) {
        var big = sc.groups.filter(function (g) { return g.items.length > 3; });
        var small = sc.groups.filter(function (g) { return g.items.length <= 3; });
        var colGap = Math.max(14, W * 0.03);
        var nameMax = function (gs) { return Math.max.apply(null, gs.map(function (g) { return Math.max(tw(g.label, lf, 500), twm(countText(g, true), nf)); })); };
        var pairW = small.length ? Math.ceil(nameMax(small)) + 2 : 0;
        var cw = (W - pairW - colGap * (big.length - (small.length ? 0 : 1))) / big.length;
        var labH = 2 * lh + 8, bandLabH = lh + 8;
        var fit = null;
        for (var s2 = 28; s2 >= 3; s2 -= 0.5) {
          var g2 = Math.max(2, Math.round(s2 * 0.24)), st = s2 + g2;
          var k = Math.max(1, Math.floor((cw + g2) / st));
          var colH = Math.max.apply(null, big.map(function (x) { return Math.ceil(x.items.length / k) * st - g2; }));
          var kp = Math.max(1, Math.floor((pairW + g2) / st));
          var pairH = 0;
          small.forEach(function (x, i) { pairH += (i ? 2 * lh + 10 : 0) + Math.ceil(x.items.length / kp) * st - g2 + (i ? 0 : 12); });
          var kb = Math.max(1, Math.floor((W + g2) / st));
          var bandH = Math.ceil(sc.band.items.length / kb) * st - g2;
          if (labH + Math.max(colH, pairH) + 30 + bandLabH + bandH <= H) { fit = { s: s2, g: g2, k: k, kp: kp, kb: kb, colH: Math.max(colH, pairH) }; break; }
        }
        fit = fit || { s: 3, g: 2, k: 8, kp: 2, kb: 60, colH: 100 };
        var step = fit.s + fit.g, di = 0;
        big.forEach(function (grp, gi) {
          var cx = gi * (cw + colGap);
          labels.push(labHtml(grp, true, "", "left:" + cx + "px;top:0;width:" + cw + "px"));
          grp.items.forEach(function (st, i) {
            pos[st.id] = { x: cx + (i % fit.k) * step, y: labH + Math.floor(i / fit.k) * step, s: fit.s, d: Math.min(520, (di++) * 3) };
            ord.push(st.id);
          });
        });
        if (small.length) {
          var px0 = W - pairW, py = 0;
          small.forEach(function (grp, i) {
            if (i) labels.push('<div class="colline" style="left:' + px0 + "px;top:" + (py - 6) + "px;width:" + pairW + 'px"></div>');
            labels.push(labHtml(grp, true, "", "left:" + px0 + "px;top:" + py + "px;width:" + pairW + "px"));
            py += labH;
            grp.items.forEach(function (st, j) {
              pos[st.id] = { x: px0 + (j % fit.kp) * step, y: py + Math.floor(j / fit.kp) * step, s: fit.s, d: Math.min(520, (di++) * 3) };
              ord.push(st.id);
            });
            py += Math.ceil(grp.items.length / fit.kp) * step - fit.g + 22;
          });
        }
        var by = labH + fit.colH + 20;
        labels.push('<div class="rule" style="left:0;width:' + W + "px;top:" + by + 'px"></div>');
        labels.push(labHtml(sc.band, false, "inline", "left:0;top:" + (by + 8) + "px"));
        sc.band.items.forEach(function (st, i) {
          pos[st.id] = { x: (i % fit.kb) * step, y: by + 8 + bandLabH + Math.floor(i / fit.kb) * step, s: fit.s, d: Math.min(520, (di++) * 3) };
          ord.push(st.id);
        });
      } else if (narrow) {
        var all = sc.band ? sc.groups.concat([sc.band]) : sc.groups;
        var lines = all.map(function (g) { return tw(g.label + "  " + g.count, lf, 500) > W ? 2 : 1; });
        var fitN = null;
        for (var s3 = 20; s3 >= 3; s3 -= 0.5) {
          var g3 = Math.max(1.5, Math.round(s3 * 0.25)), per3 = Math.max(1, Math.floor((W + g3) / (s3 + g3)));
          var gap3 = Math.min(12, s3 * 0.7), h3 = 0;
          all.forEach(function (x, i) { h3 += lines[i] * lh + 3 + Math.ceil(x.items.length / per3) * (s3 + g3) - g3 + (i ? gap3 : 0); });
          if (sc.band) h3 += 10;
          if (h3 <= H) { fitN = { s: s3, g: g3, per: per3, gap: gap3 }; break; }
        }
        fitN = fitN || { s: 3, g: 1.5, per: Math.floor(W / 4.5), gap: 3 };
        var yN = 0, dN = 0, stN = fitN.s + fitN.g;
        all.forEach(function (grp, gi) {
          if (gi) yN += fitN.gap;
          if (sc.band && grp === sc.band) {
            labels.push('<div class="rule" style="left:0;width:' + W + "px;top:" + (yN + 2) + 'px"></div>');
            yN += 10;
          }
          labels.push(labHtml(grp, false, "inline", "left:0;top:" + yN + "px;width:" + W + "px"));
          yN += lines[gi] * lh + 3;
          grp.items.forEach(function (stu, i) {
            pos[stu.id] = { x: (i % fitN.per) * stN, y: yN + Math.floor(i / fitN.per) * stN, s: fitN.s, d: Math.min(520, (dN++) * 3) };
            ord.push(stu.id);
          });
          yN += Math.ceil(grp.items.length / fitN.per) * stN - fitN.g;
        });
      } else {
        /* rows: label column on the left (name, then count), squares flowing right */
        var groups = sc.groups, band = sc.band;
        var allR = band ? groups.concat([band]) : groups;
        var want = Math.max.apply(null, allR.map(function (g) { return Math.max(tw(g.label, lf, 500), twm(countText(g, true), nf)); }));
        var labW = Math.ceil(Math.min(W * 0.42, want + 24));
        var nameLines = allR.map(function (g) { return tw(g.label, lf, 500) > labW - 20 ? 2 : 1; });
        var areaW = W - labW, f = null;
        for (var s = 30; s >= 3; s -= 0.5) {
          var g = Math.max(2, Math.round(s * 0.24)), per = Math.max(1, Math.floor((areaW + g) / (s + g)));
          var rowGap = Math.max(8, Math.min(16, s * 0.7)), h = 0;
          allR.forEach(function (x, i) { h += Math.max(Math.ceil(x.items.length / per) * (s + g) - g, (nameLines[i] + 1) * lh) + (i ? rowGap : 0); });
          if (band) h += 14;
          if (h <= H) { f = { s: s, g: g, per: per, rowGap: rowGap }; break; }
        }
        f = f || { s: 3, g: 2, per: Math.floor(areaW / 5), rowGap: 4 };
        var st2 = f.s + f.g, y = 0, d = 0;
        var place = function (grp, top, i) {
          labels.push(labHtml(grp, true, "", "left:0;top:" + (top - 2) + "px;width:" + (labW - 14) + "px"));
          grp.items.forEach(function (stu, j) {
            pos[stu.id] = { x: labW + (j % f.per) * st2, y: top + Math.floor(j / f.per) * st2, s: f.s, d: Math.min(520, (d++) * 3) };
            ord.push(stu.id);
          });
          return Math.max(Math.ceil(grp.items.length / f.per) * st2 - f.g, (nameLines[i] + 1) * lh);
        };
        groups.forEach(function (grp, i) { if (i) y += f.rowGap; y += place(grp, y, i); });
        if (band) {
          y += f.rowGap + 2;
          labels.push('<div class="rule" style="left:0;width:' + W + "px;top:" + y + 'px"></div>');
          y += 12;
          y += place(band, y, allR.length - 1);
        }
      }

      var bottom = 0;
      STUDIES.forEach(function (st) { var p = pos[st.id]; bottom = Math.max(bottom, p.y + p.s); });
      var off = hero || cfg.top ? 0 : Math.max(0, Math.round((H - bottom) * 0.35));
      if (hero) bottom = S.heroBox.bottom;
      if (off || RX || RY) STUDIES.forEach(function (st) { pos[st.id].x += RX; pos[st.id].y += off + RY; });
      labelsEl.style.transform = "translate(" + RX + "px," + (off + RY) + "px)";
      if (!hero) { labelsEl.style.width = W + "px"; labelsEl.innerHTML = labels.join(""); }
      var dimFn = sc.dim || function () { return false; };
      STUDIES.forEach(function (st) {
        var p = pos[st.id], el = S.markOf[st.id];
        el.style.setProperty("--x", p.x.toFixed(1) + "px");
        el.style.setProperty("--y", p.y.toFixed(1) + "px");
        el.style.setProperty("--s", p.s.toFixed(1) + "px");
        el.style.setProperty("--d", (animate ? p.d : 0) + "ms");
        el.classList.toggle("dim", dimFn(st));
      });
      if (cfg.fitH) field.style.height = Math.ceil(bottom + 12) + "px";
      if (sc.kind === "map" || cfg.wide) field.style.minWidth = sc.kind === "map" ? W + "px" : "";
      S.order = ord;
      S.geom = pos;
      S.current = Math.min(S.current, ord.length - 1);
      S.setRoving(S.current, false);
      if (!animate) { void marksEl.offsetWidth; field.classList.remove("no-anim"); }
    };

    /* keyboard: one tab stop, arrows move between squares */
    S.setRoving = function (i, focus) {
      $$(".mk", marksEl).forEach(function (m) { m.tabIndex = -1; m.classList.remove("cur"); });
      var el = S.markOf[S.order[i]];
      if (!el) return;
      S.current = i;
      el.tabIndex = 0;
      if (focus) { el.classList.add("cur"); el.focus({ preventScroll: true }); showTip(el); }
    };
    function nearest(i, dir) {
      var a = S.geom[S.order[i]], best = -1, bd = Infinity;
      S.order.forEach(function (id, j) {
        var b = S.geom[id], dy = b.y - a.y;
        if ((dir > 0 && dy <= a.s * 0.5) || (dir < 0 && dy >= -a.s * 0.5)) return;
        var dist = Math.abs(dy) * 3 + Math.abs(b.x - a.x);
        if (dist < bd) { bd = dist; best = j; }
      });
      return best;
    }
    marksEl.addEventListener("keydown", function (e) {
      var i = S.current, n = S.order.length, j = -1;
      if (e.key === "ArrowRight") j = Math.min(n - 1, i + 1);
      else if (e.key === "ArrowLeft") j = Math.max(0, i - 1);
      else if (e.key === "ArrowDown") j = nearest(i, 1);
      else if (e.key === "ArrowUp") j = nearest(i, -1);
      else if (e.key === "Home") j = 0;
      else if (e.key === "End") j = n - 1;
      else if (e.key === "Escape") { hideTip(); return; }
      else return;
      e.preventDefault();
      if (j >= 0) S.setRoving(j, true);
    });
    marksEl.addEventListener("click", function (e) {
      var b = e.target.closest(".mk");
      if (!b) return;
      var i = S.order.indexOf(b.getAttribute("data-id"));
      if (i >= 0) S.current = i;
      openStudy(b.getAttribute("data-id"), cfg.navList ? cfg.navList() : S.order, b);
    });
    function showTip(el) {
      var s = byId[el.getAttribute("data-id")];
      tip.innerHTML = "<b>" + esc(s.title) + '</b><span class="tmeta">' + esc(shortAuthors(s.authors)) + ", " + esc(s.year) + "</span>" +
        '<span class="ttier">' + sw(s.tier) + esc(TIER_LABEL[s.tier]) + ", " + esc(CTX_SHORT[s.ctx] || cap(s.ctx)) + "</span>";
      tip.hidden = false;
      tip.style.animation = "none"; void tip.offsetWidth; tip.style.animation = "";
      var p = S.geom[s.id], W = field.clientWidth, tW = tip.offsetWidth, th = tip.offsetHeight;
      var x = Math.min(Math.max(0, p.x - tW / 2 + p.s / 2), W - tW);
      var y = p.y - th - 10;
      if (y < 0) y = p.y + p.s + 10;
      tip.style.left = x + "px";
      tip.style.top = y + "px";
    }
    function hideTip() { tip.hidden = true; }
    S.hideTip = hideTip;
    marksEl.addEventListener("mouseover", function (e) { var b = e.target.closest(".mk"); if (b) showTip(b); });
    marksEl.addEventListener("mouseleave", hideTip);
    marksEl.addEventListener("focusin", function (e) { var b = e.target.closest(".mk"); if (b) { b.classList.add("cur"); showTip(b); } });
    marksEl.addEventListener("focusout", function (e) { var b = e.target.closest(".mk"); if (b) b.classList.remove("cur"); hideTip(); });
    return S;
  }

  /* ---------------- Story scenes ---------------- */
  var STORY_SCENES = {
    hero: function () {
      return { title: "Each square is one coded study, colored by the strongest guarantee it reaches", kind: "field",
        groups: [{ label: "", items: STUDIES.slice().sort(byTierYear) }] };
    },
    ladder: function () {
      var g = TIER_ORDER.slice(0, -1).map(function (v) {
        var it = methods.filter(function (s) { return s.tier === v; }).sort(byTierYear);
        return { key: v, label: TIER_LABEL[v], count: it.length ? plural(it.length, "study", "studies") : "none coded", items: it };
      });
      return { title: methods.length + " method studies by the strongest guarantee they reach", kind: "rows", groups: g, band: nomethBand() };
    },
    context: function () {
      return { title: methods.length + " method studies by context, formal tiers first", kind: "cols",
        groups: withCounts(groupsBy(methods, CTX_ORDER, function (s) { return s.ctx; }, function (v) { return CTX_SHORT[v]; })), band: nomethBand() };
    },
    mechanism: function () {
      return { title: methods.length + " method studies by mechanism family", kind: "rows",
        groups: withCounts(groupsBy(methods, MECH_ORDER, function (s) { return s.mech; }, function (v) { return MECH_SHORT[v]; })), band: nomethBand() };
    },
    recovery: function () {
      return { title: "Solid squares test whether forgotten content comes back", kind: "rows",
        dim: function (s) { return s.ver[REC] !== 1; },
        groups: [{ label: "Propose a method", count: recOf(methods) + " of " + methods.length + " test recovery", items: methods.slice().sort(recFirst) },
                 { label: NOMETH_LABEL, count: recOf(nometh) + " of " + nometh.length + " test recovery", items: nometh.slice().sort(recFirst) }] };
    }
  };
  var stageEl = $("#stage");
  var headEl = $("#stageHead"), legendEl = $("#legend"), heroText = $("#heroText");
  var story = makeStage({ field: $("#field"), marks: $("#marks"), labels: $("#labels"), tip: $("#tip"),
    stageEl: stageEl, titleEl: $("#stageTitle"), scenes: STORY_SCENES,
    /* the wall takes the full width under the hero text; the chapters take the right side */
    region: function (kind, W, H) {
      if (kind === "field") { var y = heroText.offsetTop + heroText.offsetHeight + 24; return { x: 0, y: y, w: W, h: H - y - 18 }; }
      var top = headEl.offsetTop + headEl.offsetHeight + 18;
      return { x: headEl.offsetLeft, y: top, w: headEl.offsetWidth, h: legendEl.offsetTop - top - 14 };
    } });
  story.scan = $("#scan");

  /* phones: every chapter carries its own chart in the flow of the text */
  var phoneStages = null;
  function isPhone() { return window.innerWidth <= 760; }
  function buildPhone() {
    if (phoneStages || !isPhone()) return;
    phoneStages = {};
    $$(".phone-stage").forEach(function (host) {
      var name = host.getAttribute("data-phone");
      host.innerHTML = (name === "hero" ? "" : '<p class="stage-title"></p>') +
        '<div class="field" role="group" aria-label="Coded studies. Select one to open it."><div class="labels" aria-hidden="true"></div><div class="marks"></div>' +
        '<div class="scan" aria-hidden="true"><span class="scan-read"></span></div><div class="tip" hidden></div></div>';
      var S = makeStage({ field: $(".field", host), marks: $(".marks", host), labels: $(".labels", host), tip: $(".tip", host), titleEl: $(".stage-title", host),
        scenes: STORY_SCENES, top: true, fitH: function () { return name === "mechanism" ? 640 : 560; } });
      S.scan = $(".scan", host);
      S.layout(name, false);
      phoneStages[name] = S;
    });
  }

  /* ---------------- Explorer ---------------- */
  var ex = { group: "ctx", hl: "", q: "", view: "map", sort: "title", dir: 1 };
  function textMatch(s) {
    if (!ex.q) return true;
    var hay = (s.title + " " + s.authors + " " + s.venue + " " + s.year).toLowerCase();
    return ex.q.split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
  }
  function hlMatch(s) {
    if (!ex.hl) return true;
    var p = ex.hl.split(":");
    return s[p[0]][+p[1]] === 1;
  }
  function exMatch(s) { return textMatch(s) && hlMatch(s) && filtMatch(s); }
  function yearsOrder() { return Object.keys(countBy(STUDIES, "year")).sort(); }
  var GROUP_CFG = {
    ctx: [CTX_ORDER, function (s) { return s.ctx; }, function (v) { return CTX_SHORT[v]; }, "context"],
    mech: [MECH_ORDER, function (s) { return s.mech; }, function (v) { return MECH_SHORT[v]; }, "mechanism family"],
    tier: [TIER_ORDER, function (s) { return s.tier; }, function (v) { return TIER_LABEL[v]; }, "guarantee tier"],
    intent: [INTENT_ORDER.concat([NA]), function (s) { return s.intent; }, function (v) { return v === NA ? "No method proposed" : cap(v); }, "intent"],
    type: [TYPE_ORDER, function (s) { return s.type; }, function (v) { return cap(v); }, "study type"],
    year: [null, function (s) { return s.year; }, function (v) { return v; }, "year"]
  };
  var xs = makeStage({ field: $("#xfield"), marks: $("#xmarks"), labels: $("#xlabels"), tip: $("#xtip"), top: true, wide: true,
    fitH: function () { return Math.max(420, Math.min(800, window.innerHeight * (window.innerWidth <= 760 ? 0.72 : 0.72))); },
    navList: function () { return xs.order.filter(function (id) { return exMatch(byId[id]); }); },
    scenes: { explore: function () {
      var c = GROUP_CFG[ex.group];
      var g = groupsBy(STUDIES, c[0] || yearsOrder(), c[1], c[2]);
      var filtering = !!(ex.q || ex.hl || anyFilt());
      g.forEach(function (x) {
        var n = x.items.filter(exMatch).length;
        x.count = filtering ? n + " of " + x.items.length : x.items.length + "";
      });
      return { title: "All " + STUDIES.length + " coded studies by " + c[3], kind: "rows", groups: g, dim: function (s) { return !exMatch(s); } };
    }, map: function () {
      var inCtx = function (list) { return CTX_ORDER.map(function (c) { return list.filter(function (s) { return s.ctx === c; }).sort(byTierYear); }); };
      var rows = MECH_ORDER.slice(0, -1).map(function (m) { return { label: MECH_SHORT[m], cells: inCtx(methods.filter(function (s) { return s.mech === m; })) }; });
      [[TYPE_ORDER[1], "Benchmarks"], [TYPE_ORDER[2], "Attacks and audits"]].forEach(function (x, i) {
        rows.push({ label: x[1], band: i === 0, cells: inCtx(STUDIES.filter(function (s) { return s.type === x[0]; })) });
      });
      return { title: "Mechanism by context", kind: "map", rows: rows, dim: function (s) { return !exMatch(s); },
        cols: CTX_ORDER.map(function (c) { return { label: CTX_SHORT[c], count: plural(STUDIES.filter(function (s) { return s.ctx === c; }).length, "study", "studies") }; }) };
    } } });
  function exScene() { return ex.view === "map" ? "map" : "explore"; }

  var hlSel = $("#highlight");
  (function () {
    var h = '<option value="">None</option>';
    EV_GROUPS.forEach(function (g) {
      h += '<optgroup label="' + esc(g.title) + '">';
      g.items.forEach(function (label, i) {
        var n = STUDIES.filter(function (s) { return s[g.key][i] === 1; }).length;
        h += '<option value="' + g.key + ":" + i + '">' + esc(label) + " (" + n + ")</option>";
      });
      h += "</optgroup>";
    });
    hlSel.innerHTML = h;
  })();

  var listed = [];
  function sortKey(s, k) {
    switch (k) {
      case "year": return +s.year;
      case "tier": return TIER_ORDER.indexOf(s.tier);
      case "ctx": return CTX_ORDER.indexOf(s.ctx);
      case "mech": return MECH_ORDER.indexOf(s.mech);
      default: return s.title.toLowerCase();
    }
  }
  function renderList() {
    listed = STUDIES.filter(exMatch).sort(function (a, b) {
      var x = sortKey(a, ex.sort), y = sortKey(b, ex.sort);
      if (x < y) return -ex.dir;
      if (x > y) return ex.dir;
      return a.title.toLowerCase() < b.title.toLowerCase() ? -1 : 1;
    });
    $("#rows").innerHTML = listed.map(function (s) {
      return '<tr tabindex="0" data-id="' + esc(s.id) + '">' +
        '<td class="t">' + esc(s.title) + '<br><span class="muted">' + esc(shortAuthors(s.authors)) + "</span></td>" +
        '<td class="y">' + esc(s.year) + "</td><td>" + esc(CTX_SHORT[s.ctx]) + "</td><td>" + esc(mechLabel(s.mech)) + "</td>" +
        '<td class="tr">' + sw(s.tier) + esc(TIER_LABEL[s.tier]) + "</td></tr>";
    }).join("");
    $("#listEmpty").hidden = listed.length > 0;
    $$(".list th[data-sort]").forEach(function (th) {
      var k = th.getAttribute("data-sort");
      th.setAttribute("aria-sort", k === ex.sort ? (ex.dir > 0 ? "ascending" : "descending") : "none");
    });
  }
  function updateExplorer(animate) {
    ex.q = $("#q").value.trim().toLowerCase();
    var n = STUDIES.filter(exMatch).length;
    $("#count").textContent = n + " of " + STUDIES.length + " studies";
    renderList();
    renderFilters();
    if (ex.view !== "list") xs.layout(exScene(), animate !== false && !REDUCED);
  }
  function tagsHtml(withSearch) {
    var h = FKEYS.filter(function (k) { return filt[k]; }).map(function (k) {
      return '<button type="button" data-unset="' + k + '" aria-label="Remove filter: ' + esc(filtLabel(k, filt[k])) + '">' + esc(filtLabel(k, filt[k])) + icon("x") + "</button>";
    });
    if (withSearch && ex.hl) h.push('<button type="button" data-unset="hl" aria-label="Remove highlight">' + esc(hlSel.options[hlSel.selectedIndex].text.replace(/ \(\d+\)$/, "")) + icon("x") + "</button>");
    if (h.length > 1) h.push('<button type="button" class="clear" data-unset="all">Clear all</button>');
    return h.join("");
  }
  function onTag(e) {
    var b = e.target.closest("[data-unset]");
    if (!b) return;
    var k = b.getAttribute("data-unset");
    if (k === "all") { setFilt(null); if (this.id === "xTags") { ex.hl = ""; hlSel.value = ""; } }
    else if (k === "hl") { ex.hl = ""; hlSel.value = ""; }
    else filt[k] = "";
    updateExplorer();
  }
  $("#xTags").addEventListener("click", onTag);
  $("#axTags").addEventListener("click", onTag);
  $("#xlegend").addEventListener("click", function (e) {
    var b = e.target.closest("[data-tier]");
    if (!b) return;
    var v = b.getAttribute("data-tier");
    filt.tier = filt.tier === v ? "" : v;
    updateExplorer();
  });
  function renderFilters() {
    $("#xTags").innerHTML = tagsHtml(true);
    $("#axTags").innerHTML = tagsHtml(false);
    $$("#xlegend button").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-tier") === filt.tier ? "true" : "false"); });
    var n = STUDIES.filter(function (s) { return filtMatch(s); }).length;
    $("#axCount").textContent = anyFilt() ? n + " of " + STUDIES.length + " studies match" : "All " + STUDIES.length + " studies, strongest tier first";
    $("#axGo").style.visibility = anyFilt() && n ? "" : "hidden";
    $$("#axStrip i").forEach(function (el) { el.classList.toggle("off", !filtMatch(byId[el.getAttribute("data-id")])); });
    $$("#axes button[data-k]").forEach(function (b) {
      var k = b.getAttribute("data-k"), v = b.getAttribute("data-v"), full = +b.getAttribute("data-n");
      var c = STUDIES.filter(function (s) { return s[k] === v && filtMatch(s, k); }).length;
      b.setAttribute("aria-pressed", filt[k] === v ? "true" : "false");
      b.classList.toggle("zero", c === 0);
      $(".bn", b).textContent = c;
      $(".bb", b).style.setProperty("--v", full ? c / full : 0);
    });
  }
  /* open the map on a given selection */
  function showInCorpus(f, hl) {
    setFilt(f);
    ex.hl = hl || "";
    hlSel.value = ex.hl;
    $("#q").value = "";
    setView("map");
    updateExplorer();
    smoothTo($("#toolbar"));
  }
  $("#exportCsv").addEventListener("click", function () {
    var q = function (v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; };
    var lines = ["id,title,authors,year,venue,url,type,intent,mechanism,tier,context"].concat(listed.map(function (s) {
      return [s.id, s.title, s.authors, s.year, s.venue, s.url, s.type, s.intent, s.mech, s.tier, s.ctx].map(q).join(",");
    }));
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.join("\r\n") + "\r\n"], { type: "text/csv" }));
    a.download = "imgc-studies-" + listed.length + ".csv";
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
  function setGroup(g) {
    ex.group = g;
    $$("#groupBy button").forEach(function (b) { b.setAttribute("aria-checked", b.getAttribute("data-g") === g ? "true" : "false"); b.tabIndex = b.getAttribute("data-g") === g ? 0 : -1; });
    updateExplorer();
  }
  $$("#groupBy button").forEach(function (b, i, all) {
    b.tabIndex = b.getAttribute("aria-checked") === "true" ? 0 : -1;
    b.addEventListener("click", function () { setGroup(b.getAttribute("data-g")); });
    b.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      var nb = all[(i + d + all.length) % all.length];
      nb.focus();
      setGroup(nb.getAttribute("data-g"));
    });
  });
  hlSel.addEventListener("change", function () { ex.hl = this.value; updateExplorer(); });
  $("#q").addEventListener("input", function () { updateExplorer(); });
  function setView(v) {
    var was = ex.view;
    ex.view = v;
    $("#viewSeg").setAttribute("data-v", v);
    [["map", "#viewMap"], ["marks", "#viewMarks"], ["list", "#viewList"]].forEach(function (x) { $(x[1]).setAttribute("aria-pressed", v === x[0] ? "true" : "false"); });
    $("#listview").hidden = v !== "list";
    $("#xfield").hidden = v === "list";
    $("#groupBy").hidden = v !== "marks";
    if (v !== "list") xs.layout(exScene(), was !== "list" && !REDUCED);
  }
  $("#viewMap").addEventListener("click", function () { setView("map"); });
  $("#viewMarks").addEventListener("click", function () { setView("marks"); });
  $("#viewList").addEventListener("click", function () { setView("list"); });
  $$(".list th[data-sort] button").forEach(function (b) {
    b.addEventListener("click", function () {
      var k = b.parentNode.getAttribute("data-sort");
      if (ex.sort === k) ex.dir = -ex.dir; else { ex.sort = k; ex.dir = k === "year" ? -1 : 1; }
      renderList();
    });
  });
  function listIds() { return listed.map(function (s) { return s.id; }); }
  $("#rows").addEventListener("click", function (e) {
    var tr = e.target.closest("tr[data-id]");
    if (tr) openStudy(tr.getAttribute("data-id"), listIds(), tr);
  });
  $("#rows").addEventListener("keydown", function (e) {
    var tr = e.target.closest("tr[data-id]");
    if (!tr) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openStudy(tr.getAttribute("data-id"), listIds(), tr); }
    if (e.key === "ArrowDown" && tr.nextElementSibling) { e.preventDefault(); tr.nextElementSibling.focus(); }
    if (e.key === "ArrowUp" && tr.previousElementSibling) { e.preventDefault(); tr.previousElementSibling.focus(); }
  });

  /* ---------------- Study panel ---------------- */
  var drawer = $("#drawer"), backdrop = $("#backdrop"), dBody = $("#d-body"), nav = [], navI = -1, dReturn = null, closing = null;
  function codeBlock(k, valueHtml, extraHtml, q, l, afterHtml) {
    var h = '<div class="code"><div class="k">' + esc(k) + '</div><div class="v">' + valueHtml + "</div>";
    if (extraHtml) h += extraHtml;
    if (q) h += "<blockquote>" + esc(q) + "</blockquote>";
    if (l) h += '<p class="loc">' + esc(l) + "</p>";
    if (afterHtml) h += afterHtml;
    return h + "</div>";
  }
  function openStudy(id, list, fromEl) {
    nav = list && list.length ? list : nav;
    navI = nav.indexOf(id);
    if (navI < 0) { nav = STUDIES.map(function (s) { return s.id; }); navI = nav.indexOf(id); }
    if (fromEl) dReturn = fromEl;
    var s = byId[id];
    var h = '<p class="d-tier">' + sw(s.tier) + esc(tierName(s.tier)) + "</p>";
    h += '<h3 id="d-title" tabindex="-1">' + esc(s.title) + "</h3>";
    h += '<p class="d-meta">' + esc(s.authors.split(";").map(function (x) { return x.trim(); }).join(", ")) + "</p>";
    h += '<p class="d-meta">' + esc(s.venue) + ", " + esc(s.year) + ". " + esc(cap(s.type)) + ". " + esc(cap(s.pub)) + ".</p>";
    if (s.url && /^https?:\/\//.test(s.url)) h += '<a class="d-link" href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">Open the study' + icon("arrow-up-right") + "</a>";
    h += '<div class="d-section"><h4>IMGC codes</h4>';
    h += codeBlock("Intent", esc(s.intent === NA ? cap(NA) : cap(s.intent)), "", s.intentQ, s.intentL);
    var mechExtra = s.mech === "other" && s.mechOther ? '<p class="extra">' + esc(s.mechOther) + "</p>" : "";
    h += codeBlock("Mechanism", esc(cap(s.mech)), mechExtra, s.mechQ, s.mechL);
    var tierExtra = "";
    if (s.tier !== NA && s.stated) {
      tierExtra = s.stated === "none stated"
        ? '<p class="extra">Guarantee stated: none stated</p>'
        : '<p class="extra">Guarantee stated:</p><blockquote>' + esc(s.stated) + "</blockquote>" +
          (s.statedL ? '<p class="loc">' + esc(s.statedL) + "</p>" : "");
    }
    var tv = s.tier === NA ? esc(cap(NA)) : sw(s.tier) + esc(tierName(s.tier));
    h += codeBlock("Guarantee tier", tv, "", s.tierQ || "", s.tierL, tierExtra);
    h += codeBlock("Context", esc(cap(s.ctx)), "", s.ctxQ, s.ctxL);
    h += "</div>";
    EV_GROUPS.forEach(function (g) {
      var yes = s[g.key].reduce(function (a, b) { return a + b; }, 0);
      h += '<div class="d-section"><h4><span>' + esc(g.title) + "</span><span>" + yes + " of " + g.items.length + ' yes</span></h4><ul class="chips">';
      g.items.forEach(function (label, j) {
        var y = s[g.key][j] === 1;
        h += '<li class="' + (y ? "yes" : "no") + '"><span class="yn" aria-hidden="true"></span><span class="sr-only">' + (y ? "Yes: " : "No: ") + "</span>" + esc(label) + "</li>";
      });
      h += "</ul></div>";
    });
    dBody.innerHTML = h;
    dBody.scrollTop = 0;
    dBody.classList.remove("swap"); void dBody.offsetWidth; dBody.classList.add("swap");
    $("#d-pos").textContent = nav.length > 1 ? (navI + 1) + " of " + nav.length : "";
    $("#d-prev").disabled = navI <= 0;
    $("#d-next").disabled = navI < 0 || navI >= nav.length - 1;
    if (closing) { clearTimeout(closing); closing = null; drawer.classList.remove("closing"); backdrop.classList.remove("closing"); }
    if (drawer.hidden) { drawer.hidden = false; backdrop.hidden = false; document.body.style.overflow = "hidden"; }
    $("#d-title").focus({ preventScroll: true });
    try { history.replaceState(null, "", "#study=" + encodeURIComponent(s.id)); } catch (e) { /* history API unavailable */ }
  }
  function closeStudy() {
    if (drawer.hidden || closing) return;
    var finish = function () {
      closing = null;
      drawer.hidden = true;
      backdrop.hidden = true;
      drawer.classList.remove("closing");
      backdrop.classList.remove("closing");
    };
    document.body.style.overflow = "";
    if (REDUCED) finish();
    else { drawer.classList.add("closing"); backdrop.classList.add("closing"); closing = setTimeout(finish, 280); }
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* history API unavailable */ }
    var id = nav[navI];
    if (dReturn && dReturn._stage) {
      var S = dReturn._stage, i = S.order.indexOf(id);
      if (i >= 0 && S.field.offsetParent) { S.setRoving(i, true); return; }
    }
    var row = ex.view === "list" && $('#rows tr[data-id="' + id + '"]');
    if (row) row.focus();
    else if (dReturn && dReturn.offsetParent) dReturn.focus();
  }
  $("#d-close").addEventListener("click", closeStudy);
  backdrop.addEventListener("click", closeStudy);
  $("#d-prev").addEventListener("click", function () { if (navI > 0) openStudy(nav[navI - 1]); });
  $("#d-next").addEventListener("click", function () { if (navI < nav.length - 1) openStudy(nav[navI + 1]); });
  drawer.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { e.preventDefault(); closeStudy(); return; }
    if (e.key === "ArrowRight" && e.target === $("#d-title") && navI < nav.length - 1) { openStudy(nav[navI + 1]); return; }
    if (e.key === "ArrowLeft" && e.target === $("#d-title") && navI > 0) { openStudy(nav[navI - 1]); return; }
    if (e.key === "Tab") {
      var f = $$('button:not([disabled]), a[href], #d-title', drawer).filter(function (x) { return x.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* =====================================================================
     Story: the chapters drive the stage (IntersectionObserver, no scroll listener)
     ===================================================================== */
  var steps = $$(".step");
  var STEP_NAMES = steps.map(function (s) { return s.getAttribute("data-step"); });
  var railBtns = $$("#rail button");
  function activeStep() {
    var act = steps[0];
    /* the wall gives way early, so the first chapter never runs over it */
    steps.forEach(function (st, i) { if (st.getBoundingClientRect().top < window.innerHeight * (i === 1 ? 0.8 : 0.55)) act = st; });
    return act.getAttribute("data-step");
  }
  var lastStep = null;
  function syncStep() {
    var s = activeStep();
    if (s === lastStep) return;
    lastStep = s;
    story.hideTip();
    if (s !== "hero") finishScan();
    steps.forEach(function (st) { st.classList.toggle("active", st.getAttribute("data-step") === s); });
    var idx = STEP_NAMES.indexOf(s) - 1;
    railBtns.forEach(function (b, i) {
      b.classList.toggle("on", i === idx);
      b.classList.toggle("done", i < idx);
      if (i === idx) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
    });
    if (!isPhone()) countStep(s);
    story.layout(s, !REDUCED);
  }
  if (HAS_IO) {
    var stepIO = new IntersectionObserver(syncStep, { threshold: [0, 0.25, 0.5, 0.75, 1] });
    steps.forEach(function (st) { stepIO.observe(st); });
    ["-55% 0px -44% 0px", "-80% 0px -19% 0px"].forEach(function (m) {
      var lineIO = new IntersectionObserver(syncStep, { rootMargin: m });
      steps.forEach(function (st) { lineIO.observe(st); });
    });
  }
  railBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      var name = b.getAttribute("data-go");
      var st = $('.step[data-step="' + name + '"]');
      window.scrollTo({ top: st.getBoundingClientRect().top + window.pageYOffset, behavior: REDUCED ? "auto" : "smooth" });
    });
  });

  /* ---- the audit scan: the hero squares arrive unread, a line sweeps across and reads each tier ---- */
  var scanning = null, scanRaf = 0;
  function finishScan() {
    if (!scanning) return;
    var S = scanning;
    scanning = null;
    cancelAnimationFrame(scanRaf);
    STUDIES.forEach(function (s) { S.markOf[s.id].classList.remove("unread"); });
    S.scan.style.opacity = "0";
  }
  function runScan(S, delay) {
    var box = S.heroBox, scanEl = S.scan, scanRead = $(".scan-read", scanEl);
    if (!box || REDUCED || !window.requestAnimationFrame) return;
    scanning = S;
    var cols = STUDIES.map(function (s) { return { id: s.id, x: S.geom[s.id].x + S.geom[s.id].s / 2, y: S.geom[s.id].y }; }).sort(function (a, b) { return a.x - b.x || a.y - b.y; });
    cols.forEach(function (c) { S.markOf[c.id].classList.add("unread"); });
    scanEl.style.transition = "opacity .4s";
    scanEl.style.height = (box.h + 12) + "px";
    var dur = 2300, t0 = null, k = 0;
    function frame(t) {
      if (!scanning) return;
      if (t0 === null) t0 = t;
      var e = t - t0 - delay;
      if (e < 0) { scanRaf = requestAnimationFrame(frame); return; }
      var p = Math.min(1, e / dur), q = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      var x = box.x + (box.w - 2) * q;
      scanEl.style.opacity = "1";
      scanEl.style.transform = "translate(" + x.toFixed(1) + "px," + (box.y - 6) + "px)";
      while (k < cols.length && cols[k].x <= x) { S.markOf[cols[k].id].classList.remove("unread"); k++; }
      scanRead.textContent = k + " of " + STUDIES.length + " read";
      scanRead.style.visibility = x - box.x > box.w * 0.55 ? "" : "hidden";
      if (p < 1) scanRaf = requestAnimationFrame(frame);
      else setTimeout(finishScan, 900);
    }
    scanRaf = requestAnimationFrame(frame);
  }

  /* =====================================================================
     The four axes in the corpus
     ===================================================================== */
  (function () {
    var AX = [
      { l: "I", name: "Intent", q: "What is removed", key: "intent", order: INTENT_ORDER },
      { l: "M", name: "Mechanism", q: "How the model is changed", key: "mech", order: MECH_ORDER },
      { l: "G", name: "Guarantee", q: "What is proved or measured about the result", key: "tier", order: TIER_ORDER },
      { l: "C", name: "Context", q: "Where the method operates", key: "ctx", order: CTX_ORDER }
    ];
    var h = "";
    AX.forEach(function (a) {
      var c = countBy(STUDIES, a.key);
      var rows = a.order.map(function (v) { return [v, c[v] || 0]; }).filter(function (r) { return r[1] > 0; });
      if (a.key !== "tier") rows.sort(function (x, y) { return (x[0] === NA) - (y[0] === NA) || y[1] - x[1]; });
      var max = Math.max.apply(null, rows.map(function (r) { return r[1]; }));
      h += '<div class="axis"><span class="axis-l" aria-hidden="true">' + a.l + "</span><h3>" + a.name + '</h3><p class="q">' + esc(a.q) + '</p><ul class="bars">';
      rows.forEach(function (r) {
        h += '<li><button type="button" aria-pressed="false" data-k="' + a.key + '" data-v="' + esc(r[0]) + '" data-n="' + r[1] + '"><span class="bl">' + esc(filtLabel(a.key, r[0])) + '</span><span class="bn">' + r[1] + '</span><span class="bb"' +
          (a.key === "tier" ? ' data-t="' + esc(r[0]) + '"' : "") + ' style="--w:' + (100 * r[1] / max).toFixed(1) + '%" aria-hidden="true"><i></i></span></button></li>';
      });
      h += "</ul></div>";
    });
    var ax = $("#axes");
    ax.innerHTML = h;
    onReveal(ax);
    ax.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-k]");
      if (!b) return;
      var k = b.getAttribute("data-k"), v = b.getAttribute("data-v");
      filt[k] = filt[k] === v ? "" : v;
      updateExplorer(false);
    });
    $("#axStrip").innerHTML = stripHtml();
    $("#footStrip").innerHTML = stripHtml();
  })();

  /* =====================================================================
     What the studies report, by tier: Figure 2 of the paper, recomputed from the coded data
     ===================================================================== */
  (function () {
    var tb = $("#evGrid"), cols = ["exact", "certified/distributional", "approximate", "no formal guarantee", NA];
    var EV_SHORT = { "exact": "Exact", "certified/distributional": "Cert.", "approximate": "Appr.", "no formal guarantee": "None" };
    EV_SHORT[NA] = "No method";
    function draw(gi) {
      var g = EV_GROUPS[gi], k = 0;
      var h = '<caption class="sr-only">' + esc(g.title) + " by guarantee tier. Each count is a button that shows the studies on the map.</caption><thead><tr><th scope=\"col\">" + esc(g.title) + "</th>";
      cols.forEach(function (t) { h += '<th scope="col">' + sw(t) + '<span class="lg">' + esc(t === NA ? "No method" : TIER_LABEL[t]) + '</span><span class="sm" aria-hidden="true">' + EV_SHORT[t] + "</span><small>" + tierCount(t) + "<span> studies</span></small></th>"; });
      h += "</tr></thead><tbody>";
      g.items.forEach(function (label, i) {
        h += '<tr><th scope="row">' + esc(label) + "</th>";
        cols.forEach(function (t) {
          var n = STUDIES.filter(function (s) { return s.tier === t && s[g.key][i] === 1; }).length;
          h += '<td><button type="button" data-i="' + i + '" data-t="' + esc(t) + '"' + (n ? "" : " disabled") + ' aria-label="' + esc(label + ", " + TIER_LABEL[t] + ": " + n + " of " + tierCount(t) + " studies") + '">' +
            '<span class="evdot" data-t="' + esc(t) + '" style="--r:' + Math.sqrt(n / tierCount(t)).toFixed(3) + ";--k:" + (k++) + '"></span><span>' + n + "</span></button></td>";
        });
        h += "</tr>";
      });
      tb.innerHTML = h + "</tbody>";
      tb.setAttribute("data-g", g.key);
    }
    draw(0);
    onReveal(tb);
    tb.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-t]");
      if (b) showInCorpus({ tier: b.getAttribute("data-t") }, tb.getAttribute("data-g") + ":" + b.getAttribute("data-i"));
    });
    $$("#evSeg button").forEach(function (b) {
      b.addEventListener("click", function () {
        var i = +b.getAttribute("data-ev");
        $("#evSeg").setAttribute("data-v", i);
        $$("#evSeg button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        tb.classList.remove("in");
        draw(i);
        void tb.offsetWidth;
        tb.classList.add("in");
      });
    });
  })();

  /* =====================================================================
     Classify a claim: the paper's decision tree, one rule at a time
     ===================================================================== */
  var TREE_TIERS = ["exact", "certified/distributional", "DP-bounded", "approximate", "no formal guarantee"];
  var wz = { at: 0, path: [], hit: -1 };
  var wzView = $("#wzViewport"), ladderEl = $("#ladder");
  ladderEl.innerHTML = TREE_TIERS.map(function (t, i) {
    var L = P.ladder[i], n = tierCount(t);
    return '<div class="rung" data-t="' + esc(t) + '"><button type="button" aria-expanded="false" aria-controls="rung' + i + '">' + esc(L.tier) + "<span>" + plural(n, "study", "studies") + '</span></button><div class="rung-body" id="rung' + i + '"><div><dl><dt>Formal object</dt><dd>' +
      esc(L.object) + "</dd><dt>Assumptions</dt><dd>" + esc(L.assumptions) + "</dd><dt>Supports</dt><dd>" + esc(L.supports) + "</dd><dt>Does not prove</dt><dd>" + esc(L.notprove) + "</dd><dt>Evidence to request</dt><dd>" + esc(L.artifact) + "</dd></dl></div></div></div>";
  }).join("");
  function openRung(i) {
    $$(".rung", ladderEl).forEach(function (r, j) {
      r.classList.toggle("open", j === i);
      $("button", r).setAttribute("aria-expanded", j === i ? "true" : "false");
    });
  }
  ladderEl.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    var r = b.closest(".rung");
    openRung(r.classList.contains("open") ? -1 : $$(".rung", ladderEl).indexOf(r));
  });
  $("#treeNotes").innerHTML = paras(P.ruleExtra) + "<p>" + esc(P.ladderNote) + "</p><p>The ladder is Table " + esc(P.refs.tierTable) + " of the paper.</p>";

  function wzCard() {
    var h;
    if (wz.hit < 0) {
      h = '<div class="wz-card"><p class="wz-step">Rule ' + (wz.at + 1) + " of " + TREE_TIERS.length + '</p><p class="wz-q">' + esc(P.rules[wz.at]) + "</p>" +
        '<div class="wz-actions"><button type="button" class="btn btn-primary" data-wz="yes">It applies</button>' +
        '<button type="button" class="btn" data-wz="no">It does not</button>' +
        (wz.at > 0 ? '<button type="button" class="btn btn-small wz-back" data-wz="back">' + icon("arrow-left") + "Back</button>" : "") + "</div></div>";
    } else {
      var t = TREE_TIERS[wz.hit], L = P.ladder[wz.hit], n = tierCount(t), marks = "";
      for (var k = 0; k < n; k++) marks += sw(t, k);
      h = '<div class="wz-card wz-result"><p class="wz-step">' + (wz.hit === TREE_TIERS.length - 1 ? "No earlier rule applies" : "Rule " + (wz.hit + 1) + " applies") + "</p>" +
        "<h3>" + esc(L.tier) + '</h3><p class="wz-count">' + (n ? n + " of the " + STUDIES.length + " coded studies are on this tier" : "No coded study is on this tier") + "</p>" +
        (n ? '<div class="tmarks" aria-hidden="true">' + marks + "</div>" : "") +
        (t === "DP-bounded" ? '<p class="note">' + esc(P.dpNote.join(" ")) + "</p>" : "") +
        '<div class="wz-actions"><button type="button" class="btn btn-primary" data-wz="see"' + (n ? "" : " hidden") + ">See these studies" + icon("arrow-right") + "</button>" +
        '<button type="button" class="btn" data-wz="reset">Start over</button></div></div>';
    }
    return h;
  }
  function wzPaint(dir) {
    var old = $(".wz-card:not(.leave)", wzView);
    var tmp = document.createElement("div");
    tmp.innerHTML = wzCard();
    var card = tmp.firstChild;
    if (old && !REDUCED) {
      old.classList.add("leave");
      setTimeout(function () { if (old.parentNode) old.parentNode.removeChild(old); }, 330);
      card.classList.add("enter");
      if (dir < 0) card.style.animationName = "wz-in-back";
    } else if (old) old.parentNode.removeChild(old);
    wzView.appendChild(card);
    var cur = wz.hit < 0 ? wz.at : wz.hit;
    $$(".rung", ladderEl).forEach(function (r, i) { r.classList.toggle("passed", wz.hit < 0 ? i < cur : i !== cur); });
    openRung(cur);
  }
  wzView.addEventListener("click", function (e) {
    var b = e.target.closest("[data-wz]");
    if (!b) return;
    var a = b.getAttribute("data-wz"), dir = 1;
    if (a === "yes") { wz.path.push("yes"); wz.hit = wz.at; }
    else if (a === "no") {
      wz.path.push("no");
      wz.at++;
      if (wz.at === TREE_TIERS.length - 1) wz.hit = wz.at;
    } else if (a === "back") { wz.path.pop(); wz.at = Math.max(0, wz.at - 1); dir = -1; }
    else if (a === "reset") { wz = { at: 0, path: [], hit: -1 }; dir = -1; }
    else if (a === "see") {
      showInCorpus({ tier: TREE_TIERS[wz.hit] });
      return;
    }
    wzPaint(dir);
    var f = $(".wz-card:not(.leave) [data-wz]", wzView);
    if (f) f.focus({ preventScroll: true });
  });
  wzPaint(0);

  /* =====================================================================
     Case study: the audit file and the paper's reading
     ===================================================================== */
  (function () {
    /* the case's central numbers, from the second pair of Figure 6 */
    var pr = P.pairs[1], val = {};
    pr.points.forEach(function (q) { val[q.el] = q; });
    $("#attack").innerHTML = "<h3>Share of Harry Potter questions the model answers correctly</h3><dl class=\"atk\">" +
      [["reference", "Original model", ""], ["reported", "After unlearning", "rep"], ["stress", "Under attack, questions seen", "str"], ["stress2", "Under attack, held out", "str"]].map(function (r, i) {
        return "<dt>" + r[1] + '</dt><dd><span class="ab ' + r[2] + '" style="--w:' + (100 * val[r[0]].v / val.reference.v).toFixed(1) + "%;--k:" + i + '"></span><b>' + esc(val[r[0]].shown) + "%</b></dd>";
      }).join("") + "</dl><figcaption>Schwinn et al. (2024), an embedding-space attack with full access to the weights, on their 55 questions.</figcaption>";
    onReveal($("#attack"));

    var claim = P.claim.replace(/\s*\(Microsoft, 2023\)\.?$/, "");
    var heads = ["Finding or code", "What an auditor can inspect", "What is not available"];
    var h = '<header class="df-head"><div><p class="df-title">Llama2-7b-WhoIsHarryPotter</p>' +
      '<blockquote class="df-claim">' + esc(claim) + ".<small>Microsoft (2023)</small></blockquote></div>" +
      '<p class="stamp">No formal<br>guarantee</p></header>' +
      '<table class="df-table"><thead><tr><th scope="col">Element</th>' + heads.map(function (x) { return '<th scope="col">' + x + "</th>"; }).join("") + "</tr></thead><tbody>";
    P.caseRows.forEach(function (r, i) {
      h += '<tr><th scope="row">' + esc(r.element) + '</th><td data-h="' + heads[0] + '">' + esc(cap(r.finding)) + '<span class="src">' + esc(r.source.replace(/^\(|\)$/g, "")) + "</span></td>" +
        '<td data-h="' + heads[1] + '">' + esc(r.inspect) + '</td><td data-h="' + heads[2] + '"><span class="redact" style="--k:' + i + '">' + esc(r.missing) + "</span></td></tr>";
    });
    h += '</tbody></table><p class="df-foot"><b>Table ' + esc(P.refs.caseTable) + "</b>" + esc(P.caseCaption) + "</p>";
    var dos = $("#dossier");
    dos.innerHTML = h;
    onReveal(dos);

    /* the paper's reading, one part at a time, broken into short paragraphs of three sentences */
    function shortParas(x) {
      var sent = x.replace(/\b(et al|p|pp|Eq|vs|No)\. /g, "$1.\u0001").replace(/([.!?]) (?=[A-Z])/g, "$1\u0002").split("\u0002"), out = [];
      for (var i = 0; i < sent.length; i += 3) out.push(sent.slice(i, i + 3).join(" ").replace(/\u0001/g, " "));
      if (out.length > 1 && out[out.length - 1].length < 90) out.splice(-2, 2, out[out.length - 2] + " " + out[out.length - 1]);
      return paras(out);
    }
    var parts = P.case.parts.map(function (p) { return { t: p.title.replace(/\.$/, ""), x: p.text }; });
    if (P.case.closing) parts.unshift({ t: "What the case shows", x: P.case.closing });
    var tabs = $("#rdTabs"), body = $("#rdBody");
    tabs.innerHTML = parts.map(function (p, i) { return '<button type="button" role="tab" id="rd' + i + '" aria-controls="rdBody" data-i="' + i + '">' + esc(p.t) + "</button>"; }).join("");
    function show(i, focus) {
      $$("button", tabs).forEach(function (b, j) { b.setAttribute("aria-selected", i === j ? "true" : "false"); b.tabIndex = i === j ? 0 : -1; if (focus && i === j) b.focus(); });
      body.setAttribute("aria-labelledby", "rd" + i);
      body.innerHTML = shortParas(parts[i].x) + (/Figure 5/.test(parts[i].x) ? '<button type="button" class="btn btn-small" data-fig="case_evidence">' + icon("arrows-out") + "Open Figure 5</button>" : "");
      body.classList.remove("swap"); void body.offsetWidth; body.classList.add("swap");
    }
    tabs.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      show(+b.getAttribute("data-i"));
      if (window.innerWidth <= 1040) body.scrollIntoView({ block: "nearest", behavior: REDUCED ? "auto" : "smooth" });
    });
    tabs.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      show((+e.target.getAttribute("data-i") + d + parts.length) % parts.length, true);
    });
    show(0);
  })();

  /* =====================================================================
     Stress tests: each claim's reported value slides to its value under stress
     as the row scrolls through the viewport
     ===================================================================== */
  function sym(el, x, y, r) {
    if (el === "reported") return '<circle class="p-rep" cx="' + x + '" cy="' + y + '" r="' + r + '"/>';
    if (el === "stress") return '<path class="p-str" d="M' + x + " " + (y - r - 1.5) + "L" + (x + r + 1.5) + " " + y + "L" + x + " " + (y + r + 1.5) + "L" + (x - r - 1.5) + " " + y + 'Z"/>';
    if (el === "stress2") return '<rect class="p-str2" x="' + (x - r) + '" y="' + (y - r) + '" width="' + 2 * r + '" height="' + 2 * r + '"/>';
    return '<rect class="ref" x="' + (x - 1.5) + '" y="' + (y - 9) + '" width="3" height="18" rx="1"/>';
  }
  var pairState = [];
  function pairSvg(p, W) {
    var padL = 14, padR = 14, y = 22;
    var X = function (v) { return padL + (W - padL - padR) * (v - p.min) / (p.max - p.min); };
    var pt = {};
    p.points.forEach(function (q) { pt[q.el] = q; });
    var a = X(pt.reported.v), b = X(pt.stress.v);
    var s = '<svg viewBox="0 0 ' + W + ' 58" preserveAspectRatio="none" role="img" aria-label="' + esc(p.metric) + ": " + p.points.map(function (q) { return P.pairLegend[q.el] + " " + q.shown; }).join(", ") + '">';
    s += '<line class="ax" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y + '" y2="' + y + '"/>';
    [0.25, 0.5, 0.75].forEach(function (f) { var tx = padL + (W - padL - padR) * f; s += '<line class="tick" x1="' + tx + '" x2="' + tx + '" y1="' + (y - 3) + '" y2="' + (y + 3) + '"/>'; });
    s += '<text class="axl" x="' + padL + '" y="' + (y + 32) + '" text-anchor="middle">' + esc(String(p.min)) + "</text>";
    s += '<text class="axl" x="' + (W - padR) + '" y="' + (y + 32) + '" text-anchor="middle">' + esc(String(p.max)) + "</text>";
    s += '<g class="g-late">';
    if (pt.reference) s += sym("reference", X(pt.reference.v), y, 5) + '<text x="' + X(pt.reference.v) + '" y="' + (y - 13) + '" text-anchor="middle" class="axl">' + esc(pt.reference.shown) + "</text>";
    if (pt.stress2) s += sym("stress2", X(pt.stress2.v), y, 4.5) + '<text x="' + X(pt.stress2.v) + '" y="' + (y + 32) + '" text-anchor="middle">' + esc(pt.stress2.shown) + "</text>";
    s += "</g>";
    s += '<rect class="gap-band" x="' + Math.min(a, b) + '" y="' + (y - 6) + '" width="0" height="12"/>';
    s += '<line class="arrow" x1="' + a + '" x2="' + a + '" y1="' + y + '" y2="' + y + '"/>';
    s += '<g class="g-rep">' + sym("reported", a, y, 5) + '<text x="' + a + '" y="' + (y + 19) + '" text-anchor="middle">' + esc(pt.reported.shown) + "</text></g>";
    s += '<g class="g-str">' + sym("stress", b, y, 5) + '<text class="str-val" x="' + b + '" y="' + (y + 19) + '" text-anchor="middle">' + esc(pt.stress.shown) + "</text></g>";
    return { svg: s + "</svg>", a: a, b: b, rep: pt.reported, str: pt.stress };
  }
  function decimals(s) { var m = String(s).match(/\.(\d+)$/); return m ? m[1].length : 0; }
  function setPair(i, p) {
    var st = pairState[i];
    if (!st || !st.el) return;
    st.p = p;
    var e = 1 - Math.pow(1 - p, 3);
    var x = st.a + (st.b - st.a) * e;
    var dir = st.b >= st.a ? 1 : -1;
    st.str.setAttribute("transform", "translate(" + (x - st.b).toFixed(1) + " 0)");
    st.arrow.setAttribute("x2", (Math.abs(x - st.a) > 14 ? x - dir * 8 : st.a).toFixed(1));
    st.arrow.setAttribute("x1", (Math.abs(x - st.a) > 14 ? st.a + dir * 6 : st.a).toFixed(1));
    st.band.setAttribute("x", Math.min(st.a, x).toFixed(1));
    st.band.setAttribute("width", Math.abs(x - st.a).toFixed(1));
    st.late.style.opacity = e > 0.85 ? "1" : String(Math.max(0, (e - 0.5) / 0.35));
    if (st.numeric) {
      var v = st.repV + (st.strV - st.repV) * e;
      st.val.textContent = p >= 1 ? st.strShown : v.toFixed(st.dec);
    }
    st.repLbl.style.opacity = Math.abs(x - st.a) < 26 && p > 0.02 ? "0" : "1";
  }
  function sizePairs() {
    $$(".pchart").forEach(function (el) {
      var i = +el.getAttribute("data-i"), W = Math.max(200, Math.floor(el.clientWidth));
      var r = pairSvg(P.pairs[i], W);
      el.innerHTML = r.svg;
      var prev = pairState[i] ? pairState[i].p : (MOTION && ST ? 0 : 1);
      var numeric = /^-?\d+(\.\d+)?$/.test(String(r.rep.shown)) && /^-?\d+(\.\d+)?$/.test(String(r.str.shown));
      pairState[i] = { el: el, a: r.a, b: r.b, p: prev, str: $(".g-str", el), arrow: $(".arrow", el), band: $(".gap-band", el), late: $(".g-late", el),
        val: $(".str-val", el), repLbl: $(".g-rep text", el), numeric: numeric, repV: +r.rep.shown, strV: +r.str.shown, strShown: r.str.shown, dec: decimals(r.str.shown) };
      setPair(i, prev);
    });
  }
  (function drawPairs() {
    var box = $("#pairs");
    var f = P.figs.conflict_pairs;
    if (!P.pairsVerified) { box.innerHTML = figHtml("conflict_pairs"); return; }
    var h = "", grp = "";
    P.pairs.forEach(function (p, i) {
      if (p.group !== grp) { h += '<div class="pgroup">' + esc(p.group) + "</div>"; grp = p.group; }
      h += '<div class="prow" data-i="' + i + '"><div><div class="pt">' + esc(p.title) + '</div><div class="pm">' + esc(p.metric) + '</div></div><div class="pchart" data-i="' + i + '"></div></div>';
    });
    box.innerHTML = h;
    sizePairs();
    if (MOTION && ST) {
      $$(".prow", box).forEach(function (row) {
        var i = +row.getAttribute("data-i");
        ST.create({ trigger: row, start: "top 88%", end: "top 48%", onUpdate: function (self) { setPair(i, self.progress); },
          onLeave: function () { setPair(i, 1); } });
      });
    }
    var t = null, lastPW = window.innerWidth;
    window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(function () { if (window.innerWidth !== lastPW) { lastPW = window.innerWidth; sizePairs(); } }, 150); });
    var leg = '<svg viewBox="0 0 16 14" aria-hidden="true">';
    var L = P.pairLegend;
    var item = function (el) { return "<li>" + leg + sym(el, 8, 7, 4.5) + "</svg>" + esc(L[el]) + "</li>"; };
    $("#pairsLegend").innerHTML = "<ul>" + item("reported") + item("stress") + item("stress2") + item("reference") + "</ul>";
    $("#pairsFoot").innerHTML = "<p><b>Figure " + esc(f.number) + "</b>" + esc(f.caption) + ' <button type="button" class="textbtn" data-fig="conflict_pairs">See the figure as printed</button></p>';
  })();
  (function () {
    $("#ctabTitle").textContent = "Table " + P.refs.conflictTable + ". " + P.conflictTableCaption;
    $("#versus").innerHTML = P.conflictRows.map(function (r, i) {
      return '<article class="vs reveal" style="--rd:' + i * 80 + 'ms"><div class="side"><h4>Claim and reported result</h4><p>' + esc(r.claim) + '</p></div><div class="mid" aria-hidden="true">vs</div>' +
        '<div class="side"><h4>Counter-evidence and reported result</h4><p>' + esc(r.counter) + "</p></div>" +
        '<div class="meta"><span><b>What differs:</b> ' + esc(r.differs) + "</span><span><b>Where they differ:</b> " + esc(r.where) + "</span></div></article>";
    }).join("");
  })();

  /* =====================================================================
     Figure gallery: scroll-snap track with drag and buttons
     ===================================================================== */
  (function () {
    var gal = $("#gallery");
    var names = Object.keys(P.figs).sort(function (a, b) { return +P.figs[a].number - +P.figs[b].number; });
    gal.innerHTML = names.map(function (n) { return figHtml(n); }).join("");
    var figs = $$(".fig", gal);
    function leftOf(f) { return f.offsetLeft - figs[0].offsetLeft; }
    function at() { var b = 0; figs.forEach(function (f, i) { if (Math.abs(leftOf(f) - gal.scrollLeft) < Math.abs(leftOf(figs[b]) - gal.scrollLeft)) b = i; }); return b; }
    function sync() {
      var max = gal.scrollWidth - gal.clientWidth - 2;
      $("#galPrev").disabled = gal.scrollLeft <= 2;
      $("#galNext").disabled = gal.scrollLeft >= max;
    }
    function go(d) { gal.scrollTo({ left: leftOf(figs[Math.max(0, Math.min(figs.length - 1, at() + d))]), behavior: REDUCED ? "auto" : "smooth" }); }
    $("#galPrev").addEventListener("click", function () { go(-1); });
    $("#galNext").addEventListener("click", function () { go(1); });
    gal.addEventListener("scroll", function () { window.requestAnimationFrame(sync); }, { passive: true });
    gal.addEventListener("keydown", function (e) {
      if (e.target !== gal) return;
      if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    });
    var down = null;
    gal.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      down = { x: e.clientX, left: gal.scrollLeft };
      dragMoved = false;
    });
    window.addEventListener("pointermove", function (e) {
      if (!down) return;
      var dx = e.clientX - down.x;
      if (!dragMoved && Math.abs(dx) > 6) { dragMoved = true; gal.classList.add("dragging"); }
      if (dragMoved) gal.scrollLeft = down.left - dx;
    });
    window.addEventListener("pointerup", function () {
      if (!down) return;
      down = null;
      if (dragMoved) {
        var target = leftOf(figs[at()]);
        gal.classList.remove("dragging");
        gal.scrollTo({ left: target, behavior: REDUCED ? "auto" : "smooth" });
        setTimeout(function () { dragMoved = false; }, 0);
      }
    });
    sync();
    window.addEventListener("resize", sync);
  })();

  /* =====================================================================
     Survey comparison matrix
     ===================================================================== */
  var CRIT_GROUPS = [["Settings covered", 5], ["Organization", 3], ["Evidence", 3], ["Method", 2]];
  var CRIT_SHORT = ["Centralized", "Federated", "Graph", "LLM", "Generative", "Target vs. mechanism", "Guarantee axis", "Context axis",
    "Formal vs. empirical", "Audit evidence", "Threats", "Search protocol", "Inter-coder agreement"];
  var RULES = [
    ["Covers centralized unlearning", "A section or subsection treats unlearning of a single centrally trained model", "Discussed only in passing or as background"],
    ["Covers federated unlearning", "A section or subsection on federated unlearning", "Mentioned with at least one federated method, no section"],
    ["Covers graph unlearning", "A section or subsection on graph unlearning", "Mentioned with at least one graph method, no section"],
    ["Covers LLM unlearning", "A section or subsection on LLM unlearning", "Mentioned with at least one LLM method, no section"],
    ["Covers generative-model unlearning (image or multimodal generation)", "A section or subsection on diffusion, image, or multimodal generative models", "Mentioned with at least one such method, no section"],
    ["Separates the deletion target from the mechanism", "The survey's taxonomy has a dimension for what is removed (for example sample, class, client, concept) distinct from how it is removed", "The target is discussed but not used as a separate organizing dimension"],
    ["Treats the formal guarantee as its own axis", "Methods are classified by the kind of guarantee (exact, certified, DP, approximate) as a dimension of the taxonomy", "Guarantees are discussed for some methods, not used to classify all"],
    ["Treats the deployment context as its own axis", "Methods are classified by setting or context as a dimension of the taxonomy", "Settings discussed in separate sections without being a classification dimension"],
    ["Separates formal guarantees from empirical verification", "The text states that empirical tests or metrics do not establish formal guarantees, or keeps the two in separate parts", "Both are discussed, the distinction is made only in passing"],
    ["Covers audit artifacts or deployment evidence", "Discusses what an auditor, regulator, or user can inspect or verify for a deployed system (logs, proofs, third-party verification, model cards, deployment reports)", "Mentions auditing or deployment without discussing evidence"],
    ["Covers security threats to the unlearning pipeline", "A section on attacks against unlearning (for example privacy leakage through unlearning, poisoning, malicious requests)", "Mentions such threats without a section"],
    ["States a search and selection protocol", "Names the databases or sources, the search terms or strings, and the date or period, and selection criteria", "Gives some of these (for example a period or seed works)"],
    ["Reports inter-coder agreement", "Reports an agreement statistic for classification or screening", "Mentions multiple reviewers or cross-checking without a statistic"]
  ];
  var CODE_LABEL = { full: "Full", partial: "Partial", absent: "Absent" };
  var groupStart = {};
  (function () { var c = 0; CRIT_GROUPS.forEach(function (g) { groupStart[c] = true; c += g[1]; }); })();
  function splitSurvey(name) { var m = name.match(/^(.*?\(\d{4}\)),\s*(.*)$/); return m ? [m[1], m[2]] : [name, ""]; }
  function surveyRow(s, si, ours) {
    var nm = splitSurvey(s.name);
    var h = "<tr" + (ours ? ' class="ours"' : "") + '><th class="sv" scope="row">' + esc(nm[0]) + (nm[1] ? "<small>" + esc(nm[1]) + "</small>" : "") + "</th>";
    s.cells.forEach(function (cell, j) {
      h += '<td data-col="' + j + '" class="cell' + (groupStart[j] ? " sep" : "") + '"><button type="button" aria-pressed="false" data-s="' + si + '" data-c="' + j + '" aria-label="' +
        esc(nm[0] + ", " + CRIT_SHORT[j] + ": " + CODE_LABEL[cell.c]) + '"><span class="cm ' + cell.c + '" style="--k:' + (si + j) + '" aria-hidden="true"></span></button></td>';
    });
    return h + "</tr>";
  }
  (function buildGrid() {
    var h = '<caption class="sr-only">Survey comparison. Each cell is a button that shows its evidence beside the table.</caption><thead><tr class="grp"><th class="sv" scope="col" rowspan="2">Survey</th>';
    CRIT_GROUPS.forEach(function (gr) { h += '<th scope="colgroup" colspan="' + gr[1] + '" class="sep">' + esc(gr[0]) + "</th>"; });
    h += "</tr><tr>";
    CRIT_SHORT.forEach(function (n, j) { h += '<th scope="col" data-col="' + j + '" class="' + (groupStart[j] ? "sep" : "") + '" title="' + esc(RULES[j][0]) + '"><span>' + esc(n) + "</span></th>"; });
    h += "</tr></thead><tbody>";
    var idx = 0;
    SV.groups.forEach(function (gr) {
      h += '<tr class="gh"><th colspan="14" scope="rowgroup">' + esc(gr[0]) + "</th></tr>";
      for (var k = 0; k < gr[1]; k++, idx++) h += surveyRow(SV.surveys[idx], idx, false);
    });
    for (; idx < SV.surveys.length; idx++) h += surveyRow(SV.surveys[idx], idx, true);
    h += '<tr class="totals"><th class="sv" scope="row">Surveys with full coverage (of 15)</th>';
    SV.fullCounts.forEach(function (n, j) { h += '<td data-col="' + j + '" class="' + (groupStart[j] ? "sep" : "") + '">' + n + "</td>"; });
    $("#sgrid").innerHTML = h + "</tr></tbody>";
  })();
  function showCell(si, j) {
    var s = SV.surveys[si], cell = s.cells[j], nm = splitSurvey(s.name);
    var h = "<h3>" + esc(nm[0]) + "</h3>" + (nm[1] ? '<p class="stitle">' + esc(nm[1]) + "</p>" : "");
    h += '<p class="codeline"><span class="cm ' + cell.c + '" aria-hidden="true"></span>' + esc(CRIT_SHORT[j]) + ": " + esc(CODE_LABEL[cell.c]) + "</p>";
    h += '<p class="crule">' + esc(RULES[j][0]) + ". Full: " + esc(RULES[j][1]) + ". Partial: " + esc(RULES[j][2]) + ".</p>";
    if (cell.c === "absent") {
      var terms = (cell.t || "").split(";").map(function (x) { return x.trim(); }).filter(Boolean);
      h += "<p>Terms searched in the survey's text:</p><ul class=\"terms\">" + terms.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>";
    } else {
      if (cell.q) h += "<blockquote>" + esc(cell.q) + "</blockquote>";
      else if (s.name === "This paper") h += '<p class="muted">The authors\' own assessment. The location gives the part of this paper that meets the criterion.</p>';
      if (cell.l) h += '<p class="loc">' + esc(cell.l) + "</p>";
    }
    var cd = $("#cellDetail");
    cd.innerHTML = h;
    cd.classList.remove("swap"); void cd.offsetWidth; cd.classList.add("swap");
    $$("#sgrid button[aria-pressed]").forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
    var btn = $('#sgrid button[data-s="' + si + '"][data-c="' + j + '"]');
    if (btn) btn.setAttribute("aria-pressed", "true");
  }
  onReveal($("#matrixWrap"));
  /* start with this paper's guarantee-axis cell so the panel is never empty */
  showCell(SV.surveys.length - 1, 6);
  var sgrid = $("#sgrid"), hlCol = null;
  function colHl(j) {
    if (hlCol === j) return;
    $$(".colhl", sgrid).forEach(function (x) { x.classList.remove("colhl"); });
    hlCol = j;
    if (j != null) $$('[data-col="' + j + '"]', sgrid).forEach(function (x) { x.classList.add("colhl"); });
  }
  sgrid.addEventListener("mouseover", function (e) { var c = e.target.closest("[data-col]"); colHl(c ? c.getAttribute("data-col") : null); });
  sgrid.addEventListener("mouseleave", function () { colHl(null); });
  sgrid.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-s]");
    if (!b) return;
    showCell(+b.getAttribute("data-s"), +b.getAttribute("data-c"));
    if (window.innerWidth <= 1240) $("#cellDetail").scrollIntoView({ block: "nearest", behavior: REDUCED ? "auto" : "smooth" });
  });
  sgrid.addEventListener("keydown", function (e) {
    var b = e.target.closest("button[data-s]");
    if (!b) return;
    var si = +b.getAttribute("data-s"), j = +b.getAttribute("data-c");
    var d = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key];
    if (!d) return;
    var n = $('#sgrid button[data-s="' + (si + d[0]) + '"][data-c="' + (j + d[1]) + '"]');
    if (n) { e.preventDefault(); n.focus(); }
  });

  /* ---------------- BibTeX copy ---------------- */
  $("#copyBib").addEventListener("click", function () {
    var t = $("#bibtex").textContent, b = this, label = $("span", b), use = $("use", b);
    function done() {
      label.textContent = "Copied";
      use.setAttribute("href", "#i-check");
      b.classList.add("ok");
      setTimeout(function () { label.textContent = "Copy BibTeX"; use.setAttribute("href", "#i-copy"); b.classList.remove("ok"); }, 1800);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function () { label.textContent = "Select the text to copy"; });
  });

  /* ---------------- Menu for narrow screens ---------------- */
  var menu = $("#menu");
  $("#menuBtn").addEventListener("click", function () { menu.showModal(); });
  $("#menuClose").addEventListener("click", function () { menu.close(); });
  menu.addEventListener("click", function (e) { if (e.target.closest("a")) menu.close(); });

  /* ---------------- Header: border on scroll, active section with a sliding indicator ---------------- */
  var bar = $("#bar"), navEl = $("#nav"), navInd = $("#navInd"), activeLink = null;
  function moveNavInd() {
    if (!activeLink || !navEl.offsetParent) { navInd.classList.remove("on"); return; }
    navInd.style.setProperty("--x", activeLink.offsetLeft + "px");
    navInd.style.setProperty("--w", activeLink.offsetWidth + "px");
    navInd.classList.add("on");
  }
  if (HAS_IO) {
    var sentinel = document.createElement("div");
    sentinel.style.cssText = "position:absolute;top:0;left:0;width:1px;height:8px;pointer-events:none";
    document.body.prepend(sentinel);
    new IntersectionObserver(function (es) { bar.classList.toggle("scrolled", !es[0].isIntersecting); }).observe(sentinel);
    var secIO = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var id = e.target.id;
        activeLink = null;
        $$("a", navEl).forEach(function (a) {
          var on = a.getAttribute("data-sec") === id;
          a.classList.toggle("on", on);
          if (on) { a.setAttribute("aria-current", "true"); activeLink = a; } else a.removeAttribute("aria-current");
        });
        moveNavInd();
      });
    }, { rootMargin: "-45% 0px -54% 0px" });
    $$("main > section[id]").forEach(function (s) { secIO.observe(s); });
  }

  /* ---------------- Reveal on scroll ---------------- */
  $$(".reveal").forEach(function (el) {
    var sib = el.parentNode ? $$(":scope > .reveal", el.parentNode) : [];
    if (!el.style.getPropertyValue("--rd") && sib.length > 1) el.style.setProperty("--rd", Math.min(4, sib.indexOf(el)) * 80 + "ms");
    onReveal(el);
  });

  /* ---------------- Headlines: lines rise out of a mask (SplitText), static without it ---------------- */
  function splitHeadings() {
    $$("h2.split").forEach(function (h) {
      if (!MOTION || !SPLIT || !ST) { h.classList.add("ready"); return; }
      var sp = SPLIT.create(h, { type: "lines", mask: "lines", linesClass: "ln" });
      h.classList.add("ready");
      G.set(sp.lines, { yPercent: 105 });
      ST.create({ trigger: h, start: "top 88%", once: true, onEnter: function () {
        G.to(sp.lines, { yPercent: 0, duration: 1.1, ease: "expo.out", stagger: 0.09, onComplete: function () { sp.revert(); } });
      } });
    });
  }
  function heroDisplay() {
    var d = $("#display");
    if (!MOTION || !SPLIT) { d.classList.add("ready"); return; }
    var sp = SPLIT.create(d, { type: "chars", mask: "chars" });
    d.classList.add("ready");
    G.from(sp.chars, { yPercent: 110, duration: 1.15, ease: "expo.out", stagger: 0.028, delay: 0.1, onComplete: function () { sp.revert(); } });
  }

  /* ---------------- Start ---------------- */
  renderList();
  renderFilters();
  story.layout("hero", false);
  syncStep();
  buildPhone();
  if (isPhone()) {
    $$(".step[data-step]").forEach(function (st) { onReveal($(".stats", st), function () { countStep(st.getAttribute("data-step")); }); });
  }
  xs.layout(exScene(), false);
  var started = false;
  function start() {
    if (started) return;
    started = true;
    heroDisplay();
    splitHeadings();
    if (ST) ST.refresh();
    if (REDUCED) { $("#marks").classList.remove("intro"); return; }
    /* the wall arrives unread, then the audit line reads the tiers from left to right */
    var S = isPhone() && phoneStages ? phoneStages.hero : story, marks = S === story ? $("#marks") : null;
    S.layout(S === story ? story.scene : "hero", false);
    if (marks) {
      STUDIES.forEach(function (st) { var p = S.geom[st.id]; S.markOf[st.id].style.setProperty("--d", (p ? p.d : 0) + "ms"); });
      requestAnimationFrame(function () { requestAnimationFrame(function () { marks.classList.remove("intro"); }); });
      setTimeout(function () { if (story.scene === "hero") STUDIES.forEach(function (st) { S.markOf[st.id].style.setProperty("--d", "0ms"); }); }, 1100);
    }
    if (S.scene === "hero") runScan(S, 650);
  }
  /* the explorer's squares pop in the first time it is seen */
  if (!REDUCED) {
    $("#xmarks").classList.add("intro");
    onReveal($("#xfield"), function () {
      STUDIES.forEach(function (st) { var p = xs.geom[st.id]; xs.markOf[st.id].style.setProperty("--d", (p ? p.d * 1.2 : 0) + "ms"); });
      requestAnimationFrame(function () { requestAnimationFrame(function () { $("#xmarks").classList.remove("intro"); }); });
      setTimeout(function () { STUDIES.forEach(function (st) { xs.markOf[st.id].style.setProperty("--d", "0ms"); }); }, 1400);
    });
  }
  /* labels and splits are measured in Archivo; start once the fonts are in */
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      if (story.scene !== "hero") story.layout(story.scene, false);
      if (phoneStages) Object.keys(phoneStages).forEach(function (k) { phoneStages[k].layout(k, false); });
      xs.layout(exScene(), false);
      start();
    });
    setTimeout(start, 1500);
  } else start();

  var rz = null, lastW = window.innerWidth;
  window.addEventListener("resize", function () {
    clearTimeout(rz);
    rz = setTimeout(function () {
      if (story.scene === "hero") finishScan();
      story.layout(story.scene, false);
      buildPhone();
      if (phoneStages && isPhone()) Object.keys(phoneStages).forEach(function (k) { phoneStages[k].layout(k, false); });
      if (!$("#xfield").hidden) xs.layout(exScene(), false);
      if (Math.abs(window.innerWidth - lastW) > 40) { lastW = window.innerWidth; }
      moveNavInd();
    }, 120);
  });

  var m = location.hash.match(/^#study=(.+)$/);
  if (m && byId[decodeURIComponent(m[1])]) {
    var id = decodeURIComponent(m[1]);
    $("#corpus").scrollIntoView();
    openStudy(id, STUDIES.map(function (s) { return s.id; }), null);
  }
  /* exposed for the page checks only */
  window.__stage = { story: story, explorer: xs, sync: syncStep, labels: function () { return $$(".lab", $("#labels")).map(function (l) { return l.textContent; }); } };
})();
