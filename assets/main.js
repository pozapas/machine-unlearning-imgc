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
  var REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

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

  function isMethod(s) { return s.type === METHOD; }
  function mechLabel(m) { return m === NA ? "Not applicable" : cap(m); }
  function sw(t) { return '<span class="sw" data-t="' + esc(t) + '" aria-hidden="true"></span>'; }
  function shortAuthors(a) {
    var l = a.split(";").map(function (x) { return x.trim(); }).filter(Boolean);
    return l.length === 1 ? l[0] : l.length === 2 ? l[0] + " and " + l[1] : l[0] + " et al.";
  }
  function byTierYear(a, b) {
    var d = TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier);
    return d || (+a.year - +b.year) || (a.title < b.title ? -1 : 1);
  }

  /* ---------------- Theme ---------------- */
  var toggle = $("#themeToggle");
  function syncToggle() {
    var dark = document.documentElement.getAttribute("data-theme") === "dark";
    toggle.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
  }
  toggle.addEventListener("click", function () {
    var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("theme", next); } catch (e) { /* private mode */ }
    syncToggle();
  });
  syncToggle();

  /* ---------------- The paper's own text ---------------- */
  function paras(list) { return list.map(function (t) { return "<p>" + esc(t) + "</p>"; }).join(""); }
  var TEXT = {
    s2: paras(P.steps.s2.concat(P.steps.caveat)), s3: paras(P.steps.s3), s4: paras(P.steps.s4), s5: paras(P.steps.s5),
    abstract: esc(P.abstract), formal_def: esc(P.steps.formal_def), caseIntro: esc(P.case.intro), conflictIntro: paras(P.conflictIntro)
  };
  $$("[data-text]").forEach(function (el) { el.innerHTML = TEXT[el.getAttribute("data-text")] || ""; });

  /* ---------------- Figures, each beside its topic ---------------- */
  var FIGFILES = {};
  var viewer = $("#viewer"), vReturn = null;
  function figHtml(name) {
    var f = P.figs[name];
    FIGFILES[name] = f;
    return '<figure class="fig"><button type="button" data-fig="' + name + '" aria-label="Enlarge Figure ' + esc(f.number) + '">' +
      '<img src="figures/' + name + '.png" alt="' + esc(f.alt) + '" loading="lazy" decoding="async"></button>' +
      "<figcaption><b>Figure " + esc(f.number) + ".</b> " + esc(f.caption) + "</figcaption></figure>";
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
  document.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-fig]");
    if (b) openFig(b.getAttribute("data-fig"), b);
  });
  $("#v-close").addEventListener("click", function () { viewer.close(); });
  viewer.addEventListener("close", function () { if (vReturn) vReturn.focus(); });
  viewer.addEventListener("click", function (e) { if (e.target === viewer) viewer.close(); });
  $("#tierFigs").innerHTML = figHtml("tier_evidence_coded") + figHtml("tier_evidence");
  $("#mapFigs").innerHTML = figHtml("evidence_map") + figHtml("federated_space");
  $("#caseFig").innerHTML = figHtml("case_evidence");

  /* =====================================================================
     The stage: 132 marks, one per coded study
     ===================================================================== */
  var field = $("#field"), marksEl = $("#marks"), labelsEl = $("#labels"), tip = $("#tip");
  field.setAttribute("role", "group");
  var markOf = {};
  STUDIES.forEach(function (s) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "mk";
    b.tabIndex = -1;
    b.setAttribute("data-t", s.tier);
    b.setAttribute("data-id", s.id);
    b.setAttribute("aria-label", s.title + ", " + s.year + ". " + TIER_LABEL[s.tier] + ".");
    marksEl.appendChild(b);
    markOf[s.id] = b;
  });
  var byId = {};
  STUDIES.forEach(function (s) { byId[s.id] = s; });

  /* Legend at the bottom of the stage, with counts over all 132 studies */
  $("#legend").innerHTML = TIER_ORDER.map(function (t) {
    var n = STUDIES.filter(function (s) { return s.tier === t; }).length;
    return "<li>" + sw(t) + esc(TIER_LABEL[t]) + ' <span class="n">' + n + "</span></li>";
  }).join("");

  /* ---- explorer state ---- */
  var ex = { group: "ctx", hl: "", q: "", view: "marks", sort: "title", dir: 1 };
  function textMatch(s) {
    if (!ex.q) return true;
    var hay = (s.title + " " + s.authors + " " + s.venue).toLowerCase();
    return ex.q.split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
  }
  function hlMatch(s) {
    if (!ex.hl) return true;
    var p = ex.hl.split(":");
    return s[p[0]][+p[1]] === 1;
  }
  function exMatch(s) { return textMatch(s) && hlMatch(s); }

  /* ---- scenes: how the marks are grouped at each step ---- */
  function groupsBy(list, order, get, label) {
    return order.map(function (v) {
      return { key: v, label: label(v), items: list.filter(function (s) { return get(s) === v; }).sort(byTierYear) };
    }).filter(function (g) { return g.items.length; });
  }
  var methods = STUDIES.filter(isMethod), nometh = STUDIES.filter(function (s) { return !isMethod(s); });
  function formalOf(items) { return items.filter(function (s) { return FORMAL[s.tier]; }).length; }
  function recOf(items) { return items.filter(function (s) { return s.ver[REC] === 1; }).length; }
  var NOMETH_LABEL = "Benchmarks, attacks, and audits";

  var SCENES = {
    hero: function () {
      return { title: plural(STUDIES.length, "coded study", "coded studies") + ", each filled by its coded guarantee tier", kind: "field",
        groups: [{ label: "", items: STUDIES.slice().sort(byTierYear) }] };
    },
    split: function () {
      return { title: "The " + STUDIES.length + " coded studies by study type", kind: "rows",
        groups: [{ label: "Propose a method", count: String(methods.length), items: methods.slice().sort(byTierYear) },
                 { label: NOMETH_LABEL, count: String(nometh.length), items: nometh.slice().sort(byTierYear) }] };
    },
    context: function () {
      var g = groupsBy(methods, CTX_ORDER, function (s) { return s.ctx; }, function (v) { return CTX_SHORT[v]; });
      g.forEach(function (x) { x.count = x.items.length + ""; x.sub = formalOf(x.items) + " formal"; });
      return { title: methods.length + " method studies by context; formal tiers at the top of each column", kind: "cols", groups: g,
        band: { label: NOMETH_LABEL, count: String(nometh.length), items: nometh.slice().sort(byTierYear) } };
    },
    mechanism: function () {
      var g = groupsBy(methods, MECH_ORDER, function (s) { return s.mech; }, function (v) { return MECH_SHORT[v]; });
      g.forEach(function (x) { x.count = x.items.length + ""; var f = formalOf(x.items); x.sub = f + " formal"; });
      return { title: methods.length + " method studies by mechanism family", kind: "rows", groups: g,
        band: { label: NOMETH_LABEL, count: String(nometh.length), items: nometh.slice().sort(byTierYear) } };
    },
    recovery: function () {
      return { title: "Solid: the study tests recovery by relearning, resurgence, or adversarial prompting", kind: "rows",
        dim: function (s) { return s.ver[REC] !== 1; },
        groups: [{ label: "Propose a method", count: recOf(methods) + " of " + methods.length, items: methods.slice().sort(byTierYear) },
                 { label: NOMETH_LABEL, count: recOf(nometh) + " of " + nometh.length, items: nometh.slice().sort(byTierYear) }] };
    },
    explore: function () {
      var cfg = {
        ctx: [CTX_ORDER, function (s) { return s.ctx; }, function (v) { return CTX_SHORT[v]; }, "context"],
        mech: [MECH_ORDER, function (s) { return s.mech; }, function (v) { return MECH_SHORT[v]; }, "mechanism family"],
        tier: [TIER_ORDER, function (s) { return s.tier; }, function (v) { return TIER_LABEL[v]; }, "guarantee tier"],
        intent: [INTENT_ORDER.concat([NA]), function (s) { return s.intent; }, function (v) { return v === NA ? "No method proposed" : cap(v); }, "intent"],
        type: [TYPE_ORDER, function (s) { return s.type; }, function (v) { return cap(v); }, "study type"],
        year: [yearsOrder(), function (s) { return s.year; }, function (v) { return v; }, "year"]
      }[ex.group];
      var g = groupsBy(STUDIES, cfg[0], cfg[1], cfg[2]);
      var filtering = !!(ex.q || ex.hl);
      g.forEach(function (x) {
        var n = x.items.filter(exMatch).length;
        x.count = filtering ? n + " of " + x.items.length : x.items.length + "";
      });
      return { title: "All " + STUDIES.length + " coded studies by " + cfg[3], kind: "rows", groups: g, dim: function (s) { return !exMatch(s); } };
    }
  };
  function yearsOrder() {
    var y = {};
    STUDIES.forEach(function (s) { y[s.year] = 1; });
    return Object.keys(y).sort();
  }
  /* Intent of the studies that propose no method is coded as not applicable */
  STUDIES.forEach(function (s) { if (!s.intent) s.intent = NA; });

  /* ---- layout: compute a position for every mark ---- */
  var order = [];       /* reading order of the marks in the current scene, for the keyboard and the panel */
  var current = 0;      /* index into order that holds the roving tab stop */
  var scene = "hero";
  var geom = {};

  /* ---- label metrics: label size follows the stage width ---- */
  var mctx = document.createElement("canvas").getContext("2d");
  var SANS = getComputedStyle(document.body).getPropertyValue("--sans") || "sans-serif";
  function tw(text, px, weight) { mctx.font = (weight || 400) + " " + px + "px " + SANS; return mctx.measureText(text).width; }
  function labHtml(grp, extra, cls, style) {
    return '<div class="lab' + (cls ? " " + cls : "") + '" style="' + style + '"><b>' + esc(grp.label) + '</b><span class="n">' +
      esc(grp.count) + (extra && grp.sub ? ", " + esc(grp.sub) : "") + "</span></div>";
  }
  function countText(grp, extra) { return grp.count + (extra && grp.sub ? ", " + grp.sub : ""); }

  function layout(name, animate) {
    scene = name;
    var sc = SCENES[name]();
    var stageEl = $("#stage");
    stageEl.classList.toggle("is-hero", sc.kind === "field");
    $("#stageTitle").textContent = sc.title;
    if (sc.kind === "cols") {
      /* the four contexts of the paper's sentence first, the two small ones last */
      sc.groups = sc.groups.filter(function (g) { return g.items.length > 3; }).concat(sc.groups.filter(function (g) { return g.items.length <= 3; }));
    }
    var W = field.clientWidth, H = field.clientHeight;
    var labels = [], pos = {}, ord = [];
    if (!animate) marksEl.parentNode.classList.add("no-anim");
    var narrow = W < 480;
    var lf = Math.max(12, Math.min(16, Math.round(9 + W / 110)));
    var lh = Math.round(lf * 1.3), nf = Math.round(lf * 0.88);
    labelsEl.style.setProperty("--lf", lf + "px");
    labelsEl.style.setProperty("--nf", nf + "px");
    var heroDone = false;

    if (sc.kind === "field") {
      /* the hero: caption, field and legend composed as one block */
      var items = sc.groups[0].items, n = items.length;
      labelsEl.innerHTML = '<p class="hero-cap">' + esc(sc.title) + '</p><ul class="legend hero-legend">' + $("#legend").innerHTML + "</ul>";
      var capEl = $(".hero-cap", labelsEl), legEl = $(".hero-legend", labelsEl);
      var capH = capEl.offsetHeight + 14;
      var bestU = 0, bestC = 12, bestR = 0;
      for (var c = 6; c <= 40; c++) {
        var r = Math.ceil(n / c);
        legEl.style.width = "auto";
        var u = Math.min(44, W / c, (H - capH - 80) / r, (H * 0.62) / r);
        var ratio = (c * u) / (r * u);
        if (u > bestU + 0.25 || (Math.abs(u - bestU) <= 0.25 && Math.abs(ratio - 1.55) < Math.abs((bestC / bestR) - 1.55))) { bestU = u; bestC = c; bestR = r; }
      }
      var unit = bestU, gap = Math.max(2, unit * 0.22), sq = unit - gap;
      var blockW = bestC * unit - gap, blockH = bestR * unit - gap;
      legEl.style.width = Math.max(blockW, Math.min(W, 260)) + "px";
      var legH = legEl.offsetHeight;
      var total = capH + blockH + 18 + legH;
      var y0 = Math.max(0, Math.round((H - total) / 2));
      capEl.style.top = y0 + "px";
      legEl.style.top = (y0 + capH + blockH + 18) + "px";
      items.forEach(function (st, i) {
        pos[st.id] = { x: (i % bestC) * unit, y: y0 + capH + Math.floor(i / bestC) * unit, s: sq, d: (i % bestC) * 6 + Math.floor(i / bestC) * 4 };
        ord.push(st.id);
      });
      heroDone = true;
    } else if (sc.kind === "cols" && !narrow) {
      /* contexts in the order of the paper's sentence; the two contexts with
         fewer than four method studies share one narrow column at the end */
      var big = sc.groups.filter(function (g) { return g.items.length > 3; });
      var small = sc.groups.filter(function (g) { return g.items.length <= 3; });
      var colGap = Math.max(14, W * 0.03);
      var nameMax = function (gs) { return Math.max.apply(null, gs.map(function (g) { return Math.max(tw(g.label, lf, 600), tw(countText(g, true), nf)); })); };
      var pairW = small.length ? Math.ceil(nameMax(small)) + 2 : 0;
      var cw = (W - pairW - colGap * (big.length - (small.length ? 0 : 1))) / big.length;
      var labH = 2 * lh + 8, bandLabH = lh + 8;
      var fit = null;
      for (var s2 = 28; s2 >= 3; s2 -= 0.5) {
        var g2 = Math.max(2, Math.round(s2 * 0.26)), st = s2 + g2;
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
          pos[st.id] = { x: cx + (i % fit.k) * step, y: labH + Math.floor(i / fit.k) * step, s: fit.s, d: Math.min(500, (di++) * 3) };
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
            pos[st.id] = { x: px0 + (j % fit.kp) * step, y: py + Math.floor(j / fit.kp) * step, s: fit.s, d: Math.min(500, (di++) * 3) };
            ord.push(st.id);
          });
          py += Math.ceil(grp.items.length / fit.kp) * step - fit.g + 22;
        });
      }
      var by = labH + fit.colH + 20;
      labels.push('<div class="rule" style="left:0;width:' + W + "px;top:" + by + 'px"></div>');
      labels.push(labHtml(sc.band, false, "inline", "left:0;top:" + (by + 8) + "px"));
      sc.band.items.forEach(function (st, i) {
        pos[st.id] = { x: (i % fit.kb) * step, y: by + 8 + bandLabH + Math.floor(i / fit.kb) * step, s: fit.s, d: Math.min(500, (di++) * 3) };
        ord.push(st.id);
      });
    } else if (narrow) {
      /* phone: a label line above each group's marks */
      var all = sc.band ? sc.groups.concat([sc.band]) : sc.groups;
      var lines = all.map(function (g) { return tw(g.label + "  " + g.count, lf, 600) > W ? 2 : 1; });
      var fitN = null;
      for (var s3 = 24; s3 >= 3; s3 -= 0.5) {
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
          pos[stu.id] = { x: (i % fitN.per) * stN, y: yN + Math.floor(i / fitN.per) * stN, s: fitN.s, d: Math.min(500, (dN++) * 3) };
          ord.push(stu.id);
        });
        yN += Math.ceil(grp.items.length / fitN.per) * stN - fitN.g;
      });
    } else {
      /* rows: label column on the left (name, then count), marks flowing right */
      var groups = sc.groups, band = sc.band;
      var allR = band ? groups.concat([band]) : groups;
      var want = Math.max.apply(null, allR.map(function (g) { return Math.max(tw(g.label, lf, 600), tw(countText(g, true), nf)); }));
      var labW = Math.ceil(Math.min(W * 0.42, want + 20));
      var nameLines = allR.map(function (g) { return tw(g.label, lf, 600) > labW - 20 ? 2 : 1; });
      var areaW = W - labW, f = null;
      for (var s = 28; s >= 3; s -= 0.5) {
        var g = Math.max(2, Math.round(s * 0.26)), per = Math.max(1, Math.floor((areaW + g) / (s + g)));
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
          pos[stu.id] = { x: labW + (j % f.per) * st2, y: top + Math.floor(j / f.per) * st2, s: f.s, d: Math.min(500, (d++) * 3) };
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

    /* centre the figure vertically in the stage */
    var bottom = 0;
    STUDIES.forEach(function (st) { var p = pos[st.id]; bottom = Math.max(bottom, p.y + p.s); });
    var off = heroDone ? 0 : Math.max(0, Math.round((H - bottom) * 0.4));
    if (off) STUDIES.forEach(function (st) { pos[st.id].y += off; });
    labelsEl.style.transform = "translateY(" + off + "px)";
    if (!heroDone) labelsEl.innerHTML = labels.join("");
    var dimFn = sc.dim || function () { return false; };
    STUDIES.forEach(function (st) {
      var p = pos[st.id], el = markOf[st.id];
      el.style.setProperty("--x", p.x.toFixed(1) + "px");
      el.style.setProperty("--y", p.y.toFixed(1) + "px");
      el.style.setProperty("--s", p.s.toFixed(1) + "px");
      el.style.setProperty("--d", (animate ? p.d : 0) + "ms");
      el.classList.toggle("dim", dimFn(st));
    });
    order = ord;
    geom = pos;
    current = Math.min(current, order.length - 1);
    setRoving(current, false);
    if (!animate) { void marksEl.offsetWidth; marksEl.parentNode.classList.remove("no-anim"); }
  }

  /* ---- keyboard: one tab stop, arrows move between marks ---- */
  function setRoving(i, focus) {
    $$(".mk", marksEl).forEach(function (m) { m.tabIndex = -1; m.classList.remove("cur"); });
    var el = markOf[order[i]];
    if (!el) return;
    current = i;
    el.tabIndex = 0;
    if (focus) { el.classList.add("cur"); el.focus({ preventScroll: true }); showTip(el); }
  }
  function nearest(i, dir) {
    var a = geom[order[i]], best = -1, bd = Infinity;
    order.forEach(function (id, j) {
      var b = geom[id];
      var dy = b.y - a.y;
      if ((dir > 0 && dy <= a.s * 0.5) || (dir < 0 && dy >= -a.s * 0.5)) return;
      var dist = Math.abs(dy) * 3 + Math.abs(b.x - a.x);
      if (dist < bd) { bd = dist; best = j; }
    });
    return best;
  }
  marksEl.addEventListener("keydown", function (e) {
    var i = current, n = order.length, j = -1;
    if (e.key === "ArrowRight") j = Math.min(n - 1, i + 1);
    else if (e.key === "ArrowLeft") j = Math.max(0, i - 1);
    else if (e.key === "ArrowDown") j = nearest(i, 1);
    else if (e.key === "ArrowUp") j = nearest(i, -1);
    else if (e.key === "Home") j = 0;
    else if (e.key === "End") j = n - 1;
    else if (e.key === "Escape") { hideTip(); return; }
    else return;
    e.preventDefault();
    if (j >= 0) setRoving(j, true);
  });
  marksEl.addEventListener("click", function (e) {
    var b = e.target.closest(".mk");
    if (!b) return;
    var i = order.indexOf(b.getAttribute("data-id"));
    if (i >= 0) current = i;
    openStudy(b.getAttribute("data-id"), order, b);
  });

  /* ---- tooltip with the study's codes ---- */
  function showTip(el) {
    var s = byId[el.getAttribute("data-id")];
    tip.innerHTML = "<b>" + esc(s.title) + "</b>" + esc(shortAuthors(s.authors)) + ", " + esc(s.year) + "<br>" +
      esc(TIER_LABEL[s.tier]) + ". " + esc(cap(s.ctx)) + ". " + esc(mechLabel(s.mech)) + ".";
    tip.hidden = false;
    var p = geom[s.id], W = field.clientWidth, tw = tip.offsetWidth, th = tip.offsetHeight;
    var x = Math.min(Math.max(0, p.x - tw / 2 + p.s / 2), W - tw);
    var y = p.y - th - 8;
    if (y < 0) y = p.y + p.s + 8;
    tip.style.left = x + "px";
    tip.style.top = y + "px";
  }
  function hideTip() { tip.hidden = true; }
  marksEl.addEventListener("mouseover", function (e) { var b = e.target.closest(".mk"); if (b) showTip(b); });
  marksEl.addEventListener("mouseleave", hideTip);
  marksEl.addEventListener("focusin", function (e) { var b = e.target.closest(".mk"); if (b) { b.classList.add("cur"); showTip(b); } });
  marksEl.addEventListener("focusout", function (e) { var b = e.target.closest(".mk"); if (b) b.classList.remove("cur"); hideTip(); });

  /* ---- steps drive the scenes ---- */
  var steps = $$(".step");
  function activeStep() {
    var phone = window.innerWidth <= 760;
    var line = window.innerHeight * (phone ? 0.78 : 0.55);
    var act = steps[0];
    steps.forEach(function (st) { if (st.getBoundingClientRect().top < line) act = st; });
    return act.getAttribute("data-step");
  }
  var ticking = false, lastStep = null;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(syncStep);
  }
  function syncStep() {
      ticking = false;
      var s = activeStep();
      if (s !== lastStep) {
        lastStep = s;
        hideTip();
        var listOn = s === "explore" && ex.view === "list";
        $("#listview").hidden = !listOn;
        field.hidden = listOn;
        if (!listOn) layout(s, !REDUCED);
      }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  var rz = null;
  window.addEventListener("resize", function () {
    clearTimeout(rz);
    rz = setTimeout(function () { if (!field.hidden) layout(scene, false); }, 120);
  });

  /* ---------------- Explorer controls and list view ---------------- */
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
        "<td>" + esc(s.year) + "</td><td>" + esc(CTX_SHORT[s.ctx]) + "</td><td>" + esc(mechLabel(s.mech)) + "</td>" +
        '<td class="tr">' + sw(s.tier) + esc(TIER_LABEL[s.tier]) + "</td></tr>";
    }).join("");
    $$(".list th[data-sort]").forEach(function (th) {
      var k = th.getAttribute("data-sort");
      th.setAttribute("aria-sort", k === ex.sort ? (ex.dir > 0 ? "ascending" : "descending") : "none");
    });
  }
  function updateExplorer() {
    ex.q = $("#q").value.trim().toLowerCase();
    var n = STUDIES.filter(exMatch).length;
    $("#count").textContent = n + " of " + STUDIES.length + " studies";
    renderList();
    if (lastStep === "explore" && ex.view === "marks") layout("explore", !REDUCED);
  }
  $("#groupBy").addEventListener("change", function () { ex.group = this.value; updateExplorer(); });
  hlSel.addEventListener("change", function () { ex.hl = this.value; updateExplorer(); });
  $("#q").addEventListener("input", updateExplorer);
  function setView(v) {
    ex.view = v;
    $("#viewMarks").setAttribute("aria-pressed", v === "marks" ? "true" : "false");
    $("#viewList").setAttribute("aria-pressed", v === "list" ? "true" : "false");
    $("#listview").hidden = v !== "list";
    field.hidden = v === "list";
    if (v === "marks") layout("explore", false);
  }
  $("#viewMarks").addEventListener("click", function () { setView("marks"); });
  $("#viewList").addEventListener("click", function () { setView("list"); });
  $$(".list th[data-sort] button").forEach(function (b) {
    b.addEventListener("click", function () {
      var k = b.parentNode.getAttribute("data-sort");
      if (ex.sort === k) ex.dir = -ex.dir; else { ex.sort = k; ex.dir = k === "year" ? -1 : 1; }
      renderList();
    });
  });
  $("#rows").addEventListener("click", function (e) {
    var tr = e.target.closest("tr[data-id]");
    if (tr) openStudy(tr.getAttribute("data-id"), listed.map(function (s) { return s.id; }), tr);
  });
  $("#rows").addEventListener("keydown", function (e) {
    var tr = e.target.closest("tr[data-id]");
    if (!tr) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openStudy(tr.getAttribute("data-id"), listed.map(function (s) { return s.id; }), tr); }
    if (e.key === "ArrowDown" && tr.nextElementSibling) { e.preventDefault(); tr.nextElementSibling.focus(); }
    if (e.key === "ArrowUp" && tr.previousElementSibling) { e.preventDefault(); tr.previousElementSibling.focus(); }
  });

  /* ---------------- Study panel ---------------- */
  var drawer = $("#drawer"), backdrop = $("#backdrop"), nav = [], navI = -1, dReturn = null;
  function codeBlock(k, valueHtml, extraHtml, q, l, afterHtml) {
    var h = '<div class="code"><div class="k">' + esc(k) + '</div><div class="v">' + valueHtml + "</div>";
    if (extraHtml) h += extraHtml;
    if (q) h += "<blockquote>" + esc(q) + "</blockquote>";
    if (l) h += '<p class="loc">' + esc(l) + "</p>";
    if (afterHtml) h += afterHtml;
    return h + "</div>";
  }
  function openStudy(id, list, fromEl) {
    nav = list || nav;
    navI = nav.indexOf(id);
    if (fromEl) dReturn = fromEl;
    var s = byId[id];
    var h = '<h3 id="d-title" tabindex="-1">' + esc(s.title) + "</h3>";
    h += '<p class="d-meta">' + esc(s.authors.split(";").map(function (x) { return x.trim(); }).join(", ")) + "</p>";
    h += '<p class="d-meta">' + esc(s.venue) + ", " + esc(s.year) + ". " + esc(cap(s.type)) + ". " + esc(cap(s.pub)) + ".</p>";
    if (s.url && /^https?:\/\//.test(s.url)) h += '<a class="d-link" href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">Open the study</a>';
    h += '<div class="d-section"><h4>IMGC codes</h4>';
    h += codeBlock("Intent", esc(s.intent === NA ? cap(NA) : cap(s.intent)), "", s.intentQ, s.intentL);
    var mechExtra = s.mech === "other" && s.mechOther ? '<p class="extra">' + esc(s.mechOther) + "</p>" : "";
    h += codeBlock("Mechanism", esc(cap(s.mech)), mechExtra, s.mechQ, s.mechL);
    var tierExtra = "";
    if (s.tier !== NA && s.stated) {
      tierExtra = s.stated === "none stated"
        ? '<p class="extra stated">Guarantee stated: none stated</p>'
        : '<p class="extra stated">Guarantee stated:</p><blockquote>' + esc(s.stated) + "</blockquote>" +
          (s.statedL ? '<p class="loc">' + esc(s.statedL) + "</p>" : "");
    }
    var tv = s.tier === NA ? esc(cap(NA)) : sw(s.tier) + esc(s.tier === "certified/distributional" ? "Certified/distributional" : TIER_LABEL[s.tier]);
    h += codeBlock("Guarantee tier", tv, "", s.tierQ || "", s.tierL, tierExtra);
    h += codeBlock("Context", esc(cap(s.ctx)), "", s.ctxQ, s.ctxL);
    h += "</div>";
    EV_GROUPS.forEach(function (g) {
      var yes = s[g.key].reduce(function (a, b) { return a + b; }, 0);
      h += '<div class="d-section"><h4>' + esc(g.title) + ' <span class="muted">(' + yes + " of " + g.items.length + ' yes)</span></h4><ul class="chips">';
      g.items.forEach(function (label, j) {
        var y = s[g.key][j] === 1;
        h += '<li class="' + (y ? "yes" : "no") + '"><span class="yn">' + (y ? "Yes" : "No") + "</span>" + esc(label) + "</li>";
      });
      h += "</ul></div>";
    });
    $("#d-body").innerHTML = h;
    $("#d-body").scrollTop = 0;
    $("#d-pos").textContent = nav.length > 1 ? (navI + 1) + " of " + nav.length : "";
    $("#d-prev").disabled = navI <= 0;
    $("#d-next").disabled = navI < 0 || navI >= nav.length - 1;
    if (drawer.hidden) { drawer.hidden = false; backdrop.hidden = false; document.body.style.overflow = "hidden"; }
    $("#d-title").focus();
    try { history.replaceState(null, "", "#study=" + encodeURIComponent(s.id)); } catch (e) { /* history API unavailable */ }
  }
  function closeStudy() {
    drawer.hidden = true;
    backdrop.hidden = true;
    document.body.style.overflow = "";
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* history API unavailable */ }
    var id = nav[navI];
    var target = (ex.view === "list" && $('#rows tr[data-id="' + id + '"]')) || (markOf[id] && !field.hidden ? markOf[id] : null) || dReturn;
    if (target && target.classList.contains("mk")) { var i = order.indexOf(id); if (i >= 0) setRoving(i, true); }
    else if (target) target.focus();
  }
  $("#d-close").addEventListener("click", closeStudy);
  backdrop.addEventListener("click", closeStudy);
  $("#d-prev").addEventListener("click", function () { if (navI > 0) openStudy(nav[navI - 1]); });
  $("#d-next").addEventListener("click", function () { if (navI < nav.length - 1) openStudy(nav[navI + 1]); });
  drawer.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { e.preventDefault(); closeStudy(); return; }
    if (e.key === "Tab") {
      var f = $$('button:not([disabled]), a[href], #d-title', drawer).filter(function (x) { return x.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* =====================================================================
     Tier tool: the decision tree of the paper, one rule per tier
     ===================================================================== */
  var TREE_TIERS = ["exact", "certified/distributional", "DP-bounded", "approximate", "no formal guarantee"];
  var tree = $("#tree"), reached = -1, asked = 0;
  function buildTree() {
    tree.innerHTML = TREE_TIERS.map(function (t, i) {
      var L = P.ladder[i], n = STUDIES.filter(function (s) { return s.tier === t; }).length;
      var last = i === TREE_TIERS.length - 1;
      var marks = "";
      for (var k = 0; k < n; k++) marks += sw(t);
      return '<li class="node" data-i="' + i + '">' +
        '<div class="q"><p class="q-rule">' + esc(P.rules[i]) + "</p>" +
        (last ? '<div class="q-actions"><span class="ans" data-ans></span></div>'
              : '<div class="q-actions"><button type="button" data-yes="' + i + '">Yes</button><button type="button" data-no="' + i + '">No</button><span class="ans" data-ans></span></div>') +
        "</div>" +
        '<div class="out"><h3>' + sw(t) + esc(L.tier) + "</h3><dl>" +
        "<dt>Formal object</dt><dd>" + esc(L.object) + "</dd>" +
        "<dt>Assumptions</dt><dd>" + esc(L.assumptions) + "</dd>" +
        "<dt>Supports</dt><dd>" + esc(L.supports) + "</dd>" +
        "<dt>Does not prove</dt><dd>" + esc(L.notprove) + "</dd>" +
        "<dt>Evidence an auditor can request</dt><dd>" + esc(L.artifact) + "</dd></dl>" +
        '<div class="tmarks" aria-hidden="true">' + marks + "</div>" +
        '<p class="tcount">' + plural(n, "coded study", "coded studies") + "</p>" +
        (t === "DP-bounded" ? '<p class="note">' + esc(P.dpNote.join(" ")) + "</p>" : "") +
        "</div></li>";
    }).join("");
    $("#treeNotes").innerHTML = paras(P.ruleExtra) + "<p>" + esc(P.ladderNote) + "</p><p>The ladder is Table " + esc(P.refs.tierTable) + " of the paper.</p>";
    paint();
  }
  function paint() {
    $$(".node", tree).forEach(function (nd, i) {
      nd.classList.toggle("passed", i < asked && i !== reached);
      nd.classList.toggle("hit", i === reached);
      nd.classList.toggle("after", reached >= 0 && i > reached);
      $$("button", nd).forEach(function (b) {
        b.disabled = reached >= 0 || i !== asked;
        var sel = (b.hasAttribute("data-yes") && i === reached) || (b.hasAttribute("data-no") && i < asked && i !== reached);
        b.classList.toggle("sel", sel);
        b.setAttribute("aria-pressed", sel ? "true" : "false");
      });
      var a = $("[data-ans]", nd);
      a.textContent = i === reached && i === TREE_TIERS.length - 1 ? "Reached" : "";
    });
    $("#treeState").textContent = reached >= 0 ? "Tier reached: " + P.ladder[reached].tier : "Rule " + (asked + 1) + " of " + TREE_TIERS.length;
  }
  tree.addEventListener("click", function (e) {
    var y = e.target.closest("[data-yes]"), n = e.target.closest("[data-no]");
    if (y) { reached = +y.getAttribute("data-yes"); }
    else if (n) {
      asked = +n.getAttribute("data-no") + 1;
      if (asked === TREE_TIERS.length - 1) reached = asked;
    } else return;
    paint();
    var nextBtn = reached < 0 && $('.node[data-i="' + asked + '"] [data-yes]', tree);
    if (nextBtn) nextBtn.focus();
    else $('.node[data-i="' + reached + '"] .out h3', tree).scrollIntoView({ block: "nearest", behavior: REDUCED ? "auto" : "smooth" });
  });
  $("#treeReset").addEventListener("click", function () { reached = -1; asked = 0; paint(); var b = $("[data-yes]", tree); if (b) b.focus(); });
  buildTree();

  /* =====================================================================
     Case study: audit sheet
     ===================================================================== */
  (function () {
    var h = '<p class="claim"><span class="claim-k">The claim on the model card</span>' + esc(P.claim) + "</p>";
    h += '<table class="audit"><caption>Table ' + esc(P.refs.caseTable) + ". " + esc(P.caseCaption) + "</caption><thead><tr>" +
      '<th scope="col">Element</th><th scope="col">Finding or code</th><th scope="col">What an auditor can inspect</th><th scope="col">What is not available</th></tr></thead><tbody>';
    P.caseRows.forEach(function (r) {
      h += '<tr><th scope="row">' + esc(r.element) + '</th><td data-k="Finding or code">' + esc(r.finding) + '<span class="src">' + esc(r.source) + "</span></td>" +
        '<td data-k="What an auditor can inspect">' + esc(r.inspect) + '</td><td data-k="What is not available">' + esc(r.missing) + "</td></tr>";
    });
    h += "</tbody></table>";
    $("#sheetTop").innerHTML = h;
    h = "";
    P.case.parts.forEach(function (p) {
      h += '<div class="sheet-part"><h3>' + esc(p.title.replace(/\.$/, "")) + "</h3><p>" + esc(p.text) + "</p></div>";
    });
    if (P.case.closing) h += '<div class="sheet-part"><h3>What the case shows</h3><p>' + esc(P.case.closing) + "</p></div>";
    $("#sheet").innerHTML = h;
  })();

  /* =====================================================================
     Conflicting evidence, drawn from the data of the paper's figure
     ===================================================================== */
  function sym(el, x, y, r) {
    if (el === "reported") return '<circle class="p-rep" cx="' + x + '" cy="' + y + '" r="' + r + '"/>';
    if (el === "stress") return '<path class="p-str" d="M' + x + " " + (y - r - 1.5) + "L" + (x + r + 1.5) + " " + y + "L" + x + " " + (y + r + 1.5) + "L" + (x - r - 1.5) + " " + y + 'Z"/>';
    if (el === "stress2") return '<rect class="p-str2" x="' + (x - r) + '" y="' + (y - r) + '" width="' + 2 * r + '" height="' + 2 * r + '"/>';
    return '<rect class="ref" x="' + (x - 2) + '" y="' + (y - 9) + '" width="4" height="18"/>';
  }
  function pairSvg(p, W) {
    var padL = 14, padR = 14, y = 22;
    var X = function (v) { return padL + (W - padL - padR) * (v - p.min) / (p.max - p.min); };
    var pt = {};
    p.points.forEach(function (q) { pt[q.el] = q; });
    var s = '<svg width="' + W + '" height="58" viewBox="0 0 ' + W + ' 58" role="img" aria-label="' + esc(p.metric) + ": " + p.points.map(function (q) { return P.pairLegend[q.el] + " " + q.shown; }).join(", ") + '">';
    s += '<line class="ax" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y + '" y2="' + y + '"/>';
    s += '<text class="axl" x="' + padL + '" y="' + (y + 32) + '" text-anchor="middle">' + esc(String(p.min)) + "</text>";
    s += '<text class="axl" x="' + (W - padR) + '" y="' + (y + 32) + '" text-anchor="middle">' + esc(String(p.max)) + "</text>";
    if (pt.reference) s += sym("reference", X(pt.reference.v), y, 5) + '<text x="' + X(pt.reference.v) + '" y="' + (y - 13) + '" text-anchor="middle" class="axl">' + esc(pt.reference.shown) + "</text>";
    var a = X(pt.reported.v), b = X(pt.stress.v);
    if (b - a > 16) {
      s += '<line class="arrow" x1="' + (a + 6) + '" x2="' + (b - 8) + '" y1="' + y + '" y2="' + y + '"/>';
      s += '<path class="p-str" d="M' + (b - 9) + " " + (y - 3.5) + "L" + (b - 4) + " " + y + "L" + (b - 9) + " " + (y + 3.5) + 'Z"/>';
    }
    if (pt.stress2) s += sym("stress2", X(pt.stress2.v), y, 4.5) + '<text x="' + X(pt.stress2.v) + '" y="' + (y + 32) + '" text-anchor="middle">' + esc(pt.stress2.shown) + "</text>";
    s += sym("reported", a, y, 5) + sym("stress", b, y, 5);
    s += '<text x="' + a + '" y="' + (y + 19) + '" text-anchor="middle">' + esc(pt.reported.shown) + "</text>";
    s += '<text x="' + b + '" y="' + (y + 19) + '" text-anchor="middle">' + esc(pt.stress.shown) + "</text>";
    return s + "</svg>";
  }
  function sizePairs() {
    $$(".pchart").forEach(function (el) {
      var W = Math.max(200, Math.floor(el.clientWidth));
      el.innerHTML = pairSvg(P.pairs[+el.getAttribute("data-i")], W);
    });
  }
  function drawPairs() {
    var box = $("#pairs");
    if (!P.pairsVerified) { box.innerHTML = figHtml("conflict_pairs"); return; }
    var h = "", grp = "";
    P.pairs.forEach(function (p, i) {
      if (p.group !== grp) { h += '<div class="pgroup">' + esc(p.group) + "</div>"; grp = p.group; }
      h += '<div class="prow"><div><div class="pt">' + esc(p.title) + '</div><div class="pm">' + esc(p.metric) + '</div></div><div class="pchart" data-i="' + i + '"></div></div>';
    });
    box.innerHTML = h;
    sizePairs();
    window.addEventListener("resize", function () { clearTimeout(drawPairs.t); drawPairs.t = setTimeout(sizePairs, 150); });
    var leg = '<svg viewBox="0 0 16 14" aria-hidden="true">';
    var L = P.pairLegend, f = P.figs.conflict_pairs;
    var item = function (el) { return "<li>" + leg + sym(el, 8, 7, 4.5) + "</svg>" + esc(L[el]) + "</li>"; };
    $("#pairsFoot").innerHTML = "<ul>" + item("reported") + item("stress") + item("stress2") + item("reference") + "</ul>" +
      "<p><b>Figure " + esc(f.number) + ".</b> " + esc(f.caption) + ' <button type="button" class="textbtn" data-fig="conflict_pairs">See the figure as printed</button></p>';
  }
  function fmt(v) { return String(v); }
  drawPairs();
  (function () {
    $("#ctabTitle").textContent = "Table " + P.refs.conflictTable + ". " + P.conflictTableCaption;
    var h = '<thead><tr><th scope="col">Claim and reported result</th><th scope="col">Counter-evidence and reported result</th><th scope="col">What differs</th><th scope="col">Where the results differ</th></tr></thead><tbody>';
    P.conflictRows.forEach(function (r) {
      h += "<tr><td>" + esc(r.claim) + "</td><td>" + esc(r.counter) + "</td><td>" + esc(r.differs) + "</td><td>" + esc(r.where) + "</td></tr>";
    });
    $("#ctable").innerHTML = h + "</tbody>";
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
  var groupOf = [];
  CRIT_GROUPS.forEach(function (gr, gi) { for (var k = 0; k < gr[1]; k++) groupOf.push(gi); });
  var groupStart = {};
  (function () { var c = 0; CRIT_GROUPS.forEach(function (g) { groupStart[c] = true; c += g[1]; }); })();
  function splitSurvey(name) { var m = name.match(/^(.*?\(\d{4}\)),\s*(.*)$/); return m ? [m[1], m[2]] : [name, ""]; }
  function buildGrid() {
    var h = '<caption class="sr-only">Survey comparison. Each cell is a button that shows its evidence below the table.</caption><thead><tr class="grp"><th class="sv" scope="col" rowspan="2">Survey</th>';
    CRIT_GROUPS.forEach(function (gr, gi) { h += '<th scope="colgroup" colspan="' + gr[1] + '" class="sep cg' + gi + '">' + esc(gr[0]) + "</th>"; });
    h += "</tr><tr>";
    CRIT_SHORT.forEach(function (n, j) { h += '<th scope="col" class="' + (groupStart[j] ? "sep" : "") + '" title="' + esc(RULES[j][0]) + '">' + esc(n) + "</th>"; });
    h += "</tr></thead><tbody>";
    var idx = 0;
    SV.groups.forEach(function (gr) {
      h += '<tr class="gh"><th colspan="14" scope="rowgroup">' + esc(gr[0]) + "</th></tr>";
      for (var k = 0; k < gr[1]; k++, idx++) h += surveyRow(SV.surveys[idx], idx, false);
    });
    for (; idx < SV.surveys.length; idx++) h += surveyRow(SV.surveys[idx], idx, true);
    h += '<tr class="totals"><th class="sv" scope="row">Surveys with full coverage (of 15)</th>';
    SV.fullCounts.forEach(function (n, j) { h += '<td class="' + (groupStart[j] ? "sep" : "") + '">' + n + "</td>"; });
    $("#sgrid").innerHTML = h + "</tr></tbody>";
  }
  function surveyRow(s, si, ours) {
    var nm = splitSurvey(s.name);
    var h = "<tr" + (ours ? ' class="ours"' : "") + '><th class="sv" scope="row">' + esc(nm[0]) + (nm[1] ? "<small>" + esc(nm[1]) + "</small>" : "") + "</th>";
    s.cells.forEach(function (cell, j) {
      h += '<td class="cell cg' + groupOf[j] + (groupStart[j] ? " sep" : "") + '"><button type="button" aria-pressed="false" data-s="' + si + '" data-c="' + j + '" aria-label="' +
        esc(nm[0] + ", " + CRIT_SHORT[j] + ": " + CODE_LABEL[cell.c]) + '"><span class="cm ' + cell.c + '" aria-hidden="true"></span></button></td>';
    });
    return h + "</tr>";
  }
  function showCell(si, j) {
    var s = SV.surveys[si], cell = s.cells[j], nm = splitSurvey(s.name);
    var h = "<h3>" + esc(nm[0]) + "</h3>" + (nm[1] ? '<p class="stitle">' + esc(nm[1]) + "</p>" : "");
    h += '<p class="codeline cg' + groupOf[j] + '"><span class="cm ' + cell.c + '" aria-hidden="true"></span>' + esc(CRIT_SHORT[j]) + ": " + esc(CODE_LABEL[cell.c]) + "</p>";
    h += '<p class="crule">' + esc(RULES[j][0]) + ". Full: " + esc(RULES[j][1]) + ". Partial: " + esc(RULES[j][2]) + ".</p>";
    if (cell.c === "absent") {
      var terms = (cell.t || "").split(";").map(function (x) { return x.trim(); }).filter(Boolean);
      h += "<p>Terms searched in the survey's text:</p><ul class=\"terms\">" + terms.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>";
    } else {
      if (cell.q) h += "<blockquote>" + esc(cell.q) + "</blockquote>";
      else if (s.name === "This paper") h += '<p class="muted">The authors\' own assessment. The location gives the part of this paper that meets the criterion.</p>';
      if (cell.l) h += '<p class="loc">' + esc(cell.l) + "</p>";
    }
    $("#cellDetail").innerHTML = h;
    $$("#sgrid button[aria-pressed]").forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
    var btn = $('#sgrid button[data-s="' + si + '"][data-c="' + j + '"]');
    if (btn) btn.setAttribute("aria-pressed", "true");
  }
  buildGrid();
  $("#sgrid").addEventListener("click", function (e) { var b = e.target.closest("button[data-s]"); if (b) showCell(+b.getAttribute("data-s"), +b.getAttribute("data-c")); });
  $("#sgrid").addEventListener("keydown", function (e) {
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
    var t = $("#bibtex").textContent, b = this;
    function done() { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy BibTeX"; }, 1600); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function () {});
  });

  /* ---------------- Start ---------------- */
  renderList();
  lastStep = null;
  onScroll();
  var m = location.hash.match(/^#study=(.+)$/);
  if (m && byId[decodeURIComponent(m[1])]) {
    var id = decodeURIComponent(m[1]);
    $("#explore-step").scrollIntoView();
    openStudy(id, STUDIES.map(function (s) { return s.id; }), null);
  }
  /* exposed for the page checks only */
  window.__stage = { layout: layout, sync: syncStep, labels: function () { return $$(".lab", labelsEl).map(function (l) { return l.textContent; }); } };
})();
