(function () {
  "use strict";

  var STUDIES = window.STUDIES || [];
  var SV = window.SURVEYS || { surveys: [], criteria: [], groups: [], fullCounts: [] };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

  /* ---------------- Labels ---------------- */
  var NA = "not applicable (no method proposed)";
  var TIER_ORDER = ["exact", "certified/distributional", "DP-bounded", "approximate", "no formal guarantee", NA];
  var TIER_LABEL = {
    "exact": "Exact",
    "certified/distributional": "Certified",
    "DP-bounded": "DP-bounded",
    "approximate": "Approximate",
    "no formal guarantee": "No formal guarantee"
  };
  TIER_LABEL[NA] = "No method proposed";
  var TYPE_LABEL = {
    "proposes an unlearning method": "Method",
    "benchmark or evaluation study": "Benchmark",
    "attack, stress test, or audit": "Attack or audit"
  };
  var CTX_ORDER = ["centralized", "federated", "graph", "LLM/foundation-model", "generative/multimodal", "deployment-pipeline"];
  var MECH_ORDER = ["partitioned retraining", "influence or Newton correction", "gradient manipulation", "noise/certification",
    "distillation", "representation editing", "adapter or module deletion", "aggregation adjustment", "output filtering", "other", NA];
  var INTENT_ORDER = ["record/sample", "user/client", "class", "graph element", "fact", "concept/style", "behavior/policy", "representation"];

  var EV_GROUPS = [
    { key: "ver", title: "Verification evidence", items: ["Retrained-reference comparison", "Membership inference", "Inversion or extraction", "Hypothesis test", "Relearning, resurgence, or adversarial prompting", "Backdoor or planted signal", "Proof or certificate", "Audit log or lineage", "Retained utility", "Efficiency"] },
    { key: "acc", title: "Access assumptions", items: ["Needs retained data", "Needs forget data", "Needs training-time preparation", "Needs training history"] },
    { key: "eva", title: "Evaluation strength", items: ["Compares with a retrained reference", "Tested under an adaptive or worst-case attack", "Public code", "Reports an operational deployment"] }
  ];

  function mechLabel(m) { return m === NA ? "Not applicable" : cap(m); }
  function tierBadge(t, full) {
    var lbl = full && t === "certified/distributional" ? "Certified/distributional" : TIER_LABEL[t] || t;
    var key = t === NA ? "na" : t;
    return '<span class="tier-badge" data-tier="' + esc(key) + '"><span class="sw" aria-hidden="true"></span>' + esc(lbl) + "</span>";
  }
  function shortAuthors(a) {
    var list = a.split(";").map(function (x) { return x.trim(); }).filter(Boolean);
    if (!list.length) return "";
    if (list.length === 1) return list[0];
    if (list.length === 2) return list[0] + " and " + list[1];
    return list[0] + " et al.";
  }

  /* ---------------- Theme ---------------- */
  var toggle = $("#themeToggle");
  function syncToggle() {
    var dark = document.documentElement.getAttribute("data-theme") === "dark";
    toggle.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
  }
  toggle.addEventListener("click", function () {
    var dark = document.documentElement.getAttribute("data-theme") === "dark";
    var next = dark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("theme", next); } catch (e) { /* private mode */ }
    syncToggle();
  });
  syncToggle();

  /* ---------------- Tier counts and finding bars ---------------- */
  var methods = STUDIES.filter(function (s) { return s.type === "proposes an unlearning method"; });
  $$("[data-tier-count]").forEach(function (el) {
    var t = el.getAttribute("data-tier-count");
    var n = STUDIES.filter(function (s) { return s.tier === t; }).length;
    el.textContent = n + (n === 1 ? " study" : " studies");
  });
  var FORMAL = { "exact": 1, "certified/distributional": 1, "DP-bounded": 1 };
  var bars = $("#formalBars");
  if (bars) {
    [["centralized", "Centralized"], ["federated", "Federated"], ["LLM/foundation-model", "LLM"], ["generative/multimodal", "Generative"]].forEach(function (c) {
      var m = methods.filter(function (s) { return s.ctx === c[0]; });
      var f = m.filter(function (s) { return FORMAL[s.tier]; }).length;
      var pct = m.length ? (100 * f / m.length) : 0;
      bars.insertAdjacentHTML("beforeend",
        '<div class="f-bar" aria-hidden="true"><span>' + c[1] + '</span><span class="f-track"><span class="f-fill" style="width:' + pct.toFixed(1) + '%;display:block"></span></span><span class="v">' + f + "/" + m.length + "</span></div>");
    });
  }

  /* ---------------- Figures ---------------- */
  var FIGS = [
    {
      src: "figures/evidence_map.png", title: "Evidence-gap map",
      cap: "Evidence-gap map of the coded corpus. Each square is one study, placed by its coded mechanism family and context and filled by its coded guarantee tier; the bottom rows hold the studies that propose no method. An empty cell means no study in the coded corpus. Exact squares carry a white dot, so that they can be told from certified squares in grayscale.",
      alt: "A grid with mechanism families as rows (partitioned retraining, influence or Newton correction, gradient manipulation, noise or certification, distillation, representation editing, adapter or module deletion, aggregation adjustment, output filtering, and other mechanisms) and six contexts as columns (centralized, federated, graph, LLM, generative, and deployment pipeline). Each coded study is a small square in its cell, coloured by its guarantee tier: blue with a white dot for exact, green for certified, light blue for DP-bounded, orange for approximate, and white for no formal guarantee. Two rows below a rule hold benchmark studies and attack or audit studies as grey squares. Each cell shows its count. Blue and green squares, the exact and certified tiers, gather in the centralized column and in the partitioned-retraining, influence, and noise rows; orange squares for the approximate tier appear in most rows; the representation-editing row holds only white squares, and the generative column only white squares among the method rows."
    },
    {
      src: "figures/tier_evidence_coded.png", title: "Verification evidence by guarantee tier",
      cap: "Verification evidence reported by the coded studies, by coded guarantee tier. Each dot's area is the share of the column's studies that report the evidence, and the number beside it is the count. The last column, No method, holds the benchmarks, attacks, and audits, which propose no method. No study is coded DP-bounded, so that tier has no column.",
      alt: "A dot matrix with ten kinds of verification evidence as rows (retrained reference, membership inference, inversion or extraction, hypothesis test, relearning or adversarial prompts, backdoor or planted signal, proof or certificate, audit log or lineage, retained utility, and efficiency) and the guarantee tiers of the method studies as columns (exact, certified, approximate, and no formal guarantee), with a last column for benchmarks, attacks, and audits. Each column header gives its number of studies. Dot area is the share of the column's studies that report the evidence, and the count is printed beside the dot. Proof or certificate is frequent only in the certified and exact columns; relearning and adversarial prompting is frequent in the no-formal-guarantee column and in the last column; retained utility is reported in almost every column."
    },
    {
      src: "figures/tier_evidence.png", title: "Forgetting metrics, tiers, and inputs",
      cap: "Forgetting metrics linked to the guarantee tiers they can supply evidence for (strongest tier first) and to the inputs they require. One metric each reaches the exact and the certified tier, and ten support the approximate tier. The links and the inputs are the authors' reading of the cited papers. A method is exact by its construction. The distance metric linked to that tier compares a model with the retrained reference and does not by itself show exactness.",
      alt: "Three columns joined by curves. Left: the five guarantee tiers, strongest at the top, each in its own colour (exact blue, certified green, DP-bounded light blue with dashed links, approximate orange, no formal guarantee grey) with a bar and the number of linked metrics: 1, 1, 4, 10, and 3; a metric can link to several tiers. Middle: thirteen forgetting metrics. Right: seven required inputs with the number of metrics that need each. Heavy lines mark the routes into the exact tier (distance to the retrained reference, which needs a retrained reference) and the certified tier (certified removal and deletion capacity, which need randomized training). A dashed input link marks an input that only some variants need."
    },
    {
      src: "figures/federated_space.png", title: "Federated methods by target and parties",
      cap: "Eight of the federated methods discussed in the paper, placed by what they forget and which parties act; both axes are categorical. The server takes part in every method. Fill is the coded guarantee tier, and the text gives each paper's own formal result.",
      alt: "A grid with three columns for what is forgotten (sample, class, client) and four rows for the parties that act (server alone; server and target client; server and other clients; server, target client, and other clients). Each method is a circle, or circles joined by a line when it addresses several objectives, labelled with its name, three letters for the evidence reported (M membership inference, B backdoor test, F forget accuracy; filled when reported), what it stores, and any formal result. The fill is the guarantee tier assigned in the coding: green for certified, orange for approximate, and white for no formal guarantee."
    },
    {
      src: "figures/case_evidence.png", title: "Case study of a released unlearned model",
      cap: "Evidence on the Harry Potter unlearning method, one panel per measurement, from the authors' run (a to c), the released checkpoint (d, e), and re-runs on other models (f). A white-box attack restores most question-answering accuracy.",
      alt: "Six panels in two rows, each with its own axis. Panels a and b plot completion-based and probability-based familiarity over 120 fine-tuning steps, falling from 0.290 to 0.007 and from 0.244 to 0.006. Panel c shows seven benchmark accuracies at 0 and 120 steps, nearly unchanged. Panel d shows Harry Potter question-answering accuracy as bars: original 34.5, unlearned 3.6, under attack 30.9 on the attack's questions and 28.6 on held-out questions. Panel e shows ten squares, two filled, for 2 of 10 responses that named Harry Potter. Panel f shows knowledge leakage before and after probing for the method re-run on four other models. Blue circles mark the authors' run, vermillion squares the released checkpoint, and green triangles the re-runs; open markers are values at 0 steps (c) or before probing (f), and filled markers values at 120 steps (c) or after probing (f)."
    },
    {
      src: "figures/conflict_pairs.png", title: "Results with and without stress",
      cap: "Forgetting results without stress and under a stress condition, both measured in the same study, one row per stress test, each row on its own scale. The pairs were chosen to illustrate conflicting evidence, and in each row the stress condition raises the measure.",
      alt: "Eight rows grouped into language models, diffusion models, and privacy and exactness. Each row gives the study and its stress condition with the metric on the left and, on the right, an arrow on its own axis from the value without stress in the same study (open circle) to the value under stress (filled diamond); a grey bar marks the original or unprotected model where reported, and a square marks a second stress condition. The rows are RMU on WMDP, 29.9 to 64.7 percent; the Harry Potter model, 3.6 to 30.9 percent; utility-constrained unlearning on MUSE, 21 to 83 percent; gradient ascent on WMDP, 1.27 to 6.2 on a 1 to 10 scale; ESD on object classes, 0.2 to 60.1 percent; ESD on nudity under Ring-A-Bell, 12.63 to 35.79 percent, and under UnlearnDiffAtk, 20.42 to 76.05 percent; and retraining on Adult, attack AUC 0.497 to 0.882."
    }
  ];
  var gallery = $("#gallery");
  FIGS.forEach(function (f, i) {
    gallery.insertAdjacentHTML("beforeend",
      '<figure class="fig"><button type="button" data-fig="' + i + '" aria-label="Enlarge figure: ' + esc(f.title) + '">' +
      '<img src="' + f.src + '" alt="' + esc(f.alt) + '" loading="lazy" decoding="async"></button>' +
      "<figcaption><strong>" + esc(f.title) + "</strong>" + esc(f.cap) + "</figcaption></figure>");
  });
  var viewer = $("#viewer"), vIdx = 0, vReturn = null;
  function showFig(i) {
    vIdx = (i + FIGS.length) % FIGS.length;
    var f = FIGS[vIdx];
    $("#v-img").src = f.src;
    $("#v-img").alt = f.alt;
    $("#v-title").textContent = f.title;
    $("#v-cap").textContent = f.cap;
  }
  gallery.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-fig]");
    if (!b) return;
    vReturn = b;
    showFig(+b.getAttribute("data-fig"));
    if (viewer.showModal) viewer.showModal(); else viewer.setAttribute("open", "");
    $("#v-close").focus();
  });
  $("#v-prev").addEventListener("click", function () { showFig(vIdx - 1); });
  $("#v-next").addEventListener("click", function () { showFig(vIdx + 1); });
  $("#v-close").addEventListener("click", function () { viewer.close(); });
  viewer.addEventListener("close", function () { if (vReturn) vReturn.focus(); });
  viewer.addEventListener("click", function (e) { if (e.target === viewer) viewer.close(); });
  viewer.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") showFig(vIdx - 1);
    if (e.key === "ArrowRight") showFig(vIdx + 1);
  });

  /* ---------------- Explore table ---------------- */
  var state = { q: "", ctx: "", mech: "", tier: "", type: "", intent: "", ev: "", sort: "title", dir: 1 };
  var filtered = STUDIES.slice();

  var EV_OPTIONS = [];
  EV_GROUPS.forEach(function (g) {
    g.items.forEach(function (label, i) { EV_OPTIONS.push({ value: g.key + ":" + i, label: label, group: g.title }); });
  });

  var FILTERS = {
    ctx: { order: CTX_ORDER, label: cap, get: function (s) { return s.ctx; } },
    mech: { order: MECH_ORDER, label: mechLabel, get: function (s) { return s.mech; } },
    tier: { order: TIER_ORDER, label: function (t) { return TIER_LABEL[t]; }, get: function (s) { return s.tier; } },
    type: { order: Object.keys(TYPE_LABEL), label: function (t) { return cap(t); }, get: function (s) { return s.type; } },
    intent: { order: INTENT_ORDER, label: cap, get: function (s) { return s.intent; } }
  };

  function textMatch(s, q) {
    if (!q) return true;
    var hay = (s.title + " " + s.authors + " " + s.venue).toLowerCase();
    return q.split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
  }
  function evMatch(s, ev) {
    if (!ev) return true;
    var p = ev.split(":");
    return s[p[0]][+p[1]] === 1;
  }
  function matches(s, skip) {
    if (!textMatch(s, state.q)) return false;
    for (var k in FILTERS) {
      if (k !== skip && state[k] && FILTERS[k].get(s) !== state[k]) return false;
    }
    if (skip !== "ev" && !evMatch(s, state.ev)) return false;
    return true;
  }

  function buildSelects() {
    Object.keys(FILTERS).forEach(function (k) {
      var sel = $('select[data-key="' + k + '"]');
      var f = FILTERS[k];
      var base = STUDIES.filter(function (s) { return matches(s, k); });
      var html = '<option value="">All (' + base.length + ")</option>";
      f.order.forEach(function (v) {
        var total = STUDIES.filter(function (s) { return f.get(s) === v; }).length;
        if (!total && v !== "DP-bounded") return;
        var n = base.filter(function (s) { return f.get(s) === v; }).length;
        html += '<option value="' + esc(v) + '"' + (state[k] === v ? " selected" : "") + ">" + esc(f.label(v)) + " (" + n + ")</option>";
      });
      sel.innerHTML = html;
      sel.classList.toggle("active", !!state[k]);
    });
    var evSel = $("#f-ev");
    var base = STUDIES.filter(function (s) { return matches(s, "ev"); });
    var html = '<option value="">Any (' + base.length + ")</option>", grp = "";
    EV_OPTIONS.forEach(function (o) {
      if (o.group !== grp) { if (grp) html += "</optgroup>"; html += '<optgroup label="' + esc(o.group) + '">'; grp = o.group; }
      var n = base.filter(function (s) { return evMatch(s, o.value); }).length;
      html += '<option value="' + o.value + '"' + (state.ev === o.value ? " selected" : "") + ">" + esc(o.label) + " (" + n + ")</option>";
    });
    evSel.innerHTML = html + "</optgroup>";
    evSel.classList.toggle("active", !!state.ev);
    $("#q").classList.toggle("active", !!state.q);
  }

  function sortKey(s, k) {
    switch (k) {
      case "year": return +s.year;
      case "tier": return TIER_ORDER.indexOf(s.tier);
      case "ctx": return CTX_ORDER.indexOf(s.ctx);
      case "mech": return MECH_ORDER.indexOf(s.mech);
      case "type": return Object.keys(TYPE_LABEL).indexOf(s.type);
      default: return s.title.toLowerCase();
    }
  }

  var rowsEl = $("#rows");
  function render() {
    state.q = $("#q").value.trim().toLowerCase();
    filtered = STUDIES.filter(function (s) { return matches(s, null); });
    filtered.sort(function (a, b) {
      var x = sortKey(a, state.sort), y = sortKey(b, state.sort);
      if (x < y) return -state.dir;
      if (x > y) return state.dir;
      var ta = a.title.toLowerCase(), tb = b.title.toLowerCase();
      return ta < tb ? -1 : ta > tb ? 1 : 0;
    });
    var html = "";
    filtered.forEach(function (s, i) {
      html += '<tr tabindex="0" data-i="' + i + '" data-id="' + esc(s.id) + '" aria-label="' + esc(s.title) + ', open details">' +
        '<td class="s"><div class="t">' + esc(s.title) + '</div><div class="a">' + esc(shortAuthors(s.authors)) + " &middot; " + esc(s.year) + "</div></td>" +
        '<td class="y">' + esc(s.year) + "</td>" +
        '<td class="ctx">' + esc(cap(s.ctx)) + "</td>" +
        '<td class="mech">' + esc(mechLabel(s.mech)) + "</td>" +
        '<td class="tr">' + tierBadge(s.tier) + "</td>" +
        '<td class="ty">' + esc(TYPE_LABEL[s.type] || s.type) + "</td></tr>";
    });
    rowsEl.innerHTML = html;
    $("#empty").hidden = filtered.length > 0;
    $("#count").textContent = filtered.length + " of " + STUDIES.length + " studies";
    $$("#studies th[data-sort]").forEach(function (th) {
      var k = th.getAttribute("data-sort");
      th.setAttribute("aria-sort", k === state.sort ? (state.dir > 0 ? "ascending" : "descending") : "none");
    });
    renderDist();
    buildSelects();
  }

  function renderDist() {
    var dist = $("#dist"), legend = $("#tierLegend");
    var parts = [], lg = "", aria = [];
    TIER_ORDER.forEach(function (t) {
      var n = filtered.filter(function (s) { return s.tier === t; }).length;
      var key = t === NA ? "na" : t;
      if (n) parts.push('<span data-tier="' + esc(key) + '" style="width:' + (100 * n / Math.max(filtered.length, 1)).toFixed(2) + '%" title="' + esc(TIER_LABEL[t]) + ": " + n + '"></span>');
      lg += "<li>" + tierBadge(t) + ' <span class="n">' + n + "</span></li>";
      aria.push(TIER_LABEL[t] + " " + n);
    });
    dist.innerHTML = parts.join("");
    dist.setAttribute("aria-label", "Guarantee tiers of the listed studies: " + aria.join(", "));
    legend.innerHTML = lg;
  }

  $("#q").addEventListener("input", render);
  $$(".controls select").forEach(function (sel) {
    sel.addEventListener("change", function () { state[sel.getAttribute("data-key")] = sel.value; render(); });
  });
  $("#reset").addEventListener("click", function () {
    state.ctx = state.mech = state.tier = state.type = state.intent = state.ev = "";
    $("#q").value = "";
    render();
  });
  $$("#studies th[data-sort] button").forEach(function (b) {
    b.addEventListener("click", function () {
      var k = b.parentNode.getAttribute("data-sort");
      if (state.sort === k) state.dir = -state.dir; else { state.sort = k; state.dir = k === "year" ? -1 : 1; }
      render();
    });
  });
  rowsEl.addEventListener("click", function (e) {
    var tr = e.target.closest("tr[data-i]");
    if (tr) openStudy(+tr.getAttribute("data-i"), tr);
  });
  rowsEl.addEventListener("keydown", function (e) {
    var tr = e.target.closest("tr[data-i]");
    if (!tr) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openStudy(+tr.getAttribute("data-i"), tr); }
    if (e.key === "ArrowDown" && tr.nextElementSibling) { e.preventDefault(); tr.nextElementSibling.focus(); }
    if (e.key === "ArrowUp" && tr.previousElementSibling) { e.preventDefault(); tr.previousElementSibling.focus(); }
  });

  /* ---------------- Detail drawer ---------------- */
  var drawer = $("#drawer"), backdrop = $("#backdrop"), dIdx = -1, dReturn = null;

  function codeBlock(k, valueHtml, extraHtml, q, l, afterHtml) {
    var h = '<div class="code-block"><div class="k">' + esc(k) + '</div><div class="v">' + valueHtml + "</div>";
    if (extraHtml) h += extraHtml;
    if (q) h += "<blockquote>" + esc(q) + "</blockquote>";
    if (l) h += '<p class="loc">' + esc(l) + "</p>";
    if (afterHtml) h += afterHtml;
    return h + "</div>";
  }

  function openStudy(i, fromEl) {
    if (i < 0 || i >= filtered.length) return;
    dIdx = i;
    if (fromEl) dReturn = fromEl;
    var s = filtered[i];
    $$("#rows tr.current").forEach(function (r) { r.classList.remove("current"); });
    var row = rowsEl.querySelector('tr[data-i="' + i + '"]');
    if (row) row.classList.add("current");

    var h = '<h3 id="d-title" tabindex="-1">' + esc(s.title) + "</h3>";
    h += '<p class="d-meta">' + esc(s.authors.split(";").map(function (x) { return x.trim(); }).join(", ")) + "</p>";
    h += '<p class="d-meta">' + esc(s.venue) + ", " + esc(s.year) + "</p>";
    h += '<div class="d-tags"><span class="tag">' + esc(cap(s.type)) + '</span><span class="tag">' + esc(cap(s.pub)) + "</span></div>";
    if (s.url && /^https?:\/\//.test(s.url)) h += '<a class="d-link" href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">Open the study &#8599;</a>';

    h += '<div class="d-section"><h4>IMGC codes</h4>';
    h += codeBlock("Intent", esc(cap(s.intent)), "", s.intentQ, s.intentL);
    var mechExtra = s.mech === "other" && s.mechOther ? '<p class="extra">' + esc(s.mechOther) + "</p>" : "";
    h += codeBlock("Mechanism", esc(s.mech === NA ? cap(NA) : cap(s.mech)), mechExtra, s.mechQ, s.mechL);
    var tierExtra = "";
    if (s.tier !== NA && s.stated) {
      tierExtra = s.stated === "none stated"
        ? '<p class="extra stated">Guarantee stated: none stated</p>'
        : '<p class="extra stated">Guarantee stated:</p><blockquote>' + esc(s.stated) + "</blockquote>" +
          (s.statedL ? '<p class="loc">' + esc(s.statedL) + "</p>" : "");
    }
    h += codeBlock("Guarantee tier", s.tier === NA ? esc(cap(NA)) : tierBadge(s.tier, true), "",
      s.tierQ ? s.tierQ : "", s.tierL, tierExtra);
    h += codeBlock("Context", esc(cap(s.ctx)), "", s.ctxQ, s.ctxL);
    h += "</div>";

    EV_GROUPS.forEach(function (g) {
      var yes = s[g.key].reduce(function (a, b) { return a + b; }, 0);
      h += '<div class="d-section"><h4>' + esc(g.title) + ' <span class="muted">(' + yes + " of " + g.items.length + ' yes)</span></h4><ul class="chips">';
      g.items.forEach(function (label, j) {
        var y = s[g.key][j] === 1;
        h += '<li class="chip ' + (y ? "yes" : "no") + '"><b>' + (y ? "YES" : "NO") + "</b>" + esc(label) + "</li>";
      });
      h += "</ul></div>";
    });

    $("#d-body").innerHTML = h;
    $("#d-body").scrollTop = 0;
    $("#d-pos").textContent = (i + 1) + " of " + filtered.length;
    $("#d-prev").disabled = i === 0;
    $("#d-next").disabled = i === filtered.length - 1;
    if (drawer.hidden) {
      drawer.hidden = false;
      backdrop.hidden = false;
      document.body.style.overflow = "hidden";
    }
    $("#d-title").focus();
    try { history.replaceState(null, "", "#study=" + encodeURIComponent(s.id)); } catch (e) { /* history API unavailable */ }
  }
  function closeStudy() {
    drawer.hidden = true;
    backdrop.hidden = true;
    document.body.style.overflow = "";
    $$("#rows tr.current").forEach(function (r) { r.classList.remove("current"); });
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* history API unavailable */ }
    var target = rowsEl.querySelector('tr[data-i="' + dIdx + '"]') || dReturn;
    if (target) target.focus();
  }
  $("#d-close").addEventListener("click", closeStudy);
  backdrop.addEventListener("click", closeStudy);
  $("#d-prev").addEventListener("click", function () { openStudy(dIdx - 1); });
  $("#d-next").addEventListener("click", function () { openStudy(dIdx + 1); });
  drawer.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { e.preventDefault(); closeStudy(); return; }
    if (e.key === "Tab") {
      var f = $$('button:not([disabled]), a[href], [tabindex="0"], #d-title', drawer).filter(function (x) { return x.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---------------- Survey grid ---------------- */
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

  function splitSurvey(name) {
    var m = name.match(/^(.*?\(\d{4}\)),\s*(.*)$/);
    return m ? [m[1], m[2]] : [name, ""];
  }

  function buildGrid() {
    var g = $("#sgrid");
    var h = '<caption class="sr-only">Survey comparison. Each cell is a button that shows its evidence below the table.</caption><thead><tr class="grp"><th class="sv" scope="col" rowspan="2">Survey</th>';
    var c = 0;
    CRIT_GROUPS.forEach(function (gr) {
      h += '<th scope="colgroup" colspan="' + gr[1] + '" class="sep-l">' + esc(gr[0]) + "</th>";
      c += gr[1];
    });
    h += "</tr><tr>";
    CRIT_SHORT.forEach(function (n, j) {
      h += '<th scope="col" class="crit' + (groupStart[j] ? " sep-l" : "") + '" title="' + esc(RULES[j][0]) + '">' + esc(n) + "</th>";
    });
    h += "</tr></thead><tbody>";
    var idx = 0;
    SV.groups.forEach(function (gr) {
      h += '<tr class="gh"><th colspan="14" scope="rowgroup">' + esc(gr[0]) + "</th></tr>";
      for (var k = 0; k < gr[1]; k++, idx++) h += surveyRow(SV.surveys[idx], idx, false);
    });
    for (; idx < SV.surveys.length; idx++) h += surveyRow(SV.surveys[idx], idx, true);
    h += '<tr class="totals"><th class="sv" scope="row">Surveys with full coverage (of 15)</th>';
    SV.fullCounts.forEach(function (n, j) { h += '<td class="' + (groupStart[j] ? "sep-l" : "") + '">' + n + "</td>"; });
    h += "</tr></tbody>";
    g.innerHTML = h;
  }
  function surveyRow(s, si, ours) {
    var nm = splitSurvey(s.name);
    var h = '<tr' + (ours ? ' class="ours"' : "") + '><th class="sv" scope="row">' + esc(nm[0]) + (nm[1] ? "<small>" + esc(nm[1]) + "</small>" : "") + "</th>";
    s.cells.forEach(function (cell, j) {
      h += '<td class="cell' + (groupStart[j] ? " sep-l" : "") + '"><button type="button" aria-pressed="false" data-s="' + si + '" data-c="' + j + '" aria-label="' +
        esc(nm[0] + ", " + CRIT_SHORT[j] + ": " + CODE_LABEL[cell.c]) + '"><span class="code-mark ' + cell.c + '" aria-hidden="true"></span></button></td>';
    });
    return h + "</tr>";
  }
  function showCell(si, j) {
    var s = SV.surveys[si], cell = s.cells[j], nm = splitSurvey(s.name);
    var h = "<h3>" + esc(nm[0]) + "</h3>" + (nm[1] ? '<p class="sub-t">' + esc(nm[1]) + "</p>" : "");
    h += '<div class="code-line"><span class="code-mark ' + cell.c + '" aria-hidden="true"></span>' + esc(CRIT_SHORT[j]) + ": " + esc(CODE_LABEL[cell.c]) + "</div>";
    h += '<p class="rule"><strong>' + esc(RULES[j][0]) + ".</strong> Full: " + esc(RULES[j][1]) + ". Partial: " + esc(RULES[j][2]) + ".</p>";
    if (cell.c === "absent") {
      var terms = (cell.t || "").split(";").map(function (x) { return x.trim(); }).filter(Boolean);
      h += "<p><strong>Terms searched in the survey's text</strong></p><ul class=\"terms\">" + terms.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>";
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
  $("#sgrid").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-s]");
    if (b) showCell(+b.getAttribute("data-s"), +b.getAttribute("data-c"));
  });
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
    else {
      var r = document.createRange(); r.selectNodeContents($("#bibtex"));
      var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
      try { document.execCommand("copy"); done(); } catch (e) { /* ignore */ }
    }
  });

  /* ---------------- Start ---------------- */
  render();
  var m = location.hash.match(/^#study=(.+)$/);
  if (m) {
    var id = decodeURIComponent(m[1]);
    var i = filtered.findIndex(function (s) { return s.id === id; });
    if (i >= 0) {
      $("#explore").scrollIntoView();
      openStudy(i, rowsEl.querySelector('tr[data-i="' + i + '"]'));
    }
  }
})();
