/*
  CRAFT widget for /papers/craft-ai-literacy/.
  Mount points: #cr-cycle, #cr-time, #cr-confidence, #cr-diffs, #cr-evidence.

  Demo 1 walks the five CRAFT phases (Table 3) and runs one Check the Machine routine
  on the paper's own classroom example (a temperature sensor that reads the chip).
  Demo 2 draws Table 5, the planned minutes of the two workshops.
  Demo 3 draws Tables 7 and 9 (self-ratings before and after) and the using-versus-checking
  comparison of Table 8.
  Demo 4 (graduate and researcher) shows the within-person differences this page recovers
  from Table 8 and reruns the exact signed-rank test on them.
  Demo 5 draws Table 11, what teachers wrote down as evidence.
  Arithmetic lives in craft-engine.js; recovered differences, intervals, and leave-out runs are the page's own.
*/
(function () {
  "use strict";

  var E = window.CraftEngine;
  var D = E.DATA;
  var SVGNS = "http://www.w3.org/2000/svg";

  var state = { phase: "fort", ws: "w1", countLab: false, evid: "post", diffs: "w1", zero: "pratt", dropped: {} };

  /* ---------------------------------------------------------------- helpers */

  function el(tag, attrs, kids) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "text") node.textContent = attrs[k];
      else if (k === "html") node.innerHTML = attrs[k];
      else if (k.slice(0, 2) === "on") node.addEventListener(k.slice(2), attrs[k]);
      else node.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (kid) { if (kid) node.appendChild(typeof kid === "string" ? document.createTextNode(kid) : kid); });
    return node;
  }
  function svg(tag, attrs, text) {
    var node = document.createElementNS(SVGNS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function chartWidth(node) {
    var w = node && node.clientWidth ? node.clientWidth : 640;
    return Math.max(300, Math.min(760, w));
  }
  function fix(x, d) { return Number(x).toFixed(d).replace(/^-/, "\u2212"); }
  function sgn(x, d) { return (x > 0 ? "+" : "") + fix(x, d); }
  function pct(x, d) { return fix(100 * x, d === undefined ? 0 : d) + "%"; }
  function pfmt(p) { return p < 0.001 ? "< 0.001" : p.toFixed(3); }

  var redraws = [];
  var resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { redraws.forEach(function (fn) { fn(); }); }, 150);
  });
  document.addEventListener("paperlevel", function () {
    setTimeout(function () { redraws.forEach(function (fn) { fn(); }); }, 0);
  });

  function segmented(label, options, value, onChange) {
    var wrap = el("div", { class: "seg", role: "radiogroup", "aria-label": label });
    var buttons = options.map(function (opt) {
      var b = el("button", { type: "button", class: "seg-option", role: "radio", "data-value": String(opt.value), text: opt.label });
      if (opt.title) b.setAttribute("title", opt.title);
      b.addEventListener("click", function () { set(opt.value); onChange(opt.value); });
      wrap.appendChild(b);
      return b;
    });
    function set(v) {
      buttons.forEach(function (b) { b.setAttribute("aria-checked", b.getAttribute("data-value") === String(v) ? "true" : "false"); });
    }
    set(value);
    wrap.set = set;
    return wrap;
  }
  function note(html, levels) {
    var p = el("p", { class: "w-note", html: html });
    if (levels) p.setAttribute("data-levels", levels);
    return p;
  }
  function row(label, control) {
    return el("div", { class: "w-actions" }, [el("span", { class: "w-mono", text: label }), control]);
  }

  /* ------------------------------------------------ demo 1: the cycle */

  var PHASES = [
    { id: "ctx", name: "Contextualize", purpose: "Tie the topic to a real practice and a standard, and say what counts as evidence in that practice.",
      ready: "The learner states the purpose of the work, its standard, and one acceptable check.",
      missing: "Bring a concrete case from practice and connect it to the learner's own setting.",
      example: "A teacher brings a lesson they already teach, such as a genetics unit, and names the standard it serves." },
    { id: "ref", name: "Reframe", purpose: "Record the current idea and test it with a discrepant event, after a prediction.",
      ready: "The learner predicted, saw the outcome, and explains why the first idea failed.",
      missing: "Use a second event that the old idea also fails, or open with a prediction.",
      example: "Teachers name the misconception their students hold and plan the event that will surprise it." },
    { id: "asm", name: "Assemble", purpose: "Build the artifact while guidance is withdrawn in stages (I Do, We Do, You Do).",
      ready: "The group completes the partial artifact, each member explains a decision, and the draft meets the standard.",
      missing: "Return to shared work with a smaller gap or a second worked example.",
      example: "The facilitator rejects a poor AI answer in front of everyone, groups draft together, then each teacher drafts alone." },
    { id: "fort", name: "Fortify", purpose: "Check the artifact, including any tool output, against independent evidence.",
      ready: "A prediction, a comparison, and the evidence are recorded, and each key claim is marked verified, corrected, or unverified.",
      missing: "Seek evidence or an expert. An error returns the learner to the Assemble phase; an outdated idea returns them to the Reframe phase.",
      example: "Teachers run the four-step Check the Machine routine below." },
    { id: "tra", name: "Transfer", purpose: "Carry the checked work and its principle to a new setting and new people.",
      ready: "The learner applies the principle to a case that looks different and states what was checked and what was not.",
      missing: "State the principle with a second example, plan a supported first use, and start the next cycle.",
      example: "Teachers sketch how their own students will run the routine in class." }
  ];

  function mountCycle(root) {
    var strip = el("ol", { class: "cr-strip", "aria-label": "The five CRAFT phases" });
    var detail = el("div", { class: "cr-phase" });
    var btns = PHASES.map(function (ph, i) {
      var b = el("button", { type: "button", class: "cr-step", "aria-pressed": "false" }, [
        el("span", { class: "cr-step-n", text: String(i + 1) }), el("span", { text: ph.name })
      ]);
      b.addEventListener("click", function () { state.phase = ph.id; drawPhase(); });
      strip.appendChild(el("li", null, [b]));
      return b;
    });
    root.appendChild(strip);
    root.appendChild(el("p", { class: "cr-return", text: "Return paths: an error found in the Fortify phase sends the work back to the Assemble phase; an outdated idea sends it back to the Reframe phase." }));
    root.appendChild(detail);

    function drawPhase() {
      var ph = PHASES.filter(function (p) { return p.id === state.phase; })[0];
      btns.forEach(function (b, i) { b.setAttribute("aria-pressed", PHASES[i].id === state.phase ? "true" : "false"); });
      detail.innerHTML = "";
      detail.appendChild(el("p", { class: "cr-def", html: "<strong>" + ph.name + ".</strong> " + ph.purpose }));
      detail.appendChild(el("p", { class: "w-note", text: "In the workshops, " + ph.example.charAt(0).toLowerCase() + ph.example.slice(1) }));
      var t = el("table", { class: "cr-spec", "data-levels": "ug grad res" });
      t.appendChild(el("tbody", null, [
        el("tr", null, [el("th", { text: "Ready to move on when" }), el("td", { text: ph.ready })]),
        el("tr", null, [el("th", { text: "If that evidence is missing" }), el("td", { text: ph.missing })])
      ]));
      detail.appendChild(t);
    }
    drawPhase();

    // Check the Machine
    var cm = el("div", { class: "cr-cm" });
    root.appendChild(el("h3", { class: "cr-h", text: "Check the Machine, step by step" }));
    root.appendChild(cm);
    var pred = { what: null, vs: null }, shown = false, verdict = null;

    function radioGroup(name, label, opts, key) {
      var fs = el("fieldset", { class: "cr-fs" }, [el("legend", { text: label })]);
      opts.forEach(function (o) {
        var id = "cr-" + name + "-" + o.v;
        var inp = el("input", { type: "radio", name: "cr-" + name, id: id, value: o.v });
        if (pred[key] === o.v) inp.checked = true;
        inp.addEventListener("change", function () { pred[key] = o.v; drawCM(); });
        fs.appendChild(el("label", { for: id, class: "cr-opt" }, [inp, " " + o.t]));
      });
      return fs;
    }

    function drawCM() {
      cm.innerHTML = "";
      cm.appendChild(el("div", { class: "cr-cmrow" }, [el("span", { class: "cr-cmn", text: "1" }), el("div", null, [
        el("p", { class: "cr-cmh", text: "State the task" }),
        el("p", { text: "A class microcontroller has a built-in temperature sensor. A teacher asks an AI tool for code that reports the classroom temperature." })
      ])]));
      var s2 = el("div", null, [el("p", { class: "cr-cmh", text: "Predict before you look" }),
        radioGroup("what", "What does the built-in sensor measure?", [{ v: "room", t: "The air in the room" }, { v: "chip", t: "The processor chip itself" }, { v: "unsure", t: "Not sure" }], "what"),
        radioGroup("vs", "Next to a thermometer on the wall, its reading will be", [{ v: "same", t: "About the same" }, { v: "differ", t: "Different, because it tracks the chip" }, { v: "unsure", t: "Not sure" }], "vs")]);
      cm.appendChild(el("div", { class: "cr-cmrow" }, [el("span", { class: "cr-cmn", text: "2" }), s2]));

      var ready = pred.what && pred.vs;
      var s3 = el("div", null, [el("p", { class: "cr-cmh", text: "Compare the output with your prediction and with independent evidence" })]);
      if (!ready) s3.appendChild(el("p", { class: "w-note", text: "Make both predictions first. The routine asks for a prediction before the tool's answer appears." }));
      else if (!shown) s3.appendChild(el("button", { type: "button", class: "w-btn", text: "Show the tool's answer", onclick: function () { shown = true; drawCM(); } }));
      else {
        s3.appendChild(el("pre", { class: "cr-code" }, [el("code", { text: "# Reports the classroom temperature\ntemp_c = read_internal_sensor()\nprint(\"Room temperature:\", temp_c, \"C\")" })]));
        s3.appendChild(el("p", { class: "w-note", text: "Tool output written by this page to match the paper's example; it is not a recorded AI response." }));
        var t = el("table", { class: "cr-compare" });
        t.appendChild(el("tbody", null, [
          el("tr", null, [el("th", { text: "Your prediction" }), el("td", { text: pred.what === "chip" ? "The sensor measures the chip." : pred.what === "room" ? "The sensor measures the room air." : "Not sure what the sensor measures." })]),
          el("tr", null, [el("th", { text: "The tool's claim" }), el("td", { text: "The reading is the room temperature." })]),
          el("tr", null, [el("th", { text: "Independent evidence" }), el("td", { text: "The chip's documentation describes an on-chip sensor that tracks the temperature of the processor, and a wall thermometer gives a second reading to compare against." })])
        ]));
        s3.appendChild(t);
        var agree = pred.what === "chip";
        s3.appendChild(el("p", { class: "w-big", html: agree ? "<strong>Your prediction caught the error.</strong> The code runs, but its label claims something the sensor does not measure." : "<strong>The evidence disagrees with the tool" + (pred.what === "room" ? " and with your prediction" : "") + ".</strong> A surprise like this is the discrepant event that the Reframe phase plans for." }));
      }
      cm.appendChild(el("div", { class: "cr-cmrow" }, [el("span", { class: "cr-cmn", text: "3" }), s3]));

      var s4 = el("div", null, [el("p", { class: "cr-cmh", text: "Record a takeaway" })]);
      if (shown) {
        s4.appendChild(segmented("Mark the claim", [{ value: "verified", label: "Verified" }, { value: "corrected", label: "Corrected" }, { value: "unverified", label: "Unverified" }], verdict, function (v) { verdict = v; drawCM(); }));
        var msg = {
          verified: "The independent evidence contradicts the tool's label, so this claim cannot be marked verified. Return to the comparison in step 3.",
          corrected: "Corrected. The error sends the draft back to the Assemble phase, where the code's label changes to name what the sensor measures." + (pred.what !== "chip" ? " Your prediction also changed, which returns the idea itself to the Reframe phase." : ""),
          unverified: "Unverified is the honest mark when no evidence is at hand. Here the documentation and the thermometer are both available, so the claim can be checked and corrected."
        };
        if (verdict) s4.appendChild(el("p", { class: "cr-verdict", text: msg[verdict] }));
      } else s4.appendChild(el("p", { class: "w-note", text: "Available after the comparison." }));
      cm.appendChild(el("div", { class: "cr-cmrow" }, [el("span", { class: "cr-cmn", text: "4" }), s4]));
      cm.appendChild(el("div", { class: "w-actions" }, [el("button", { type: "button", class: "w-btn w-btn-quiet", text: "Start over", onclick: function () { pred = { what: null, vs: null }; shown = false; verdict = null; drawCM(); } })]));
      cm.appendChild(el("p", { class: "w-source", text: "Paper, Sections 3.4 and 4.1 (Check the Machine; the temperature-sensor example) and Table 3 (phase specification, paraphrased)" }));
    }
    drawCM();
  }

  /* ------------------------------------------------ demo 2: the minutes */

  function mountTime(root) {
    var toggle = segmented("Workshop 1's cross-platform lab", [{ value: "no", label: "Paper's count" }, { value: "yes", label: "Count the 30-minute lab as checking" }], "no", function (v) { state.countLab = v === "yes"; draw(); });
    var chart = el("div", { class: "cr-chart" });
    var legend = el("div", { class: "c-legend" }, [
      el("span", { class: "cr-lg" }, [el("span", { class: "cr-sw cr-sw-check" }), "Checking AI output"]),
      el("span", { class: "cr-lg" }, [el("span", { class: "cr-sw cr-sw-other" }), "Other instruction"]),
      el("span", { class: "cr-lg" }, [el("span", { class: "cr-sw cr-sw-non" }), "Breaks, opening, and surveys"])
    ]);
    var big = el("p", { class: "w-big" });
    var tableWrap = el("div", { class: "cr-table-wrap", "data-levels": "ug grad res" });
    root.appendChild(row("Workshop 1:", toggle));
    root.appendChild(chart);
    root.appendChild(legend);
    root.appendChild(big);
    root.appendChild(tableWrap);
    root.appendChild(el("p", { class: "w-source", text: "Paper, Table 5 (planned minutes; activities paraphrased) and Section 5.3 (the 30-minute lab inside the Assemble phase)" }));

    function checking(ws) {
      var a = D.agenda[ws];
      return ws === "w1" && state.countLab ? a.checkingAlt : a.checking;
    }
    function draw() {
      chart.innerHTML = "";
      var w = chartWidth(chart), narrow = w < 520;
      var left = narrow ? 0 : 112, right = w - 4, rowH = narrow ? 64 : 52;
      var h = 10 + 2 * rowH + 22;
      var s = svg("svg", { viewBox: "0 0 " + w + " " + h, class: "cr-svg", role: "img", "aria-label": "Planned minutes in each workshop, by CRAFT phase" });
      function X(m) { return left + (right - left) * m / 210; }
      [0, 30, 60, 90, 120, 150, 180, 210].forEach(function (g) {
        s.appendChild(svg("line", { x1: X(g), x2: X(g), y1: 6, y2: h - 18, class: "c-grid" }));
        s.appendChild(svg("text", { x: X(g), y: h - 4, "text-anchor": g === 210 ? "end" : "middle", class: "c-tick" }, g + (g === 210 ? " min" : "")));
      });
      ["w1", "w2"].forEach(function (ws, i) {
        var a = D.agenda[ws], y = 10 + i * rowH, by = narrow ? y + 18 : y + 4, bh = 26, x0 = 0;
        s.appendChild(svg("text", { x: narrow ? 0 : left - 8, y: narrow ? y + 12 : y + 22, "text-anchor": narrow ? "start" : "end", class: "c-label" }, narrow ? a.name : (ws === "w1" ? "Workshop 1" : "Workshop 2")));
        a.rows.forEach(function (r) {
          var parts = [];
          if (ws === "w1" && r.id === "asm" && state.countLab) parts = [{ m: r.alt, c: "cr-check" }, { m: r.min - r.alt, c: "cr-other" }];
          else parts = [{ m: r.min, c: r.nonInstr ? "cr-non" : r.check ? "cr-check" : "cr-other" }];
          var segStart = x0;
          parts.forEach(function (pt) {
            var rect = svg("rect", { x: X(x0), y: by, width: Math.max(0, X(x0 + pt.m) - X(x0) - 1), height: bh, class: pt.c });
            rect.appendChild(svg("title", null, r.phase + ": " + r.min + " minutes. " + r.what));
            s.appendChild(rect);
            x0 += pt.m;
          });
          var short = { ctx: "C", ref: "R", asm: "A", fort: "F", tra: "T", brk: "", open: "" }[r.id];
          if (short && X(segStart + r.min) - X(segStart) > 14) s.appendChild(svg("text", { x: (X(segStart) + X(segStart + r.min)) / 2, y: by + 17, "text-anchor": "middle", class: "cr-seglabel" }, short));
        });
      });
      chart.appendChild(s);
      var c1 = checking("w1"), c2 = checking("w2");
      big.innerHTML = "Checking AI output: <strong>" + c1 + " of 163</strong> instructional minutes in Workshop 1 (" + pct(c1 / 163) + ") and <strong>" + c2 + " of 165</strong> in Workshop 2 (" + pct(c2 / 165) + ")." +
        (state.countLab ? " The paper notes that counting the lab this way gives 58 minutes; the percentage is the page's arithmetic." : "");
      tableWrap.innerHTML = "";
      var t = el("table", { class: "results-table cr-agenda" });
      t.appendChild(el("thead", null, [el("tr", null, ["Phase", "Workshop 1", "Workshop 2"].map(function (x) { return el("th", { text: x }); }))]));
      var tb = el("tbody");
      D.agenda.w1.rows.forEach(function (r, i) {
        var r2 = D.agenda.w2.rows[i];
        function cell(x, ws) {
          var isCheck = x.check || (ws === "w1" && x.id === "asm" && state.countLab);
          return el("td", { class: isCheck ? "is-check" : "" }, [el("span", { class: "cr-min", text: x.min + " min" }), " " + x.what]);
        }
        tb.appendChild(el("tr", null, [el("td", { text: r.phase }), cell(r, "w1"), cell(r2, "w2")]));
      });
      t.appendChild(tb);
      tableWrap.appendChild(t);
    }
    redraws.push(draw);
    draw();
  }

  /* ------------------------------------------------ demo 3: self-ratings */

  function mountConfidence(root) {
    var pick = segmented("Workshop", [{ value: "w1", label: "Workshop 1 · using AI" }, { value: "w2", label: "Workshop 2 · checking AI" }], state.ws, function (v) { state.ws = v; draw(); });
    var view = segmented("Show", [{ value: "change", label: "Change" }, { value: "prepost", label: "Before and after" }], "change", function (v) { mode = v; draw(); });
    var mode = "change";
    var chart = el("div", { class: "cr-chart" });
    var big = el("p", { class: "w-big" });
    var extra = el("div", { "data-levels": "grad res" });
    var src = el("p", { class: "w-source" });
    root.appendChild(row("Workshop:", pick));
    root.appendChild(row("Show:", view));
    root.appendChild(chart);
    root.appendChild(big);
    root.appendChild(extra);
    root.appendChild(src);

    function draw() {
      var items = D.items[state.ws];
      chart.innerHTML = "";
      var w = chartWidth(chart), narrow = w < 560;
      var labelW = narrow ? 0 : Math.min(300, Math.round(w * 0.42));
      var left = labelW + 12, right = w - 12, rowH = narrow ? 40 : 26;
      var h = 8 + items.length * rowH + 26;
      var s = svg("svg", { viewBox: "0 0 " + w + " " + h, class: "cr-svg", role: "img", "aria-label": mode === "change" ? "Mean change on each item with its 95 percent interval" : "Mean rating before and after on each item" });
      var lo = mode === "change" ? 0 : 1, hi = mode === "change" ? 2.5 : 5;
      function X(v) { return left + (right - left) * (v - lo) / (hi - lo); }
      var ticks = mode === "change" ? [0, 0.5, 1, 1.5, 2, 2.5] : [1, 2, 3, 4, 5];
      ticks.forEach(function (g) {
        s.appendChild(svg("line", { x1: X(g), x2: X(g), y1: 4, y2: h - 22, class: "c-grid" }));
        s.appendChild(svg("text", { x: X(g), y: h - 8, "text-anchor": "middle", class: "c-tick" }, mode === "change" ? "+" + g : String(g)));
      });
      items.forEach(function (it, i) {
        var y = 8 + i * rowH, cy = narrow ? y + 26 : y + 12;
        var cls = it.key === "use" ? "cr-use" : it.key === "check" ? "cr-chk" : "cr-item";
        s.appendChild(svg("text", { x: narrow ? 0 : labelW, y: narrow ? y + 11 : y + 16, "text-anchor": narrow ? "start" : "end", class: "c-label" + (it.key ? " c-strong" : "") }, it.id + " · " + it.label));
        if (mode === "change") {
          s.appendChild(svg("line", { x1: X(it.lo), x2: X(it.hi), y1: cy, y2: cy, class: "cr-ci " + cls }));
          s.appendChild(svg("circle", { cx: X(it.ch), cy: cy, r: 5, class: "cr-dot " + cls }));
          s.appendChild(svg("text", { x: Math.min(X(it.hi) + 6, right - 30), y: cy - 6, class: "cr-val" }, "+" + fix(it.ch, 2)));
        } else {
          s.appendChild(svg("line", { x1: X(it.pre), x2: X(it.post), y1: cy, y2: cy, class: "cr-arrow " + cls }));
          s.appendChild(svg("circle", { cx: X(it.pre), cy: cy, r: 4, class: "cr-pre" }));
          s.appendChild(svg("circle", { cx: X(it.post), cy: cy, r: 5, class: "cr-dot " + cls }));
          s.appendChild(svg("text", { x: Math.min(X(it.post) + 7, right - 30), y: cy + 4, class: "cr-val" }, fix(it.pre, 2) + " → " + fix(it.post, 2)));
        }
      });
      chart.appendChild(s);

      var C = D.contrasts.filter(function (c) { return c.id === state.ws; })[0];
      var use = items.filter(function (x) { return x.key === "use"; })[0], chk = items.filter(function (x) { return x.key === "check"; })[0];
      big.innerHTML = "Confidence <strong>using</strong> AI (C1) rose " + fix(use.ch, 2) + "; confidence <strong>identifying its errors</strong> (C2) rose " + fix(chk.ch, 2) + "." +
        (state.ws === "w1" ? " Within each teacher, using rose " + fix(C.diff, 2) + " points more than checking (exact p = " + fix(C.p, 3) + ", the paper's one planned test)."
          : " Within each teacher, the difference was " + fix(C.diff, 2) + " (exact p = " + fix(C.p, 3) + ", exploratory). The two kinds of confidence rose by similar amounts.");

      extra.innerHTML = "";
      var t = el("table", { class: "results-table cr-items" });
      t.appendChild(el("thead", null, [el("tr", null, ["Item", "n", "Before (SD)", "After (SD)", "Change [95% CI]", "Same/up/down", "Exact p", "Holm p", "g_av", "r"].map(function (x) { return el("th", { text: x }); }))]));
      var tb = el("tbody");
      items.forEach(function (it) {
        tb.appendChild(el("tr", { class: it.key ? "is-key" : "" }, [it.id, String(it.n), fix(it.pre, 2) + " (" + fix(it.preSd, 2) + ")", fix(it.post, 2) + " (" + fix(it.postSd, 2) + ")",
          "+" + fix(it.ch, 2) + " [" + fix(it.lo, 2) + ", " + fix(it.hi, 2) + "]", it.same + "/" + it.up + "/" + it.down, it.p, it.holm, fix(it.g, 2), fix(it.r, 2)].map(function (x) { return el("td", { text: x }); })));
      });
      t.appendChild(tb);
      extra.appendChild(el("div", { class: "cr-table-wrap" }, [t]));
      extra.appendChild(note("Holm's adjustment runs across all 16 items of both workshops together. Intervals are percentile bootstraps of the pairs (20,000 resamples)."));
      src.textContent = "Paper, " + (state.ws === "w1" ? "Table 7 (14 pairs)" : "Table 9 (22 pairs; 21 on W2K3, FORT1, and C2)") + " and Table 8 · item wording paraphrased except C1 and C2";
    }
    redraws.push(draw);
    draw();
  }

  /* ------------------------------------------------ demo 4: within-person differences */

  function mountDiffs(root) {
    var pick = segmented("Comparison", [{ value: "w1", label: "Workshop 1 (14 pairs)" }, { value: "w2", label: "Workshop 2 (21 pairs)" }], state.diffs, function (v) { state.diffs = v; state.dropped = {}; draw(); });
    var zero = segmented("Zero differences", [{ value: "pratt", label: "Ranked, then dropped (Pratt)" }, { value: "wilcox", label: "Dropped first" }], state.zero, function (v) { state.zero = v; draw(); });
    var chart = el("div", { class: "cr-chart" });
    var readout = el("div", { class: "cr-readout" });
    var actions = el("div", { class: "w-actions" });
    var search = el("div", { class: "cr-search" });
    root.appendChild(row("Pairs:", pick));
    root.appendChild(row("Zeros:", zero));
    root.appendChild(chart);
    root.appendChild(readout);
    root.appendChild(actions);
    root.appendChild(search);
    root.appendChild(el("p", { class: "w-source", text: "Differences recovered by this page from Table 8 (counts, means, and exact p); test, intervals, and leave-out runs computed in your browser" }));

    actions.appendChild(el("button", { type: "button", class: "w-btn w-btn-quiet", text: "Restore every pair", onclick: function () { state.dropped = {}; draw(); } }));
    actions.appendChild(el("button", { type: "button", class: "w-btn", text: "Search every candidate set", onclick: runSearch }));

    function points() {
      if (state.diffs === "w1") return E.RECOVERED.w1.map(function (v, i) { return { v: v, g: "w1", i: i }; });
      return E.RECOVERED.w2first.map(function (v, i) { return { v: v, g: "first", i: i }; })
        .concat(E.RECOVERED.w2ret.map(function (v, i) { return { v: v, g: "ret", i: 100 + i }; }));
    }
    function draw() {
      var pts = points();
      chart.innerHTML = "";
      var w = chartWidth(chart), left = 34, right = w - 10;
      var counts = {};
      pts.forEach(function (p) { counts[p.v] = (counts[p.v] || 0) + 1; });
      var maxStack = Math.max.apply(null, Object.keys(counts).map(function (k) { return counts[k]; }));
      var dotR = 9, gap = 22, h = 30 + maxStack * gap + 30;
      var s = svg("svg", { viewBox: "0 0 " + w + " " + h, class: "cr-svg", role: "img", "aria-label": "Each pair's change in using minus change in checking; press a dot to leave that pair out" });
      function X(v) { return left + (right - left) * (v + 3) / 6; }
      var base = h - 30;
      [-3, -2, -1, 0, 1, 2, 3].forEach(function (g) {
        s.appendChild(svg("line", { x1: X(g), x2: X(g), y1: 10, y2: base + 4, class: g === 0 ? "cr-zero" : "c-grid" }));
        s.appendChild(svg("text", { x: X(g), y: h - 12, "text-anchor": "middle", class: "c-tick" }, (g > 0 ? "+" : "") + fix(g, 0)));
      });
      s.appendChild(svg("text", { x: X(-3), y: 12, class: "c-tick" }, "checking rose more"));
      s.appendChild(svg("text", { x: X(3), y: 12, "text-anchor": "end", class: "c-tick" }, "using rose more"));
      var stack = {};
      pts.sort(function (a, b) { return a.g === b.g ? 0 : a.g === "ret" ? 1 : -1; }).forEach(function (p) {
        var k = stack[p.v] = (stack[p.v] || 0) + 1;
        var cy = base - (k - 1) * gap - dotR;
        var off = !!state.dropped[p.i];
        var g = svg("g", { class: "cr-pt" + (off ? " is-off" : ""), tabindex: "0", role: "button", "aria-pressed": off ? "true" : "false",
          "aria-label": "Pair with difference " + p.v + (p.g === "ret" ? ", returning attendee" : p.g === "first" ? ", first-time attendee" : "") + (off ? ", left out" : "") });
        g.appendChild(svg("circle", { cx: X(p.v), cy: cy, r: dotR, class: p.g === "ret" ? "cr-ret" : "cr-first" }));
        function toggle() { if (off) delete state.dropped[p.i]; else state.dropped[p.i] = true; draw(); }
        g.addEventListener("click", toggle);
        g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
        s.appendChild(g);
      });
      chart.appendChild(s);
      if (state.diffs === "w2") chart.appendChild(el("div", { class: "c-legend" }, [
        el("span", { class: "cr-lg" }, [el("span", { class: "cr-sw cr-sw-first" }), "First-time attendees (12)"]),
        el("span", { class: "cr-lg" }, [el("span", { class: "cr-sw cr-sw-ret" }), "Returning from Workshop 1 (9)"])
      ]));

      var kept = pts.filter(function (p) { return !state.dropped[p.i]; }).map(function (p) { return p.v; });
      readout.innerHTML = "";
      var C = D.contrasts.filter(function (c) { return c.id === state.diffs; })[0];
      if (kept.length < 2) { readout.appendChild(note("Keep at least two pairs to run the test.")); return; }
      var t = E.signedRank(kept, state.zero), b = E.bootMean(kept);
      var nOff = pts.length - kept.length;
      readout.appendChild(el("p", { class: "w-big", html: "<strong>" + kept.length + " pairs</strong> give a mean difference of " + sgn(E.mean(kept), 2) +
        ", exact p = " + pfmt(t.p) + ", rank-biserial r = " + fix(t.r, 2) + "." }));
      readout.appendChild(note("The paper reports " + sgn(C.diff, 2) + " [" + fix(C.lo, 2) + ", " + fix(C.hi, 2) + "], p = " + fix(C.p, 3) +
        (state.diffs === "w1" ? ", r = 0.79" : "") + ". This page's bootstrap interval (20,000 resamples, its own generator) for the pairs kept: [" + fix(b.lo, 2) + ", " + fix(b.hi, 2) + "]." +
        (nOff ? " You left out " + nOff + " of " + pts.length + " pairs. The paper's sensitivity rows appear below." : " Press a dot to leave that pair out.")));
      if (state.diffs === "w1") {
        var tbl = el("table", { class: "results-table cr-sens" });
        tbl.appendChild(el("thead", null, [el("tr", null, ["Sensitivity row (Table 8)", "n", "Paper p", "Page p", "Pairs the page leaves out"].map(function (x) { return el("th", { text: x }); }))]));
        var tb = el("tbody"), R = E.RECOVERED.w1;
        var rows = [
          ["All analyzed pairs", R, "pratt", "none"],
          ["Linked by email and full name only", R.slice(1), "pratt", "one +2"],
          ["Pre-survey finished before the session", [2, 2, 2, 1, 0, 0, 0, 0, 0, -1], "pratt", "0, +1, +1, +1"],
          ["Zero differences discarded", R, "wilcox", "none (zeros dropped before ranking)"]
        ];
        var paperP = [0.047, 0.094, 0.188, 0.047];
        rows.forEach(function (r, i) {
          tb.appendChild(el("tr", null, [r[0], String(r[1].length), fix(paperP[i], 3), fix(E.signedRank(r[1], r[2]).p, 3), r[3]].map(function (x) { return el("td", { text: x }); })));
        });
        tbl.appendChild(tb);
        readout.appendChild(el("div", { class: "cr-table-wrap" }, [tbl]));
      }
    }
    function runSearch() {
      search.innerHTML = "";
      var C = {};
      D.contrasts.forEach(function (c) { C[c.id] = c; });
      var t0 = performance.now(), html;
      if (state.diffs === "w1") {
        var r = E.searchDiffs(C.w1);
        html = "Of the <strong>" + r.tried + "</strong> sets of 14 whole numbers from −4 to +4 with seven above zero, six at zero, one below, and a sum of 9 (mean 0.64), <strong>" + r.kept.length + "</strong> " + (r.kept.length === 1 ? "gives" : "give") + " an exact Pratt p that rounds to 0.047, namely " + r.kept.map(function (k) { return "{" + k.map(function (v) { return sgn(v, 0); }).join(", ") + "}"; }).join("; ") + ".";
      } else {
        var j = E.searchJoint(C.w2first, C.w2ret, C.w2);
        html = "First-time attendees: " + j.a.tried + " sets match the counts and mean, " + j.a.kept.length + " match p = 0.727. Returning attendees: " + j.b.tried + " and " + j.b.kept.length + " match p = 0.469. Of the " + (j.a.kept.length * j.b.kept.length) +
          " joined sets, <strong>" + j.joint.length + "</strong> " + (j.joint.length === 1 ? "reproduces" : "reproduce") + " the all-pairs p = 0.388.";
      }
      search.appendChild(el("p", { class: "w-note", html: html + " Finished in " + fix(performance.now() - t0, 0) + " ms on this device." }));
    }
    redraws.push(draw);
    draw();
  }

  /* ------------------------------------------------ demo 5: evidence */

  function mountEvidence(root) {
    var pick = segmented("Source", D.evidence.map(function (e) {
      return { value: e.id, label: { group: "Group hunt", indiv: "Own subject", practice: "Practice logs", post: "Post-survey error", plan: "Classroom plan" }[e.id], title: e.source };
    }), state.evid, function (v) { state.evid = v; draw(); });
    var title = el("p", { class: "cr-def" });
    var chart = el("div", { class: "cr-chart" });
    var big = el("p", { class: "w-big" });
    root.appendChild(row("Source:", pick));
    root.appendChild(title);
    root.appendChild(chart);
    root.appendChild(big);
    root.appendChild(el("p", { class: "w-source", text: "Paper, Table 11 and Section 6.5 · Workshop 2 · codes from an AI first pass, reviewed and agreed by the authors · Wilson intervals (graduate and researcher levels) computed by this page" }));

    function draw() {
      var ev = D.evidence.filter(function (e) { return e.id === state.evid; })[0];
      title.innerHTML = "<strong>" + ev.source + ".</strong> " + ev.base + " entries.";
      chart.innerHTML = "";
      var w = chartWidth(chart), narrow = w < 560;
      var labelW = narrow ? 0 : Math.min(330, Math.round(w * 0.46));
      var left = labelW + 10, right = w - 96, rowH = narrow ? 44 : 30;
      var h = 6 + ev.rows.length * rowH + 22;
      var s = svg("svg", { viewBox: "0 0 " + w + " " + h, class: "cr-svg", role: "img", "aria-label": "Counts of coded entries for " + ev.source });
      function X(v) { return left + (right - left) * v; }
      [0, 0.25, 0.5, 0.75, 1].forEach(function (g) {
        s.appendChild(svg("line", { x1: X(g), x2: X(g), y1: 4, y2: h - 18, class: "c-grid" }));
        s.appendChild(svg("text", { x: X(g), y: h - 4, "text-anchor": "middle", class: "c-tick" }, pct(g)));
      });
      ev.rows.forEach(function (r, i) {
        var base = r.of || ev.base, y = 6 + i * rowH, by = narrow ? y + 18 : y + 6, bh = 16;
        s.appendChild(svg("text", { x: narrow ? 0 : labelW, y: narrow ? y + 12 : y + 18, "text-anchor": narrow ? "start" : "end", class: "c-label" + (r.strong ? " c-strong" : "") }, r.label));
        s.appendChild(svg("rect", { x: X(0), y: by, width: X(1) - X(0), height: bh, class: "cr-track" }));
        s.appendChild(svg("rect", { x: X(0), y: by, width: Math.max(0, X(r.k / base) - X(0)), height: bh, class: r.strong ? "cr-bar-strong" : "cr-bar" }));
        var wi = E.wilson(r.k, base);
        var ci = svg("g", { "data-levels": "grad res" });
        ci.appendChild(svg("line", { x1: X(wi.lo), x2: X(wi.hi), y1: by + bh / 2, y2: by + bh / 2, class: "cr-wci" }));
        ci.appendChild(svg("line", { x1: X(wi.lo), x2: X(wi.lo), y1: by + 3, y2: by + bh - 3, class: "cr-wci" }));
        ci.appendChild(svg("line", { x1: X(wi.hi), x2: X(wi.hi), y1: by + 3, y2: by + bh - 3, class: "cr-wci" }));
        s.appendChild(ci);
        s.appendChild(svg("text", { x: w - 2, y: by + bh - 3, "text-anchor": "end", class: "cr-val" }, r.k + " of " + base + " · " + pct(r.k / base)));
      });
      chart.appendChild(s);
      var msg = {
        group: "Working in groups on planted errors, 10 of 14 logs found the error in full, and seven of 14 named a check that did not rest on the group's own judgment.",
        indiv: "Working alone in their own subject, teachers rarely got the tool to make an error (three of 20 logs), and eight of 20 accepted a correct answer without saying how they knew.",
        practice: "In practice logs, 11 of 18 recorded a prediction before the check, and seven of 18 completed the full loop of prediction and comparison.",
        post: "After the workshop, 18 of 22 teachers described an AI error, and three of those 18 cited independent work as their strongest evidence.",
        plan: "Of 22 classroom plans, 13 name a concrete activity; one includes a prediction and one says what the output will be checked against."
      };
      big.textContent = msg[ev.id];
    }
    redraws.push(draw);
    draw();
  }

  /* ---------------------------------------------------------------- mount */

  function mount(id, fn) {
    var node = document.getElementById(id);
    if (!node) return;
    node.classList.add("w-ready");
    fn(node);
  }
  function init() {
    mount("cr-cycle", mountCycle);
    mount("cr-time", mountTime);
    mount("cr-confidence", mountConfidence);
    mount("cr-diffs", mountDiffs);
    mount("cr-evidence", mountEvidence);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
