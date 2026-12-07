/*
  Widget for /papers/cressint-tf-binding/.
  Mount points: #ci-scan, #ci-chip, #ci-cases, #ci-data, #ci-rebuild.
  Engine: cressint-engine.js. E-score tables (escores.bin) are the Bulyk Lab's
  own published output for five human PBM experiments in their public test
  set; the FOXA1 probe file (foxa1-probes.bin) lets the page recompute that
  table from raw probe ranks, off the page thread in cressint-worker.js.
*/
(function () {
  "use strict";

  var E = window.CressEngine;
  if (!E) return;
  var SCRIPT_BASE = (document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");
  var SVGNS = "http://www.w3.org/2000/svg";
  var TFS = [
    { name: "FOXA1", family: "forkhead", exp: "FOXA1-REF" },
    { name: "OTX2", family: "homeodomain", exp: "OTX2F11-REF" },
    { name: "TBX5", family: "T-box", exp: "TBX5C05-REF" },
    { name: "PKNOX1", family: "TALE homeodomain", exp: "PKNOX1F12-REF" },
    { name: "DLX4", family: "homeodomain", exp: "DLX4B02-REF" }
  ];
  var SEQ0 = "CTTTGTAAACAAGCTGGATTAATCTAGGTGTTAAC";
  var state = {
    tables: null, probes: null, probesLoading: null,
    seq: SEQ0, pos: 28, alt: "A", strong: 0.45,
    kmer: null, listeners: []
  };
  function emit() { state.listeners.forEach(function (fn) { fn(); }); }

  /* ------------------------------------------------------------ helpers */

  function el(tag, attrs, kids) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "text") node.textContent = attrs[k];
      else if (k === "html") node.innerHTML = attrs[k];
      else if (k.slice(0, 2) === "on") node.addEventListener(k.slice(2), attrs[k]);
      else node.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (kid) { if (kid != null) node.appendChild(typeof kid === "string" ? document.createTextNode(kid) : kid); });
    return node;
  }
  function svg(tag, attrs, text) {
    var node = document.createElementNS(SVGNS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (text != null) node.textContent = text;
    return node;
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
  function chartWidth(node) {
    var w = node && node.clientWidth ? node.clientWidth : 640;
    return Math.max(300, Math.min(760, w));
  }
  var resizers = [], resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { resizers.forEach(function (fn) { fn(); }); }, 150);
  });
  function seg(options, value, onPick, label) {
    var wrap = el("div", { class: "seg", role: "radiogroup", "aria-label": label });
    var btns = options.map(function (o) {
      var b = el("button", { type: "button", class: "seg-option", role: "radio", "aria-checked": String(o.value === value), text: o.label });
      if (o.levels) b.setAttribute("data-levels", o.levels);
      if (o.title) b.title = o.title;
      b.addEventListener("click", function () { set(o.value); onPick(o.value); });
      wrap.appendChild(b);
      return b;
    });
    function set(v) { btns.forEach(function (b, i) { b.setAttribute("aria-checked", String(options[i].value === v)); }); }
    wrap.set = set;
    return wrap;
  }
  function fact(dl, term, levels) {
    var dt = el("dt", { text: term }), dd = el("dd");
    if (levels) { dt.setAttribute("data-levels", levels); dd.setAttribute("data-levels", levels); }
    dl.appendChild(dt); dl.appendChild(dd);
    return dd;
  }
  function f3(x) { return x == null || isNaN(x) ? "–" : (x < 0 ? "−" : "") + Math.abs(x).toFixed(3); }
  function int(n) { return Math.round(n).toLocaleString("en-US"); }
  function loadBin(name) {
    return fetch(SCRIPT_BASE + name).then(function (r) {
      if (!r.ok) throw new Error(name + ": HTTP " + r.status);
      return r.arrayBuffer();
    });
  }
  function loadProbes() {
    if (state.probes) return Promise.resolve(state.probes);
    if (!state.probesLoading) state.probesLoading = loadBin("foxa1-probes.bin").then(function (buf) {
      state.probesBuf = buf;
      state.probes = E.readProbes(buf);
      return state.probes;
    });
    return state.probesLoading;
  }
  var worker = null, jobs = {}, jobId = 0;
  function runJob(job, cb) {
    if (!worker) {
      try { worker = new Worker(SCRIPT_BASE + "cressint-worker.js"); }
      catch (err) { cb({ error: String(err) }); return; }
      worker.onmessage = function (e) { var fn = jobs[e.data.id]; if (e.data.done) delete jobs[e.data.id]; if (fn) fn(e.data); };
      worker.onerror = function (e) { Object.keys(jobs).forEach(function (k) { jobs[k]({ error: e.message || "worker error", done: true }); delete jobs[k]; }); worker = null; };
    }
    job.id = ++jobId;
    jobs[job.id] = cb;
    worker.postMessage(job);
  }

  // A horizontal E-score axis from −0.5 to +0.5 with the 0.45 line.
  function eAxis(g, x0, x1, y, opts) {
    opts = opts || {};
    function X(e) { return x0 + (e + 0.5) * (x1 - x0); }
    g.appendChild(svg("line", { x1: x0, x2: x1, y1: y, y2: y, class: "c-grid" }));
    [-0.5, 0, 0.5].forEach(function (t) {
      g.appendChild(svg("line", { x1: X(t), x2: X(t), y1: y - 3, y2: y + 3, class: "c-grid" }));
      if (opts.labels !== false) g.appendChild(svg("text", { x: X(t), y: y + 15, "text-anchor": "middle", class: "c-tick" }, t === 0 ? "0" : (t < 0 ? "−0.5" : "+0.5")));
    });
    return X;
  }

  /* ------------------------------------------------------------ 1. flip one letter */

  function mountScan(root) {
    var seqRow = el("div", { class: "ci-seq", role: "group", "aria-label": "DNA sequence; choose a letter to change" });
    var altSeg = seg(["A", "C", "G", "T"].map(function (b) { return { value: b, label: b }; }), state.alt, function (v) {
      if (v === state.seq[state.pos]) { altSeg.set(state.alt); return; }
      state.alt = v; emit();
    }, "Replacement letter");
    var strongSeg = seg([0.40, 0.45, 0.48].map(function (v) { return { value: v, label: v.toFixed(2), title: "Strong-binding line" }; }), state.strong, function (v) { state.strong = v; emit(); }, "Strong-binding line");
    var resetBtn = el("button", { type: "button", class: "w-btn w-btn-quiet", text: "Reset" });
    var readout = el("p", { class: "w-big" });
    var tableWrap = el("div", { class: "ci-table-wrap" });
    var winWrap = el("div", { class: "ci-table-wrap", "data-levels": "ug grad res" });

    root.appendChild(seqRow);
    root.appendChild(el("div", { class: "w-actions" }, [el("span", { class: "w-label", text: "Change it to" }), altSeg, resetBtn]));
    root.appendChild(el("div", { class: "w-actions", "data-levels": "grad res" }, [el("span", { class: "w-label", text: "Strong-binding line" }), strongSeg]));
    root.appendChild(readout);
    root.appendChild(tableWrap);
    root.appendChild(winWrap);
    root.appendChild(el("p", { class: "w-note", html: "E-scores: the Bulyk Lab's published 8-mer tables for five human protein-binding-microarray experiments in its public test set, standing in for CressInt's 534 <i>Arabidopsis</i> experiments (CisBP), which this page cannot load. The DNA is a made-up 35-letter stretch. Rows are ranked by the stronger allele's score, as CressInt ranks its output; a flag means exactly one allele clears the line." }));

    resetBtn.addEventListener("click", function () { state.seq = SEQ0; state.pos = 28; state.alt = "A"; state.strong = 0.45; strongSeg.set(0.45); emit(); });

    function draw() {
      // sequence
      clear(seqRow);
      for (var i = 0; i < state.seq.length; i++) (function (i) {
        var b = el("button", { type: "button", class: "ci-base" + (i === state.pos ? " on" : ""), text: state.seq[i], "aria-label": "Position " + (i + 1) + ", " + state.seq[i] });
        if (i === state.pos) b.setAttribute("aria-pressed", "true");
        b.addEventListener("click", function () {
          state.pos = i;
          if (state.alt === state.seq[i]) state.alt = "ACGT".replace(state.seq[i], "")[0];
          emit();
        });
        seqRow.appendChild(b);
      })(i);
      altSeg.set(state.alt);
      var rows = TFS.map(function (tf, ti) {
        var r = E.scoreVariant(state.tables[ti], state.seq, state.pos, state.alt, state.strong);
        r.tf = tf; r.ti = ti; return r;
      }).sort(function (a, b) { return b.efinal - a.efinal; });
      var flagged = rows.filter(function (r) { return r.flagged; });
      readout.innerHTML = "Position " + (state.pos + 1) + ": <strong>" + state.seq[state.pos] + " → " + state.alt + "</strong> · " +
        (flagged.length ? flagged.map(function (r) { return r.tf.name + (r.gains ? " gains a site" : " loses a site"); }).join(", ") : "no protein crosses the line");

      // table
      clear(tableWrap);
      var W = chartWidth(tableWrap);
      var t = el("table", { class: "results-table ci-scan-table" });
      t.appendChild(el("thead", null, [el("tr", null, [
        el("th", { text: "Protein" }),
        el("th", { text: "Original " + state.seq[state.pos] }),
        el("th", { text: "Changed " + state.alt }),
        el("th", { class: "ci-col-chart", text: "Best 8-mer score, −0.5 to +0.5" }),
        el("th", { text: "Flag" }),
        el("th", { "data-levels": "ug grad res", text: "Efinal" }),
        el("th", { "data-levels": "ug grad res", text: "Edelta" })
      ])]));
      var body = el("tbody");
      var cw = Math.max(130, Math.min(260, W - 360));
      rows.forEach(function (r) {
        var s = svg("svg", { class: "ci-mini", width: cw, height: 26, viewBox: "0 0 " + cw + " 26", role: "img", "aria-label": r.tf.name + " " + f3(r.ref.max) + " to " + f3(r.nonref.max) });
        var X = eAxis(s, 6, cw - 6, 18, { labels: false });
        s.appendChild(svg("line", { x1: X(state.strong), x2: X(state.strong), y1: 2, y2: 24, class: "ci-line" }));
        s.appendChild(svg("line", { x1: X(r.ref.max), x2: X(r.nonref.max), y1: 12, y2: 12, class: "ci-move" }));
        s.appendChild(svg("circle", { cx: X(r.ref.max), cy: 12, r: 4.5, class: "ci-dot-ref" }));
        s.appendChild(svg("circle", { cx: X(r.nonref.max), cy: 12, r: 4.5, class: "ci-dot-alt" }));
        body.appendChild(el("tr", { class: r.flagged ? "ci-flag-row" : "" }, [
          el("td", null, [el("strong", { text: r.tf.name }), el("span", { class: "ci-fam", text: " " + r.tf.family })]),
          el("td", { class: "ci-num", text: f3(r.ref.max) }),
          el("td", { class: "ci-num", text: f3(r.nonref.max) }),
          el("td", { class: "ci-col-chart" }, [s]),
          el("td", { class: "ci-flag", text: r.flagged ? (r.gains ? "gain" : "loss") : "–" }),
          el("td", { class: "ci-num", "data-levels": "ug grad res", text: f3(r.efinal) }),
          el("td", { class: "ci-num", "data-levels": "ug grad res", text: f3(r.edelta) })
        ]));
      });
      t.appendChild(body);
      tableWrap.appendChild(t);

      // windows for the top row
      clear(winWrap);
      var top = rows[0];
      var wt = el("table", { class: "results-table ci-win-table" });
      wt.appendChild(el("caption", { text: "The eight windows that cover position " + (state.pos + 1) + ", scored on " + top.tf.name + "'s table (choose a window to open it on the chip below)" }));
      wt.appendChild(el("thead", null, [el("tr", null, [el("th", { text: "Window" }), el("th", { text: "Original" }), el("th", { text: "E" }), el("th", { text: "Changed" }), el("th", { text: "E" })])]));
      var wb = el("tbody");
      for (var k = 0; k < 8; k++) {
        var a = top.ref.windows[k], b = top.nonref.windows[k];
        if (!a || !b) { wb.appendChild(el("tr", null, [el("td", { text: String(k + 1) }), el("td", { colspan: 4, class: "ci-fam", text: "runs off the end of the sequence" })])); continue; }
        var off = state.pos - a.start;
        wb.appendChild(el("tr", null, [
          el("td", { text: String(k + 1) }),
          el("td", { class: "ci-kmer" + (k === top.ref.at ? " best" : "") }, [kmerNode(a.word, off)]),
          el("td", { class: "ci-num" + (k === top.ref.at ? " best" : ""), text: f3(a.e) }),
          el("td", { class: "ci-kmer" + (k === top.nonref.at ? " best" : "") }, [kmerNode(b.word, off)]),
          el("td", { class: "ci-num" + (k === top.nonref.at ? " best" : ""), text: f3(b.e) })
        ]));
      }
      wt.appendChild(wb);
      winWrap.appendChild(wt);
      Array.prototype.forEach.call(wb.querySelectorAll(".ci-kmer"), function (cell) {
        cell.setAttribute("tabindex", "0");
        cell.addEventListener("click", function () { state.kmer = cell.textContent; state.kmerTF = top.tf.name; emit(); });
        cell.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); cell.click(); } });
      });
      if (!state.kmer) state.kmer = top.ref.windows[top.ref.at].word;
    }
    function kmerNode(w, off) {
      var span = el("span");
      for (var i = 0; i < w.length; i++) span.appendChild(i === off ? el("b", { text: w[i] }) : document.createTextNode(w[i]));
      return span;
    }
    state.listeners.push(draw);
    resizers.push(draw);
    draw();
  }

  /* ------------------------------------------------------------ 2. the chip */

  function mountChip(root) {
    var loadBtn = el("button", { type: "button", class: "w-btn", text: "Load the FOXA1 chip (540 kB)" });
    var input = el("input", { type: "text", class: "ci-input", maxlength: "8", value: "GTAAACAA", "aria-label": "8-mer to look up", spellcheck: "false", autocomplete: "off" });
    var goBtn = el("button", { type: "button", class: "w-btn w-btn-quiet", text: "Look up" });
    var presets = seg([
      { value: "GTAAACAA", label: "GTAAACAA" },
      { value: "GTCAACAA", label: "GTCAACAA" },
      { value: "AATGTTGA", label: "AATGTTGA" },
      { value: "AAACCCAG", label: "AAACCCAG" }
    ], "GTAAACAA", function (v) { input.value = v; show(); }, "Example 8-mers");
    var keepSeg = seg([
      { value: 1, label: "keep all" }, { value: 0.75, label: "top 3/4" }, { value: 0.5, label: "top half (paper)" }
    ], 0.5, function (v) { keep = v; show(); }, "Fraction kept");
    var keep = 0.5;
    var status = el("p", { class: "w-note" });
    var chart = el("div", { class: "ci-chart-wrap" });
    var dl = el("dl", { class: "ci-facts" });
    var ddN = fact(dl, "Probes carrying it");
    var ddKept = fact(dl, "Kept for the score", "ug grad res");
    var ddE = fact(dl, "E-score");
    var ddPub = fact(dl, "Bulyk Lab file", "grad res");
    var probeList = el("div", { class: "ci-probes ci-table-wrap" });
    var body = el("div", { hidden: "" }, [
      el("div", { class: "w-actions" }, [input, goBtn]),
      el("div", { class: "w-actions" }, [presets]),
      el("div", { class: "w-actions", "data-levels": "grad res" }, [el("span", { class: "w-label", text: "Fraction kept" }), keepSeg]),
      chart, dl, probeList
    ]);
    root.appendChild(el("div", { class: "w-actions" }, [loadBtn]));
    root.appendChild(status);
    root.appendChild(body);
    root.appendChild(el("p", { class: "w-note", text: "Real data: one chamber of a universal protein-binding microarray (41,655 probes, ranked brightest first) from the Bulyk Lab's public test set, human FOXA1. The page counts every probe that carries the 8-mer or its reverse complement in bases 2 to 36, as the lab's code does." }));

    var fg = null;
    loadBtn.addEventListener("click", function () {
      loadBtn.disabled = true; status.textContent = "Loading 41,655 probes…";
      loadProbes().then(function (p) {
        fg = E.foregrounds(p);
        loadBtn.parentNode.hidden = true;
        status.textContent = "";
        body.hidden = false;
        if (state.kmer) input.value = state.kmer;
        show();
      }).catch(function (err) { status.textContent = "The probe file did not load (" + err.message + ")."; loadBtn.disabled = false; });
    });
    goBtn.addEventListener("click", show);
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") show(); });
    state.listeners.push(function () {
      if (fg && state.kmer && state.kmer !== input.value) { input.value = state.kmer; show(); }
    });
    resizers.push(function () { if (fg) show(); });

    function show() {
      var w = input.value.toUpperCase().replace(/[^ACGT]/g, "");
      input.value = w;
      if (w.length !== 8) { status.textContent = "Type eight letters from A, C, G, and T."; return; }
      status.textContent = "";
      presets.set(w);
      var code = E.encode(w), ci = E.canonIndex[code];
      var from = fg.offs[ci], to = fg.offs[ci + 1], N = fg.n;
      var nf = to - from;
      var e = E.truncatedArea(fg.flat, from, to, N, keep);
      var e5 = E.truncatedArea(fg.flat, from, to, N, 0.5);
      var fgKeep = Math.floor(nf * keep), bgKeep = Math.floor((N - nf) * keep);
      ddN.textContent = nf + " of " + int(N) + " (the word or its reverse complement " + E.word(E.rc(code)) + ")";
      ddKept.textContent = "the brightest " + fgKeep + " of them, against the brightest " + int(bgKeep) + " other probes";
      ddE.innerHTML = "<strong>" + f3(e) + "</strong>" + (keep !== 0.5 ? " (" + f3(e5) + " with the paper's top half)" : "");
      ddPub.textContent = (keep === 0.5 ? "the page computes " + E.fmt5(e) + "; the lab's published table says " + state.tables[0][ci].toFixed(5) + (E.fmt5(e) === state.tables[0][ci].toFixed(5) ? " (match)" : " (differs)") : "switch back to the top half to compare");

      // rank strip
      clear(chart);
      var W = chartWidth(chart), H = 118, L = 8, R = W - 8;
      var s = svg("svg", { class: "ci-chart", width: W, height: H, viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Ranks of the " + nf + " probes carrying " + w + " among " + N + " probes" });
      function X(rank) { return L + (rank - 1) / (N - 1) * (R - L); }
      var mid = X(Math.ceil(N * keep));
      s.appendChild(svg("rect", { x: L, y: 30, width: Math.max(0, mid - L), height: 44, class: "ci-kept" }));
      s.appendChild(svg("line", { x1: L, x2: R, y1: 74, y2: 74, class: "c-grid" }));
      for (var i = from; i < to; i++) {
        var r = fg.flat[i], kept = (i - from) < fgKeep;
        s.appendChild(svg("line", { x1: X(r), x2: X(r), y1: 34, y2: 72, class: kept ? "ci-tick-kept" : "ci-tick" }));
      }
      s.appendChild(svg("text", { x: L, y: 20, class: "c-label" }, "brightest"));
      s.appendChild(svg("text", { x: R, y: 20, "text-anchor": "end", class: "c-label" }, "dimmest"));
      [1, 10000, 20000, 30000, 40000].forEach(function (t) {
        if (t > N) return;
        s.appendChild(svg("text", { x: X(t), y: 90, "text-anchor": t === 1 ? "start" : "middle", class: "c-tick" }, t === 1 ? "1" : (t / 1000) + "k"));
      });
      s.appendChild(svg("text", { x: L, y: 110, class: "c-label" }, "probe rank; shaded: the part kept (" + (keep === 1 ? "all" : keep === 0.5 ? "top half" : "top 3/4") + ")"));
      chart.appendChild(s);

      // the brightest three probes that carry it
      clear(probeList);
      var p = state.probes, rc = E.word(E.rc(code));
      var t = el("table", { class: "results-table ci-probe-table" });
      t.appendChild(el("thead", null, [el("tr", null, [el("th", { text: "Rank" }), el("th", { text: "Probe (first 36 bases)" }), el("th", { "data-levels": "ug grad res", text: "Signal" })])]));
      var tb = el("tbody");
      for (var j = from; j < Math.min(to, from + 3); j++) {
        var spot = fg.flat[j], sq = E.probeSeq(p, spot - 1, 36);
        var idx = sq.indexOf(w, 1), len = 8; if (idx < 0) idx = sq.indexOf(rc, 1);
        tb.appendChild(el("tr", null, [
          el("td", { class: "ci-num", text: int(spot) }),
          el("td", { class: "ci-kmer" }, [document.createTextNode(sq.slice(0, idx)), el("b", { text: sq.slice(idx, idx + len) }), document.createTextNode(sq.slice(idx + len))]),
          el("td", { class: "ci-num", "data-levels": "ug grad res", text: int(p.intensity[spot - 1]) })
        ]));
      }
      tb.appendChild(el("tr", null, [el("td", { colspan: 3, class: "ci-fam", text: "… and " + Math.max(0, nf - 3) + " more" })]));
      t.appendChild(tb);
      probeList.appendChild(t);
    }
  }

  /* ------------------------------------------------------------ 3. the paper's three questions */

  var CASES = [
    {
      key: "agl20", label: "1 · A gene", mode: "Intersect",
      input: "Gene name AGL20 (also called SOC1), the 1,000 bases upstream of where it starts",
      datasets: "All ChIP-seq experiments",
      result: "Five MADS-box proteins bind the promoter, in seven ChIP-seq experiments from three studies of flowers and inflorescences. Five CArG boxes (the MADS-box binding site) sit in the promoter, a pair of them inside the peak summits of all five proteins.",
      levelsNote: null
    },
    {
      key: "pif1", label: "2 · A protein's peaks", mode: "Find TF/SNPs",
      input: "Regions bound by PIF1 (also called PIL5) in seedling ChIP-seq",
      datasets: "Variants from 19 strains; PBM 8-mer E-scores",
      result: "53 variants where the reference allele scores above 0.45 for PIF1 and another strain's allele scores below 0.30. One sits in the promoter of RGA: the reference allele matches PIF1's ideal site, and the allele in strain Mt-0 breaks it. PIF3 ChIP-seq peaks overlap the same spot.",
      ref: 0.499, alt: 0.172, refLabel: "reference allele", altLabel: "Mt-0 allele", tf: "PIF1", weak: 0.30
    },
    {
      key: "ft", label: "3 · A trait", mode: "Phenotypes to TF/SNPs",
      input: "Phenotype FT_field: days from germination to first flower",
      datasets: "Genome-wide association variants (107 traits); PBM 8-mer E-scores",
      result: "A flowering-time variant 130 bases upstream of ATCAF1B (expressed in flowers) changes the top-ranked protein's site: AtbZIP63 binds the G allele and not the A allele. The variant overlaps no other functional data set, and it is also an expression QTL.",
      ref: 0.463, alt: 0.138, refLabel: "G allele", altLabel: "A allele", tf: "AtbZIP63"
    }
  ];

  function mountCases(root) {
    var cur = "pif1";
    var pick = seg(CASES.map(function (c) { return { value: c.key, label: c.label }; }), cur, function (v) { cur = v; draw(); }, "Case study");
    var dl = el("dl", { class: "ci-facts" });
    var ddMode = fact(dl, "Mode");
    var ddIn = fact(dl, "Input");
    var ddData = fact(dl, "Searched against", "hs ug grad res");
    var ddOut = fact(dl, "What came back");
    var chart = el("div", { class: "ci-chart-wrap" });
    var ruleDl = el("dl", { class: "ci-facts", "data-levels": "ug grad res" });
    var ddRule = fact(ruleDl, "Exactly one allele above 0.45?");
    var ddFinal = fact(ruleDl, "Efinal = max");
    var ddDelta = fact(ruleDl, "Edelta = |difference|");
    root.appendChild(el("div", { class: "w-actions" }, [pick]));
    root.appendChild(dl);
    root.appendChild(chart);
    root.appendChild(ruleDl);
    root.appendChild(el("p", { class: "w-note", text: "Scores on the chart are the four E-scores the paper prints; the rule and the two summary numbers are computed by this page from them." }));
    function draw() {
      var c = CASES.filter(function (x) { return x.key === cur; })[0];
      ddMode.textContent = c.mode;
      ddIn.textContent = c.input;
      ddData.textContent = c.datasets;
      ddOut.textContent = c.result;
      clear(chart);
      ruleDl.hidden = c.ref == null;
      if (c.ref == null) {
        chart.appendChild(el("p", { class: "w-note", text: "This case is an overlap search: no binding scores are involved, so there is nothing to place on the E-score line. The paper names the five proteins only as MADS-box proteins. Table 1 lists five MADS-box proteins among CressInt\u2019s ChIP-seq data (AG, AP1, SEP3, AP3, and PI, from three studies), which fits the counts; that match is this page\u2019s reading." }));
        return;
      }
      var W = chartWidth(chart), H = 120;
      var s = svg("svg", { class: "ci-chart", width: W, height: H, viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": c.tf + ": " + c.refLabel + " " + c.ref + ", " + c.altLabel + " " + c.alt });
      var X = eAxis(s, 14, W - 14, 84);
      s.appendChild(svg("rect", { x: X(0.45), y: 30, width: X(0.5) - X(0.45), height: 54, class: "ci-strong" }));
      s.appendChild(svg("line", { x1: X(0.45), x2: X(0.45), y1: 26, y2: 90, class: "ci-line" }));
      s.appendChild(svg("text", { x: X(0.45) - 4, y: 22, "text-anchor": "end", class: "c-label" }, "0.45 strong"));
      if (c.weak) {
        s.appendChild(svg("line", { x1: X(c.weak), x2: X(c.weak), y1: 26, y2: 90, class: "ci-line-weak" }));
        s.appendChild(svg("text", { x: X(c.weak) - 4, y: 22, "text-anchor": "end", class: "c-label" }, "0.30 weak"));
      }
      s.appendChild(svg("line", { x1: X(c.ref), x2: X(c.alt), y1: 58, y2: 58, class: "ci-move" }));
      s.appendChild(svg("circle", { cx: X(c.ref), cy: 58, r: 6, class: "ci-dot-ref" }));
      s.appendChild(svg("circle", { cx: X(c.alt), cy: 58, r: 6, class: "ci-dot-alt" }));
      s.appendChild(svg("text", { x: X(c.ref), y: 44, "text-anchor": "end", class: "c-label" }, c.refLabel + " " + c.ref.toFixed(3)));
      s.appendChild(svg("text", { x: X(c.alt), y: 76, "text-anchor": "middle", class: "c-label" }, c.altLabel + " " + c.alt.toFixed(3)));
      s.appendChild(svg("text", { x: 14, y: 112, class: "c-label" }, c.tf + " · 8-mer E-score"));
      chart.appendChild(s);
      var r = E.rule(c.ref, c.alt, 0.45);
      ddRule.textContent = r.flagged ? "Yes: " + c.ref.toFixed(3) + " clears it and " + c.alt.toFixed(3) + " does not, so the variant is reported" : "No";
      ddFinal.textContent = r.efinal.toFixed(3);
      ddDelta.textContent = r.edelta.toFixed(3);
    }
    resizers.push(draw);
    draw();
  }

  /* ------------------------------------------------------------ 4. what sits behind the search box */

  function canonicalCount(k) {
    // count by enumeration for k ≤ 10 (the page's check on the closed form)
    var n = 1 << (2 * k), c = 0, pal = 0;
    for (var x = 0; x < n; x++) { var r = E.rc(x, k); if (x < r) c++; else if (x === r) { c++; pal++; } }
    return { total: n, canonical: c, palindromes: pal };
  }
  function mountData(root) {
    var k = 8;
    var kSeg = seg([2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (v) { return { value: v, label: v + "-mers" }; }), 8, function (v) { k = v; drawK(); }, "Word length");
    var kOut = el("p", { class: "w-big" });
    var kNote = el("p", { class: "w-note", "data-levels": "hs ug grad res" });
    root.appendChild(el("div", { class: "w-actions" }, [kSeg]));
    root.appendChild(kOut);
    root.appendChild(kNote);
    function drawK() {
      var c = canonicalCount(k);
      kOut.innerHTML = "<strong>" + int(c.canonical) + "</strong> distinct " + k + "-letter words, counting a word and its reverse complement once";
      kNote.textContent = "4 to the power " + k + " is " + int(c.total) + " words; " + int(c.palindromes) + " of them read the same on both strands" +
        (k % 2 ? " (none can, for an odd length)" : "") + ", so (" + int(c.total) + " + " + int(c.palindromes) + ") / 2 = " + int(c.canonical) + "." +
        (k === 8 ? " The paper's count of 32,896 possible 8-mers checks out." : "");
    }
    drawK();

    var t = el("table", { class: "results-table ci-inv" });
    t.appendChild(el("thead", null, [el("tr", null, [el("th", { text: "What CressInt holds" }), el("th", { text: "Count in the paper" }), el("th", { text: "Source" }), el("th", { "data-levels": "grad res", text: "Check" })])]));
    var rows = [
      ["Proteins with a binding model", "575 A. thaliana TFs", "PBMs (CisBP 1.01)", "534 experiments = 267 constructs × 2 array designs; 466 direct + 68 from related proteins = 534"],
      ["8-mer scores per experiment", "32,896", "PBMs", "computed above"],
      ["Natural DNA variants", "4,355,790 in 19 strains", "Gan et al. 2011", "–"],
      ["… of which expression QTLs", "317,570 (P < 0.001)", "Gan et al. 2011", "7.3% of the variants"],
      ["Trait-linked variants", "1,004 across 107 traits", "Atwell et al. 2010", "Methods: 178 significant + 943 top-ten = 1,121; the two counts agree only if 117 variants are in both sets"],
      ["Open-chromatin maps", "DNase-seq, seedlings", "Sullivan et al. 2014", "–"],
      ["ChIP-seq experiments", "14 for proteins, 3 for histone marks", "13 studies", "QC passed 16 of 26 data sets; 14 + 3 = 17"]
    ];
    var tb = el("tbody");
    rows.forEach(function (r) {
      tb.appendChild(el("tr", null, [el("td", { text: r[0] }), el("td", { text: r[1] }), el("td", { text: r[2] }), el("td", { "data-levels": "grad res", class: "ci-fam", text: r[3] })]));
    });
    t.appendChild(tb);
    root.appendChild(el("div", { class: "ci-table-wrap" }, [t]));

    // modes
    var modes = [
      { value: "intersect", label: "Intersect", text: "Your regions or genes → every data set that overlaps them (ChIP-seq peaks, open chromatin, variants), as a sortable table." },
      { value: "tfsnp", label: "Find TF/SNPs", text: "Your regions → every variant inside them → for each, the proteins whose best 8-mer score crosses 0.45 for one allele only." },
      { value: "pheno", label: "Phenotypes to TF/SNPs", text: "A trait → its association variants → the same allele-by-allele binding check." }
    ];
    var modeOut = el("p", { class: "w-note ci-mode" });
    var modeSeg = seg(modes, "intersect", function (v) { modeOut.textContent = modes.filter(function (m) { return m.value === v; })[0].text; }, "CressInt mode");
    modeOut.textContent = modes[0].text;
    root.appendChild(el("div", { class: "w-actions" }, [el("span", { class: "w-label", text: "Mode" }), modeSeg]));
    root.appendChild(modeOut);
  }

  /* ------------------------------------------------------------ 5. rebuild and stress-test */

  function mountRebuild(root) {
    var runBtn = el("button", { type: "button", class: "w-btn", text: "Rebuild FOXA1's table" });
    var simBtn = el("button", { type: "button", class: "w-btn w-btn-quiet", text: "Flag rate on random DNA" });
    var status = el("p", { class: "w-note" });
    var chart = el("div", { class: "ci-chart-wrap" });
    var out = el("div", { class: "ci-table-wrap" });
    root.appendChild(el("div", { class: "w-actions" }, [runBtn, simBtn]));
    root.appendChild(status);
    root.appendChild(chart);
    root.appendChild(out);

    runBtn.addEventListener("click", function () {
      runBtn.disabled = true; status.textContent = "Loading probes…";
      loadProbes().then(function () {
        status.textContent = "Scoring 32,896 8-mers from 41,655 probes on a background thread…";
        runJob({ kind: "rebuild", buf: state.probesBuf.slice(0) }, function (msg) {
          runBtn.disabled = false;
          if (msg.error) { status.textContent = "The rebuild failed (" + msg.error + ")."; return; }
          var e = new Float64Array(msg.e), pub = state.tables[0];
          var match = 0, maxd = 0, over = 0;
          for (var i = 0; i < E.NCANON; i++) {
            if (E.fmt5(e[i]) === pub[i].toFixed(5)) match++;
            maxd = Math.max(maxd, Math.abs(e[i] - pub[i]));
            if (e[i] > 0.45) over++;
          }
          status.innerHTML = "Done in " + msg.ms + " ms: <strong>" + int(match) + " of " + int(E.NCANON) + "</strong> E-scores match the Bulyk Lab's published file to all five printed decimals (largest gap " + maxd.toExponential(1) + "). " + over + " 8-mers score above 0.45.";
          drawHist(e);
        });
      }).catch(function (err) { runBtn.disabled = false; status.textContent = "The probe file did not load (" + err.message + ")."; });
    });

    simBtn.addEventListener("click", function () {
      simBtn.disabled = true; status.textContent = "Scoring 20,000 random single-letter changes against all five tables…";
      runJob({ kind: "flagrate", tables: state.tables.map(function (t) { return t.buffer.slice(0); }), n: 20000, seed: 20151 }, function (msg) {
        simBtn.disabled = false;
        if (msg.error) { status.textContent = "The simulation failed (" + msg.error + ")."; return; }
        status.textContent = "Computed by this page, not the paper: 20,000 random changes in uniformly random DNA (seed 20151).";
        clear(out);
        var t = el("table", { class: "results-table ci-sim" });
        t.appendChild(el("thead", null, [el("tr", null, [el("th", { text: "Table" }), el("th", { text: "8-mers above 0.45" }), el("th", { text: "Changes flagged" }), el("th", { text: "… with Edelta < 0.1" }), el("th", { text: "Big drops missed" })])]));
        var tb = el("tbody");
        msg.rows.forEach(function (r, i) {
          tb.appendChild(el("tr", null, [
            el("td", { text: TFS[i].name }),
            el("td", { class: "ci-num", text: int(r.over) }),
            el("td", { class: "ci-num", text: int(r.flag) + " (" + (100 * r.flag / msg.n).toFixed(2) + "%)" }),
            el("td", { class: "ci-num", text: int(r.smallDelta) }),
            el("td", { class: "ci-num", text: int(r.missed) })
          ]));
        });
        t.appendChild(tb);
        out.appendChild(t);
        out.appendChild(el("p", { class: "w-note", text: "“Big drops missed”: changes where the best score falls by more than 0.25 but both alleles stay on the same side of 0.45, so the rule does not report them. “Edelta < 0.1”: flagged changes that barely cross the line." }));
      });
    });

    function drawHist(e) {
      clear(chart);
      var W = chartWidth(chart), H = 170, L = 40, R = W - 10, T = 14, B = 136;
      var bins = 50, h = new Array(bins).fill(0);
      for (var i = 0; i < e.length; i++) h[Math.min(bins - 1, Math.max(0, Math.floor((e[i] + 0.5) * bins)))]++;
      var mx = Math.max.apply(null, h);
      var s = svg("svg", { class: "ci-chart", width: W, height: H, viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Histogram of 32,896 FOXA1 E-scores" });
      var bw = (R - L) / bins;
      function Y(v) { return B - Math.sqrt(v / mx) * (B - T); }
      [0, 100, 1000, 3000].forEach(function (v) {
        if (v > mx) return;
        s.appendChild(svg("line", { x1: L, x2: R, y1: Y(v), y2: Y(v), class: "c-grid" }));
        s.appendChild(svg("text", { x: L - 4, y: Y(v) + 4, "text-anchor": "end", class: "c-tick" }, int(v)));
      });
      h.forEach(function (v, i) {
        var lo = -0.5 + i / bins;
        s.appendChild(svg("rect", { x: L + i * bw + 0.5, y: Y(v), width: Math.max(1, bw - 1), height: B - Y(v), class: lo >= 0.44 ? "ci-bar-hot" : "ci-bar" }));
      });
      var x45 = L + (0.45 + 0.5) * (R - L);
      s.appendChild(svg("line", { x1: x45, x2: x45, y1: T, y2: B + 4, class: "ci-line" }));
      s.appendChild(svg("text", { x: x45 - 4, y: T + 10, "text-anchor": "end", class: "c-label" }, "0.45"));
      [-0.5, 0, 0.5].forEach(function (t) { s.appendChild(svg("text", { x: L + (t + 0.5) * (R - L), y: B + 16, "text-anchor": "middle", class: "c-tick" }, t === 0 ? "0" : (t < 0 ? "−0.5" : "+0.5"))); });
      s.appendChild(svg("text", { x: L, y: H - 4, class: "c-label" }, "FOXA1 E-scores, 32,896 8-mers (square-root count scale)"));
      chart.appendChild(s);
    }
  }

  /* ------------------------------------------------------------ boot */

  var mounts = [["ci-scan", mountScan], ["ci-chip", mountChip], ["ci-cases", mountCases], ["ci-data", mountData], ["ci-rebuild", mountRebuild]];
  loadBin("escores.bin").then(function (buf) {
    state.tables = E.readTables(buf);
    mounts.forEach(function (mt) {
      var rootEl = document.getElementById(mt[0]);
      if (!rootEl) return;
      mt[1](rootEl);
      rootEl.classList.add("w-ready");
    });
  }).catch(function (err) {
    mounts.forEach(function (mt) {
      var rootEl = document.getElementById(mt[0]);
      if (rootEl) rootEl.appendChild(el("p", { class: "w-note", text: "The demo data did not load (" + err + ")." }));
    });
  });
})();
