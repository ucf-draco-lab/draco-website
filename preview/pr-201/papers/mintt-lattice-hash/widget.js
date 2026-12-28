/*
  Widget for /papers/mintt-lattice-hash/.
  Mount points: #mt-squeeze, #mt-ntt, #mt-add, #mt-collide, #mt-measure, #mt-audit.
  Everything runs on the visitor's device. mintt-engine.js holds the MiNTT
  construction (toy sizes for the first four demos) and a port of the
  authors' released C++; mintt-data.js holds the throughput and memory data
  from the authors' repository.
*/
(function () {
  "use strict";

  var M = window.MiNTT, D = window.MiNTTData;
  if (!M) return;
  var SVGNS = "http://www.w3.org/2000/svg";

  var state = { level: window.PaperKit ? window.PaperKit.level() : "public" };
  document.addEventListener("paperlevel", function (e) { state.level = e.detail.level; });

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
    var w = node && node.parentNode ? node.parentNode.clientWidth : 640;
    return Math.max(300, Math.min(760, w || 640));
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
  function comma(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function fmt(x, d) { return x == null || isNaN(x) ? "–" : x.toFixed(d == null ? 1 : d); }
  function sup(base, exp) { return el("span", {}, [base, el("sup", { text: String(exp) })]); }
  function row(k, v, levels) {
    var r = el("div", {}, [el("span", { class: "mt-k", text: k }), typeof v === "string" ? el("span", { text: v }) : v]);
    if (levels) r.setAttribute("data-levels", levels);
    return r;
  }
  function textBits(s, nbits) {
    var bytes = new TextEncoder().encode(s), bits = new Array(nbits).fill(0);
    for (var i = 0; i < nbits; i++) { var b = bytes[i >> 3]; if (b != null) bits[i] = (b >> (7 - (i & 7))) & 1; }
    return bits;
  }
  // shade a residue 0..q-1 as a theme-colored cell
  function shade(v, q) { return 0.12 + 0.88 * (v / (q - 1)); }

  /* ----------------------------------------- demo 1: squeeze a message */
  var SQ = new M.Toy({ n: 8, d: 2, q: 17, seed: 2026 }); // m = 20, 160 bits in, 16 residues out
  function mountSqueeze(root) {
    var s = { bits: textBits("DRACO Lab, UCF!", SQ.inBits), flipped: -1, prev: null };
    var input = el("input", { type: "text", class: "mt-text", value: "DRACO Lab, UCF!", maxlength: "20", "aria-label": "Message (up to 20 characters)" });
    input.addEventListener("input", function () { s.prev = SQ.hash(s.bits); s.bits = textBits(input.value, SQ.inBits); s.flipped = -1; draw(); });
    var bFlip = el("button", { type: "button", class: "w-btn", text: "Flip one bit at random", onclick: function () {
      s.prev = SQ.hash(s.bits);
      var b = Math.floor(Math.random() * SQ.inBits); s.bits[b] ^= 1; s.flipped = b; draw();
    } });
    var bRand = el("button", { type: "button", class: "w-btn w-btn-quiet", text: "Random message", onclick: function () {
      s.prev = null; for (var i = 0; i < SQ.inBits; i++) s.bits[i] = Math.random() < 0.5 ? 1 : 0; s.flipped = -1; draw();
    } });
    var grid = el("div", { class: "mt-bits", role: "group", "aria-label": "Input bits; press a bit to flip it" });
    var cells = [];
    for (var i = 0; i < SQ.inBits; i++) (function (b) {
      var c = el("button", { type: "button", class: "mt-bit", "aria-label": "Input bit " + (b + 1) });
      c.addEventListener("click", function () { s.prev = SQ.hash(s.bits); s.bits[b] ^= 1; s.flipped = b; draw(); });
      cells.push(c); grid.appendChild(c);
    })(i);
    var out = el("div", { class: "mt-out", role: "group", "aria-label": "Output numbers" });
    var outCells = [];
    for (i = 0; i < SQ.N; i++) { var oc = el("span", { class: "mt-cell" }); outCells.push(oc); out.appendChild(oc); }
    var big = el("p", { class: "w-big", "aria-live": "polite" });
    var note = el("p", { class: "w-note" });

    root.appendChild(el("div", { class: "w-actions" }, [el("label", { class: "mt-field" }, [el("span", { text: "Message" }), input]), bFlip, bRand]));
    root.appendChild(el("div", { class: "mt-lab", text: "Input: 160 bits (20 groups of 8; press any bit to flip it)" }));
    root.appendChild(grid);
    root.appendChild(el("div", { class: "mt-lab", text: "Output: 16 numbers from 0 to 16 (80 bits)" }));
    root.appendChild(out);
    root.appendChild(big);
    root.appendChild(note);

    function draw() {
      var y = SQ.hash(s.bits), flat = y[0].concat(y[1]);
      var prev = s.prev ? s.prev[0].concat(s.prev[1]) : null, changed = 0;
      cells.forEach(function (c, b) {
        c.classList.toggle("on", !!s.bits[b]);
        c.classList.toggle("hit", b === s.flipped);
        c.setAttribute("aria-pressed", String(!!s.bits[b]));
      });
      outCells.forEach(function (c, t) {
        c.textContent = flat[t];
        c.style.setProperty("--a", shade(flat[t], SQ.q).toFixed(2));
        var ch = prev && prev[t] !== flat[t];
        if (ch) changed++;
        c.classList.toggle("changed", !!ch);
      });
      if (prev) {
        big.innerHTML = "";
        big.appendChild(el("span", {}, ["One bit changed in the input; ", el("strong", { text: changed + " of 16" }), " output numbers changed."]));
      } else big.textContent = "160 bits in, 80 bits out: the output is half the size of the input.";
      note.textContent = "Toy size so it fits on a screen: n = 8, d = 2, q = 17, m = 20, so N = 16. The paper's functions use N from 128 to 1,024 with q = 257 or 65,537. Key: drawn once from a fixed seed, the same for every visitor.";
    }
    draw();
  }

  /* -------------------------------------- demo 2: inside the transform */
  function mountNtt(root) {
    var n = 8, q = 17, w = M.root2n(n, q);
    var rnd = M.mulberry32(7);
    var a = []; for (var i = 0; i < n; i++) a.push(Math.floor(rnd() * q));
    var s = { z: [1, 0, 1, 1, 0, 0, 1, 0] };
    var roots = []; for (i = 0; i < n; i++) roots.push(M.powmod(w, 2 * i + 1, q));

    var zRow = el("div", { class: "mt-poly", role: "group", "aria-label": "Input polynomial coefficients" });
    var zBtns = [];
    for (i = 0; i < n; i++) (function (c) {
      var b = el("button", { type: "button", class: "mt-coef", "aria-label": "Coefficient of x to the " + c });
      b.addEventListener("click", function () { s.z[c] ^= 1; draw(); });
      zBtns.push(b); zRow.appendChild(b);
    })(i);
    var table = el("div", { class: "mt-table-wrap" });
    var poly = el("p", { class: "mt-polytext" });
    var big = el("p", { class: "w-big", "aria-live": "polite" });
    var cost = el("div", { class: "mt-stats" });
    root.appendChild(el("div", { class: "mt-lab", text: "Input polynomial z(x): press a coefficient to switch it between 0 and 1" }));
    root.appendChild(zRow);
    root.appendChild(poly);
    root.appendChild(table);
    root.appendChild(big);
    root.appendChild(cost);

    function cellsRow(label, vals, cls, levels) {
      var tr = el("tr", {}, [el("th", { scope: "row", text: label })]);
      vals.forEach(function (v) { tr.appendChild(el("td", { class: cls || "", text: String(v) })); });
      if (levels) tr.setAttribute("data-levels", levels);
      return tr;
    }
    function polyText(c) {
      var terms = [];
      c.forEach(function (v, k) { if (v) terms.push((v === 1 && k ? "" : v) + (k === 0 ? "" : k === 1 ? "x" : "x^" + k)); });
      return terms.length ? terms.join(" + ") : "0";
    }
    function draw() {
      zBtns.forEach(function (b, c) { b.textContent = String(s.z[c]); b.classList.toggle("on", !!s.z[c]); b.setAttribute("aria-pressed", String(!!s.z[c])); });
      var fz = M.nttEval(s.z, w, q);
      var ahat = a; // key stored as evaluations
      var prod = fz.map(function (v, t) { return (v * ahat[t]) % q; });
      var back = M.nttInv(prod, w, q);
      var acoef = M.nttInv(ahat, w, q);
      var direct = M.negacyclicMul(acoef, s.z, q);
      var same = back.every(function (v, k) { return v === direct[k]; });
      poly.innerHTML = "";
      poly.appendChild(el("span", {}, ["z(x) = ", el("code", { text: polyText(s.z) }), "   (mod x", el("sup", { text: "8" }), " + 1, numbers mod 17)"]));
      clear(table);
      var t = el("table", { class: "results-table mt-ntt-table" });
      var head = el("tr", {}, [el("th", { text: "" })]);
      roots.forEach(function (r, k) {
        var th = el("th", {}, [el("span", { "data-levels": "public hs", text: "Point " + (k + 1) }), el("span", { "data-levels": "ug grad res" }, ["x = " + r])]);
        head.appendChild(th);
      });
      t.appendChild(el("thead", {}, [head]));
      var tb = el("tbody");
      tb.appendChild(cellsRow("z at each point", fz, "mt-z"));
      tb.appendChild(cellsRow("key value", ahat, "mt-a"));
      tb.appendChild(cellsRow("product", prod, "mt-p"));
      t.appendChild(tb);
      table.appendChild(t);
      big.innerHTML = "";
      big.appendChild(el("span", {}, [
        "Eight multiplications, one per point. Turned back into a polynomial, the products match the full polynomial product: ",
        el("strong", { text: same ? "match" : "mismatch" }), "."
      ]));
      clear(cost);
      cost.appendChild(row("Roots used", "x = " + roots.join(", ") + " (odd powers of " + w + ", each a root of x⁸ + 1 mod 17)", "ug grad res"));
      cost.appendChild(row("Product, coefficient by coefficient", "a(x)·z(x) mod (x⁸ + 1) = " + direct.join(", ") + " (computed directly)", "ug grad res"));
      cost.appendChild(row("Same product via the points", back.join(", ") + " (inverse transform of the row of products)", "ug grad res"));
      cost.appendChild(row("Multiplications, n = 128", "schoolbook 16,384; transform about 448 butterflies plus 128 pointwise products", "grad res"));
    }
    draw();
  }

  /* ------------------------------------ demo 3: the additive shortcut */
  function mountAdd(root) {
    var T = SQ;
    var s = {};
    function pick() {
      var a = new Array(T.inBits).fill(0), b = new Array(T.inBits).fill(0);
      for (var i = 0; i < T.inBits; i++) { var r = Math.random(); if (r < 0.3) a[i] = 1; else if (r < 0.6) b[i] = 1; }
      s.a = a; s.b = b; draw();
    }
    var bPick = el("button", { type: "button", class: "w-btn", text: "Pick two new messages", onclick: pick });
    var list = el("div", { class: "mt-stats" });
    var big = el("p", { class: "w-big", "aria-live": "polite" });
    root.appendChild(el("div", { class: "w-actions" }, [bPick]));
    root.appendChild(list);
    root.appendChild(big);
    function strip(vals) {
      var d = el("span", { class: "mt-strip" });
      vals.forEach(function (v) { var c = el("span", { class: "mt-cell sm", text: String(v) }); c.style.setProperty("--a", shade(v, T.q).toFixed(2)); d.appendChild(c); });
      return d;
    }
    function bitstrip(bits) {
      var d = el("span", { class: "mt-bitline" });
      for (var i = 0; i < bits.length; i += 1) { var c = el("span", { class: "mt-dot" + (bits[i] ? " on" : "") }); d.appendChild(c); }
      return d;
    }
    function draw() {
      var ab = s.a.map(function (v, i) { return v | s.b[i]; });
      var ha = T.hash(s.a), hb = T.hash(s.b), hab = T.hash(ab);
      var fa = ha[0].concat(ha[1]), fb = hb[0].concat(hb[1]), fab = hab[0].concat(hab[1]);
      var sum = fa.map(function (v, t) { return (v + fb[t]) % T.q; });
      var eq = sum.every(function (v, t) { return v === fab[t]; });
      clear(list);
      list.appendChild(row("Message A (bits)", bitstrip(s.a)));
      list.appendChild(row("Message B (bits)", bitstrip(s.b)));
      list.appendChild(row("A and B merged", bitstrip(ab)));
      list.appendChild(row("Output of A", strip(fa)));
      list.appendChild(row("Output of B", strip(fb)));
      list.appendChild(row("A + B, number by number (mod 17)", strip(sum)));
      list.appendChild(row("Output of the merged message", strip(fab)));
      big.innerHTML = "";
      big.appendChild(el("span", {}, ["Adding the two outputs gives the output of the merged message: ", el("strong", { text: eq ? "exactly" : "no" }), "."]));
    }
    pick();
  }

  /* ----------------------------------------- demo 4: hunt a collision */
  var COLLIDE = [
    { value: "17-4", label: "q = 17, N = 4", n: 4, d: 1, q: 17 },
    { value: "257-4", label: "q = 257, N = 4", n: 4, d: 1, q: 257 },
    { value: "17-8", label: "q = 17, N = 8", n: 8, d: 1, q: 17 }
  ];
  function mountCollide(root) {
    var s = { cfg: COLLIDE[0], running: false, tries: 0, seen: null, found: null, timer: null, t0: 0 };
    var cfgSeg = seg(COLLIDE.map(function (c) { return { value: c.value, label: c.label }; }), s.cfg.value, function (v) {
      stop(); s.cfg = COLLIDE.filter(function (c) { return c.value === v; })[0]; reset();
    }, "Toy size");
    var bGo = el("button", { type: "button", class: "w-btn", text: "Hunt for a collision", onclick: function () { if (s.running) stop(); else start(); } });
    var big = el("p", { class: "w-big", "aria-live": "polite" });
    var info = el("div", { class: "mt-stats" });
    var result = el("div", { class: "mt-stats" });
    var scale = el("div", { class: "mt-table-wrap", "data-levels": "ug grad res" });
    root.appendChild(el("div", { class: "w-actions" }, [cfgSeg]));
    root.appendChild(el("div", { class: "w-actions" }, [bGo]));
    root.appendChild(big);
    root.appendChild(info);
    root.appendChild(result);
    root.appendChild(scale);

    function expected(c) { return Math.sqrt(Math.PI / 2 * Math.pow(c.q, c.n * c.d)); }
    function reset() {
      s.toy = new M.Toy({ n: s.cfg.n, d: s.cfg.d, q: s.cfg.q, seed: 99 });
      s.tries = 0; s.seen = new Map(); s.found = null;
      bGo.textContent = "Hunt for a collision";
      clear(result);
      big.textContent = "Press the button to hash random inputs until two of them give the same output.";
      drawInfo();
    }
    function drawInfo() {
      var T = s.toy, outVals = Math.pow(T.q, T.N);
      clear(info);
      info.appendChild(row("Input", T.inBits + " bits (" + T.m + " polynomials of " + T.n + " bits)"));
      info.appendChild(row("Output", T.N + " numbers mod " + T.q + " (" + comma(outVals) + " possible outputs)"));
      info.appendChild(row("Typical tries before a repeat", "about " + comma(expected(s.cfg)) + " (the birthday bound, √(π/2 · outputs))"));
      info.appendChild(row("Tries so far", comma(s.tries)));
    }
    function start() {
      s.running = true; bGo.textContent = "Stop"; s.t0 = performance.now();
      tick();
    }
    function stop() { s.running = false; clearTimeout(s.timer); bGo.textContent = s.found ? "Hunt again" : "Keep hunting"; }
    function tick() {
      if (!s.running) return;
      var T = s.toy, end = performance.now() + 160, bits = new Array(T.inBits);
      while (performance.now() < end && !s.found) {
        for (var k = 0; k < 64; k++) {
          for (var i = 0; i < T.inBits; i++) bits[i] = Math.random() < 0.5 ? 1 : 0;
          var y = T.hash(bits), key = y.map(function (v) { return v.join(","); }).join("|");
          s.tries++;
          var str = bits.join(""), prev = s.seen.get(key);
          if (prev && prev !== str) { s.found = { a: prev.split("").map(Number), b: bits.slice(), y: y }; break; }
          s.seen.set(key, str);
        }
      }
      drawInfo();
      if (s.found) { stop(); showFound(); return; }
      big.textContent = "Searching: " + comma(s.tries) + " random inputs hashed.";
      s.timer = setTimeout(tick, 0);
    }
    function showFound() {
      var T = s.toy, a = s.found.a, b = s.found.b;
      var diff = a.map(function (v, i) { return v - b[i]; });
      var nz = diff.filter(function (v) { return v !== 0; }).length;
      var check = T.hash(diff), zero = check.every(function (v) { return v.every(function (x) { return x === 0; }); });
      big.innerHTML = "";
      big.appendChild(el("span", {}, ["Collision after ", el("strong", { text: comma(s.tries) }), " tries: two different inputs, one output."]));
      clear(result);
      function bitsLine(bits) {
        var d = el("span", { class: "mt-bitline" });
        bits.forEach(function (v) { d.appendChild(el("span", { class: "mt-dot" + (v === 1 ? " on" : v === -1 ? " neg" : "") })); });
        return d;
      }
      result.appendChild(row("Input 1", bitsLine(a)));
      result.appendChild(row("Input 2", bitsLine(b)));
      result.appendChild(row("Shared output", s.found.y.map(function (v) { return v.join(" "); }).join(" | ")));
      result.appendChild(row("Input 1 minus input 2", bitsLine(diff), "ug grad res"));
      result.appendChild(row("Short solution", nz + " of " + T.inBits + " entries are ±1, the rest 0; the key times this vector is " + (zero ? "zero mod " + T.q : "not zero") + ". That vector solves this instance of the short integer solution problem.", "ug grad res"));
    }
    function drawScale() {
      clear(scale);
      var t = el("table", { class: "results-table" });
      t.appendChild(el("thead", {}, [el("tr", {}, ["N", "q", "Output bits", "Generic birthday search"].map(function (h) { return el("th", { text: h }); }))]));
      var tb = el("tbody");
      [[4, 17], [8, 17], [4, 257], [64, 257], [128, 257], [256, 257], [128, 65537], [1024, 65537]].forEach(function (r) {
        var bits = r[0] * Math.ceil(Math.log2(r[1]));
        tb.appendChild(el("tr", {}, [
          el("td", { text: String(r[0]) }), el("td", { text: comma(r[1]) }), el("td", { text: comma(bits) }),
          el("td", {}, [sup("about 2", Math.round(bits / 2 * 10) / 10)])
        ]));
      });
      t.appendChild(tb);
      scale.appendChild(t);
      scale.appendChild(el("p", { class: "w-note", text: "Generic search ignores the lattice structure. Structured attacks do better: the paper cites a combinatorial attack that finds SWIFFT collisions (N = 64, q = 257) in about 2^104 bit operations, far below SWIFFT's generic 2^256. The page does not reproduce the paper's Table 2 estimates." }));
    }
    reset(); drawScale();
  }

  /* ------------------------------------- demo 5: the paper's measurement */
  function mountMeasure(root) {
    var s = { simd: false, metric: "throughput", hover: null };
    var simdSeg = seg([{ value: false, label: "Plain C++" }, { value: true, label: "With SIMD" }], s.simd, function (v) { s.simd = v; draw(); }, "Instruction set");
    var metSeg = seg([{ value: "throughput", label: "Throughput" }, { value: "memory", label: "Peak memory" }], s.metric, function (v) { s.metric = v; draw(); }, "Measure");
    var chart = svg("svg", { class: "mt-chart", role: "img" });
    var legend = el("div", { class: "mt-legend" });
    var mine = el("div", { class: "mt-stats" });
    var bRun = el("button", { type: "button", class: "w-btn w-btn-quiet", text: "Time this page's JavaScript port", onclick: runBench });
    root.appendChild(el("div", { class: "w-actions" }, [simdSeg, metSeg]));
    root.appendChild(el("div", { class: "w-sim", text: "Data: the authors' measurements (AWS c5d.large, 100,000 runs per point), from their repository" }));
    root.appendChild(chart);
    root.appendChild(legend);
    root.appendChild(el("div", { class: "w-actions" }, [bRun]));
    root.appendChild(mine);

    var COLORS = ["var(--primary)", "var(--accent)", "var(--text)", "var(--gray)", "var(--primary)", "var(--accent)", "var(--gray)"];
    var DASH = ["", "", "", "", "5 3", "5 3", "2 3"];
    var PREF = { "n=128 q=65537 int64": "preferred, high throughput", "n=128 q=257 int16": "preferred, low memory" };
    function series() {
      return D.labels.filter(function (l) { return (l.indexOf("SIMD") >= 0) === s.simd; });
    }
    function draw() {
      var W = chartWidth(chart), H = 300, L = 52, R = 14, T = 14, B = 40;
      chart.setAttribute("viewBox", "0 0 " + W + " " + H);
      chart.setAttribute("aria-label", (s.metric === "throughput" ? "Throughput in megabits per second" : "Peak memory in kilobytes") + " against security parameter N for seven MiNTT variants");
      clear(chart);
      var labs = series(), data = s.metric === "throughput" ? D.throughput : D.memory;
      var hi = 0; labs.forEach(function (l) { data[l].forEach(function (v) { if (v > hi) hi = v; }); });
      hi = s.metric === "throughput" ? Math.ceil(hi / 10) * 10 : Math.ceil(hi / 1000) * 1000;
      var x = function (i) { return L + i / 7 * (W - L - R); };
      var y = function (v) { return T + (1 - v / hi) * (H - T - B); };
      var step = s.metric === "throughput" ? (hi > 40 ? 20 : 10) : 1000;
      for (var v = 0; v <= hi + 1e-9; v += step) {
        chart.appendChild(svg("line", { class: v === 0 ? "c-axis" : "c-grid", x1: L, x2: W - R, y1: y(v), y2: y(v) }));
        chart.appendChild(svg("text", { class: "c-tick", x: L - 6, y: y(v) + 4, "text-anchor": "end" }, comma(v)));
      }
      D.N.forEach(function (N, i) { chart.appendChild(svg("text", { class: "c-tick", x: x(i), y: H - B + 16, "text-anchor": "middle" }, String(N))); });
      chart.appendChild(svg("text", { class: "c-tick", x: (L + W - R) / 2, y: H - 6, "text-anchor": "middle" }, "Security parameter N"));
      chart.appendChild(svg("text", { class: "c-tick", x: 12, y: (T + H - B) / 2, "text-anchor": "middle", transform: "rotate(-90 12 " + ((T + H - B) / 2) + ")" }, s.metric === "throughput" ? "Mbps" : "KB"));
      clear(legend);
      labs.forEach(function (l, k) {
        var base = l.replace(" SIMD", ""), pref = PREF[base];
        var pts = data[l].map(function (vv, i) { return (i ? "L" : "M") + x(i).toFixed(1) + "," + y(vv).toFixed(1); }).join("");
        var p = svg("path", { d: pts, class: "mt-line" + (pref ? " pref" : ""), stroke: COLORS[k], "stroke-dasharray": DASH[k] });
        chart.appendChild(p);
        data[l].forEach(function (vv, i) { chart.appendChild(svg("circle", { cx: x(i), cy: y(vv), r: pref ? 3.2 : 2.2, fill: COLORS[k] })); });
        var sw = el("span", { class: "mt-swatch" });
        sw.appendChild((function () { var sv = svg("svg", { width: 26, height: 10 }); sv.appendChild(svg("line", { x1: 0, x2: 26, y1: 5, y2: 5, stroke: COLORS[k], "stroke-width": pref ? 3 : 2, "stroke-dasharray": DASH[k] })); return sv; })());
        legend.appendChild(el("div", { class: pref ? "pref" : "" }, [sw, el("span", { text: base + (pref ? " (" + pref + ")" : "") + ": " + fmt(data[l][0], s.metric === "throughput" ? 2 : 3) + " at N = 128, " + fmt(data[l][7], s.metric === "throughput" ? 2 : 3) + " at N = 1,024" })]));
      });
    }
    function runBench() {
      bRun.disabled = true; clear(mine);
      mine.appendChild(row("Running", "about two seconds…"));
      setTimeout(function () {
        var res = [];
        [1, 8].forEach(function (S) {
          var R = M.Released({ n: 64, q: 257, scale: S });
          var inp = new Uint8Array(R.inBytes);
          for (var i = 0; i < inp.length; i++) inp[i] = (i * 131 + 7) & 255;
          var t0 = performance.now(), k = 0;
          while (performance.now() - t0 < 900) { inp[k % inp.length] ^= 1; R.hash(inp); k++; }
          var sec = (performance.now() - t0) / 1000;
          res.push({ N: R.N, mbps: (R.inBytes * 8 * k) / sec / 1e6, k: k });
        });
        clear(mine);
        res.forEach(function (r) {
          mine.appendChild(row("Your browser, N = " + comma(r.N), fmt(r.mbps, 2) + " Mbps (n = 64, q = 257; " + comma(r.k) + " runs of this page's JavaScript port)"));
        });
        var paper = D.throughput["n=64 q=257 int64"];
        mine.appendChild(row("Paper, same variant", fmt(paper[0], 2) + " Mbps at N = 128, " + fmt(paper[7], 2) + " at N = 1,024 (compiled C++, 100,000 runs)"));
        bRun.disabled = false;
      }, 30);
    }
    draw(); resizers.push(draw);
  }

  /* --------------------------------------- demo 6: the released code */
  function mountAudit(root) {
    var s = { done: false };
    var bAudit = el("button", { type: "button", class: "w-btn", text: "Check the released transforms", onclick: audit });
    var bColl = el("button", { type: "button", class: "w-btn w-btn-quiet", text: "Make a collision in the released n = 128 code", onclick: collide });
    var tableWrap = el("div", { class: "mt-table-wrap" });
    var out = el("div", { class: "mt-stats" });
    root.appendChild(el("div", { class: "w-sim", text: "Computed by this page from its port of the authors' released C++ (int64 path, not SIMD), checked byte for byte against that C++" }));
    root.appendChild(el("div", { class: "w-actions" }, [bAudit, bColl]));
    root.appendChild(tableWrap);
    root.appendChild(out);

    function audit() {
      bAudit.disabled = true; clear(tableWrap);
      tableWrap.appendChild(el("p", { class: "w-note", text: "Checking four variants…" }));
      setTimeout(function () {
        var t = el("table", { class: "results-table" });
        t.appendChild(el("thead", {}, [el("tr", {}, ["Variant", "Negacyclic NTT?", "Linear mod q (two-bit check)?", "Input bits per polynomial that never reach the output", "Rank of the transform", "Polynomials read at N = 128 (nominal)"].map(function (h) { return el("th", { text: h }); }))]));
        var tb = el("tbody");
        [[64, 257], [64, 65537], [128, 257], [128, 65537]].forEach(function (v) {
          var R = M.Released({ n: v[0], q: v[1], scale: 1 });
          var a = M.auditTransform(R);
          tb.appendChild(el("tr", {}, [
            el("td", { text: "n = " + v[0] + ", q = " + comma(v[1]) }),
            el("td", { class: a.isNTT ? "" : "mt-flag", text: a.isNTT ? "yes" : "no" }),
            el("td", { class: a.nonlinearBytes ? "mt-flag" : "", text: a.nonlinearBytes ? "no (" + a.nonlinearBytes + " of " + R.ndiv8 + " bytes)" : "yes" }),
            el("td", { class: a.deadBits ? "mt-flag" : "", text: a.deadBits + " of " + v[0] }),
            el("td", { text: a.rank + " of " + v[0] }),
            el("td", { class: R.m < R.nominalM ? "mt-flag" : "", text: R.m + " (" + R.nominalM + ")" })
          ]));
        });
        t.appendChild(tb);
        clear(tableWrap); tableWrap.appendChild(t);
        bAudit.disabled = false;
      }, 30);
    }
    function hex(b, k) { var s2 = ""; for (var i = 0; i < k; i++) s2 += (b[i] < 16 ? "0" : "") + b[i].toString(16); return s2; }
    function collide() {
      var R = M.Released({ n: 128, q: 65537, scale: 1 });
      var a = new Uint8Array(R.inBytes);
      for (var i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256);
      var b = a.slice(), pos = 9 + Math.floor(Math.random() * 7);
      b[pos] = (b[pos] + 1 + Math.floor(Math.random() * 255)) & 255;
      var ha = R.hash(a).bytes, hb = R.hash(b).bytes, same = true;
      for (i = 0; i < ha.length; i++) if (ha[i] !== hb[i]) { same = false; break; }
      clear(out);
      out.appendChild(row("Variant", "n = 128, q = 65,537, int64 (the paper's preferred high-throughput candidate), N = 128"));
      out.appendChild(row("Two inputs", "random " + R.inBytes + "-byte input, and a copy with byte " + (pos + 1) + " changed from " + a[pos] + " to " + b[pos]));
      out.appendChild(row("Output of each, first 24 bytes", el("code", { text: hex(ha, 24) + "… / " + hex(hb, 24) + "…" })));
      out.appendChild(row("All " + R.outBytes + " output bytes equal?", same ? "yes: a collision" : "no"));
    }
  }

  /* -------------------------------------------------------------- mount */
  var mounts = { "mt-squeeze": mountSqueeze, "mt-ntt": mountNtt, "mt-add": mountAdd, "mt-collide": mountCollide, "mt-measure": mountMeasure, "mt-audit": mountAudit };
  Object.keys(mounts).forEach(function (id) {
    var node = document.getElementById(id);
    if (!node) return;
    try { mounts[id](node); node.classList.add("w-ready"); }
    catch (err) { node.appendChild(el("p", { class: "w-note", text: "This demo could not start: " + err.message })); }
  });
})();
