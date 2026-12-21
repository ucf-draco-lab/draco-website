/*
  TriSAFE engine for /papers/trisafe-secure-aggregation/.

  Browser arithmetic for the page's demos of Shah, Walker, and Borowczak,
  "TriSAFE: Transcript-Bound Verifiable Secure Aggregation With Differential
  Privacy and Timing Defenses for Gateway-Assisted IoT Federated Learning,"
  IEEE Access 14:89354-89379, 2026, doi:10.1109/ACCESS.2026.3700048.

  Parts adapted from the authors' prototype (github.com/cybw90/TriSAFE,
  commit cc5a83a): the sign-centered slot packing and unpacking
  (phe_mechanism.py ThresholdPaillier.encrypt_packed / _unpack_values), the
  largest-remainder apportionment (ApportionmentRule.compute_integer_weights),
  the no-wrap check (verify_no_wrap_condition), and the RDP accountant's
  formulas (server_ops.py RDPAccountant). That code carries this license:

    MIT License
    Copyright (c) 2026 Sajjad H. Shah
    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:
    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.
    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE.

  The toy threshold Paillier (2 of 3 helpers, coordinator without a share)
  follows the integer-share construction of Damgard and Jurik (s = 1) with
  small primes so it runs instantly; the prototype instead decrypts with the
  full private key. The Poisson-subsampled RDP follows Mironov, Talwar, and
  Zhang (2019) for integer orders; the fixed-size bound follows Wang, Balle,
  and Kasiviswanathan (2019), Theorem 9. Loads as a page script or in a worker.
*/
(function (root) {
  "use strict";

  /* ------------------------------------------------------------ random numbers */

  function mulberry32(a) {
    a = a >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(rng) {
    var u = 0, v = 0;
    while (u === 0) u = rng();
    while (v === 0) v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  function randBig(rng, bits) {
    var x = 0n;
    for (var i = 0; i < bits; i += 16) x = (x << 16n) | BigInt(Math.floor(rng() * 65536));
    return x & ((1n << BigInt(bits)) - 1n);
  }
  function randBelow(rng, n) {
    var bits = n.toString(2).length + 16;
    return randBig(rng, bits) % n;
  }

  /* ------------------------------------------------------------ BigInt number theory */

  function mod(a, m) { var r = a % m; return r < 0n ? r + m : r; }
  function powmod(b, e, m) {
    if (e < 0n) return powmod(invmod(b, m), -e, m);
    var r = 1n; b = mod(b, m);
    while (e > 0n) { if (e & 1n) r = (r * b) % m; b = (b * b) % m; e >>= 1n; }
    return r;
  }
  function egcd(a, b) {
    var x0 = 1n, x1 = 0n, y0 = 0n, y1 = 1n;
    while (b !== 0n) {
      var q = a / b, t = a - q * b; a = b; b = t;
      t = x0 - q * x1; x0 = x1; x1 = t;
      t = y0 - q * y1; y0 = y1; y1 = t;
    }
    return [a, x0, y0];
  }
  function invmod(a, m) {
    var g = egcd(mod(a, m), m);
    if (g[0] !== 1n) throw new Error("not invertible");
    return mod(g[1], m);
  }
  function gcd(a, b) { return egcd(a, b)[0]; }
  function isProbablePrime(n, rng) {
    if (n < 2n) return false;
    var small = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];
    for (var i = 0; i < small.length; i++) { if (n === small[i]) return true; if (n % small[i] === 0n) return false; }
    var d = n - 1n, s = 0;
    while ((d & 1n) === 0n) { d >>= 1n; s++; }
    for (var k = 0; k < 24; k++) {
      var a = 2n + randBelow(rng, n - 3n);
      var x = powmod(a, d, n);
      if (x === 1n || x === n - 1n) continue;
      var ok = false;
      for (var r = 1; r < s; r++) { x = (x * x) % n; if (x === n - 1n) { ok = true; break; } }
      if (!ok) return false;
    }
    return true;
  }
  function randomPrime(rng, bits) {
    for (;;) {
      var c = randBig(rng, bits) | (1n << BigInt(bits - 1)) | 1n;
      if (isProbablePrime(c, rng)) return c;
    }
  }

  /* ------------------------------------------------------------ toy threshold Paillier */

  // 2-of-3 threshold Paillier among three helpers; the coordinator holds no share.
  // d = 0 mod lambda and d = 1 mod N; shares s_i = d + a*i over the integers
  // (a is large and random, so one share says nothing useful about d).
  // Partial decryption c_i = c^(2*Delta*s_i); combining any two with integer
  // Lagrange coefficients mu_i = Delta*lambda_{0,i} gives c^(4*Delta^2*d), whose
  // L-value times (4*Delta^2)^-1 mod N is the plaintext. Delta = 3! = 6.
  var DELTA_FACT = 6n;

  function keygen(seed, bits) {
    var rng = mulberry32(seed);
    bits = bits || 40;
    var p, q, N;
    for (;;) {
      p = randomPrime(rng, bits); q = randomPrime(rng, bits);
      if (p === q) continue;
      N = p * q;
      if (gcd(N, (p - 1n) * (q - 1n)) === 1n) break;
    }
    var lam = ((p - 1n) * (q - 1n)) / gcd(p - 1n, q - 1n);
    var d = lam * invmod(lam, N); // d = 0 mod lam, 1 mod N
    var a = randBig(rng, (N * lam).toString(2).length + 40);
    var shares = {};
    [1, 2, 3].forEach(function (i) { shares["H" + i] = d + a * BigInt(i); });
    return { N: N, N2: N * N, g: N + 1n, p: p, q: q, lambda: lam, shares: shares, rng: rng };
  }
  function encrypt(pk, m, rng) {
    var r;
    do { r = 1n + randBelow(rng, pk.N - 1n); } while (gcd(r, pk.N) !== 1n);
    var gm = mod(1n + mod(m, pk.N) * pk.N, pk.N2); // (1+N)^m = 1 + mN mod N^2
    return (gm * powmod(r, pk.N, pk.N2)) % pk.N2;
  }
  function addCipher(pk, c1, c2) { return (c1 * c2) % pk.N2; }
  function partialDecrypt(pk, c, share) { return powmod(c, 2n * DELTA_FACT * share, pk.N2); }
  function lagrangeAtZero(i, set) {
    // Delta * prod_{j != i} j / (j - i), an integer
    var num = DELTA_FACT, den = 1n;
    set.forEach(function (j) { if (j !== i) { num *= BigInt(j); den *= BigInt(j - i); } });
    return num / den;
  }
  function combine(pk, partials) {
    // partials: { 1: c_1, 3: c_3 } etc. (any two of the three)
    var ids = Object.keys(partials).map(Number);
    if (ids.length < 2) throw new Error("need two helpers");
    var acc = 1n;
    ids.forEach(function (i) {
      var mu = lagrangeAtZero(i, ids);
      acc = (acc * powmod(partials[i], 2n * mu, pk.N2)) % pk.N2;
    });
    var L = (acc - 1n) / pk.N;
    return mod(L * invmod(4n * DELTA_FACT * DELTA_FACT, pk.N), pk.N);
  }
  function centered(m, N) { return m > N / 2n ? m - N : m; }

  /* ------------------------------------------------------------ slot packing (prototype's rule) */

  // Sign-centered packing in base B = 2^b: a negative value v is stored as B + v.
  function packSlots(values, b) {
    var B = 1n << BigInt(b), packed = 0n, pow = 1n;
    for (var i = 0; i < values.length; i++) {
      var v = BigInt(values[i]);
      if ((v < 0n ? -v : v) >= B / 2n) throw new Error("slot " + i + " exceeds B/2");
      packed += (v < 0n ? B + v : v) * pow;
      pow *= B;
    }
    return packed;
  }
  function unpackSlots(packed, count, b) {
    var B = 1n << BigInt(b), out = [];
    for (var i = 0; i < count; i++) {
      var s = (packed / (B ** BigInt(i))) % B;
      out.push(s >= B / 2n ? s - B : s);
    }
    return out;
  }
  // Signed (borrowing) packing, M = sum_i v_i B^i, as the paper's PEP check
  // M* = sum_l s_l B^l writes it. Sums of packed values add slot by slot with
  // no correction as long as every slot sum stays inside [-B/2, B/2).
  function packSigned(values, b) {
    var B = 1n << BigInt(b), M = 0n, pow = 1n;
    for (var i = 0; i < values.length; i++) { M += BigInt(values[i]) * pow; pow *= B; }
    return M;
  }
  function unpackSigned(M, count, b) {
    var B = 1n << BigInt(b), top = 1n << BigInt(b * count), out = [];
    var x = mod(M, top);
    if (x >= top / 2n) x -= top;
    for (var i = 0; i < count; i++) {
      var s = mod(x, B);
      if (s >= B / 2n) s -= B;
      out.push(s);
      x = (x - s) / B;
    }
    return out;
  }
  // Integer sum of packed plaintexts, kept modulo B^count as the Paillier
  // plaintext space would keep it (no wrap beyond the last slot is modeled).
  function sumPacked(list, count, b) {
    var M = 1n << BigInt(b * count), s = 0n;
    list.forEach(function (x) { s = (s + x) % M; });
    return s;
  }

  /* ------------------------------------------------------------ paper parameters and no-wrap budget */

  var PAPER = {
    Npai: 3072, sigmaMargin: 128, L: 64, b: 42, Sfp: Math.pow(2, 20), Salpha: Math.pow(2, 16),
    sigmaReal: 0.32, C: 1, n: 10, N: 100, q: 0.1, R: 200, delta: 1e-5, deltaWrap: Math.pow(2, -80),
    d: 1e5, kappa: 128, lambdaFS: 128, threshold: "2 of 3"
  };

  // Section IV no-wrap conditions with the prototype's t_delta.
  function noWrap(o) {
    o = Object.assign({}, PAPER, o || {});
    var packingBits = o.L * o.b;
    var budgetBits = o.Npai - o.sigmaMargin;
    var tDelta = Math.sqrt(2 * Math.log(2 * o.d / o.deltaWrap));
    var helpers = o.helpers || 3;
    var sigmaZmax = Math.sqrt(helpers / 2) * o.Salpha * o.Sfp * o.sigmaReal; // three honest helpers: sqrt(3/2)
    var noiseTail = tDelta * sigmaZmax;
    var cleanMax = o.Salpha * o.Sfp * o.C / Math.sqrt(o.d); // weights sum to at most S_alpha
    var half = Math.pow(2, o.b - 1);
    var total = noiseTail + cleanMax;
    return {
      packingBits: packingBits, budgetBits: budgetBits, packOK: packingBits < budgetBits,
      tDelta: tDelta, sigmaZmax: sigmaZmax, noiseTail: noiseTail, cleanMax: cleanMax,
      total: total, half: half, utilization: total / half, slotOK: total < half,
      perHelperSigma: o.Salpha * o.Sfp * o.sigmaReal / Math.SQRT2,
      maxSlotsAtB: Math.floor((budgetBits - 1) / o.b)
    };
  }

  // Count wraps: n clients' clipped coordinates plus helper noise, per slot.
  // A slot wraps when its integer sum leaves [-B/2, B/2). Returns counts and a
  // packed-BigInt cross-check for the first trial.
  function overflowTrials(o, trials, seed) {
    o = Object.assign({}, PAPER, o || {});
    var rng = mulberry32(seed || 1);
    var half = Math.pow(2, o.b - 1);
    var T = Math.floor(o.Sfp * o.C / Math.sqrt(o.d)); // per-coordinate clip in fixed point
    var w = Math.floor(o.Salpha / o.n);               // balanced integer weights
    var sHelper = o.Salpha * o.Sfp * o.sigmaReal / Math.SQRT2;
    var helpers = o.helpers || 3;
    var wrappedTrials = 0, wrappedSlots = 0, worst = 0;
    for (var t = 0; t < trials; t++) {
      var any = false;
      for (var l = 0; l < o.L; l++) {
        var s = 0;
        for (var i = 0; i < o.n; i++) s += w * Math.round((2 * rng() - 1) * T);
        for (var h = 0; h < helpers; h++) s += Math.round(gauss(rng) * sHelper);
        var r = Math.abs(s) / half;
        if (r > worst) worst = r;
        if (s >= half || s < -half) { wrappedSlots++; any = true; }
      }
      if (any) wrappedTrials++;
    }
    return { trials: trials, slots: trials * o.L, wrappedTrials: wrappedTrials, wrappedSlots: wrappedSlots, worstUtilization: worst, perClientClip: T, weight: w, helperSigma: sHelper };
  }

  /* ------------------------------------------------------------ largest-remainder apportionment */

  function fsum(xs) {
    var s = 0, c = 0;
    for (var i = 0; i < xs.length; i++) {
      var x = xs[i], t = s + x;
      if (Math.abs(s) >= Math.abs(x)) c += (s - t) + x; else c += (x - t) + s;
      s = t;
    }
    return s + c;
  }
  function apportion(weights, Salpha) {
    var ints = weights.map(function (w) { return Math.floor(Salpha * w); });
    var rem = weights.map(function (w, i) { return Salpha * w - ints[i]; });
    var sum = fsum(weights); // Python 3.12+ sum() is compensated (Neumaier)
    var K = Math.floor(Salpha * sum) - ints.reduce(function (a, b) { return a + b; }, 0);
    var order = rem.map(function (r, i) { return i; }).sort(function (a, b) { return rem[b] - rem[a]; });
    for (var k = 0; k < Math.min(K, order.length); k++) ints[order[k]] += 1;
    return ints;
  }

  /* ------------------------------------------------------------ binding (PEP) toy */

  // The folded check compares sum_l rho_l * y_l (committed, range-proved values)
  // against sum_l rho_l * x_l (values in the packed ciphertext) with random
  // kappa-bit folding weights. A client that substitutes values passes only if
  // the folded difference vanishes. Here the check runs in the clear on small
  // numbers; the protocol proves the same equality in zero knowledge.
  function foldedCheck(y, x, kappa, rng) {
    var top = Math.pow(2, Math.min(kappa, 30));
    var diff = 0;
    for (var l = 0; l < y.length; l++) {
      var rho = Math.floor(rng() * top);
      diff += rho * (y[l] - x[l]);
    }
    return diff === 0;
  }
  function substitutionTrials(kappa, slotsChanged, trials, seed) {
    var rng = mulberry32(seed || 7);
    var L = 64, pass = 0;
    for (var t = 0; t < trials; t++) {
      var y = [], x = [];
      for (var l = 0; l < L; l++) { var v = Math.floor(rng() * 200) - 100; y.push(v); x.push(v); }
      for (var k = 0; k < slotsChanged; k++) x[k] = y[k] + 1 + Math.floor(rng() * 500);
      if (foldedCheck(y, x, kappa, rng)) pass++;
    }
    return { trials: trials, passed: pass, rate: pass / trials, bound: Math.pow(2, -kappa) };
  }

  /* ------------------------------------------------------------ privacy accounting */

  function lse(xs) {
    var m = -Infinity; xs.forEach(function (x) { if (x > m) m = x; });
    var s = 0; xs.forEach(function (x) { s += Math.exp(x - m); });
    return m + Math.log(s);
  }
  function logComb(n, k) {
    var s = 0;
    for (var i = 1; i <= k; i++) s += Math.log(n - k + i) - Math.log(i);
    return s;
  }
  // Gaussian mechanism, no subsampling (Mironov 2017): alpha / (2 z^2).
  function rdpGaussian(alpha, z) { return alpha / (2 * z * z); }
  // Poisson-subsampled Gaussian, integer alpha (Mironov, Talwar, Zhang 2019).
  function rdpPoisson(q, alpha, z) {
    var t = [];
    for (var i = 0; i <= alpha; i++) t.push(logComb(alpha, i) + i * Math.log(q) + (alpha - i) * Math.log(1 - q) + (i * i - i) / (2 * z * z));
    return lse(t) / (alpha - 1);
  }
  // Sampling without replacement, replace-one adjacency (Wang, Balle, Kasiviswanathan 2019, Thm 9).
  function rdpFixedSize(q, alpha, z) {
    var e2 = 1 / (z * z);
    var t = [0, Math.log(q * q * Math.exp(logComb(alpha, 2)) * Math.min(4 * (Math.exp(e2) - 1), 2 * Math.exp(e2)))];
    for (var j = 3; j <= alpha; j++) t.push(j * Math.log(q) + logComb(alpha, j) + (j - 1) * j / (2 * z * z) + Math.LN2);
    return lse(t) / (alpha - 1);
  }
  // The released prototype's formula (server_ops.py poisson_subsampled_rdp).
  function rdpPrototype(q, alpha, z) {
    var c = 0.5 / (z * z), ex = (alpha - 1) * c;
    if (ex > 50) return q * q * c;
    return Math.log(1 + q * q * (Math.exp(ex) - 1)) / (alpha - 1);
  }
  var ACCOUNTANTS = {
    fixed: rdpFixedSize, poisson: rdpPoisson, prototype: rdpPrototype,
    none: function (q, a, z) { return rdpGaussian(a, z); }
  };
  // Orders 2..32 as in the prototype; classic conversion eps = R*rdp + log(1/delta)/(alpha-1).
  function epsilon(kind, q, z, R, delta, orders) {
    var f = ACCOUNTANTS[kind];
    orders = orders || range(2, 32);
    var best = { eps: Infinity, alpha: null };
    orders.forEach(function (a) {
      var e = R * f(q, a, z) + Math.log(1 / delta) / (a - 1);
      if (e < best.eps) best = { eps: e, alpha: a };
    });
    return best;
  }
  function range(a, b) { var r = []; for (var i = a; i <= b; i++) r.push(i); return r; }

  function sensitivity(C, n) { return 2 * C / n; } // replacement adjacency, alpha_max = 1/n

  /* ------------------------------------------------------------ client payload */

  // d Pedersen commitments (32 bytes each on Ristretto255) plus ceil(d/L) Paillier
  // ciphertexts of 2*|N_pai| bits; the folded PEP adds 2L scalars of 32 bytes.
  function payload(d, o) {
    o = Object.assign({}, PAPER, o || {});
    var commits = d * 32;
    var blocks = Math.ceil(d / o.L);
    var cipherBytes = blocks * (2 * o.Npai / 8);
    var pep = 2 * o.L * 32;
    return { d: d, commits: commits, blocks: blocks, ciphertexts: cipherBytes, pep: pep, total: commits + cipherBytes + pep };
  }

  /* ------------------------------------------------------------ timing */

  // Paper's model AUC = 0.5 + K (1 + rho)^-1/2, and a least-squares K for
  // measured points (rho_i, auc_i).
  function aucModel(K, rho) { return 0.5 + K / Math.sqrt(1 + rho); }
  function fitK(points) {
    var num = 0, den = 0;
    points.forEach(function (p) { var u = 1 / Math.sqrt(1 + p[0]); num += u * (p[1] - 0.5); den += u * u; });
    return num / den;
  }

  /* ------------------------------------------------------------ export */

  var api = {
    mulberry32: mulberry32, gauss: gauss, randBig: randBig,
    powmod: powmod, invmod: invmod, gcd: gcd,
    keygen: keygen, encrypt: encrypt, addCipher: addCipher, partialDecrypt: partialDecrypt,
    combine: combine, centered: centered, lagrangeAtZero: lagrangeAtZero,
    packSlots: packSlots, unpackSlots: unpackSlots, packSigned: packSigned, unpackSigned: unpackSigned, sumPacked: sumPacked,
    PAPER: PAPER, noWrap: noWrap, overflowTrials: overflowTrials, apportion: apportion,
    foldedCheck: foldedCheck, substitutionTrials: substitutionTrials,
    rdpGaussian: rdpGaussian, rdpPoisson: rdpPoisson, rdpFixedSize: rdpFixedSize, rdpPrototype: rdpPrototype,
    epsilon: epsilon, sensitivity: sensitivity, payload: payload, aucModel: aucModel, fitK: fitK
  };
  root.TriSAFE = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof self !== "undefined" ? self : this);
