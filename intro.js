/* Intro animation: each letter of the name is a MAPF agent on a grid and
   follows a collision-free path to its goal cell.
   Shown once per browser session; add ?intro to the URL to replay it. */
(function () {
  'use strict';

  var NAME = 'Janghyun Cho';
  var START_MIN = 2, START_MAX = 4;  // cells between a letter's start and its goal
  var LEAD_MS = 500;   // paths are visible before the agents start moving
  // The motion takes the same time on every screen, however far the letters
  // travel: 4 cells (the usual longest path) at 169 ms each.
  var MOVE_MS = 676;
  var HOLD_MS = 500;  // the finished name stays before the page is revealed
  // At the end a hole opens in the middle and grows outwards as an ellipse
  // shaped like the window, uncovering the page. REVEAL_MS is how long it takes
  // to reach the corners; REVEAL_SOFT is the width of its soft edge (0 to 1).
  var REVEAL_MS = 600;
  var REVEAL_SOFT = 0.25;
  // Where the edge fade begins, as a fraction of the way from the centre to
  // the edge of the window (0 = everything faded, 1 = only the corners).
  var VIGNETTE_START = 0.5;

  var force = /[?&]intro\b/.test(location.search);
  if (!force && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try {
    if (!force && sessionStorage.getItem('introSeen')) return;
    sessionStorage.setItem('introSeen', '1');
  } catch (e) { /* storage blocked: play every time */ }

  // --- planner: prioritized planning with space-time A* ---

  var DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1], [0, 0]]; // the last one is "wait"

  function heapPush(heap, node) {
    var i = heap.length;
    heap.push(node);
    while (i > 0) {
      var p = (i - 1) >> 1;
      if (heap[p].f <= node.f) break;
      heap[i] = heap[p];
      i = p;
    }
    heap[i] = node;
  }

  function heapPop(heap) {
    var top = heap[0], last = heap.pop(), n = heap.length;
    if (n) {
      var i = 0;
      for (;;) {
        var c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && heap[c + 1].f < heap[c].f) c++;
        if (heap[c].f >= last.f) break;
        heap[i] = heap[c];
        i = c;
      }
      heap[i] = last;
    }
    return top;
  }

  // Shortest path in time for one agent around the reservations of the agents
  // planned before it. Cost is 1000 per timestep plus 1 per turn, so among
  // equally fast paths the straightest one wins.
  function findPath(start, goal, cols, rows, res) {
    var cells = cols * rows, maxT = 3 * (cols + rows), expanded = 0;
    var goalCell = goal.y * cols + goal.x;
    function h(x, y) { return (Math.abs(x - goal.x) + Math.abs(y - goal.y)) * 1000; }

    var open = [{ x: start.x, y: start.y, t: 0, d: 4, g: 0, f: h(start.x, start.y), prev: null }];
    var seen = new Set();

    while (open.length && expanded++ < 50000) {
      var cur = heapPop(open);
      if (cur.x === goal.x && cur.y === goal.y) {
        var path = [];
        for (var n = cur; n; n = n.prev) path.unshift({ x: n.x, y: n.y });
        return path;
      }
      var key = (cur.t * cells + cur.y * cols + cur.x) * 5 + cur.d;
      if (seen.has(key)) continue;
      seen.add(key);

      for (var k = 0; k < 5; k++) {
        var nx = cur.x + DIRS[k][0], ny = cur.y + DIRS[k][1], nt = cur.t + 1;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || nt > maxT) continue;
        var c = ny * cols + nx, v = nt * cells + c;
        if (res.goalCells[c] && c !== goalCell) continue;            // someone else's goal
        if (res.vertex.has(v)) continue;                             // occupied
        if (k < 4 && res.edge.has(v * 4 + (k + 2) % 4)) continue;    // swap
        var turned = k < 4 && cur.d < 4 && k !== cur.d;
        var g = cur.g + 1000 + (turned ? 1 : 0);
        heapPush(open, { x: nx, y: ny, t: nt, d: k < 4 ? k : cur.d, g: g, f: g + h(nx, ny), prev: cur });
      }
    }
    return null;
  }

  // Returns one path per agent (a cell per timestep), or null if none found.
  // Nobody may cross another agent's goal cell, so an agent that has arrived
  // can stay there for good without ever being in the way.
  function plan(starts, goals, cols, rows) {
    var cells = cols * rows;
    var res = { vertex: new Set(), edge: new Set(), goalCells: {} };
    goals.forEach(function (g) { res.goalCells[g.y * cols + g.x] = true; });
    function dist(i) {
      return Math.abs(starts[i].x - goals[i].x) + Math.abs(starts[i].y - goals[i].y);
    }
    var order = starts.map(function (_, i) { return i; })
      .sort(function (a, b) { return dist(b) - dist(a); }); // farthest first
    var paths = [];

    for (var o = 0; o < order.length; o++) {
      var i = order[o];
      var p = findPath(starts[i], goals[i], cols, rows, res);
      if (!p) return null;
      paths[i] = p;
      for (var t = 0; t < p.length; t++) {
        res.vertex.add(t * cells + p[t].y * cols + p[t].x);
        if (t > 0) {
          var dx = p[t].x - p[t - 1].x, dy = p[t].y - p[t - 1].y;
          if (dx || dy) {
            var dir = dx === 1 ? 0 : dy === 1 ? 1 : dx === -1 ? 2 : 3;
            res.edge.add((t * cells + p[t - 1].y * cols + p[t - 1].x) * 4 + dir);
          }
        }
      }
    }
    return paths;
  }

  // Random, distinct start cells off the name rows, each between minDist and
  // maxDist cells away from its goal and never behind another line of the name
  // (from there the letter would have to walk all the way around it).
  function pickStarts(goals, cols, rows, minDist, maxDist) {
    var isGoal = {}, taken = {}, nameRows = {}, starts = [];
    goals.forEach(function (g) {
      isGoal[g.y * cols + g.x] = taken[g.y * cols + g.x] = true;
      nameRows[g.y] = true;
    });
    goals.forEach(function (g) {
      var blockedAbove = isGoal[(g.y - 1) * cols + g.x], blockedBelow = isGoal[(g.y + 1) * cols + g.x];
      var s;
      for (var tries = 0; tries < 500; tries++) {
        s = { x: Math.floor(Math.random() * cols), y: Math.floor(Math.random() * rows) };
        if (taken[s.y * cols + s.x] || nameRows[s.y]) continue;
        if (tries > 400) break;
        var d = Math.abs(s.x - g.x) + Math.abs(s.y - g.y);
        var behind = (blockedAbove && s.y < g.y) || (blockedBelow && s.y > g.y);
        if (d >= minDist && d <= maxDist && !behind) break;
      }
      taken[s.y * cols + s.x] = true;
      starts.push(s);
    });
    return starts;
  }

  // --- layout ---

  // Grid and goal cells for a W x H window, or null if it is too small.
  // Narrow screens (the breakpoint where stylesheet.css stacks the page) put
  // each word of the name on its own line.
  function layout(W, H) {
    var narrow = W <= 700;
    var lines = narrow ? NAME.split(' ') : [NAME];
    var width = Math.max.apply(null, lines.map(function (l) { return l.length; }));
    // Sized for the whole name on one line, with two free rows above and below.
    var cell = Math.max(22, Math.min(120,
      Math.floor(W / (NAME.length + 1)), Math.floor(H / (lines.length + 4))));
    var cols = Math.floor(W / cell), rows = Math.floor(H / cell);
    if ((cols - width) % 2) cols--;          // an even margin keeps the name centred
    if ((rows - lines.length) % 2) rows--;
    if (cols < width || rows < lines.length + 2) return null;

    var letters = [], goals = [];
    lines.forEach(function (line, r) {
      for (var i = 0; i < line.length; i++) {
        if (line[i] === ' ') continue;
        letters.push(line[i]);
        goals.push({ x: (cols - width) / 2 + i, y: (rows - lines.length) / 2 + r });
      }
    });
    return {
      cell: cell, cols: cols, rows: rows, letters: letters, goals: goals,
      ox: Math.round((W - cols * cell) / 2),
      oy: Math.round((H - rows * cell) / 2)
    };
  }

  // --- overlay ---

  var root = document.documentElement;
  var overlay = document.createElement('div');
  overlay.setAttribute('aria-hidden', 'true');
  overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483647;' +
    'background:#fff;cursor:pointer';
  var canvas = document.createElement('canvas');
  canvas.style.display = 'block';
  overlay.appendChild(canvas);
  var ctx = canvas.getContext('2d');

  var W, H, cell, ox, oy, letters, goals, paths, makespan, stepMs, font;
  var done = false, frame = 0, t0 = null, prevOverflow, startWidth;

  // Lays out the grid and plans the paths. Returns false
  // if the window is too small or no plan was found.
  function setup() {
    W = window.innerWidth;
    H = window.innerHeight;
    var l = layout(W, H);
    if (!l) return false;
    cell = l.cell;
    ox = l.ox;
    oy = l.oy;
    letters = l.letters;
    goals = l.goals;

    paths = null;
    for (var attempt = 0; attempt < 20 && !paths; attempt++) {
      paths = plan(pickStarts(goals, l.cols, l.rows, START_MIN, START_MAX), goals, l.cols, l.rows);
    }
    if (!paths) return false;
    makespan = Math.max.apply(null, paths.map(function (p) { return p.length - 1; }));
    stepMs = MOVE_MS / makespan;

    var dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    font = '700 ' + Math.round(cell * 0.95) + 'px Lato, Verdana, Helvetica, sans-serif';
    t0 = null;
    return true;
  }

  function finish() {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('keydown', finish);
    root.style.overflow = prevOverflow;
    overlay.style.pointerEvents = 'none';
    reveal();
  }

  // Opens the elliptical hole with a CSS mask; browsers without mask support
  // get a plain fade instead.
  function reveal() {
    var test = 'radial-gradient(black, transparent)';
    var css = window.CSS && CSS.supports;
    if (!css || !(CSS.supports('mask-image', test) || CSS.supports('-webkit-mask-image', test))) {
      overlay.style.transition = 'opacity ' + REVEAL_MS + 'ms ease';
      overlay.style.opacity = '0';
      setTimeout(function () { overlay.remove(); }, REVEAL_MS + 50);
      return;
    }
    var start = null;
    function step(now) {
      if (start === null) start = now;
      var k = Math.min(1, (now - start) / REVEAL_MS);
      k = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;   // ease in-out
      // 100% = the ellipse through the window's corners
      var inner = (-REVEAL_SOFT + k * (1 + REVEAL_SOFT)) * 100;
      var mask = 'radial-gradient(ellipse farthest-corner at 50% 50%, transparent ' +
        inner + '%, #000 ' + (inner + REVEAL_SOFT * 100) + '%)';
      overlay.style.webkitMaskImage = overlay.style.maskImage = mask;
      if (k < 1) requestAnimationFrame(step);
      else overlay.remove();
    }
    requestAnimationFrame(step);
  }

  // Never restarts the animation. Phones change the window height whenever the
  // address bar slides in or out, so height changes are ignored; a new width
  // (a rotated phone, a resized window) goes straight to the page. clientWidth,
  // because innerWidth can also change on phones while the page is loading.
  function onResize() {
    if (root.clientWidth !== startWidth) finish();
  }

  // Centre of the cell an agent occupies at (fractional) timestep t.
  function position(path, t) {
    var i = Math.min(Math.floor(t), path.length - 1);
    var a = path[i], b = path[Math.min(i + 1, path.length - 1)], f = t - Math.floor(t);
    return {
      x: ox + (a.x + (b.x - a.x) * f + 0.5) * cell,
      y: oy + (a.y + (b.y - a.y) * f + 0.5) * cell
    };
  }

  function draw(now) {
    if (t0 === null) t0 = now;
    var elapsed = now - t0;
    var t = Math.max(0, (elapsed - LEAD_MS) / stepMs);
    var x, y, a, p, pos;

    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);

    // grid
    ctx.beginPath();
    for (x = ox % cell; x <= W; x += cell) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); }
    for (y = oy % cell; y <= H; y += cell) { ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); }
    ctx.strokeStyle = '#ccc';
    ctx.lineWidth = 1;
    ctx.stroke();

    // vignette: the grid fades to white towards the edges (paths and letters
    // are drawn on top and stay sharp). An ellipse matching the window shape.
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(W / 2, H / 2);
    var vignette = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    vignette.addColorStop(VIGNETTE_START, 'rgba(255,255,255,0)');
    vignette.addColorStop(1, '#fff');
    ctx.fillStyle = vignette;
    ctx.fillRect(-1.5, -1.5, 3, 3);
    ctx.restore();

    ctx.globalAlpha = Math.min(1, elapsed / 300);

    // the part of each path that is still ahead of its agent, and its goal
    ctx.strokeStyle = ctx.fillStyle = '#999';
    ctx.lineWidth = 2;
    ctx.lineJoin = ctx.lineCap = 'round';
    for (a = 0; a < paths.length; a++) {
      p = paths[a];
      if (t >= p.length - 1) continue;
      pos = position(p, t);
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
      for (var s = Math.floor(t) + 1; s < p.length; s++) {
        ctx.lineTo(ox + (p[s].x + 0.5) * cell, oy + (p[s].y + 0.5) * cell);
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ox + (goals[a].x + 0.5) * cell, oy + (goals[a].y + 0.5) * cell, 3, 0, 2 * Math.PI);
      ctx.fill();
    }

    // agents: a white disc keeps the letter readable over lines it crosses
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (a = 0; a < paths.length; a++) {
      pos = position(paths[a], t);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, cell * 0.4, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = '#000';
      ctx.fillText(letters[a], pos.x, pos.y);
    }

    if (elapsed > LEAD_MS + makespan * stepMs + HOLD_MS) finish();
    else frame = requestAnimationFrame(draw);
  }

  if (!setup()) return;
  // On <html>, not <body>: the body is zoomed on wide screens.
  root.appendChild(overlay);
  prevOverflow = root.style.overflow;
  root.style.overflow = 'hidden';
  startWidth = root.clientWidth;
  if (document.fonts && document.fonts.load) document.fonts.load(font);

  overlay.addEventListener('click', finish);
  window.addEventListener('keydown', finish);
  window.addEventListener('resize', onResize);
  frame = requestAnimationFrame(draw);
})();
