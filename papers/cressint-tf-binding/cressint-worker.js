/* Background jobs for the CressInt page: rebuild a full E-score table from
   raw probe ranks, and a random-variant stress test of the paper's rule. */
/* global importScripts, CressEngine */
importScripts("cressint-engine.js");

function mulberry(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

self.onmessage = function (ev) {
  var job = ev.data, E = CressEngine, t0 = Date.now();
  try {
    if (job.kind === "rebuild") {
      var p = E.readProbes(job.buf);
      var e = E.escores(p).e;
      self.postMessage({ id: job.id, done: true, e: e.buffer, ms: Date.now() - t0 }, [e.buffer]);
    } else if (job.kind === "flagrate") {
      var tables = job.tables.map(function (b) { return new Float64Array(b); });
      self.postMessage({ id: job.id, done: true, n: job.n, rows: flagRate(E, tables, job.n, job.seed), ms: Date.now() - t0 });
    }
  } catch (err) {
    self.postMessage({ id: job.id, done: true, error: String(err && err.message || err) });
  }
};

function flagRate(E, tables, n, seed) {
  var rnd = mulberry(seed), L = "ACGT";
  var rows = tables.map(function (t) {
    var over = 0; for (var i = 0; i < t.length; i++) if (t[i] > 0.45) over++;
    return { over: over, flag: 0, smallDelta: 0, missed: 0 };
  });
  for (var k = 0; k < n; k++) {
    var s = ""; for (var j = 0; j < 15; j++) s += L[Math.floor(rnd() * 4)];
    var pos = 7, ref = s[pos], alt;
    do { alt = L[Math.floor(rnd() * 4)]; } while (alt === ref);
    for (var ti = 0; ti < tables.length; ti++) {
      var r = E.scoreVariant(tables[ti], s, pos, alt, 0.45);
      if (r.flagged) { rows[ti].flag++; if (r.edelta < 0.1) rows[ti].smallDelta++; }
      else if (r.edelta > 0.25) rows[ti].missed++;
    }
  }
  return rows;
}
if (typeof module !== "undefined") module.exports = { flagRate: flagRate, mulberry: mulberry };
