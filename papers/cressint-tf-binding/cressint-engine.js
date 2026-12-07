/*
  CressInt page engine: 8-mer E-scores and the paper's variant rule.

  The E-score computation is a JavaScript port of the "truncated area"
  statistic in the Bulyk Lab universal PBM analysis suite
  (seed_and_wobble.pl and seed_and_wobble_modules.pm, written by
  A. Philippakis, 2006, github.com/BulykLab/universal_PBM_analysis):

    (c)2006-2008 The Brigham and Women's Hospital, Inc and
    President and Fellows of Harvard College

  The suite states no further license; this port is used for teaching and
  is credited to its authors. CressInt (Chen, Ernst, Soman, Borowczak, and
  Weirauch, Current Plant Biology 2015) scored variants against 8-mer
  E-scores produced by this method (CisBP build 1.01).

  Loads as a page script (window.CressEngine) and inside a Web Worker.
*/
(function (root) {
  "use strict";

  var K = 8, NK = 1 << (2 * K);             // 65,536 ordered 8-mers
  var LET = "ACGT";
  var CODE = { A: 0, C: 1, G: 2, T: 3 };

  function rc(code, k) {
    k = k || K;
    var out = 0;
    for (var i = 0; i < k; i++) { out = (out << 2) | (3 - (code & 3)); code >>>= 2; }
    return out;
  }
  function word(code, k) {
    k = k || K;
    var s = "";
    for (var i = k - 1; i >= 0; i--) s += LET[(code >>> (2 * i)) & 3];
    return s;
  }
  function encode(s) {
    var c = 0;
    for (var i = 0; i < s.length; i++) { var v = CODE[s[i]]; if (v == null) return -1; c = (c << 2) | v; }
    return c >>> 0;
  }

  // Canonical 8-mers: the alphabetically smaller of a word and its reverse
  // complement (A<C<G<T, so alphabetical order is numeric order of codes).
  var canonIndex = new Int32Array(NK);
  var canonCodes = [];
  (function () {
    for (var c = 0; c < NK; c++) {
      var r = rc(c);
      if (c <= r) { canonIndex[c] = canonCodes.length; canonCodes.push(c); }
    }
    for (var c2 = 0; c2 < NK; c2++) { var r2 = rc(c2); if (r2 < c2) canonIndex[c2] = canonIndex[r2]; }
  })();
  var NCANON = canonCodes.length;           // 32,896
  var palindromes = 0;
  for (var p = 0; p < NK; p++) if (rc(p) === p) palindromes++;

  /* --------------------------------------------- probes and E-scores */

  // Probes arrive sorted brightest first (spot 1 is the brightest), as the
  // suite requires. seqs: array of strings, or a packed Uint8Array with
  // `bytesPer` bytes per probe (4 bases per byte, first base in the high bits).
  function probeBase(packed, bytesPer, s, i) {
    var b = packed[s * bytesPer + (i >> 2)];
    return (b >>> (6 - 2 * (i & 3))) & 3;
  }

  // Foreground spot lists: for every canonical 8-mer, the spot numbers
  // (1-based) of probes that contain it at positions startposition ..
  // spotlength - k + 1 (1-based), counted once per probe.
  function foregrounds(probes, opts) {
    opts = opts || {};
    var start = opts.startposition || 2, spotlen = opts.spotlength || 36;
    var n = probes.n, counts = new Int32Array(NCANON);
    var seen = new Int32Array(NCANON).fill(0);
    var lastW = spotlen - K + 1;
    function each(cb) {
      for (var s = 0; s < n; s++) {
        var code = 0, stamp = s + 1;
        for (var pos = 1; pos <= lastW + K - 1; pos++) {
          var base = probes.packed ? probeBase(probes.packed, probes.bytesPer, s, pos - 1) : CODE[probes.seqs[s][pos - 1]];
          code = ((code << 2) | base) & (NK - 1);
          var wstart = pos - K + 1;
          if (wstart >= start && wstart <= lastW) {
            var ci = canonIndex[code];
            if (seen[ci] !== stamp) { seen[ci] = stamp; cb(ci, s + 1); }
          }
        }
      }
    }
    each(function (ci) { counts[ci]++; });
    var offs = new Int32Array(NCANON + 1);
    for (var i = 0; i < NCANON; i++) offs[i + 1] = offs[i] + counts[i];
    var flat = new Int32Array(offs[NCANON]), fill = offs.slice(0, NCANON);
    seen.fill(0);
    each(function (ci, spot) { flat[fill[ci]++] = spot; });  // spots ascend within each list
    return { offs: offs, flat: flat, n: n };
  }

  // truncated_enrichmentU_onearray: rank-sum area statistic keeping the top
  // `keep` fraction of foreground and background. ranks: ascending spot numbers.
  function truncatedArea(ranks, from, to, N, keep) {
    var orig = to - from;
    var fg = Math.floor(orig * keep);
    var bg = Math.floor((N - orig) * keep);
    var ranksum = 0, lastrank = bg;
    for (var i = 0; i < fg; i++) {
      var r = ranks[from + i];
      if (r - i > bg) { ranksum += lastrank + 1; lastrank++; }
      else { ranksum += r; lastrank++; }
    }
    if (fg <= 0) return 0;
    return ((fg * (fg + 1) / 2) + (fg * bg / 2) - ranksum) / (fg * bg);
  }

  function escores(probes, opts) {
    opts = opts || {};
    var keep = opts.keep == null ? 0.5 : opts.keep;
    var f = opts.fg || foregrounds(probes, opts);
    var out = new Float64Array(NCANON);
    for (var i = 0; i < NCANON; i++) out[i] = truncatedArea(f.flat, f.offs[i], f.offs[i + 1], f.n, keep);
    return { e: out, fg: f };
  }

  // Perl's printf "%.5f": the C library rounds the exact binary value, so an
  // exact tie (for example 0.078125) goes to the even digit.
  function fmt5(x) {
    var s = Math.abs(x).toFixed(20), dot = s.indexOf(".");
    var tail = s.slice(dot + 6);
    if (/^50*$/.test(tail)) {
      var last = +s[dot + 5];
      var down = s.slice(0, dot + 6);
      var v = last % 2 === 0 ? +down : +down + 1e-5;
      var out = v.toFixed(5);
      return (x < 0 && +out !== 0 ? "-" : "") + out;
    }
    return x.toFixed(5);
  }

  /* --------------------------------------------- the paper's variant rule */

  function eOf(table, code) { return table[canonIndex[code]]; }

  // Score one single-nucleotide variant: every 8-mer window that covers the
  // variant (eight per allele; each window and its reverse complement share
  // one canonical entry), the highest E-score per allele, and the rule.
  function scoreVariant(table, seq, pos, alt, strong) {
    strong = strong == null ? 0.45 : strong;
    seq = seq.toUpperCase();
    var refBase = seq[pos];
    var altSeq = seq.slice(0, pos) + alt + seq.slice(pos + 1);
    function allele(s) {
      var wins = [], best = -Infinity, bestAt = -1;
      for (var st = pos - K + 1; st <= pos; st++) {
        if (st < 0 || st + K > s.length) { wins.push(null); continue; }
        var w = s.slice(st, st + K), c = encode(w);
        if (c < 0) { wins.push(null); continue; }
        var e = eOf(table, c);
        wins.push({ start: st, word: w, e: e });
        if (e > best) { best = e; bestAt = wins.length - 1; }
      }
      return { windows: wins, max: best === -Infinity ? null : best, at: bestAt };
    }
    var r = allele(seq), a = allele(altSeq);
    var res = { refBase: refBase, alt: alt, ref: r, nonref: a };
    res.efinal = Math.max(r.max, a.max);
    res.edelta = Math.abs(r.max - a.max);
    res.flagged = (r.max > strong) !== (a.max > strong);
    res.gains = a.max > r.max;
    return res;
  }

  function rule(eref, enonref, strong) {
    strong = strong == null ? 0.45 : strong;
    return {
      flagged: (eref > strong) !== (enonref > strong),
      efinal: Math.max(eref, enonref),
      edelta: Math.abs(eref - enonref)
    };
  }

  /* --------------------------------------------- packed data helpers */

  // escores.bin: "CRES" magic, uint32 version, uint32 tables, uint32 entries,
  // then each table as Int32 E-score × 100,000 in canonical order.
  function readTables(buf) {
    var dv = new DataView(buf);
    var magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
    if (magic !== "CRES") throw new Error("bad E-score file");
    var t = dv.getUint32(8, true), m = dv.getUint32(12, true);
    var out = [];
    for (var i = 0; i < t; i++) {
      var a = new Float64Array(m), base = 16 + i * m * 4;
      for (var j = 0; j < m; j++) a[j] = dv.getInt32(base + j * 4, true) / 1e5;
      out.push(a);
    }
    return out;
  }

  // probes.bin: "CRPB", uint32 version, uint32 n, uint32 bytesPer, then
  // n × bytesPer packed sequences (rank order), then n Float32 intensities.
  function readProbes(buf) {
    var dv = new DataView(buf);
    var magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
    if (magic !== "CRPB") throw new Error("bad probe file");
    var n = dv.getUint32(8, true), bp = dv.getUint32(12, true);
    var packed = new Uint8Array(buf, 16, n * bp);
    var ints = new Float32Array(buf.slice(16 + n * bp, 16 + n * bp + n * 4));
    return { n: n, bytesPer: bp, packed: packed, intensity: ints };
  }
  function probeSeq(probes, s, len) {
    var out = "";
    for (var i = 0; i < (len || probes.bytesPer * 4); i++) out += LET[probeBase(probes.packed, probes.bytesPer, s, i)];
    return out;
  }

  root.CressEngine = {
    K: K, NK: NK, NCANON: NCANON, PALINDROMES: palindromes,
    rc: rc, word: word, encode: encode,
    canonIndex: canonIndex, canonCodes: canonCodes,
    foregrounds: foregrounds, truncatedArea: truncatedArea, escores: escores, fmt5: fmt5,
    eOf: eOf, scoreVariant: scoreVariant, rule: rule,
    readTables: readTables, readProbes: readProbes, probeSeq: probeSeq
  };
})(typeof self !== "undefined" ? self : this);
