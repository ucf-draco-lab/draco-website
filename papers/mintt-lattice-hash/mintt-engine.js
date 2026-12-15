/*
 * mintt-engine.js: MiNTT compression functions in the browser.
 *
 * Two things live here.
 *
 * 1. The construction as the paper defines it (Vaughn and Borowczak,
 *    IEEE Access 14, 2026): a key matrix A of m x d ring elements in
 *    R_q = Z_q[x]/(x^n + 1), stored in the NTT (evaluation) domain; a binary
 *    input of m polynomials z_i; output y_j = sum_i A_ij o NTT(z_i) mod q,
 *    where NTT evaluates a polynomial at the odd powers of a primitive
 *    2n-th root of unity (negacyclic transform).
 *
 * 2. A port of the int64, non-SIMD fast path in the authors' released C++
 *    (github.com/RileyVaughn/MiNTT, commit f0c98ad): the same 256-entry
 *    8-point table, multiplier table, butterfly and shift schedule, key
 *    (glibc rand() after srand(1)), and output packing. It is checked byte
 *    for byte against that C++ compiled with g++ (see the page's PR notes).
 *
 * Loads as a page script (window.MiNTT) or in a Web Worker (self.MiNTT).
 */
(function (root) {
  "use strict";

  // ---------- small number theory ----------
  function mod(a, q) { a %= q; return a < 0 ? a + q : a; }
  function mulmod(a, b, q) {
    // a, b < 2^17, so a*b < 2^34: exact in a double
    return (a * b) % q;
  }
  function powmod(b, e, q) {
    b = mod(b, q); var r = 1;
    while (e > 0) { if (e & 1) r = mulmod(r, b, q); b = mulmod(b, b, q); e = Math.floor(e / 2); }
    return r;
  }
  // multiplicative order of g mod prime q
  function order(g, q) {
    var x = mod(g, q), k = 1;
    while (x !== 1) { x = mulmod(x, g, q); k++; if (k > q) return 0; }
    return k;
  }
  // smallest primitive 2n-th root of unity mod q (q prime, 2n | q - 1)
  function root2n(n, q) {
    for (var g = 2; g < q; g++) if (order(g, q) === 2 * n) return g;
    return 0;
  }

  // ---------- glibc rand() (TYPE_3 additive feedback), as srand(seed); rand() ----------
  function GlibcRand(seed) {
    var r = new Array(344 + 31);
    r[0] = seed | 0;
    for (var i = 1; i < 31; i++) {
      // r[i] = (16807 * r[i-1]) % 2147483647, computed without overflow (Schrage)
      var hi = Math.floor(r[i - 1] / 127773), lo = r[i - 1] % 127773;
      var word = 16807 * lo - 2836 * hi;
      if (word < 0) word += 2147483647;
      r[i] = word;
    }
    for (i = 31; i < 34; i++) r[i] = r[i - 31];
    var buf = r.slice(0, 34), k = 34;
    for (i = 34; i < 344; i++) { buf[i] = (buf[i - 31] + buf[i - 3]) | 0; }
    k = 344;
    this.next = function () {
      var v = (buf[k - 31] + buf[k - 3]) | 0;
      buf[k] = v; k++;
      if (k > 4096) { buf = buf.slice(k - 34); k = 34; }
      return (v >>> 1);
    };
  }

  function bitRev(i, bound) {
    var irev = 0;
    for (i = i | bound; i > 1; i = i >> 1) irev = (irev << 1) | (i & 1);
    return irev;
  }

  // ---------- the construction as defined in the paper ----------
  // NTT: evaluations of z (length n, coefficients) at w^(2t+1), t = 0..n-1
  function nttEval(z, w, q) {
    var n = z.length, out = new Array(n);
    for (var t = 0; t < n; t++) {
      var r = powmod(w, 2 * t + 1, q), acc = 0, p = 1;
      for (var c = 0; c < n; c++) { if (z[c]) acc = (acc + z[c] * p) % q; p = mulmod(p, r, q); }
      out[t] = mod(acc, q);
    }
    return out;
  }
  // inverse of nttEval (interpolation)
  function nttInv(y, w, q) {
    var n = y.length, out = new Array(n), ninv = powmod(n, q - 2, q);
    for (var c = 0; c < n; c++) {
      var acc = 0;
      for (var t = 0; t < n; t++) acc = (acc + y[t] * powmod(w, mod(-(2 * t + 1) * c, 2 * n), q)) % q;
      out[c] = mulmod(acc, ninv, q);
    }
    return out;
  }
  // negacyclic product in Z_q[x]/(x^n + 1), coefficient domain
  function negacyclicMul(a, b, q) {
    var n = a.length, out = new Array(n).fill(0);
    for (var i = 0; i < n; i++) {
      if (!a[i]) continue;
      for (var j = 0; j < n; j++) {
        if (!b[j]) continue;
        var k = i + j, v = a[i] * b[j];
        if (k < n) out[k] = (out[k] + v) % q; else out[k - n] = mod(out[k - n] - v, q);
      }
    }
    return out;
  }

  // A small MiNTT instance for the demos: parameters n, d, m, q; key drawn
  // from a seeded generator (mulberry32) in the evaluation domain.
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function Toy(opts) {
    var n = opts.n, d = opts.d, q = opts.q;
    var m = opts.m || 2 * d * Math.ceil(Math.log2(q));
    var w = opts.w || root2n(n, q);
    var rnd = mulberry32(opts.seed || 1);
    var A = []; // A[i][j] = length-n evaluation vector
    for (var i = 0; i < m; i++) {
      A.push([]);
      for (var j = 0; j < d; j++) {
        var v = new Array(n);
        for (var t = 0; t < n; t++) v[t] = Math.floor(rnd() * q);
        A[i].push(v);
      }
    }
    // precompute roots
    var roots = new Array(n);
    for (var t2 = 0; t2 < n; t2++) roots[t2] = powmod(w, 2 * t2 + 1, q);
    // F[i]: per-bit evaluation table, pow[t][c] = roots[t]^c
    var pw = [];
    for (t2 = 0; t2 < n; t2++) { pw.push(new Array(n)); var p = 1; for (var c = 0; c < n; c++) { pw[t2][c] = p; p = mulmod(p, roots[t2], q); } }
    this.n = n; this.d = d; this.q = q; this.m = m; this.w = w; this.A = A; this.roots = roots;
    this.N = n * d; this.inBits = n * m;
    this.outBits = n * d * Math.ceil(Math.log2(q));
    this.ntt = function (z) { // z: n bits / small ints
      var out = new Array(n);
      for (var t = 0; t < n; t++) { var acc = 0; for (var c = 0; c < n; c++) if (z[c]) acc += z[c] * pw[t][c]; out[t] = mod(acc, q); }
      return out;
    };
    // bits: Uint8Array / array of length n*m (0/1, or -1/0/1 for differences)
    this.hash = function (bits) {
      var y = [];
      for (var j = 0; j < d; j++) y.push(new Array(n).fill(0));
      for (var i2 = 0; i2 < m; i2++) {
        var z = bits.slice ? bits.slice(i2 * n, i2 * n + n) : Array.prototype.slice.call(bits, i2 * n, i2 * n + n);
        var any = false; for (var c2 = 0; c2 < n; c2++) if (z[c2]) { any = true; break; }
        if (!any) continue;
        var f = this.ntt(z);
        for (var j2 = 0; j2 < d; j2++) for (var t3 = 0; t3 < n; t3++) y[j2][t3] = (y[j2][t3] + A[i2][j2][t3] * f[t3]) % q;
      }
      return y; // d vectors of n residues
    };
  }

  // ---------- port of the released C++ (int64, non-SIMD) ----------
  // variant: { n: 64|128, q: 257|65537, scale: 1..8, fixMultTable: bool, fixLengths: bool }
  function Released(opt) {
    var n = opt.n, q = opt.q, S = opt.scale || 8;
    var omega = q === 257 ? (n === 64 ? 42 : 27) : (n === 64 ? 4938 : 59963);
    var qbits = q === 257 ? 9 : 17;
    // sizes.h and the class headers, with C++ integer division
    var OUT = Math.floor((128 * S * qbits) / 8);
    var IN = OUT * 2;
    var N = Math.floor(OUT / qbits) * 8;
    var m = Math.floor(IN / n) * 8;
    var d = N / n, ndiv8 = n / 8;
    if (opt.fixLengths) m = 2 * d * qbits;
    // Util64::Gen8NCCMat / GenNTT8Table (entries reduced with Mod_257 in all variants)
    var w8 = powmod(omega, 8, q);
    var ncc = [], mat = [];
    for (var i = 0; i < 8; i++) {
      ncc.push(new Array(8)); mat.push(new Array(8));
      for (var k = 0; k < 8; k++) {
        var pw = k * (2 * i + 1);
        var v = powmod(w8, pw % 8, q);
        ncc[i][k] = (pw % 16) <= 8 ? v : -v;
      }
    }
    for (i = 0; i < 8; i++) for (var j = 0; j < 8; j++) mat[j][bitRev(i, 8)] = ncc[j][i];
    var NTT8 = [];
    for (var b = 0; b < 256; b++) {
      var row = new Array(8);
      for (j = 0; j < 8; j++) {
        var acc = 0;
        for (k = 0; k < 8; k++) acc = mod(acc + mat[j][k] * ((b >> k) & 1), 257);
        row[j] = acc;
      }
      NTT8.push(row);
    }
    // Util64::GenMultTable as released: table[k*8+i] for i < n/8, k < 8; the
    // rest of the n-entry buffer is never written (reads as 0 on our build).
    var flat = new Array(n).fill(0);
    if (opt.fixMultTable) {
      // the indexing in the authors' Go version: row = bitrev(k, n/8), col = i
      for (i = 0; i < 8; i++) for (k = 0; k < ndiv8; k++) flat[bitRev(k, ndiv8) * 8 + i] = powmod(omega, k * (2 * i + 1), q);
    } else {
      for (i = 0; i < ndiv8; i++) for (k = 0; k < 8; k++) flat[k * 8 + i] = powmod(omega, (bitRev(k, 8) * (2 * i + 1)) % (2 * n), q);
    }
    var MULT = [];
    for (i = 0; i < ndiv8; i++) MULT.push(flat.slice(i * 8, i * 8 + 8));
    // key: srand(1), rand() % q, laid out A[i][j][k][l] = key[i*(d*n) + j*n + k*8 + l]
    var rng = new GlibcRand(1);
    var A = new Int32Array(m * d * n);
    for (i = 0; i < m * d * n; i++) A[i] = rng.next() % q;

    // butterfly schedules from MiNTT64_norm_int64::ncc and MiNTT128_norm_int64::ncc
    var SCHED64 = [
      ["as", 0, 1], ["as", 2, 3], ["as", 4, 5], ["as", 6, 7],
      ["sh", 3, 4], ["sh", 7, 4],
      ["as", 0, 2], ["as", 1, 3], ["as", 4, 6], ["as", 5, 7],
      ["sh", 5, 2], ["sh", 6, 4], ["sh", 7, 6],
      ["as", 0, 4], ["as", 1, 5], ["as", 2, 6], ["as", 3, 7]
    ];
    var SCHED128 = [
      ["as", 0, 1], ["as", 2, 3], ["as", 4, 5], ["as", 6, 7], ["as", 8, 9], ["as", 10, 11], ["as", 12, 13], ["as", 14, 15],
      ["sh", 3, 4], ["sh", 7, 4], ["sh", 11, 4], ["sh", 15, 4],
      ["as", 0, 2], ["as", 1, 3], ["as", 4, 6], ["as", 5, 7], ["as", 8, 10], ["as", 9, 11], ["as", 12, 14], ["as", 13, 15],
      ["sh", 5, 2], ["sh", 6, 4], ["sh", 7, 6], ["sh", 13, 2], ["sh", 14, 4], ["sh", 15, 6],
      ["as", 0, 4], ["as", 1, 5], ["as", 2, 6], ["as", 3, 7], ["as", 8, 12], ["as", 9, 13], ["as", 10, 14], ["as", 11, 15],
      ["sh", 9, 1], ["sh", 10, 2], ["sh", 11, 3], ["sh", 12, 4], ["sh", 13, 5], ["sh", 14, 6], ["sh", 15, 7],
      ["as", 0, 8], ["as", 1, 9], ["as", 2, 10], ["as", 3, 11], ["as", 4, 12], ["as", 5, 13], ["as", 6, 14], ["as", 7, 15]
    ];
    var sched = n === 64 ? SCHED64 : SCHED128;
    var pow2 = [1, 2, 4, 8, 16, 32, 64, 128];

    // one polynomial (ndiv8 input bytes) -> n residues mod q, layout [block][lane]
    function nccRes(bytes, off) {
      var x = new Array(ndiv8);
      for (var i = 0; i < ndiv8; i++) {
        var t = NTT8[bytes[off + i]], mu = MULT[i], r = new Array(8);
        for (var l = 0; l < 8; l++) r[l] = (t[l] * mu[l]) % q;
        x[i] = r;
      }
      for (var s = 0; s < sched.length; s++) {
        var op = sched[s];
        if (op[0] === "as") {
          var a = x[op[1]], bb = x[op[2]];
          for (l = 0; l < 8; l++) { var tmp = bb[l]; bb[l] = mod(a[l] - tmp, q); a[l] = (a[l] + tmp) % q; }
        } else {
          var v2 = x[op[1]], f = pow2[op[2]];
          for (l = 0; l < 8; l++) v2[l] = (v2[l] * f) % q;
        }
      }
      return x;
    }

    function hash(input) { // input: Uint8Array of length IN
      var acc = new Float64Array(d * n); // residues, layout [j][k][l]
      for (var i = 0; i < m; i++) {
        var x = nccRes(input, ndiv8 * i);
        var base = i * d * n;
        for (var j = 0; j < d; j++) for (var k = 0; k < ndiv8; k++) {
          var xk = x[k], o = j * n + k * 8;
          for (var l = 0; l < 8; l++) acc[o + l] = (acc[o + l] + xk[l] * A[base + o + l]) % q;
        }
      }
      // change_base, including the logical OR in the packed top-bit byte
      var out = new Uint8Array(OUT);
      for (var jj = 0; jj < d; jj++) for (var kk = 0; kk < ndiv8; kk++) for (var ll = 0; ll < 8; ll++) {
        var val = acc[jj * n + kk * 8 + ll];
        var top;
        if (q === 257) {
          out[jj * n + kk * 8 + ll] = val & 255; top = val >> 8;
          var idx = N + jj * ndiv8 + kk;
          out[idx] = (out[idx] || ((top >> ll) & 255)) ? 1 : 0;
        } else {
          var p = 2 * (jj * n + kk * 8 + ll);
          out[p] = val & 255; out[p + 1] = (val >> 8) & 255; top = val >> 16;
          var idx2 = 2 * N + jj * ndiv8 + kk;
          out[idx2] = (out[idx2] || ((top >> ll) & 255)) ? 1 : 0;
        }
      }
      return { bytes: out, residues: acc };
    }

    return {
      n: n, q: q, omega: omega, scale: S, N: N, d: d, m: m, ndiv8: ndiv8,
      inBytes: IN, outBytes: OUT, usedInBytes: m * ndiv8, mult: MULT, ntt8: NTT8,
      nominalM: 2 * d * qbits, hash: hash, nccRes: nccRes
    };
  }

  // Is the released per-polynomial transform a negacyclic NTT (up to a
  // relabelling of input bits and output lanes)? Returns a report.
  function auditTransform(v) {
    var n = v.n, q = v.q, ndiv8 = v.ndiv8;
    function col(bitIndex) {
      var bytes = new Uint8Array(ndiv8);
      bytes[bitIndex >> 3] = 1 << (bitIndex & 7);
      var x = v.nccRes(bytes, 0), out = [];
      for (var k = 0; k < ndiv8; k++) for (var l = 0; l < 8; l++) out.push(x[k][l]);
      return out;
    }
    var cols = [], zeroBits = 0;
    for (var b = 0; b < n; b++) { var c = col(b); cols.push(c); if (c.every(function (e) { return e === 0; })) zeroBits++; }
    // linearity on two bits inside one byte
    var nonlinear = 0;
    for (var by = 0; by < ndiv8; by++) {
      var bytes = new Uint8Array(ndiv8); bytes[by] = 3;
      var x = v.nccRes(bytes, 0), flat = [];
      for (var k = 0; k < ndiv8; k++) for (var l = 0; l < 8; l++) flat.push(x[k][l]);
      var c0 = cols[by * 8], c1 = cols[by * 8 + 1];
      for (var t = 0; t < n; t++) if (flat[t] !== (c0[t] + c1[t]) % q) { nonlinear++; break; }
    }
    // rank mod q of the n x n matrix
    var M = [];
    for (var r = 0; r < n; r++) { M.push([]); for (b = 0; b < n; b++) M[r].push(cols[b][r]); }
    var rank = 0;
    for (var cc = 0; cc < n && rank < n; cc++) {
      var piv = -1;
      for (r = rank; r < n; r++) if (M[r][cc] !== 0) { piv = r; break; }
      if (piv < 0) continue;
      var tmpRow = M[piv]; M[piv] = M[rank]; M[rank] = tmpRow;
      var inv = powmod(M[rank][cc], q - 2, q);
      for (r = 0; r < n; r++) if (r !== rank && M[r][cc] !== 0) {
        var f = mulmod(M[r][cc], inv, q);
        for (var c2 = cc; c2 < n; c2++) M[r][c2] = mod(M[r][c2] - mulmod(f, M[rank][c2], q), q);
      }
      rank++;
    }
    // NTT structure: one input bit maps to the all-ones vector (the constant
    // term); some bit maps to n distinct roots r_t with r_t^n = -1; and every
    // bit maps to (r_t^c) for a distinct c.
    var isNTT = false, oneBit = -1;
    for (b = 0; b < n; b++) if (cols[b].every(function (e) { return e === 1; })) { oneBit = b; break; }
    if (oneBit >= 0 && rank === n) {
      for (var gb = 0; gb < n && !isNTT; gb++) {
        var g = cols[gb];
        var ok = g.every(function (e) { return powmod(e, n, q) === q - 1; }) && new Set(g).size === n;
        if (!ok) continue;
        var used = {}, good = true;
        for (b = 0; b < n && good; b++) {
          var found = -1;
          for (var e = 0; e < n; e++) {
            var match = true;
            for (t = 0; t < n; t++) if (cols[b][t] !== powmod(g[t], e, q)) { match = false; break; }
            if (match) { found = e; break; }
          }
          if (found < 0 || used[found]) good = false; else used[found] = 1;
        }
        isNTT = good;
      }
    }
    return { n: n, q: q, deadBits: zeroBits, nonlinearBytes: nonlinear, rank: rank, isNTT: isNTT };
  }

  root.MiNTT = {
    mod: mod, powmod: powmod, order: order, root2n: root2n, bitRev: bitRev,
    nttEval: nttEval, nttInv: nttInv, negacyclicMul: negacyclicMul,
    Toy: Toy, Released: Released, auditTransform: auditTransform, GlibcRand: GlibcRand, mulberry32: mulberry32
  };
})(typeof self !== "undefined" ? self : this);
