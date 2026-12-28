/*
  CRAFT engine for /papers/craft-ai-literacy/.

  Copyright (C) 2026 the craft-pd-evaluation authors (cxedhub)
  Copyright (C) 2026 DRACO Lab (this adaptation)

  The exact signed-rank test, the rank-biserial correlation, Hedges' g_av, and
  Holm's adjustment below are a JavaScript port of analysis/stats_lib.py in
  https://github.com/cxedhub/craft-pd-evaluation (commit fa2abda), released under
  the GNU General Public License, version 3. This file is distributed under the
  same license: you can redistribute it and/or modify it under the terms of the
  GNU General Public License as published by the Free Software Foundation, either
  version 3 of the License, or (at your option) any later version. It is
  distributed WITHOUT ANY WARRANTY; see <https://www.gnu.org/licenses/>.

  Changes from the original: ported to JavaScript; the bootstrap uses this file's
  own seeded generator (mulberry32), so its intervals are the page's own and do
  not repeat NumPy's draws; added the recovery search and the Wilson interval.

  Loads as a page script or in a Web Worker. Everything is plain arithmetic on
  numbers printed in Borowczak and Borowczak (2026), Education Sciences 16(12):2190.
*/
(function (root) {
  "use strict";

  /* ------------------------------------------------------------ the paper */

  var DATA = {
    // Table 5: planned minutes by phase; each workshop ran 210 minutes.
    agenda: {
      w1: { name: "Workshop 1 · Using AI for STEM", date: "11 April 2026", total: 210, instructional: 163, checking: 28, checkingAlt: 58,
        rows: [
          { id: "ctx", phase: "Contextualize", min: 15, check: false, what: "Overview of the cycle; brainstorm on AI in their own work" },
          { id: "ref", phase: "Reframe", min: 20, check: false, what: "Poll on beliefs about AI, myth discussion, concern breakout" },
          { id: "asm", phase: "Assemble", min: 80, check: false, what: "Platform demos, guided and cross-platform prompting, lesson template", alt: 30 },
          { id: "fort", phase: "Fortify", min: 28, check: true, what: "Side-by-side comparison of outputs; audit of the differences and of their own draft" },
          { id: "tra", phase: "Transfer", min: 20, check: false, what: "Cycle debrief and a classroom lesson sketch" },
          { id: "brk", phase: "Breaks", min: 20, check: false, what: "Two breaks", nonInstr: true },
          { id: "open", phase: "Opening and surveys", min: 27, check: false, what: "Icebreaker, surveys, resources", nonInstr: true }
        ] },
      w2: { name: "Workshop 2 · Verifying STEM AI Outputs", date: "18 April 2026", total: 210, instructional: 165, checking: 105,
        rows: [
          { id: "ctx", phase: "Contextualize", min: 15, check: false, what: "Orientation and self-assessment" },
          { id: "ref", phase: "Reframe", min: 30, check: false, what: "Poll on verification versus prohibition; policy-rewrite breakout" },
          { id: "asm", phase: "Assemble", min: 75, check: true, what: "Hunts for planted errors in three short Python programs; eliciting an AI error in their own subject" },
          { id: "fort", phase: "Fortify", min: 30, check: true, what: "Live Check the Machine cycle, practice in pairs and groups of three, an individual plan" },
          { id: "tra", phase: "Transfer", min: 15, check: false, what: "Debrief, classroom commitment, post-survey" },
          { id: "brk", phase: "Breaks", min: 30, check: false, what: "Two breaks", nonInstr: true },
          { id: "open", phase: "Opening and surveys", min: 15, check: false, what: "Icebreaker and pre-survey", nonInstr: true }
        ] }
    },

    // Table 7 (Workshop 1, 14 pairs) and Table 9 (Workshop 2, 22 pairs; 21 on three items).
    // Each row: n, pre mean, pre SD, post mean, post SD, change, interval, same/up/down, exact p, Holm p, g_av, r.
    items: {
      w1: [
        { id: "K1", label: "Understanding of how large language models work", n: 14, pre: 2.00, preSd: 1.11, post: 3.86, postSd: 0.53, ch: 1.86, lo: 1.36, hi: 2.29, same: 1, up: 13, down: 0, p: "< 0.001", holm: "0.002", g: 2.13, r: 1.00 },
        { id: "K2", label: "Ability to write effective prompts", n: 14, pre: 2.86, preSd: 1.41, post: 4.36, postSd: 0.63, ch: 1.50, lo: 0.86, hi: 2.14, same: 2, up: 11, down: 1, p: "0.003", holm: "0.008", g: 1.38, r: 0.90 },
        { id: "K3", label: "Understanding of differences among AI platforms", n: 14, pre: 2.21, preSd: 0.97, post: 3.93, postSd: 0.92, ch: 1.71, lo: 1.29, hi: 2.14, same: 1, up: 13, down: 0, p: "< 0.001", holm: "0.002", g: 1.71, r: 1.00 },
        { id: "C1", label: "Confidence using AI tools to support STEM teaching", n: 14, pre: 2.64, preSd: 1.08, post: 4.21, postSd: 0.58, ch: 1.57, lo: 1.14, hi: 2.07, same: 1, up: 13, down: 0, p: "< 0.001", holm: "0.002", g: 1.78, r: 1.00, key: "use" },
        { id: "C2", label: "Confidence identifying errors in AI-generated STEM content", n: 14, pre: 2.71, preSd: 1.27, post: 3.64, postSd: 0.63, ch: 0.93, lo: 0.43, hi: 1.43, same: 3, up: 10, down: 1, p: "0.009", holm: "0.009", g: 0.92, r: 0.85, key: "check" }
      ],
      w2: [
        { id: "W2K1", label: "Understanding of common AI error types", n: 22, pre: 2.45, preSd: 0.91, post: 3.77, postSd: 0.69, ch: 1.32, lo: 0.82, hi: 1.82, same: 4, up: 17, down: 1, p: "< 0.001", holm: "0.001", g: 1.59, r: 0.92 },
        { id: "W2K2", label: "Ability to verify AI-generated code", n: 22, pre: 2.14, preSd: 1.08, post: 3.27, postSd: 0.83, ch: 1.14, lo: 0.55, hi: 1.68, same: 4, up: 15, down: 3, p: "0.002", holm: "0.008", g: 1.15, r: 0.75 },
        { id: "W2K3", label: "Familiarity with structured verification frameworks", n: 21, pre: 1.71, preSd: 0.85, post: 3.48, postSd: 0.87, ch: 1.76, lo: 1.33, hi: 2.19, same: 2, up: 19, down: 0, p: "< 0.001", holm: "< 0.001", g: 1.97, r: 1.00 },
        { id: "W2C1", label: "Confidence teaching students to evaluate AI output", n: 22, pre: 2.32, preSd: 1.09, post: 3.77, postSd: 0.81, ch: 1.45, lo: 1.00, hi: 1.91, same: 2, up: 19, down: 1, p: "< 0.001", holm: "< 0.001", g: 1.48, r: 0.94 },
        { id: "W2C2", label: "Confidence addressing academic integrity with AI", n: 22, pre: 2.95, preSd: 1.05, post: 4.05, postSd: 0.79, ch: 1.09, lo: 0.68, hi: 1.55, same: 4, up: 17, down: 1, p: "< 0.001", holm: "0.001", g: 1.15, r: 0.91 },
        { id: "FORT1", label: "Comparing outputs from several AI models", n: 21, pre: 2.43, preSd: 1.25, post: 3.62, postSd: 0.67, ch: 1.19, lo: 0.67, hi: 1.76, same: 7, up: 13, down: 1, p: "< 0.001", holm: "0.005", g: 1.19, r: 0.90 },
        { id: "FORT2", label: "Cross-checking AI output against authoritative sources", n: 22, pre: 2.59, preSd: 1.18, post: 3.77, postSd: 0.75, ch: 1.18, lo: 0.73, hi: 1.64, same: 5, up: 16, down: 1, p: "< 0.001", holm: "0.002", g: 1.18, r: 0.92 },
        { id: "FORT3", label: "Designing prompts that probe for AI errors", n: 22, pre: 2.05, preSd: 1.05, post: 3.45, postSd: 0.86, ch: 1.41, lo: 0.91, hi: 1.95, same: 4, up: 17, down: 1, p: "< 0.001", holm: "< 0.001", g: 1.43, r: 0.93 },
        { id: "CRAFT", label: "Familiarity with the CRAFT cycle", n: 22, pre: 2.05, preSd: 1.21, post: 3.32, postSd: 0.78, ch: 1.27, lo: 0.86, hi: 1.73, same: 6, up: 16, down: 0, p: "< 0.001", holm: "< 0.001", g: 1.23, r: 1.00 },
        { id: "C1", label: "Confidence using AI tools to support STEM teaching", n: 22, pre: 3.09, preSd: 0.81, post: 3.82, postSd: 0.80, ch: 0.73, lo: 0.36, hi: 1.14, same: 12, up: 10, down: 0, p: "0.002", holm: "0.008", g: 0.87, r: 1.00, key: "use" },
        { id: "C2", label: "Confidence identifying errors in AI-generated STEM content", n: 21, pre: 2.67, preSd: 0.91, post: 3.62, postSd: 0.74, ch: 0.95, lo: 0.48, hi: 1.38, same: 3, up: 15, down: 3, p: "0.001", holm: "0.007", g: 1.11, r: 0.77, key: "check" }
      ]
    },

    // Table 8: change in using (C1) minus change in checking (C2), within person.
    contrasts: [
      { id: "w1", label: "Workshop 1 (planned comparison)", n: 14, use: 1.57, check: 0.93, diff: 0.64, lo: 0.14, hi: 1.14, more: 7, equal: 6, less: 1, p: 0.047 },
      { id: "w1sec", label: "Workshop 1, secondary (mean of K1, K2, K3, and C1)", n: 14, use: 1.66, check: 0.93, diff: 0.73, lo: 0.27, hi: 1.20, more: 11, equal: 0, less: 3, p: 0.015 },
      { id: "w2", label: "Workshop 2, all pairs (exploratory)", n: 21, use: 0.76, check: 0.95, diff: -0.19, lo: -0.67, hi: 0.33, more: 5, equal: 6, less: 10, p: 0.388 },
      { id: "w2first", label: "Workshop 2, first-time attendees", n: 12, use: 1.17, check: 1.25, diff: -0.08, lo: -0.58, hi: 0.50, more: 3, equal: 4, less: 5, p: 0.727 },
      { id: "w2ret", label: "Workshop 2, returning from Workshop 1", n: 9, use: 0.22, check: 0.56, diff: -0.33, lo: -1.22, hi: 0.67, more: 2, equal: 2, less: 5, p: 0.469 }
    ],

    // Table 8, sensitivity rows for the planned comparison.
    sensitivity: [
      { id: "all", label: "All analyzed pairs", n: 14, use: 1.57, check: 0.93, diff: 0.64, p: 0.047 },
      { id: "strict", label: "Linked by email and full name only", n: 13, use: 1.46, check: 0.92, diff: 0.54, p: 0.094 },
      { id: "complete", label: "Complete on every item", n: 14, use: 1.57, check: 0.93, diff: 0.64, p: 0.047 },
      { id: "early", label: "Pre-survey finished before the session began", n: 10, use: 1.70, check: 1.10, diff: 0.60, p: 0.188 },
      { id: "wilcox", label: "Zero differences discarded instead of ranked", n: 14, use: 1.57, check: 0.93, diff: 0.64, p: 0.047 }
    ],

    // Table 11 and Section 6.5: what teachers wrote down.
    evidence: [
      { id: "group", source: "Group logs, hunt for planted code errors", base: 14, rows: [
        { label: "Planted error identified in full", k: 10 },
        { label: "Planted error identified in part", k: 4 },
        { label: "Check independent of the group (ran code, hand calculation, reference)", k: 7, strong: true },
        { label: "Subject knowledge only", k: 3 },
        { label: "A second AI tool", k: 1 },
        { label: "No check stated", k: 3 }
      ] },
      { id: "indiv", source: "Individual logs, trying to make AI err in their own subject", base: 20, rows: [
        { label: "Reports an error in the AI output", k: 3 },
        { label: "Correct output, says how it was checked", k: 5, strong: true },
        { label: "Correct output, no check", k: 8 },
        { label: "Style only, or unclear", k: 4 }
      ] },
      { id: "practice", source: "Check the Machine practice logs (pairs and groups of three)", base: 18, rows: [
        { label: "Prediction recorded before the check", k: 11 },
        { label: "Takeaway states what the comparison showed", k: 10 },
        { label: "Both", k: 7, strong: true }
      ] },
      { id: "post", source: "Post-survey, an AI error met in the session", base: 22, rows: [
        { label: "Describes an AI error", k: 18 },
        { label: "Strongest evidence: independent work (worked it, ran code, a source)", k: 3, strong: true, of: 18 },
        { label: "Strongest evidence: their own subject knowledge", k: 6, of: 18 },
        { label: "Strongest evidence: another AI output, a person, or a provided answer", k: 2, of: 18 },
        { label: "No check described", k: 7, of: 18 }
      ] },
      { id: "plan", source: "Post-survey, plan for Check the Machine in their classroom", base: 22, rows: [
        { label: "Names a concrete activity", k: 13 },
        { label: "Includes a prediction step", k: 1, strong: true },
        { label: "Says what the output will be checked against", k: 1, strong: true }
      ] }
    ],

    // Table 6: analyzed respondents.
    respondents: [
      ["Role", "In-service teacher", 10, 13], ["", "Pre-service, student teacher or intern", 1, 6], ["", "Pre-service, not yet in a classroom", 3, 3],
      ["Grade band", "K–2", 3, 2], ["", "3–5", 1, 0], ["", "6–8", 3, 6], ["", "9–12", 7, 14],
      ["Years teaching", "0 (pre-service)", 4, 8], ["", "1–3", 2, 7], ["", "4–7", 3, 4], ["", "8–15", 2, 1], ["", "16 or more", 3, 2],
      ["Subject", "Science", 12, 15], ["", "Mathematics", 6, 9], ["", "Engineering", 1, 1], ["", "Other STEM", 1, 1], ["", "Non-STEM", 1, 1]
    ]
  };

  // Within-person differences (C1 change minus C2 change) this page recovers: the only
  // whole-number sets consistent with every count, mean, and exact p printed in Table 8.
  var RECOVERED = {
    w1: [2, 2, 2, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, -1],
    w2first: [2, 1, 1, 0, 0, 0, 0, -1, -1, -1, -1, -1],
    w2ret: [2, 2, 0, 0, -1, -1, -1, -2, -2]
  };

  /* ------------------------------------------------------------ statistics */

  // Mid-ranks of |x| (scipy.stats.rankdata, method "average").
  function rankdata(x) {
    var idx = x.map(function (v, i) { return i; }).sort(function (a, b) { return x[a] - x[b]; });
    var r = new Array(x.length);
    for (var i = 0; i < idx.length;) {
      var j = i;
      while (j + 1 < idx.length && x[idx[j + 1]] === x[idx[i]]) j++;
      var mid = (i + j) / 2 + 1;
      for (var k = i; k <= j; k++) r[idx[k]] = mid;
      i = j + 1;
    }
    return r;
  }

  // Two-sided exact Wilcoxon signed-rank test by enumerating sign assignments.
  // zero = "pratt" ranks zeros with the rest and then drops them; "wilcox" drops them first.
  function signedRank(diff, zero) {
    zero = zero || "pratt";
    var d = diff.filter(function (v) { return v === v; });
    var nZero = d.filter(function (v) { return v === 0; }).length;
    var r, s;
    if (zero === "pratt") {
      var all = rankdata(d.map(Math.abs));
      r = []; s = [];
      d.forEach(function (v, i) { if (v !== 0) { r.push(all[i]); s.push(v > 0 ? 1 : -1); } });
    } else {
      var d2 = d.filter(function (v) { return v !== 0; });
      r = rankdata(d2.map(Math.abs)); s = d2.map(function (v) { return v > 0 ? 1 : -1; });
    }
    var out = { n: d.length, nZero: nZero, nPos: 0, nNeg: 0, wPlus: 0, wMinus: 0, p: 1, r: 0 };
    if (!r.length) return out;
    r.forEach(function (rk, i) { if (s[i] > 0) { out.wPlus += rk; out.nPos++; } else { out.wMinus += rk; out.nNeg++; } });
    var r2 = r.map(function (v) { return Math.round(v * 2); });
    var tot = r2.reduce(function (a, b) { return a + b; }, 0);
    var dist = new Float64Array(tot + 1); dist[0] = 1;
    r2.forEach(function (k) {
      var nw = new Float64Array(tot + 1);
      for (var i = 0; i <= tot; i++) nw[i] = dist[i] + (i >= k ? dist[i - k] : 0);
      for (var j = 0; j <= tot; j++) dist[j] = nw[j] / 2;
    });
    var obs = Math.round(out.wPlus * 2), mean = tot / 2, p = 0;
    for (var t = 0; t <= tot; t++) if (Math.abs(t - mean) >= Math.abs(obs - mean) - 1e-9) p += dist[t];
    out.p = Math.min(p, 1);
    out.r = (out.wPlus - out.wMinus) / (out.wPlus + out.wMinus);
    return out;
  }

  function mean(x) { return x.reduce(function (a, b) { return a + b; }, 0) / x.length; }
  function sd(x) {
    var m = mean(x);
    return Math.sqrt(x.reduce(function (a, v) { return a + (v - m) * (v - m); }, 0) / (x.length - 1));
  }

  // Hedges' g_av for paired data (Lakens, 2013), as in stats_lib.effect_sizes.
  function gAv(pre, post) {
    var n = pre.length, diff = post.map(function (v, i) { return v - pre[i]; });
    var s1 = sd(pre), s2 = sd(post), m = mean(diff);
    var dav = (s1 + s2) > 0 ? m / ((s1 + s2) / 2) : NaN;
    return dav * (1 - 3 / (4 * (n - 1) - 1));
  }

  // Holm step-down adjusted p-values, in input order.
  function holm(p) {
    var order = p.map(function (v, i) { return i; }).sort(function (a, b) { return p[a] - p[b]; });
    var m = p.length, adj = new Array(m), running = 0;
    order.forEach(function (i, rank) { running = Math.max(running, (m - rank) * p[i]); adj[i] = Math.min(1, running); });
    return adj;
  }

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // NumPy's default percentile (linear interpolation).
  function percentile(sorted, q) {
    var h = (sorted.length - 1) * q / 100, lo = Math.floor(h), hi = Math.ceil(h);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (h - lo);
  }
  // 95% percentile bootstrap interval for a mean (page's own generator, seed fixed).
  function bootMean(x, b, seed) {
    b = b || 20000;
    var rnd = mulberry32(seed || 20261124), n = x.length, out = new Float64Array(b);
    for (var i = 0; i < b; i++) {
      var s = 0;
      for (var j = 0; j < n; j++) s += x[Math.floor(rnd() * n)];
      out[i] = s / n;
    }
    var arr = Array.prototype.slice.call(out).sort(function (a, c) { return a - c; });
    return { lo: percentile(arr, 2.5), hi: percentile(arr, 97.5) };
  }

  // Wilson score interval for k of n (95%).
  function wilson(k, n) {
    var z = 1.959963984540054, p = k / n, z2 = z * z;
    var c = (p + z2 / (2 * n)) / (1 + z2 / n);
    var h = z * Math.sqrt(p * (1 - p) / n + z2 / (4 * n * n)) / (1 + z2 / n);
    return { lo: Math.max(0, c - h), hi: Math.min(1, c + h) };
  }

  /* ------------------------------------------------------------ recovery */

  // Multisets of nPos values in 1..4 and nNeg values in -1..-4 (plus nZero zeros)
  // with the given sum, keeping those whose exact Pratt p rounds to pTarget.
  function combos(k, vals) {
    var out = [];
    (function rec(start, acc) {
      if (acc.length === k) { out.push(acc.slice()); return; }
      for (var i = start; i < vals.length; i++) { acc.push(vals[i]); rec(i, acc); acc.pop(); }
    })(0, []);
    return out;
  }
  function round3(x) { return Math.round(x * 1000 + 1e-9) / 1000; }
  function searchDiffs(spec) {
    var pos = combos(spec.more, [1, 2, 3, 4]), neg = combos(spec.less, [-1, -2, -3, -4]);
    var sum = Math.round(spec.diff * spec.n), tried = 0, kept = [];
    pos.forEach(function (a) {
      neg.forEach(function (b) {
        var s = a.concat(b).reduce(function (x, y) { return x + y; }, 0);
        if (s !== sum) return;
        tried++;
        var d = a.concat(new Array(spec.equal).fill(0)).concat(b);
        if (round3(signedRank(d).p) === spec.p) kept.push(d.slice().sort(function (x, y) { return y - x; }));
      });
    });
    return { tried: tried, kept: kept, multisets: pos.length * neg.length };
  }

  // Workshop 2 has two subgroups; a set for all 21 pairs must join one candidate from
  // each subgroup and also reproduce the all-pairs p.
  function searchJoint(specA, specB, specAll) {
    var a = searchDiffs(specA), b = searchDiffs(specB), joint = [];
    a.kept.forEach(function (x) {
      b.kept.forEach(function (y) {
        if (round3(signedRank(x.concat(y)).p) === specAll.p) joint.push({ a: x, b: y });
      });
    });
    return { a: a, b: b, joint: joint };
  }

  var api = {
    DATA: DATA, RECOVERED: RECOVERED,
    rankdata: rankdata, signedRank: signedRank, mean: mean, sd: sd, gAv: gAv, holm: holm,
    bootMean: bootMean, wilson: wilson, searchDiffs: searchDiffs, searchJoint: searchJoint
  };
  root.CraftEngine = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof self !== "undefined" ? self : this);
