/*
 * The drawings of the scene on /research/ (markup in
 * _includes/research-scene.html): one for each layer of the stack, from a swarm
 * in flight down to the transistors of one gate. Each drawing is a small
 * simulation of its own. research-scene.js owns the stage and calls them.
 *
 * A drawing works in a box three units wide and two tall, centered on (0, 0),
 * with y running down. The pen it is handed turns those units into pixels, so
 * the same code draws a layer at rest and in the middle of a zoom. A wide stage
 * shows a little more than the box on each side.
 *
 * Every drawing has the same functions:
 *   step(dt, env)   move the simulation on by dt seconds
 *   draw(pen, env)  draw it
 *   portal(env)     where the next layer down sits inside this one: x, y, s
 *                   (the size of that layer's box in this one's units), and
 *                   id, the part it sits in
 *   parts()         the parts a visitor can probe during a fault trace: id,
 *                   x, y, a size (r, or w and h, in units), a name, and a
 *                   reading taken from the simulation. tag says which way the
 *                   part's label leaves its frame (ne, se, sw, nw, e, or w),
 *                   and lead how long the label's leader is.
 *   arm(pick)       plant the fault in one part (pick(n) returns a whole number
 *                   below n); arm() with no argument removes it
 *   fault()         the id of the part that carries the fault, or -1
 * A drawing may also have
 *   press(point)    a click or a tap on the stage, at x and y in units; it
 *                   returns true if the drawing acted on it
 *   route(id)       switch to the story of one route down the stack (radio,
 *                   vision, schedule, or flight); a drawing that serves more
 *                   than one route keeps one simulation and changes what it
 *                   shows and what goes wrong in it
 *   doors()         ways across to another route from this layer: route, x, y,
 *                   w, h, and a tag and lead for the label, as in parts(). A
 *                   door marked drawn is one the drawing draws itself (the
 *                   stage only lays a button over it), and a door may lead
 *                   along the route in view, which takes the visitor down
 * portal(env) may also carry w and h, the size of the frame drawn around the
 * way down when no part holds it, and tag and lead for its label.
 * env carries whether a fault trace is on (hunt), whether it has found its
 * part at this layer (found), from, the id of the part of the layer above
 * that this layer sits in, and hot, the route of the door under the pointer
 * or with the focus.
 */
(function () {
  "use strict";

  var TAU = Math.PI * 2;

  function clamp(x, lo, hi) {
    return x < lo ? lo : x > hi ? hi : x;
  }

  function smooth(a, b, x) {
    var t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // a small seeded generator, so each drawing starts the same way on every visit
  function random(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function two(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function hexByte(n) {
    return (n < 16 ? "0" : "") + n.toString(16).toUpperCase();
  }

  // an arrowhead at (x, y) pointing along (dx, dy)
  function arrow(g, x, y, dx, dy, size) {
    var s = size || 0.028;
    g.M(x - dx * s - dy * s * 0.6, y - dy * s + dx * s * 0.6).L(x, y).L(x - dx * s + dy * s * 0.6, y - dy * s - dx * s * 0.6);
  }

  // a chain of points as one line
  function chain(g, points) {
    g.M(points[0][0], points[0][1]);
    for (var i = 1; i < points.length; i++) g.L(points[i][0], points[i][1]);
  }

  // ── 06 Swarms: vehicles in formation over a ground grid, in perspective ─────

  function swarms() {
    var FOCAL = 2.6; // lens
    var DIST = 6.7; // from the camera to the point it looks at
    var PITCH = 0.55; // how far the camera looks down, in radians
    var EYE = 0.9; // height of the point the camera looks at
    var NEAR = 1.2; // nothing closer to the camera than this is drawn
    var FIELD = 15; // radius of the ground that is drawn
    var RINGS = [2.2, 4.3, 6.4]; // range rings on the ground
    var ARM = 0.2; // hub to motor, along each axis
    var ROTOR = 0.13; // rotor radius
    var SPAN = 0.66; // width of one vehicle, rotor tip to rotor tip
    var METERS = 0.8; // that width in meters (a mid-size quadcopter), for the probe's readings
    var HUB = [0.055, 0.03, 0.09];
    var MOTORS = [[ARM, ARM], [-ARM, ARM], [-ARM, -ARM], [ARM, -ARM]];
    // places in the formation: across, and ahead (the leader flies at the far point)
    var SLOTS = [
      [0, 1.2], [-0.9, 0.5], [0.9, 0.5], [-1.8, -0.2], [0, -0.1], [1.8, -0.2],
      [-2.7, -0.9], [-0.9, -0.8], [0.9, -0.8], [2.7, -0.9], [0, -1.5]
    ];
    var REACH = 1.25; // two vehicles this close in the formation share a radio link
    var LIFT = [0.12, 0, 0.06, -0.08, 0.16, -0.04, 0.1, -0.1, 0.02, 0.14, -0.06];
    // the charge left in each battery at the start (the flight-control route shows them)
    var CHARGE = [0.82, 0.47, 0.66, 0.38, 0.91, 0.58, 0.44, 0.73, 0.52, 0.86, 0.41];

    var cosP = Math.cos(PITCH), sinP = Math.sin(PITCH), tanP = sinP / cosP;
    var cosY = 1, sinY = 0;
    var qx = 0, qy = 0, qs = 0, qd = 0; // the point last projected: x, y, scale, depth
    var rand = random(7);
    var clock = 0;
    var faulty = -1;
    // The route decides what the fault does: on "radio" the vehicle obeys forged
    // commands and leaves the formation, on "vision" it keeps its place but never
    // transmits, on "schedule" a jammer cuts each exchange it starts, and on
    // "flight" it rocks from side to side once its battery falls below half.
    var mode = "radio";
    var anchor = { x: 0, z: 0, vx: 0, vz: 0, turn: 0 };
    // where the group is headed; "set" once a visitor has sent it somewhere, and "age" since then
    var way = { x: 0, z: 0, set: false, age: 0 };
    var REACH_X = 1.7, NEAR_Z = -1.1, FAR_Z = 2.3; // the ground a visitor can send the group to
    var drones = SLOTS.map(function (slot, i) {
      return {
        i: i, sx: slot[0], sz: slot[1], lift: 1 + LIFT[i], phase: rand() * TAU,
        x: slot[0], y: 1 + LIFT[i], z: slot[1], vx: 0, vz: 0, ax: 0, az: 0, turn: 0, off: 0,
        slotX: slot[0], slotZ: slot[1], px: 0, py: 0, ps: 0.4, pd: DIST,
        charge: CHARGE[i], rock: 0, swing: 0, sent: 0, heard: 0, cut: 0
      };
    });
    // radio links join neighbors in the formation
    var links = [];
    drones.forEach(function (a) {
      drones.forEach(function (b) {
        var dx = a.sx - b.sx, dz = a.sz - b.sz;
        if (a.i < b.i && Math.sqrt(dx * dx + dz * dz) < REACH) links.push([a.i, b.i]);
      });
    });
    var packets = [];
    var nextPacket = 0;

    // The detail: V-01 again, seen from above in a frame of its own at the top
    // right of the drawing, with a row for each route down the stack. Each row
    // names one part of the vehicle: its camera (vision), the flight controller
    // that drives its rotors (flight), the flight computer that sets when it
    // talks (schedule), and its radio's antenna (radio). A row is the way to
    // follow that part down the stack, and the row of the route in view is lit.
    // Where a column of rows would reach down into the formation (a phone, a
    // tablet, a small laptop), the rows stand side by side in a strip instead,
    // without the vehicle.
    // "at" is where the part sits along the vehicle, from its nose (-1) to its tail (1).
    var ROWS = [
      { route: "vision", name: "VISION", at: -0.95 },
      { route: "flight", name: "FLIGHT CONTROL", short: "FLIGHT", at: -0.3 },
      { route: "schedule", name: "SCHEDULE", at: 0.3 },
      { route: "radio", name: "RADIO", at: 0.95 }
    ];
    var detail = null; // the detail as last drawn at rest: its frame and rows, in units

    // The detail's frame, rows, and vehicle at k pixels to a unit. Its sizes
    // are set in pixels, so a row stays one tap tall on a small screen. Its
    // foot stays above the highest the lead vehicle's name climbs, about half
    // a unit above the middle of the drawing.
    function detailAt(k) {
      var small = k < 190;
      var size = small ? 8 : 9;
      var chars = 0;
      ROWS.forEach(function (row) { chars = Math.max(chars, (small && row.short ? row.short : row.name).length); });
      var rowH = Math.max(0.07, 24 / k), head = (small ? 18 : 24) / k, foot = 8 / k;
      var w = 0.96, h = head + rowH * ROWS.length + foot;
      var x1 = 1.46, y0 = -0.96, x0 = x1 - w;
      if (y0 + h > -0.52) return stripAt(k, small);
      var tagW = (chars * size * 0.6 + 18) / k; // monospaced: each character is 0.6 of the type size
      var room = w - tagW - 0.03;
      var s = Math.max(0.06, Math.min(room / 2.9, (rowH * ROWS.length) / 2.7, 0.16));
      return {
        small: small, size: size, x0: x0, y0: y0, x1: x1, y1: y0 + h, w: w, h: h, rowH: rowH, head: head,
        tagW: tagW, s: s, vx: x0 + tagW + 0.03 + room / 2, vy: y0 + head + (rowH * ROWS.length) / 2
      };
    }

    // The rows side by side: a tab for each part, each one tap tall and as
    // wide as its name, the whole strip set against the right of the drawing.
    function stripAt(k, small) {
      var size = small ? 8 : 9, tabH = 26 / k, head = 16 / k, foot = 5 / k;
      var widths = function (short) {
        return ROWS.map(function (row) {
          // room for the name, and for the check that follows it once the route is traced
          return ((short && row.short ? row.short : row.name).length * size * 0.6 + 34) / k;
        });
      };
      var tabs = widths(false), sum = function (list) { return list.reduce(function (a, b) { return a + b; }, 0); };
      var short = sum(tabs) > 2.8;
      if (short) tabs = widths(true);
      var w = sum(tabs), x1 = 1.46, y0 = -0.96, x0 = x1 - w, edges = [x0];
      tabs.forEach(function (tab) { edges.push(edges[edges.length - 1] + tab); });
      return {
        strip: true, small: small, short: short, size: size, x0: x0, y0: y0, x1: x1, y1: y0 + head + tabH + foot,
        w: w, h: head + tabH + foot, head: head, rowH: tabH, edges: edges
      };
    }

    function rowY(box, i) {
      return box.strip ? box.y0 + box.head + box.rowH / 2 : box.y0 + box.head + box.rowH * (i + 0.5);
    }

    // the middle of a row across: the detail's middle in a column, or the tab's in a strip
    function rowX(box, i) {
      return box.strip ? (box.edges[i] + box.edges[i + 1]) / 2 : box.x0 + box.w / 2;
    }

    // V-01 from above, its nose up: four rotors, the body, and the four parts of the rows
    function plan(g, box, lit) {
      var s = box.s, vx = box.vx, vy = box.vy, m, a;
      var on = function (route) { return lit === route ? "accent" : "primary"; };
      // rotors, each with one blade turning, and the arms out to them
      g.begin();
      for (m = 0; m < 4; m++) {
        var rx = vx + (m % 2 ? 0.8 : -0.8) * s, ry = vy + (m < 2 ? -0.7 : 0.7) * s;
        g.circle(rx, ry, 0.42 * s);
        a = clock * 9 * (m % 3 ? 1 : -1) + m;
        g.M(rx + Math.cos(a) * 0.36 * s, ry + Math.sin(a) * 0.36 * s).L(rx - Math.cos(a) * 0.36 * s, ry - Math.sin(a) * 0.36 * s);
        g.M(vx + (m % 2 ? 0.2 : -0.2) * s, vy + (m < 2 ? -0.45 : 0.45) * s).L(rx, ry);
      }
      g.stroke(on("flight"), lit === "flight" ? 1 : 0.75, 1);
      g.begin().round(vx - 0.22 * s, vy - 0.8 * s, 0.44 * s, 1.6 * s, 0.12 * s).stroke("primary", 0.9, 1.2);
      // the camera at the nose, and the view it takes ahead
      g.begin().circle(vx, vy - 0.95 * s, 0.1 * s)
        .M(vx - 0.06 * s, vy - 1.03 * s).L(vx - 0.34 * s, vy - 1.38 * s)
        .M(vx + 0.06 * s, vy - 1.03 * s).L(vx + 0.34 * s, vy - 1.38 * s)
        .stroke(on("vision"), lit === "vision" ? 1 : 0.8, 1.1);
      // the flight controller: a gyroscope's ring and cross
      g.begin().circle(vx, vy - 0.3 * s, 0.13 * s)
        .M(vx - 0.13 * s, vy - 0.3 * s).L(vx + 0.13 * s, vy - 0.3 * s)
        .M(vx, vy - 0.43 * s).L(vx, vy - 0.17 * s)
        .stroke(on("flight"), lit === "flight" ? 1 : 0.8, 1.1);
      // the flight computer: a chip with its pins
      g.begin().rect(vx - 0.13 * s, vy + 0.17 * s, 0.26 * s, 0.26 * s);
      for (m = 0; m < 3; m++) {
        var py = vy + (0.22 + m * 0.08) * s;
        g.M(vx - 0.13 * s, py).L(vx - 0.2 * s, py).M(vx + 0.13 * s, py).L(vx + 0.2 * s, py);
      }
      g.stroke(on("schedule"), lit === "schedule" ? 1 : 0.8, 1.1);
      // the radio's antenna at the tail, and the waves it sends
      g.begin().M(vx, vy + 0.8 * s).L(vx, vy + 0.95 * s)
        .arc(vx, vy + 0.95 * s, 0.16 * s, Math.PI / 2 - 0.7, Math.PI / 2 + 0.7)
        .M(vx + Math.cos(Math.PI / 2 - 0.7) * 0.28 * s, vy + 0.95 * s + Math.sin(Math.PI / 2 - 0.7) * 0.28 * s)
        .arc(vx, vy + 0.95 * s, 0.28 * s, Math.PI / 2 - 0.7, Math.PI / 2 + 0.7)
        .stroke(on("radio"), lit === "radio" ? 1 : 0.8, 1.1);
      g.dot(vx, vy + 0.95 * s, 1.6, on("radio"), 1);
    }

    // The detail and its rows, laid out at k pixels to a unit, the drawing's
    // scale at rest, so a zoom carries the detail off with the rest of the
    // drawing. hot names the row under the pointer, or with the focus, and
    // a check follows the name of each route traced to the bottom (done).
    function drawDetail(g, hot, k, done) {
      var box = detail = detailAt(k);
      var x0 = box.x0, y0 = box.y0, w = box.w, h = box.h, tick = 10 / k;
      // a line from the detail back to the vehicle it shows
      var lead = drones[0];
      if (box.strip) {
        // straight down from the strip, from above the vehicle where the strip reaches that far
        var foot = Math.max(x0 + 8 / k, Math.min(box.x1 - 8 / k, lead.px));
        if (lead.py > box.y1 + 0.04) g.begin().M(foot, box.y1).L(lead.px, lead.py - 0.06).stroke("gray", 0.5, 1, [3, 4]);
      } else if (lead.px < x0 - 0.04 || lead.py > box.y1 + 0.04) {
        g.begin().M(x0 - 2 / k, y0 + box.head + box.rowH * 0.5).L(lead.px + 0.05, lead.py - 0.02).stroke("gray", 0.5, 1, [3, 4]);
      }
      g.begin().rect(x0, y0, w, h).fill("bg", 0.88);
      g.begin()
        .M(x0, y0 + tick).L(x0, y0).L(x0 + tick, y0)
        .M(x0 + w - tick, y0).L(x0 + w, y0).L(x0 + w, y0 + tick)
        .M(x0 + w, y0 + h - tick).L(x0 + w, y0 + h).L(x0 + w - tick, y0 + h)
        .M(x0 + tick, y0 + h).L(x0, y0 + h).L(x0, y0 + h - tick)
        .stroke("soft", 0.8, 1.2);
      g.text(box.small ? "V-01 · FOLLOW A PART" : "V-01 · SELECT A PART TO FOLLOW IT DOWN", x0 + 8 / k, y0 + box.head * 0.55, {
        size: box.small ? 7.5 : 8.5, color: "soft", align: "left"
      });
      if (box.strip) {
        drawTabs(g, box, hot, k, done);
        return;
      }
      ROWS.forEach(function (row, i) {
        var y = rowY(box, i), lit = row.route === mode, pointed = row.route === hot;
        if (pointed) g.begin().rect(x0 + 1 / k, y - box.rowH / 2, w - 2 / k, box.rowH).fill("accent", 0.1);
        if (lit) g.begin().M(x0 + 2 / k, y - box.rowH * 0.34).L(x0 + 2 / k, y + box.rowH * 0.34).stroke("accent", 1, 2.2);
        var name = box.small && row.short ? row.short : row.name;
        g.text(name, x0 + 10 / k, y, { size: box.size, color: lit || pointed ? "accent" : "soft", align: "left" });
        var from = x0 + (10 + name.length * box.size * 0.6 + 6) / k;
        if (done[row.route]) {
          g.begin().M(from, y).L(from + 3 / k, y + 3 / k).L(from + 8 / k, y - 4 / k).stroke(lit || pointed ? "accent" : "soft", 1, 1.4);
          from += 12 / k;
        }
        // the leader from the name to its part
        var px = box.vx, py = box.vy + row.at * box.s;
        g.begin().M(from, y).L(px - 0.3 * box.s, y).L(px - 0.05 * box.s, py)
          .stroke(lit || pointed ? "accent" : "gray", lit || pointed ? 0.95 : 0.55, 1, lit || pointed ? null : [2, 3]);
      });
      plan(g, box, hot || mode);
    }

    // the strip's tabs: the route in view underlined, the one under the pointer filled
    function drawTabs(g, box, hot, k, done) {
      var top = box.y0 + box.head, bottom = top + box.rowH;
      ROWS.forEach(function (row, i) {
        var left = box.edges[i], right = box.edges[i + 1], lit = row.route === mode, pointed = row.route === hot;
        if (pointed) g.begin().rect(left + 1 / k, top, right - left - 2 / k, box.rowH).fill("accent", 0.12);
        if (i) g.begin().M(left, top + 5 / k).L(left, bottom - 5 / k).stroke("line", 1, 1);
        if (lit) g.begin().M(left + 6 / k, bottom - 1.5 / k).L(right - 6 / k, bottom - 1.5 / k).stroke("accent", 1, 2.2);
        var name = box.short && row.short ? row.short : row.name;
        var x = left + 10 / k, y = top + box.rowH / 2;
        g.text(name, x, y, { size: box.size, color: lit || pointed ? "accent" : "soft", align: "left" });
        if (done[row.route]) {
          var from = x + (name.length * box.size * 0.6 + 6) / k;
          g.begin().M(from, y).L(from + 3 / k, y + 3 / k).L(from + 8 / k, y - 4 / k).stroke(lit || pointed ? "accent" : "soft", 1, 1.4);
        }
      });
    }

    function project(X, Y, Z) {
      var y = Y - EYE;
      var cx = X * cosY - Z * sinY;
      var cz = X * sinY + Z * cosY;
      qd = -y * sinP + cz * cosP + DIST;
      qs = FOCAL / qd;
      qx = cx * qs;
      qy = -(y * cosP + cz * sinP) * qs;
    }

    // a line on the ground, cut off where it would pass behind the camera
    function onGround(g, x0, z0, x1, z1) {
      var d0 = EYE * sinP + (x0 * sinY + z0 * cosY) * cosP + DIST;
      var d1 = EYE * sinP + (x1 * sinY + z1 * cosY) * cosP + DIST;
      var t;
      if (d0 < NEAR && d1 < NEAR) return;
      if (d0 < NEAR) {
        t = (NEAR - d0) / (d1 - d0);
        x0 += (x1 - x0) * t;
        z0 += (z1 - z0) * t;
      } else if (d1 < NEAR) {
        t = (NEAR - d1) / (d0 - d1);
        x1 += (x0 - x1) * t;
        z1 += (z0 - z1) * t;
      }
      project(x0, 0, z0);
      g.M(qx, qy);
      project(x1, 0, z1);
      g.L(qx, qy);
    }

    // the point on the ground under a point of the box, or null above the horizon
    function ground(x, y) {
      var slope = y / FOCAL + tanP;
      if (slope < 0.06) return null;
      var depth = (DIST * tanP + EYE / cosP) / slope;
      var cz = (depth - DIST - EYE * sinP) / cosP;
      var cx = (x * depth) / FOCAL;
      return { x: cx * cosY + cz * sinY, z: -cx * sinY + cz * cosY };
    }

    function place() {
      var yaw = 0.32 * Math.sin(clock * 0.11);
      cosY = Math.cos(yaw);
      sinY = Math.sin(yaw);
      drones.forEach(function (d) {
        project(d.x, d.y, d.z);
        d.px = qx; d.py = qy; d.ps = qs; d.pd = qd;
      });
    }

    // A click on the ground sends the group there, and it holds that spot until
    // the next click. A spot past the edge of the field stops at the edge.
    function press(point) {
      var hit = ground(point.x, point.y);
      if (!hit) return false;
      way.x = clamp(hit.x, -REACH_X, REACH_X);
      way.z = clamp(hit.z, NEAR_Z, FAR_Z);
      way.set = true;
      way.age = 0;
      return true;
    }

    function step(dt) {
      clock += dt;
      if (way.set) {
        way.age += dt;
      } else {
        // until a visitor sends it somewhere, the group flies a slow oval
        way.x = 0.8 * Math.sin(clock * 0.21);
        way.z = 0.3 + 0.6 * Math.cos(clock * 0.21);
      }

      // the formation's anchor heads for the waypoint and turns to face its course
      anchor.vx += ((way.x - anchor.x) * 2.4 - anchor.vx * 2.8) * dt;
      anchor.vz += ((way.z - anchor.z) * 2.4 - anchor.vz * 2.8) * dt;
      anchor.x += anchor.vx * dt;
      anchor.z += anchor.vz * dt;
      var speed = Math.sqrt(anchor.vx * anchor.vx + anchor.vz * anchor.vz);
      if (speed > 0.1) {
        var want = Math.atan2(anchor.vx, anchor.vz);
        var diff = Math.atan2(Math.sin(want - anchor.turn), Math.cos(want - anchor.turn));
        anchor.turn += clamp(diff, -1, 1) * Math.min(1, speed) * 1.4 * dt;
      }

      var cosT = Math.cos(anchor.turn), sinT = Math.sin(anchor.turn);
      drones.forEach(function (d) {
        var slotX = anchor.x + d.sx * cosT + d.sz * sinT;
        var slotZ = anchor.z - d.sx * sinT + d.sz * cosT;
        // a vehicle matches the speed of its place in the formation, so it holds that place on the move
        var paceX = dt > 0 ? (slotX - d.slotX) / dt : 0, paceZ = dt > 0 ? (slotZ - d.slotZ) / dt : 0;
        var toX = slotX, toZ = slotZ, stiff = 36, damp = 12;
        d.slotX = slotX;
        d.slotZ = slotZ;
        if (d.i === faulty && mode === "radio") {
          // the vehicle with the fault answers to no one: it flies a course of its own
          toX = 2.2 * Math.sin(clock * 0.17 + d.phase);
          toZ = 0.3 + 1.4 * Math.cos(clock * 0.13 + d.phase * 1.7);
          paceX = paceZ = 0;
          stiff = 1.3;
          damp = 1.7;
        }
        d.ax = (toX - d.x) * stiff - (d.vx - paceX) * damp;
        d.az = (toZ - d.z) * stiff - (d.vz - paceZ) * damp;
        d.vx += d.ax * dt;
        d.vz += d.az * dt;
        d.x += d.vx * dt;
        d.z += d.vz * dt;
        d.y = d.lift + 0.04 * Math.sin(clock * 1.3 + d.phase);
        d.off = Math.sqrt((d.x - slotX) * (d.x - slotX) + (d.z - slotZ) * (d.z - slotZ)) / SPAN;
        if (d.i === faulty && mode === "radio") {
          var own = Math.atan2(d.vx, d.vz);
          d.turn += Math.atan2(Math.sin(own - d.turn), Math.cos(own - d.turn)) * Math.min(1, dt * 2);
        } else {
          d.turn = anchor.turn;
        }
        // batteries run down slowly; the vehicle with the fault on the flight-control
        // route rocks from side to side while its own runs below half
        d.charge = Math.max(0.2, d.charge - dt * 0.0004);
        var rocking = mode === "flight" && d.i === faulty && d.charge < 0.5;
        d.rock = rocking ? Math.min(1, d.rock + dt * 2) : Math.max(0, d.rock - dt * 2);
        d.swing = 0.17 * d.rock * Math.sin(clock * 8.5 + d.phase);
        if (d.rock) {
          // the rocking shakes the vehicle a little from side to side as well
          d.x += cosT * 0.05 * d.rock * Math.cos(clock * 8.5 + d.phase) * dt * 8.5;
          d.z -= sinT * 0.05 * d.rock * Math.cos(clock * 8.5 + d.phase) * dt * 8.5;
        }
      });

      nextPacket -= dt;
      if (nextPacket <= 0) {
        nextPacket = 0.16 + rand() * 0.2;
        var link = Math.floor(rand() * links.length), back = rand() < 0.5;
        // the stranger on the vision route only listens: what it would send, it receives
        if (mode === "vision" && links[link][back ? 1 : 0] === faulty) back = !back;
        var from = links[link][back ? 1 : 0];
        var p = { link: link, back: back, from: from, to: links[link][back ? 0 : 1], u: 0, t: 0 };
        drones[from].sent += 1;
        // on the schedule route a jammer cuts each exchange the faulty vehicle starts
        if (mode === "schedule" && from === faulty) {
          p.cut = 0.36 + rand() * 0.16;
          drones[from].cut += 1;
        }
        packets.push(p);
      }
      packets.forEach(function (p) {
        p.t += dt;
        p.u = Math.min(p.t * 1.5, p.cut || 1);
        if (!p.cut && p.u >= 1) drones[p.to].heard += 1;
      });
      packets = packets.filter(function (p) { return p.cut ? p.t * 1.5 < p.cut + 0.45 : p.u < 1; });
      place();
    }

    function ring(g, x, z, r, parts) {
      for (var n = 0; n <= parts; n++) {
        var a = (n / parts) * TAU;
        project(x + r * Math.cos(a), 0, z + r * Math.sin(a));
        if (n) g.L(qx, qy); else g.M(qx, qy);
      }
    }

    function vehicle(g, d, shade) {
      var cosT = Math.cos(d.turn), sinT = Math.sin(d.turn);
      // a vehicle leans into the way it is speeding up
      var nose = clamp((d.ax * sinT + d.az * cosT) * 0.05, -0.3, 0.3);
      var roll = clamp((d.ax * cosT - d.az * sinT) * 0.05, -0.3, 0.3) + d.swing;
      function at(x, y, z) {
        project(d.x + x * cosT + z * sinT, d.y + y - z * nose - x * roll, d.z - x * sinT + z * cosT);
      }
      var fine = SPAN * d.ps * g.k > 26; // wide enough on screen to show the details
      var steps = fine ? 14 : 8;
      var m, n, a, sx, sy;

      g.begin();
      for (m = 0; m < 4; m++) {
        for (n = 0; n <= steps; n++) {
          a = (n / steps) * TAU;
          at(MOTORS[m][0] + ROTOR * Math.cos(a), 0.03, MOTORS[m][1] + ROTOR * Math.sin(a));
          if (n) g.L(qx, qy); else g.M(qx, qy);
        }
      }
      g.fill("primary", 0.08 * shade).stroke("primary", 0.85 * shade, 1.1);

      g.begin();
      for (m = 0; m < 4; m++) {
        at(0, 0, 0);
        g.M(qx, qy);
        at(MOTORS[m][0], 0, MOTORS[m][1]);
        g.L(qx, qy);
        if (fine) {
          // one blade, turning
          a = clock * 14 * (m % 2 ? 1 : -1) + d.phase;
          at(MOTORS[m][0] + ROTOR * Math.cos(a), 0.03, MOTORS[m][1] + ROTOR * Math.sin(a));
          g.M(qx, qy);
          at(MOTORS[m][0] - ROTOR * Math.cos(a), 0.03, MOTORS[m][1] - ROTOR * Math.sin(a));
          g.L(qx, qy);
        }
      }
      if (fine) {
        var hx = HUB[0], hy = HUB[1], hz = HUB[2];
        for (sx = -1; sx <= 1; sx += 2) {
          for (sy = -1; sy <= 1; sy += 2) {
            at(sx * hx, sy * hy, -hz); g.M(qx, qy); at(sx * hx, sy * hy, hz); g.L(qx, qy);
            at(-hx, sx * hy, sy * hz); g.M(qx, qy); at(hx, sx * hy, sy * hz); g.L(qx, qy);
            at(sx * hx, -hy, sy * hz); g.M(qx, qy); at(sx * hx, hy, sy * hz); g.L(qx, qy);
          }
          // a skid on each side
          at(sx * 0.07, -0.075, -0.1); g.M(qx, qy); at(sx * 0.07, -0.075, 0.1); g.L(qx, qy);
          at(sx * hx, -hy, -0.05); g.M(qx, qy); at(sx * 0.07, -0.075, -0.05); g.L(qx, qy);
          at(sx * hx, -hy, 0.05); g.M(qx, qy); at(sx * 0.07, -0.075, 0.05); g.L(qx, qy);
        }
        at(0, 0, hz); g.M(qx, qy); at(0, 0, hz + 0.06); g.L(qx, qy);
      }
      g.stroke("primary", shade, 1.35);
    }

    function draw(g, env) {
      var i, half, far;
      place();

      // the ground: a disc of grid lines with three range rings, lost in haze toward the horizon
      g.begin();
      for (i = 1 - FIELD; i < FIELD; i++) {
        half = Math.sqrt(FIELD * FIELD - i * i);
        onGround(g, i, -half, i, half);
        onGround(g, -half, i, half, i);
      }
      g.stroke("primary", 0.2, 1);
      g.begin();
      RINGS.forEach(function (radius, n) { ring(g, 0, 0, radius, 48 + n * 8); });
      g.stroke("primary", 0.34, 1);
      project(FIELD * sinY, 0, FIELD * cosY);
      far = qy;
      g.haze(far, far + 0.62);

      // each vehicle's place in the formation, marked on the ground, and a
      // line from that place to the vehicle when it is somewhere else
      g.begin();
      drones.forEach(function (d) {
        onGround(g, d.slotX - 0.09, d.slotZ, d.slotX + 0.09, d.slotZ);
        onGround(g, d.slotX, d.slotZ - 0.09, d.slotX, d.slotZ + 0.09);
      });
      g.stroke("primary", 0.7, 1.1);
      g.begin();
      drones.forEach(function (d) {
        if (d.off > 0.5) onGround(g, d.slotX, d.slotZ, d.x, d.z);
      });
      g.stroke("accent", 0.5, 1, [2, 5]);

      // where a click has sent the group: a mark that stays on the ground, brighter
      // while the group is on its way, and a ring that spreads from it at the click
      if (way.set) {
        var dx = anchor.x - way.x, dz = anchor.z - way.z;
        g.begin();
        ring(g, way.x, way.z, 0.16, 20);
        ring(g, way.x, way.z, 0.3, 24);
        project(way.x - 0.4, 0, way.z); g.M(qx, qy); project(way.x + 0.4, 0, way.z); g.L(qx, qy);
        project(way.x, 0, way.z - 0.4); g.M(qx, qy); project(way.x, 0, way.z + 0.4); g.L(qx, qy);
        g.stroke("accent", 0.35 + 0.45 * smooth(0.04, 0.35, Math.sqrt(dx * dx + dz * dz)), 1.2);
        if (way.age < 0.9) {
          g.begin();
          ring(g, way.x, way.z, 0.16 + way.age * 1.1, 36);
          g.stroke("accent", 0.9 * (1 - way.age / 0.9), 1.5);
        }
      }

      // each vehicle's height above the ground
      g.begin();
      drones.forEach(function (d) {
        project(d.x, d.y - 0.09, d.z);
        g.M(qx, qy);
        project(d.x, 0, d.z);
        g.L(qx, qy);
      });
      g.stroke("gray", 0.5, 1, [2, 4]);
      g.begin();
      drones.forEach(function (d) { ring(g, d.x, d.z, 0.11, 12); });
      g.stroke("gray", 0.55, 1);

      // radio links, and the packets crossing them
      g.begin();
      links.forEach(function (link) {
        var a = drones[link[0]], b = drones[link[1]];
        g.M(a.px, a.py).L(b.px, b.py);
      });
      g.stroke("primary", 0.3, 1);
      packets.forEach(function (p) {
        var a = drones[p.from], b = drones[p.to];
        project(a.x + (b.x - a.x) * p.u, a.y + (b.y - a.y) * p.u, a.z + (b.z - a.z) * p.u);
        var past = p.cut ? p.t * 1.5 - p.cut : -1;
        if (past < 0) {
          g.dot(qx, qy, 2.2, "accent", 0.9);
          return;
        }
        // a cut exchange: the packet bursts where the jammer stops it
        var burst = past / 0.45, r = (0.03 + 0.05 * burst) * qs * 2.6;
        g.begin();
        for (var n = 0; n < 6; n++) {
          var at = (n / 6) * TAU + p.link;
          g.M(qx + Math.cos(at) * r * 0.35, qy + Math.sin(at) * r * 0.35).L(qx + Math.cos(at) * r, qy + Math.sin(at) * r);
        }
        g.stroke("accent", 0.95 * (1 - burst), 1.2);
      });

      // the vehicles, far ones first
      drones.slice().sort(function (a, b) { return b.pd - a.pd; }).forEach(function (d) {
        var shade = 1 - 0.42 * clamp((d.pd - 6) / 4, 0, 1);
        vehicle(g, d, shade);
        project(d.x, d.y + 0.17, d.z);
        g.text("V-" + two(d.i + 1), qx, qy, { size: 9, color: "gray", alpha: shade, min: 100, base: "bottom" });
        if (mode === "flight" && g.k * g.z > 100) battery(g, qx, qy, d, shade);
      });

      // the four ways down, outside a fault trace (a trace keeps to its route);
      // a miniature on the research map has no room for them
      if (env && !env.hunt && g.k > 80) drawDetail(g, env.hot || "", g.k / g.z, env.traced || {});
    }

    // the charge left in a vehicle's battery: a small cell beside its name
    function battery(g, x, y, d, shade) {
      var w = 22 / g.k, h = 8 / g.k, left = x + 19 / g.k, top = y - 11 / g.k;
      g.begin().rect(left, top, w, h).rect(left + w, top + h * 0.3, 2 / g.k, h * 0.4).stroke("gray", shade, 1);
      g.begin().rect(left + 1.5 / g.k, top + 1.5 / g.k, (w - 3 / g.k) * d.charge, h - 3 / g.k);
      g.fill(d.charge < 0.5 ? "soft" : "primary", 0.85 * shade);
    }

    // what a probe of one vehicle reads on each route
    function reading(d) {
      if (mode === "vision") {
        return (d.sent ? "sent " + d.sent + (d.sent === 1 ? " message" : " messages") : "sent no messages") +
          ", received " + d.heard;
      }
      if (mode === "schedule") {
        return "started " + d.sent + (d.sent === 1 ? " exchange, " : " exchanges, ") +
          (d.cut ? d.cut + " cut short" : "none cut short");
      }
      if (mode === "flight") {
        return "battery " + Math.round(d.charge * 100) + " percent, " +
          (d.rock > 0.5 ? "rocking " + Math.round((0.17 * d.rock * 180) / Math.PI) + " degrees each way" : "flying level");
      }
      return (d.off * METERS).toFixed(1) + " meters off course";
    }

    return {
      step: step,
      draw: draw,
      // the routes in the order the detail shows them, from the camera to the radio
      order: ROWS.map(function (row) { return row.route; }),
      portal: function (env) {
        var d = drones[env && env.found && faulty >= 0 ? faulty : 0];
        return { x: d.px, y: d.py, s: 0.05, id: d.i };
      },
      parts: function () {
        return drones.map(function (d) {
          return {
            // labels leave to the upper left, clear of the detail at the top right
            id: d.i, x: d.px, y: d.py, w: SPAN * 1.2 * d.ps, h: SPAN * 0.8 * d.ps, tag: "nw",
            name: "V-" + two(d.i + 1),
            reading: reading(d)
          };
        });
      },
      arm: function (pick) {
        faulty = pick ? 1 + pick(drones.length - 1) : -1;
        drones.forEach(function (d) { d.sent = d.heard = d.cut = 0; });
        packets = [];
        // on the flight-control route, the vehicle with the fault has just dropped below half charge
        if (faulty >= 0 && mode === "flight") drones[faulty].charge = 0.43 + pick(6) / 100;
      },
      fault: function () { return faulty; },
      route: function (id) {
        mode = id;
        drones.forEach(function (d) { d.sent = d.heard = d.cut = 0; });
        packets = [];
      },
      // the rows of the detail, the route in view among them: the way to follow each part of V-01 down
      doors: function () {
        if (!detail) return [];
        return ROWS.map(function (row, i) {
          var w = detail.strip ? detail.edges[i + 1] - detail.edges[i] : detail.w;
          return { route: row.route, x: rowX(detail, i), y: rowY(detail, i), w: w, h: detail.rowH, drawn: true };
        });
      },
      press: function (point) {
        // a click inside the detail is not a spot on the ground
        if (detail && point.x > detail.x0 && point.y < detail.y1) return false;
        return press(point);
      }
    };
  }

  // ── 05 Networks: the devices one vehicle talks to, and the packets between them ──

  function networks() {
    var NODES = [
      { kind: "uav", x: 0, y: 0.02, r: 0.105, tag: "V-01" },
      { kind: "uav", x: -0.56, y: -0.5, r: 0.07, tag: "V-02" },
      { kind: "uav", x: 0.44, y: -0.58, r: 0.07, tag: "V-03" },
      { kind: "uav", x: 0.8, y: 0.14, r: 0.07, tag: "V-04" },
      { kind: "uav", x: 0.2, y: 0.62, r: 0.07, tag: "V-05" },
      { kind: "uav", x: -0.64, y: 0.44, r: 0.07, tag: "V-06" },
      { kind: "ground", x: -1.24, y: -0.06, r: 0.09, tag: "GROUND" },
      { kind: "router", x: 1.2, y: -0.44, r: 0.085, tag: "ROUTER" },
      { kind: "sensor", x: 1.4, y: 0.24, r: 0.04, tag: "S-1" },
      { kind: "sensor", x: 0.98, y: 0.68, r: 0.04, tag: "S-2" },
      { kind: "sensor", x: 1.42, y: -0.8, r: 0.04, tag: "S-3" },
      // beyond the box: seen on a wide stage only
      { kind: "uav", x: -1.84, y: -0.62, r: 0.06, far: true },
      { kind: "sensor", x: -1.76, y: 0.52, r: 0.04, far: true },
      { kind: "sensor", x: 1.88, y: 0.5, r: 0.04, far: true }
    ];
    var EDGES = [
      [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [2, 3], [3, 4], [4, 5], [5, 1],
      [6, 1], [6, 5], [7, 2], [7, 3], [7, 10], [7, 8], [8, 9], [4, 9],
      [11, 6], [11, 1], [12, 6], [12, 5], [13, 8]
    ];
    var FIELDS = [["HDR", 0.14], ["SEQ", 0.14], ["PAYLOAD", 0.36], ["MAC", 0.16]];
    var SENSORS = [8, 9, 10];
    var TALKERS = 11; // the devices that take turns on the schedule route: all but the far ones
    var SLOT = 0.22; // seconds for one turn
    var ROUNDS = 5; // rounds of the talk order kept for the panel and the probes

    var rand = random(23);
    var clock = 0;
    var faulty = -1;
    // The route decides what the fault does: on "radio" one device follows each
    // packet with a forged extra, on "vision" one field sensor went dark for
    // hours before it rejoined, and on "schedule" one device always takes its
    // turn just before the vehicle in the middle, so a listener knows when the
    // vehicle talks next.
    var mode = "radio";
    var packets = [];
    var nodes = NODES.map(function (node, i) {
      var copy = { i: i, flash: 0, wait: rand() * 2, sent: 0, twice: 0, near: [], hours: [], before: 0 };
      Object.keys(node).forEach(function (key) { copy[key] = node[key]; });
      return copy;
    });
    EDGES.forEach(function (edge) {
      nodes[edge[0]].near.push(edge[1]);
      nodes[edge[1]].near.push(edge[0]);
    });
    var order = [], history = [], slot = 0, slotClock = 0, round = 0;

    // The last 24 hours of each device, from the oldest hour to the latest: 1
    // online, 0 dark, and -1 before the mesh first heard it. Now and then a
    // device restarts and drops out for an hour.
    function uptime() {
      var dice = random(31);
      nodes.forEach(function (node) {
        node.hours = [];
        for (var h = 0; h < 24; h++) node.hours.push(1);
        if (dice() < 0.55) node.hours[2 + Math.floor(dice() * 20)] = 0;
      });
    }
    uptime();

    // a new talk order for each round: a shuffle of every device's turn
    function shuffle() {
      var list = [], n, j, t;
      for (n = 0; n < TALKERS; n++) list.push(n);
      for (n = TALKERS - 1; n > 0; n--) {
        j = Math.floor(rand() * (n + 1));
        t = list[n]; list[n] = list[j]; list[j] = t;
      }
      if (faulty > 0) {
        // the flaw: the device with the fault always lands just before the vehicle
        var self = list.indexOf(0);
        if (self === 0) {
          list.splice(0, 1);
          list.splice(1 + Math.floor(rand() * (TALKERS - 2)), 0, 0);
          self = list.indexOf(0);
        }
        var at = list.indexOf(faulty);
        t = list[self - 1]; list[self - 1] = faulty; list[at] = t;
      }
      return list;
    }

    function newRound() {
      order = shuffle();
      history.unshift(order);
      if (history.length > ROUNDS) history.pop();
      round += 1;
      slot = 0;
      slotClock = 0;
      nodes.forEach(function (node) {
        node.before = 0;
        history.forEach(function (list) {
          var self = list.indexOf(0);
          if (self > 0 && list[self - 1] === node.i) node.before += 1;
        });
      });
    }
    newRound();

    // The vehicle in the middle is the one the view came down into, so it takes
    // that vehicle's name, and the five around it take the lowest names left.
    var named = 0;
    function name(from) {
      var self = from >= 0 ? from : 0;
      var free = [], k = 0, n;
      if (self === named) return;
      named = self;
      for (n = 0; free.length < 5; n++) if (n !== self) free.push(n);
      nodes.forEach(function (node) {
        if (node.kind === "uav" && !node.far) node.tag = "V-" + two((node.i ? free[k++] : self) + 1);
      });
    }

    function send(node) {
      var to = node.near[Math.floor(rand() * node.near.length)];
      var speed = 0.9 + rand() * 0.3;
      packets.push({ from: node.i, to: to, u: 0, v: speed });
      node.sent += 1;
      node.flash = 1;
      if (mode === "radio" && node.i === faulty) {
        // the fault: an extra packet follows each one out
        packets.push({ from: node.i, to: to, u: -0.17, v: speed, copy: true });
        node.twice += 1;
      }
    }

    function step(dt) {
      clock += dt;
      nodes.forEach(function (node) { node.flash = Math.max(0, node.flash - dt * 2.2); });
      if (mode === "schedule") {
        // one device at a time, in the round's order
        slotClock += dt;
        while (slotClock >= SLOT) {
          slotClock -= SLOT;
          send(nodes[order[slot]]);
          slot += 1;
          if (slot >= TALKERS) newRound();
        }
      } else {
        nodes.forEach(function (node) {
          node.wait -= dt;
          if (node.wait > 0) return;
          node.wait = 1.1 + rand() * 1.5;
          // on the vision route the vehicle in the middle is the stranger, which only listens
          if (mode === "vision" && node.i === 0 && faulty >= 0) return;
          send(node);
        });
      }
      packets.forEach(function (p) {
        var a = nodes[p.from], b = nodes[p.to];
        var length = Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
        p.u += (dt * p.v) / Math.max(0.3, length);
      });
      packets = packets.filter(function (p) { return p.u < 1; });
    }

    function hexagon(g, x, y, r) {
      for (var n = 0; n < 6; n++) {
        var a = -Math.PI / 2 + (n * TAU) / 6;
        if (n) g.L(x + r * Math.cos(a), y + r * Math.sin(a)); else g.M(x + r * Math.cos(a), y + r * Math.sin(a));
      }
      g.Z();
    }

    function device(g, node, shade) {
      var x = node.x, y = node.y, r = node.r;
      g.begin();
      if (node.kind === "uav") {
        hexagon(g, x, y, r);
      } else if (node.kind === "ground") {
        g.M(x - r, y + r * 0.6).L(x + r, y + r * 0.6).L(x + r * 0.6, y - r * 0.1).L(x - r * 0.6, y - r * 0.1).Z();
      } else if (node.kind === "router") {
        g.round(x - r * 1.15, y - r * 0.45, r * 2.3, r * 0.9, r * 0.2);
      } else {
        g.circle(x, y, r);
      }
      g.fill("bg", 1).stroke("primary", shade, 1.4);

      g.begin();
      if (node.kind === "uav") {
        g.circle(x, y, r * 0.36);
        if (node.i === 0) hexagon(g, x, y, r * 1.3);
      } else if (node.kind === "ground") {
        g.M(x, y - r * 0.1).L(x, y - r * 0.95);
        g.M(x - r * 0.33, y - r * 1.18).arc(x, y - r * 0.95, r * 0.4, Math.PI * 1.2, Math.PI * 1.8);
        g.M(x - r * 0.57, y - r * 1.36).arc(x, y - r * 0.95, r * 0.7, Math.PI * 1.2, Math.PI * 1.8);
      } else if (node.kind === "router") {
        g.M(x - r * 0.7, y - r * 0.45).L(x - r * 0.95, y - r * 1.3);
        g.M(x + r * 0.7, y - r * 0.45).L(x + r * 0.95, y - r * 1.3);
      } else {
        g.M(x, y - r).L(x, y - r * 1.9);
      }
      g.stroke("primary", shade * 0.8, 1.1);
      if (node.kind === "router") {
        g.dot(x - r * 0.55, y, 1.5, "accent", shade);
        g.dot(x, y, 1.5, "accent", shade);
        g.dot(x + r * 0.55, y, 1.5, "accent", shade);
      } else if (node.kind === "sensor") {
        g.dot(x, y, 1.5, "accent", shade);
      }
      if (node.flash > 0) {
        g.begin().circle(x, y, r * (1.25 + (1 - node.flash) * 0.9)).stroke("accent", node.flash * 0.8, 1.2);
      }
    }

    // Each device's last 24 hours as a ring of 24 arcs, the latest ending at
    // the top: a solid arc for an hour online, a gap for an hour dark, and a
    // dotted arc for the hours before the mesh first heard the device.
    function ring(g, node) {
      var r = node.r + (node.kind === "sensor" ? 0.035 : 0.03);
      var kinds = [1, -1];
      kinds.forEach(function (kind) {
        g.begin();
        node.hours.forEach(function (value, h) {
          if (value !== kind) return;
          var a0 = -Math.PI / 2 + (h / 24) * TAU + 0.035, a1 = -Math.PI / 2 + ((h + 1) / 24) * TAU - 0.035;
          g.M(node.x + r * Math.cos(a0), node.y + r * Math.sin(a0)).arc(node.x, node.y, r, a0, a1);
        });
        if (kind > 0) g.stroke("primary", 0.85, 1.7); else g.stroke("gray", 0.7, 1, [1, 3]);
      });
    }

    function hoursOn(node) {
      var on = 0;
      node.hours.forEach(function (value) { if (value > 0) on += 1; });
      return on;
    }

    // the longest stretch of hours dark in a row
    function darkest(node) {
      var best = 0, run = 0;
      node.hours.forEach(function (value) {
        run = value === 0 ? run + 1 : 0;
        best = Math.max(best, run);
      });
      return best;
    }

    function short(node) {
      return node.kind === "ground" ? "GS" : node.kind === "router" ? "RT" : node.tag.replace("-0", "").replace("-", "");
    }

    function draw(g, env) {
      var n, phase;
      name(env && env.from);
      g.begin();
      EDGES.forEach(function (edge) {
        var a = nodes[edge[0]], b = nodes[edge[1]];
        if (!a.far && !b.far) g.M(a.x, a.y).L(b.x, b.y);
      });
      g.stroke("primary", 0.36, 1);
      g.begin();
      EDGES.forEach(function (edge) {
        var a = nodes[edge[0]], b = nodes[edge[1]];
        if (a.far || b.far) g.M(a.x, a.y).L(b.x, b.y);
      });
      g.stroke("primary", 0.16, 1, [3, 4]);

      // the reach of the radio in the middle
      for (n = 0; n < 2; n++) {
        phase = (clock * 0.22 + n * 0.5) % 1;
        g.begin().circle(nodes[0].x, nodes[0].y, 0.16 + phase * 0.62).stroke("accent", (1 - phase) * 0.3, 1, [2, 5]);
      }

      // packets in flight, each with a short tail
      var shown = null;
      packets.forEach(function (p) {
        if (p.u <= 0) return;
        var a = nodes[p.from], b = nodes[p.to];
        var x = a.x + (b.x - a.x) * p.u, y = a.y + (b.y - a.y) * p.u;
        var tail = Math.max(0, p.u - 0.1);
        g.begin().M(a.x + (b.x - a.x) * tail, a.y + (b.y - a.y) * tail).L(x, y).stroke("accent", 0.55, 1.6);
        g.dot(x, y, 2.6, "accent", 1);
        if (!shown && !p.copy && (p.from === 0 || p.to === 0)) shown = { x: x, y: y };
      });

      if (mode === "vision") {
        nodes.forEach(function (node) { if (!node.far) ring(g, node); });
      }
      nodes.forEach(function (node) { device(g, node, node.far ? 0.4 : 1); });
      nodes.forEach(function (node) {
        if (node.tag) {
          g.text(node.tag, node.x, node.y + node.r * (node.kind === "uav" ? 1 : 0.7) + (mode === "vision" ? 0.035 : 0), {
            size: 9, color: node.i === 0 ? "text" : "gray", min: 100, base: "top", dy: 7
          });
        }
      });

      var x0 = -1.42, y0 = -0.9, at = x0;
      if (mode === "vision") {
        // how to read the rings
        g.begin().circle(x0 + 0.05, y0 + 0.03, 0.04).stroke("primary", 0.85, 1.7);
        g.text("RING: HOURS ONLINE, LAST 24", x0 + 0.12, y0 + 0.03, { size: 9, color: "gray", align: "left", min: 100 });
        return;
      }
      if (mode === "schedule") {
        // the talk order of the last rounds, the newest on top; the vehicle's turn is filled
        var cell = 0.075;
        g.text("TALK ORDER, LAST " + history.length + " ROUNDS", x0, y0 - 0.035, { size: 9, color: "gray", align: "left", min: 100, base: "bottom" });
        history.forEach(function (list, row) {
          var y = y0 + row * 0.055;
          list.forEach(function (who, k) {
            var left = x0 + k * cell;
            g.begin().rect(left, y, cell - 0.01, 0.045);
            if (who === 0) g.fill("accent", 0.85);
            else g.fill("bg", 0.9).stroke("primary", row ? 0.45 : 0.85, 1);
            g.text(short(nodes[who]), left + (cell - 0.01) / 2, y + 0.024, { size: 7.5, color: who === 0 ? "bg" : "soft", min: 230 });
          });
        });
        // the turn being taken now
        g.begin().rect(x0 + slot * cell - 0.006, y0 - 0.006, cell + 0.002, 0.057).stroke("accent", 0.9, 1.4);
        return;
      }

      // what one packet is made of
      g.text("PACKET", x0, y0 - 0.035, { size: 9, color: "gray", align: "left", min: 100, base: "bottom" });
      g.begin();
      FIELDS.forEach(function (field) {
        g.rect(at, y0, field[1], 0.1);
        at += field[1];
      });
      g.fill("bg", 0.9).stroke("primary", 0.85, 1.1);
      at = x0;
      FIELDS.forEach(function (field) {
        g.text(field[0], at + field[1] / 2, y0 + 0.05, { size: 8.5, color: "soft", min: 150 });
        at += field[1];
      });
      if (shown) {
        g.begin().M(x0 + 0.4, y0 + 0.1).L(shown.x, shown.y).stroke("gray", 0.4, 1, [2, 4]);
      }
    }

    // what a probe of one device reads on each route
    function reading(node) {
      if (mode === "vision") {
        if (node.i === 0 && faulty >= 0) return "first heard " + node.hours.filter(function (v) { return v > 0; }).length + " hours ago, sent no packets";
        var dark = darkest(node);
        return "online " + hoursOn(node) + " of the last 24 hours" + (dark > 1 ? ", dark " + dark + " hours in a row" : "");
      }
      if (mode === "schedule") {
        if (node.i === 0) {
          return "turns at slots " + history.map(function (list) { return list.indexOf(0) + 1; }).reverse().join(", ");
        }
        return "spoke just before " + nodes[0].tag + " in " + node.before + " of the last " + history.length + " rounds";
      }
      return node.sent + (node.sent === 1 ? " packet" : " packets") + " sent, " +
        (node.twice ? node.twice + (node.twice === 1 ? " extra" : " extras") : "no extras");
    }

    function reset() {
      nodes.forEach(function (node) { node.sent = 0; node.twice = 0; });
      packets = [];
      uptime();
      if (mode === "vision" && faulty >= 0) {
        // the sensor with the fault went dark for hours, then rejoined
        var long = 5 + Math.floor(rand() * 3), start = 6 + Math.floor(rand() * 8);
        for (var h = start; h < start + long; h++) nodes[faulty].hours[h] = 0;
        // and the stranger in the middle was first heard two hours ago
        nodes[0].hours = nodes[0].hours.map(function (v, h) { return h >= 22 ? 1 : -1; });
      }
      history = [];
      newRound();
    }

    return {
      step: step,
      draw: draw,
      portal: function (env) {
        var rest = mode === "vision" ? SENSORS[0] : 0;
        var node = nodes[env && env.found && faulty >= 0 ? faulty : rest];
        return { x: node.x, y: node.y, s: 0.06, id: node.i };
      },
      parts: function () {
        return nodes.filter(function (node) { return !node.far; }).map(function (node) {
          return {
            id: node.i, x: node.x, y: node.y, r: node.r * 1.25 + (mode === "vision" ? 0.03 : 0), tag: node.i ? "ne" : "se",
            name: node.tag,
            reading: reading(node)
          };
        });
      },
      arm: function (pick) {
        faulty = !pick ? -1 : mode === "vision" ? SENSORS[pick(SENSORS.length)] : 1 + pick(10);
        reset();
      },
      fault: function () { return faulty; },
      route: function (id) {
        mode = id;
        reset();
      }
    };
  }

  // ── 04 Algorithms: a two-round block cipher, and a small neural network ─────

  function algorithms() {
    var SBOX = [1, 10, 4, 12, 6, 15, 3, 9, 2, 13, 11, 7, 5, 0, 8, 14]; // the S-box of the GIFT cipher
    var OPS = [
      { tag: "SUB", x: -0.86, round: 1 }, { tag: "SHIFT", x: -0.6, round: 1 }, { tag: "MIX", x: -0.34, round: 1 },
      { tag: "SUB", x: 0.16, round: 2 }, { tag: "SHIFT", x: 0.42, round: 2 }, { tag: "MIX", x: 0.68, round: 2 }
    ];
    var ADDS = [-0.98, 0.02, 1.02]; // where the round keys are added
    var ROW = -0.42; // the line the data runs along
    var TOP = -0.52, BOX = 0.22, TALL = 0.2;
    var COLS = [-0.84, -0.28, 0.28, 0.84], SIZES = [4, 6, 6, 3];
    var PERIOD = 1.3; // seconds for one block to cross the cipher
    var SAMPLES = 8;

    var rand = random(41);
    var clock = 0, tick = 0;
    var faulty = -1;
    var key = Math.floor(rand() * 65536);
    var keyStrip = [];
    var old = [], now = []; // the state after each step, for the last block and for this one
    var strips = OPS.map(function () { return []; });
    var weights = [];
    var seen = [], aim = []; // what each neuron shows, and what it is settling toward
    var winner = 0;

    (function () {
      for (var l = 0; l < 3; l++) {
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

    function sub(s) {
      return SBOX[s & 15] | (SBOX[(s >> 4) & 15] << 4) | (SBOX[(s >> 8) & 15] << 8) | (SBOX[(s >> 12) & 15] << 12);
    }

    // the state as four rows of four bits: row r turns r places
    function shift(s) {
      var out = 0;
      for (var r = 0; r < 4; r++) {
        var row = (s >> (4 * r)) & 15;
        out |= (((row << r) | (row >> (4 - r))) & 15) << (4 * r);
      }
      return out;
    }

    function mix(s) {
      var r0 = s & 15, r1 = (s >> 4) & 15, r2 = (s >> 8) & 15, r3 = (s >> 12) & 15;
      return (r0 ^ r1) | ((r1 ^ r2) << 4) | ((r2 ^ r3) << 8) | (r3 << 12);
    }

    function turn(k, n) {
      return ((k << n) | (k >>> (16 - n))) & 0xffff;
    }

    function ones(s) {
      var n = 0;
      for (; s; s >>= 1) n += s & 1;
      return n;
    }

    function block() {
      var plain = Math.floor(rand() * 65536);
      var k = [key, turn(key, 5) ^ 0x3c5a, turn(key, 10) ^ 0xa5c3];
      var s1 = sub(plain ^ k[0]), h1 = shift(s1), m1 = mix(h1);
      var s2 = sub(m1 ^ k[1]), h2 = shift(s2), m2 = mix(h2);
      old = now.length ? now : [plain, s1, h1, m1, s2, h2, m2, m2 ^ k[2]];
      now = [plain, s1, h1, m1, s2, h2, m2, m2 ^ k[2]];

      // one bit of the key is used for each block, and each operation is busy or idle
      var bit = (key >> (tick % 16)) & 1;
      keyStrip.push(bit);
      if (keyStrip.length > SAMPLES) keyStrip.shift();
      OPS.forEach(function (op, j) {
        var busy = j === faulty ? bit : ones(now[j + 1]) & 1;
        strips[j].push(busy);
        if (strips[j].length > SAMPLES) strips[j].shift();
        // only the operation with the fault may follow the key sample for sample
        if (j !== faulty && agree(j) === strips[j].length) strips[j][strips[j].length - 1] ^= 1;
      });

      // a new input for the model
      var l, i, j, sum, best = -2;
      for (i = 0; i < SIZES[0]; i++) aim[0][i] = rand();
      for (l = 0; l < 3; l++) {
        for (j = 0; j < SIZES[l + 1]; j++) {
          sum = 0;
          for (i = 0; i < SIZES[l]; i++) sum += weights[l][j][i] * (aim[l][i] * 2 - 1);
          aim[l + 1][j] = (Math.tanh(sum * 1.4) + 1) / 2;
        }
      }
      aim[3].forEach(function (value, index) {
        if (value > best) { best = value; winner = index; }
      });
      tick += 1;
    }

    block();

    function agree(j) {
      var n = 0;
      for (var i = 0; i < strips[j].length; i++) if (strips[j][i] === keyStrip[i]) n += 1;
      return n;
    }

    function step(dt) {
      clock += dt;
      if (!now.length || clock >= tick * PERIOD) block();
      var ease = Math.min(1, dt * 6);
      seen.forEach(function (row, l) {
        row.forEach(function (value, i) { row[i] = value + (aim[l][i] - value) * ease; });
      });
    }

    // sixteen bits as a four-by-four grid
    function bits(g, state, x, y, pitch, alpha) {
      var size = pitch * 0.62;
      g.begin();
      for (var n = 0; n < 16; n++) {
        if ((state >> n) & 1) g.rect(x + (n % 4) * pitch, y + Math.floor(n / 4) * pitch, size, size);
      }
      g.fill("accent", alpha);
      g.begin();
      for (n = 0; n < 16; n++) {
        if (!((state >> n) & 1)) g.rect(x + (n % 4) * pitch, y + Math.floor(n / 4) * pitch, size, size);
      }
      g.stroke("primary", alpha * 0.5, 1);
    }

    function strip(g, samples, x, y, hot) {
      var n, at;
      for (n = 0; n < SAMPLES; n++) {
        at = x + n * 0.026;
        g.begin().rect(at, y, 0.02, 0.026);
        if (samples[n]) g.fill(hot ? "accent" : "primary", 0.95); else g.stroke(hot ? "accent" : "primary", 0.55, 1);
      }
    }

    function nodeY(l, i) {
      return 0.5 + (i - (SIZES[l] - 1) / 2) * 0.135;
    }

    function draw(g, env) {
      var hunting = env && env.hunt;
      var phase = clamp((clock - (tick - 1) * PERIOD) / (PERIOD * 0.8), 0, 1); // how far this block has run
      var head = -1.4 + phase * 2.8; // where the block is along the line
      var l, i, j;

      // the key and its schedule
      g.begin().rect(-1.4, -0.92, 0.28, 0.14).stroke("primary", 1, 1.4);
      g.text("KEY", -1.26, -0.85, { size: 9, color: "text", min: 100 });
      g.begin();
      g.M(-1.12, -0.85).L(ADDS[2], -0.85);
      ADDS.forEach(function (x) {
        g.M(x, -0.85).L(x, ROW - 0.05);
        arrow(g, x, ROW - 0.047, 0, 1);
      });
      g.rect(-0.53, -0.885, 0.1, 0.07).rect(0.47, -0.885, 0.1, 0.07);
      g.stroke("primary", 0.75, 1.2);
      ADDS.forEach(function (x, n) {
        g.text("K" + n, x + 0.03, -0.7, { size: 9, color: "gray", align: "left", min: 100 });
      });

      // the line the data runs along
      g.begin();
      g.M(-1.12, ROW).L(ADDS[0] - 0.045, ROW);
      g.M(ADDS[0] + 0.045, ROW).L(OPS[0].x, ROW);
      g.M(OPS[2].x + BOX, ROW).L(ADDS[1] - 0.045, ROW);
      g.M(ADDS[1] + 0.045, ROW).L(OPS[3].x, ROW);
      g.M(OPS[5].x + BOX, ROW).L(ADDS[2] - 0.045, ROW);
      g.M(ADDS[2] + 0.045, ROW).L(1.12, ROW);
      OPS.forEach(function (op, n) {
        if (n % 3 < 2) g.M(op.x + BOX, ROW).L(op.x + BOX + 0.04, ROW);
      });
      g.stroke("primary", 0.75, 1.2);
      g.begin();
      ADDS.forEach(function (x) {
        g.circle(x, ROW, 0.045);
        g.M(x - 0.045, ROW).L(x + 0.045, ROW).M(x, ROW - 0.045).L(x, ROW + 0.045);
      });
      g.stroke("primary", 1, 1.3);

      // plaintext in, ciphertext out
      g.begin().rect(-1.4, -0.56, 0.28, 0.28).rect(1.12, -0.56, 0.28, 0.28).fill("bg", 1).stroke("primary", 1, 1.4);
      bits(g, now[0], -1.368, -0.528, 0.062, 1);
      bits(g, head >= 1.12 ? now[7] : old[7], 1.152, -0.528, 0.062, 1);
      g.text("PLAINTEXT", -1.26, -0.22, { size: 9, color: "gray", min: 100 });
      g.text("CIPHERTEXT", 1.26, -0.22, { size: 9, color: "gray", min: 100 });

      // the operations of each round, each showing the state it has just produced
      OPS.forEach(function (op, n) {
        var lit = head >= op.x && head <= op.x + BOX + 0.1;
        g.begin().rect(op.x, TOP, BOX, TALL).fill("bg", 1).stroke(lit ? "accent" : "primary", 1, lit ? 1.8 : 1.4);
        bits(g, head >= op.x ? now[n + 1] : old[n + 1], op.x + 0.036, TOP + 0.028, 0.04, 0.9);
        g.text(op.tag, op.x + BOX / 2, TOP - 0.022, { size: 9, color: "text", min: 100, base: "bottom" });
        // once the fault is found, only its own record stays beside the key's
        if (hunting && (!env.found || n === faulty)) strip(g, strips[n], op.x + 0.008, TOP - 0.15, false);
      });
      g.text("ROUND 1", OPS[1].x + BOX / 2, -0.25, { size: 9, color: "gray", min: 100 });
      g.text("ROUND 2", OPS[4].x + BOX / 2, -0.25, { size: 9, color: "gray", min: 100 });
      if (hunting) strip(g, keyStrip, -1.4, -0.755, true);

      // the block on its way through
      if (phase < 1) g.dot(head, ROW, 3, "accent", 1);

      g.text("CIPHER", 1.42, -0.9, { size: 10, color: "soft", align: "right", min: 100 });
      g.begin().M(-1.44, -0.1).L(1.44, -0.1).stroke("line", 1, 1, [2, 5]);
      g.text("MODEL", 1.42, 0.02, { size: 10, color: "soft", align: "right", min: 100 });

      // the model: every weight as a line, every neuron lit by its activation
      for (l = 0; l < 3; l++) {
        for (j = 0; j < SIZES[l + 1]; j++) {
          for (i = 0; i < SIZES[l]; i++) {
            g.begin().M(COLS[l] + 0.034, nodeY(l, i)).L(COLS[l + 1] - 0.034, nodeY(l + 1, j));
            g.stroke("primary", 0.08 + 0.5 * Math.abs(weights[l][j][i]) * seen[l][i], 1);
          }
        }
      }
      g.begin();
      for (i = 0; i < SIZES[0]; i++) {
        g.M(COLS[0] - 0.2, nodeY(0, i)).L(COLS[0] - 0.05, nodeY(0, i));
        arrow(g, COLS[0] - 0.045, nodeY(0, i), 1, 0, 0.022);
      }
      g.M(COLS[3] + 0.05, nodeY(3, winner)).L(COLS[3] + 0.2, nodeY(3, winner));
      arrow(g, COLS[3] + 0.2, nodeY(3, winner), 1, 0, 0.022);
      g.stroke("primary", 0.7, 1.1);
      for (l = 0; l < 4; l++) {
        for (i = 0; i < SIZES[l]; i++) {
          g.begin().circle(COLS[l], nodeY(l, i), 0.034).fill("bg", 1).fill("accent", seen[l][i] * 0.85);
          g.stroke(l === 3 && i === winner ? "accent" : "primary", 1, l === 3 && i === winner ? 1.8 : 1.3);
        }
      }
      ["INPUT", "HIDDEN", "HIDDEN", "OUTPUT"].forEach(function (word, n) {
        g.text(word, COLS[n], 0.95, { size: 9, color: "gray", min: 100 });
      });
    }

    return {
      step: step,
      draw: draw,
      portal: function (env) {
        var op = OPS[env && env.found && faulty >= 0 ? faulty : 0];
        return { x: op.x + BOX / 2, y: ROW, s: 0.055, id: env && env.found && faulty >= 0 ? faulty : 0 };
      },
      // the model under the cipher is the way into the copied-model route
      doors: function () {
        return [{ route: "vision", x: 0, y: 0.53, w: 2.1, h: 0.9, tag: "ne" }];
      },
      parts: function () {
        return OPS.map(function (op, j) {
          return {
            id: j, x: op.x + BOX / 2, y: ROW, w: BOX + 0.02, h: TALL + 0.02, tag: op.tag === "MIX" ? "nw" : "ne", lead: 0.085,
            name: op.tag + " " + op.round,
            reading: "activity matches the key in " + agree(j) + " of " + strips[j].length + " samples"
          };
        });
      },
      arm: function (pick) {
        faulty = pick ? pick(OPS.length) : -1;
        keyStrip = [];
        strips = OPS.map(function () { return []; });
      },
      fault: function () { return faulty; }
    };
  }

  // ── 03 Architecture: a system-on-chip, its blocks on one bus ────────────────

  function architecture() {
    var BLOCKS = [
      { id: "cpu", tag: "CPU", x: -1.24, y: -0.74, w: 1.4, h: 0.64, tap: -0.54 },
      { id: "cache", tag: "CACHE", x: 0.3, y: -0.74, w: 0.44, h: 0.64, tap: 0.52 },
      { id: "memory", tag: "MEMORY", x: 0.88, y: -0.74, w: 0.36, h: 0.64, tap: 1.06 },
      { id: "cipher", tag: "CIPHER CORE", x: -1.24, y: 0.24, w: 0.5, h: 0.5, tap: -0.99 },
      { id: "accel", tag: "ACCELERATOR", x: -0.64, y: 0.24, w: 0.66, h: 0.5, tap: -0.31 },
      { id: "radio", tag: "RADIO", x: 0.12, y: 0.24, w: 0.3, h: 0.5, tap: 0.27 },
      { id: "sensors", tag: "SENSORS", x: 0.52, y: 0.24, w: 0.26, h: 0.5, tap: 0.65 },
      { id: "power", tag: "POWER", x: 0.88, y: 0.24, w: 0.36, h: 0.22, tap: 1.06 },
      { id: "clock", tag: "CLOCK", x: 0.88, y: 0.52, w: 0.36, h: 0.22 }
    ];
    var STAGES = ["IF", "ID", "EX", "MEM", "WB"];
    var STAGE_X = -1.16, STAGE_W = 0.2, STAGE_GAP = 0.26, STAGE_Y = -0.52, STAGE_H = 0.28;
    var WORDS = ["ADD", "XOR", "LD", "ST", "AND", "SHL", "BR", "SUB"];
    var BUS = 0.06;
    var BEAT = 0.5; // seconds for an instruction to move one stage
    // The parts that hold a value on the radio route: the execute stage stands
    // for the processor. The first four can hold a key, and a fault trace plants
    // its fault in one of them.
    var KEYED = 4;
    // On the flight-control route the fault sits in a block the control loop
    // runs through: the processor, its cache, memory, or the sensors (the first
    // four of TIMED, below).
    var LOOPED = 4;
    var HOLDERS = [
      { id: 0, name: "EX", x: -0.54, y: -0.38, w: 0.2, h: 0.28, tag: "ne", lead: 0.135, cx: -0.6, cy: -0.335 },
      { id: 1, name: "CACHE", x: 0.52, y: -0.42, w: 0.44, h: 0.64, tag: "ne", cx: 0.565, cy: -0.21 },
      { id: 2, name: "MEMORY", x: 1.06, y: -0.42, w: 0.36, h: 0.64, tag: "nw", cx: 1.065, cy: -0.21 },
      { id: 3, name: "CIPHER CORE", x: -0.99, y: 0.49, w: 0.5, h: 0.5, tag: "nw", cx: -0.875, cy: 0.27 },
      { id: 4, name: "RADIO", x: 0.27, y: 0.49, w: 0.3, h: 0.5, tag: "ne", cx: 0.16, cy: 0.63 },
      { id: 5, name: "SENSORS", x: 0.65, y: 0.49, w: 0.26, h: 0.5, tag: "ne", cx: 0.587, cy: 0.63 }
    ];
    // the accelerator's processing elements, two rows of four
    var PES = [];
    for (var pe = 0; pe < 8; pe++) {
      PES.push({ id: pe, name: "PE " + (pe + 1), x: -0.55 + (pe % 4) * 0.15, y: 0.42 + Math.floor(pe / 4) * 0.16, s: 0.1 });
    }
    var RUN = 1.6; // seconds for one run of the accelerator
    var RUNS = 6; // runs kept for the probes
    // the blocks a clock reaches on the flight-control route; the first four can carry the fault
    var TIMED = [
      { id: 0, block: 0, name: "CPU" }, { id: 1, block: 1, name: "CACHE" }, { id: 2, block: 2, name: "MEMORY" },
      { id: 3, block: 6, name: "SENSORS" }, { id: 4, block: 3, name: "CIPHER CORE" }, { id: 5, block: 4, name: "ACCELERATOR" },
      { id: 6, block: 5, name: "RADIO" }
    ];
    var SPINE = 0.8; // the clock's trunk runs under the lower blocks, and along y = -SPINE over the upper ones
    // where each route enters the next layer when no fault trace is on, and so
    // where its door stands for a visitor on another route
    var DOORS = {
      radio: { x: -0.99, y: 0.49, w: 0.5, h: 0.5, id: 3, tag: "nw" },
      vision: { x: -0.31, y: 0.49, w: 0.66, h: 0.5, id: 90, tag: "ne" },
      schedule: { x: -0.54, y: -0.38, w: 0.2, h: 0.28, id: 2, tag: "ne", lead: 0.135 },
      flight: { x: 1.06, y: 0.63, w: 0.36, h: 0.22, id: 91, tag: "sw" }
    };

    var rand = random(59);
    var clock = 0, beat = 0;
    var faulty = -1;
    // The route decides what the fault does: on "radio" one block holds a value
    // in the clear, on "vision" one element of the accelerator multiplies in the
    // same order on every run, on "schedule" one stage of the processor draws
    // more power on one path of a branch, and on "flight" the clock of one block
    // loses part of a cycle whenever the supply sags.
    var mode = "radio";
    var pipe = ["ADD", "LD", "XOR", "ST", "AND"];
    var operand = 0x3a;
    var tokens = [];
    var path = 0, power = [0, 0, 0, 0, 0], sums = [], seen = [0, 0];
    var runClock = 0, orders = [], logs = [];
    var sag = 0, sagWait = 2, cut = [], glitch = 0;

    function resetCounts() {
      sums = STAGES.map(function () { return [0, 0]; });
      seen = [0, 0];
      logs = PES.map(function () { return []; });
      cut = TIMED.map(function () { return 0; });
    }
    resetCounts();

    function order(fixed) {
      if (fixed) return [0, 1, 2, 3];
      var list = [0, 1, 2, 3], n, j, t;
      for (n = 3; n > 0; n--) {
        j = Math.floor(rand() * (n + 1));
        t = list[n]; list[n] = list[j]; list[j] = t;
      }
      return list;
    }
    orders = PES.map(function () { return order(false); });

    function route(from, to) {
      var a = BLOCKS[from], b = BLOCKS[to];
      var ay = a.y < 0 ? a.y + a.h : a.y, by = b.y < 0 ? b.y + b.h : b.y;
      return [[a.tap, ay], [a.tap, BUS], [b.tap, BUS], [b.tap, by]];
    }

    function along(path, u) {
      var total = 0, n, length, lengths = [];
      for (n = 1; n < path.length; n++) {
        length = Math.abs(path[n][0] - path[n - 1][0]) + Math.abs(path[n][1] - path[n - 1][1]);
        lengths.push(length);
        total += length;
      }
      var left = u * total;
      for (n = 0; n < lengths.length; n++) {
        if (left <= lengths[n] || n === lengths.length - 1) {
          var t = lengths[n] ? clamp(left / lengths[n], 0, 1) : 0;
          return [path[n][0] + (path[n + 1][0] - path[n][0]) * t, path[n][1] + (path[n + 1][1] - path[n][1]) * t];
        }
        left -= lengths[n];
      }
      return path[0];
    }

    function step(dt) {
      clock += dt;
      while (clock >= beat * BEAT) {
        beat += 1;
        pipe.pop();
        pipe.unshift(WORDS[Math.floor(rand() * WORDS.length)]);
        operand = Math.floor(rand() * 256);
        // a load or a store reaches for memory; now and then two other blocks talk
        var word = pipe[3];
        if (word === "LD") tokens.push({ path: route(rand() < 0.6 ? 1 : 2, 0), u: 0 });
        else if (word === "ST") tokens.push({ path: route(0, rand() < 0.6 ? 1 : 2), u: 0 });
        if (rand() < 0.4) {
          var pairs = [[3, 5], [6, 0], [5, 3], [0, 3], [3, 0], [0, 4], [4, 1]];
          var pair = pairs[Math.floor(rand() * pairs.length)];
          tokens.push({ path: route(pair[0], pair[1]), u: 0 });
        }
        // the program branches each beat, one way or the other, with the same work on each path
        path = rand() < 0.5 ? 0 : 1;
        seen[path] += 1;
        STAGES.forEach(function (stage, n) {
          power[n] = 0.42 + rand() * 0.2 + (mode === "schedule" && n === faulty && path ? 0.3 : 0);
          sums[n][path] += power[n];
        });
      }
      tokens.forEach(function (token) { token.u += dt * 0.9; });
      tokens = tokens.filter(function (token) { return token.u < 1; });

      // each run of the accelerator: every element shuffles the order of its four products
      runClock += dt;
      if (runClock >= RUN) {
        runClock -= RUN;
        PES.forEach(function (item, n) {
          orders[n] = order(mode === "vision" && n === faulty);
          logs[n].push(orders[n].join(""));
          if (logs[n].length > RUNS) logs[n].shift();
        });
      }

      // now and then the supply sags; on the flight-control route one block's clock loses part of a cycle
      sagWait -= dt;
      sag = Math.max(0, sag - dt * 2.5);
      glitch = Math.max(0, glitch - dt * 2);
      if (sagWait <= 0) {
        sagWait = 1.6 + rand() * 1.4;
        sag = 1;
        if (mode === "flight" && faulty >= 0) {
          glitch = 1;
          cut[faulty] += 1;
        }
      }
    }

    // two small cells that show a value: masked, or readable
    function cells(g, holder, clear) {
      var n, x;
      for (n = 0; n < 2; n++) {
        x = holder.cx + n * 0.065;
        g.begin().rect(x, holder.cy, 0.055, 0.07);
        if (clear) {
          g.fill("bg", 1).stroke("accent", 1, 1.4);
          g.text(hexByte(operand).charAt(n), x + 0.0275, holder.cy + 0.037, { size: 9, color: "accent", min: 150 });
        } else {
          g.fill("primary", 0.5).stroke("primary", 0.9, 1);
          g.begin().M(x, holder.cy + 0.07).L(x + 0.055, holder.cy).stroke("bg", 0.9, 1);
        }
      }
    }

    // one level of the clock's square wave, kept inside its block
    function wave(g, a, b, y) {
      a = Math.max(a, 0.92);
      b = Math.min(b, 1.2);
      if (b > a) g.M(a, y).L(b, y);
    }

    // the stub where the clock reaches a block, from the trunk above or below it
    function stub(item) {
      var block = BLOCKS[item.block];
      var x = block.tap != null ? block.tap + (block.y < 0 ? 0.08 : 0.05) : block.x + block.w / 2;
      return block.y < 0 ? [[x, -SPINE], [x, block.y]] : [[x, SPINE], [x, block.y + block.h]];
    }

    function draw(g, env) {
      var hunting = env && env.hunt;
      var slide = clamp((clock - (beat - 1) * BEAT) / BEAT, 0, 1);
      var n, x, y;

      // traces running off the board, and the pins they reach
      g.begin();
      for (n = 0; n < 16; n++) {
        x = -1.2 + n * 0.16;
        g.M(x, -0.86).L(x, -0.93).M(x, 0.86).L(x, 0.93);
      }
      for (n = 0; n < 10; n++) {
        y = -0.72 + n * 0.16;
        g.M(-1.36, y).L(-1.43, y).M(1.36, y).L(1.43, y);
      }
      g.stroke("primary", 0.75, 1.2);
      g.begin();
      for (n = 0; n < 10; n += 2) {
        y = -0.72 + n * 0.16;
        g.M(-1.43, y).L(-1.6, y).L(-1.76, y + 0.16).L(-2.6, y + 0.16);
        g.M(1.43, y).L(1.6, y).L(1.76, y - 0.16).L(2.6, y - 0.16);
      }
      g.stroke("primary", 0.22, 1);

      // the chip, and the dot that marks its first pin
      g.begin().round(-1.36, -0.86, 2.72, 1.72, 0.05).fill("bg", 0.85).stroke("primary", 1, 1.5);
      g.dot(-1.3, -0.8, 2, "primary", 0.9);

      // the clock's tree, drawn on the flight-control route
      if (mode === "flight") {
        g.begin();
        chain(g, [[0.88, 0.69], [0.84, 0.69], [0.84, SPINE], [-1.3, SPINE], [-1.3, -SPINE], [1.06 + 0.08, -SPINE]]);
        TIMED.forEach(function (item) { chain(g, stub(item)); });
        g.stroke("primary", 0.55, 1, [3, 3], -clock * 30);
        if (faulty >= 0 && glitch > 0) {
          g.begin();
          chain(g, stub(TIMED[faulty]));
          g.stroke("accent", glitch, 2.2);
        }
      }

      // the bus, and a tap to each block
      g.begin().M(-1.24, BUS - 0.02).L(1.24, BUS - 0.02).M(-1.24, BUS + 0.02).L(1.24, BUS + 0.02);
      BLOCKS.forEach(function (block) {
        if (block.tap == null) return;
        if (block.y < 0) g.M(block.tap, block.y + block.h).L(block.tap, BUS - 0.02);
        else g.M(block.tap, BUS + 0.02).L(block.tap, block.y);
      });
      g.stroke("primary", 0.8, 1.2);
      g.text("BUS", 1.3, BUS, { size: 8.5, color: "gray", min: 170 });

      BLOCKS.forEach(function (block) {
        g.begin().rect(block.x, block.y, block.w, block.h).fill("bg", 1).stroke("primary", 1, 1.4);
        // a name too long for a narrow block on a small screen is set smaller
        var room = (block.w - 0.06) * g.k, need = block.tag.length * 5.9;
        var size = need > room ? Math.max(7, (9 * room) / need) : 9;
        g.text(block.tag, block.x + 0.04, block.y + 0.07, { size: size, color: "text", align: "left", min: 100 });
      });

      // the processor: five stages, a latch between each pair, and the write-back path
      g.begin();
      for (n = 0; n < 4; n++) {
        x = STAGE_X + n * STAGE_GAP + STAGE_W;
        g.M(x, -0.38).L(x + 0.06, -0.38);
        g.M(x + 0.03, STAGE_Y + 0.03).L(x + 0.03, STAGE_Y + STAGE_H - 0.03);
      }
      g.M(-1.24, -0.38).L(STAGE_X, -0.38);
      g.M(-0.02, STAGE_Y + STAGE_H).L(-0.02, -0.16).L(-0.8, -0.16).L(-0.8, STAGE_Y + STAGE_H);
      arrow(g, -0.8, STAGE_Y + STAGE_H, 0, -1);
      g.stroke("primary", 0.7, 1.1);
      STAGES.forEach(function (stage, index) {
        var left = STAGE_X + index * STAGE_GAP;
        var busy = index === 2;
        g.begin().rect(left, STAGE_Y, STAGE_W, STAGE_H).fill("bg", 1).stroke(busy ? "accent" : "primary", 1, busy ? 1.7 : 1.3);
        g.text(stage, left + STAGE_W / 2, STAGE_Y + 0.06, { size: 9, color: busy ? "accent" : "soft", min: 100 });
        g.text(pipe[index], left + STAGE_W / 2, STAGE_Y + 0.145, { size: 8.5, color: "gray", min: 100 });
        if (mode === "schedule") {
          // the power each stage draws on this beat
          g.begin().rect(left + 0.03, STAGE_Y + 0.205, (STAGE_W - 0.06) * power[index], 0.03).fill("primary", 0.85);
          g.begin().rect(left + 0.03, STAGE_Y + 0.205, STAGE_W - 0.06, 0.03).stroke("primary", 0.45, 1);
        }
      });
      if (mode === "schedule") {
        g.text("BRANCH: PATH " + (path ? "B" : "A"), -1.2, -0.13, { size: 9, color: "accent", align: "left", min: 120 });
        g.text("POWER PER STAGE", 0.12, -0.13, { size: 8.5, color: "gray", align: "right", min: 150 });
      }
      // each instruction as a mark sliding from one stage to the next
      for (n = 0; n < 5; n++) {
        x = STAGE_X + (n - 1 + slide) * STAGE_GAP + STAGE_W / 2;
        if (x > STAGE_X && x < STAGE_X + 4 * STAGE_GAP + STAGE_W) g.dot(x, STAGE_Y - 0.06, 2.4, n === 2 ? "accent" : "primary", 0.9);
      }

      // the cache: tags beside lines of data. Memory: rows of words.
      g.begin();
      for (n = 0; n < 7; n++) {
        y = -0.58 + n * 0.07;
        g.M(0.34, y).L(0.7, y);
        g.M(0.92, y).L(1.2, y);
      }
      g.M(0.44, -0.58).L(0.44, -0.16).M(1.013, -0.58).L(1.013, -0.16).M(1.107, -0.58).L(1.107, -0.16);
      g.stroke("primary", 0.5, 1);
      g.begin().rect(0.34, -0.58 + ((beat * 3) % 6) * 0.07, 0.36, 0.07).fill("accent", 0.28);
      g.begin().rect(0.92 + (beat % 3) * 0.0935, -0.58 + ((beat * 5) % 6) * 0.07, 0.0935, 0.07).fill("accent", 0.28);

      // the cipher core: a block of state and the round that works on it
      g.begin();
      for (n = 0; n <= 4; n++) {
        g.M(-1.19, 0.4 + n * 0.05).L(-0.99, 0.4 + n * 0.05);
        g.M(-1.19 + n * 0.05, 0.4).L(-1.19 + n * 0.05, 0.6);
      }
      g.rect(-0.93, 0.44, 0.12, 0.12);
      g.M(-0.99, 0.5).L(-0.93, 0.5);
      g.M(-0.87, 0.56).L(-0.87, 0.66).L(-1.09, 0.66).L(-1.09, 0.6);
      arrow(g, -1.09, 0.6, 0, -1, 0.024);
      g.stroke("primary", 0.6, 1);
      g.begin().rect(-1.19 + (beat % 4) * 0.05, 0.4 + (Math.floor(beat / 4) % 4) * 0.05, 0.05, 0.05).fill("accent", 0.5);

      // the accelerator: weights enter from the left, sums run down the columns
      var u = runClock / RUN;
      g.begin();
      [0.47, 0.63].forEach(function (row) { g.M(-0.64, row).L(-0.6, row); });
      PES.forEach(function (item, k) {
        if (k % 4 < 3) g.M(item.x + item.s / 2, item.y + 0.05).L(item.x + item.s / 2 + 0.05, item.y + 0.05);
        if (k < 4) g.M(item.x, item.y + item.s).L(item.x, item.y + 0.16);
      });
      g.stroke("primary", 0.55, 1);
      PES.forEach(function (item, k) {
        var left = item.x - item.s / 2, top = item.y;
        g.begin().rect(left, top, item.s, item.s).fill("bg", 1).stroke("primary", 0.95, 1.2);
        // the four products, lit in the order this element works through them on this run
        orders[k].forEach(function (product, slot) {
          var on = u * 4 >= slot && u * 4 < slot + 1.4;
          g.begin().rect(left + 0.015 + (product % 2) * 0.037, top + 0.015 + Math.floor(product / 2) * 0.037, 0.032, 0.032);
          if (on) g.fill("accent", 0.85); else g.stroke("primary", 0.45, 1);
        });
      });

      // the radio: a carrier, and an antenna
      g.begin();
      for (n = 0; n <= 14; n++) {
        x = 0.16 + n * 0.01;
        y = 0.52 + 0.045 * Math.sin(n * 0.6 + clock * 5);
        if (n) g.L(x, y); else g.M(x, y);
      }
      g.M(0.35, 0.66).L(0.35, 0.4).M(0.35, 0.48).L(0.3, 0.4).M(0.35, 0.48).L(0.4, 0.4);
      g.stroke("primary", 0.65, 1.1);

      // the sensors: a gyroscope
      g.begin().circle(0.65, 0.48, 0.055);
      g.M(0.58, 0.48).L(0.72, 0.48).M(0.65, 0.41).L(0.65, 0.55);
      g.M(0.65 + 0.035 * Math.cos(clock * 1.7), 0.48 + 0.035 * Math.sin(clock * 1.7)).L(0.65, 0.48);
      g.stroke("primary", 0.65, 1.1);

      // power: a cell and a regulator; its level dips when the supply sags
      g.begin();
      g.M(0.94, 0.39).L(0.94, 0.43).M(0.96, 0.375).L(0.96, 0.445);
      g.M(0.96, 0.41).L(1.0, 0.41).rect(1.0, 0.385, 0.08, 0.05).M(1.08, 0.41).L(1.18, 0.41);
      g.stroke("primary", 0.65, 1.1);
      var level = 0.07 * (1 - 0.45 * sag);
      g.begin().rect(1.19, 0.44 - level, 0.025, level).fill(sag > 0.3 ? "accent" : "primary", 0.75);
      // the clock: a square wave on its way out
      var P = 0.06, shift = (clock * 0.1) % P;
      g.begin();
      for (n = -1; n < 6; n++) {
        var rise = 0.92 + n * P + shift, fall = rise + P / 2;
        wave(g, rise, fall, 0.63);
        wave(g, fall, rise + P, 0.69);
        [rise, fall].forEach(function (edge) { if (edge >= 0.92 && edge <= 1.2) g.M(edge, 0.63).L(edge, 0.69); });
      }
      g.stroke("primary", 0.7, 1.1);

      // words on the bus
      tokens.forEach(function (token) {
        var at = along(token.path, token.u);
        g.begin().rect(at[0] - 0.02, at[1] - 0.02, 0.04, 0.04).fill("accent", 1);
      });

      if (hunting && mode === "radio") {
        HOLDERS.forEach(function (holder) { cells(g, holder, holder.id === faulty); });
      }
    }

    function parts() {
      if (mode === "vision") {
        return PES.map(function (item) {
          var log = logs[item.id], changes = 0;
          for (var k = 1; k < log.length; k++) if (log[k] !== log[k - 1]) changes += 1;
          return {
            id: item.id, x: item.x, y: item.y + item.s / 2, w: item.s + 0.02, h: item.s + 0.02, tag: item.id < 4 ? "nw" : "sw", lead: 0.1,
            name: item.name,
            reading: log.length > 1 && !changes
              ? "multiplied in the same order on all of the last " + log.length + " runs"
              : "changed its order on " + changes + " of the last " + Math.max(0, log.length - 1) + " runs"
          };
        });
      }
      if (mode === "schedule") {
        return STAGES.map(function (stage, n) {
          var a = seen[0] ? sums[n][0] / seen[0] : 0, b = seen[1] ? sums[n][1] / seen[1] : 0;
          var more = a ? Math.round(((b - a) / a) * 100) : 0;
          return {
            id: n, x: STAGE_X + n * STAGE_GAP + STAGE_W / 2, y: STAGE_Y + STAGE_H / 2, w: STAGE_W + 0.02, h: STAGE_H + 0.02,
            tag: n < 3 ? "ne" : "nw", lead: 0.135, name: stage,
            reading: Math.abs(more) >= 20
              ? "draws " + Math.abs(more) + " percent more power on path " + (more > 0 ? "B" : "A")
              : "draws the same power on either path"
          };
        });
      }
      if (mode === "flight") {
        return TIMED.map(function (item) {
          var block = BLOCKS[item.block];
          return {
            id: item.id, x: block.x + block.w / 2, y: block.y + block.h / 2, w: block.w, h: block.h,
            tag: block.y < 0 ? "ne" : "sw", name: item.name,
            reading: cut[item.id]
              ? "its clock lost part of a cycle " + cut[item.id] + (cut[item.id] === 1 ? " time" : " times") + " when the supply sagged"
              : "every clock cycle full length"
          };
        });
      }
      return HOLDERS.map(function (holder) {
        return {
          id: holder.id, x: holder.x, y: holder.y, w: holder.w, h: holder.h, tag: holder.tag, lead: holder.lead, name: holder.name,
          reading: holder.id === faulty ? "holds operand " + hexByte(operand) + " in the clear" : "holds a masked value"
        };
      });
    }

    return {
      step: step,
      draw: draw,
      portal: function (env) {
        var found = env && env.found && faulty >= 0;
        if (found) {
          var part = null;
          parts().forEach(function (item) { if (item.id === faulty) part = item; });
          if (part) return { x: part.x, y: part.y, s: 0.05, id: part.id };
        }
        var door = DOORS[mode];
        return { x: door.x, y: door.y, s: 0.05, id: door.id, w: door.w, h: door.h, tag: door.tag, lead: door.lead };
      },
      // the ways into the other routes, from this drawing at rest
      doors: function () {
        return Object.keys(DOORS).filter(function (id) { return id !== mode; }).map(function (id) {
          var door = DOORS[id];
          return { route: id, x: door.x, y: door.y, w: door.w, h: door.h, tag: door.tag, lead: door.lead };
        });
      },
      parts: parts,
      arm: function (pick) {
        var n = mode === "vision" ? PES.length : mode === "schedule" ? STAGES.length : mode === "flight" ? LOOPED : KEYED;
        faulty = pick ? pick(n) : -1;
        resetCounts();
      },
      fault: function () { return faulty; },
      route: function (id) {
        mode = id;
        resetCounts();
      }
    };
  }

  // ── 02 Logic: a netlist of six gates and two flip-flops ─────────────────────

  function logic() {
    var GATES = [
      { tag: "G1", kind: "XOR", x: -0.8, y: -0.6 },
      { tag: "G2", kind: "NAND", x: -0.8, y: -0.21 },
      { tag: "G3", kind: "AND", x: -0.2, y: -0.445 },
      { tag: "G4", kind: "OR", x: -0.2, y: 0.12 },
      { tag: "G5", kind: "XOR", x: 0.4, y: -0.4 },
      { tag: "G6", kind: "NOT", x: 0.4, y: 0.12 }
    ];
    var FLOPS = [{ tag: "FF0", x: 0.8, y: -0.5 }, { tag: "FF1", x: 0.8, y: 0.02 }];
    // every net: the wires that carry it, and the dots where they branch
    var NETS = {
      a: { wires: [[[-1.3, -0.645], [-0.88, -0.645]]] },
      b: { wires: [[[-1.3, -0.255], [-0.9, -0.255]]] },
      c: { wires: [[[-1.3, -0.165], [-0.9, -0.165]]] },
      d: { wires: [[[-1.3, 0.165], [-0.28, 0.165]]] },
      n1: { wires: [[[-0.7, -0.6], [-0.5, -0.6], [-0.5, -0.49], [-0.3, -0.49]]] },
      n2: {
        wires: [[[-0.668, -0.21], [-0.56, -0.21]], [[-0.56, 0.075], [-0.56, -0.4], [-0.3, -0.4]], [[-0.56, 0.075], [-0.28, 0.075]]],
        dots: [[-0.56, -0.21]]
      },
      n3: { wires: [[[-0.1, -0.445], [0.32, -0.445]]] },
      n4: { wires: [[[-0.1, 0.12], [0.32, 0.12]]] },
      n5: { wires: [[[0.5, -0.4], [0.8, -0.4]]] },
      n6: { wires: [[[0.492, 0.12], [0.8, 0.12]]] },
      q0: {
        wires: [[[1.04, -0.4], [1.3, -0.4]], [[1.16, -0.4], [1.16, -0.86], [-1.02, -0.86], [-1.02, -0.555], [-0.88, -0.555]]],
        dots: [[1.16, -0.4]]
      },
      q1: {
        wires: [[[1.04, 0.12], [1.3, 0.12]], [[1.22, 0.12], [1.22, 0.52], [0.2, 0.52], [0.2, -0.355], [0.32, -0.355]]],
        dots: [[1.22, 0.12]]
      },
      clk: {
        wires: [[[-1.3, 0.72], [0.68, 0.72], [0.68, -0.28], [0.8, -0.28]], [[0.68, 0.24], [0.8, 0.24]]],
        dots: [[0.68, 0.24]]
      }
    };
    // where an unlisted gate can hide: the two nets it taps, each with the wire
    // that reaches the gate and the dot where that wire leaves the net
    var SPOTS = [
      {
        x: 0.44, y: -0.7, tag: "e",
        taps: [
          { net: "q0", wire: [[0.28, -0.86], [0.28, -0.745], [0.34, -0.745]], dot: [0.28, -0.86] },
          { net: "n3", wire: [[0.14, -0.445], [0.14, -0.655], [0.34, -0.655]], dot: [0.14, -0.445] }
        ]
      },
      {
        x: 0.95, y: 0.72, tag: "e",
        taps: [
          { net: "q1", wire: [[0.8, 0.52], [0.8, 0.675], [0.85, 0.675]], dot: [0.8, 0.52] },
          { net: "clk", wire: [[0.68, 0.72], [0.76, 0.72], [0.76, 0.765], [0.85, 0.765]], dot: [0.68, 0.72] }
        ]
      },
      {
        x: 0.42, y: 0.36, tag: "w",
        taps: [
          { net: "n4", wire: [[0.27, 0.12], [0.27, 0.315], [0.32, 0.315]], dot: [0.27, 0.12] },
          { net: "q1", wire: [[0.3, 0.52], [0.3, 0.405], [0.32, 0.405]], dot: [0.3, 0.52] }
        ]
      }
    ];
    var STEP = 0.62; // seconds between changes of the clock
    // On the schedule route the lower half shows the scheduler's six states and
    // the change from each to the next. The designer gave them codes in which
    // each change flips one bit of the state register (a Gray code), so every
    // change draws the same power.
    var STATES = 6, ROW = 0.5, PITCH = 0.2, LEFT = -1.18;
    var GRAY = ["000", "001", "011", "111", "110", "100"];
    var FLAWED = ["000", "001", "011", "010", "110", "111"]; // the last change back to the first flips three bits

    var rand = random(73);
    var clock = 0, edges = 0;
    var faulty = -1;
    // The route decides what the fault is: on "radio" a gate the netlist does
    // not list, on "schedule" one change of the scheduler's state that flips
    // three bits where every other flips one, and on "flight" a flip-flop that
    // captures its input before it settles whenever a clock cycle runs short.
    var mode = "radio";
    var v = { a: 0, b: 1, c: 1, d: 0, clk: 0, q0: 0, q1: 0 };
    var state = 0, flash = 0, codes = GRAY.slice();
    var glitchWait = 4, glitch = 0, early = [0, 0], wrong = [0, 0];
    var wave = [], sampled = 0; // the clock's recent levels, for the strip on the flight-control route
    var RATE = 30; // samples of the clock a second

    function settle() {
      v.n1 = v.a ^ v.q0;
      v.n2 = v.b & v.c ? 0 : 1;
      v.n3 = v.n1 & v.n2;
      v.n4 = v.n2 | v.d;
      v.n5 = v.n3 ^ v.q1;
      v.n6 = v.n4 ? 0 : 1;
    }
    settle();

    function flips(from, to) {
      var n = 0;
      for (var k = 0; k < 3; k++) if (codes[from].charAt(k) !== codes[to].charAt(k)) n += 1;
      return n;
    }

    // the codes of the six states: the designer's, or one with the flaw at the change after "bad"
    function encode(bad) {
      codes = [];
      for (var n = 0; n < STATES; n++) codes.push(GRAY[n]);
      if (bad < 0) return;
      for (n = 0; n < STATES; n++) codes[(bad + 1 + n) % STATES] = FLAWED[n];
    }

    function step(dt) {
      clock += dt;
      flash = Math.max(0, flash - dt * 1.6);
      glitch = Math.max(0, glitch - dt * 2.4);
      wrong[0] = Math.max(0, wrong[0] - dt * 1.5);
      wrong[1] = Math.max(0, wrong[1] - dt * 1.5);
      glitchWait -= dt;
      while (clock >= edges * STEP) {
        edges += 1;
        v.clk = v.clk ? 0 : 1;
        if (v.clk) {
          // the rising edge: both flip-flops take their inputs at once
          var d0 = v.n5, d1 = v.n6;
          v.q0 = d0;
          v.q1 = d1;
          state = (state + 1) % STATES;
          flash = 1;
          if (glitchWait <= 0) {
            // now and then the clock cuts a cycle short, and a slow path has not settled
            glitchWait = 3 + rand() * 3;
            glitch = 1;
            if (mode === "flight" && faulty >= 6) {
              early[faulty - 6] += 1;
              wrong[faulty - 6] = 1;
            }
          }
        } else {
          // the falling edge: one input changes
          var name = ["a", "b", "c", "d"][Math.floor(rand() * 4)];
          v[name] = v[name] ? 0 : 1;
        }
        settle();
      }
      while (sampled < clock * RATE) {
        sampled += 1;
        wave.push(v.clk + (glitch > 0.85 ? 2 : 0));
      }
      if (wave.length > 90) wave.splice(0, wave.length - 90);
    }

    function gate(g, kind, x, y) {
      g.begin();
      if (kind === "AND" || kind === "NAND") {
        g.M(x - 0.1, y - 0.08).L(x + 0.02, y - 0.08).arc(x + 0.02, y, 0.08, -Math.PI / 2, Math.PI / 2).L(x - 0.1, y + 0.08).Z();
        if (kind === "NAND") g.circle(x + 0.116, y, 0.016);
      } else if (kind === "OR" || kind === "XOR") {
        g.M(x - 0.1, y - 0.08).Q(x + 0.04, y - 0.08, x + 0.1, y).Q(x + 0.04, y + 0.08, x - 0.1, y + 0.08).Q(x - 0.05, y, x - 0.1, y - 0.08).Z();
      } else {
        g.M(x - 0.08, y - 0.07).L(x + 0.06, y).L(x - 0.08, y + 0.07).Z();
        g.circle(x + 0.076, y, 0.016);
      }
      g.fill("bg", 1).stroke("primary", 1, 1.4);
      if (kind === "XOR") {
        g.begin().M(x - 0.13, y - 0.08).Q(x - 0.08, y, x - 0.13, y + 0.08).stroke("primary", 1, 1.4);
      }
    }

    function wires(g, net, value) {
      g.begin();
      net.wires.forEach(function (wire) { chain(g, wire); });
      g.stroke(value ? "accent" : "primary", value ? 0.95 : 0.5, value ? 1.6 : 1.2);
      (net.dots || []).forEach(function (dot) {
        g.dot(dot[0], dot[1], 2.4, value ? "accent" : "primary", value ? 1 : 0.8);
      });
    }

    // the change from state n to the next, as an arc over the row; the change
    // from the last state back to the first arcs over all the others
    function change(n) {
      var x0 = LEFT + n * PITCH, x1 = LEFT + ((n + 1) % STATES) * PITCH;
      if (n < STATES - 1) return { x: (x0 + x1) / 2, y: ROW - 0.08, w: 0.16, h: 0.06, from: [x0 + 0.045, ROW - 0.025], to: [x1 - 0.045, ROW - 0.025], bend: ROW - 0.13 };
      return { x: (x0 + x1) / 2, y: ROW - 0.205, w: 0.36, h: 0.06, from: [x0, ROW - 0.05], to: [x1, ROW - 0.05], bend: ROW - 0.36 };
    }

    function states(g) {
      var n, last = (state + STATES - 1) % STATES;
      g.text("SCHEDULER STATES", -1.3, ROW + 0.16, { size: 9, color: "gray", align: "left", min: 100 });
      for (n = 0; n < STATES; n++) {
        var arc = change(n), bits = flips(n, (n + 1) % STATES);
        var lit = n === last ? flash : 0;
        var mid = (arc.from[0] + arc.to[0]) / 2;
        var dx = arc.to[0] - mid, dy = arc.to[1] - arc.bend, size = Math.sqrt(dx * dx + dy * dy);
        g.begin().M(arc.from[0], arc.from[1]).Q(mid, arc.bend, arc.to[0], arc.to[1]);
        g.stroke(lit ? "accent" : "primary", lit ? 0.35 + 0.65 * lit : 0.5, 1.1 + (lit ? bits * 1.1 * lit : 0));
        g.begin();
        arrow(g, arc.to[0], arc.to[1], dx / size, dy / size, 0.022);
        g.stroke("primary", 0.6, 1.1);
      }
      for (n = 0; n < STATES; n++) {
        var x = LEFT + n * PITCH;
        g.begin().circle(x, ROW, 0.05);
        if (n === state) g.fill("accent", 0.22).stroke("accent", 1, 1.8); else g.fill("bg", 1).stroke("primary", 0.7, 1.2);
        g.text("S" + n, x, ROW, { size: 8.5, color: n === state ? "accent" : "soft", min: 100 });
        g.text(codes[n], x, ROW + 0.085, { size: 8, color: "gray", min: 150 });
      }
    }

    function draw(g, env) {
      var hunting = env && env.hunt;
      var spot = hunting && mode === "radio" && faulty >= 0 ? SPOTS[faulty] : null;
      var held = v.q1 * 2 + v.q0;
      var n;

      // wires that run off the stage on each side
      g.begin();
      [-0.645, -0.255, -0.165, 0.165, 0.72].forEach(function (y) { g.M(-2.6, y).L(-1.47, y); });
      g.M(1.47, -0.4).L(2.6, -0.4).M(1.47, 0.12).L(2.6, 0.12);
      g.stroke("primary", 0.18, 1, [3, 4]);

      Object.keys(NETS).forEach(function (name) { wires(g, NETS[name], v[name]); });
      if (mode === "flight" && glitch > 0) {
        // a cycle cut short runs down the clock
        wires(g, { wires: NETS.clk.wires }, 1);
        g.begin();
        NETS.clk.wires.forEach(function (wire) { chain(g, wire); });
        g.stroke("accent", glitch, 3.2);
      }

      if (spot) {
        // the unlisted gate: it reads two nets, and its output leaves the design
        var out = v[spot.taps[0].net] & v[spot.taps[1].net];
        spot.taps.forEach(function (tap) {
          wires(g, { wires: [tap.wire], dots: [tap.dot] }, v[tap.net]);
        });
        wires(g, { wires: [[[spot.x + 0.1, spot.y], [spot.x + 0.19, spot.y]]] }, out);
        g.begin().circle(spot.x + 0.21, spot.y, 0.02).stroke(out ? "accent" : "primary", 1, 1.3);
        gate(g, "AND", spot.x, spot.y);
      }

      GATES.forEach(function (item) {
        gate(g, item.kind, item.x, item.y);
        g.text(item.tag, item.x - 0.015, item.y, { size: 8.5, color: "soft", min: 100 });
      });

      FLOPS.forEach(function (flop, index) {
        g.begin().rect(flop.x, flop.y, 0.24, 0.28).fill("bg", 1).stroke("primary", 1, 1.4);
        g.begin().M(flop.x, flop.y + 0.19).L(flop.x + 0.035, flop.y + 0.22).L(flop.x, flop.y + 0.25).stroke("primary", 1, 1.2);
        g.text("D", flop.x + 0.04, flop.y + 0.1, { size: 8.5, color: "gray", min: 100 });
        g.text("Q", flop.x + 0.2, flop.y + 0.1, { size: 8.5, color: "gray", min: 100 });
        g.text(flop.tag, flop.x + 0.12, flop.y - 0.022, { size: 9, color: "text", min: 100, base: "bottom" });
        g.begin().rect(flop.x + 0.09, flop.y + 0.07, 0.06, 0.06);
        if (index ? v.q1 : v.q0) g.fill("accent", 0.95); else g.stroke("primary", 0.6, 1);
        if (wrong[index] > 0) {
          // a value taken before it settled: the flip-flop holds a guess
          g.begin().rect(flop.x - 0.012, flop.y - 0.012, 0.264, 0.304).stroke("accent", wrong[index], 2, [3, 3]);
          g.text("?", flop.x + 0.12, flop.y + 0.2, { size: 10, color: "accent", alpha: wrong[index], min: 120 });
        }
      });

      ["a", "b", "c", "d"].forEach(function (name) {
        g.text(name, -1.36, NETS[name].wires[0][0][1], { size: 10, color: v[name] ? "accent" : "soft", min: 100 });
      });
      g.text("clk", -1.38, 0.72, { size: 10, color: v.clk ? "accent" : "soft", min: 100 });
      g.text("q0", 1.37, -0.4, { size: 10, color: v.q0 ? "accent" : "soft", min: 100 });
      g.text("q1", 1.37, 0.12, { size: 10, color: v.q1 ? "accent" : "soft", min: 100 });

      if (mode === "schedule") {
        states(g);
        return;
      }

      // the four states the two flip-flops can hold; the lit one is the state now
      g.text("STATE", -1.3, 0.47, { size: 9, color: "gray", align: "left", min: 100 });
      for (n = 0; n < 4; n++) {
        g.begin().circle(-0.92 + n * 0.22, 0.47, 0.068);
        if (n === held) g.fill("accent", 0.22).stroke("accent", 1, 1.8); else g.stroke("primary", 0.7, 1.2);
        g.text((n >> 1) + "" + (n & 1), -0.92 + n * 0.22, 0.472, { size: 9, color: n === held ? "accent" : "gray", min: 100 });
      }

      if (mode === "flight") {
        // the clock as a scope sees it, the newest sample on the right; a cut cycle shows in the accent color
        var x0 = -1.3, x1 = -0.2, y = 0.62;
        g.text("CLOCK", x0, y - 0.045, { size: 8.5, color: "gray", align: "left", min: 120 });
        g.begin();
        wave.forEach(function (level, k) {
          var x = x0 + (k / 89) * (x1 - x0);
          var top = y - (level % 2) * 0.05;
          if (k) g.L(x, top); else g.M(x, top);
        });
        g.stroke("primary", 0.85, 1.2);
        wave.forEach(function (level, k) {
          if (level < 2) return;
          var x = x0 + (k / 89) * (x1 - x0);
          g.begin().M(x, y).L(x, y - 0.07).stroke("accent", 0.9, 1.6);
        });
      }
    }

    function parts() {
      if (mode === "schedule") {
        var list = [];
        for (var n = 0; n < STATES; n++) {
          var arc = change(n), bits = flips(n, (n + 1) % STATES);
          list.push({
            id: n, x: arc.x, y: arc.y, w: arc.w, h: arc.h, tag: n < STATES - 1 ? "sw" : "ne",
            name: "S" + n + " to S" + ((n + 1) % STATES),
            reading: "flips " + bits + (bits === 1 ? " bit" : " bits") + " of the state register"
          });
        }
        return list;
      }
      var timed = mode === "flight";
      var items = GATES.map(function (item, index) {
        return {
          id: index, x: item.x, y: item.y, w: 0.27, h: 0.19, tag: "nw", name: item.tag,
          reading: item.kind + " gate, listed in the netlist" + (timed ? ", delay as designed" : "")
        };
      });
      FLOPS.forEach(function (flop, index) {
        items.push({
          id: 6 + index, x: flop.x + 0.12, y: flop.y + 0.14, w: 0.24, h: 0.28, name: flop.tag,
          reading: "flip-flop, listed in the netlist" + (!timed ? "" : early[index]
            ? ", captured its input before it settled " + early[index] + (early[index] === 1 ? " time" : " times")
            : ", captured each input after it settled")
        });
      });
      if (mode === "radio" && faulty >= 0) {
        items.push({
          id: 9, x: SPOTS[faulty].x, y: SPOTS[faulty].y, w: 0.27, h: 0.19, tag: SPOTS[faulty].tag,
          name: "No name", reading: "AND gate, absent from the netlist"
        });
      }
      return items;
    }

    return {
      step: step,
      draw: draw,
      portal: function (env) {
        var found = env && env.found && faulty >= 0;
        if (mode === "schedule") {
          if (found) {
            var arc = change(faulty);
            return { x: arc.x, y: arc.y, s: 0.06, id: faulty };
          }
          return { x: FLOPS[0].x + 0.12, y: FLOPS[0].y + 0.14, s: 0.06, id: 20, w: 0.24, h: 0.28 };
        }
        if (mode === "flight") {
          // the way down is the flip-flop: its clock comes from the generator below
          var flop = FLOPS[found ? faulty - 6 : 0];
          return { x: flop.x + 0.12, y: flop.y + 0.14, s: 0.06, id: found ? faulty : 6 };
        }
        if (found) return { x: SPOTS[faulty].x, y: SPOTS[faulty].y, s: 0.06, id: 9 };
        return { x: GATES[1].x, y: GATES[1].y, s: 0.06, id: 1 };
      },
      parts: parts,
      arm: function (pick) {
        faulty = !pick ? -1 : mode === "schedule" ? pick(STATES) : mode === "flight" ? 6 + pick(2) : pick(SPOTS.length);
        encode(mode === "schedule" ? faulty : -1);
        early = [0, 0];
      },
      fault: function () { return mode === "radio" && faulty >= 0 ? 9 : faulty; },
      route: function (id) {
        mode = id;
        encode(-1);
        early = [0, 0];
      }
    };
  }

  // ── 01 Silicon: one NAND gate as four transistors, and the current it draws ──

  function silicon() {
    var MOS = [
      { tag: "M1", p: true, x: -0.55, y: -0.45, top: -0.78, bottom: -0.14 },
      { tag: "M2", p: true, x: -0.05, y: -0.45, top: -0.78, bottom: -0.14 },
      { tag: "M3", p: false, x: -0.3, y: 0.14, top: -0.14, bottom: 0.36 },
      { tag: "M4", p: false, x: -0.3, y: 0.56, top: 0.36, bottom: 0.82 }
    ];
    var TAU0 = 0.07; // time for the output to settle through one transistor of the designed width
    var WIDE = 1.6; // the width of the transistor with the fault, against its design
    var RATE = 40; // samples a second
    var KEEP = 210; // samples on show
    var X0 = 0.92, X1 = 1.43; // the traces

    var rand = random(97);
    var clock = 0, sampled = 0, peak = 0;
    var faulty = -1;
    var a = 0, b = 1, volt = 1, up = 0, down = 0;
    var waitA = 0.4, waitB = 0.9;
    var trace = [];

    function width(index) {
      return index === faulty ? WIDE : 1;
    }

    function on(index) {
      return index === 0 ? !a : index === 1 ? !b : index === 2 ? !!a : !!b;
    }

    function step(dt) {
      clock += dt;
      waitA -= dt;
      waitB -= dt;
      if (waitA <= 0) { a = a ? 0 : 1; waitA = 0.45 + rand() * 0.9; }
      if (waitB <= 0) { b = b ? 0 : 1; waitB = 0.45 + rand() * 0.9; }

      // two transistors in parallel pull the output up; two in series pull it down
      var pull = (a ? 0 : width(0)) + (b ? 0 : width(1));
      var sink = a && b ? 1 / (1 / width(2) + 1 / width(3)) : 0;
      up = pull * (1 - volt);
      down = sink * volt;
      if (pull) volt += (1 - volt) * (1 - Math.exp((-pull * dt) / TAU0));
      if (sink) volt -= volt * (1 - Math.exp((-sink * dt) / TAU0));
      peak = Math.max(peak, up + down);
      while (sampled < clock * RATE) {
        sampled += 1;
        trace.push({ a: a, b: b, v: volt, i: peak });
        peak = 0;
      }
      if (trace.length > KEEP) trace.splice(0, trace.length - KEEP);
    }

    function transistor(g, m, index) {
      var x = m.x, y = m.y;
      var wide = index === faulty;
      var live = on(index);
      g.begin();
      g.M(x, m.top).L(x, y - 0.06).L(x - 0.045, y - 0.06);
      g.M(x - 0.045, y + 0.06).L(x, y + 0.06).L(x, m.bottom);
      g.stroke("primary", 0.9, 1.3);
      // the channel: thicker and longer where the transistor is wider than designed
      g.begin().M(x - 0.045, y - (wide ? 0.11 : 0.085)).L(x - 0.045, y + (wide ? 0.11 : 0.085));
      g.stroke(live ? "accent" : "primary", 1, wide ? 3.4 : 1.6);
      g.begin().M(x - 0.075, y - (wide ? 0.09 : 0.065)).L(x - 0.075, y + (wide ? 0.09 : 0.065));
      if (m.p) g.circle(x - 0.095, y, 0.02).M(x - 0.115, y).L(x - 0.16, y);
      else g.M(x - 0.075, y).L(x - 0.16, y);
      g.stroke("primary", 1, 1.4);
      g.text(m.tag, x + 0.04, y, { size: 9, color: "soft", align: "left", min: 100 });
    }

    function line(g, key, y, tall, color, alpha) {
      if (!trace.length) return;
      g.begin();
      trace.forEach(function (sample, n) {
        var x = X1 - (trace.length - 1 - n) * ((X1 - X0) / (KEEP - 1));
        var value = key === "i" ? Math.min(1, sample.i / 1.8) : sample[key];
        if (n) g.L(x, y - value * tall); else g.M(x, y - value * tall);
      });
      g.stroke(color, alpha, 1.3);
    }

    function draw(g) {
      var march = -clock * 46;

      // the rails, off the stage on the left
      g.begin().M(-2.6, -0.78).L(-1.05, -0.78).M(-2.6, 0.82).L(-1.05, 0.82).stroke("primary", 0.18, 1, [3, 4]);
      g.begin().M(-1.05, -0.78).L(0.62, -0.78).M(-1.05, 0.82).L(0.62, 0.82).stroke("primary", 1, 1.5);
      g.text("VDD", -1.1, -0.78, { size: 10, color: "soft", align: "right", min: 100 });
      g.text("GND", -1.1, 0.82, { size: 10, color: "soft", align: "right", min: 100 });

      // inputs to the gates of the four transistors
      g.begin();
      chain(g, [[-1.3, -0.45], [-0.71, -0.45]]);
      chain(g, [[-0.98, -0.45], [-0.98, 0.14], [-0.46, 0.14]]);
      g.stroke(a ? "accent" : "primary", a ? 0.95 : 0.55, a ? 1.6 : 1.2);
      g.dot(-0.98, -0.45, 2.4, a ? "accent" : "primary", 0.9);
      g.begin();
      chain(g, [[-1.3, 0.56], [-0.46, 0.56]]);
      chain(g, [[-0.82, 0.56], [-0.82, -0.27], [-0.28, -0.27], [-0.28, -0.45], [-0.21, -0.45]]);
      g.stroke(b ? "accent" : "primary", b ? 0.95 : 0.55, b ? 1.6 : 1.2);
      g.dot(-0.82, 0.56, 2.4, b ? "accent" : "primary", 0.9);
      g.text("A", -1.36, -0.45, { size: 10, color: a ? "accent" : "soft", min: 100 });
      g.text("B", -1.36, 0.56, { size: 10, color: b ? "accent" : "soft", min: 100 });

      // the output, and the load it has to charge
      g.begin();
      g.M(-0.55, -0.14).L(0.62, -0.14);
      g.M(0.45, -0.14).L(0.45, 0.3).M(0.39, 0.3).L(0.51, 0.3).M(0.39, 0.345).L(0.51, 0.345).M(0.45, 0.345).L(0.45, 0.82);
      g.stroke(volt > 0.5 ? "accent" : "primary", volt > 0.5 ? 0.9 : 0.6, 1.4);
      [[-0.3, -0.14], [-0.05, -0.14], [0.45, -0.14], [-0.55, -0.78], [-0.05, -0.78], [-0.3, 0.82], [0.45, 0.82]].forEach(function (dot) {
        g.dot(dot[0], dot[1], 2.4, "primary", 0.9);
      });
      g.text("Y", 0.68, -0.14, { size: 10, color: volt > 0.5 ? "accent" : "soft", min: 100 });
      g.text("LOAD", 0.55, 0.32, { size: 8.5, color: "gray", align: "left", min: 100 });

      MOS.forEach(function (m, index) { transistor(g, m, index); });

      // charge on the move: from the supply into the load, or from the load to ground
      if (up > 0.04) {
        MOS.forEach(function (m, index) {
          if (m.p && on(index)) {
            g.begin();
            chain(g, [[m.x, -0.78], [m.x, -0.14], [0.45, -0.14], [0.45, 0.3]]);
            g.stroke("accent", Math.min(1, up) * 0.9, 2.4, [3, 7], march);
          }
        });
      }
      if (down > 0.04) {
        g.begin();
        chain(g, [[0.45, 0.3], [0.45, -0.14], [-0.3, -0.14], [-0.3, 0.82]]);
        g.stroke("accent", Math.min(1, down * 2) * 0.9, 2.4, [3, 7], march);
      }

      // what an observer outside the chip can record
      g.begin().M(0.8, -0.86).L(0.8, 0.86).stroke("line", 1, 1, [2, 5]);
      g.begin();
      [-0.56, -0.28, 0, 0.56].forEach(function (y) { g.M(X0, y).L(X1, y); });
      g.stroke("line", 1, 1);
      line(g, "a", -0.56, 0.14, "primary", 0.9);
      line(g, "b", -0.28, 0.14, "primary", 0.9);
      line(g, "v", 0, 0.14, "primary", 0.9);
      line(g, "i", 0.56, 0.42, "accent", 1);
      g.text("A", X0 - 0.045, -0.63, { size: 9, color: "gray", min: 100 });
      g.text("B", X0 - 0.045, -0.35, { size: 9, color: "gray", min: 100 });
      g.text("Y", X0 - 0.045, -0.07, { size: 9, color: "gray", min: 100 });
      g.text("I", X0 - 0.045, 0.5, { size: 9, color: "accent", min: 100 });
      g.text("SUPPLY CURRENT", (X0 + X1) / 2, 0.66, { size: 8.5, color: "gray", min: 100 });
    }

    return {
      step: step,
      draw: draw,
      portal: function () { return null; },
      parts: function () {
        var list = MOS.map(function (m, index) {
          return {
            id: index, x: m.x - 0.03, y: m.y, w: 0.32, h: 0.26, tag: index ? "e" : "ne", name: m.tag,
            reading: index === faulty ? WIDE + " times its designed width" : "at its designed width"
          };
        });
        list.push({ id: 4, x: 0.5, y: 0.32, w: 0.34, h: 0.16, name: "LOAD", reading: "as designed" });
        return list;
      },
      arm: function (pick) { faulty = pick ? pick(MOS.length) : -1; },
      fault: function () { return faulty; }
    };
  }

  // The drawings by name. research-scene-routes.js adds the drawings that only
  // the other routes use, and says which drawing each route shows at each layer.
  window.dracoScene = {
    clamp: clamp,
    smooth: smooth,
    random: random,
    two: two,
    hexByte: hexByte,
    arrow: arrow,
    chain: chain,
    drawings: {
      swarms: swarms,
      networks: networks,
      algorithms: algorithms,
      architecture: architecture,
      logic: logic,
      silicon: silicon
    }
  };
})();
