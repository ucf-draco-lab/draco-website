/*
 * The research map on /research/: the second view of the scene in
 * _includes/research-scene.html. research-scene.js owns the stage and calls it.
 *
 * The map lays the stack out in bands, the top of the stack first, with a
 * miniature of each layer's drawing at the left of its band. Each research
 * thrust runs down a lane through the layers where it works, from a hub that
 * gathers its publications. The thrust's projects and interactive papers sit
 * in the bands of their layers, joined to the hub. Work shared by two thrusts
 * is joined to both hubs, and work placed at two layers is drawn at each, with
 * a dashed line between the two.
 *
 * window.dracoScene.map(data, layers) reads the "map" block of the scene's
 * data (thrusts, places, projects, papers, pubs; see the include) and returns:
 *   layout(W, H)          place everything on a stage W by H pixels
 *   step(dt, lit)         move the pulses along the links (toward the lit ones)
 *   light(target)         light a thrust, a piece of work, or a publication, and
 *                         what it connects to; light(null) puts everything back
 *   draw(paint, cam, view) draw the map (bands, lanes, links, nodes, labels)
 *   at(x, y)              the thing under a point of the stage, or null
 *   tiles                 where each layer's miniature sits: x, y, w, h, and k,
 *                         the pixels to one unit of that layer's drawing
 *   thrusts, items, pubs  what the map is made of; items carry their nodes
 *   thrust(id)            one thrust by its id
 *   route(asked)          mark the route the scene follows: asked.thrusts, the
 *                         ids of the thrusts it draws on, and asked.items, the
 *                         keys ("p:" title or "x:" file name) of its work
 * A camera (cam) turns the map's pixels into the stage's: a point (x, y) of the
 * map lands at cx + (x - fx) * s, cy + (y - fy) * s. At rest it changes nothing.
 */
(function () {
  "use strict";

  var kit = window.dracoScene;
  if (!kit) return;
  var clamp = kit.clamp;
  var smooth = kit.smooth;
  var GOLDEN = Math.PI * (3 - Math.sqrt(5)); // the turn between seeds of a sunflower

  // a small seeded generator, so the map is laid out the same way on every visit
  function random(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // a title cut to fit a label: the words before a colon, or the first few words
  function shorten(text, size) {
    var cut = text.indexOf(":");
    if (cut >= 10 && cut <= size) return text.slice(0, cut);
    if (text.length <= size) return text;
    return text.slice(0, size).replace(/\s+\S*$/, "") + "…";
  }

  kit.map = function (data, layers) {
    var rowOf = {};
    layers.forEach(function (layer, n) { rowOf[layer.id] = n; });

    // ── What the map is made of ─────────────────────────────────────────────

    var pubs = {};
    var pubList = [];
    Object.keys(data.pubs || {}).forEach(function (id) {
      var raw = data.pubs[id];
      var pub = { kind: "pub", id: id, title: raw.t || "", year: raw.y || "", url: raw.u || "", thrusts: [], citedBy: [], lit: 0 };
      pubs[id] = pub;
      pubList.push(pub);
    });

    var thrusts = (data.thrusts || []).map(function (raw, n) {
      var thrust = {
        kind: "thrust", n: n, id: raw.id, name: raw.name, short: raw.short || raw.name, claim: raw.claim || "",
        tag: raw.tag || "", rows: {}, through: false, items: [], pubs: [], dots: [],
        x: 0, y: 0, top: 0, bottom: 0, lit: 0, path: false
      };
      (raw.pubs || []).forEach(function (id) {
        var pub = pubs[id];
        if (!pub || thrust.pubs.indexOf(pub) >= 0) return;
        thrust.pubs.push(pub);
        pub.thrusts.push(thrust);
      });
      return thrust;
    });
    var thrustById = {};
    thrusts.forEach(function (thrust) { thrustById[thrust.id] = thrust; });

    // a piece of work (a project or an interactive paper) once, with every place the model puts it
    var items = [];
    var itemByKey = {};
    (data.places || []).forEach(function (place) {
      if (!place) return;
      var kind = place[0] === "p" ? "project" : "paper";
      var key = place[0] + ":" + place[1];
      var thrust = thrustById[place[2]];
      var row = place[3] === "all" ? -1 : rowOf[place[3]];
      if (!thrust || row === undefined) return;
      var item = itemByKey[key];
      if (!item) {
        var info = ((kind === "project" ? data.projects : data.papers) || {})[place[1]];
        if (!info) return;
        item = {
          kind: kind, key: key,
          title: kind === "project" ? place[1] : info.t || place[1],
          line: info.s || "", venue: info.k || "", url: info.u || "", done: !!info.done,
          cites: [], places: [], thrusts: [], nodes: [], lit: 0, path: false
        };
        item.label = shorten(item.title, 26);
        (info.c || []).forEach(function (id) {
          var pub = pubs[id];
          if (!pub) return;
          item.cites.push(pub);
          pub.citedBy.push(item);
        });
        itemByKey[key] = item;
        items.push(item);
      }
      item.places.push({ thrust: thrust, row: row });
      if (item.thrusts.indexOf(thrust) < 0) item.thrusts.push(thrust);
      if (thrust.items.indexOf(item) < 0) thrust.items.push(item);
      if (row < 0) thrust.through = true;
      else thrust.rows[row] = true;
    });

    // one node for each layer a piece of work sits at; work across the stack sits on its thrust's lane
    var nodes = [];
    items.forEach(function (item) {
      var byRow = {};
      item.places.forEach(function (place) {
        var node = byRow[place.row];
        if (!node) {
          node = { item: item, row: place.row, thrusts: [], x: 0, y: 0, tx: 0, ty: 0, lit: 0 };
          byRow[place.row] = node;
          item.nodes.push(node);
          nodes.push(node);
        }
        if (node.thrusts.indexOf(place.thrust) < 0) node.thrusts.push(place.thrust);
      });
    });

    // the links: a spoke from a hub to each node of its work, and a bridge between two nodes of one piece of work
    var spokes = [];
    nodes.forEach(function (node) {
      node.thrusts.forEach(function (thrust) { spokes.push({ hub: thrust, node: node, lit: 0 }); });
    });
    var bridges = [];
    items.forEach(function (item) {
      for (var a = 0; a < item.nodes.length; a++) {
        for (var b = a + 1; b < item.nodes.length; b++) bridges.push({ item: item, a: item.nodes[a], b: item.nodes[b] });
      }
    });

    // ── Laying it out ───────────────────────────────────────────────────────

    var W = 1, H = 1;
    var bands = [], tiles = [];
    var gx0 = 0, gx1 = 1, laneW = 1, gap = 10, spread = 2;
    var wide = true; // room enough to name every thrust at once

    function layout(width, height) {
      W = width;
      H = height;
      var pad = Math.round(clamp(Math.min(W, H) * 0.03, 8, 16));
      var n = layers.length;
      var bh = (H - pad * 2) / n;
      var th = Math.max(16, Math.min(bh - 10, (W * 0.17) / 1.5));
      var tw = th * 1.5;
      bands = layers.map(function (layer, i) {
        var y = pad + i * bh;
        return { y: y, h: bh, cy: y + bh / 2 };
      });
      tiles = layers.map(function (layer, i) {
        return { i: i, x: pad, y: bands[i].cy - th / 2, w: tw, h: th, k: (0.96 * th) / 2 };
      });
      gx0 = pad + tw + Math.max(12, pad * 1.4);
      gx1 = W - pad;
      laneW = (gx1 - gx0) / Math.max(1, thrusts.length);
      wide = laneW >= 92;
      gap = clamp(laneW * 0.2, 9, 17);

      // each thrust: a lane, and a hub midway down the layers it works at
      thrusts.forEach(function (thrust, j) {
        var rows = Object.keys(thrust.rows).map(Number);
        thrust.x = gx0 + (j + 0.5) * laneW;
        thrust.top = thrust.through || !rows.length ? 0 : Math.min.apply(null, rows);
        thrust.bottom = thrust.through || !rows.length ? n - 1 : Math.max.apply(null, rows);
        thrust.y = (bands[thrust.top].cy + bands[thrust.bottom].cy) / 2;
      });

      // Each node: near the lane of its first thrust, in the band of its layer.
      // Work shared with a second thrust leans a little toward that lane, and
      // its spoke to that hub runs the rest of the way.
      var rand = random(11);
      var inCell = {};
      nodes.forEach(function (node) {
        var home = node.thrusts[0].x;
        var other = node.thrusts.length > 1 ? node.thrusts[1].x : home;
        node.tx = home + (other - home) * Math.min(0.3, (laneW * 0.45) / Math.max(1, Math.abs(other - home)));
        if (node.row >= 0) {
          node.ty = bands[node.row].cy;
          var cell = node.row + ":" + Math.round(node.tx);
          var k = inCell[cell] = (inCell[cell] || 0) + 1;
          // the first in a cell sits aside of its lane, the rest spiral out from there
          var r = gap * 0.75 * Math.sqrt(k), a = k * GOLDEN + rand() * 0.5;
          node.x = node.tx + r * Math.cos(a) + (node.thrusts.length > 1 ? 0 : gap * 0.5);
          node.y = node.ty + r * Math.sin(a) * 0.7;
        }
      });
      // work across the stack: in a column down its lane, on alternate sides
      thrusts.forEach(function (thrust) {
        var along = nodes.filter(function (node) { return node.row < 0 && node.thrusts[0] === thrust; });
        var top = bands[0].y + bh * 0.18, bottom = bands[n - 1].y + bh * 0.82;
        along.forEach(function (node, k) {
          node.ty = top + ((k + 0.5) / along.length) * (bottom - top);
          node.tx = thrust.x + (k % 2 ? 1 : -1) * Math.min(laneW * 0.24, 24);
          node.x = node.tx;
          node.y = node.ty;
        });
      });
      relax();

      // the publications of a thrust: seeds of a sunflower around its hub, the same density for every thrust
      var most = 1;
      thrusts.forEach(function (thrust) { most = Math.max(most, thrust.pubs.length); });
      spread = clamp((Math.min(laneW, bh * 1.3) * 0.4) / Math.sqrt(most), 1.1, 3.2);
      thrusts.forEach(function (thrust) {
        thrust.dots = thrust.pubs.map(function (pub, k) {
          var r = Math.sqrt(64 + spread * spread * 4.2 * (k + 0.6));
          var a = k * GOLDEN;
          return { pub: pub, dx: r * Math.cos(a), dy: r * Math.sin(a) };
        });
      });
    }

    // nudge the nodes apart, toward their places, and inside their bands
    function relax() {
      var hubGap = gap * 1.35;
      for (var round = 0; round < 90; round++) {
        var i, j, a, b, dx, dy, d, push;
        for (i = 0; i < nodes.length; i++) {
          a = nodes[i];
          for (j = i + 1; j < nodes.length; j++) {
            b = nodes[j];
            dx = b.x - a.x;
            dy = b.y - a.y;
            d = Math.sqrt(dx * dx + dy * dy) || 0.01;
            if (d >= gap) continue;
            push = (gap - d) / d / 2;
            a.x -= dx * push; a.y -= dy * push;
            b.x += dx * push; b.y += dy * push;
          }
          thrusts.forEach(function (thrust) {
            var hx = a.x - thrust.x, hy = a.y - thrust.y;
            var far = Math.sqrt(hx * hx + hy * hy) || 0.01;
            if (far >= hubGap) return;
            a.x += (hx / far) * (hubGap - far);
            a.y += (hy / far) * (hubGap - far);
          });
        }
        nodes.forEach(function (node) {
          node.x += (node.tx - node.x) * 0.05;
          node.y += (node.ty - node.y) * (node.row < 0 ? 0.2 : 0.08);
          node.x = clamp(node.x, gx0 + 4, gx1 - 4);
          if (node.row >= 0) node.y = clamp(node.y, bands[node.row].y + 7, bands[node.row].y + bands[node.row].h - 7);
        });
      }
    }

    // ── Lighting what a choice connects to ──────────────────────────────────

    // 2 marks the thing chosen, 1 what it connects to
    function light(target) {
      var any = !!target;
      thrusts.forEach(function (thrust) { thrust.lit = 0; });
      items.forEach(function (item) { item.lit = 0; });
      nodes.forEach(function (node) { node.lit = 0; });
      pubList.forEach(function (pub) { pub.lit = 0; });
      if (target && target.kind === "thrust") {
        target.lit = 2;
        target.items.forEach(function (item) { item.lit = 1; });
        target.pubs.forEach(function (pub) { pub.lit = 1; });
      } else if (target && target.kind === "pub") {
        target.lit = 2;
        target.thrusts.forEach(function (thrust) { thrust.lit = 1; });
        target.citedBy.forEach(function (item) { item.lit = 1; });
      } else if (target) {
        target.lit = 2;
        target.thrusts.forEach(function (thrust) { thrust.lit = 1; });
        target.cites.forEach(function (pub) { pub.lit = 1; });
      }
      nodes.forEach(function (node) { node.lit = node.item.lit; });
      spokes.forEach(function (spoke) {
        var a = spoke.hub.lit, b = spoke.node.lit;
        spoke.lit = a && b && (a === 2 || b === 2 || (target && target.kind === "pub")) ? 1 : 0;
      });
      return any;
    }

    // ── The route the scene follows ─────────────────────────────────────────

    function route(asked) {
      var ids = (asked && asked.thrusts) || [], keys = (asked && asked.items) || [];
      thrusts.forEach(function (thrust) { thrust.path = ids.indexOf(thrust.id) >= 0; });
      items.forEach(function (item) { item.path = keys.indexOf(item.key) >= 0; });
    }

    // ── Motion: small pulses that run along the links ───────────────────────

    var pulses = [];
    var nextPulse = 0;
    var pick = random(5);

    function step(dt, lit) {
      nextPulse -= dt;
      if (nextPulse <= 0 && spokes.length) {
        var pool = lit ? spokes.filter(function (spoke) { return spoke.lit; }) : spokes;
        if (!pool.length) pool = spokes;
        nextPulse = lit ? 0.12 : 0.28;
        pulses.push({ spoke: pool[Math.floor(pick() * pool.length)], u: 0, v: 0.55 + pick() * 0.35, out: pick() < 0.5 });
      }
      pulses.forEach(function (pulse) { pulse.u += dt * pulse.v; });
      pulses = pulses.filter(function (pulse) { return pulse.u < 1; });
    }

    // a spoke leaves its hub down the lane and bends toward its node
    function spokeAt(spoke, u) {
      var hx = spoke.hub.x, hy = spoke.hub.y, nx = spoke.node.x, ny = spoke.node.y;
      var cx = hx, cy = ny;
      var v = 1 - u;
      return { x: v * v * hx + 2 * v * u * cx + u * u * nx, y: v * v * hy + 2 * v * u * cy + u * u * ny };
    }

    // ── Drawing ─────────────────────────────────────────────────────────────

    // paint: ctx, color(name), plate(text, x, y, color, alpha, align, lit), font
    // view: alpha, focus (the band in view, a fraction during a move), lit
    // (something is lit), bloom (the publications of lit thrusts open out),
    // hover, focusMark (what the keyboard is on), labels
    function draw(paint, cam, view) {
      var ctx = paint.ctx;
      var alpha = view.alpha;
      if (alpha <= 0.01) return;
      var grow = Math.pow(cam.s, 0.3);
      function X(x) { return cam.cx + (x - cam.fx) * cam.s; }
      function Y(y) { return cam.cy + (y - cam.fy) * cam.s; }
      function dim(on) { return view.lit && !on ? 0.2 : 1; }
      function stroke(color, a, width, dash) {
        ctx.globalAlpha = alpha * a;
        ctx.strokeStyle = paint.color(color);
        ctx.lineWidth = width;
        ctx.setLineDash(dash || []);
        ctx.stroke();
      }
      function fill(color, a) {
        ctx.globalAlpha = alpha * a;
        ctx.fillStyle = paint.color(color);
        ctx.fill();
      }

      // the band in view, then the lines between bands
      var row = clamp(view.focus, 0, bands.length - 1);
      var low = Math.floor(row), f = row - low;
      var hi = Math.min(bands.length - 1, low + 1);
      var by = bands[low].y + (bands[hi].y - bands[low].y) * f;
      var bh = bands[0].h;
      ctx.globalAlpha = alpha * 0.07;
      ctx.fillStyle = paint.color("accent");
      ctx.fillRect(X(gx0 - 8), Y(by), (gx1 - gx0 + 8) * cam.s, bh * cam.s);
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillRect(X(gx0 - 8), Y(by), 2, bh * cam.s);
      ctx.beginPath();
      for (var b = 1; b < bands.length; b++) {
        ctx.moveTo(X(gx0 - 8), Y(bands[b].y));
        ctx.lineTo(X(gx1), Y(bands[b].y));
      }
      stroke("line", 0.9, 1);

      // each thrust's lane, through the layers where it works; with nothing lit, the route's thrusts in the accent color
      function onPath(thing) { return !view.lit && thing.path; }
      thrusts.forEach(function (thrust) {
        var top = bands[thrust.top], bottom = bands[thrust.bottom];
        var hot = thrust.lit || onPath(thrust);
        ctx.beginPath();
        ctx.moveTo(X(thrust.x), Y(top.y + top.h * 0.16));
        ctx.lineTo(X(thrust.x), Y(bottom.y + bottom.h * 0.84));
        stroke(hot ? "accent" : "primary", (hot ? 0.55 : 0.3) * dim(thrust.lit), hot ? 1.4 : 1, [2, 5]);
      });

      // spokes: the quiet ones first, the lit ones over them
      [0, 1].forEach(function (pass) {
        ctx.beginPath();
        spokes.forEach(function (spoke) {
          if ((spoke.lit ? 1 : 0) !== pass) return;
          ctx.moveTo(X(spoke.hub.x), Y(spoke.hub.y));
          ctx.quadraticCurveTo(X(spoke.hub.x), Y(spoke.node.y), X(spoke.node.x), Y(spoke.node.y));
        });
        if (pass) stroke("accent", 0.75, 1.3);
        else stroke("primary", view.lit ? 0.1 : 0.26, 1);
      });

      // work at two layers, when it is chosen or pointed at: a dashed line between its two nodes
      ctx.beginPath();
      bridges.forEach(function (bridge) {
        if (bridge.item.lit !== 2) return;
        ctx.moveTo(X(bridge.a.x), Y(bridge.a.y));
        ctx.lineTo(X(bridge.b.x), Y(bridge.b.y));
      });
      stroke("accent", 0.75, 1.2, [3, 4]);

      // the publications around each hub; a lit thrust's open out
      thrusts.forEach(function (thrust) {
        var open = view.bloom && thrust.lit ? 1.75 : 1;
        thrust.dots.forEach(function (dot) {
          var on = dot.pub.lit > 0;
          var x = X(thrust.x + dot.dx * open), y = Y(thrust.y + dot.dy * open);
          ctx.globalAlpha = alpha * (on ? 0.95 : view.lit ? 0.16 : 0.5);
          ctx.fillStyle = paint.color(on ? "accent" : "soft");
          ctx.beginPath();
          ctx.arc(x, y, (on && open > 1 ? 2 : 1.15) * grow, 0, Math.PI * 2);
          ctx.fill();
          // the publication chosen, or under the pointer, wears a ring like any other mark
          if (dot.pub.lit === 2 || view.hover === dot.pub) {
            ctx.beginPath();
            ctx.arc(x, y, 5.5 * grow, 0, Math.PI * 2);
            stroke("accent", dot.pub.lit === 2 ? 1 : 0.7, 1.3);
          }
        });
      });

      // a lit paper and the publications it rebuilds, or a lit publication and the papers that rebuild it
      ctx.beginPath();
      nodes.forEach(function (node) {
        node.item.cites.forEach(function (pub) {
          if (node.item.lit !== 2 && pub.lit !== 2) return;
          pub.thrusts.forEach(function (thrust) {
            var open = view.bloom && thrust.lit ? 1.75 : 1;
            thrust.dots.forEach(function (dot) {
              if (dot.pub !== pub) return;
              ctx.moveTo(X(node.x), Y(node.y));
              ctx.lineTo(X(thrust.x + dot.dx * open), Y(thrust.y + dot.dy * open));
            });
          });
        });
      });
      stroke("accent", 0.6, 1, [1, 3]);

      // pulses on the links
      pulses.forEach(function (pulse) {
        var at = spokeAt(pulse.spoke, pulse.out ? pulse.u : 1 - pulse.u);
        var on = !view.lit || pulse.spoke.lit;
        ctx.globalAlpha = alpha * (on ? 0.85 : 0.15) * Math.sin(Math.PI * pulse.u);
        ctx.fillStyle = paint.color("accent");
        ctx.beginPath();
        ctx.arc(X(at.x), Y(at.y), 1.9 * grow, 0, Math.PI * 2);
        ctx.fill();
      });

      // the work itself: a project is a diamond, an interactive paper a dot
      nodes.forEach(function (node) {
        var x = X(node.x), y = Y(node.y);
        var a = dim(node.lit);
        var item = node.item;
        var hot = node.lit || onPath(item);
        ctx.beginPath();
        if (item.kind === "project") {
          var r = 4.6 * grow;
          ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath();
          fill("bg", a);
          stroke(hot ? "accent" : "primary", (item.done ? 0.6 : 1) * a, 1.4, item.done ? [2, 2] : null);
        } else {
          ctx.arc(x, y, 3.3 * grow, 0, Math.PI * 2);
          fill(hot ? "accent" : "primary", (hot ? 1 : 0.85) * a);
        }
        if (item.lit === 2 || view.hover === item || view.focusMark === item) {
          ctx.beginPath();
          ctx.arc(x, y, 8.5 * grow, 0, Math.PI * 2);
          stroke("accent", item.lit === 2 ? 1 : 0.7, 1.4);
        }
      });

      // the hubs
      thrusts.forEach(function (thrust) {
        var x = X(thrust.x), y = Y(thrust.y);
        var a = dim(thrust.lit);
        var hot = thrust.lit || onPath(thrust);
        ctx.beginPath();
        ctx.arc(x, y, 6.5 * grow, 0, Math.PI * 2);
        fill("bg", 1);
        stroke(hot ? "accent" : "primary", a, 1.7);
        ctx.beginPath();
        ctx.arc(x, y, 2.6 * grow, 0, Math.PI * 2);
        fill(hot ? "accent" : "primary", a);
        if (thrust.lit === 2 || view.hover === thrust || view.focusMark === thrust) {
          ctx.beginPath();
          ctx.arc(x, y, 11 * grow, 0, Math.PI * 2);
          stroke("accent", thrust.lit === 2 ? 1 : 0.7, 1.4);
        }
      });

      if (!view.labels) return;

      // labels, the most wanted first, each where it covers no other label,
      // no hub, and no miniature: on one side of its mark, else the other
      var taken = [];
      thrusts.forEach(function (thrust) {
        var r = 9 * grow;
        taken.push({ x: X(thrust.x) - r, y: Y(thrust.y) - r, w: r * 2, h: r * 2 });
      });
      tiles.forEach(function (tile) {
        taken.push({ x: X(tile.x), y: Y(tile.y), w: tile.w * cam.s, h: tile.h * cam.s });
      });
      function free(box) {
        for (var n = 0; n < taken.length; n++) {
          var o = taken[n];
          if (box.x < o.x + o.w && o.x < box.x + box.w && box.y < o.y + o.h && o.y < box.y + box.h) return false;
        }
        return true;
      }
      function label(text, x, y, color, a, lit, force, above) {
        ctx.font = paint.font;
        var w = ctx.measureText(text).width + 12;
        var spots = above ? [[x - w / 2, y - 27], [x - w / 2, y + 11]] : [[x + 10, y - 9], [x - 10 - w, y - 9]];
        var box = null, first = null;
        var lo = X(gx0) - 8; // every mark sits right of the miniatures, and so does every label
        spots.forEach(function (spot) {
          var left = clamp(spot[0], lo, Math.max(lo, W - w - 6));
          var b = { x: left, y: clamp(spot[1], 6, H - 24), w: w, h: 18 };
          // a side label pushed back over its own mark does not fit
          var fits = above || Math.abs(left - spot[0]) < 1;
          if (!first || (fits && !first.fits)) first = { box: b, fits: fits };
          if (!box && fits && free(b)) box = b;
        });
        if (!box && !force) return;
        box = box || first.box;
        taken.push(box);
        paint.plate(text, box.x, box.y + 9, color, alpha * a, "left", lit);
      }
      // what is chosen, pointed at, or on the keyboard comes first: 5 a hub,
      // 4 a piece of work; then 3 the work chosen, 2.5 a hub it connects to,
      // 2 work it connects to, 1.5 any other hub (2.2 one the route draws on),
      // 1.2 work along the route, and 1 the work in the band in view
      var wants = [];
      thrusts.forEach(function (thrust) {
        var wanted = thrust.lit === 2 || view.hover === thrust || view.focusMark === thrust;
        if (!wide && !wanted && !thrust.lit && !onPath(thrust)) return;
        wants.push({ hub: thrust, score: wanted ? 5 : thrust.lit ? 2.5 : onPath(thrust) ? 2.2 : 1.5 });
      });
      nodes.forEach(function (node) {
        var item = node.item;
        var score = view.hover === item || view.focusMark === item ? 4 : item.lit === 2 ? 3 : 0;
        if (!score && view.lit && node.lit) score = 2;
        if (!score && onPath(item)) score = 1.2;
        if (!score && !view.lit && Math.abs(node.row - view.focus) < 0.5) score = 1;
        if (score) wants.push({ node: node, score: score });
      });
      wants.sort(function (p, q) { return q.score - p.score; });
      wants.forEach(function (want) {
        if (want.hub) {
          var thrust = want.hub, wanted = want.score === 5;
          label(thrust.short.toUpperCase(), X(thrust.x), Y(thrust.y), wanted || thrust.lit || onPath(thrust) ? "accent" : "soft", dim(thrust.lit), false, wanted, true);
          return;
        }
        var node = want.node;
        var text = want.score >= 3 ? node.item.title : node.item.label;
        if (text.length > 60) text = shorten(text, 58);
        label(text, X(node.x), Y(node.y), want.score >= 3 ? "text" : "soft", want.score >= 2 ? 1 : 0.85, want.score === 4, want.score >= 3, false);
      });
    }

    // ── Finding what is under a point ───────────────────────────────────────

    function at(x, y, bloom) {
      var best = null, nearest = Infinity;
      function consider(thing, px, py, reach) {
        var dx = x - px, dy = y - py, d = dx * dx + dy * dy;
        if (d <= reach * reach && d < nearest) {
          nearest = d;
          best = thing;
        }
      }
      thrusts.forEach(function (thrust) { consider(thrust, thrust.x, thrust.y, 14); });
      nodes.forEach(function (node) { consider(node.item, node.x, node.y, 11); });
      if (best) return best;
      if (bloom) {
        thrusts.forEach(function (thrust) {
          if (!thrust.lit) return;
          thrust.dots.forEach(function (dot) { consider(dot.pub, thrust.x + dot.dx * 1.75, thrust.y + dot.dy * 1.75, 5); });
        });
        if (best) return best;
      }
      tiles.forEach(function (tile) {
        if (x >= tile.x && x <= tile.x + tile.w && y >= tile.y && y <= tile.y + tile.h) best = { kind: "tile", i: tile.i };
      });
      return best;
    }

    return {
      layout: layout,
      step: step,
      light: light,
      draw: draw,
      at: at,
      thrusts: thrusts,
      items: items,
      pubs: pubList,
      get tiles() { return tiles; },
      thrust: function (id) { return thrustById[id] || null; },
      route: route,
      // where the keyboard's buttons go: a thrust's hub, or the first node of a piece of work
      spot: function (thing) {
        if (thing.kind === "thrust") return { x: thing.x, y: thing.y, r: 12 };
        return { x: thing.nodes[0].x, y: thing.nodes[0].y, r: 10 };
      }
    };
  };
})();
