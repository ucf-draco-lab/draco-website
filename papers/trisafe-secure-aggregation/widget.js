/*
  TriSAFE widget for /papers/trisafe-secure-aggregation/.
  Mount points: #ts-hook, #ts-pack, #ts-bind, #ts-timing, #ts-budget.
  Shared state: three layer switches (timing, binding, noise) that every demo obeys.
  Arithmetic comes from trisafe-engine.js. Device readings and network arrivals
  are simulated and labeled so; printed results come from the paper.
*/
(function () {
  "use strict";

  var E = window.TriSAFE;
  if (!E) return;
  var P = E.PAPER;
  var SVGNS = "http://www.w3.org/2000/svg";

  /* ------------------------------------------------------------ state */

  var state = {
    timing: true, binding: true, noise: true, seed: 1,
    level: window.PaperKit ? window.PaperKit.level() : "public"
  };
  var listeners = [];
  function onChange(fn) { listeners.push(fn); }
  function changed(what) { listeners.forEach(function (fn) { fn(what); }); }
  document.addEventListener("paperlevel", function (e) { state.level = e.detail.level; changed("level"); });
  function deep() { return state.level === "grad" || state.level === "res"; }

  /* ------------------------------------------------------------ helpers */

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
    if (text != null) node.textContent = text;
    return node;
  }
  function chartWidth(node) {
    var w = node && node.parentNode ? node.parentNode.clientWidth : 640;
    return Math.max(300, Math.min(760, w || 640));
  }
  var resizers = [];
  var resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { resizers.forEach(function (fn) { fn(); }); }, 150);
  });
  function seg(options, value, onPick, label) {
    var wrap = el("div", { class: "seg", role: "radiogroup", "aria-label": label });
    var btns = [];
    options.forEach(function (o) {
      var b = el("button", { type: "button", class: "seg-option", role: "radio", "aria-checked": String(o.value === value), text: o.label });
      if (o.title) b.title = o.title;
      if (o.levels) b.setAttribute("data-levels", o.levels);
      b.addEventListener("click", function () { set(o.value); onPick(o.value); });
      wrap.appendChild(b);
      btns.push({ b: b, v: o.value });
    });
    function set(v) { value = v; btns.forEach(function (x) { x.b.setAttribute("aria-checked", String(x.v === v)); }); }
    wrap.set = set;
    return wrap;
  }
  function labeled(label, control, levels) {
    var row = el("div", { class: "ts-ctl" }, [el("span", { class: "ts-ctl-label", text: label }), control]);
    if (levels) row.setAttribute("data-levels", levels);
    return row;
  }
  function int(x) { return Math.round(x).toLocaleString("en-US"); }
  function sci(x, d) {
    if (!isFinite(x)) return "∞";
    if (x === 0) return "0";
    var ex = Math.floor(Math.log10(Math.abs(x)));
    if (ex >= -2 && ex < 6) return Number(x.toPrecision(d || 3)).toLocaleString("en-US");
    return (x / Math.pow(10, ex)).toFixed((d || 3) - 1) + " × 10" + sup(ex);
  }
  function sup(n) {
    var m = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
    return String(n).split("").map(function (c) { return m[c]; }).join("");
  }
  function words(n) { return ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"][n] || String(n); }
  function hex(b, n) { var s = b.toString(16); return s.length > n ? s.slice(0, n) + "…" : s; }
  function bytes(x) {
    if (x >= 1e6) return (x / 1e6).toFixed(x >= 1e7 ? 0 : 1) + " MB";
    if (x >= 1e3) return (x / 1e3).toFixed(0) + " kB";
    return x + " B";
  }

  /* ------------------------------------------------------------ the layer switches (shared) */

  var LAYERS = [
    { key: "timing", label: "Layer 1 · fixed windows", short: "Timing" },
    { key: "binding", label: "Layer 2 · proof binding", short: "Binding" },
    { key: "noise", label: "Layer 3 · helper noise", short: "Noise" }
  ];
  function layerBar() {
    var wrap = el("div", { class: "ts-layers", role: "group", "aria-label": "TriSAFE layers" });
    var boxes = [];
    LAYERS.forEach(function (L) {
      var input = el("input", { type: "checkbox", class: "ts-switch-input" });
      input.checked = state[L.key];
      input.addEventListener("change", function () { state[L.key] = input.checked; changed("layers"); });
      var lab = el("label", { class: "ts-switch" }, [input, el("span", { class: "ts-switch-track", "aria-hidden": "true" }), el("span", { class: "ts-switch-text", text: L.label })]);
      wrap.appendChild(lab);
      boxes.push({ input: input, key: L.key });
    });
    var all = el("button", { type: "button", class: "w-btn w-btn-quiet ts-all", text: "All on" });
    all.addEventListener("click", function () { state.timing = state.binding = state.noise = true; changed("layers"); });
    wrap.appendChild(all);
    onChange(function (what) { if (what === "layers") boxes.forEach(function (b) { b.input.checked = state[b.key]; }); });
    return wrap;
  }
  function layerSummary() {
    var on = LAYERS.filter(function (L) { return state[L.key]; }).map(function (L) { return L.short.toLowerCase(); });
    if (on.length === 3) return "all three layers on (TriSAFE as published)";
    if (!on.length) return "all three layers off";
    return "only " + on.join(" and ") + " on";
  }

  /* ------------------------------------------------------------ demo 1: five devices, one sum */

  function mountHook(root) {
    root.classList.add("w-ready");
    var pk = E.keygen(20261221, 40);
    var rng = pk.rng;
    var cheat = false;
    var pair = "12";
    var readings = [];
    function newReadings() {
      var r = E.mulberry32(state.seed * 131 + 7);
      readings = [];
      for (var i = 0; i < 5; i++) readings.push(Math.floor(r() * 81) - 40);
    }
    newReadings();

    var cheatSeg = seg([{ value: false, label: "Device E is honest" }, { value: true, label: "Device E cheats" }], cheat, function (v) { cheat = v; draw(); }, "Device E");
    var pairSeg = seg([
      { value: "12", label: "H1 + H2" }, { value: "13", label: "H1 + H3" }, { value: "23", label: "H2 + H3" },
      { value: "c", label: "Coordinator alone" }
    ], pair, function (v) { pair = v; draw(); }, "Who decrypts");
    var newBtn = el("button", { type: "button", class: "w-btn w-btn-quiet", text: "New readings" });
    newBtn.addEventListener("click", function () { state.seed += 1; newReadings(); draw(); });

    var table = el("div", { class: "ts-table-wrap" });
    var readout = el("div", { class: "ts-readout", "aria-live": "polite" });
    root.appendChild(layerBar());
    root.appendChild(el("div", { class: "ts-ctrls" }, [labeled("Device E", cheatSeg), labeled("Decrypt with", pairSeg), newBtn]));
    root.appendChild(table);
    root.appendChild(readout);
    root.appendChild(el("p", { class: "w-note", text: "Readings are simulated whole numbers. The encryption is real Paillier arithmetic with a toy 80-bit key so it runs instantly; the paper uses a 3,072-bit key and packs 64 numbers into each ciphertext. Helper noise here is a small whole-number draw (standard deviation 3) so the change stays readable." }));

    function draw() {
      var names = ["A", "B", "C", "D", "E"];
      var rows = [], cts = [], accepted = [];
      var substituted = 900;
      for (var i = 0; i < 5; i++) {
        var proved = readings[i];
        var sent = (cheat && i === 4) ? substituted : readings[i];
        var c = E.encrypt(pk, BigInt(sent), rng);
        var ok = !(cheat && i === 4 && state.binding);
        if (ok) { cts.push(c); accepted.push(sent); }
        rows.push({ name: names[i], proved: proved, sent: sent, c: c, ok: ok });
      }
      var agg = cts.reduce(function (a, c) { return E.addCipher(pk, a, c); });
      var noise = [0, 0, 0];
      if (state.noise) {
        var nr = E.mulberry32(state.seed * 977 + 3);
        noise = [0, 1, 2].map(function () { return Math.round(E.gauss(nr) * 3); });
        noise.forEach(function (z) { agg = E.addCipher(pk, agg, E.encrypt(pk, BigInt(z), rng)); });
      }
      var tbl = el("table", { class: "results-table ts-hooktable" });
      tbl.appendChild(el("thead", {}, [el("tr", {}, [
        el("th", { text: "Device" }), el("th", { text: "Reading" }), el("th", { text: "Encrypted value sent (start of a 160-bit number)" }), el("th", { text: "Coordinator" })
      ])]));
      var tb = el("tbody");
      rows.forEach(function (r) {
        var cls = r.ok ? "" : "ts-rej";
        var reading = r.proved === r.sent ? String(r.proved) : r.proved + " proved, " + r.sent + " encrypted";
        tb.appendChild(el("tr", { class: cls }, [
          el("td", { text: r.name }), el("td", { class: "ts-num", text: reading }),
          el("td", { class: "ts-num ts-hex", text: hex(r.c, 18) }),
          el("td", { text: r.ok ? (r.proved === r.sent ? "accepted" : "accepted (range proof passes)") : "rejected (binding check fails)" })
        ]));
      });
      if (state.noise) {
        ["H1", "H2", "H3"].forEach(function (h, k) {
          tb.appendChild(el("tr", { class: "ts-noise" }, [el("td", { text: h }), el("td", { class: "ts-num", text: "noise " + (noise[k] >= 0 ? "+" : "") + noise[k] }), el("td", { class: "ts-num ts-hex", text: "encrypted by " + h }), el("td", { text: "added before decryption" })]));
        });
      }
      tbl.appendChild(tb);
      table.innerHTML = "";
      table.appendChild(tbl);

      var trueAll = readings.reduce(function (a, b) { return a + b; }, 0);
      var released;
      readout.innerHTML = "";
      if (pair === "c") {
        released = null;
        readout.appendChild(el("p", { html: "The coordinator holds the combined ciphertext <span class=\"ts-num\">" + hex(agg, 24) + "</span> but <strong>no decryption share</strong>. In TriSAFE only the three helpers hold shares, and any two are needed, so the coordinator alone learns nothing about any reading or the sum." }));
      } else {
        var ids = pair.split("").map(Number);
        var parts = {};
        ids.forEach(function (i) { parts[i] = E.partialDecrypt(pk, agg, pk.shares["H" + i]); });
        released = Number(E.centered(E.combine(pk, parts), pk.N));
        var noiseSum = noise.reduce(function (a, b) { return a + b; }, 0);
        var accSum = accepted.reduce(function (a, b) { return a + b; }, 0);
        var html = "Helpers H" + ids[0] + " and H" + ids[1] + " each send a partial decryption; combined, they reveal one number, the released sum <strong>" + released + "</strong>.";
        html += " The honest readings add to " + trueAll + ".";
        if (cheat && !state.binding) html += " Device E proved a reading of " + readings[4] + " but encrypted " + substituted + ", and nothing tied the proof to the ciphertext, so the substitution went straight into the sum.";
        if (cheat && state.binding) html += " Device E's substitution was caught by the binding check and its update left out, so the release holds the other four devices (" + (accSum) + ").";
        if (state.noise) html += " The helpers' noise (" + noiseSum + " in total) blurs the exact value.";
        readout.appendChild(el("p", { html: html }));
        readout.appendChild(el("p", { class: "w-mono", text: "N = " + pk.N.toString() + " (toy key) · combined with integer Lagrange coefficients for helpers " + ids.join(" and ") + " · " + layerSummary() }));
      }
    }
    draw();
    onChange(function (what) { if (what === "layers" || what === "seed") draw(); });
  }

  /* ------------------------------------------------------------ demo 2: packing and the no-wrap budget */

  function mountPack(root) {
    root.classList.add("w-ready");
    var o = { b: 42, d: 1e5, helpers: 3 };
    var bSeg = seg([36, 38, 40, 42, 44, 46].map(function (b) { return { value: b, label: "b = " + b }; }), o.b, function (v) { o.b = v; ov = null; draw(); }, "Bits per slot");
    var dSeg = seg([{ value: 1e3, label: "10³" }, { value: 1e4, label: "10⁴" }, { value: 1e5, label: "10⁵" }, { value: 1e6, label: "10⁶" }], o.d, function (v) { o.d = v; ov = null; draw(); }, "Model size");
    var runBtn = el("button", { type: "button", class: "w-btn", text: "Add 2,000 noisy rounds" });
    var ov = null;
    runBtn.addEventListener("click", function () {
      runBtn.disabled = true;
      setTimeout(function () {
        ov = E.overflowTrials(Object.assign({}, o, { sigmaReal: state.noise ? P.sigmaReal : 0 }), 2000, state.seed * 17 + o.b);
        runBtn.disabled = false;
        draw();
      }, 20);
    });
    var tiny = el("div", { class: "ts-tiny" });
    var plot = svg("svg", { class: "ts-plot", role: "img" });
    var readout = el("div", { class: "ts-readout", "aria-live": "polite" });
    root.appendChild(tiny);
    root.appendChild(el("div", { class: "ts-ctrls" }, [labeled("Bits per slot", bSeg), labeled("Model size d", dSeg, "ug grad res"), runBtn]));
    root.appendChild(plot);
    root.appendChild(readout);

    // a four-slot, eight-bit illustration of packing and carry
    var tinyMode = "fits";
    var tinySeg = seg([{ value: "fits", label: "Sums fit" }, { value: "spill", label: "One slot spills" }], tinyMode, function (v) { tinyMode = v; drawTiny(); }, "Small example");
    function drawTiny() {
      var a = [23, -7, 41, 5], b2 = tinyMode === "fits" ? [-12, 30, 50, -3] : [-12, 30, 100, -3];
      var bits = 8;
      var pa = E.packSigned(a, bits), pb = E.packSigned(b2, bits);
      var sum = pa + pb;
      var un = E.unpackSigned(sum, 4, bits).map(Number);
      var asHex = function (x) { var m = 1n << 32n; return ((x % m) + m) % m; };
      var want = a.map(function (v, i) { return v + b2[i]; });
      tiny.innerHTML = "";
      tiny.appendChild(el("div", { class: "ts-ctrls" }, [labeled("Small example", tinySeg)]));
      var t = el("table", { class: "results-table ts-tinytable" });
      t.appendChild(el("thead", {}, [el("tr", {}, [el("th", { text: "" }), el("th", { text: "Slot 1" }), el("th", { text: "Slot 2" }), el("th", { text: "Slot 3" }), el("th", { text: "Slot 4" }), el("th", { text: "As one number (hex)" })])]));
      var tb = el("tbody");
      function row(name, vals, packed, cls) {
        var tr = el("tr", { class: cls || "" }, [el("td", { text: name })]);
        vals.forEach(function (v) { tr.appendChild(el("td", { class: "ts-num", text: String(v) })); });
        tr.appendChild(el("td", { class: "ts-num", text: packed == null ? "" : "0x" + asHex(packed).toString(16).padStart(8, "0") }));
        tb.appendChild(tr);
      }
      row("Device 1", a, pa);
      row("Device 2", b2, pb);
      row("Wanted sum", want, null);
      row("Unpacked from the summed number", un, sum, un.join() === want.join() ? "ts-good" : "ts-rej");
      t.appendChild(tb);
      tiny.appendChild(el("div", { class: "ts-table-wrap" }, [t]));
      tiny.appendChild(el("p", { class: "w-note", text: un.join() === want.join()
        ? "Four eight-bit slots ride in one 32-bit number. Adding the two packed numbers adds every slot at once, and each slot decodes to the right sum because every sum stays between −128 and 127."
        : "Slot 3 should hold 141, which does not fit in eight signed bits. It wraps to " + un[2] + ", and its carry lands in slot 4, which now reads " + un[3] + " instead of " + want[3] + ". TriSAFE sizes its slots so that this cannot happen, even after the helpers add noise." }));
    }
    drawTiny();

    function draw() {
      var w = E.noWrap({ b: o.b, d: o.d, helpers: o.helpers, sigmaReal: state.noise ? P.sigmaReal : 0 });
      var W = chartWidth(plot), H = 150, padL = 8, padR = 8;
      plot.setAttribute("viewBox", "0 0 " + W + " " + H);
      plot.setAttribute("aria-label", "Bit budget of one 3,072-bit plaintext and of one slot");
      plot.innerHTML = "";
      var x0 = padL, x1 = W - padR, span = x1 - x0;
      // bar 1: the plaintext
      var sx = function (bits) { return x0 + span * bits / P.Npai; };
      plot.appendChild(svg("text", { x: x0, y: 14, class: "c-label" }, "One plaintext: 3,072 bits"));
      plot.appendChild(svg("rect", { x: x0, y: 20, width: span, height: 22, class: "ts-bar-free" }));
      plot.appendChild(svg("rect", { x: sx(P.Npai - P.sigmaMargin), y: 20, width: sx(P.Npai) - sx(P.Npai - P.sigmaMargin), height: 22, class: "ts-bar-margin" }));
      plot.appendChild(svg("rect", { x: x0, y: 20, width: Math.max(0, Math.min(span, sx(w.packingBits) - x0)), height: 22, class: w.packOK ? "ts-bar-used" : "ts-bar-bad" }));
      plot.appendChild(svg("text", { x: x0, y: 58, class: "c-tick" }, "64 × " + o.b + " = " + int(w.packingBits) + (w.packOK ? " < " : " ≥ ") + int(w.budgetBits) + " bits" + (W > 520 ? " (3,072 − 128 margin)" : "")));
      // bar 2: one slot on a bit scale
      var sb = function (bits) { return x0 + span * Math.max(0, bits) / o.b; };
      var y = 84;
      plot.appendChild(svg("text", { x: x0, y: y - 6, class: "c-label" }, "One slot: " + o.b + " signed bits, limit 2" + sup(o.b - 1)));
      plot.appendChild(svg("rect", { x: x0, y: y, width: span, height: 22, class: "ts-bar-free" }));
      var totalBits = Math.log2(Math.max(1, w.total));
      var cleanBits = Math.log2(Math.max(1, w.cleanMax));
      plot.appendChild(svg("rect", { x: x0, y: y, width: Math.min(span, sb(totalBits + 1) - x0), height: 22, class: w.slotOK ? "ts-bar-noise" : "ts-bar-bad" }));
      plot.appendChild(svg("rect", { x: x0, y: y, width: Math.min(span, sb(cleanBits + 1) - x0), height: 22, class: "ts-bar-used" }));
      plot.appendChild(svg("text", { x: x0, y: y + 40, class: "c-tick" }, (W > 460 ? "signal 2^" : "2^") + (cleanBits + 1).toFixed(1) + (W > 460 ? " · with noise 2^" : " / 2^") + (totalBits + 1).toFixed(1) + " · " + (100 * w.utilization).toFixed(1) + (W > 460 ? "% of range" : "%")));

      readout.innerHTML = "";
      var msg;
      if (!w.packOK) msg = "Sixty-four slots of " + o.b + " bits need " + int(w.packingBits) + " bits, and the packing must stay below " + int(w.budgetBits) + " bits (a 3,072-bit key less its 128-bit safety margin). At b = " + o.b + " only " + w.maxSlotsAtB + " slots fit.";
      else if (!w.slotOK) msg = "The slots fit in the ciphertext, but a worst-case sum with helper noise could reach " + sci(w.total) + ", past the slot limit of " + sci(w.half) + ". Sums would spill into the next slot.";
      else msg = "At b = " + o.b + " the packing uses " + int(w.packingBits) + " of " + int(w.budgetBits) + " bits, and a worst-case slot (largest signal plus a " + w.tDelta.toFixed(1) + "-standard-deviation noise tail) reaches " + sci(w.total) + ", which is " + (100 * w.utilization).toFixed(1) + "% of the slot limit " + sci(w.half) + ".";
      if (o.b === 42 && o.d === 1e5 && state.noise) msg += " These are the paper's numbers: 2,688 < 2,944, a noise tail of about 3.13 × 10¹¹, and 14% utilization.";
      readout.appendChild(el("p", { text: msg }));
      if (ov) {
        readout.appendChild(el("p", { html: "Simulated: <strong>" + int(ov.wrappedSlots) + "</strong> of " + int(ov.slots) + " slots wrapped in " + int(ov.trials) + " rounds (ten clients at their clip limit with random signs" + (state.noise ? ", three helpers' noise" : ", no helper noise") + "); the largest slot reached " + (100 * ov.worstUtilization).toFixed(1) + "% of its range." + (o.b === 42 && state.noise ? " The paper reports zero wraps in 10,000 trials at b = 42; the page's run of 10,000 also gives zero." : "") }));
      }
      var det = el("p", { class: "w-mono", "data-levels": "grad res" });
      det.textContent = "t_δ = √(2 ln(2d/δ_wrap)) = " + w.tDelta.toFixed(3) + " with δ_wrap = 2⁻⁸⁰ · σ_z,max = √(" + o.helpers + "/2)·S_α·S_fp·σ_real = " + sci(w.sigmaZmax) + " · per-helper integer σ = S_α·S_fp·σ_real/√2 = " + sci(w.perHelperSigma) + " · signal bound S_α·S_fp·C/√d = " + sci(w.cleanMax);
      readout.appendChild(det);
    }
    draw();
    resizers.push(draw);
    onChange(function (what) { if (what === "layers") { ov = null; draw(); } });
  }

  /* ------------------------------------------------------------ demo 3: the substitution gap */

  function mountBind(root) {
    root.classList.add("w-ready");
    var mode = "one";
    var kappa = 4;
    var res = null;
    var modeSeg = seg([{ value: "honest", label: "Honest client" }, { value: "one", label: "Swaps one slot" }, { value: "all", label: "Swaps eight slots" }], mode, function (v) { mode = v; res = null; draw(); }, "Client");
    var kSeg = seg([2, 4, 8, 16, 128].map(function (k) { return { value: k, label: "κ = " + k }; }), kappa, function (v) { kappa = v; res = null; draw(); }, "Folding weight bits");
    var runBtn = el("button", { type: "button", class: "w-btn", text: "Try 20,000 cheating clients" });
    runBtn.addEventListener("click", function () {
      runBtn.disabled = true;
      setTimeout(function () { res = E.substitutionTrials(kappa, mode === "all" ? 8 : 1, 20000, state.seed * 31 + kappa); runBtn.disabled = false; draw(); }, 20);
    });
    var slots = el("div", { class: "ts-table-wrap" });
    var readout = el("div", { class: "ts-readout", "aria-live": "polite" });
    var chart = svg("svg", { class: "ts-plot", role: "img", "aria-label": "Paper's ablation: attack success rate with and without the binding layer" });
    root.appendChild(el("div", { class: "ts-ctrls" }, [labeled("Client", modeSeg), labeled("Folding weights", kSeg, "ug grad res"), runBtn]));
    root.appendChild(slots);
    root.appendChild(readout);
    root.appendChild(chart);

    function draw() {
      var r = E.mulberry32(state.seed * 53 + 11);
      var y = [], x = [];
      for (var l = 0; l < 8; l++) { var v = Math.floor(r() * 61) - 30; y.push(v); x.push(v); }
      if (mode === "one") x[2] = 480;
      if (mode === "all") for (l = 0; l < 8; l++) x[l] = y[l] + 300 + Math.floor(r() * 200);
      var t = el("table", { class: "results-table ts-slottable" });
      var head = el("tr", {}, [el("th", { text: "" })]);
      for (l = 0; l < 8; l++) head.appendChild(el("th", { text: "Slot " + (l + 1) }));
      t.appendChild(el("thead", {}, [head]));
      var tb = el("tbody");
      var r1 = el("tr", {}, [el("td", { text: "Committed and range-proved (limit ±30)" })]);
      var r2 = el("tr", {}, [el("td", { text: "Inside the packed ciphertext" })]);
      for (l = 0; l < 8; l++) {
        r1.appendChild(el("td", { class: "ts-num", text: String(y[l]) }));
        r2.appendChild(el("td", { class: "ts-num" + (x[l] !== y[l] ? " ts-bad" : ""), text: String(x[l]) }));
      }
      tb.appendChild(r1); tb.appendChild(r2);
      t.appendChild(tb);
      slots.innerHTML = "";
      slots.appendChild(t);

      var cheating = mode !== "honest";
      var verdict;
      if (!cheating) verdict = "The committed values and the encrypted values match, so the range proof and the binding check both pass.";
      else if (!state.binding) verdict = "Layer 2's binding is switched off. The range proof checks the committed values, which all sit inside ±30, so the coordinator accepts the update, and the ciphertext's out-of-range values enter the encrypted sum unseen.";
      else verdict = "The binding check (the plaintext equivalence protocol, or PEP) folds every slot with a fresh random " + kappa + "-bit weight and compares the committed side with the encrypted side. The difference does not vanish, so the coordinator rejects the update before it touches the sum.";
      readout.innerHTML = "";
      readout.appendChild(el("p", { text: verdict }));
      if (res) {
        readout.appendChild(el("p", { html: "Simulated, 64 slots per client: <strong>" + int(res.passed) + "</strong> of " + int(res.trials) + " cheating clients slipped past the folded check (" + (100 * res.rate).toFixed(3) + "%). A client that changes one slot passes only when its slot draws a zero weight, a chance of 2" + sup("-" + kappa) + " = " + sci(res.bound) + "." + (kappa === 128 ? " At the paper's κ = 128 that is about 3 × 10⁻³⁹ per slot, so no run of the page will ever see a pass." : "") }));
      }
      readout.appendChild(el("p", { class: "w-note", text: "The page runs the folded comparison in the clear on small numbers. TriSAFE proves the same equality in zero knowledge against Pedersen commitments and the packed Paillier plaintext, so the coordinator never sees the values themselves." }));
      drawChart();
    }

    function drawChart() {
      var W = chartWidth(chart), H = 170, padL = 150, padR = 60, top = 24;
      chart.setAttribute("viewBox", "0 0 " + W + " " + H);
      chart.innerHTML = "";
      var rows = [
        { label: "All layers, Byzantine", v: 0.6, on: state.binding },
        { label: "No Layer 2, Byzantine", v: 12.1, on: !state.binding },
        { label: "All layers, FANG", v: 0.1, lt: true, on: state.binding },
        { label: "No Layer 2, FANG", v: 18.5, on: !state.binding }
      ];
      var sx = function (v) { return padL + (W - padL - padR) * v / 20; };
      chart.appendChild(svg("text", { x: 0, y: 14, class: "c-label" }, W > 520 ? "Paper, Table 8: attack success rate (%), 20 of 100 clients attacking" : "Paper, Table 8: attack success rate (%)"));
      [0, 5, 10, 15, 20].forEach(function (t) {
        chart.appendChild(svg("line", { x1: sx(t), x2: sx(t), y1: top, y2: H - 18, class: "c-grid" }));
        chart.appendChild(svg("text", { x: sx(t), y: H - 4, class: "c-tick", "text-anchor": "middle" }, String(t)));
      });
      rows.forEach(function (r, i) {
        var yy = top + 6 + i * 30;
        chart.appendChild(svg("text", { x: padL - 6, y: yy + 13, class: "c-tick", "text-anchor": "end" }, r.label));
        chart.appendChild(svg("rect", { x: padL, y: yy, width: Math.max(2, sx(r.v) - padL), height: 18, class: "ts-abl" + (r.on ? " on" : "") }));
        chart.appendChild(svg("text", { x: sx(r.v) + 5, y: yy + 13, class: "c-tick" }, (r.lt ? "< " : "") + r.v + "%"));
      });
    }
    draw();
    resizers.push(drawChart);
    onChange(function (what) { if (what === "layers") draw(); });
  }

  /* ------------------------------------------------------------ demo 4: release on a clock */

  function mountTiming(root) {
    root.classList.add("w-ready");
    var rho = 1;
    var rhoSeg = seg([0, 0.5, 1, 2].map(function (r) { return { value: r, label: "ρ = " + r }; }), rho, function (v) { rho = v; draw(); }, "Cover traffic ratio");
    var line = svg("svg", { class: "ts-plot", role: "img" });
    var chart = svg("svg", { class: "ts-plot", role: "img", "aria-label": "Timing-inference AUC against the cover-traffic ratio" });
    var readout = el("div", { class: "ts-readout", "aria-live": "polite" });
    root.appendChild(el("div", { class: "ts-ctrls" }, [labeled("Cover traffic", rhoSeg)]));
    root.appendChild(line);
    root.appendChild(readout);
    root.appendChild(chart);

    var EDGE = [[0, 0.68], [0.5, 0.59], [1, 0.54], [2, 0.52]];
    var NBAI = [[0, 0.69], [0.5, 0.60], [1, 0.55], [2, 0.53]];

    function draw() {
      var W = chartWidth(line), H = 150, x0 = 64, x1 = W - 10;
      line.setAttribute("viewBox", "0 0 " + W + " " + H);
      line.setAttribute("aria-label", "Simulated arrivals and releases over three rounds");
      line.innerHTML = "";
      var r = E.mulberry32(state.seed * 71 + 5);
      var rounds = 3, win = 30, T = rounds * win;
      var sx = function (t) { return x0 + (x1 - x0) * t / T; };
      var lanes = [{ y: 36, label: "Device A" }, { y: 60, label: "Device B" }, { y: 84, label: "Device C" }, { y: 116, label: "Release" }];
      lanes.forEach(function (L) {
        line.appendChild(svg("line", { x1: x0, x2: x1, y1: L.y, y2: L.y, class: "c-grid" }));
        line.appendChild(svg("text", { x: x0 - 6, y: L.y + 4, class: "c-tick", "text-anchor": "end" }, L.label));
      });
      line.appendChild(svg("text", { x: x0, y: 14, class: "c-label" }, (W > 560 ? "Simulated: three rounds of " + win + " s; real uploads ● " + (state.timing ? "cover packets ○, fixed releases ▮" : "releases ▮ as soon as the last upload lands") : "Simulated: uploads ●" + (state.timing ? ", cover ○" : "") + ", releases ▮")));
      var lastRelease = 0;
      for (var k = 0; k < rounds; k++) {
        var start = k * win, latest = start;
        if (state.timing) line.appendChild(svg("line", { x1: sx(start), x2: sx(start), y1: 24, y2: 126, class: "ts-win" }));
        [0, 1, 2].forEach(function (d) {
          var participates = r() < 0.67;
          var t = start + 4 + r() * 20;
          if (participates) {
            latest = Math.max(latest, t);
            line.appendChild(svg("circle", { cx: sx(t), cy: lanes[d].y, r: 4, class: "ts-real" }));
          }
          if (state.timing) {
            var nCover = Math.round(rho * (1 + r()));
            for (var c = 0; c < nCover; c++) line.appendChild(svg("circle", { cx: sx(start + 2 + r() * 26), cy: lanes[d].y, r: 4, class: "ts-cover" }));
          }
        });
        var rel = state.timing ? start + win : latest + 1.5;
        lastRelease = rel;
        line.appendChild(svg("rect", { x: sx(rel) - 3, y: lanes[3].y - 8, width: 6, height: 16, class: "ts-rel" }));
      }
      line.appendChild(svg("text", { x: x0, y: H - 4, class: "c-tick" }, "0 s"));
      line.appendChild(svg("text", { x: x1, y: H - 4, class: "c-tick", "text-anchor": "end" }, T + " s"));

      // AUC chart
      var Wc = chartWidth(chart), Hc = 210, pl = 44, pr = 12, pt = 26, pb = 30;
      chart.setAttribute("viewBox", "0 0 " + Wc + " " + Hc);
      chart.innerHTML = "";
      var cx = function (v) { return pl + (Wc - pl - pr) * v / 2; };
      var cy = function (a) { return pt + (Hc - pt - pb) * (0.72 - a) / 0.24; };
      chart.appendChild(svg("text", { x: 0, y: 14, class: "c-label" }, Wc > 560 ? "Measured AUC of an observer guessing who took part (0.5 = a coin toss), authors' data" : "Measured observer AUC (0.5 = coin toss)"));
      [0.5, 0.55, 0.6, 0.65, 0.7].forEach(function (a) {
        chart.appendChild(svg("line", { x1: pl, x2: Wc - pr, y1: cy(a), y2: cy(a), class: "c-grid" }));
        chart.appendChild(svg("text", { x: pl - 5, y: cy(a) + 4, class: "c-tick", "text-anchor": "end" }, a.toFixed(2)));
      });
      [0, 0.5, 1, 1.5, 2].forEach(function (v) { chart.appendChild(svg("text", { x: cx(v), y: Hc - 10, class: "c-tick", "text-anchor": v === 2 ? "end" : "middle" }, "ρ = " + v)); });
      function curve(K, cls, levels) {
        var d = "";
        for (var i = 0; i <= 40; i++) { var v = 2 * i / 40; d += (i ? "L" : "M") + cx(v).toFixed(1) + " " + cy(E.aucModel(K, v)).toFixed(1); }
        var p = svg("path", { d: d, class: cls });
        if (levels) p.setAttribute("data-levels", levels);
        chart.appendChild(p);
      }
      curve(0.041, "ts-curve");
      var kFit = E.fitK(EDGE);
      curve(kFit, "ts-curve alt", "grad res");
      NBAI.forEach(function (p) { chart.appendChild(svg("rect", { x: cx(p[0]) - 3.5, y: cy(p[1]) - 3.5, width: 7, height: 7, class: "ts-sq" })); });
      EDGE.forEach(function (p) { chart.appendChild(svg("circle", { cx: cx(p[0]), cy: cy(p[1]), r: 4.5, class: "ts-dot" + (state.timing && p[0] === rho ? " cur" : "") })); });
      if (!state.timing) chart.appendChild(svg("circle", { cx: cx(0), cy: cy(0.68), r: 7, class: "ts-ring" }));
      var key = svg("text", { x: Wc - pr, y: cy(0.665), class: "c-tick", "text-anchor": "end" }, Wc > 460 ? "● Edge-IIoTset  ■ N-BaIoT  — paper's curve, K = 0.041" : "● Edge ■ N-BaIoT — K = 0.041");
      chart.appendChild(key);
      var key2 = svg("text", { x: Wc - pr, y: cy(0.665) + 15, class: "c-tick", "text-anchor": "end", "data-levels": "grad res" }, "- - page's least-squares fit, K = " + kFit.toFixed(3));
      chart.appendChild(key2);

      var auc = state.timing ? EDGE.filter(function (p) { return p[0] === rho; })[0][1] : 0.68;
      readout.innerHTML = "";
      readout.appendChild(el("p", { text: state.timing
        ? "With fixed windows, every device's traffic looks alike from outside: uploads, padding, and cover packets inside a " + win + "-second window, and a release on the clock whether or not anyone was late. At ρ = " + rho + " the paper measures an AUC of " + auc.toFixed(2) + " on Edge-IIoTset."
        : "Without Layer 1 the coordinator releases as soon as the last upload lands, so the release times follow who took part and how long they took. The paper measures an AUC of 0.68 on Edge-IIoTset with timing defenses removed, against 0.54 with them on (ρ = 1)." }));
    }
    draw();
    resizers.push(draw);
    onChange(function (what) { if (what === "layers" || what === "level") draw(); });
  }

  /* ------------------------------------------------------------ demo 5: privacy budget and bytes */

  function mountBudget(root) {
    root.classList.add("w-ready");
    var o = { n: 10, sigma: 0.32, R: 200, acc: "fixed" };
    var nSeg = seg([5, 10, 20, 50].map(function (n) { return { value: n, label: "n = " + n }; }), o.n, function (v) { o.n = v; draw(); }, "Clients per round");
    var sSeg = seg([0.16, 0.32, 0.64].map(function (s) { return { value: s, label: "σ = " + s }; }), o.sigma, function (v) { o.sigma = v; draw(); }, "Noise per coordinate");
    var rSeg = seg([{ value: 50, label: "50 rounds" }, { value: 200, label: "200 rounds" }], o.R, function (v) { o.R = v; draw(); }, "Rounds");
    var table = el("div", { class: "ts-table-wrap" });
    var readout = el("div", { class: "ts-readout", "aria-live": "polite" });
    var chart = svg("svg", { class: "ts-plot", role: "img", "aria-label": "Client upload size against model size" });
    root.appendChild(el("div", { class: "ts-ctrls" }, [labeled("Clients per round", nSeg), labeled("Noise σ_real", sSeg), labeled("Rounds", rSeg)]));
    root.appendChild(readout);
    root.appendChild(table);
    root.appendChild(chart);

    function draw() {
      var D = E.sensitivity(P.C, o.n), z = o.sigma / D, q = o.n / P.N;
      var paperCfg = o.n === 10 && o.sigma === 0.32;
      var rows = [
        { k: "fixed", name: "Fixed-size sampling bound (Wang, Balle, and Kasiviswanathan), the method the paper cites" },
        { k: "poisson", name: "Poisson-sampled Gaussian (Mironov, Talwar, and Zhang)", levels: "grad res" },
        { k: "prototype", name: "Formula in the released prototype (server_ops.py)", levels: "res" },
        { k: "none", name: "No sampling amplification (a coordinator that picks the clients)" }
      ];
      var t = el("table", { class: "results-table ts-epstable" });
      t.appendChild(el("thead", {}, [el("tr", {}, [el("th", { text: "Accountant (computed by this page, orders 2 to 32)" }), el("th", { text: "ε at δ = 10⁻⁵" }), el("th", { text: "Best order" }), el("th", { text: "Paper" })])]));
      var tb = el("tbody");
      rows.forEach(function (r) {
        var e = E.epsilon(r.k, r.k === "none" ? 1 : q, z, o.R, P.delta);
        var paper = "";
        if (paperCfg && r.k === "fixed" && o.R === 200) paper = "8.4 (order 3)";
        if (paperCfg && r.k === "fixed" && o.R === 50) paper = "about 5.3 (order 4) at 47 to 50 rounds";
        if (paperCfg && r.k === "none" && o.R === 200) paper = "about 90";
        var tr = el("tr", {}, [el("td", { text: r.name }), el("td", { class: "ts-num", text: e.eps.toFixed(2) }), el("td", { class: "ts-num", text: String(e.alpha) }), el("td", { class: "ts-num", text: paper })]);
        if (r.levels) tr.setAttribute("data-levels", r.levels);
        tb.appendChild(tr);
      });
      t.appendChild(tb);
      table.innerHTML = "";
      table.appendChild(t);

      readout.innerHTML = "";
      readout.appendChild(el("p", { html: "Each released sum can move by at most Δ₂ = 2C/n = <strong>" + D.toFixed(3) + "</strong> when one scheduled client is swapped for another (C = 1, n = " + o.n + "), because weights are fixed at 1/n before the round and never renormalized. Noise of σ_real = " + o.sigma + " per coordinate gives a noise multiplier of <strong>" + z.toFixed(2) + "</strong>, and sampling " + o.n + " of 100 clients each round sets q = " + q.toFixed(2) + "." + (paperCfg ? " These are the paper's settings (Δ₂ = 0.2, multiplier 1.6)." : "") }));

      // payload chart
      var W = chartWidth(chart), H = 190, pl = 52, pr = 12, pt = 26, pb = 30;
      chart.setAttribute("viewBox", "0 0 " + W + " " + H);
      chart.innerHTML = "";
      var ds = [1e3, 1e4, 1e5, 1e6];
      var cx = function (d) { return pl + (W - pl - pr) * (Math.log10(d) - 3) / 3; };
      var cy = function (b) { return pt + (H - pt - pb) * (8 - Math.log10(b)) / 4; };
      chart.appendChild(svg("text", { x: 0, y: 14, class: "c-label" }, W > 560 ? "Computed: one client's upload per round (bytes, log scale) against model size d" : "Computed: upload per round vs model size d"));
      [1e4, 1e5, 1e6, 1e7, 1e8].forEach(function (b) {
        chart.appendChild(svg("line", { x1: pl, x2: W - pr, y1: cy(b), y2: cy(b), class: "c-grid" }));
        chart.appendChild(svg("text", { x: pl - 5, y: cy(b) + 4, class: "c-tick", "text-anchor": "end" }, bytes(b)));
      });
      ds.forEach(function (d) { chart.appendChild(svg("text", { x: cx(d), y: H - 10, class: "c-tick", "text-anchor": d === 1e6 ? "end" : "middle" }, "d = 10" + sup(Math.log10(d)))); });
      var pathC = "", pathT = "";
      ds.forEach(function (d, i) {
        var p = E.payload(d);
        pathT += (i ? "L" : "M") + cx(d) + " " + cy(p.total);
        pathC += (i ? "L" : "M") + cx(d) + " " + cy(p.ciphertexts);
      });
      chart.appendChild(svg("path", { d: pathC, class: "ts-curve alt" }));
      chart.appendChild(svg("path", { d: pathT, class: "ts-curve" }));
      ds.forEach(function (d) {
        var p = E.payload(d);
        chart.appendChild(svg("circle", { cx: cx(d), cy: cy(p.total), r: 4, class: "ts-dot" }));
        chart.appendChild(svg("text", { x: cx(d) + (d === 1e6 ? -6 : 6), y: cy(p.total) - 7, class: "c-tick", "text-anchor": d === 1e6 ? "end" : "start" }, bytes(p.total)));
      });
      chart.appendChild(svg("text", { x: pl + 6, y: H - pb - 6, class: "c-tick" }, W > 560 ? "— total   - - Paillier ciphertexts only (the rest is d Pedersen commitments)" : "— total  - - ciphertexts only"));
    }
    draw();
    resizers.push(draw);
  }

  /* ------------------------------------------------------------ mount */

  function mount(id, fn) { var node = document.getElementById(id); if (node) fn(node); }
  function start() {
    mount("ts-hook", mountHook);
    mount("ts-pack", mountPack);
    mount("ts-bind", mountBind);
    mount("ts-timing", mountTiming);
    mount("ts-budget", mountBudget);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
