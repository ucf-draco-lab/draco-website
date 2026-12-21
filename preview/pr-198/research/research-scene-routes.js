/*
 * The drawings that only the copied-model, predicted-schedule, and
 * glitched-clock routes of the scene on /research/ use, and the table that
 * says which drawing each route shows at each layer. They follow the contract
 * set out at the top of research-scene-levels.js, which this file extends.
 *
 * A route follows one part of a vehicle down the stack:
 *   radio     the vehicle obeys forged commands; the cause is a gate no
 *             netlist lists and an oversized transistor
 *   vision    a stranger flies a copy of the group's model; the copy came from
 *             a field sensor whose neural network leaked through its power
 *   schedule  a jammer knows when one vehicle talks; the talk order leaks
 *             through the shuffle that sets it, down to one plain cell
 *   flight    a vehicle rocks once its battery runs low; the clock skips part
 *             of a cycle, and the cause is a part inside the clock generator
 */
(function () {
  "use strict";

  var kit = window.dracoScene;
  if (!kit || !kit.drawings) return;
  var clamp = kit.clamp, random = kit.random, two = kit.two, hexByte = kit.hexByte, arrow = kit.arrow, chain = kit.chain;
  var TAU = Math.PI * 2;

  // a block with its name in its top-left corner
  function block(g, x, y, w, h, tag, lit) {
    g.begin().rect(x, y, w, h).fill("bg", 1).stroke(lit ? "accent" : "primary", 1, lit ? 1.8 : 1.4);
    if (tag) g.text(tag, x + 0.035, y + 0.06, { size: 9, color: lit ? "accent" : "text", align: "left", min: 100 });
  }

  // how many times a log of runs changed from one run to the next
  function changes(log) {
    var n = 0;
    for (var k = 1; k < log.length; k++) if (log[k] !== log[k - 1]) n += 1;
    return n;
  }

  // the name a sensor goes by in the mesh, from its place there
  function sensorName(from) {
    return from >= 8 && from <= 10 ? "S-" + (from - 7) : "";
  }

  // ── Copied model, 04: the neural network inside one field sensor ──────────

  function model() {
    var COLS = [-1.12, -0.56, 0, 0.56, 1.12];
    var SIZES = [4, 6, 6, 5, 3];
    var NAMES = ["INPUT", "HIDDEN 1", "HIDDEN 2", "HIDDEN 3", "OUTPUT"];
    var MID = -0.36, GAP = 0.105; // the rows of neurons
    var BOX_TOP = 0.3, BOX_H = 0.42, BOX_W = 0.4; // the power trace under each layer that computes
    var STAGE = 0.55; // seconds for one layer to compute
    var PERIOD = STAGE * 4 + 0.7; // one inference, then a pause
    var SAMPLES = 44;

    var rand = random(83);
    var clock = 0, at = 0;
    var faulty = -1;
    var weights = [], seen = [], aim = [], traces = [], before = [];

    (function () {
      for (var l = 0; l < 4; l++) {
        weights.push([]);
        for (var j = 0; j < SIZES[l + 1]; j++) {
          weights[l].push([]);
          for (var i = 0; i < SIZES[l]; i++) weights[l][j].push(rand() * 2 - 1);
        }
      }
      SIZES.forEach(function (size) {
        var row = [];
        for (var i = 0; i < size; i++) row.push(0);
        seen.push(row);
        aim.push(row.slice());
      });
    })();

    function nodeY(l, i) {
      return MID + (i - (SIZES[l] - 1) / 2) * GAP;
    }

    // One inference: a new input, the activations it sets off, and the power
    // each layer draws while it computes. An unprotected layer shows a bump for
    // each neuron, as tall as the work that neuron does; a protected one runs
    // a random set of extra neurons with the real ones and draws a steady block.
    function infer() {
      var l, i, j, sum;
      for (i = 0; i < SIZES[0]; i++) aim[0][i] = rand();
      for (l = 0; l < 4; l++) {
        for (j = 0; j < SIZES[l + 1]; j++) {
          sum = 0;
          for (i = 0; i < SIZES[l]; i++) sum += weights[l][j][i] * (aim[l][i] * 2 - 1);
          aim[l + 1][j] = (Math.tanh(sum * 1.4) + 1) / 2;
        }
      }
      before = traces;
      traces = [];
      for (l = 0; l < 4; l++) {
        var size = SIZES[l + 1], trace = [];
        for (var s = 0; s < SAMPLES; s++) {
          var u = (s + 0.5) / SAMPLES, value = 0;
          if (l === faulty) {
            for (j = 0; j < size; j++) {
              var d = (u - (j + 0.5) / size) * size * 3.2;
              value += (0.4 + 0.55 * aim[l + 1][j]) * Math.exp(-d * d);
            }
          } else {
            value = 0.62 * kit.smooth(0, 0.08, u) * (1 - kit.smooth(0.92, 1, u));
          }
          trace.push(clamp(value + (rand() - 0.5) * 0.05, 0, 1));
        }
        traces.push(trace);
      }
    }
    infer();

    function step(dt) {
      clock += dt;
      at += dt;
      if (at >= PERIOD) {
        at -= PERIOD;
        infer();
      }
      var ease = Math.min(1, dt * 7);
      seen.forEach(function (row, l) {
        // a layer shows its new activations once it has computed them
        var done = l === 0 || at >= l * STAGE;
        row.forEach(function (value, i) { row[i] = value + ((done ? aim[l][i] : value) - value) * ease; });
      });
    }

    function draw(g, env) {
      var l, i, j;
      var from = sensorName(env && env.from);
      g.text("MODEL" + (from ? " ON " + from : "") + " · ONE INPUT", -1.42, -0.9, { size: 9, color: "gray", align: "left", min: 100 });

      // every weight as a line, every neuron lit by its activation
      for (l = 0; l < 4; l++) {
        for (j = 0; j < SIZES[l + 1]; j++) {
          for (i = 0; i < SIZES[l]; i++) {
            g.begin().M(COLS[l] + 0.034, nodeY(l, i)).L(COLS[l + 1] - 0.034, nodeY(l + 1, j));
            g.stroke("primary", 0.06 + 0.45 * Math.abs(weights[l][j][i]) * seen[l][i], 1);
          }
        }
      }
      var busy = Math.floor(at / STAGE); // the layer computing now
      for (l = 0; l < 5; l++) {
        var lit = l > 0 && busy === l - 1;
        for (i = 0; i < SIZES[l]; i++) {
          g.begin().circle(COLS[l], nodeY(l, i), 0.034).fill("bg", 1).fill("accent", seen[l][i] * 0.85);
          g.stroke(lit ? "accent" : "primary", 1, lit ? 1.7 : 1.3);
        }
        g.text(NAMES[l], COLS[l], 0.06, { size: 9, color: lit ? "accent" : "gray", min: 100 });
      }

      // the power drawn while each layer computes, as an observer outside the sensor records it
      g.text("POWER", COLS[0], BOX_TOP + BOX_H / 2, { size: 9, color: "gray", min: 100 });
      g.begin();
      arrow(g, COLS[0] + 0.2, BOX_TOP + BOX_H / 2, 1, 0, 0.022);
      g.M(COLS[0] + 0.1, BOX_TOP + BOX_H / 2).L(COLS[0] + 0.2, BOX_TOP + BOX_H / 2);
      g.stroke("gray", 0.8, 1);
      for (l = 0; l < 4; l++) {
        var x0 = COLS[l + 1] - BOX_W / 2, base = BOX_TOP + BOX_H - 0.03;
        g.begin().rect(x0, BOX_TOP, BOX_W, BOX_H).stroke("line", 1, 1);
        var progress = clamp((at - l * STAGE) / STAGE, 0, 1);
        [[before[l], 1 - progress, 0.3], [traces[l], progress, 1]].forEach(function (item) {
          var trace = item[0], upto = item[1];
          if (!trace || upto <= 0) return;
          g.begin();
          var first = item === undefined;
          trace.forEach(function (value, s) {
            var u = (s + 0.5) / SAMPLES;
            if (trace === before[l] ? u < progress : u > upto) return;
            var x = x0 + 0.02 + u * (BOX_W - 0.04), y = base - value * (BOX_H - 0.08);
            if (first) g.L(x, y); else g.M(x, y);
            first = true;
          });
          g.stroke(trace === before[l] ? "primary" : "accent", item[2], 1.3);
        });
      }
    }

    return {
      step: step,
      draw: draw,
      portal: function (env) {
        var l = env && env.found && faulty >= 0 ? faulty : 0;
        return { x: COLS[l + 1], y: MID, s: 0.05, id: l };
      },
      parts: function () {
        var list = [];
        for (var l = 0; l < 4; l++) {
          var size = SIZES[l + 1];
          list.push({
            id: l, x: COLS[l + 1], y: MID, w: 0.24, h: (size - 1) * GAP + 0.14, tag: l < 2 ? "ne" : "nw", lead: 0.1,
            name: NAMES[l + 1],
            reading: l === faulty
              ? "power shows " + size + " bumps for each input, one for each neuron"
              : "power holds level across the layer, so its size stays hidden"
          });
        }
        return list;
      },
      arm: function (pick) {
        faulty = pick ? pick(4) : -1;
        infer();
      },
      fault: function () { return faulty; }
    };
  }

  // ── Copied model, 02: multipliers that compute under a key that changes ───

  function multipliers() {
    var UNITS = [];
    for (var n = 0; n < 6; n++) {
      UNITS.push({ id: n, name: "MUL " + (n + 1), x: -0.95 + (n % 3) * 0.95, y: -0.34 + Math.floor(n / 3) * 0.7 });
    }
    var UW = 0.66, UH = 0.46;
    var RUN = 1.5; // seconds between new keys
    var RUNS = 6; // runs kept for the probes

    var rand = random(89);
    var clock = 0, runClock = 0;
    var faulty = -1;
    var keys = [], logs = [], flash = [], products = [];

    function rekey(first) {
      UNITS.forEach(function (unit, k) {
        if (first || k !== faulty) {
          var next = 1 + Math.floor(rand() * 15);
          if (next === keys[k]) next = (next % 15) + 1;
          keys[k] = next;
          flash[k] = first ? 0 : 1;
        }
        logs[k] = logs[k] || [];
        logs[k].push(keys[k]);
        if (logs[k].length > RUNS) logs[k].shift();
        products[k] = Math.floor(rand() * 256);
      });
    }
    rekey(true);

    function step(dt) {
      clock += dt;
      runClock += dt;
      flash = flash.map(function (value) { return Math.max(0, value - dt * 2); });
      if (runClock >= RUN) {
        runClock -= RUN;
        rekey(false);
      }
    }

    function draw(g) {
      g.text("MULTIPLIERS · A NEW KEY ON EACH RUN", -1.42, -0.9, { size: 9, color: "gray", align: "left", min: 100 });
      var pulse = runClock / RUN;
      UNITS.forEach(function (unit, k) {
        var x = unit.x - UW / 2, y = unit.y - UH / 2;
        // two operands in, a masked product out
        g.begin();
        g.M(x - 0.12, unit.y - 0.08).L(x, unit.y - 0.08).M(x - 0.12, unit.y + 0.1).L(x, unit.y + 0.1);
        g.M(x + UW, unit.y + 0.02).L(x + UW + 0.1, unit.y + 0.02);
        g.stroke("primary", 0.7, 1.2);
        block(g, x, y, UW, UH, unit.name);
        // the operands' marks run in on each run
        g.dot(x - 0.12 + pulse * 0.12, unit.y - 0.08, 2, "accent", 0.85);
        g.dot(x - 0.12 + pulse * 0.12, unit.y + 0.1, 2, "accent", 0.85);
        // the multiplier itself
        var mx = x + 0.2, my = unit.y + 0.04;
        g.begin().circle(mx, my, 0.06).M(mx - 0.035, my - 0.035).L(mx + 0.035, my + 0.035).M(mx + 0.035, my - 0.035).L(mx - 0.035, my + 0.035);
        g.stroke("primary", 0.95, 1.3);
        g.begin().M(x, unit.y - 0.08).L(mx - 0.05, my - 0.03).M(x, unit.y + 0.1).L(mx - 0.05, my + 0.03).M(mx + 0.06, my).L(x + UW, unit.y + 0.02);
        g.stroke("primary", 0.5, 1);
        // the key register: four bits, and a flash when a new key arrives
        var kx = x + 0.34, ky = y + 0.11;
        g.text("KEY", kx, ky - 0.035, { size: 8, color: "gray", align: "left", min: 150, base: "bottom" });
        for (var b = 0; b < 4; b++) {
          g.begin().rect(kx + b * 0.065, ky, 0.05, 0.05);
          if ((keys[k] >> (3 - b)) & 1) g.fill("accent", 0.85); else g.fill("bg", 1).stroke("primary", 0.7, 1);
        }
        if (flash[k] > 0) g.begin().rect(kx - 0.02, ky - 0.02, 0.29, 0.09).stroke("accent", flash[k], 1.5);
        g.begin().M(kx + 0.12, ky + 0.07).L(kx + 0.12, my).L(mx + 0.06, my).stroke("primary", 0.35, 1, [2, 3]);
        g.text(hexByte(products[k]), x + UW - 0.04, unit.y + 0.13, { size: 9, color: "soft", align: "right", min: 130 });
      });
    }

    return {
      step: step,
      draw: draw,
      portal: function (env) {
        // the way down is the multiplier itself: the cells below are its own
        var unit = UNITS[env && env.found && faulty >= 0 ? faulty : 0];
        return { x: unit.x, y: unit.y, s: 0.05, id: unit.id };
      },
      parts: function () {
        return UNITS.map(function (unit, k) {
          var log = logs[k] || [], moved = changes(log);
          return {
            id: unit.id, x: unit.x, y: unit.y, w: UW, h: UH, tag: unit.y < 0 ? "ne" : "se",
            name: unit.name,
            reading: log.length > 1 && !moved
              ? "kept key " + ("000" + keys[k].toString(2)).slice(-4) + " on all of the last " + log.length + " runs"
              : "took a new key on " + moved + " of the last " + Math.max(0, log.length - 1) + " runs"
          };
        });
      },
      arm: function (pick) {
        faulty = pick ? pick(UNITS.length) : -1;
        logs = UNITS.map(function (unit, k) { return [keys[k]]; });
      },
      fault: function () { return faulty; }
    };
  }

  // ── Copied model and predicted schedule, 01: cells that spend the same energy every clock ──

  function cells() {
    var N = 8, CW = 0.26, PITCH = 0.31, X0 = -((N - 1) * PITCH) / 2;
    var TOP = -0.46, BOTTOM = 0.12; // the cells' bodies
    var VDD = -0.62, GND = 0.24; // the rails
    var STRIP_Y = 0.72, STRIP_H = 0.2; // the energy of each of the last clocks
    var TICK = 0.75; // seconds per clock
    var KEEP = 8;

    var rand = random(97);
    var clock = 0, edge = 0;
    var faulty = -1;
    // on "vision" the row is the multipliers' cells; on "schedule", the cells of the state register
    var mode = "vision";
    var out = [], energy = [], rise = 0;

    function reset() {
      out = [];
      energy = [];
      for (var n = 0; n < N; n++) {
        out.push(rand() < 0.5 ? 1 : 0);
        energy.push([]);
      }
    }
    reset();

    function step(dt) {
      clock += dt;
      rise = Math.max(0, rise - dt * 2.4);
      while (clock >= edge * TICK) {
        edge += 1;
        rise = 1;
        for (var n = 0; n < N; n++) {
          var was = out[n];
          out[n] = rand() < 0.5 ? 1 : 0;
          // A dual-rail cell raises exactly one of its two wires each clock, so it
          // spends the same energy whatever its value. A plain cell spends energy
          // only when its one output rises.
          var spent = n === faulty ? (out[n] && !was ? 1 : 0.06) : 0.82 + (rand() - 0.5) * 0.06;
          energy[n].push(spent);
          if (energy[n].length > KEEP) energy[n].shift();
        }
      }
    }

    function draw(g) {
      var n, k;
      var title = mode === "schedule" ? "STATE REGISTER CELLS" : "MULTIPLIER CELLS";
      g.text(title + " · EACH TICK, ONE OF TWO WIRES RISES", -1.42, -0.9, { size: 9, color: "gray", align: "left", min: 100 });
      g.begin().M(X0 - 0.2, VDD).L(-X0 + 0.2, VDD).M(X0 - 0.2, GND).L(-X0 + 0.2, GND).stroke("primary", 1, 1.5);
      g.text("VDD", X0 - 0.24, VDD, { size: 9, color: "soft", align: "right", min: 100 });
      g.text("GND", X0 - 0.24, GND, { size: 9, color: "soft", align: "right", min: 100 });
      for (n = 0; n < N; n++) {
        var x = X0 + n * PITCH, left = x - CW / 2;
        var plain = n === faulty;
        g.begin().M(x, VDD).L(x, TOP).M(x, BOTTOM).L(x, GND).stroke("primary", 0.6, 1.1);
        block(g, left, TOP, CW, BOTTOM - TOP, "C" + (n + 1));
        // the networks that pull each output: two in a dual-rail cell, one in a plain one
        var nets = plain ? [x] : [x - 0.055, x + 0.055];
        nets.forEach(function (px, r) {
          var on = plain ? out[n] : r === 0 ? out[n] : !out[n];
          g.begin().rect(px - 0.035, TOP + 0.13, 0.07, 0.2).stroke("primary", 0.8, 1.1);
          g.begin().M(px, TOP + 0.33).L(px, BOTTOM + 0.12);
          g.stroke(on ? "accent" : "primary", on ? 0.4 + 0.6 * rise : 0.45, on ? 1.4 + rise : 1.1);
          g.text(plain ? "Y" : r === 0 ? "T" : "F", px, BOTTOM + 0.16, { size: 8, color: "gray", min: 150 });
        });
        // the energy the cell spent on each of the last clocks
        var series = energy[n];
        for (k = 0; k < series.length; k++) {
          var bar = series[k] * STRIP_H;
          g.begin().rect(left + 0.02 + k * ((CW - 0.04) / KEEP), STRIP_Y - bar, (CW - 0.04) / KEEP - 0.006, bar).fill("primary", 0.85);
        }
        g.begin().M(left, STRIP_Y).L(left + CW, STRIP_Y).stroke("line", 1, 1);
      }
      g.text("ENERGY PER TICK", X0 - 0.13, STRIP_Y + 0.07, { size: 8.5, color: "gray", align: "left", min: 120 });
    }

    return {
      step: step,
      draw: draw,
      portal: function () { return null; },
      parts: function () {
        var list = [];
        for (var n = 0; n < N; n++) {
          var used = 0;
          energy[n].forEach(function (value) { if (value > 0.5) used += 1; });
          list.push({
            id: n, x: X0 + n * PITCH, y: (TOP + BOTTOM) / 2, w: CW, h: BOTTOM - TOP, tag: n < 4 ? "ne" : "nw",
            name: "C" + (n + 1),
            reading: n === faulty
              ? "one output wire: spent energy on " + used + " of the last " + energy[n].length + " ticks"
              : "two output wires: spent the same energy on each of the last " + energy[n].length + " ticks"
          });
        }
        return list;
      },
      arm: function (pick) {
        faulty = pick ? pick(N) : -1;
        reset();
      },
      fault: function () { return faulty; },
      route: function (id) { mode = id; }
    };
  }

  // ── Predicted schedule, 04: the shuffle that sets the talk order ──────────

  function shuffle() {
    var SLOTS = 11;
    var STEPS = ["SEED", "DRAW", "SCALE", "PICK", "SWAP", "STORE"];
    var SX = -1.15, SGAP = 0.46, SW = 0.3, SY = -0.3, SH = 0.22; // the steps
    var AX = -1.2, AGAP = 0.24, AY = -0.74; // the order being shuffled
    var BASE = 0.8, PER = 0.05, LINE = 4.5; // the leakage test: one unit of t is PER tall
    var SWAP_TIME = 0.32;

    var rand = random(101);
    var clock = 0, swapClock = 0;
    var faulty = -1;
    var list = [], i = SLOTS - 1, j = 0, moving = null;
    var runs = 0, scores = [], live = 0;

    function restart() {
      list = [];
      for (var n = 0; n < SLOTS; n++) list.push(n);
      i = SLOTS - 1;
    }
    restart();
    scores = STEPS.map(function () { return 0.6 + rand(); });

    // one more run through the shuffle is one more trace for the test: the
    // step that leaks pulls further over the line with each run, and the rest wander below it
    function measure() {
      runs += 1;
      scores = scores.map(function (score, n) {
        if (n === faulty) return Math.min(9.6, 2.7 * Math.sqrt(runs) + rand() * 0.5);
        return clamp(score * 0.7 + (0.4 + rand() * 1.4) * 0.3 + (rand() - 0.5) * 0.4, 0.2, 2.4);
      });
    }

    function step(dt) {
      clock += dt;
      swapClock += dt;
      live = Math.floor((swapClock / SWAP_TIME) * STEPS.length) % STEPS.length;
      if (swapClock >= SWAP_TIME) {
        swapClock -= SWAP_TIME;
        if (i <= 0) {
          measure();
          restart();
        }
        j = Math.floor(rand() * (i + 1));
        moving = { a: i, b: j, t: 0 };
        var hold = list[i];
        list[i] = list[j];
        list[j] = hold;
        i -= 1;
      }
      if (moving) moving.t = Math.min(1, moving.t + dt / (SWAP_TIME * 0.8));
    }

    function draw(g) {
      var n;
      g.text("TALK ORDER FOR THE NEXT ROUND", -1.42, -0.9, { size: 9, color: "gray", align: "left", min: 100 });
      // the order, with the pair just swapped moving past each other
      for (n = 0; n < SLOTS; n++) {
        var x = AX + n * AGAP;
        var settled = n > i;
        g.begin().rect(x - 0.09, AY, 0.18, 0.12).fill("bg", 1).stroke(settled ? "primary" : "line", settled ? 0.95 : 1, 1.2);
      }
      for (n = 0; n < SLOTS; n++) {
        var px = AX + n * AGAP, py = AY + 0.06;
        if (moving && moving.t < 1 && (n === moving.a || n === moving.b) && moving.a !== moving.b) {
          var other = n === moving.a ? moving.b : moving.a;
          var u = moving.t, lift = Math.sin(u * Math.PI) * 0.1 * (n === moving.a ? -1 : 1);
          px = AX + other * AGAP + (n - other) * AGAP * u;
          py += lift;
        }
        g.text(String(list[n] + 1), px, py, { size: 10, color: n > i ? "text" : "soft", min: 100 });
      }
      g.begin().M(AX - 0.12, AY + 0.17).L(AX + i * AGAP + 0.09, AY + 0.17).stroke("accent", 0.6, 1.2);
      g.text("STILL TO SHUFFLE", AX - 0.12, AY + 0.21, { size: 8, color: "gray", align: "left", min: 150, base: "top" });

      // the steps of one swap, lit in turn
      g.begin().M(SX - 0.2, SY + SH / 2).L(SX + 5 * SGAP + SW + 0.12, SY + SH / 2).stroke("primary", 0.6, 1.2);
      STEPS.forEach(function (tag, n) {
        var x = SX + n * SGAP;
        block(g, x, SY, SW, SH, null, n === live);
        g.text(tag, x + SW / 2, SY + SH / 2, { size: 9, color: n === live ? "accent" : "text", min: 100 });
        g.begin();
        if (n < STEPS.length - 1) arrow(g, x + SGAP, SY + SH / 2, 1, 0, 0.024);
        g.stroke("primary", 0.6, 1.2);
      });

      // the leakage test: one bar for each step, and the line a bar may not cross
      g.text("LEAK TEST, " + runs + (runs === 1 ? " RUN" : " RUNS"), -1.42, 0.05, { size: 9, color: "gray", align: "left", min: 100 });
      STEPS.forEach(function (tag, n) {
        var x = SX + n * SGAP + SW / 2, tall = Math.min(scores[n], 10) * PER;
        g.begin().rect(x - 0.05, BASE - tall, 0.1, tall).fill("primary", 0.8);
      });
      g.begin().M(-1.4, BASE).L(1.4, BASE).stroke("line", 1, 1);
      g.begin().M(-1.4, BASE - LINE * PER).L(1.4, BASE - LINE * PER).stroke("accent", 0.8, 1.2, [4, 4]);
      g.text("SCORE 4.5", -1.4, BASE - LINE * PER - 0.035, { size: 8.5, color: "accent", align: "left", min: 110 });
    }

    return {
      step: step,
      draw: draw,
      portal: function (env) {
        var n = env && env.found && faulty >= 0 ? faulty : 1;
        return { x: SX + n * SGAP + SW / 2, y: SY + SH / 2, s: 0.055, id: n };
      },
      parts: function () {
        return STEPS.map(function (tag, n) {
          return {
            id: n, x: SX + n * SGAP + SW / 2, y: SY + SH / 2, w: SW + 0.02, h: SH + 0.02, tag: n < 3 ? "ne" : "nw", lead: 0.12,
            name: tag,
            reading: "leak score " + scores[n].toFixed(1) + " after " + runs + (runs === 1 ? " run" : " runs") +
              (scores[n] > LINE ? ", over the 4.5 line" : ", under the 4.5 line")
          };
        });
      },
      arm: function (pick) {
        faulty = pick ? pick(STEPS.length) : -1;
        runs = 0;
        scores = STEPS.map(function () { return 0.6 + rand(); });
      },
      fault: function () { return faulty; }
    };
  }

  // ── Glitched clock, 04: the pitch-hold control loop and its run-time checks ──

  function loop() {
    var BW = 0.36, BH = 0.22;
    var STAGES = [
      { tag: "READ IMU", x: 0.62, y: 0.1 },
      { tag: "ESTIMATE", x: 0.02, y: 0.1 },
      { tag: "PID", x: -0.5, y: -0.46 },
      { tag: "MIX", x: 0.06, y: -0.46 },
      { tag: "COMMAND", x: 0.62, y: -0.46 }
    ];
    var SUM = { x: -0.98, y: -0.46 }, PLANT = { x: 1.2, y: -0.18, w: 0.3, h: 0.56 };
    var PLOT_X0 = -1.3, PLOT_X1 = 1.3, PLOT_Y = 0.62, PLOT_H = 0.26;
    var RATE = 30, KEEP = 160;

    var rand = random(107);
    var clock = 0, sampled = 0;
    var faulty = -1;
    var fails = [0, 0, 0, 0, 0], flash = [0, 0, 0, 0, 0];
    var wait = 3, shake = 0, pitch = [];

    function step(dt) {
      clock += dt;
      flash = flash.map(function (value) { return Math.max(0, value - dt * 1.5); });
      shake = Math.max(0, shake - dt * 0.45);
      wait -= dt;
      if (wait <= 0) {
        // a cycle cut short corrupts one result; that stage's check catches it
        wait = 2.6 + rand() * 1.8;
        if (faulty >= 0) {
          fails[faulty] += 1;
          flash[faulty] = 1;
          shake = 1;
        }
      }
      while (sampled < clock * RATE) {
        sampled += 1;
        var t = sampled / RATE;
        pitch.push(0.04 * Math.sin(t * 0.9) + 0.6 * shake * Math.sin(t * 9) * shake);
      }
      if (pitch.length > KEEP) pitch.splice(0, pitch.length - KEEP);
    }

    function draw(g) {
      var n;
      g.text("KEEP THE NOSE LEVEL · EVERY STEP RUNS A CHECK FROM ITS PROOF", -1.42, -0.9, { size: 9, color: "gray", align: "left", min: 100 });
      // the loop's wires: forward along the top, back along the bottom
      var top = STAGES[2].y, low = STAGES[0].y;
      g.begin();
      g.M(-1.42, top).L(SUM.x - 0.05, top);
      g.M(SUM.x + 0.05, top).L(STAGES[2].x - BW / 2, top);
      g.M(STAGES[2].x + BW / 2, top).L(STAGES[3].x - BW / 2, top);
      g.M(STAGES[3].x + BW / 2, top).L(STAGES[4].x - BW / 2, top);
      g.M(STAGES[4].x + BW / 2, top).L(PLANT.x - PLANT.w / 2, top);
      g.M(PLANT.x - PLANT.w / 2, low).L(STAGES[0].x + BW / 2, low);
      g.M(STAGES[0].x - BW / 2, low).L(STAGES[1].x + BW / 2, low);
      g.M(STAGES[1].x - BW / 2, low).L(SUM.x, low).L(SUM.x, top + 0.05);
      arrow(g, SUM.x - 0.05, top, 1, 0, 0.024);
      arrow(g, STAGES[2].x - BW / 2, top, 1, 0, 0.024);
      arrow(g, STAGES[3].x - BW / 2, top, 1, 0, 0.024);
      arrow(g, STAGES[4].x - BW / 2, top, 1, 0, 0.024);
      arrow(g, PLANT.x - PLANT.w / 2, top, 1, 0, 0.024);
      arrow(g, STAGES[0].x + BW / 2, low, -1, 0, 0.024);
      arrow(g, STAGES[1].x + BW / 2, low, -1, 0, 0.024);
      arrow(g, SUM.x, top + 0.05, 0, -1, 0.024);
      g.stroke("primary", 0.7, 1.2);
      g.text("TARGET", -1.42, top - 0.05, { size: 8.5, color: "gray", align: "left", min: 130, base: "bottom" });
      g.begin().circle(SUM.x, SUM.y, 0.05).M(SUM.x - 0.028, SUM.y).L(SUM.x + 0.028, SUM.y).M(SUM.x, SUM.y - 0.028).L(SUM.x, SUM.y + 0.028);
      g.fill("bg", 1).stroke("primary", 1, 1.3);

      // a value on its way around the loop
      var u = (clock * 0.7) % 1;
      var ring = [[SUM.x, top], [PLANT.x - PLANT.w / 2, top], [PLANT.x - PLANT.w / 2, low], [SUM.x, low], [SUM.x, top]];
      var lengths = [], total = 0;
      for (n = 1; n < ring.length; n++) {
        var d = Math.abs(ring[n][0] - ring[n - 1][0]) + Math.abs(ring[n][1] - ring[n - 1][1]);
        lengths.push(d);
        total += d;
      }
      var left = u * total;
      for (n = 0; n < lengths.length; n++) {
        if (left <= lengths[n]) {
          var f = left / lengths[n];
          g.dot(ring[n][0] + (ring[n + 1][0] - ring[n][0]) * f, ring[n][1] + (ring[n + 1][1] - ring[n][1]) * f, 2.6, "accent", 0.95);
          break;
        }
        left -= lengths[n];
      }

      // the stages, each with the check that watches its output
      STAGES.forEach(function (stage, k) {
        block(g, stage.x - BW / 2, stage.y - BH / 2, BW, BH, null, flash[k] > 0.05);
        g.text(stage.tag, stage.x, stage.y + 0.01, { size: 9, color: flash[k] > 0.05 ? "accent" : "text", min: 100 });
        var cx = stage.x + BW / 2 - 0.005, cy = stage.y - BH / 2 + 0.005, r = 0.032;
        g.begin().M(cx, cy - r).L(cx + r, cy).L(cx, cy + r).L(cx - r, cy).Z();
        g.fill("bg", 1).stroke(flash[k] > 0.05 ? "accent" : "primary", 1, 1.2);
        if (flash[k] > 0.05) {
          g.begin().circle(cx, cy, r + 0.03 + (1 - flash[k]) * 0.06).stroke("accent", flash[k], 1.4);
          g.text("CHECK FAILED", stage.x, stage.y + BH / 2 + 0.05, { size: 8.5, color: "accent", alpha: flash[k], min: 120 });
        }
      });

      // the airframe: what the loop flies
      block(g, PLANT.x - PLANT.w / 2, PLANT.y - PLANT.h / 2, PLANT.w, PLANT.h, null);
      g.text("AIRFRAME", PLANT.x, PLANT.y - PLANT.h / 2 + 0.06, { size: 8.5, color: "text", min: 120 });
      var tilt = (pitch[pitch.length - 1] || 0) * 2.2;
      var c = Math.cos(tilt), s = Math.sin(tilt);
      g.begin().M(PLANT.x - 0.1 * c, PLANT.y + 0.06 - 0.1 * s).L(PLANT.x + 0.1 * c, PLANT.y + 0.06 + 0.1 * s);
      g.circle(PLANT.x - 0.1 * c, PLANT.y + 0.03 - 0.1 * s, 0.025).circle(PLANT.x + 0.1 * c, PLANT.y + 0.03 + 0.1 * s, 0.025);
      g.stroke("primary", 0.95, 1.3);

      // pitch over the last few seconds, against the setpoint
      g.text("NOSE ANGLE", PLOT_X0, PLOT_Y - PLOT_H / 2 - 0.04, { size: 8.5, color: "gray", align: "left", min: 110, base: "bottom" });
      g.begin().M(PLOT_X0, PLOT_Y).L(PLOT_X1, PLOT_Y).stroke("gray", 0.6, 1, [3, 4]);
      g.begin();
      pitch.forEach(function (value, k) {
        var x = PLOT_X1 - (pitch.length - 1 - k) * ((PLOT_X1 - PLOT_X0) / (KEEP - 1));
        var y = PLOT_Y - clamp(value, -1, 1) * PLOT_H * 0.5;
        if (k) g.L(x, y); else g.M(x, y);
      });
      g.stroke("accent", 0.95, 1.4);
    }

    return {
      step: step,
      draw: draw,
      portal: function (env) {
        var k = env && env.found && faulty >= 0 ? faulty : 2;
        return { x: STAGES[k].x, y: STAGES[k].y, s: 0.05, id: k };
      },
      parts: function () {
        return STAGES.map(function (stage, k) {
          return {
            id: k, x: stage.x, y: stage.y, w: BW + 0.02, h: BH + 0.02, tag: stage.y < 0 ? "ne" : "se", lead: 0.1,
            name: stage.tag,
            reading: fails[k]
              ? "its check failed " + fails[k] + (fails[k] === 1 ? " time" : " times")
              : "its check passed every time"
          };
        });
      },
      arm: function (pick) {
        faulty = pick ? pick(STAGES.length) : -1;
        fails = [0, 0, 0, 0, 0];
      },
      fault: function () { return faulty; }
    };
  }

  // ── Glitched clock, 05: the network inside one vehicle ────────────────────

  function bus() {
    var UW = 0.42, UH = 0.3;
    var UNITS = [
      { tag: "FC-1", kind: "fc", x: -1.0, y: -0.52 },
      { tag: "FC-2", kind: "fc", x: -0.4, y: -0.52 },
      { tag: "FC-3", kind: "fc", x: 0.2, y: -0.52 },
      { tag: "RADIO", kind: "radio", x: 0.84, y: -0.52 },
      { tag: "IMU", kind: "imu", x: -1.0, y: 0.38 },
      { tag: "GPS", kind: "gps", x: -0.4, y: 0.38 },
      { tag: "BATTERY", kind: "battery", x: 0.2, y: 0.38 },
      { tag: "MOTORS", kind: "motors", x: 0.84, y: 0.38 }
    ];
    var LINE = -0.03; // the bus: two wires, LINE and LINE + 0.04
    var PERIOD = 0.9; // seconds between status reports
    var KEEP = 8;

    var rand = random(109);
    var clock = 0;
    var faulty = -1;
    var units = UNITS.map(function (unit, k) {
      return { due: 0.2 + k * 0.11, late: [], frames: [], flash: 0 };
    });
    var pulses = [];

    function step(dt) {
      clock += dt;
      pulses.forEach(function (p) { p.t += dt; });
      pulses = pulses.filter(function (p) { return p.t < 0.7; });
      units.forEach(function (unit, k) {
        unit.flash = Math.max(0, unit.flash - dt * 2.5);
        if (clock < unit.due) return;
        // a report is due: it goes out on time, or, from the faulty flight computer, late
        var late = k === faulty ? 0.12 + rand() * 0.26 : rand() * 0.02;
        unit.frames.push({ at: clock + late, late: late });
        unit.due += PERIOD;
      });
      units.forEach(function (unit, k) {
        unit.frames = unit.frames.filter(function (frame) {
          if (clock < frame.at) return true;
          unit.late.push(frame.late);
          if (unit.late.length > KEEP) unit.late.shift();
          unit.flash = 1;
          pulses.push({ x: UNITS[k].x, t: 0 });
          return false;
        });
      });
    }

    function icon(g, unit) {
      var x = unit.x, y = unit.y + 0.04;
      g.begin();
      if (unit.kind === "fc") {
        g.rect(x - 0.06, y - 0.05, 0.12, 0.1);
        for (var p = 0; p < 3; p++) {
          g.M(x - 0.03 + p * 0.03, y - 0.05).L(x - 0.03 + p * 0.03, y - 0.075).M(x - 0.03 + p * 0.03, y + 0.05).L(x - 0.03 + p * 0.03, y + 0.075);
        }
      } else if (unit.kind === "radio") {
        g.M(x, y + 0.07).L(x, y - 0.06).M(x, y - 0.03).L(x - 0.05, y - 0.08).M(x, y - 0.03).L(x + 0.05, y - 0.08);
      } else if (unit.kind === "imu") {
        g.circle(x, y, 0.055).M(x - 0.075, y).L(x + 0.075, y).M(x, y - 0.075).L(x, y + 0.075);
      } else if (unit.kind === "gps") {
        g.M(x - 0.06, y + 0.04).arc(x, y + 0.04, 0.06, Math.PI, 0).M(x, y + 0.04).L(x, y + 0.08).M(x - 0.03, y - 0.05).L(x + 0.03, y - 0.05);
      } else if (unit.kind === "battery") {
        g.rect(x - 0.08, y - 0.035, 0.15, 0.07).rect(x + 0.07, y - 0.015, 0.015, 0.03);
      } else {
        for (var m = 0; m < 4; m++) g.circle(x - 0.09 + m * 0.06, y, 0.022);
      }
      g.stroke("primary", 0.8, 1.1);
    }

    function draw(g, env) {
      var from = env && env.from >= 0 ? "V-" + two(env.from + 1) + " · " : "";
      g.text(from + "THE NETWORK INSIDE ONE VEHICLE", -1.42, -0.9, { size: 9, color: "gray", align: "left", min: 100 });
      // the bus, its two terminators, and a tap to each unit
      g.begin().M(-1.36, LINE).L(1.36, LINE).M(-1.36, LINE + 0.04).L(1.36, LINE + 0.04);
      [-1.36, 1.36].forEach(function (x) { g.M(x, LINE - 0.03).L(x, LINE + 0.07); });
      UNITS.forEach(function (unit) {
        if (unit.y < 0) g.M(unit.x, unit.y + UH / 2).L(unit.x, LINE);
        else g.M(unit.x, LINE + 0.04).L(unit.x, unit.y - UH / 2);
      });
      g.stroke("primary", 0.85, 1.3);
      g.text("BUS", 1.3, LINE + 0.1, { size: 8.5, color: "gray", min: 150 });
      // a report spreads along the bus both ways from its unit
      pulses.forEach(function (p) {
        var reach = p.t * 3.4, fade = 1 - p.t / 0.7;
        [-1, 1].forEach(function (way) {
          var x = p.x + way * reach;
          if (x > -1.36 && x < 1.36) g.begin().rect(x - 0.025, LINE + 0.002, 0.05, 0.036).fill("accent", 0.9 * fade);
        });
      });

      UNITS.forEach(function (unit, k) {
        block(g, unit.x - UW / 2, unit.y - UH / 2, UW, UH, unit.tag);
        icon(g, unit);
        if (units[k].flash > 0) g.begin().rect(unit.x - UW / 2 - 0.015, unit.y - UH / 2 - 0.015, UW + 0.03, UH + 0.03).stroke("accent", units[k].flash * 0.7, 1.2);
        // each report against the moment it was due: on the tick when on time, to the right of it when late
        var sy = unit.y < 0 ? unit.y - UH / 2 - 0.08 : unit.y + UH / 2 + 0.08;
        var x0 = unit.x - 0.18, gap = 0.36 / KEEP;
        g.begin();
        for (var n = 0; n < KEEP; n++) g.M(x0 + n * gap, sy - 0.025).L(x0 + n * gap, sy + 0.025);
        g.stroke("gray", 0.55, 1);
        units[k].late.forEach(function (late, n) {
          var x = x0 + (n + (KEEP - units[k].late.length)) * gap + (late / PERIOD) * gap * 2.4;
          g.begin().rect(x - 0.012, sy - 0.012, 0.024, 0.024).fill("primary", 0.95);
        });
      });
      g.text("REPORTS AGAINST THEIR DUE TIMES", -1.42, 0.86, { size: 8.5, color: "gray", align: "left", min: 130 });
    }

    return {
      step: step,
      draw: draw,
      portal: function (env) {
        var unit = UNITS[env && env.found && faulty >= 0 ? faulty : 0];
        return { x: unit.x, y: unit.y, s: 0.05, id: UNITS.indexOf(unit) };
      },
      parts: function () {
        return UNITS.map(function (unit, k) {
          var log = units[k].late, slow = 0, worst = 0;
          log.forEach(function (late) {
            if (late > 0.05) slow += 1;
            worst = Math.max(worst, late);
          });
          return {
            id: k, x: unit.x, y: unit.y, w: UW, h: UH, tag: unit.y < 0 ? "se" : "ne",
            name: unit.tag,
            reading: slow
              ? slow + " of the last " + log.length + " status reports late, the latest by " + Math.round(worst * 1000) + " milliseconds"
              : "all of the last " + log.length + " status reports on time"
          };
        });
      },
      arm: function (pick) {
        faulty = pick ? pick(3) : -1;
        units.forEach(function (unit) { unit.late = []; unit.frames = []; });
      },
      fault: function () { return faulty; }
    };
  }

  // ── Glitched clock, 01: the clock generator, and a part no schematic lists ──

  function clockgen() {
    var BOXES = [
      { tag: "PFD", name: "compares the clock with a steady reference", x: -1.02, y: -0.39, w: 0.28, h: 0.24 },
      { tag: "CP", name: "nudges the clock faster or slower", x: -0.6, y: -0.39, w: 0.22, h: 0.24 },
      { tag: "DIV", name: "slows a copy of the clock for the comparison", x: 0.12, y: 0.13, w: 0.3, h: 0.22 }
    ];
    var NODE = -0.3; // the loop filter's node, on the wire at y = WIRE
    var WIRE = -0.39;
    var RING = [0.06, 0.32, 0.58]; // the three inverters of the oscillator
    var OUT = 0.82, BUF = 0.98;
    var VDD = -0.75, GND = 0.45;
    // Scope traces under the circuit. They start in from the rails so their names
    // fit on a phone, and the drawing sits high enough that the clock trace
    // stays clear of the layer's name in the stage's lower left corner.
    var TRACE_X0 = -1.12, TRACE_X1 = 1.3, SUPPLY_Y = 0.63, CLK_Y = 0.79;
    var RATE = 40, KEEP = 220;
    // where the unlisted part can hide: each taps the supply and one node of the generator
    var SPOTS = [
      { x: -0.3, y: -0.62, tag: "ne", node: [NODE, WIRE] },
      { x: 0.68, y: 0.24, tag: "se", node: [0.42, 0.24] },
      { x: 0.98, y: -0.6, tag: "nw", node: [OUT + 0.04, WIRE] }
    ];

    var rand = random(113);
    var clock = 0, sampled = 0, phase = 0;
    var faulty = -1;
    var sag = 0, wait = 1.5, cutNext = false;
    var supply = [], out = [];

    function step(dt) {
      clock += dt;
      wait -= dt;
      sag = Math.max(0, sag - dt * 1.8);
      if (wait <= 0) {
        wait = 1.8 + rand() * 1.6;
        sag = 1;
        cutNext = faulty >= 0;
      }
      while (sampled < clock * RATE) {
        sampled += 1;
        phase += 1 / 8;
        var level = phase % 1 < 0.5 ? 1 : 0;
        if (cutNext && phase % 1 < 0.125) {
          // the unlisted part trips on the sag and cuts this cycle short
          level = 2;
          cutNext = false;
        }
        supply.push(1 - 0.35 * sag);
        out.push(level);
      }
      if (supply.length > KEEP) {
        supply.splice(0, supply.length - KEEP);
        out.splice(0, out.length - KEEP);
      }
    }

    function inverter(g, x, y) {
      g.begin().M(x - 0.06, y - 0.06).L(x + 0.05, y).L(x - 0.06, y + 0.06).Z().circle(x + 0.065, y, 0.014);
      g.fill("bg", 1).stroke("primary", 1, 1.3);
    }

    function trace(g, values, y, tall, cut) {
      g.begin();
      values.forEach(function (value, k) {
        var x = TRACE_X1 - (values.length - 1 - k) * ((TRACE_X1 - TRACE_X0) / (KEEP - 1));
        var at = y - Math.min(1, value) * tall;
        if (k) g.L(x, at); else g.M(x, at);
      });
      g.stroke("primary", 0.9, 1.2);
      if (!cut) return;
      values.forEach(function (value, k) {
        if (value < 2) return;
        var x = TRACE_X1 - (values.length - 1 - k) * ((TRACE_X1 - TRACE_X0) / (KEEP - 1));
        g.begin().M(x, y).L(x, y - tall).stroke("accent", 1, 2);
      });
    }

    function draw(g) {
      var n;
      // the rails
      g.begin().M(-1.3, VDD).L(1.3, VDD).M(-1.3, GND).L(1.3, GND).stroke("primary", 1, 1.5);
      g.text("VDD", -1.34, VDD, { size: 9, color: "soft", align: "right", min: 100 });
      g.text("GND", -1.34, GND, { size: 9, color: "soft", align: "right", min: 100 });

      // the reference in, the detector, the pump, the filter, the ring, the buffer, the clock out
      g.begin();
      g.M(-1.3, WIRE).L(BOXES[0].x - BOXES[0].w / 2, WIRE);
      g.M(BOXES[0].x + BOXES[0].w / 2, WIRE).L(BOXES[1].x - BOXES[1].w / 2, WIRE);
      g.M(BOXES[1].x + BOXES[1].w / 2, WIRE).L(RING[0] - 0.06, WIRE);
      g.M(RING[0] + 0.08, WIRE).L(RING[1] - 0.06, WIRE);
      g.M(RING[1] + 0.08, WIRE).L(RING[2] - 0.06, WIRE);
      g.M(RING[2] + 0.08, WIRE).L(BUF - 0.06, WIRE);
      g.M(BUF + 0.08, WIRE).L(1.3, WIRE);
      // the ring closes on itself over the top
      g.M(OUT, WIRE).L(OUT, WIRE - 0.16).L(RING[0] - 0.12, WIRE - 0.16).L(RING[0] - 0.12, WIRE);
      // the loop filter: a resistor and a capacitor from its node to ground
      g.M(NODE, WIRE).L(NODE, -0.15);
      for (n = 0; n < 6; n++) g.L(NODE + (n % 2 ? -0.03 : 0.03), -0.13 + n * 0.03);
      g.L(NODE, 0.05).L(NODE, 0.15).M(NODE - 0.06, 0.15).L(NODE + 0.06, 0.15).M(NODE - 0.06, 0.19).L(NODE + 0.06, 0.19).M(NODE, 0.19).L(NODE, GND);
      // the divider feeds the oscillator's output back to the detector
      g.M(OUT, WIRE).L(OUT, 0.24).L(BOXES[2].x + BOXES[2].w / 2, 0.24);
      g.M(BOXES[2].x - BOXES[2].w / 2, 0.24).L(BOXES[0].x, 0.24).L(BOXES[0].x, WIRE + BOXES[0].h / 2);
      // the supply to each block
      BOXES.forEach(function (box) {
        if (box.y < 0) g.M(box.x, VDD).L(box.x, box.y - box.h / 2);
      });
      RING.forEach(function (x) { g.M(x - 0.01, VDD).L(x - 0.01, WIRE - 0.05); });
      g.stroke("primary", 0.75, 1.2);
      arrow(g, BOXES[0].x, WIRE + BOXES[0].h / 2, 0, -1, 0.024);
      g.stroke("primary", 0.75, 1.2);
      [[NODE, WIRE], [OUT, WIRE]].forEach(function (dot) { g.dot(dot[0], dot[1], 2.4, "primary", 0.9); });

      BOXES.forEach(function (box) { block(g, box.x - box.w / 2, box.y - box.h / 2, box.w, box.h, null); });
      BOXES.forEach(function (box) { g.text(box.tag, box.x, box.y + 0.005, { size: 9, color: "text", min: 100 }); });
      RING.forEach(function (x) { inverter(g, x, WIRE); });
      inverter(g, BUF, WIRE);
      g.text("REF", -1.3, WIRE - 0.05, { size: 8.5, color: "gray", align: "left", min: 120, base: "bottom" });
      g.text("CLK OUT", 1.3, WIRE - 0.05, { size: 8.5, color: "gray", align: "right", min: 120, base: "bottom" });
      g.text("OSCILLATOR", RING[1], WIRE - 0.21, { size: 8.5, color: "gray", min: 120, base: "bottom" });
      g.text("R", NODE + 0.07, -0.05, { size: 8.5, color: "soft", align: "left", min: 120 });
      g.text("C", NODE + 0.09, 0.17, { size: 8.5, color: "soft", align: "left", min: 120 });

      if (faulty >= 0) {
        // the part no schematic lists: it watches the supply and pulls one node of the generator
        var spot = SPOTS[faulty];
        g.begin().M(spot.x, VDD).L(spot.x, spot.y - 0.05).M(spot.x, spot.y + 0.05).L(spot.node[0], spot.node[1]);
        g.stroke(sag > 0.4 ? "accent" : "primary", 0.9, 1.3);
        g.begin().rect(spot.x - 0.05, spot.y - 0.05, 0.1, 0.1).fill("bg", 1).stroke("primary", 1, 1.4);
        g.begin().M(spot.x - 0.03, spot.y + 0.02).L(spot.x, spot.y - 0.03).L(spot.x + 0.03, spot.y + 0.02).stroke("primary", 1, 1.2);
      }

      // what a scope on the supply and on the clock out shows
      g.text("SUPPLY", TRACE_X0 - 0.03, SUPPLY_Y - 0.04, { size: 8.5, color: "gray", align: "right", min: 120 });
      g.text("CLOCK", TRACE_X0 - 0.03, CLK_Y - 0.03, { size: 8.5, color: "gray", align: "right", min: 120 });
      trace(g, supply, SUPPLY_Y, 0.09, false);
      trace(g, out, CLK_Y, 0.06, true);
    }

    return {
      step: step,
      draw: draw,
      portal: function () { return null; },
      parts: function () {
        var list = BOXES.map(function (box, k) {
          return { id: k, x: box.x, y: box.y, w: box.w + 0.02, h: box.h + 0.02, tag: "ne", name: box.tag, reading: box.name + ", on the diagram" };
        });
        list.push({ id: 3, x: RING[1] + 0.01, y: WIRE, w: 0.7, h: 0.16, tag: "ne", name: "OSC", reading: "three switches in a loop that make the clock's beat, on the diagram" });
        list.push({ id: 4, x: BUF + 0.01, y: WIRE, w: 0.16, h: 0.16, tag: "se", name: "BUF", reading: "sends the clock out to the chip, on the diagram" });
        list.push({ id: 5, x: NODE, y: 0.02, w: 0.14, h: 0.36, tag: "e", name: "R and C", reading: "smooth the nudges, on the diagram" });
        if (faulty >= 0) {
          var spot = SPOTS[faulty];
          list.push({
            id: 9, x: spot.x, y: spot.y, w: 0.14, h: 0.14, tag: spot.tag,
            name: "No name", reading: "missing from the diagram; when the power dips, it cuts the next tick short"
          });
        }
        return list;
      },
      arm: function (pick) { faulty = pick ? pick(SPOTS.length) : -1; },
      fault: function () { return faulty >= 0 ? 9 : -1; }
    };
  }

  kit.drawings.model = model;
  kit.drawings.multipliers = multipliers;
  kit.drawings.cells = cells;
  kit.drawings.shuffle = shuffle;
  kit.drawings.loop = loop;
  kit.drawings.bus = bus;
  kit.drawings.clock = clockgen;

  // the drawing each route shows at each layer; a layer a route leaves out shows the drawing of the same name
  kit.routes = {
    radio: {},
    vision: { algorithms: "model", logic: "multipliers", silicon: "cells" },
    schedule: { algorithms: "shuffle", silicon: "cells" },
    flight: { networks: "bus", algorithms: "loop", silicon: "clock" }
  };
})();
