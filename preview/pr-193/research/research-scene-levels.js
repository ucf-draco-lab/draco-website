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
 * env carries whether a fault trace is on (hunt), whether it has found its
 * part at this layer (found), and from, the id of the part of the layer above
 * that this layer sits in.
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

    var cosP = Math.cos(PITCH), sinP = Math.sin(PITCH), tanP = sinP / cosP;
    var cosY = 1, sinY = 0;
    var qx = 0, qy = 0, qs = 0, qd = 0; // the point last projected: x, y, scale, depth
    var rand = random(7);
    var clock = 0;
    var faulty = -1;
    var anchor = { x: 0, z: 0, vx: 0, vz: 0, turn: 0 };
    // where the group is headed; "set" once a visitor has sent it somewhere, and "age" since then
    var way = { x: 0, z: 0, set: false, age: 0 };
    var REACH_X = 1.7, NEAR_Z = -1.1, FAR_Z = 2.3; // the ground a visitor can send the group to
    var drones = SLOTS.map(function (slot, i) {
      return {
        i: i, sx: slot[0], sz: slot[1], lift: 1 + LIFT[i], phase: rand() * TAU,
        x: slot[0], y: 1 + LIFT[i], z: slot[1], vx: 0, vz: 0, ax: 0, az: 0, turn: 0, off: 0,
        slotX: slot[0], slotZ: slot[1], px: 0, py: 0, ps: 0.4, pd: DIST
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
        if (d.i === faulty) {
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
        if (d.i === faulty) {
          var own = Math.atan2(d.vx, d.vz);
          d.turn += Math.atan2(Math.sin(own - d.turn), Math.cos(own - d.turn)) * Math.min(1, dt * 2);
        } else {
          d.turn = anchor.turn;
        }
      });

      nextPacket -= dt;
      if (nextPacket <= 0) {
        nextPacket = 0.16 + rand() * 0.2;
        packets.push({ link: Math.floor(rand() * links.length), back: rand() < 0.5, u: 0 });
      }
      packets.forEach(function (p) { p.u += dt * 1.5; });
      packets = packets.filter(function (p) { return p.u < 1; });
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
      var roll = clamp((d.ax * cosT - d.az * sinT) * 0.05, -0.3, 0.3);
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
        var link = links[p.link];
        var a = drones[link[p.back ? 1 : 0]], b = drones[link[p.back ? 0 : 1]];
        project(a.x + (b.x - a.x) * p.u, a.y + (b.y - a.y) * p.u, a.z + (b.z - a.z) * p.u);
        g.dot(qx, qy, 2.2, "accent", 0.9);
      });

      // the vehicles, far ones first
      drones.slice().sort(function (a, b) { return b.pd - a.pd; }).forEach(function (d) {
        var shade = 1 - 0.42 * clamp((d.pd - 6) / 4, 0, 1);
        vehicle(g, d, shade);
        project(d.x, d.y + 0.17, d.z);
        g.text("V-" + two(d.i + 1), qx, qy, { size: 9, color: "gray", alpha: shade, min: 100, base: "bottom" });
      });
    }

    return {
      step: step,
      draw: draw,
      portal: function (env) {
        var d = drones[env && env.found && faulty >= 0 ? faulty : 0];
        return { x: d.px, y: d.py, s: 0.05, id: d.i };
      },
      parts: function () {
        return drones.map(function (d) {
          return {
            id: d.i, x: d.px, y: d.py, w: SPAN * 1.2 * d.ps, h: SPAN * 0.8 * d.ps, tag: "ne",
            name: "V-" + two(d.i + 1),
            reading: (d.off * METERS).toFixed(1) + " meters off course"
          };
        });
      },
      arm: function (pick) { faulty = pick ? 1 + pick(drones.length - 1) : -1; },
      fault: function () { return faulty; },
      press: press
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

    var rand = random(23);
    var clock = 0;
    var faulty = -1;
    var packets = [];
    var nodes = NODES.map(function (node, i) {
      var copy = { i: i, flash: 0, wait: rand() * 2, sent: 0, twice: 0, near: [] };
      Object.keys(node).forEach(function (key) { copy[key] = node[key]; });
      return copy;
    });
    EDGES.forEach(function (edge) {
      nodes[edge[0]].near.push(edge[1]);
      nodes[edge[1]].near.push(edge[0]);
    });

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

    function step(dt) {
      clock += dt;
      nodes.forEach(function (node) {
        node.flash = Math.max(0, node.flash - dt * 2.2);
        node.wait -= dt;
        if (node.wait > 0) return;
        node.wait = 1.1 + rand() * 1.5;
        var to = node.near[Math.floor(rand() * node.near.length)];
        var speed = 0.9 + rand() * 0.3;
        packets.push({ from: node.i, to: to, u: 0, v: speed });
        node.sent += 1;
        node.flash = 1;
        if (node.i === faulty) {
          // the fault: an extra packet follows each one out
          packets.push({ from: node.i, to: to, u: -0.17, v: speed, copy: true });
          node.twice += 1;
        }
      });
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

      nodes.forEach(function (node) { device(g, node, node.far ? 0.4 : 1); });
      nodes.forEach(function (node) {
        if (node.tag) {
          g.text(node.tag, node.x, node.y + node.r * (node.kind === "uav" ? 1 : 0.7), {
            size: 9, color: node.i === 0 ? "text" : "gray", min: 100, base: "top", dy: 7
          });
        }
      });

      // what one packet is made of
      var x0 = -1.42, y0 = -0.9, at = x0;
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

    return {
      step: step,
      draw: draw,
      portal: function (env) {
        var node = nodes[env && env.found && faulty >= 0 ? faulty : 0];
        return { x: node.x, y: node.y, s: 0.06, id: node.i };
      },
      parts: function () {
        return nodes.filter(function (node) { return !node.far; }).map(function (node) {
          return {
            id: node.i, x: node.x, y: node.y, r: node.r * 1.25, tag: node.i ? "ne" : "se",
            name: node.tag,
            reading: node.sent + (node.sent === 1 ? " packet" : " packets") + " sent, " +
              (node.twice ? node.twice + (node.twice === 1 ? " extra" : " extras") : "no extras")
          };
        });
      },
      arm: function (pick) {
        faulty = pick ? 1 + pick(10) : -1;
        nodes.forEach(function (node) { node.sent = 0; node.twice = 0; });
        packets = [];
      },
      fault: function () { return faulty; }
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
      { id: "cipher", tag: "CIPHER CORE", x: -1.24, y: 0.24, w: 0.62, h: 0.5, tap: -0.93 },
      { id: "radio", tag: "RADIO", x: -0.48, y: 0.24, w: 0.64, h: 0.5, tap: -0.16 },
      { id: "sensors", tag: "SENSORS", x: 0.3, y: 0.24, w: 0.44, h: 0.5, tap: 0.52 },
      { id: "power", tag: "POWER", x: 0.88, y: 0.24, w: 0.36, h: 0.5, tap: 1.06 }
    ];
    var STAGES = ["IF", "ID", "EX", "MEM", "WB"];
    var STAGE_X = -1.16, STAGE_W = 0.2, STAGE_GAP = 0.26, STAGE_Y = -0.52, STAGE_H = 0.28;
    var WORDS = ["ADD", "XOR", "LD", "ST", "AND", "SHL", "BR", "SUB"];
    var BUS = 0.06;
    var BEAT = 0.5; // seconds for an instruction to move one stage
    // the parts that hold a value: the execute stage stands for the processor.
    // The first four can hold a key, and a fault trace plants its fault in one of them.
    var KEYED = 4;
    var HOLDERS = [
      { id: 0, name: "EX", x: -0.54, y: -0.38, w: 0.2, h: 0.28, tag: "ne", lead: 0.135, cx: -0.6, cy: -0.335 },
      { id: 1, name: "CACHE", x: 0.52, y: -0.42, w: 0.44, h: 0.64, tag: "ne", cx: 0.565, cy: -0.21 },
      { id: 2, name: "MEMORY", x: 1.06, y: -0.42, w: 0.36, h: 0.64, tag: "nw", cx: 1.065, cy: -0.21 },
      { id: 3, name: "CIPHER CORE", x: -0.93, y: 0.49, w: 0.62, h: 0.5, tag: "ne", cx: -0.76, cy: 0.29 },
      { id: 4, name: "RADIO", x: -0.16, y: 0.49, w: 0.64, h: 0.5, tag: "ne", cx: -0.015, cy: 0.63 },
      { id: 5, name: "SENSORS", x: 0.52, y: 0.49, w: 0.44, h: 0.5, tag: "ne", cx: 0.565, cy: 0.63 }
    ];

    var rand = random(59);
    var clock = 0, beat = 0;
    var faulty = -1;
    var pipe = ["ADD", "LD", "XOR", "ST", "AND"];
    var operand = 0x3a;
    var tokens = [];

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
          var pairs = [[3, 4], [5, 0], [4, 3], [0, 3], [3, 0]];
          var pair = pairs[Math.floor(rand() * pairs.length)];
          tokens.push({ path: route(pair[0], pair[1]), u: 0 });
        }
      }
      tokens.forEach(function (token) { token.u += dt * 0.9; });
      tokens = tokens.filter(function (token) { return token.u < 1; });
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

      // the bus, and a tap to each block
      g.begin().M(-1.24, BUS - 0.02).L(1.24, BUS - 0.02).M(-1.24, BUS + 0.02).L(1.24, BUS + 0.02);
      BLOCKS.forEach(function (block) {
        if (block.y < 0) g.M(block.tap, block.y + block.h).L(block.tap, BUS - 0.02);
        else g.M(block.tap, BUS + 0.02).L(block.tap, block.y);
      });
      g.stroke("primary", 0.8, 1.2);
      g.text("BUS", 1.3, BUS, { size: 8.5, color: "gray", min: 170 });

      BLOCKS.forEach(function (block) {
        g.begin().rect(block.x, block.y, block.w, block.h).fill("bg", 1).stroke("primary", 1, 1.4);
        g.text(block.tag, block.x + 0.04, block.y + 0.07, { size: 9, color: "text", align: "left", min: 100 });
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
      });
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
        g.M(-1.16, 0.4 + n * 0.05).L(-0.96, 0.4 + n * 0.05);
        g.M(-1.16 + n * 0.05, 0.4).L(-1.16 + n * 0.05, 0.6);
      }
      g.rect(-0.84, 0.44, 0.14, 0.12);
      g.M(-0.96, 0.5).L(-0.84, 0.5);
      g.M(-0.77, 0.56).L(-0.77, 0.66).L(-1.06, 0.66).L(-1.06, 0.6);
      arrow(g, -1.06, 0.6, 0, -1, 0.024);
      g.stroke("primary", 0.6, 1);
      g.begin().rect(-1.16 + (beat % 4) * 0.05, 0.4 + (Math.floor(beat / 4) % 4) * 0.05, 0.05, 0.05).fill("accent", 0.5);

      // the radio: a carrier, and an antenna
      g.begin();
      for (n = 0; n <= 26; n++) {
        x = -0.42 + n * 0.01;
        y = 0.52 + 0.05 * Math.sin(n * 0.5 + clock * 5);
        if (n) g.L(x, y); else g.M(x, y);
      }
      g.M(-0.02, 0.66).L(-0.02, 0.4).M(-0.02, 0.48).L(-0.08, 0.4).M(-0.02, 0.48).L(0.04, 0.4);
      g.M(0.04, 0.5).arc(-0.02, 0.4, 0.12, Math.PI * 0.32, -Math.PI * 0.32, true);
      g.stroke("primary", 0.65, 1.1);

      // the sensors: a gyroscope. Power: a cell and a regulator.
      g.begin().circle(0.44, 0.5, 0.075);
      g.M(0.345, 0.5).L(0.535, 0.5).M(0.44, 0.405).L(0.44, 0.595);
      g.M(0.44 + 0.045 * Math.cos(clock * 1.7), 0.5 + 0.045 * Math.sin(clock * 1.7)).L(0.44, 0.5);
      g.rect(0.94, 0.42, 0.2, 0.1).M(1.14, 0.45).L(1.165, 0.45).L(1.165, 0.49).L(1.14, 0.49);
      g.M(0.97, 0.47).L(1.01, 0.47).M(0.99, 0.45).L(0.99, 0.49);
      g.M(0.94, 0.62).L(0.98, 0.62).L(1, 0.59).L(1.04, 0.65).L(1.08, 0.59).L(1.12, 0.65).L(1.14, 0.62).L(1.18, 0.62);
      g.stroke("primary", 0.65, 1.1);

      // words on the bus
      tokens.forEach(function (token) {
        var at = along(token.path, token.u);
        g.begin().rect(at[0] - 0.02, at[1] - 0.02, 0.04, 0.04).fill("accent", 1);
      });

      if (hunting) {
        HOLDERS.forEach(function (holder) { cells(g, holder, holder.id === faulty); });
      }
    }

    return {
      step: step,
      draw: draw,
      portal: function (env) {
        var holder = HOLDERS[env && env.found && faulty >= 0 ? faulty : 0];
        return { x: holder.x, y: holder.y, s: 0.05, id: holder.id };
      },
      parts: function () {
        return HOLDERS.map(function (holder) {
          return {
            id: holder.id, x: holder.x, y: holder.y, w: holder.w, h: holder.h, tag: holder.tag, lead: holder.lead, name: holder.name,
            reading: holder.id === faulty ? "holds operand " + hexByte(operand) + " in the clear" : "holds a masked value"
          };
        });
      },
      arm: function (pick) { faulty = pick ? pick(KEYED) : -1; },
      fault: function () { return faulty; }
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

    var rand = random(73);
    var clock = 0, edges = 0;
    var faulty = -1;
    var v = { a: 0, b: 1, c: 1, d: 0, clk: 0, q0: 0, q1: 0 };

    function settle() {
      v.n1 = v.a ^ v.q0;
      v.n2 = v.b & v.c ? 0 : 1;
      v.n3 = v.n1 & v.n2;
      v.n4 = v.n2 | v.d;
      v.n5 = v.n3 ^ v.q1;
      v.n6 = v.n4 ? 0 : 1;
    }
    settle();

    function step(dt) {
      clock += dt;
      while (clock >= edges * STEP) {
        edges += 1;
        v.clk = v.clk ? 0 : 1;
        if (v.clk) {
          // the rising edge: both flip-flops take their inputs at once
          var d0 = v.n5, d1 = v.n6;
          v.q0 = d0;
          v.q1 = d1;
        } else {
          // the falling edge: one input changes
          var name = ["a", "b", "c", "d"][Math.floor(rand() * 4)];
          v[name] = v[name] ? 0 : 1;
        }
        settle();
      }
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

    function draw(g, env) {
      var hunting = env && env.hunt;
      var spot = hunting && faulty >= 0 ? SPOTS[faulty] : null;
      var state = v.q1 * 2 + v.q0;
      var n;

      // wires that run off the stage on each side
      g.begin();
      [-0.645, -0.255, -0.165, 0.165, 0.72].forEach(function (y) { g.M(-2.6, y).L(-1.47, y); });
      g.M(1.47, -0.4).L(2.6, -0.4).M(1.47, 0.12).L(2.6, 0.12);
      g.stroke("primary", 0.18, 1, [3, 4]);

      Object.keys(NETS).forEach(function (name) { wires(g, NETS[name], v[name]); });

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
      });

      ["a", "b", "c", "d"].forEach(function (name) {
        g.text(name, -1.36, NETS[name].wires[0][0][1], { size: 10, color: v[name] ? "accent" : "soft", min: 100 });
      });
      g.text("clk", -1.38, 0.72, { size: 10, color: v.clk ? "accent" : "soft", min: 100 });
      g.text("q0", 1.37, -0.4, { size: 10, color: v.q0 ? "accent" : "soft", min: 100 });
      g.text("q1", 1.37, 0.12, { size: 10, color: v.q1 ? "accent" : "soft", min: 100 });

      // the four states the two flip-flops can hold; the lit one is the state now
      g.text("STATE", -1.3, 0.47, { size: 9, color: "gray", align: "left", min: 100 });
      for (n = 0; n < 4; n++) {
        g.begin().circle(-0.92 + n * 0.22, 0.47, 0.068);
        if (n === state) g.fill("accent", 0.22).stroke("accent", 1, 1.8); else g.stroke("primary", 0.7, 1.2);
        g.text((n >> 1) + "" + (n & 1), -0.92 + n * 0.22, 0.472, { size: 9, color: n === state ? "accent" : "gray", min: 100 });
      }
    }

    return {
      step: step,
      draw: draw,
      portal: function (env) {
        if (env && env.found && faulty >= 0) return { x: SPOTS[faulty].x, y: SPOTS[faulty].y, s: 0.06, id: 9 };
        return { x: GATES[1].x, y: GATES[1].y, s: 0.06, id: 1 };
      },
      parts: function () {
        var list = GATES.map(function (item, index) {
          return { id: index, x: item.x, y: item.y, w: 0.27, h: 0.19, tag: "nw", name: item.tag, reading: item.kind + " gate, listed in the netlist" };
        });
        FLOPS.forEach(function (flop, index) {
          list.push({ id: 6 + index, x: flop.x + 0.12, y: flop.y + 0.14, w: 0.24, h: 0.28, name: flop.tag, reading: "flip-flop, listed in the netlist" });
        });
        if (faulty >= 0) {
          list.push({
            id: 9, x: SPOTS[faulty].x, y: SPOTS[faulty].y, w: 0.27, h: 0.19, tag: SPOTS[faulty].tag,
            name: "No name", reading: "AND gate, absent from the netlist"
          });
        }
        return list;
      },
      arm: function (pick) { faulty = pick ? pick(SPOTS.length) : -1; },
      fault: function () { return faulty >= 0 ? 9 : -1; }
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

  window.dracoScene = {
    clamp: clamp,
    smooth: smooth,
    levels: {
      swarms: swarms,
      networks: networks,
      algorithms: algorithms,
      architecture: architecture,
      logic: logic,
      silicon: silicon
    }
  };
})();
