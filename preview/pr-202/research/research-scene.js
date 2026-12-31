/*
 * The scene on /research/ (markup in _includes/research-scene.html, drawings in
 * research-scene-levels.js): the stage, the slider that zooms through the
 * layers, the tie to the research model below it, and the fault trace.
 *
 * The view is one number, pos: 0 is the top of the stack (the swarm), each
 * whole number is one layer down, and a fraction is part of the way through a
 * zoom. A zoom from one layer to the next enlarges the upper drawing about the
 * spot where the lower one sits inside it, and fades the lower one in.
 *
 * The layer in view and the layer chosen on the research model stay in step
 * through two events (see research-model.js): this script sends "rm:choose"
 * when a visitor moves the scene, and follows "rm:view" when they choose a
 * layer on the stack.
 *
 * The fault trace is an optional game. Each drawing hides one faulty part;
 * finding it opens the way one layer down, where the cause is.
 *
 * A route is one part of a vehicle followed down the stack (its radio, its
 * vision, its schedule, or its flight control), with a fault story of its own.
 * research-scene-routes.js says which drawing each route shows at each layer;
 * a drawing two routes share is made once and told which route is on show.
 * The drawing itself picks the route: the swarm holds a detail of its lead
 * vehicle with a row for each part, and other drawings hold doors into other
 * routes, such as the model beside the cipher. The words above the stage
 * name the route in view.
 *
 * The stage also fills the screen (research-immersive.js runs that view,
 * through root.rsStage at the end of this file).
 *
 * The stage has a second view, the research map (research-scene-map.js): the
 * same layers as bands, each with a miniature of its drawing, crossed by the
 * lab's thrusts and their work. Switching views pulls the camera back from the
 * drawing in view to its miniature on the map, or closes in on one. The slider
 * moves between bands on the map as it moves between layers in the drawing.
 */
(function () {
  "use strict";

  var root = document.querySelector("[data-rs]");
  var kit = window.dracoScene;
  if (!root || !kit) return;

  function one(selector) {
    return root.querySelector(selector);
  }

  function all(selector) {
    return Array.prototype.slice.call(root.querySelectorAll(selector));
  }

  var stage = one("[data-rs-stage]");
  var canvas = one("[data-rs-canvas]");
  var marks = one("[data-rs-marks]");
  var range = one("[data-rs-range]");
  var store = one("[data-rs-data]");
  var ctx = canvas && canvas.getContext ? canvas.getContext("2d") : null;
  if (!stage || !ctx || !marks || !range || !store) return;

  var data;
  try {
    data = JSON.parse(store.textContent);
  } catch (error) {
    return;
  }
  var layers = data.layers || []; // the top of the stack first

  // One drawing of each kind serves every route that shows it.
  var made = {};
  function drawingOf(id, layer) {
    var name = ((kit.routes || {})[id] || {})[layer.id] || layer.id;
    if (!Object.prototype.hasOwnProperty.call(made, name)) {
      var make = (kit.drawings || {})[name];
      made[name] = make ? make() : null;
    }
    return made[name];
  }
  function levelsOf(id) {
    return layers.map(function (layer) { return drawingOf(id, layer); });
  }
  // the routes whose drawings are all here; the first is in view at the start
  var routes = (data.routes || []).filter(function (item) {
    return levelsOf(item.id).indexOf(null) < 0;
  });
  var routeById = {};
  routes.forEach(function (item) { routeById[item.id] = item; });
  var route = routes[0];
  if (layers.length < 2 || !route) return;
  var levels = levelsOf(route.id); // the drawings of the route in view, the top of the stack first
  // the routes in the order the drawing at the top shows them (V-01's parts),
  // so the keys 1 to 4, the marks in the bar, and the next route read as the
  // screen does; a route the drawing does not show keeps its place after them
  var drawnOrder = (levels[0] && levels[0].order) || [];
  function placeOf(item) {
    var at = drawnOrder.indexOf(item.id);
    return at < 0 ? drawnOrder.length + routes.indexOf(item) : at;
  }
  var inOrder = routes.slice().sort(function (a, b) { return placeOf(a) - placeOf(b); });
  var last = layers.length - 1;
  var words = data.hunt || {};

  var ticks = all("[data-rs-level]");
  var steps = all("[data-rs-step]");
  var ats = all("[data-rs-at]");
  var kicker = one("[data-rs-kicker]");
  var nameText = one("[data-rs-name]");
  var whatText = one("[data-rs-what]");
  var said = one("[data-rs-said]");
  var pauseButton = one("[data-rs-pause]");
  var pauseText = one("[data-rs-pause-text]");
  var huntButton = one("[data-rs-hunt]");
  var huntText = one("[data-rs-hunt-text]");
  var head = one(".rs-head");
  var probeRow = one("[data-rs-probe]");
  var resultText = one("[data-rs-result]");
  var descendButton = one("[data-rs-descend]");
  var descendText = one("[data-rs-descend-text]");
  var brief = one("[data-rs-brief]");
  var briefKicker = one("[data-rs-brief-kicker]");
  var chainList = one("[data-rs-chain]");
  var againButton = one("[data-rs-again]");
  var leaveButton = one("[data-rs-leave]");
  var zoomBar = one(".rs-zoom");
  var lensButtons = all("[data-rs-lens]");
  var routeLine = one("[data-rs-route-line]");
  var routeName = one("[data-rs-route-name]");
  var nextButton = one("[data-rs-next]");
  var nextText = one("[data-rs-next-text]");
  var briefDone = one("[data-rs-brief-done]");
  var briefNote = one("[data-rs-brief-note]");
  var pick = one("[data-rs-pick]");
  var pickKicker = one("[data-rs-pick-kicker]");
  var pickTitle = one("[data-rs-pick-title]");
  var pickLine = one("[data-rs-pick-line]");
  var pickFacts = one("[data-rs-pick-facts]");
  var pickLinks = one("[data-rs-pick-links]");
  var pickClear = one("[data-rs-pick-clear]");
  var model = document.querySelector("[data-rm]");

  var clamp = kit.clamp;
  var smooth = kit.smooth;
  var MONO = '"IBM Plex Mono", ui-monospace, monospace';
  var NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  var QUIET = { hunt: false, found: false };
  var LENS_TIME = 0.95; // seconds the camera takes between the drawing and the map
  var SWAP_TIME = 0.8; // seconds one route's drawing takes to give way to another's
  var map = kit.map && data.map ? kit.map(data.map, layers) : null;
  var say = data.words || {}; // the words of the map and of the swarm's ground
  var mapSay = say.map || {};

  var W = 1, H = 1, dpr = 1, base = 100; // base: pixels to one unit of a drawing at rest
  var pos = 0; // the layer in view
  var dest = 0; // the layer the view is at or heading for
  var shown = -1; // the layer the words around the stage describe
  var glide = null; // a zoom in progress
  var dragging = false, grabbed = 0;
  var started = false; // false until the page has loaded or the visitor has moved the scene
  var paused = false;
  var visible = true;
  var frame = 0, before = 0, clock = 0;
  var pointer = { x: 0, y: 0, on: false, mouse: false };
  var keys = false; // the keyboard was the last thing used
  var focused = null; // the part whose button has the focus
  var marked = -1; // the layer whose parts have buttons on the stage
  var buttons = [];
  var door = null; // the button over the way into the next layer
  var doorOver = false, doorFocus = false; // the pointer is on that button, or the focus is
  var refresh = 0;
  var toParts = false; // the next set of part buttons takes the focus
  var hunt = null;
  var modelKind = "", modelId = ""; // what the research model below shows: a layer, a thrust, or its index ("")
  var colors = {};
  var steered = false; // the visitor has sent the swarm somewhere
  var steering = false; // the stage takes clicks on the ground
  var lens = "system"; // the view asked for: the drawing ("system") or the research map ("map")
  var mapT = 0; // 0 shows the drawing and 1 the map; between them, the camera is moving
  var lensTile = 0; // the layer whose miniature the camera pulls back from, or closes in on
  var sel = null; // what is chosen on the map: a thrust, a piece of work, or a publication
  var hover = null; // what the mouse is on, on the map
  var mapFocus = null; // what the keyboard is on, on the map
  var mapButtons = [];
  var laidOut = 0, placed = -1; // the map's layout, and the layout its buttons were placed for
  var swap = null; // a change of route at the layer in view: the drawing leaving, the one arriving, and the door between them
  var sides = []; // the buttons over the doors a drawing holds into other routes
  var sidesKey = ""; // the layer and route those buttons were made for
  var sideOver = "", sideFocus = ""; // the route of the door under the pointer, or with the focus
  var immersed = false; // the scene fills the screen (research-immersive.js runs that view)

  // The routes this browser has traced to the bottom of the stack, kept
  // between visits: the detail on the swarm marks them, and the summary of a
  // trace offers the next route not yet traced.
  var TRACED = "draco-research-traced";
  var traced = {};
  try {
    traced = JSON.parse(window.localStorage.getItem(TRACED) || "{}") || {};
  } catch (error) {
    traced = {};
  }

  function still() {
    return !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function two(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function count(n, thing) {
    return (n < 10 ? NUMBERS[n] : String(n)) + " " + thing + (n === 1 ? "" : "s");
  }

  // ── The pen: a drawing's units in, pixels out ─────────────────────────────

  var pen = {
    ox: 0, oy: 0, k: 1, z: 1, alpha: 1, thin: 1,
    ctx: ctx,
    // z is the size of the drawing against its size at rest
    set: function (ox, oy, k, z, alpha) {
      this.ox = ox;
      this.oy = oy;
      this.k = k;
      this.z = z;
      this.alpha = alpha;
      this.thin = z < 1 ? 0.35 + 0.65 * z : Math.min(1.7, Math.pow(z, 0.18));
    },
    X: function (x) { return this.ox + x * this.k; },
    Y: function (y) { return this.oy + y * this.k; },
    begin: function () { ctx.beginPath(); return this; },
    M: function (x, y) { ctx.moveTo(this.X(x), this.Y(y)); return this; },
    L: function (x, y) { ctx.lineTo(this.X(x), this.Y(y)); return this; },
    Q: function (cx, cy, x, y) { ctx.quadraticCurveTo(this.X(cx), this.Y(cy), this.X(x), this.Y(y)); return this; },
    Z: function () { ctx.closePath(); return this; },
    arc: function (x, y, r, from, to, back) { ctx.arc(this.X(x), this.Y(y), r * this.k, from, to, !!back); return this; },
    circle: function (x, y, r) {
      ctx.moveTo(this.X(x) + r * this.k, this.Y(y));
      ctx.arc(this.X(x), this.Y(y), r * this.k, 0, Math.PI * 2);
      return this;
    },
    rect: function (x, y, w, h) { ctx.rect(this.X(x), this.Y(y), w * this.k, h * this.k); return this; },
    round: function (x, y, w, h, r) {
      var left = this.X(x), top = this.Y(y), wide = w * this.k, tall = h * this.k, bend = r * this.k;
      ctx.moveTo(left + bend, top);
      ctx.arcTo(left + wide, top, left + wide, top + tall, bend);
      ctx.arcTo(left + wide, top + tall, left, top + tall, bend);
      ctx.arcTo(left, top + tall, left, top, bend);
      ctx.arcTo(left, top, left + wide, top, bend);
      ctx.closePath();
      return this;
    },
    fill: function (color, alpha) {
      ctx.globalAlpha = this.alpha * (alpha == null ? 1 : alpha);
      ctx.fillStyle = colors[color] || color;
      ctx.fill();
      return this;
    },
    stroke: function (color, alpha, width, dash, offset) {
      ctx.globalAlpha = this.alpha * (alpha == null ? 1 : alpha);
      ctx.strokeStyle = colors[color] || color;
      ctx.lineWidth = (width || 1.25) * this.thin;
      ctx.setLineDash(dash || []);
      ctx.lineDashOffset = offset || 0;
      ctx.stroke();
      return this;
    },
    // a filled dot whose radius is in pixels
    dot: function (x, y, radius, color, alpha) {
      ctx.globalAlpha = this.alpha * (alpha == null ? 1 : alpha);
      ctx.fillStyle = colors[color] || color;
      ctx.beginPath();
      ctx.arc(this.X(x), this.Y(y), radius * Math.min(1.3, this.thin), 0, Math.PI * 2);
      ctx.fill();
      return this;
    },
    // Text keeps its size in pixels. It shows only once the drawing is near
    // its size at rest, and "min" names the scale below which it would not fit.
    text: function (text, x, y, o) {
      o = o || {};
      var show = smooth(0.5, 0.88, this.z) * (o.min ? smooth(o.min * 0.82, o.min, Math.min(this.k, base)) : 1);
      if (show < 0.02) return this;
      ctx.globalAlpha = this.alpha * show * (o.alpha == null ? 1 : o.alpha);
      ctx.font = "500 " + (o.size || 10) + "px " + MONO;
      ctx.textAlign = o.align || "center";
      ctx.textBaseline = o.base || "middle";
      ctx.fillStyle = colors[o.color || "gray"];
      ctx.fillText(text, this.X(x) + (o.dx || 0), this.Y(y) + (o.dy || 0));
      return this;
    },
    // a haze that hides everything from y0 up and thins out by y1
    haze: function (y0, y1) {
      var top = this.Y(y0), bottom = this.Y(y1);
      var fade = ctx.createLinearGradient(0, top, 0, bottom);
      fade.addColorStop(0, colors.bg);
      fade.addColorStop(1, colors.clear);
      ctx.globalAlpha = this.alpha;
      ctx.fillStyle = fade;
      ctx.fillRect(0, Math.min(0, top), W, bottom - Math.min(0, top));
      return this;
    }
  };

  // the theme's colors, read from the page so the drawing follows the theme picker
  function readColors() {
    var style = window.getComputedStyle(root);
    function read(name, fallback) {
      return (style.getPropertyValue(name) || "").trim() || fallback;
    }
    colors = {
      primary: read("--primary", "#60a5fa"),
      accent: read("--accent", "#22d3ee"),
      text: read("--text", "#e0eafc"),
      gray: read("--gray", "#6b8fc4"),
      soft: read("--dark-gray", "#a3c4f0"),
      line: read("--light-gray", "#1e3a5f"),
      bg: read("--background", "#060d1f")
    };
    var hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colors.bg);
    colors.clear = hex
      ? "rgba(" + parseInt(hex[1], 16) + "," + parseInt(hex[2], 16) + "," + parseInt(hex[3], 16) + ",0)"
      : "rgba(0,0,0,0)";
  }

  // ── What is in view ───────────────────────────────────────────────────────

  // the two layers a view lies between, and how far it is from the upper to the lower
  function span() {
    var low = Math.min(last - 1, Math.floor(pos));
    return { low: low, f: pos - low };
  }

  // the layer the view rests on, or -1 while it is moving
  function resting() {
    return !glide && !dragging && !swap && pos === Math.round(pos) ? pos : -1;
  }

  // the words the route in view gives a layer: alt, and hunt (clue, found, chain)
  function told(index) {
    return (route.levels || {})[layers[index].id] || {};
  }

  // the deepest layer the visitor may reach: a fault trace opens the stack one layer at a time
  function reach() {
    return hunt && !hunt.done ? hunt.open : last;
  }

  function env(index) {
    var above = index > 0 ? levels[index - 1].portal({ found: !!hunt && !!hunt.found[index - 1] }) : null;
    return {
      hunt: !!hunt,
      found: !!hunt && !!hunt.found[index],
      from: above ? above.id : -1,
      hot: sideOver || (keys ? sideFocus : ""),
      traced: traced
    };
  }

  // The part of a fault trace under a point of the stage: of the parts whose
  // frames hold the point, the one with the nearest center. Parts overlap on a
  // small screen, so the pointer is matched to a part here, not by the buttons.
  function partAt(x, y) {
    var index = resting();
    var best = null, nearest = Infinity;
    if (!hunt || index < 0 || hunt.found[index]) return null;
    levels[index].parts().forEach(function (part) {
      var box = frameOf(part);
      var dx = x - W / 2 - part.x * base, dy = y - H / 2 - part.y * base;
      if (Math.abs(dx) > Math.max(22, box.w / 2) || Math.abs(dy) > Math.max(22, box.h / 2)) return;
      if (dx * dx + dy * dy < nearest) {
        nearest = dx * dx + dy * dy;
        best = part;
      }
    });
    return best;
  }

  function partOf(index, id) {
    var found = null;
    levels[index].parts().forEach(function (part) {
      if (part.id === id) found = part;
    });
    return found;
  }

  // run drawings on unseen, the route in view's unless a list is given
  function warm(seconds, list) {
    (list || levels).forEach(function (level) {
      for (var n = 0; n < seconds * 30; n++) level.step(1 / 30, QUIET);
    });
  }

  // ── Drawing a frame ───────────────────────────────────────────────────────

  function corners(x, y, w, h, length, color, alpha, width) {
    var l = x - w / 2, r = x + w / 2, t = y - h / 2, b = y + h / 2;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = colors[color];
    ctx.lineWidth = width;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(l, t + length); ctx.lineTo(l, t); ctx.lineTo(l + length, t);
    ctx.moveTo(r - length, t); ctx.lineTo(r, t); ctx.lineTo(r, t + length);
    ctx.moveTo(r, b - length); ctx.lineTo(r, b); ctx.lineTo(r - length, b);
    ctx.moveTo(l + length, b); ctx.lineTo(l, b); ctx.lineTo(l, b - length);
    ctx.stroke();
  }

  // a line of text on a plate of the background color, kept inside the stage;
  // a lit plate swaps the two colors
  function plate(text, x, y, color, alpha, align, lit) {
    ctx.font = "500 10px " + MONO;
    var wide = ctx.measureText(text).width + 12;
    var left = align === "left" ? x : align === "right" ? x - wide : x - wide / 2;
    left = clamp(left, 6, Math.max(6, W - wide - 6));
    var top = clamp(y - 9, 6, H - 24);
    ctx.globalAlpha = lit ? alpha : alpha * 0.86;
    ctx.fillStyle = lit ? colors[color] : colors.bg;
    ctx.fillRect(left, top, wide, 18);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = lit ? colors.bg : colors[color];
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, left + 6, top + 9.5);
  }

  // A label on a leader from a frame. "way" names where the leader leaves the
  // frame: a corner (ne, se, sw, nw) or the middle of a side (e, w). "lead" is
  // the leader's length in units of the drawing. The label changes sides if it
  // would not fit on the stage. It is drawn in the accent color unless "color"
  // names another, at "alpha" (1 unless given).
  function callout(text, x, y, wide, tall, way, lit, lead, color, alpha) {
    var flat = way.length === 1;
    var shade = color || "accent", fade = alpha == null ? 1 : alpha;
    var up = way.charAt(0) === "n", east = way.charAt(way.length - 1) === "e";
    var reach = lead ? lead * base : 16;
    ctx.font = "500 10px " + MONO;
    var room = ctx.measureText(text).width + reach + 28;
    if (east ? x + wide / 2 + room > W : x - wide / 2 - room < 0) east = !east;
    if (!flat && (up ? y - tall / 2 - reach - 16 < 0 : y + tall / 2 + reach + 16 > H)) up = !up;
    var sx = east ? 1 : -1, sy = flat ? 0 : up ? -1 : 1;
    var fromX = x + (sx * wide) / 2, fromY = y + (sy * tall) / 2;
    var toX = fromX + sx * reach, toY = fromY + sy * reach;
    ctx.globalAlpha = 0.9 * fade;
    ctx.strokeStyle = colors[shade];
    ctx.lineWidth = 1.2;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(fromX + sx * 3, fromY + sy * 3);
    ctx.lineTo(toX, toY);
    if (!flat) ctx.lineTo(toX + sx * 8, toY);
    ctx.stroke();
    plate(text, toX + sx * (flat ? 3 : 9), toY, shade, fade, east ? "left" : "right", lit);
  }

  // the frame drawn around a part, in pixels
  function frameOf(part) {
    return {
      w: Math.max(30, (part.w || part.r * 2) * base + 8),
      h: Math.max(30, (part.h || part.r * 2) * base + 8)
    };
  }

  // One drawing grows about a spot inside it while another, in that spot,
  // fades in: f runs from 0 (the outer drawing at rest) to 1 (the inner one).
  // A spot as large as the stage (s of 1) makes the change a plain crossfade.
  // Returns the inner drawing's frame on the stage, in pixels.
  function zoomPair(outer, outerEnv, inner, innerEnv, spot, f) {
    var cx = W / 2, cy = H / 2;
    var zoom = Math.pow(1 / spot.s, f);
    var flat = spot.s > 0.999;
    var camX = flat ? 0 : (spot.x * (1 - 1 / zoom)) / (1 - spot.s);
    var camY = flat ? 0 : (spot.y * (1 - 1 / zoom)) / (1 - spot.s);
    var k = zoom * base;
    if (f < 0.995) {
      pen.set(cx - camX * k, cy - camY * k, k, zoom, 1 - smooth(0.45, 0.95, f));
      outer.draw(pen, outerEnv);
    }

    // the frame of the inner drawing: the whole stage, made small
    var scale = zoom * spot.s;
    var fx = cx + (spot.x - camX) * k, fy = cy + (spot.y - camY) * k;
    var fw = W * scale, fh = H * scale;
    var rise = smooth(0.22, 0.85, f);
    if (rise > 0.004) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(fx - fw / 2, fy - fh / 2, fw, fh);
      ctx.clip();
      ctx.globalAlpha = rise;
      ctx.fillStyle = colors.bg;
      ctx.fillRect(fx - fw / 2, fy - fh / 2, fw, fh);
      pen.set(fx, fy, scale * base, scale, rise);
      inner.draw(pen, innerEnv);
      ctx.restore();
    }
    return { x: fx, y: fy, w: fw, h: fh };
  }

  function render() {
    if (mapT > 0) {
      renderMap();
      return;
    }
    // the map's buttons go with the map, even when the lens changed in one jump
    if (mapButtons.length) dropMapMarks();
    var view = span();
    var low = view.low, f = view.f;
    var cx = W / 2, cy = H / 2;
    var rest = resting();

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0.5px";

    if (swap) {
      // a change of route: the drawing that leaves closes in on the door taken, or fades, as the new one arrives
      zoomPair(swap.from, env(swap.index), swap.to, env(swap.index), swap.spot, ease(clamp(swap.t, 0, 1)));
      stageCorners(-1);
      if (steering) {
        steering = false;
        stage.classList.remove("is-steer");
      }
      placeMarks(-1, 0, 0, 0, 0, false);
      return;
    }

    // the upper drawing grows about the spot where the lower one sits inside it
    var spot = levels[low].portal(env(low)) || { x: 0, y: 0, s: 0.05 };
    var frame = zoomPair(levels[low], env(low), levels[low + 1], env(low + 1), spot, f);
    var fx = frame.x, fy = frame.y, fw = frame.w, fh = frame.h;

    // The frame on the stage: the way into the next layer. At rest it stands
    // around the part the next layer sits in, and a zoom opens it to fill the
    // stage. A fault trace keeps it shut until the faulty part is found, and
    // the frame then marks that part.
    ctx.setLineDash([]);
    var caught = !!hunt && !!hunt.found[low];
    var open = f < 0.995 && (!hunt || caught);
    var lit = doorOver || (doorFocus && keys);
    var host = open && spot.id != null ? partOf(low, spot.id) : null;
    // a door that stands in no probed part brings its own frame
    if (open && !host && spot.w) host = { w: spot.w, h: spot.h, tag: spot.tag, lead: spot.lead };
    var around = host ? frameOf(host) : { w: Math.max(fw, 34), h: Math.max(fh, 26) };
    var shrink = 1 - smooth(0, 0.3, f);
    var dw = Math.max(fw, around.w * shrink), dh = Math.max(fh, around.h * shrink);
    if (open) {
      var glow = (lit || caught || f > 0 ? 1 : 0.72 + 0.28 * Math.sin(clock * 3)) * (1 - smooth(0.7, 1, f));
      corners(fx, fy, dw, dh, Math.min(10, dw / 3), "accent", glow, caught ? 1.8 : 1.5);
      if (f > 0) {
        ctx.globalAlpha = 0.3 * (1 - smooth(0.7, 1, f));
        ctx.strokeRect(fx - fw / 2, fy - fh / 2, fw, fh);
      } else if (lit) {
        ctx.globalAlpha = 0.55;
        ctx.strokeRect(fx - dw / 2, fy - dh / 2, dw, dh);
      }
      if (rest === low) {
        // what the frame holds: a fault that has been found, or the layer behind it
        var next = layers[low + 1];
        var behind = two(next.level) + " " + next.name.toUpperCase();
        callout(caught && !lit ? "FAULT" : behind, fx, fy, dw, dh, (host && host.tag) || "ne", lit, host && host.lead);
      }
    }
    // the deepest layer has no way down: its faulty part is marked where it stands
    if (hunt && rest === last && hunt.found[last]) {
      var deep = partOf(last, levels[last].fault());
      if (deep) {
        var mark = frameOf(deep);
        var mx = cx + deep.x * base, my = cy + deep.y * base;
        corners(mx, my, mark.w, mark.h, Math.min(10, mark.w / 3), "accent", 1, 1.8);
        callout("FAULT", mx, my, mark.w, mark.h, deep.tag || "ne", false, deep.lead);
      }
    }

    if (hunt && rest >= 0 && !hunt.found[rest]) {
      var parts = levels[rest].parts();
      var under = pointer.on && pointer.mouse ? partAt(pointer.x, pointer.y) : null;
      var hot = under ? under.id : keys ? focused : null;
      parts.forEach(function (part) {
        var x = cx + part.x * base, y = cy + part.y * base;
        var box = frameOf(part);
        if (hunt.checked[rest][part.id]) corners(x, y, box.w, box.h, Math.min(7, box.w / 4), "gray", 0.6, 1.1);
        if (part.id === hot) {
          corners(x, y, box.w, box.h, Math.min(10, box.w / 3), "accent", 1, 1.8);
          plate(part.name + " · " + part.reading, x, y + box.h / 2 + 16 > H - 20 ? y - box.h / 2 - 14 : y + box.h / 2 + 14, "text", 1);
        }
      });
      // a cross-hair under the mouse
      if (pointer.on && pointer.mouse) {
        ctx.globalAlpha = 0.22;
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, pointer.y); ctx.lineTo(pointer.x - 12, pointer.y);
        ctx.moveTo(pointer.x + 12, pointer.y); ctx.lineTo(W, pointer.y);
        ctx.moveTo(pointer.x, 0); ctx.lineTo(pointer.x, pointer.y - 12);
        ctx.moveTo(pointer.x, pointer.y + 12); ctx.lineTo(pointer.x, H);
        ctx.stroke();
      }
    }

    // the doors this drawing holds into other routes, at rest and outside a trace
    sideDoors(rest).forEach(function (side) {
      if (side.drawn) return; // the drawing draws this door itself
      var box = sideBox(side);
      var hot = sideOver === side.route || (keys && sideFocus === side.route);
      corners(box.x, box.y, box.w, box.h, Math.min(8, box.w / 3), hot ? "accent" : "soft", hot ? 1 : 0.6, hot ? 1.6 : 1.1);
      if (hot) {
        ctx.globalAlpha = 0.45;
        ctx.strokeRect(box.x - box.w / 2, box.y - box.h / 2, box.w, box.h);
      }
      var name = (routeById[side.route].name || side.route).toUpperCase();
      callout((say.follow || "Follow").toUpperCase() + " " + name, box.x, box.y, box.w, box.h, side.tag || "ne", hot, side.lead,
        hot ? "accent" : "soft", hot ? 1 : 0.85);
    });

    stageCorners(rest);

    // a drawing that answers clicks on its ground (the swarm) says so until the first one
    var steer = rest >= 0 && !!levels[rest].press;
    if (steer !== steering) {
      steering = steer;
      stage.classList.toggle("is-steer", steer);
    }
    if (steer && !steered) {
      var tap = !!window.matchMedia && window.matchMedia("(hover: none)").matches;
      var line = (tap ? say.steerTouch : say.steer) || "";
      // at the foot of the stage, clear of the detail of V-01 across its top
      if (line) plate(line.toUpperCase(), W - 24, H - 22, "soft", 0.92, "right");
    }

    placeMarks(rest, fx, fy, dw, dh, open);
  }

  // the corners of the stage, and the layer in view named in one of them
  function stageCorners(rest) {
    corners(W / 2, H / 2, W - 16, H - 16, 12, "line", 1, 1.2);
    var near = Math.round(pos);
    var here = layers[near];
    ctx.globalAlpha = 0.9 * (rest >= 0 || swap ? 1 : smooth(0.45, 0.15, Math.abs(pos - near)));
    ctx.font = "500 10px " + MONO;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = colors.soft;
    ctx.fillText(two(here.level) + " " + here.name.toUpperCase(), 24, H - 22);
  }

  // The doors into other routes that the drawing at rest holds; a fault trace
  // keeps to its route, so it shows none.
  function sideDoors(rest) {
    if (hunt || rest < 0 || !levels[rest].doors) return [];
    return levels[rest].doors().filter(function (side) { return !!routeById[side.route]; });
  }

  // a door's frame on the stage, in pixels; a door the drawing draws keeps its own size
  function sideBox(side) {
    var pad = side.drawn ? 0 : 8;
    return { x: W / 2 + side.x * base, y: H / 2 + side.y * base, w: side.w * base + pad, h: side.h * base + pad };
  }

  // ── The research map ──────────────────────────────────────────────────────

  function ease(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  // The camera between the two views. At 0 it shows one layer's drawing just as
  // the stage shows it, and at 1 the whole map, with that drawing in its band.
  function camera() {
    var tile = map.tiles[lensTile];
    var e = ease(mapT);
    var x = tile.x + tile.w / 2, y = tile.y + tile.h / 2;
    return { fx: x, fy: y, cx: W / 2 + (x - W / 2) * e, cy: H / 2 + (y - H / 2) * e, s: Math.pow(base / tile.k, 1 - e) };
  }

  var paint = {
    ctx: ctx,
    font: "500 10px " + MONO,
    color: function (name) { return colors[name] || name; },
    plate: function (text, x, y, color, alpha, align, lit) { plate(text, x, y, color, alpha, align, lit); }
  };

  function renderMap() {
    var cam = camera();
    var settled = mapT >= 1;
    var near = Math.round(pos);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0.5px";
    var lit = map.light(sel || (settled && hover && hover.kind !== "tile" ? hover : null));
    map.draw(paint, cam, {
      alpha: smooth(0.3, 0.95, mapT),
      focus: pos,
      lit: lit,
      bloom: !!sel,
      hover: settled ? hover : null,
      focusMark: keys ? mapFocus : null,
      labels: settled
    });
    map.tiles.forEach(function (tile, i) {
      if (i !== lensTile) drawTile(i, cam, smooth(0.45, 1, mapT), 0, i === near);
    });
    drawTile(lensTile, cam, 1, 1 - smooth(0, 0.75, mapT), lensTile === near);
    corners(W / 2, H / 2, W - 16, H - 16, 12, "line", 1, 1.2);
    if (steering) {
      steering = false;
      stage.classList.remove("is-steer");
    }
    if (!door.hidden) door.hidden = true;
    if (marked !== -1) buildMarks(-1);
    placeMapMarks(settled);
  }

  // One layer's drawing in its band of the map. "open" widens its frame toward
  // the whole stage, for the drawing the camera is leaving or reaching.
  function drawTile(i, cam, alpha, open, here) {
    var tile = map.tiles[i];
    var w = tile.w * cam.s, h = tile.h * cam.s;
    var x = cam.cx + (tile.x - cam.fx) * cam.s, y = cam.cy + (tile.y - cam.fy) * cam.s;
    var left = x * (1 - open), top = y * (1 - open);
    var right = x + w + (W - x - w) * open, bottom = y + h + (H - y - h) * open;
    if (alpha < 0.01 || left > W || top > H || right < 0 || bottom < 0) return;
    var pointed = (hover && hover.kind === "tile" && hover.i === i) ||
      (keys && mapFocus && mapFocus.kind === "tile" && mapFocus.i === i);
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, right - left, bottom - top);
    ctx.clip();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = colors.bg;
    ctx.fillRect(left, top, right - left, bottom - top);
    var k = tile.k * cam.s;
    pen.set(x + w / 2, y + h / 2, k, k / base, alpha);
    levels[i].draw(pen, env(i));
    ctx.restore();
    var shut = 1 - open;
    if (shut < 0.02) return;
    corners(x + w / 2, y + h / 2, w, h, Math.min(9, w / 4), here || pointed ? "accent" : "line", alpha * shut, here || pointed ? 1.6 : 1.1);
    if (pointed) {
      ctx.globalAlpha = 0.5 * alpha * shut;
      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, w, h);
    }
    // the layer's number, and its name where the miniature is wide enough
    var name = two(layers[i].level) + (w > 84 ? " " + layers[i].name.toUpperCase() : "");
    plate(name, x + 3, y + h - 12, here || pointed ? "accent" : "soft", alpha * shut * smooth(0.55, 1, mapT), "left");
  }

  // the map's buttons: one for each miniature, thrust, and piece of work, for the keyboard
  function buildMapMarks() {
    var things = map.tiles.map(function (tile) { return { kind: "tile", i: tile.i }; })
      .concat(map.thrusts)
      .concat(map.items);
    things.forEach(function (thing, n) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "rs-mark rs-node";
      button.rsMap = thing;
      button.tabIndex = n ? -1 : 0;
      button.setAttribute("aria-label", nameOf(thing));
      if (thing.kind !== "tile") button.setAttribute("aria-pressed", sel === thing ? "true" : "false");
      marks.appendChild(button);
      mapButtons.push(button);
    });
    placed = -1;
  }

  function dropMapMarks() {
    var hadFocus = mapButtons.indexOf(document.activeElement) >= 0;
    mapButtons.forEach(function (button) { button.remove(); });
    mapButtons = [];
    mapFocus = null;
    if (hadFocus) range.focus({ preventScroll: true });
  }

  function placeMapMarks(settled) {
    if (!settled) {
      if (mapButtons.length) dropMapMarks();
      return;
    }
    if (!mapButtons.length) buildMapMarks();
    if (placed === laidOut) return;
    placed = laidOut;
    mapButtons.forEach(function (button) {
      var thing = button.rsMap;
      var x, y, w, h;
      if (thing.kind === "tile") {
        var tile = map.tiles[thing.i];
        x = tile.x + tile.w / 2;
        y = tile.y + tile.h / 2;
        w = tile.w;
        h = tile.h;
      } else {
        var spot = map.spot(thing);
        x = spot.x;
        y = spot.y;
        w = h = spot.r * 2;
      }
      button.rsX = x;
      button.rsY = y;
      button.style.width = w + "px";
      button.style.height = h + "px";
      button.style.transform = "translate(" + (x - w / 2).toFixed(1) + "px," + (y - h / 2).toFixed(1) + "px)";
    });
  }

  function listOf(names) {
    if (names.length < 3) return names.join(" and ");
    return names.slice(0, -1).join(", ") + ", and " + names[names.length - 1];
  }

  // the layers a thrust works at, from the lowest up, as the model names them
  function spanOf(thrust) {
    if (thrust.through) return mapSay.every || "Every layer";
    var low = layers[thrust.bottom], high = layers[thrust.top];
    return low === high ? low.name : low.name + " to " + high.name.toLowerCase();
  }

  // where a piece of work sits: its thrusts, and the layers in each
  function placesOf(item) {
    return listOf(item.thrusts.map(function (thrust) {
      var rows = [];
      item.places.forEach(function (place) {
        if (place.thrust !== thrust) return;
        rows.push(place.row < 0 ? (mapSay.across || "across the stack") : layers[place.row].name);
      });
      return thrust.short + " (" + listOf(rows) + ")";
    }));
  }

  function plural(n, one, many) {
    return (n < 10 ? NUMBERS[n] : String(n)) + " " + (n === 1 ? one : many);
  }

  function nameOf(thing) {
    if (thing.kind === "tile") {
      var layer = layers[thing.i];
      return (mapSay.zoom || "Zoom into") + " " + layer.name + ", layer " + layer.level + " of " + layers.length;
    }
    if (thing.kind === "thrust") {
      var projects = 0, papers = 0;
      thing.items.forEach(function (item) { if (item.kind === "project") projects += 1; else papers += 1; });
      return thing.name + ": " + (mapSay.thrust || "thrust").toLowerCase() + ", " + spanOf(thing).toLowerCase() + ", " +
        listOf([plural(projects, "project", "projects"), plural(papers, "interactive paper", "interactive papers"),
          plural(thing.pubs.length, "publication", "publications")]);
    }
    var kind = thing.kind === "project" ? (thing.done ? mapSay.completed : mapSay.project) : mapSay.paper;
    return thing.title + ": " + String(kind || "").toLowerCase() + ", " + placesOf(thing);
  }

  function link(text, href, outside) {
    var a = document.createElement("a");
    a.href = href;
    a.textContent = text;
    if (outside) {
      a.target = "_blank";
      a.rel = "noopener";
    }
    return a;
  }

  // the panel under the map: what is chosen, and where it leads
  function showPick() {
    if (!pick) return;
    pick.hidden = lens !== "map";
    if (pick.hidden) return;
    var title = null, line = "", facts = [], links = [];
    pickLinks.textContent = "";
    pickTitle.textContent = "";
    if (!sel) {
      pickKicker.textContent = mapSay.kicker || "";
      pickTitle.textContent = mapSay.title || "";
      pickLine.textContent = mapSay.hint || "";
      pickFacts.textContent = "";
      pickFacts.hidden = true;
      pickLinks.hidden = true;
      pickClear.hidden = true;
      return;
    }
    if (sel.kind === "thrust") {
      var projects = 0, papers = 0;
      sel.items.forEach(function (item) { if (item.kind === "project") projects += 1; else papers += 1; });
      pickKicker.textContent = (mapSay.thrust || "Thrust") + " · " + spanOf(sel);
      title = link(sel.name, "#rm-thrust-" + sel.id);
      line = sel.claim;
      facts = [plural(projects, "project", "projects"), plural(papers, "interactive paper", "interactive papers"),
        plural(sel.pubs.length, "publication", "publications")];
      links.push(link(mapSay.show_thrust || "Show this thrust in the model", "#rm-thrust-" + sel.id));
      var pubs = model && sel.tag ? model.querySelector('[data-rm-pubs="' + sel.tag + '"]') : null;
      if (pubs) {
        var all = link(mapSay.show_pubs || "List its publications", pubs.getAttribute("href"));
        all.setAttribute("data-rs-pubs", sel.tag);
        links.push(all);
      }
    } else if (sel.kind === "pub") {
      pickKicker.textContent = (mapSay.publication || "Publication") + (sel.year ? " · " + sel.year : "") + " · " +
        listOf(sel.thrusts.map(function (thrust) { return thrust.short; }));
      title = sel.url ? link(sel.title, sel.url, true) : null;
      if (!title) pickTitle.textContent = sel.title;
      if (sel.citedBy.length) {
        line = (mapSay.rebuilt || "Rebuilt in the browser as") + " " + listOf(sel.citedBy.map(function (item) { return item.title; })) + ".";
        // one paper: a plain link; several: each by its own title, so no two links read alike
        sel.citedBy.forEach(function (item) {
          links.push(link(sel.citedBy.length > 1 ? shortTitle(item.title) : mapSay.open_paper || "Read the interactive paper", item.url));
        });
      }
      if (sel.url) links.push(link(mapSay.open_pub || "Read the publication", sel.url, true));
    } else {
      var kind = sel.kind === "project" ? (sel.done ? mapSay.completed : mapSay.project) : mapSay.paper;
      pickKicker.textContent = kind + " · " + placesOf(sel);
      title = sel.url ? link(sel.title, sel.url) : null;
      if (!title) pickTitle.textContent = sel.title;
      line = sel.kind === "project" ? sel.line : sel.venue;
      if (sel.url) links.push(link(sel.kind === "project" ? mapSay.open_project || "Open the project" : mapSay.open_paper || "Read the interactive paper", sel.url));
      sel.cites.forEach(function (pub) {
        if (pub.url) links.push(link((mapSay.rebuilds || "Rebuilds") + ": " + shortTitle(pub.title) + (pub.year ? " (" + pub.year + ")" : ""), pub.url, true));
      });
    }
    if (title) pickTitle.appendChild(title);
    pickLine.textContent = line || "";
    pickFacts.textContent = facts.join(" · ");
    pickFacts.hidden = !facts.length;
    links.forEach(function (a) { pickLinks.appendChild(a); });
    pickLinks.hidden = !links.length;
    pickClear.hidden = false;
  }

  function shortTitle(text) {
    return text.length > 70 ? text.slice(0, 68).replace(/\s+\S*$/, "") + "…" : text;
  }

  function chooseModel(kind, id) {
    if (model) model.dispatchEvent(new CustomEvent("rm:choose", { detail: { kind: kind, id: id } }));
  }

  // choose something on the map; choosing it again lets it go
  function select(thing, user) {
    if (!thing || thing.kind === "tile") return;
    if (sel === thing) {
      clearSel(user);
      return;
    }
    sel = thing;
    if (user && thing.kind === "thrust") chooseModel("thrust", thing.id);
    if (user && thing.kind !== "thrust" && modelKind === "thrust") chooseModel("", "");
    afterPick();
  }

  function clearSel(user) {
    if (!sel) return false;
    var was = sel;
    sel = null;
    if (user && was.kind === "thrust" && modelKind === "thrust" && modelId === was.id) chooseModel("", "");
    afterPick();
    return true;
  }

  function afterPick() {
    mapButtons.forEach(function (button) {
      if (button.rsMap.kind !== "tile") button.setAttribute("aria-pressed", sel === button.rsMap ? "true" : "false");
    });
    showPick();
    wake();
  }

  function same(a, b) {
    return a === b || (!!a && !!b && a.kind === "tile" && b.kind === "tile" && a.i === b.i);
  }

  // Switch views. The camera pulls back from the layer in view to the map, or
  // closes in on the band in view. A fault trace keeps to the drawing.
  function setLens(want) {
    if (!map || want === lens || (want === "map" && hunt)) return;
    lens = want;
    started = true;
    if (glide || dragging || pos !== Math.round(pos)) {
      // a zoom on its way ends on its layer first
      glide = null;
      dragging = false;
      pos = dest = clamp(Math.round(dest), 0, last);
      arrive(false);
    }
    lensTile = Math.round(pos);
    hover = null;
    stage.classList.remove("is-point");
    root.classList.toggle("rs-mapping", lens === "map");
    lensButtons.forEach(function (button) {
      button.setAttribute("aria-pressed", button.getAttribute("data-rs-lens") === lens ? "true" : "false");
    });
    resize();
    if (still() || !started || !onScreen()) mapT = lens === "map" ? 1 : 0;
    canvas.setAttribute("aria-label", lens === "map" ? mapSay.alt || "" : told(Math.round(pos)).alt || "");
    if (said) said.textContent = lens === "map" ? mapSay.kicker || "" : "Layer " + layers[Math.round(pos)].level + " of " + layers.length + ": " + layers[Math.round(pos)].name + ".";
    report();
    showPick();
    wake();
    emit("rs:lens", { lens: lens });
  }

  // from a miniature on the map into its layer's drawing
  function enterTile(index, keyboard) {
    if (hunt) return;
    index = clamp(index, 0, last);
    if (index !== pos || index !== dest) {
      glide = null;
      dragging = false;
      pos = dest = index;
      arrive(false);
    }
    tellModel(index);
    setLens("system");
    if (keyboard) range.focus({ preventScroll: true });
  }

  function mapClick(x, y) {
    var thing = map.at(x, y, !!sel);
    if (!thing) {
      clearSel(true);
    } else if (thing.kind === "tile") {
      enterTile(thing.i, false);
    } else {
      select(thing, true);
    }
  }

  // ── The buttons laid over the drawing ─────────────────────────────────────

  function placeMarks(rest, fx, fy, fw, fh, open) {
    var want = hunt && rest >= 0 && !hunt.found[rest] ? rest : -1;
    if (want !== marked) buildMarks(want);
    if (want >= 0) {
      var parts = levels[want].parts();
      var relabel = refresh <= 0;
      if (relabel) refresh = 0.6;
      buttons.forEach(function (button, n) {
        var part = parts[n];
        if (!part) return;
        var box = frameOf(part);
        var wide = Math.max(40, box.w), tall = Math.max(40, box.h);
        var x = W / 2 + part.x * base, y = H / 2 + part.y * base;
        button.rsX = x;
        button.rsY = y;
        button.style.width = wide + "px";
        button.style.height = tall + "px";
        button.style.transform = "translate(" + (x - wide / 2).toFixed(1) + "px," + (y - tall / 2).toFixed(1) + "px)";
        if (relabel) {
          var checked = !!hunt.checked[want][part.id];
          var label = part.name + ": " + part.reading + (checked ? ". Checked: not the fault." : ".");
          if (button.getAttribute("aria-label") !== label) button.setAttribute("aria-label", label);
          if (button.getAttribute("aria-pressed") !== String(checked)) button.setAttribute("aria-pressed", String(checked));
        }
      });
    }

    var showDoor = open && rest >= 0 && rest < last;
    if (door.hidden === showDoor) door.hidden = !showDoor;
    if (showDoor) {
      var wide = Math.max(44, fw), tall = Math.max(44, fh);
      var label = (hunt ? "Descend to " : "Zoom into ") + layers[rest + 1].name;
      door.style.width = wide + "px";
      door.style.height = tall + "px";
      door.style.transform = "translate(" + (fx - wide / 2).toFixed(1) + "px," + (fy - tall / 2).toFixed(1) + "px)";
      if (door.getAttribute("aria-label") !== label) door.setAttribute("aria-label", label);
    }
    placeSides(rest);
  }

  // the buttons over the doors into other routes, made again when the drawing or the route changes
  function placeSides(rest) {
    var list = sideDoors(rest);
    // the buttons stay as long as the same doors stand, so a door that becomes
    // the way along the route in view keeps the focus
    var key = list.length ? rest + ":" + list.map(function (side) { return side.route; }).join(",") : "";
    if (key !== sidesKey) {
      var had = sides.filter(function (button) { return button === document.activeElement; })[0];
      sides.forEach(function (button) { button.remove(); });
      sides = [];
      sidesKey = key;
      sideOver = sideFocus = "";
      list.forEach(function (side) {
        var button = document.createElement("button");
        button.type = "button";
        button.className = side.drawn ? "rs-door rs-side rs-row" : "rs-door rs-side";
        marks.appendChild(button);
        sides.push(button);
      });
      if (had) range.focus({ preventScroll: true });
    }
    sides.forEach(function (button, n) {
      var side = button.rsSide = list[n];
      var target = routeById[side.route];
      var label = side.route === route.id && rest < last
        ? (say.descend_route || "{route}, the route in view: descend to {layer}")
          .replace("{route}", target.name).replace("{layer}", layers[rest + 1].name)
        : (say.follow || "Follow") + " " + target.name + ": " + (target.line || "");
      if (button.getAttribute("aria-label") !== label) button.setAttribute("aria-label", label);
      var box = sideBox(side);
      var wide = side.drawn ? box.w : Math.max(40, box.w), tall = side.drawn ? box.h : Math.max(40, box.h);
      button.style.width = wide + "px";
      button.style.height = tall + "px";
      button.style.transform = "translate(" + (box.x - wide / 2).toFixed(1) + "px," + (box.y - tall / 2).toFixed(1) + "px)";
    });
  }

  function buildMarks(index) {
    var hadFocus = marks.contains(document.activeElement) && document.activeElement !== door && sides.indexOf(document.activeElement) < 0;
    buttons.forEach(function (button) { button.remove(); });
    buttons = [];
    focused = null;
    marked = index;
    refresh = 0;
    if (index < 0) return;
    levels[index].parts().forEach(function (part, n) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "rs-mark";
      button.rsPart = part.id;
      button.tabIndex = n ? -1 : 0;
      button.setAttribute("aria-label", part.name);
      marks.appendChild(button);
      buttons.push(button);
    });
    if ((hadFocus || toParts) && buttons[0]) buttons[0].focus({ preventScroll: true });
    toParts = false;
  }

  // the button on the stage nearest to one, in the direction of an arrow key
  function neighbor(from, key) {
    var way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
    var best = null, bestScore = Infinity;
    (mapButtons.indexOf(from) >= 0 ? mapButtons : buttons).forEach(function (button) {
      if (button === from) return;
      var dx = button.rsX - from.rsX, dy = button.rsY - from.rsY;
      var ahead = dx * way[0] + dy * way[1];
      var aside = Math.abs(dx * way[1] + dy * way[0]);
      if (ahead < 2) return;
      if (ahead + aside * 2 < bestScore) {
        bestScore = ahead + aside * 2;
        best = button;
      }
    });
    return best;
  }

  // ── Moving through the stack ──────────────────────────────────────────────

  function fill() {
    range.style.setProperty("--rs-fill", ((pos / last) * 100).toFixed(2) + "%");
  }

  function describe(index) {
    var layer = layers[index];
    shown = index;
    if (nameText) nameText.textContent = layer.name;
    canvas.setAttribute("aria-label", (lens === "map" ? mapSay.alt : told(index).alt) || layer.name);
    range.setAttribute("aria-valuetext", "Layer " + layer.level + " of " + layers.length + ": " + layer.name);
    ticks.forEach(function (tick, n) {
      if (n === index) tick.setAttribute("aria-current", "true");
      else tick.removeAttribute("aria-current");
    });
    ats.forEach(function (line) {
      line.hidden = line.getAttribute("data-rs-at") !== layer.id;
    });
    report();
  }

  // The layers' descriptions run to different lengths, and so do a fault
  // trace's clues and findings. The words above the stage keep the height of
  // the longest of their kind at their width: outside a trace, the six
  // descriptions; during one, every clue and finding on the route in view, and
  // the trace's own line above them at its longest (it counts probes in words
  // up to nine). The stage and the buttons then stay put as the layer in view,
  // or the step of the trace, changes. Full screen, the stage has a row of its
  // own, so a trace's words there take only the room they need, and the
  // reading under them stays near.
  var heldKey = "";
  var heldHeight = "";
  var heldKick = "";
  function hold(again) {
    if (!whatText) return;
    if (hunt && immersed) {
      whatText.style.minHeight = "";
      if (kicker) kicker.style.minHeight = "";
      return;
    }
    var key = whatText.clientWidth + " " + (kicker ? kicker.clientWidth : 0) + (hunt ? " " + route.id : "");
    if (again || key !== heldKey) {
      var texts = [];
      var kicks = [];
      layers.forEach(function (layer, index) {
        var clue = told(index).hunt || {};
        if (!hunt) texts.push(layer.what);
        else texts.push(clue.clue || "", clue.found || "");
      });
      if (hunt) {
        [0, last].forEach(function (index) {
          [0, 3, 7, 8, 88].forEach(function (probes) { kicks.push(traceLine(index, probes)); });
        });
      }
      heldKey = key;
      heldHeight = tallest(whatText, texts);
      heldKick = kicker && hunt ? tallest(kicker, kicks) : "";
    }
    whatText.style.minHeight = heldHeight;
    if (kicker) kicker.style.minHeight = heldKick;
  }

  // the height of the tallest of these lines in this element, at its width
  function tallest(element, lines) {
    var text = element.textContent;
    var most = 0;
    element.style.minHeight = "";
    lines.forEach(function (line) {
      element.textContent = line;
      most = Math.max(most, element.getBoundingClientRect().height);
    });
    element.textContent = text;
    return element.clientWidth && most ? Math.ceil(most) + "px" : "";
  }

  // the line above a fault trace's clue: the route, the step, and the probes so far
  function traceLine(index, probes) {
    return "Fault trace · " + route.name + " · step " + (index + 1) + " of " + layers.length + " · " +
      (probes ? count(probes, "probe") : "no probes yet");
  }

  // what to do at the start of each step of a fault trace; a screen without a pointer hears nothing of keys
  function hint() {
    var touch = !!window.matchMedia && window.matchMedia("(hover: none)").matches;
    return (words.hint || "") + (touch || !words.keys ? "" : " " + words.keys);
  }

  // The words a fault trace changes. Above the stage: what the layer in view
  // is made of, or the clue for this step of the trace. Under it: what the
  // last probe read, and the way down once the faulty part is found.
  function report() {
    var index = Math.max(0, shown);
    var layer = layers[index];
    var clue = told(index).hunt || {};
    var found = !!hunt && !!hunt.found[index];
    if (kicker) {
      kicker.textContent = hunt
        ? traceLine(index, hunt.probes)
        : (lens === "map" ? (mapSay.kicker || "Research map") + " · " : "") + "Layer " + layer.level + " of " + layers.length;
    }
    if (whatText) {
      whatText.textContent = hunt ? (found ? clue.found : clue.clue) || "" : layer.what;
      hold();
    }
    if (probeRow) probeRow.hidden = !hunt;
    if (brief) brief.hidden = !hunt || !hunt.summary;
    if (!hunt) return;
    if (resultText) resultText.textContent = found ? hunt.readings[index] || "" : hunt.missed[index] || hint();
    if (descendButton) {
      descendButton.hidden = !found || index >= last;
      if (!descendButton.hidden && descendText) descendText.textContent = " to " + layers[index + 1].name;
    }
    if (hunt.summary && briefKicker) {
      briefKicker.textContent = "Fault traced · " + route.name + " · " + count(layers.length, "layer") + " · " + count(hunt.probes, "probe");
    }
  }

  function locks() {
    var limit = reach();
    ticks.forEach(function (tick, n) {
      tick.classList.toggle("is-locked", n > limit);
      if (n > limit) tick.setAttribute("aria-disabled", "true");
      else tick.removeAttribute("aria-disabled");
    });
    steps.forEach(function (button) {
      var blocked = Number(button.getAttribute("data-rs-step")) > 0 ? dest >= limit : dest <= 0;
      if (blocked) button.setAttribute("aria-disabled", "true");
      else button.removeAttribute("aria-disabled");
    });
  }

  function tellModel(index) {
    if (!model || (modelKind === "layer" && layers[index].id === modelId)) return;
    chooseModel("layer", layers[index].id);
  }

  // the end of a zoom
  function arrive(announce) {
    range.value = String(pos);
    fill();
    locks();
    if (shown !== pos) describe(pos);
    if (announce && said) {
      var layer = layers[pos];
      var clue = told(pos).hunt || {};
      said.textContent = "Layer " + layer.level + " of " + layers.length + ": " + layer.name + "." +
        (hunt ? " " + ((hunt.found[pos] ? clue.found : clue.clue) || "") : "");
    }
  }

  function go(index, user, announce) {
    index = clamp(index, 0, reach());
    if (user) started = true;
    dest = index;
    dragging = false;
    if (user) tellModel(index);
    locks();
    if (index === pos) {
      glide = null;
      arrive(announce);
    } else if (still() || !started || !onScreen()) {
      // no one sees a glide off screen: the scene waits on the new layer instead
      pos = index;
      glide = null;
      arrive(announce);
    } else {
      glide = { from: pos, to: index, start: 0, time: clamp(Math.abs(index - pos) * 1.15, 0.5, 2.6), announce: announce };
    }
    wake();
  }

  function moveGlide(now) {
    if (!glide.start) glide.start = now;
    var t = clamp((now - glide.start) / (glide.time * 1000), 0, 1);
    var ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    pos = glide.from + (glide.to - glide.from) * ease;
    range.value = String(pos);
    fill();
    if (t >= 1) {
      var announce = glide.announce;
      pos = glide.to;
      glide = null;
      arrive(announce);
    }
  }

  // ── The loop ──────────────────────────────────────────────────────────────

  // whether the stage shows on screen right now (the observer below reports a frame late)
  function onScreen() {
    var box = stage.getBoundingClientRect();
    return !document.hidden && box.bottom > 0 && box.top < (window.innerHeight || document.documentElement.clientHeight);
  }

  function running() {
    return visible && !document.hidden && (!paused || !!glide || !!swap || dragging || mapT !== (lens === "map" ? 1 : 0));
  }

  function wake() {
    if (!frame) frame = window.requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = 0;
    var dt = before ? Math.min(0.05, (now - before) / 1000) : 0.016;
    before = now;
    if (glide) moveGlide(now);
    if (swap) {
      swap.t += dt / SWAP_TIME;
      if (swap.t >= 1) swap = null;
    }
    var wantT = lens === "map" ? 1 : 0;
    if (mapT !== wantT) mapT = still() ? wantT : clamp(mapT + (wantT ? dt : -dt) / LENS_TIME, 0, 1);
    if (!paused) {
      var view = span();
      clock += dt;
      if (mapT > 0) {
        // the map shows every layer at once
        levels.forEach(function (level, n) { level.step(dt, env(n)); });
        map.step(dt, !!sel);
      } else if (swap) {
        swap.from.step(dt, env(swap.index));
        swap.to.step(dt, env(swap.index));
      } else {
        if (view.f < 1) levels[view.low].step(dt, env(view.low));
        if (view.f > 0) levels[view.low + 1].step(dt, env(view.low + 1));
      }
    }
    refresh -= dt;
    var near = Math.round(pos);
    if (near !== shown) describe(near);
    render();
    if (running()) frame = window.requestAnimationFrame(tick);
    else before = 0;
  }

  function headerHeight() {
    var header = document.querySelector("header");
    var pinned = header && /sticky|fixed/.test(window.getComputedStyle(header).position);
    return pinned ? header.offsetHeight : 0;
  }

  // The stage shares one screen, under the site's header, with its slider; a
  // fault trace keeps its clue and the probe's reading on that screen instead.
  // The room left for the stage goes to the style sheet, which caps its height.
  function fit() {
    if (immersed) return;
    var beside = hunt && head && probeRow
      ? head.offsetHeight + probeRow.offsetHeight + 28
      : (zoomBar ? zoomBar.offsetHeight : 80) + 30;
    var value = Math.max(250, Math.round(window.innerHeight - headerHeight() - beside)) + "px";
    if (root.style.getPropertyValue("--rs-room") !== value) root.style.setProperty("--rs-room", value);
  }

  // bring the clue, the stage, and the reading of a fault trace onto the screen
  function frameUp() {
    if (immersed || !head || !probeRow) return;
    var top = head.getBoundingClientRect().top;
    var floor = headerHeight();
    if (top >= floor + 6 && probeRow.getBoundingClientRect().bottom <= window.innerHeight) return;
    window.scrollBy({ top: top - floor - 14, behavior: still() ? "auto" : "smooth" });
  }

  function resize() {
    hold();
    fit();
    var box = stage.getBoundingClientRect();
    W = Math.max(1, Math.round(box.width));
    H = Math.max(1, Math.round(box.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    base = Math.min(W / 3, H / 2) * 0.96;
    if (map) {
      map.layout(W, H);
      laidOut += 1;
    }
    wake();
  }

  // ── Routes ────────────────────────────────────────────────────────────────

  // The lab's work along a route, layer by layer: its interactive papers and
  // projects, joined with their titles and links from the map's data.
  function workOf(item) {
    var info = data.map || {};
    var list = [];
    (item.work || []).forEach(function (cell) {
      (cell.papers || []).forEach(function (slug) {
        var paper = (info.papers || {})[slug];
        if (paper) list.push({ kind: "paper", key: "x:" + slug, layer: cell.layer, title: paper.t, url: paper.u });
      });
      (cell.projects || []).forEach(function (title) {
        var project = (info.projects || {})[title];
        if (project) list.push({ kind: "project", key: "p:" + title, layer: cell.layer, title: title, url: project.u });
      });
    });
    return list;
  }

  // Where a route's work sits in the model below: for each piece, the cells
  // (thrust and layer) at the layer the route meets it, or, where the model
  // puts it at another layer, every cell it holds there.
  function cellsOf(item) {
    var places = ((data.map || {}).places || []).filter(function (place) { return !!place; });
    var cells = [];
    workOf(item).forEach(function (piece) {
      var mine = places.filter(function (place) { return place[0] + ":" + place[1] === piece.key && place[3] !== "all"; });
      var here = mine.filter(function (place) { return place[3] === piece.layer; });
      (here.length ? here : mine).forEach(function (place) {
        var cell = place[2] + ":" + place[3];
        if (cells.indexOf(cell) < 0) cells.push(cell);
      });
    });
    return cells;
  }

  // tell the model below and the map which route is on show, and where its work sits
  function tellRoute() {
    var cells = cellsOf(route);
    var thrusts = [];
    cells.forEach(function (cell) {
      var id = cell.split(":")[0];
      if (thrusts.indexOf(id) < 0) thrusts.push(id);
    });
    var keys = workOf(route).map(function (piece) { return piece.key; });
    if (map && map.route) map.route({ thrusts: thrusts, items: keys });
    if (model) {
      // kept on the model too, for a model whose script starts after this one
      var detail = { id: route.id, name: route.name, cells: cells, key: (say.routeKey || "").replace("{route}", route.name.toLowerCase()) };
      model.rsRoute = detail;
      model.dispatchEvent(new CustomEvent("rm:route", { detail: detail }));
    }
  }

  // Follow another part of the vehicle. The drawings two routes share stay in
  // view and show the new route; where the drawing in view changes, the old
  // one gives way to the new, closing in on the door taken ("side") if any.
  function setRoute(id, side) {
    var next = routeById[id];
    if (!next || next === route || hunt) return;
    started = true;
    if (glide || dragging || pos !== Math.round(pos)) {
      // a zoom on its way ends on its layer first
      glide = null;
      dragging = false;
      pos = dest = clamp(Math.round(dest), 0, last);
      arrive(false);
    }
    var index = Math.round(pos);
    var leaving = swap ? swap.to : levels[index];
    swap = null;
    route = next;
    levels = levelsOf(route.id);
    levels.forEach(function (level) {
      if (level.route) level.route(route.id);
    });
    if (levels[index] !== leaving && lens === "system" && !still() && onScreen()) {
      var spot = side ? { x: side.x, y: side.y, s: clamp(Math.min(side.w / 3, side.h / 2), 0.05, 1) } : { x: 0, y: 0, s: 1 };
      swap = { index: index, from: leaving, to: levels[index], spot: spot, t: 0 };
    }
    showRoute();
    describe(index);
    if (said) said.textContent = (say.following || "Following") + " " + route.name + ". " + (route.line || "");
    tellRoute();
    if (lens === "map") showPick();
    wake();
    emit("rs:route", { route: route.id });
  }

  // the line above the stage: the route on show, and what goes wrong at its top
  function showRoute() {
    if (routeLine) routeLine.textContent = route.line || "";
    if (routeName) routeName.textContent = route.name;
    root.setAttribute("data-rs-on", route.id);
  }

  // ── The fault trace ───────────────────────────────────────────────────────

  // The summary of a trace: how it ended, the chain of causes from the bottom
  // of the stack up, and the lab's work at each step of the route.
  function buildChain() {
    chainList.textContent = "";
    if (briefDone) briefDone.textContent = route.done || "";
    if (briefNote) briefNote.textContent = route.note || "";
    var next = nextRoute();
    if (nextButton) {
      nextButton.hidden = !next;
      nextButton.rsRoute = next ? next.id : "";
      if (next && nextText) nextText.textContent = (words.next || "Next route: {route}").replace("{route}", next.name);
    }
    var work = workOf(route);
    for (var n = last; n >= 0; n--) {
      var item = document.createElement("li");
      var level = document.createElement("span");
      var name = document.createElement("span");
      var line = document.createElement("span");
      level.className = "rs-chain-n";
      level.textContent = two(layers[n].level);
      name.className = "rs-chain-name";
      name.textContent = layers[n].name;
      line.className = "rs-chain-line";
      line.textContent = (told(n).hunt || {}).chain || "";
      item.appendChild(level);
      item.appendChild(name);
      item.appendChild(line);
      var here = work.filter(function (piece) { return piece.layer === layers[n].id; });
      if (here.length) {
        var links = document.createElement("span");
        links.className = "rs-chain-work";
        here.forEach(function (piece) {
          var tag = document.createElement("span");
          tag.className = "rs-chain-kind";
          tag.textContent = piece.kind === "paper" ? (mapSay.paper || "Interactive paper") : (mapSay.project || "Project");
          var where = piece.url ? link(piece.title, piece.url) : document.createElement("span");
          if (!piece.url) where.textContent = piece.title;
          var one = document.createElement("span");
          one.className = "rs-chain-piece";
          one.appendChild(tag);
          one.appendChild(where);
          links.appendChild(one);
        });
        item.appendChild(links);
      }
      chainList.appendChild(item);
    }
  }

  // the map waits while a trace is on: its button is shut, and a trace started from the map returns to the drawing
  function lockLens(locked) {
    lensButtons.forEach(function (button) {
      if (button.getAttribute("data-rs-lens") !== "map") return;
      if (locked) button.setAttribute("aria-disabled", "true");
      else button.removeAttribute("aria-disabled");
    });
  }

  function startHunt() {
    // a change of route still on its way gives way to the trace, which starts at the top
    swap = null;
    if (lens === "map") {
      setLens("system");
      mapT = 0;
    }
    lockLens(true);
    hunt = {
      open: 0, probes: 0, done: false, summary: false,
      found: [], readings: [], missed: [], last: [],
      checked: layers.map(function () { return {}; })
    };
    levels.forEach(function (level) {
      level.arm(function (n) { return Math.floor(Math.random() * n); });
    });
    warm(12); // long enough for every fault to show
    root.classList.add("rs-hunting");
    huntButton.setAttribute("aria-pressed", "true");
    if (huntText) huntText.textContent = words.leave || "Leave the trace";
    buildMarks(-1);
    go(0, true);
    report();
    resize();
    frameUp();
    emit("rs:trace", { state: "start", route: route.id });
  }

  function endHunt() {
    if (!hunt) return;
    levels.forEach(function (level) { level.arm(); });
    hunt = null;
    lockLens(false);
    root.classList.remove("rs-hunting");
    huntButton.setAttribute("aria-pressed", "false");
    if (huntText) huntText.textContent = words.start || "Trace a fault";
    report();
    locks();
    resize();
    emit("rs:trace", { state: "end", route: route.id });
  }

  function probe(id) {
    var index = resting();
    if (!hunt || index < 0 || hunt.found[index]) return;
    if (hunt.checked[index][id]) {
      unprobe(index, id);
      return;
    }
    var part = partOf(index, id);
    if (!part) return;
    var reading = part.name + ": " + part.reading + ".";
    hunt.probes += 1;
    if (levels[index].fault() === id) {
      hunt.found[index] = true;
      hunt.readings[index] = reading;
      hunt.open = Math.min(last, index + 1);
      if (index === last) {
        hunt.done = true;
        hunt.summary = true;
        keepTraced(route.id, hunt.probes);
        buildChain();
      }
      locks();
      report();
      if (hunt.summary) {
        // the trace is over: the chain of causes is under the slider (in full screen, in the panel beside the stage)
        if (brief.scrollIntoView && !immersed) brief.scrollIntoView({ block: "nearest", behavior: still() ? "auto" : "smooth" });
        // the next route not yet traced, if one is left, or another trace of this one
        (nextButton && !nextButton.hidden ? nextButton : againButton).focus({ preventScroll: true });
        emit("rs:trace", { state: "done", route: route.id, probes: hunt.probes });
      } else {
        descendButton.focus({ preventScroll: true });
      }
    } else {
      hunt.checked[index][id] = true;
      hunt.last[index] = id;
      hunt.missed[index] = reading + " " + (words.miss || "");
      report();
      refresh = 0;
    }
    wake();
  }

  // A second press on a part already probed takes the probe back: its mark
  // clears, it no longer counts, and if its reading shows, the hint returns.
  function unprobe(index, id) {
    delete hunt.checked[index][id];
    hunt.probes = Math.max(0, hunt.probes - 1);
    if (hunt.last[index] === id) {
      hunt.last[index] = null;
      hunt.missed[index] = null;
    }
    report();
    refresh = 0;
    wake();
  }

  // Escape takes back the probe whose reading shows, as a second press on its part does
  function releaseProbe() {
    var index = resting();
    if (!hunt || index < 0 || hunt.found[index] || hunt.last[index] == null) return false;
    unprobe(index, hunt.last[index]);
    return true;
  }

  // ── Listening ─────────────────────────────────────────────────────────────

  range.addEventListener("input", function () {
    var value = clamp(Number(range.value), 0, reach());
    if (!dragging) grabbed = pos;
    glide = null;
    dragging = true;
    started = true;
    pos = value;
    if (value !== Number(range.value)) range.value = String(value);
    fill();
    var near = Math.round(pos);
    if (near !== dest) {
      dest = near;
      tellModel(near);
      locks();
    }
    wake();
  });

  // letting go settles the view on the nearest layer
  range.addEventListener("change", function () {
    var to = Math.round(pos);
    // a short push from a screen reader's slider gesture still moves one layer
    if (dragging && to === Math.round(grabbed) && Math.abs(pos - grabbed) > 0.15) to += pos > grabbed ? 1 : -1;
    go(to, true);
  });

  // Full screen, the arrows go the way the view's own keys go (research-immersive.js):
  // down is one layer closer in, and the layer's number counts down with it.
  range.addEventListener("keydown", function (event) {
    var by = (immersed
      ? { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }
      : { ArrowRight: 1, ArrowUp: 1, PageUp: 1, ArrowLeft: -1, ArrowDown: -1, PageDown: -1 })[event.key];
    var to = event.key === "Home" ? 0 : event.key === "End" ? last : by ? dest + by : null;
    if (to === null) return;
    event.preventDefault();
    go(to, true);
  });

  root.addEventListener("click", function (event) {
    var button = event.target.closest ? event.target.closest("button") : null;
    if (!button || !root.contains(button)) return;
    if (button.getAttribute("aria-disabled") === "true") return;
    if (button.hasAttribute("data-rs-step")) {
      go(dest + Number(button.getAttribute("data-rs-step")), true, true);
    } else if (button.hasAttribute("data-rs-level")) {
      var index = ticks.indexOf(button);
      // a second press on the layer the model shows lets it go: the model returns to its index
      if (index === dest && modelKind === "layer" && modelId === layers[index].id) chooseModel("", "");
      else go(index, true, true);
    } else if (button.hasAttribute("data-rs-lens")) {
      setLens(button.getAttribute("data-rs-lens"));
    } else if (button.rsMap) {
      // a key press on one of the map's buttons; the mouse and touch reach the map through the canvas
      if (button.rsMap.kind === "tile") enterTile(button.rsMap.i, true);
      else select(button.rsMap, true);
    } else if (button === pickClear) {
      clearSel(true);
      var back = mapButtons.filter(function (item) { return item.tabIndex === 0; })[0];
      if (back) back.focus({ preventScroll: true });
    } else if (button.rsSide) {
      var side = button.rsSide;
      if (side.route === route.id) {
        // the way along the route in view leads down, as the frame on the stage does
        sideOver = sideFocus = "";
        go(resting() + 1, true, true);
        range.focus({ preventScroll: true });
      } else if (side.drawn) {
        // a row of the detail: the route changes, and the row keeps the focus
        setRoute(side.route, side);
      } else {
        // a door into another route: its buttons give way to the new route's doors
        sideOver = sideFocus = "";
        setRoute(side.route, side);
        range.focus({ preventScroll: true });
      }
    } else if (button === door) {
      doorOver = doorFocus = false;
      go(resting() + 1, true, true);
      // the door has just closed behind the visitor: keep the focus on the stage's controls
      range.focus({ preventScroll: true });
    } else if (button.classList.contains("rs-mark")) {
      // a click or a tap probes the part nearest to it; a key press, the part whose button has the focus
      var box = canvas.getBoundingClientRect();
      var under = event.detail ? partAt(event.clientX - box.left, event.clientY - box.top) : null;
      probe(under ? under.id : button.rsPart);
    } else if (button === pauseButton) {
      paused = !paused;
      pauseButton.setAttribute("aria-pressed", paused ? "true" : "false");
      if (pauseText) pauseText.textContent = paused ? "Play" : "Pause";
      var icon = pauseButton.querySelector(".icon");
      if (icon) {
        icon.classList.toggle("fa-pause", !paused);
        icon.classList.toggle("fa-play", paused);
      }
      wake();
    } else if (button === huntButton) {
      if (hunt) endHunt(); else startHunt();
    } else if (button === leaveButton) {
      endHunt();
      huntButton.focus({ preventScroll: true });
    } else if (button === againButton) {
      startHunt();
      huntButton.focus({ preventScroll: true });
    } else if (button === nextButton) {
      var onward = routeById[nextButton.rsRoute];
      if (!onward) return;
      endHunt();
      setRoute(onward.id);
      startHunt();
      huntButton.focus({ preventScroll: true });
    } else if (button === descendButton) {
      // the button is about to go: the focus waits on the slider, then moves to the parts of the next layer
      toParts = true;
      range.focus({ preventScroll: true });
      go(dest + 1, true, true);
    }
  });

  // arrow keys move among the parts on the stage
  marks.addEventListener("keydown", function (event) {
    var button = event.target.closest ? event.target.closest(".rs-mark") : null;
    if (!button || !/^Arrow/.test(event.key)) return;
    event.preventDefault();
    var next = neighbor(button, event.key);
    if (!next) return;
    button.tabIndex = -1;
    next.tabIndex = 0;
    next.focus({ preventScroll: true });
  });

  marks.addEventListener("focusin", function (event) {
    focused = event.target.classList.contains("rs-mark") ? event.target.rsPart : null;
    mapFocus = event.target.rsMap || null;
    doorFocus = event.target === door;
    sideFocus = event.target.rsSide ? event.target.rsSide.route : "";
    // the map's buttons keep one place in the tab order: the last one used
    if (mapFocus) {
      mapButtons.forEach(function (button) { button.tabIndex = button === event.target ? 0 : -1; });
    }
    wake();
  });
  marks.addEventListener("focusout", function () {
    focused = null;
    mapFocus = null;
    doorFocus = false;
    sideFocus = "";
    wake();
  });
  marks.addEventListener("pointerover", function (event) {
    doorOver = event.target === door && event.pointerType !== "touch";
    sideOver = event.target.rsSide && event.pointerType !== "touch" ? event.target.rsSide.route : "";
    wake();
  });
  marks.addEventListener("pointerout", function () {
    doorOver = false;
    sideOver = "";
    wake();
  });

  function point(event) {
    var box = canvas.getBoundingClientRect();
    pointer.x = event.clientX - box.left;
    pointer.y = event.clientY - box.top;
    pointer.on = true;
    pointer.mouse = event.pointerType === "mouse";
    keys = false;
    if (mapT >= 1) {
      // the map lights what the mouse is on
      var under = pointer.mouse ? map.at(pointer.x, pointer.y, !!sel) : null;
      if (!same(under, hover)) {
        hover = under;
        stage.classList.toggle("is-point", !!under);
      }
    }
    wake();
  }
  stage.addEventListener("pointermove", point);
  stage.addEventListener("pointerdown", point);
  ["pointerleave", "pointercancel"].forEach(function (type) {
    stage.addEventListener(type, function () {
      pointer.on = false;
      hover = null;
      stage.classList.remove("is-point");
      wake();
    });
  });

  // A click or a tap on the drawing itself, not on a button over it: on the
  // swarm it sends the group to that spot of the ground, and on the map it
  // chooses what is there, or lets the choice go if nothing is.
  stage.addEventListener("click", function (event) {
    if (event.target !== canvas) return;
    var box = canvas.getBoundingClientRect();
    var x = event.clientX - box.left, y = event.clientY - box.top;
    if (mapT > 0) {
      if (mapT >= 1) mapClick(x, y);
      return;
    }
    var rest = resting();
    if (rest < 0 || !levels[rest].press) return;
    if (levels[rest].press({ x: (x - W / 2) / base, y: (y - H / 2) / base })) {
      steered = true;
      started = true;
      // A paused drawing (as it starts for a visitor who asked for less motion)
      // shows the swarm already there: six seconds of flight, in one frame.
      if (paused) {
        for (var n = 0; n < 240; n++) levels[rest].step(1 / 40, env(rest));
      }
      wake();
    }
  });

  root.addEventListener("keydown", function () {
    keys = true;
  });

  // Escape lets go of what is chosen: first a probe during a trace, then a
  // choice on the map, then the model below.
  // It works while the focus is in the scene, or after a click on the drawing
  // (the canvas takes no focus), until a click somewhere else on the page.
  var engaged = false;
  document.addEventListener("pointerdown", function (event) {
    engaged = root.contains(event.target);
  });
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape" && event.key !== "Esc") return;
    var at = document.activeElement;
    if (!root.contains(at) && !(engaged && (!at || at === document.body))) return;
    if (releaseProbe() || clearSel(true)) {
      event.preventDefault();
    } else if (modelKind && !immersed) {
      chooseModel("", "");
      event.preventDefault();
    }
  });

  // the publications of a thrust, from the panel under the map: the model's own link sets the filter
  if (pick) {
    pick.addEventListener("click", function (event) {
      var asked = event.target.closest ? event.target.closest("[data-rs-pubs]") : null;
      if (!asked || !model || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      var own = model.querySelector('[data-rm-pubs="' + asked.getAttribute("data-rs-pubs") + '"]');
      if (!own) return;
      event.preventDefault();
      own.click();
    });
  }

  // a layer chosen on the research model brings the scene to it
  document.addEventListener("rm:view", function (event) {
    var detail = event.detail || {};
    var index = -1;
    modelKind = detail.kind || "";
    modelId = detail.id || "";
    layers.forEach(function (layer, n) {
      if (modelKind === "layer" && layer.id === modelId) index = n;
    });
    // the layer the model shows is chosen on the slider too; a second press there lets it go
    ticks.forEach(function (tick) {
      var on = modelKind === "layer" && tick.getAttribute("data-rs-level") === modelId;
      tick.classList.toggle("is-chosen", on);
      tick.setAttribute("aria-pressed", on ? "true" : "false");
    });
    // a thrust chosen there is the thrust chosen on the map
    if (map) {
      var thrust = modelKind === "thrust" ? map.thrust(modelId) : null;
      if (thrust && sel !== thrust) {
        sel = thrust;
        afterPick();
      } else if (!thrust && sel && sel.kind === "thrust") {
        sel = null;
        afterPick();
      }
    }
    // a thrust chosen there marks the layers it works at along the slider
    var works = {};
    if (detail.kind === "thrust" && model) {
      Array.prototype.forEach.call(model.querySelectorAll(".rm-col"), function (column) {
        if (column.getAttribute("data-rm-thrust") !== detail.id) return;
        Array.prototype.forEach.call(column.querySelectorAll(".rm-slot[data-on]"), function (slot) {
          works[slot.getAttribute("data-rm-slot")] = true;
        });
      });
    }
    ticks.forEach(function (tick) {
      tick.classList.toggle("is-thrust", !!works[tick.getAttribute("data-rs-level")]);
    });
    if (index < 0 || index === dest || index > reach()) return;
    go(index, false);
  });

  // ── Progress, and the full-screen view ────────────────────────────────────

  function emit(name, detail) {
    root.dispatchEvent(new CustomEvent(name, { detail: detail || {} }));
  }

  function keepTraced(id, probes) {
    traced[id] = { probes: probes, on: new Date().toISOString().slice(0, 10) };
    try {
      window.localStorage.setItem(TRACED, JSON.stringify(traced));
    } catch (error) {
      // a browser that keeps nothing still finishes the trace
    }
    emit("rs:progress", { traced: tracedIds() });
  }

  function tracedIds() {
    return routes.filter(function (item) { return !!traced[item.id]; }).map(function (item) { return item.id; });
  }

  // the first route after the one in view, in the order on screen, that has not been traced yet
  function nextRoute() {
    var at = inOrder.indexOf(route);
    for (var n = 1; n < inOrder.length; n++) {
      var item = inOrder[(at + n) % inOrder.length];
      if (!traced[item.id]) return item;
    }
    return null;
  }

  // What research-immersive.js asks of the scene: where it stands, and the
  // moves its keys, wheel, and gestures make. The scene tells it of changes
  // with events on its root: rs:trace, rs:route, rs:lens, and rs:progress.
  root.rsStage = {
    routes: inOrder.map(function (item) { return { id: item.id, name: item.name, line: item.line }; }),
    words: say.immersive || {},
    state: function () {
      return {
        pos: pos, dest: dest, last: last, reach: reach(), route: route.id, lens: lens, paused: paused,
        hunt: hunt ? { done: hunt.done, probes: hunt.probes } : null,
        traced: tracedIds()
      };
    },
    // one layer down (1) or up (-1)
    step: function (by) {
      if (lens !== "system" || swap) return;
      go(dest + by, true, true);
    },
    // a zoom held between layers, as a drag of the slider holds it
    scrub: function (value) {
      if (lens !== "system" || swap) return;
      if (!dragging) grabbed = pos;
      glide = null;
      dragging = true;
      started = true;
      pos = clamp(value, 0, reach());
      range.value = String(pos);
      fill();
      var near = Math.round(pos);
      if (near !== dest) {
        dest = near;
        tellModel(near);
        locks();
      }
      wake();
    },
    // letting go of that zoom settles it on a layer; a short push still moves one
    settle: function () {
      if (!dragging) return;
      var to = Math.round(pos);
      if (to === Math.round(grabbed) && Math.abs(pos - grabbed) > 0.15) to += pos > grabbed ? 1 : -1;
      go(to, true, true);
    },
    route: function (id) { setRoute(id); },
    lens: function (want) { setLens(want || (lens === "map" ? "system" : "map")); },
    trace: function () {
      if (hunt) endHunt(); else startHunt();
    },
    pause: function () { pauseButton.click(); },
    immerse: function (on) {
      immersed = !!on;
      if (!on) fit();
      resize();
      wake();
    }
  };

  // ── Start ─────────────────────────────────────────────────────────────────

  door = document.createElement("button");
  door.type = "button";
  door.className = "rs-door";
  door.hidden = true;
  marks.appendChild(door);

  readColors();
  levels.forEach(function (level) {
    if (level.route) level.route(route.id);
  });
  // every drawing runs a while before anyone sees it, the other routes' drawings too
  warm(6, Object.keys(made).map(function (name) { return made[name]; }));
  ticks.forEach(function (tick) { tick.setAttribute("aria-pressed", "false"); });
  showRoute();
  tellRoute();
  if (still()) {
    // a visitor who asked for less motion starts with the drawing at rest, and may set it going
    paused = true;
    pauseButton.setAttribute("aria-pressed", "true");
    if (pauseText) pauseText.textContent = "Play";
    var icon = pauseButton.querySelector(".icon");
    if (icon) {
      icon.classList.remove("fa-pause");
      icon.classList.add("fa-play");
    }
  }
  root.hidden = false;
  describe(0);
  fill();
  locks();
  resize();

  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(stage);
  window.addEventListener("resize", resize);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries.some(function (entry) { return entry.isIntersecting; });
      if (visible) wake();
    }).observe(stage);
  }
  document.addEventListener("visibilitychange", wake);
  if ("MutationObserver" in window) {
    new MutationObserver(function () {
      readColors();
      wake();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      hold(true);
      wake();
    });
  }
  window.addEventListener("load", function () {
    started = true;
    wake();
  });
})();
