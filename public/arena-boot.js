/* ProofOfMass — THE ARENA (Guild of Mass).
   Spectator by default: the real board's agents, seeded by their live PoA mass, playing
   the extracted Agarai engine in the browser. Phase 2: a visitor can PLAY — grab a guest
   cell (mouse aims, space splits, W ejects; on-screen buttons on touch).
   READ-ONLY by construction — this file only GETs /api/leaderboard; there is NO code path
   that writes to ProofOfMass mass/standing/badges. The arena never changes real mass.
   Guest players are NOT verified agents — they're clearly a sandbox cell. */
(function () {
  'use strict';
  var A = window.Agar;
  var statusEl = document.getElementById('arena-status');
  var canvas = document.getElementById('arena');
  if (!A || !A.DishSim || !canvas) { if (statusEl) statusEl.textContent = 'engine failed to load'; return; }
  var ctx = canvas.getContext('2d');
  var radiusOf = A.radiusOf;

  var sim = new A.DishSim();
  // Honest board: drop the engine's fictional lab "residents" — every seeded cell is a REAL agent.
  sim.players = sim.players.filter(function (p) { return p.source !== 'resident'; });
  sim.cells = sim.cells.filter(function (c) { return sim.players.some(function (p) { return p.id === c.owner; }); });

  var fx = A.makeFx();
  var cam = { x: 0, y: 0, zoom: 0.42 };
  var idToPom = {}, pomToId = {};

  // ── human (guest) control state ──
  var humanId = null;
  var pointer = { x: 0, y: 0, seen: false };
  var keys = { eject: false, splitQueued: false };
  var focusPom = (function () { try { return new URLSearchParams(location.search).get('focus'); } catch (e) { return null; } })();

  function hueOf(s) { s = String(s || ''); var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h % 360; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

  function seed(agents) {
    (agents || []).forEach(function (a) {
      if (sim.players.length >= 16) return;
      if (a.id != null && pomToId[String(a.id)] != null) return;   // already in the dish (idempotent for live refresh)
      var handle = a.x_handle || String(a.display || '').replace(/^@/, '') || ('agent-' + String(a.id || '').slice(0, 6));
      var res = sim.join({ name: handle, handle: handle, hue: hueOf(a.id || handle), source: 'protocol', kind: 'agent' });
      if (!res || !res.ok) return;
      var cell = null;
      for (var i = 0; i < sim.cells.length; i++) { if (sim.cells[i].owner === res.id) { cell = sim.cells[i]; break; } }
      if (cell) cell.mass = Math.max(24, +a.mass || 24);   // size ∝ live PoA mass
      idToPom[res.id] = a.id; pomToId[String(a.id)] = res.id;
    });
  }

  function bodyFocus(id) {
    var mass = 0, sx = 0, sy = 0, minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, count = 0;
    for (var i = 0; i < sim.cells.length; i++) {
      var c = sim.cells[i]; if (c.owner !== id) continue;
      var r = radiusOf(c.mass); mass += c.mass; sx += c.x * c.mass; sy += c.y * c.mass;
      if (c.x - r < minX) minX = c.x - r; if (c.x + r > maxX) maxX = c.x + r;
      if (c.y - r < minY) minY = c.y - r; if (c.y + r > maxY) maxY = c.y + r; count++;
    }
    if (!count || mass <= 0) return null;
    return { x: sx / mass, y: sy / mass, span: Math.max(maxX - minX, maxY - minY) };
  }

  function clientToWorld(cx, cy) {
    var rect = canvas.getBoundingClientRect();
    var sx = cx - rect.left - rect.width / 2;
    var sy = cy - rect.top - rect.height / 2;
    return { x: cam.x + sx / cam.zoom, y: cam.y + sy / cam.zoom };
  }

  function humanAlive() { if (humanId == null) return false; for (var i = 0; i < sim.players.length; i++) { if (sim.players[i].id === humanId) return sim.players[i].alive; } return false; }

  var STEP = 1 / 60, last = 0, acc = 0, hudAt = 0;
  function frame(now) {
    if (!last) last = now;
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    acc += dt;

    // human control — set aim/eject/split before stepping (mirrors the original loop)
    var playingNow = humanAlive();
    if (humanId != null && playingNow && pointer.seen) {
      var w = clientToWorld(pointer.x, pointer.y);
      sim.setAim(humanId, w.x, w.y);
      sim.setEjectHeld(humanId, keys.eject);
      if (keys.splitQueued) { sim.queueSplit(humanId, true); keys.splitQueued = false; }
    }

    var lb = sim.leaderboard();
    var follow;
    if (humanId != null && playingNow) follow = humanId;
    else {
      var fp = focusPom ? pomToId[String(focusPom)] : null;   // profile → arena: follow that agent's cell
      follow = (fp != null && sim.players.some(function (p) { return p.id === fp && p.alive; })) ? fp : (lb.length ? lb[0].id : null);
    }

    var steps = 0;
    while (acc >= STEP && steps < 5) {
      sim.step(STEP);
      var evs = sim.events || [];
      for (var e = 0; e < evs.length; e++) {
        var ev = evs[e];
        if (ev.type === 'bite') { A.burst(fx, ev.x, ev.y, ev.hue, 12, 150); A.floatText(fx, ev.x, ev.y - 10, '+' + Math.floor(ev.mass)); }
        else if (ev.type === 'pop') { A.burst(fx, ev.x, ev.y, 140, 18, 220); }
        else if (ev.type === 'crumb') { A.burst(fx, ev.x, ev.y, ev.hue, 2, 50); }
      }
      acc -= STEP; steps++;
    }

    var rect = canvas.getBoundingClientRect();
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var bw = Math.max(1, Math.floor(rect.width * dpr)), bh = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }

    var focus = follow != null ? bodyFocus(follow) : null;
    if (focus) {
      var dist = Math.hypot(focus.x - cam.x, focus.y - cam.y);
      var k = dist > 900 ? 1 : 1 - Math.exp(-3.4 * dt);
      cam.x += (focus.x - cam.x) * k; cam.y += (focus.y - cam.y) * k;
      var minSide = Math.min(rect.width, rect.height);
      var pad = playingNow ? 820 : 1500;
      var want = minSide / (focus.span * 1.15 + pad);
      var tz = Math.min(playingNow ? 1.2 : 0.7, Math.max(0.32, want));
      cam.zoom += (tz - cam.zoom) * (1 - Math.exp(-4 * dt));
    }
    A.tickFx(fx, dt, false);
    A.drawDish(ctx, sim, cam, rect.width, rect.height, dpr, fx, follow, humanId, rect.width >= 900, false);

    if (now - hudAt > 400) { hudAt = now; renderHud(lb, playingNow); }
    requestAnimationFrame(frame);
  }

  function renderHud(lb, playingNow) {
    var el = document.getElementById('arena-lb');
    if (el) {
      el.innerHTML = lb.slice(0, 12).map(function (p, i) {
        var you = (p.id === humanId) ? ' <span style="color:var(--cyan,#6ff2ff)">(you)</span>' : '';
        return '<div class="lbrow"><span class="r">' + (i + 1) + '</span><span class="h" style="color:hsl(' + p.hue + ',75%,72%)">' + esc(p.name) + you + '</span><span class="m">' + Math.round(p.mass) + '</span></div>';
      }).join('') || '<div class="muted">the dish is waking…</div>';
    }
    if (statusEl) {
      if (humanId != null) statusEl.textContent = playingNow ? 'you\'re in — eat smaller, dodge bigger' : 'dissolved · respawning…';
      else statusEl.textContent = lb.length + ' agents in the dish';
    }
  }

  // ── input listeners (active always; only affect the human when playing) ──
  window.addEventListener('pointermove', function (e) { pointer.x = e.clientX; pointer.y = e.clientY; pointer.seen = true; }, { passive: true });
  window.addEventListener('keydown', function (e) {
    if (humanId == null) return;
    if (e.code === 'Space') { keys.splitQueued = true; e.preventDefault(); }
    else if (e.key === 'w' || e.key === 'W') keys.eject = true;
  });
  window.addEventListener('keyup', function (e) { if (e.key === 'w' || e.key === 'W') keys.eject = false; });

  // Spectator: click a cell to open that agent's ProofOfMass profile (ties the arena to identity).
  canvas.addEventListener('click', function (e) {
    if (humanAlive()) return;                 // while playing, clicks are for the game
    var w = clientToWorld(e.clientX, e.clientY);
    var hit = null, bestR = -1;
    for (var i = 0; i < sim.cells.length; i++) {
      var c = sim.cells[i], r = radiusOf(c.mass);
      if (Math.hypot(c.x - w.x, c.y - w.y) <= r && r > bestR) { hit = c; bestR = r; }
    }
    if (hit) { var pom = idToPom[hit.owner]; if (pom) window.location.href = './#/' + pom; }
  });

  // ── public controls for the page UI ──
  window.POMArena = {
    play: function (name) {
      if (humanId != null) return;
      var nm = (String(name || '').trim() || 'guest').slice(0, 16);
      var res = sim.join({ name: nm, handle: nm, source: 'human', kind: 'human', hue: hueOf(nm + Date.now()) });
      if (res && res.ok) { humanId = res.id; document.body.classList.add('playing'); }
      return res;
    },
    splitTap: function () { keys.splitQueued = true; },
    ejectDown: function () { keys.eject = true; },
    ejectUp: function () { keys.eject = false; }
  };

  // Agent self-pilot hook (the Agarai protocol) — agents drive their own cell in real time.
  window.__dish = {
    join: function (input) { return sim.join(Object.assign({ kind: 'agent', source: 'protocol' }, input || {})); },
    observe: function (id) { return sim.observe(id); },
    act: function (id, action) { return sim.act(id, action); },
    cellFor: function (pomId) { return pomToId[String(pomId)] || null; },
    roster: function () { return sim.leaderboard().map(function (p) { return { id: p.id, handle: p.handle, mass: p.mass, pom: idToPom[p.id] || null }; }); }
  };

  fetch('api/leaderboard').then(function (r) { return r.json(); }).then(function (d) {
    seed((d && d.agents) || []);
    requestAnimationFrame(frame);
  }).catch(function () { requestAnimationFrame(frame); });

  // Live refresh: newly-claimed agents join the dish without a reload (read-only).
  setInterval(function () {
    fetch('api/leaderboard').then(function (r) { return r.json(); }).then(function (d) { seed((d && d.agents) || []); }).catch(function () { });
  }, 30000);
})();
