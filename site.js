/* Talima site: the two three.js scenes on the home page.
   three.min.js is loaded only when a scene is about to be seen. */
(function () {
  'use strict';
  var mesh = document.getElementById('dunemesh');
  var fly = document.getElementById('flyover');
  if (!mesh && !fly) return;
  var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  var loading = null;

  function loadThree() {
    if (window.THREE) return Promise.resolve(window.THREE);
    if (loading) return loading;
    loading = new Promise(function (ok, no) {
      var s = document.createElement('script');
      var tag = document.querySelector('script[data-three]');
      s.src = tag ? tag.getAttribute('data-three') : 'assets/three.min.js';
      s.async = true;
      s.onload = function () { ok(window.THREE); };
      s.onerror = no;
      document.head.appendChild(s);
    });
    return loading;
  }

  function whenNear(el, fn) {
    if (!el) return;
    if (!('IntersectionObserver' in window)) { fn(); return; }
    var io = new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) { io.disconnect(); fn(); }
    }, { rootMargin: '400px' });
    io.observe(el);
  }

  function visible(el) {
    var st = { on: true };
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { st.on = es[0].isIntersecting; }).observe(el);
    return st;
  }

  function renderer(T, cv) {
    try {
      var r = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true });
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      return r;
    } catch (e) { return null; }
  }

  function fit(r, cam, cv) {
    var w = cv.clientWidth, h = cv.clientHeight;
    if (w && h) { r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  }

  /* ---------------------------------------------------------- hero: dune field */
  function startMesh(T) {
    var cv = mesh, r = renderer(T, cv); if (!r) return;
    var scene = new T.Scene(); scene.fog = new T.Fog(0x17130f, 16, 78);
    var cam = new T.PerspectiveCamera(48, 2, 0.1, 200); cam.position.set(0, 6, 24); cam.lookAt(0, 2.4, -20);
    var geo = new T.PlaneGeometry(190, 100, 120, 64); geo.rotateX(-Math.PI / 2);
    var m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0xe3a95a, wireframe: true, transparent: true, opacity: 0.4 }));
    m.position.z = -28; scene.add(m);
    var n = 420, pa = new Float32Array(n * 3), i;
    for (i = 0; i < n; i++) { pa[i * 3] = (Math.random() - 0.5) * 120; pa[i * 3 + 1] = Math.random() * 16 + 1; pa[i * 3 + 2] = -Math.random() * 70 + 16; }
    var pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pa, 3));
    var pts = new T.Points(pg, new T.PointsMaterial({ color: 0xe6d8bc, size: 0.16, transparent: true, opacity: 0.75 }));
    scene.add(pts);
    var pos = geo.attributes.position, vis = visible(cv), raf = 0;
    function shape(t) {
      for (var k = 0; k < pos.count; k++) {
        var x = pos.getX(k), z = pos.getZ(k);
        pos.setY(k, Math.sin(x * 0.085 + t * 0.22) * Math.cos(z * 0.07 - t * 0.12) * 2.6 + Math.sin(x * 0.3 + z * 0.21 + t * 0.35) * 0.4);
      }
      pos.needsUpdate = true;
    }
    function frame(ms) {
      if (vis.on) {
        fit(r, cam, cv);
        var t = mq.matches ? 0 : ms / 1000;
        shape(t); pts.position.x = Math.sin(t * 0.05) * 6; r.render(scene, cam);
      }
      if (!mq.matches) raf = requestAnimationFrame(frame);
    }
    if (mq.addEventListener) mq.addEventListener('change', function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); });
    window.addEventListener('resize', function () { if (mq.matches) requestAnimationFrame(frame); });
    raf = requestAnimationFrame(frame);
  }

  /* ---------------------------------------------------------- fly-over */
  function startFly(T) {
    var cv = fly, r = renderer(T, cv); if (!r) return;
    var $ = function (id) { return document.getElementById(id); };
    var hudEl = $('fly-hud'), takeB = $('fly-take'), relB = $('fly-release'), repB = $('fly-replay'), helpEl = $('fly-help');
    var scene = new T.Scene(); scene.fog = new T.Fog(0x17130f, 70, 300);
    var cam = new T.PerspectiveCamera(52, 2, 0.1, 600);
    function lines(arr, color, op) {
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(arr, 3));
      return new T.LineSegments(g, new T.LineBasicMaterial({ color: color, transparent: true, opacity: op }));
    }
    function tier(out, cx, cz, w, d, h, y, b, step) {
      var x0 = w / 2, z0 = d / 2, x1 = x0 - b, z1 = z0 - b, y1 = y + h, i, j, x, z, k, sg;
      var B = [[-x0, z0], [x0, z0], [x0, -z0], [-x0, -z0]], U = [[-x1, z1], [x1, z1], [x1, -z1], [-x1, -z1]];
      for (i = 0; i < 4; i++) {
        j = (i + 1) % 4;
        out.push(cx + B[i][0], y, cz + B[i][1], cx + B[j][0], y, cz + B[j][1]);
        out.push(cx + U[i][0], y1, cz + U[i][1], cx + U[j][0], y1, cz + U[j][1]);
        out.push(cx + B[i][0], y, cz + B[i][1], cx + U[i][0], y1, cz + U[i][1]);
      }
      if (step) {
        for (x = -x0 + step; x < x0; x += step) { k = x / x0; for (sg = -1; sg <= 1; sg += 2) out.push(cx + x, y, cz + sg * z0, cx + k * x1, y1, cz + sg * z1); }
        for (z = -z0 + step; z < z0; z += step) { k = z / z0; for (sg = -1; sg <= 1; sg += 2) out.push(cx + sg * x0, y, cz + z, cx + sg * x1, y1, cz + k * z1); }
      }
    }
    var zig = [], y = 0, i, sg;
    var T5 = [[46, 34, 5, 1.2], [36, 25, 4.4, 1], [26, 17, 3.8, 0.9], [17, 10.5, 3.3, 0.8], [8, 6, 3.4, 0.4]];
    for (i = 0; i < T5.length; i++) { tier(zig, 0, 0, T5[i][0], T5[i][1], T5[i][2], y, T5[i][3], 2); y += T5[i][2]; }
    var topY = y - 3.4, zTop = 10.5 / 2, zFoot = 34 / 2 + 16;
    for (sg = -1; sg <= 1; sg += 2) zig.push(sg * 3.4, 0, zFoot, sg * 1.8, topY, zTop);
    for (i = 0; i <= 40; i++) { var f0 = i / 40, hw = 3.4 + (1.8 - 3.4) * f0, yy = topY * f0, zz = zFoot + (zTop - zFoot) * f0; zig.push(-hw, yy, zz, hw, yy, zz); }
    zig.push(-1, topY, 3, -1, topY + 2.4, 3, 1, topY, 3, 1, topY + 2.4, 3, -1, topY + 2.4, 3, 1, topY + 2.4, 3);
    scene.add(lines(zig, 0xe3a95a, 0.9));
    var city = [], seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (i = 0; i < 110; i++) {
      var x = (rnd() - 0.5) * 300, z = (rnd() - 0.5) * 300;
      if (Math.abs(x) < 38 && Math.abs(z) < 34) continue; if (Math.abs(x) < 9 && z > 0) continue;
      tier(city, x, z, 5 + rnd() * 10, 5 + rnd() * 10, 2 + rnd() * 7, 0, 0.3, 0);
    }
    scene.add(lines(city, 0xc2410c, 0.8));
    var grid = new T.GridHelper(700, 140, 0xc2410c, 0xc2410c); grid.material.transparent = true; grid.material.opacity = 0.28; scene.add(grid);
    [64, 68, 104].forEach(function (rad) {
      var p = [];
      for (var q = 0; q < 96; q++) { var a = q / 96 * Math.PI * 2, b2 = (q + 1) / 96 * Math.PI * 2; p.push(Math.cos(a) * rad, 34 + Math.sin(a) * rad, -230, Math.cos(b2) * rad, 34 + Math.sin(b2) * rad, -230); }
      var ring = lines(p, 0xe3a95a, rad === 104 ? 0.25 : 0.7); ring.material.fog = false; scene.add(ring);
    });
    var n = 500, pa = new Float32Array(n * 3);
    for (i = 0; i < n; i++) { pa[i * 3] = (rnd() - 0.5) * 320; pa[i * 3 + 1] = rnd() * 60 + 1; pa[i * 3 + 2] = (rnd() - 0.5) * 320; }
    var pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pa, 3));
    scene.add(new T.Points(pg, new T.PointsMaterial({ color: 0xe6d8bc, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.6 })));

    function V(a, b, c) { return new T.Vector3(a, b, c); }
    var K = [0, 6, 9.5, 13, 16.5, 20, 24];
    var cp = new T.CatmullRomCurve3([V(0, 34, 150), V(0, 27, 62), V(0, 24, 4), V(34, 20, -44), V(64, 13, 8), V(26, 7, 56), V(0, 1.7, 36)]);
    var cl = new T.CatmullRomCurve3([V(0, 10, 0), V(0, 12, 0), V(0, 6, -60), V(0, 10, 0), V(0, 9, 0), V(0, 11, 0), V(0, 17, 0)]);
    var S = { mode: 'auto', t: 0, yaw: 0, pitch: 0, speed: 0, held: false, nx: 0, ny: 0, keys: {} };
    var dir = new T.Vector3(), aim = new T.Vector3();

    function setMode(m) {
      S.mode = m;
      cv.style.touchAction = m === 'manual' ? 'none' : '';
      cv.style.cursor = m === 'manual' ? 'crosshair' : '';
      takeB.hidden = !(m === 'landed' || m === 'hover');
      relB.hidden = m !== 'manual';
      repB.hidden = m === 'auto';
      helpEl.hidden = m !== 'manual';
      if (m === 'landed') hud('LANDED'); if (m === 'hover') hud('HOLDING');
    }
    function hud(phase) {
      var d = Math.sqrt(cam.position.x * cam.position.x + cam.position.z * cam.position.z);
      hudEl.textContent = 'ALT ' + Math.round(cam.position.y * 2.2) + ' M · RANGE ' + Math.round(d * 2.2) + ' M · ' + phase;
    }
    function place() {
      var t = S.t, i = K.length - 2, k;
      for (k = 0; k < K.length - 1; k++) if (t < K[k + 1]) { i = k; break; }
      var f = Math.min(1, Math.max(0, (t - K[i]) / (K[i + 1] - K[i]))); if (i === K.length - 2) f = f * f * (3 - 2 * f);
      var u = (i + f) / (K.length - 1);
      cam.position.copy(cp.getPoint(u)); if (cam.position.y < 1.5) cam.position.y = 1.5; cam.lookAt(cl.getPoint(u));
    }
    takeB.addEventListener('click', function () {
      cam.getWorldDirection(dir); S.yaw = Math.atan2(dir.x, -dir.z); S.pitch = Math.asin(Math.max(-1, Math.min(1, dir.y)));
      S.speed = 0; S.keys = {}; setMode('manual'); try { cv.focus({ preventScroll: true }); } catch (e) {}
    });
    relB.addEventListener('click', function () { S.held = false; S.keys = {}; setMode('hover'); });
    repB.addEventListener('click', function () { S.t = 0; S.held = false; S.keys = {}; setMode('auto'); });
    function pm(e) {
      var q = cv.getBoundingClientRect();
      S.nx = Math.max(-1, Math.min(1, ((e.clientX - q.left) / q.width) * 2 - 1));
      S.ny = Math.max(-1, Math.min(1, ((e.clientY - q.top) / q.height) * 2 - 1));
    }
    cv.addEventListener('pointerdown', function (e) { if (S.mode !== 'manual') return; S.held = true; try { cv.setPointerCapture(e.pointerId); } catch (x) {} pm(e); e.preventDefault(); });
    cv.addEventListener('pointermove', function (e) { if (S.held) pm(e); });
    function up() { S.held = false; }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    var KEYS = { w: 1, a: 1, s: 1, d: 1, q: 1, e: 1, arrowup: 1, arrowdown: 1, arrowleft: 1, arrowright: 1 };
    cv.addEventListener('keydown', function (e) { var k = e.key.toLowerCase(); if (S.mode === 'manual' && KEYS[k]) { S.keys[k] = true; e.preventDefault(); } });
    cv.addEventListener('keyup', function (e) { S.keys[e.key.toLowerCase()] = false; });
    cv.addEventListener('blur', function () { S.keys = {}; });

    var vis = visible(cv), last = null, hudAt = 0;
    if (mq.matches) { S.t = 24; place(); setMode('landed'); } else setMode('auto');
    function frame(ms) {
      var dt = last === null ? 0 : Math.min(0.05, (ms - last) / 1000); last = ms;
      if (vis.on) {
        fit(r, cam, cv);
        if (S.mode === 'auto') { S.t += dt; if (S.t >= 24) { S.t = 24; place(); setMode('landed'); } }
        if (S.mode === 'auto' || S.mode === 'landed') place();
        else if (S.mode === 'manual') {
          var k = S.keys;
          var yawIn = (k.a || k.arrowleft ? -1 : 0) + (k.d || k.arrowright ? 1 : 0) + (S.held ? S.nx : 0);
          S.yaw += yawIn * 1.3 * dt; S.pitch = Math.max(-1.2, Math.min(1.2, S.pitch + (S.held ? -S.ny : 0) * 0.9 * dt));
          var thrust = (S.held || k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0);
          S.speed += (thrust * 26 - S.speed) * Math.min(1, dt * 2.5);
          dir.set(Math.sin(S.yaw) * Math.cos(S.pitch), Math.sin(S.pitch), -Math.cos(S.yaw) * Math.cos(S.pitch));
          cam.position.addScaledVector(dir, S.speed * dt); cam.position.y += ((k.e ? 1 : 0) - (k.q ? 1 : 0)) * 14 * dt;
          cam.position.y = Math.max(1.5, Math.min(90, cam.position.y));
          cam.position.x = Math.max(-260, Math.min(260, cam.position.x)); cam.position.z = Math.max(-200, Math.min(260, cam.position.z));
          cam.lookAt(aim.copy(cam.position).add(dir));
        }
        cv.style.opacity = S.mode === 'auto' ? Math.min(1, S.t / 1.2) : 1;
        r.render(scene, cam);
        if (ms - hudAt > 300 && (S.mode === 'auto' || S.mode === 'manual')) {
          hudAt = ms; hud(S.mode === 'manual' ? 'MANUAL' : S.t < 9.5 ? 'APPROACH' : S.t < 20 ? 'SURVEY' : 'DESCENT');
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function boot(el, start) {
    whenNear(el, function () { loadThree().then(start).catch(function () {}); });
  }
  function idle(fn) { if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: 2500 }); else setTimeout(fn, 1200); }
  if (mesh) idle(function () { boot(mesh, startMesh); });
  if (fly) boot(fly, startFly);
})();
