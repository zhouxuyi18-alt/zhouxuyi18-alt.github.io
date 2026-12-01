/* ============================================================
   致小伊 · 藏在星星里的信
   纯前端 / 无依赖 / 微信内可打开
   ============================================================ */
(function () {
  'use strict';

  /* ---------------- 基础工具 ---------------- */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var rand = function (a, b) { return a + Math.random() * (b - a); };
  var TAU = Math.PI * 2;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var canAnimate = !!(document.body && document.body.animate);

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function sprite(size, inner, outer) {
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var g = c.getContext('2d');
    var grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.42, outer);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  /* ---------------- 视口 ---------------- */
  function setVH() {
    document.documentElement.style.setProperty('--vh', window.innerHeight + 'px');
  }
  setVH();
  window.addEventListener('resize', setVH);
  window.addEventListener('orientationchange', function () { setTimeout(setVH, 260); });

  /* ---------------- 定时器 ----------------
     微信里动画密集时，setTimeout 可能被节流到几百毫秒甚至更久，
     所以关键节奏（拆信、逐段显字）走 requestAnimationFrame 计时。 */
  var Later = (function () {
    var jobs = [];
    var rafId = 0;
    var running = false;

    function tick(now) {
      if (!jobs.length) { running = false; rafId = 0; return; }
      rafId = requestAnimationFrame(tick);
      for (var i = jobs.length - 1; i >= 0; i--) {
        if (now >= jobs[i].at) {
          var job = jobs.splice(i, 1)[0];
          try { job.fn(); } catch (err) {}
        }
      }
    }

    function start() {
      if (running) return;
      running = true;
      rafId = requestAnimationFrame(tick);
    }

    // 返回取消函数
    function after(ms, fn) {
      var job = { at: performance.now() + ms, fn: fn };
      jobs.push(job);
      start();
      return function () {
        var k = jobs.indexOf(job);
        if (k >= 0) jobs.splice(k, 1);
      };
    }

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && jobs.length) start();
    });

    return { after: after };
  })();

  /* ============================================================
     声音：环境垫音 + 互动音效
     ============================================================ */
  var Sound = (function () {
    var ctx = null, master = null, booted = false, on = false, dripTimer = 0;
    var SCALE = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99];

    function boot() {
      if (booted) return;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      booted = true;
      try { ctx = new AC(); } catch (err) { ctx = null; return; }
      master = ctx.createGain();
      master.gain.value = 0.0001;
      master.connect(ctx.destination);

      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;

      var pad = ctx.createGain();
      pad.gain.value = 0.12;
      filter.connect(pad);
      pad.connect(master);

      [110, 164.81, 220, 329.63, 440].forEach(function (f, i) {
        var o = ctx.createOscillator();
        o.type = i % 2 ? 'triangle' : 'sine';
        o.frequency.value = f;
        var g = ctx.createGain();
        g.gain.value = i === 0 ? 0.5 : 0.14 / (1 + i * 0.4);

        var l = ctx.createOscillator();
        l.frequency.value = 0.028 + i * 0.013;
        var lg = ctx.createGain();
        lg.gain.value = f * 0.0018;
        l.connect(lg); lg.connect(o.frequency); l.start();

        var l2 = ctx.createOscillator();
        l2.frequency.value = 0.06 + i * 0.017;
        var lg2 = ctx.createGain();
        lg2.gain.value = 0.3;
        l2.connect(lg2); lg2.connect(g.gain); l2.start();

        o.connect(g); g.connect(filter); o.start();
      });

      dripTimer = window.setInterval(function () {
        if (!on || document.hidden) return;
        if (Math.random() < 0.5) note(SCALE[(Math.random() * SCALE.length) | 0] * 2, 2.8, 0.03, 'sine');
      }, 4600);
    }

    function note(freq, dur, vol, type) {
      if (!ctx || !on) return;
      try {
        playNote(freq, dur, vol, type);
      } catch (err) { /* 音频永远不该影响页面 */ }
    }

    function playNote(freq, dur, vol, type) {
      dur = dur || 1; vol = vol || 0.1;
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      var now = ctx.currentTime;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(vol, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g); g.connect(master);
      o.start(now); o.stop(now + dur + 0.1);
    }

    function setOn(v) {
      on = !!v;
      if (on) boot();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume();
      var t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), t);
      master.gain.exponentialRampToValueAtTime(on ? 0.8 : 0.0001, t + (on ? 2.4 : 0.4));
      var btn = $('#soundBtn');
      if (btn) {
        btn.classList.toggle('is-off', !on);
        btn.setAttribute('aria-label', on ? '关闭声音' : '开启声音');
      }
    }

    function chime(i) {
      var f = SCALE[(i == null ? 4 : i) % SCALE.length];
      note(f, 1.6, 0.15, 'sine');
      note(f * 2, 1.2, 0.045, 'triangle');
    }
    function tap() { note(SCALE[2] * 2, 0.28, 0.06, 'sine'); }
    function whoosh() { note(SCALE[0], 0.8, 0.05, 'triangle'); }
    function water() { note(rand(420, 620), 0.22, 0.028, 'sine'); }
    function warm() {
      [0, 2, 4, 5, 7].forEach(function (k, i) {
        setTimeout(function () { note(SCALE[k] * 2, 2.6, 0.07, 'sine'); }, i * 140);
      });
    }

    return {
      boot: boot, setOn: setOn, note: note, chime: chime,
      tap: tap, whoosh: whoosh, water: water, warm: warm,
      get on() { return on; }
    };
  })();

  /* ============================================================
     星空
     ============================================================ */
  var Sky = (function () {
    var cvs = $('#sky');
    var ctx = cvs.getContext('2d');
    var W = 0, H = 0, DPR = 1;
    var stars = [], shots = [], parts = [], rings = [];
    var t = 0, raf = 0, last = 0;
    var pointer = { x: 0.5, y: 0.5, cx: 0.5, cy: 0.5 };
    var heartT = 0, heartState = 0, heartHold = 0;

    var COLORS = ['255,246,223', '233,162,162', '157,143,214'];
    var glow = [
      sprite(64, 'rgba(255,246,223,.95)', 'rgba(255,246,223,.18)'),
      sprite(64, 'rgba(255,214,214,.95)', 'rgba(233,162,162,.2)'),
      sprite(64, 'rgba(214,206,255,.95)', 'rgba(157,143,214,.2)')
    ];

    function resize() {
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      cvs.width = Math.round(W * DPR);
      cvs.height = Math.round(H * DPR);
      cvs.style.width = W + 'px';
      cvs.style.height = H + 'px';
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      makeStars();
    }

    function makeStars() {
      var n = clamp(Math.round(W * H / 7200), 90, 240);
      stars = [];
      for (var i = 0; i < n; i++) {
        var d = Math.pow(Math.random(), 1.7);
        stars.push({
          x: Math.random() * W,
          y: Math.random() * H,
          r: lerp(0.45, 2.0, d) * rand(0.85, 1.15),
          d: d,
          a: rand(0.3, 0.95),
          tw: Math.random() * TAU,
          ts: rand(0.35, 1.4),
          hue: Math.random() < 0.16 ? 1 : (Math.random() < 0.18 ? 2 : 0),
          hx: null, hy: null
        });
      }
    }

    function draw(dt) {
      ctx.clearRect(0, 0, W, H);

      pointer.cx += (pointer.x - pointer.cx) * 0.045;
      pointer.cy += (pointer.y - pointer.cy) * 0.045;
      var px = (pointer.cx - 0.5) * 2;
      var py = (pointer.cy - 0.5) * 2;

      var k = heartState > 0 ? heartState : 0;

      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        var tw = 0.55 + 0.45 * Math.sin(t * s.ts + s.tw);
        var alpha = s.a * tw;
        var x = s.x + px * 12 * s.d;
        var y = s.y + py * 9 * s.d + Math.sin(t * 0.13 + s.tw) * 1.2 * s.d;

        if (k > 0 && s.hx != null) {
          x = lerp(x, s.hx, k);
          y = lerp(y, s.hy, k);
          alpha = lerp(alpha, 0.95, k);
        }

        if (s.r > 1.05) {
          var gs = s.r * 11;
          ctx.globalAlpha = clamp(alpha * 0.5, 0, 1);
          ctx.drawImage(glow[s.hue], x - gs / 2, y - gs / 2, gs, gs);
          ctx.globalAlpha = 1;
        }

        ctx.fillStyle = 'rgba(' + COLORS[s.hue] + ',' + alpha.toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(x, y, s.r, 0, TAU); ctx.fill();

        if (s.r > 1.6 && tw > 0.88) {
          ctx.strokeStyle = 'rgba(' + COLORS[s.hue] + ',' + (alpha * 0.4).toFixed(3) + ')';
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(x - s.r * 5, y); ctx.lineTo(x + s.r * 5, y);
          ctx.moveTo(x, y - s.r * 5); ctx.lineTo(x, y + s.r * 5);
          ctx.stroke();
        }
      }

      if (!reduce && Math.random() < dt * 0.12 && shots.length < 3) {
        shots.push({
          x: rand(-W * 0.1, W * 0.85), y: rand(-30, H * 0.35),
          vx: rand(220, 400), vy: rand(100, 200),
          life: 1, len: rand(90, 190), w: rand(1, 1.7)
        });
      }
      for (var j = shots.length - 1; j >= 0; j--) {
        var sh = shots[j];
        sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.life -= dt * 0.5;
        if (sh.life <= 0 || sh.x > W + 260 || sh.y > H + 260) { shots.splice(j, 1); continue; }
        var nx = sh.x - sh.vx * 0.16 * sh.len * 0.1;
        var ny = sh.y - sh.vy * 0.16 * sh.len * 0.1;
        var lg = ctx.createLinearGradient(sh.x, sh.y, nx, ny);
        lg.addColorStop(0, 'rgba(255,246,223,' + (0.9 * sh.life).toFixed(3) + ')');
        lg.addColorStop(1, 'rgba(255,246,223,0)');
        ctx.strokeStyle = lg;
        ctx.lineWidth = sh.w;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(nx, ny); ctx.stroke();
      }

      for (var m = parts.length - 1; m >= 0; m--) {
        var p = parts[m];
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.986; p.vy = p.vy * 0.986 + 20 * dt;
        p.life -= dt * p.decay;
        if (p.life <= 0) { parts.splice(m, 1); continue; }
        var sz = p.r * 9 * p.life;
        ctx.globalAlpha = clamp(p.life * p.alpha, 0, 1) * 0.85;
        ctx.drawImage(p.spr, p.x - sz / 2, p.y - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;

      for (var n = rings.length - 1; n >= 0; n--) {
        var rg = rings[n];
        rg.r += rg.v * dt;
        rg.life -= dt * 1.05;
        if (rg.life <= 0) { rings.splice(n, 1); continue; }
        ctx.strokeStyle = 'rgba(255,246,223,' + (rg.life * 0.45).toFixed(3) + ')';
        ctx.lineWidth = 1.4 * rg.life;
        ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r, 0, TAU); ctx.stroke();
      }

      if (heartHold > 0) {
        heartHold -= dt;
        if (heartHold <= 0) heartState = -1;
      } else if (heartState < 0) {
        heartState = Math.min(0, heartState + dt * 0.5);
        if (heartState === 0) {
          for (var q = 0; q < stars.length; q++) { stars[q].hx = null; stars[q].hy = null; }
        }
      } else if (heartT > 0) {
        heartT -= dt;
        heartState = Math.min(1, heartState + dt * 1.5);
        if (heartT <= 0) heartHold = 2.4;
      }
    }

    function loop(now) {
      raf = requestAnimationFrame(loop);
      if (!last) last = now;
      var dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      t += dt;
      draw(dt);
    }

    function start() { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } }
    function stop() { cancelAnimationFrame(raf); raf = 0; }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else start();
    });
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', function (e) {
      pointer.x = e.clientX / window.innerWidth;
      pointer.y = e.clientY / window.innerHeight;
    }, { passive: true });

    function burst(x, y, count, spread) {
      count = count || 40; spread = spread || 260;
      var pr = reduce ? 0.5 : 1;
      for (var i = 0; i < Math.round(count * pr); i++) {
        var a = rand(0, TAU);
        var sp = rand(0.12, 1) * spread;
        var hue = Math.random() < 0.55 ? 0 : (Math.random() < 0.6 ? 1 : 2);
        parts.push({
          x: x, y: y,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 26,
          r: rand(0.7, 2.3),
          life: 1, decay: rand(0.5, 1.05),
          alpha: rand(0.55, 1),
          spr: glow[hue]
        });
      }
      rings.push({ x: x, y: y, r: 5, v: spread * 1.1, life: 1 });
    }

    function heart() {
      var cx = W / 2, cy = H * 0.4;
      var scale = Math.min(W, H) / 44;
      var pool = stars.slice().sort(function () { return Math.random() - 0.5; })
        .slice(0, Math.round(stars.length * 0.66));
      pool.forEach(function (s, i) {
        var a = (i / pool.length) * TAU - Math.PI / 2;
        var hx = 16 * Math.pow(Math.sin(a), 3);
        var hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
        s.hx = cx + hx * scale * rand(0.93, 1.07);
        s.hy = cy + hy * scale * rand(0.93, 1.07);
      });
      heartT = 1.5;
    }

    resize();
    start();

    return { burst: burst, heart: heart, resize: resize };
  })();

  /* ============================================================
     场景切换
     ============================================================ */
  var Scenes = (function () {
    var els = [0, 1, 2, 3, 4].map(function (i) { return document.getElementById('sc' + i); });
    var current = 0;
    var hooks = {};

    function on(n, fn) { hooks[n] = fn; }

    function go(n) {
      if (n === current) return;
      var from = els[current], to = els[n];
      if (!from || !to) return;
      from.classList.remove('is-active');
      from.classList.add('is-leaving');
      setTimeout(function () { from.classList.remove('is-leaving'); }, 1050);
      to.classList.add('is-active');
      current = n;
      if (hooks[n]) hooks[n]();
    }

    return { go: go, on: on, get current() { return current; } };
  })();

  /* ============================================================
     文案
     ============================================================ */
  var CARDS = [
    {
      icon: '<svg viewBox="0 0 64 64"><path d="M32 9 38.4 25.6 55 32 38.4 38.4 32 55 25.6 38.4 9 32 25.6 25.6Z"/></svg>',
      title: '谢谢你，把我当回事',
      text: '我随口说过的那些小事，你都记得。<br>在你这里，我不是一个可以被随便打发的人。'
    },
    {
      icon: '<svg viewBox="0 0 64 64"><path d="M9 31 32 12 55 31"/><path d="M15 28V53h34V28"/><path d="M26 53V39h12v14"/><path d="M32 22.5v.1"/></svg>',
      title: '谢谢你，让我有地方可以回去',
      text: '再累的一天，只要想到你在，<br>就觉得有人等我，路也没那么长了。'
    },
    {
      icon: '<svg viewBox="0 0 64 64"><path d="M12 16h40a5 5 0 0 1 5 5v17a5 5 0 0 1-5 5H30L18 53V43h-6a5 5 0 0 1-5-5V21a5 5 0 0 1 5-5Z"/><path d="M21 27h22"/><path d="M21 35h14"/></svg>',
      title: '谢谢你，吵完还愿意留下',
      text: '我们不是不吵架，是吵完还想一起吃下一顿饭。<br>这件事，比什么都珍贵。'
    },
    {
      icon: '<svg viewBox="0 0 64 64"><path d="M32 55V29"/><path d="M32 29C32 19.5 24.5 13 13 13c0 10 7.5 16 19 16Z"/><path d="M32 31c0-8.5 7-14.5 18-14.5 0 9-7 14.5-18 14.5Z"/><path d="M20 55h24"/></svg>',
      title: '谢谢你，让我想变好一点',
      text: '不是因为你要求我，<br>是因为看见你认真生活的样子，<br>我就想：那我也要认真一点。'
    }
  ];

  var WISHES = [
    '一起去看一次海，什么都不做，就坐到天黑。',
    '养一只毛孩子，取一个特别笨的名字。',
    '有一个带窗厨房的小房子，你在做饭，我在旁边捣乱。',
    '每年至少一次，说走就走的旅行。',
    '老到走不动了，还能一起吃早饭。'
  ];

  var LETTER = [
    { cls: 'lead', html: '小伊：' },
    { cls: 'p', html: '这封信，我在心里写了很多遍。真到了要写下来的时候，又觉得哪一个字都不够用。' },
    { cls: 'p', html: '遇见你之后我才知道，「日常」这个词原来可以这么暖。以前的日子是过完的，现在的日子是和你一起过的——一起吃饭，一起走一段路，一起把一件很小的事聊上半天。说起来都很普通，可它们是我一天里最想快点到达的部分。' },
    { cls: 'p', html: '还要谢谢你，在我脾气不好的时候没有走开；把我那些说不清楚的难过当回事；愿意一次又一次耐心地听我讲完。你不知道，被你这样对待的时候，我心里有多踏实。' },
    { cls: 'p', html: '你也让我想变成一个更好的人。不是因为你要求我，是因为看见你认真生活的样子，我就想：那我也要认真一点。' },
    { cls: 'quote', html: '关于以后，我不敢许诺太满。但我可以答应你几件小事：你想说话的时候我在；你不想说话的时候，我也在；吵架了，我先低头；你想去的地方，我们一个一个去。' },
    { cls: 'p', html: '我想和你有一个家。家里有光，有饭香，有一点吵闹，和很多很多安稳的晚上。' },
    { cls: 'p', html: '我不确定未来会给我们什么。但我确定，我想和你一起把它拆开。' },
    { cls: 'p', html: '谢谢你，小伊。谢谢你出现在我的宇宙里。' }
  ];

  /* ============================================================
     0 · 开屏
     ============================================================ */
  (function () {
    var star = $('#heroStar');
    var spent = false;

    document.addEventListener('pointerdown', function () {
      Sound.boot();
      if (!Sound.on) Sound.setOn(true);
    }, { once: true });

    function fire() {
      if (spent) return;
      spent = true;

      var r = star.getBoundingClientRect();
      var cx = r.left + r.width / 2;
      var cy = r.top + r.height / 2;

      var flash = $('#flash');
      flash.classList.add('is-fire');
      Sky.burst(cx, cy, 80, 360);
      Sound.chime(7);
      Sound.warm();

      star.style.transition = 'transform .95s cubic-bezier(.3,0,.2,1), opacity .7s ease';
      star.style.transform = 'scale(1.85)';
      star.style.opacity = '0';

      Later.after(640, function () { Scenes.go(1); });
    }

    star.addEventListener('click', fire);
  })();

  /* ============================================================
     1 · 相遇
     ============================================================ */
  (function () {
    var stage = $('#meetStage');
    var a = $('#starA');
    var b = $('#starB');
    var dragLine = $('#dragLine');
    var linkLine = $('#linkLine');
    var pulse = $('#meetPulse');
    var hint = $('#meetHint');
    var reveal = $('#meetReveal');

    var linked = false, dragging = false, offX = 0, offY = 0, hinted = false;

    function box(el) { return el.getBoundingClientRect(); }
    function center(el) {
      var r = box(el), s = box(stage);
      return { x: r.left + r.width / 2 - s.left, y: r.top + r.height / 2 - s.top };
    }
    function setLine(line, p1, p2) {
      line.setAttribute('x1', p1.x.toFixed(1));
      line.setAttribute('y1', p1.y.toFixed(1));
      line.setAttribute('x2', p2.x.toFixed(1));
      line.setAttribute('y2', p2.y.toFixed(1));
    }

    function showHint() {
      if (linked) return;
      setLine(dragLine, center(a), center(b));
      dragLine.setAttribute('opacity', '0.22');
      dragLine.classList.add('is-hint');
      hinted = true;
    }
    function hideHint() {
      dragLine.classList.remove('is-hint');
      dragLine.setAttribute('opacity', '0');
    }

    function link() {
      if (linked) return;
      linked = true;
      dragging = false;
      hideHint();
      a.classList.remove('is-grab');
      a.classList.add('is-linked');
      b.classList.add('is-linked');

      var p1 = center(a), p2 = center(b);
      var len = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      setLine(linkLine, p1, p2);
      linkLine.style.strokeDasharray = len + ' ' + len;
      linkLine.style.strokeDashoffset = String(len);
      linkLine.setAttribute('opacity', '1');
      linkLine.style.transition = 'stroke-dashoffset 1.05s cubic-bezier(.3,.8,.3,1)';

      requestAnimationFrame(function () {
        requestAnimationFrame(function () { linkLine.style.strokeDashoffset = '0'; });
      });

      var s = box(stage);
      var mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };

      pulse.style.left = mid.x + 'px';
      pulse.style.top = mid.y + 'px';
      if (canAnimate) {
        pulse.animate(
          [{ transform: 'scale(.15)', opacity: .95 }, { transform: 'scale(1.7)', opacity: 0 }],
          { duration: 1500, easing: 'cubic-bezier(.2,.7,.25,1)' }
        );
      }

      Sound.chime(4);
      setTimeout(function () { Sound.chime(6); }, 240);
      Sky.burst(s.left + mid.x, s.top + mid.y, 46, 210);
      setTimeout(function () { Sky.burst(s.left + p2.x, s.top + p2.y, 26, 140); }, 420);

      hint.classList.add('is-hidden');

      setTimeout(function () {
        reveal.classList.add('is-on');
        Sound.warm();
        var r = reveal.getBoundingClientRect();
        Sky.burst(r.left + r.width / 2, r.top + 30, 20, 120);
      }, 980);
    }

    function onDown(e) {
      if (linked) return;
      dragging = true;
      hideHint();
      a.classList.add('is-grab');
      var r = box(a);
      offX = e.clientX - (r.left + r.width / 2);
      offY = e.clientY - (r.top + r.height / 2);
      if (a.setPointerCapture) { try { a.setPointerCapture(e.pointerId); } catch (err) {} }
      e.preventDefault();
    }

    function onMove(e) {
      if (!dragging || linked) return;
      var s = box(stage);
      var x = clamp(e.clientX - s.left - offX, 34, s.width - 34);
      var y = clamp(e.clientY - s.top - offY, 34, s.height - 34);
      a.style.left = x + 'px';
      a.style.top = y + 'px';

      var p1 = center(a), p2 = center(b);
      var d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      setLine(dragLine, p1, p2);
      dragLine.setAttribute('opacity', (0.2 + clamp((280 - d) / 240, 0, 1) * 0.6).toFixed(2));

      if (d < 92) link();
      e.preventDefault();
    }

    function onUp() {
      if (!dragging) return;
      dragging = false;
      a.classList.remove('is-grab');
      hideHint();
    }

    a.addEventListener('pointerdown', onDown);
    b.addEventListener('pointerdown', function (e) {
      if (!linked) { e.preventDefault(); link(); }
    });
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);

    Scenes.on(1, function () {
      if (linked) return;
      setTimeout(showHint, 900);
      setTimeout(function () {
        if (!linked && !dragging) showHint();
      }, 5200);
    });

    window.addEventListener('resize', function () {
      if (linked) {
        setLine(linkLine, center(a), center(b));
      } else if (hinted) {
        showHint();
      }
    });
  })();

  /* ============================================================
     2 · 卡片
     ============================================================ */
  (function () {
    var deck = $('#deck');
    var hint = $('#thanksHint');
    var foot = $('#thanksFoot');
    var cards = [];
    var index = 0;
    var busy = false;

    function face(i, c) {
      return '' +
        '<div class="card__face card__face--front">' +
          '<span class="card__idx">0' + (i + 1) + '</span>' +
          '<span class="card__icon">' + c.icon + '</span>' +
          '<h3 class="card__title">' + c.title + '</h3>' +
          '<p class="card__sub">轻触翻开</p>' +
          '<span class="card__turn">翻开<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></span>' +
        '</div>' +
        '<div class="card__face card__face--back">' +
          '<span class="card__idx">0' + (i + 1) + '</span>' +
          '<p class="card__text">' + c.text + '</p>' +
          '<span class="card__turn">继续<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></span>' +
        '</div>';
    }

    function layout() {
      cards.forEach(function (el, i) {
        var rel = i - index;
        el.dataset.rel = String(rel);
        if (rel < 0) {
          el.style.opacity = '0';
          el.style.transform = 'translateY(-118%) scale(.9)';
          el.style.pointerEvents = 'none';
          el.style.zIndex = '1';
          return;
        }
        el.style.zIndex = String(100 - rel);
        if (rel === 0) {
          el.style.pointerEvents = 'auto';
          el.style.opacity = '1';
          el.style.transform = el.dataset.flipped === '1' ? 'rotateY(-180deg)' : 'rotateY(0deg)';
        } else if (rel === 1) {
          el.style.pointerEvents = 'none';
          el.style.opacity = '.55';
          el.style.transform = 'translateY(-16px) scale(.95)';
        } else {
          el.style.pointerEvents = 'none';
          el.style.opacity = rel === 2 ? '.28' : '0';
          el.style.transform = 'translateY(-30px) scale(.9)';
        }
      });
    }

    CARDS.forEach(function (c, i) {
      var el = document.createElement('article');
      el.className = 'card';
      el.dataset.flipped = '0';
      el.innerHTML = face(i, c);
      deck.appendChild(el);
      cards.push(el);

      el.addEventListener('click', function () {
        if (busy || cards[index] !== el) return;

        if (el.dataset.flipped === '0') {
          el.dataset.flipped = '1';
          layout();
          Sound.tap();
          var r = el.getBoundingClientRect();
          Sky.burst(r.left + r.width * 0.78, r.top + r.height * 0.22, 16, 90);
          hint.textContent = '再点一下，收好这张';
          return;
        }

        busy = true;
        var fly = 'translateY(-120%) scale(.88) rotate(' + (i % 2 ? -3 : 3) + 'deg)';
        el.style.transform = fly;
        el.style.opacity = '0';
        Sound.whoosh();

        Later.after(640, function () {
          index += 1;
          busy = false;
          layout();
          if (index >= cards.length) {
            hint.classList.add('is-hidden');
            foot.hidden = false;
            Sound.warm();
          } else {
            hint.textContent = '轻触卡片，把它翻过来';
          }
        });
      });
    });

    layout();

    Scenes.on(2, function () { layout(); });
  })();

  /* ============================================================
     3 · 生命树
     ============================================================ */
  (function () {
    var stage = $('#treeStage');
    var cvs = $('#treeCanvas');
    var ctx = cvs.getContext('2d');
    var wishLayer = $('#wishes');
    var wishCard = $('#wishCard');
    var waterBtn = $('#waterBtn');
    var ring = $('#waterRing');
    var hint = $('#treeHint');
    var wrap = $('#waterWrap');
    var foot = $('#treeFoot');

    var W = 0, H = 0, DPR = 1;
    var segs = [], tips = [], blossoms = [], motes = [];
    var growth = 0, watering = false, settled = false, started = false;
    var drops = [];
    var raf = 0, last = 0, t = 0;
    var wishEls = [];
    var built = false, wishTimer = 0;

    var THRESH = [0.34, 0.48, 0.62, 0.76, 0.9];
    var blossomSprite = [
      sprite(48, 'rgba(255,250,235,.95)', 'rgba(243,203,140,.25)'),
      sprite(48, 'rgba(255,226,226,.95)', 'rgba(233,162,162,.25)')
    ];

    function resize() {
      var r = stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      cvs.width = Math.round(W * DPR);
      cvs.height = Math.round(H * DPR);
      cvs.style.width = W + 'px';
      cvs.style.height = H + 'px';
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      build();
      placeWishes();
      draw(0);
    }

    function build() {
      segs = []; tips = []; blossoms = [];
      var rnd = mulberry32(20260117);
      var baseX = W / 2;
      var baseY = H * 0.975;
      var scale = Math.min(W / 380, H / 320);
      var trunk = 62 * scale;

      function grow(x, y, ang, len, w, depth, t0, t1) {
        var x2 = x + Math.cos(ang) * len;
        var y2 = y + Math.sin(ang) * len;
        var tMid = t0 + (t1 - t0) * 0.45;
        segs.push({ x1: x, y1: y, x2: x2, y2: y2, w: w, d: depth, t0: t0, t1: t1 });
        if (depth <= 0 || len < 5) {
          tips.push({ x: x2, y: y2 });
          return;
        }
        var n = depth >= 5 ? 2 : (rnd() < 0.3 ? 3 : 2);
        var spread = depth >= 5 ? 0.5 : 0.74;
        for (var i = 0; i < n; i++) {
          var f = n === 1 ? 0 : (i / (n - 1) - 0.5) * 2;
          var na = ang + f * spread + (rnd() - 0.5) * 0.24;
          var nl = len * (0.66 + rnd() * 0.16);
          var nw = w * (0.62 + rnd() * 0.09);
          grow(x2, y2, na, nl, nw, depth - 1, tMid, t1);
        }
      }

      grow(baseX, baseY, -Math.PI / 2 + (rnd() - 0.5) * 0.05, trunk, 4.6 * scale, 6, 0, 0.9);

      tips.sort(function (p, q) { return p.y - q.y; });

      var r2 = mulberry32(99);
      for (var i = 0; i < tips.length; i++) {
        if (r2() < 0.5) {
          blossoms.push({
            x: tips[i].x + (r2() - 0.5) * 8,
            y: tips[i].y + (r2() - 0.5) * 8,
            r: 1.4 + r2() * 2.2,
            p: r2() * TAU,
            hue: r2() < 0.55 ? 1 : 0
          });
        }
      }

      motes = [];
      for (var m = 0; m < 24; m++) {
        motes.push({
          x: baseX + (r2() - 0.5) * W * 1.02,
          y: H * (0.22 + r2() * 0.75),
          r: 0.5 + r2() * 1.3,
          sp: 5 + r2() * 12,
          p: r2() * TAU,
          a: 0.12 + r2() * 0.45
        });
      }
      built = true;
    }

    function placeWishes() {
      wishLayer.innerHTML = '';
      wishEls = [];
      if (!tips.length) return;

      var src = tips.filter(function (p) { return p.y < H * 0.7; });
      if (src.length < 5) src = tips;
      var picked = [];
      var step = Math.max(1, Math.floor(src.length / 5));
      for (var i = 0; i < src.length && picked.length < 5; i += step) picked.push(src[i]);
      while (picked.length < 5 && src.length) picked.push(src[picked.length % src.length]);

      picked.forEach(function (p, i) {
        var el = document.createElement('button');
        el.type = 'button';
        el.className = 'wish';
        el.style.left = clamp(p.x, 16, W - 16) + 'px';
        el.style.top = clamp(p.y, 16, H - 26) + 'px';
        el.setAttribute('aria-label', '许个愿');
        el.addEventListener('click', function (e) {
          e.stopPropagation();
          showWish(i, el);
        });
        wishLayer.appendChild(el);
        wishEls.push(el);
      });
    }

    function showWish(i, el) {
      wishCard.textContent = WISHES[i % WISHES.length];
      wishCard.classList.add('is-on');
      Sound.tap();
      var r = el.getBoundingClientRect();
      Sky.burst(r.left + r.width / 2, r.top + r.height / 2, 12, 80);
      clearTimeout(wishTimer);
      wishTimer = setTimeout(function () { wishCard.classList.remove('is-on'); }, 4200);
    }

    function segColor(d, a) {
      var k = clamp(1 - d / 6, 0, 1);
      var r = Math.round(lerp(231, 255, k));
      var g = Math.round(lerp(158, 232, k));
      var b = Math.round(lerp(160, 198, k));
      return 'rgba(' + r + ',' + g + ',' + b + ',' + a.toFixed(3) + ')';
    }

    function draw(dt) {
      if (!W || !H) return;
      ctx.clearRect(0, 0, W, H);

      // 光尘
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var m = 0; m < motes.length; m++) {
        var o = motes[m];
        o.y -= o.sp * dt;
        o.x += Math.sin(t * 0.5 + o.p) * 8 * dt;
        if (o.y < H * 0.16) { o.y = H * 0.95; o.x = rand(W * 0.12, W * 0.88); }
        var al = o.a * (0.45 + 0.55 * Math.sin(t * 0.8 + o.p));
        ctx.fillStyle = 'rgba(243,203,140,' + (al * 0.55).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, TAU); ctx.fill();
      }
      ctx.restore();

      // 树
      ctx.save();
      ctx.translate(W / 2, H * 0.975);
      ctx.rotate(Math.sin(t * 0.45) * 0.004);
      ctx.translate(-W / 2, -H * 0.975);
      ctx.lineCap = 'round';

      for (var i = 0; i < segs.length; i++) {
        var s = segs[i];
        if (growth <= s.t0) continue;
        var p = clamp((growth - s.t0) / Math.max(0.0001, s.t1 - s.t0), 0, 1);
        var x2 = lerp(s.x1, s.x2, p);
        var y2 = lerp(s.y1, s.y2, p);
        ctx.strokeStyle = segColor(s.d, 0.12);
        ctx.lineWidth = s.w * 2.8;
        ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = segColor(s.d, 0.9);
        ctx.lineWidth = s.w;
        ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
      ctx.restore();

      // 花
      if (growth > 0.4) {
        var k = clamp((growth - 0.4) / 0.32, 0, 1);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (var j = 0; j < blossoms.length; j++) {
          var b = blossoms[j];
          var pulse = 0.65 + 0.35 * Math.sin(t * 1.5 + b.p);
          var rr = b.r * k * pulse;
          if (rr < 0.2) continue;
          var gs = rr * 13;
          ctx.globalAlpha = clamp(k * (0.5 + 0.5 * pulse), 0, 1) * 0.85;
          ctx.drawImage(blossomSprite[b.hue], b.x - gs / 2, b.y - gs / 2, gs, gs);
        }
        ctx.globalAlpha = 1;
        ctx.restore();
      }

      // 水滴
      if (drops.length) {
        ctx.save();
        for (var d = drops.length - 1; d >= 0; d--) {
          var dp = drops[d];
          dp.y += dp.v * dt;
          dp.v += 240 * dt;
          dp.life -= dt;
          if (dp.life <= 0 || dp.y > H + 10) { drops.splice(d, 1); continue; }
          ctx.fillStyle = 'rgba(196,218,255,' + (0.55 * dp.life).toFixed(3) + ')';
          ctx.beginPath();
          ctx.ellipse(dp.x, dp.y, 1.5, 3, 0, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    function loop(now) {
      // 离开这一幕就停掉画布，省电也避免拖慢主线程
      if (!document.getElementById('sc3').classList.contains('is-active')) {
        raf = 0; started = false; last = 0;
        return;
      }
      raf = requestAnimationFrame(loop);
      if (!last) last = now;
      var dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      t += dt;

      if (watering) {
        growth = Math.min(1, growth + dt * 0.42);
        if (Math.random() < dt * 20) {
          drops.push({ x: rand(W * 0.18, W * 0.82), y: -4, v: rand(40, 110), life: 1 });
        }
        if (Math.random() < dt * 2.6) Sound.water();
      }

      var revealN = 0;
      for (var i = 0; i < THRESH.length; i++) if (growth >= THRESH[i]) revealN++;
      for (var j = 0; j < wishEls.length; j++) {
        if (j < revealN && !wishEls[j].classList.contains('is-on')) {
          wishEls[j].classList.add('is-on');
          Sound.chime(j + 1);
          var r = wishEls[j].getBoundingClientRect();
          Sky.burst(r.left + r.width / 2, r.top + r.height / 2, 10, 70);
        }
      }

      if (growth >= 1 && !settled) {
        settled = true;
        onFull();
      }

      draw(dt);
      if (ring) ring.style.strokeDashoffset = String(283 - 283 * growth);
    }

    function onFull() {
      wrap.classList.add('is-off');
      hint.classList.add('is-hidden');
      wishCard.textContent = '点一点树上的光，看一看我们一起许的愿。';
      wishCard.classList.add('is-on');
      setTimeout(function () { wishCard.classList.remove('is-on'); }, 4600);
      foot.hidden = false;
      Sound.warm();
      var s = stage.getBoundingClientRect();
      Sky.burst(s.left + W / 2, s.top + H * 0.42, 56, 250);
    }

    function holdStart(e) {
      if (growth >= 1) return;
      watering = true;
      waterBtn.classList.add('is-hold');
      hint.classList.add('is-hidden');
      if (e.cancelable) e.preventDefault();
    }
    function holdEnd() {
      watering = false;
      waterBtn.classList.remove('is-hold');
    }

    waterBtn.addEventListener('pointerdown', holdStart);
    waterBtn.addEventListener('touchstart', function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
    window.addEventListener('pointerup', holdEnd);
    window.addEventListener('pointercancel', holdEnd);
    window.addEventListener('touchend', holdEnd);
    waterBtn.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
      else if (started) { last = 0; raf = requestAnimationFrame(loop); }
    });

    window.addEventListener('resize', function () {
      if (!stage.getBoundingClientRect().width) return;
      resize();
    });

    resize();

    Scenes.on(3, function () {
      if (!built) resize();
      if (!started) {
        started = true;
        last = 0;
        raf = requestAnimationFrame(loop);
      }
    });

    Scenes.on(4, function () {
      watering = false;
      waterBtn.classList.remove('is-hold');
    });
  })();

  /* ============================================================
     4 · 信
     ============================================================ */
  (function () {
    var env = $('#envWrap');
    var letter = $('#letter');
    var body = $('#letterBody');
    var sign = $('#letterSign');
    var foot = $('#letterFoot');
    var opened = false;

    body.innerHTML = LETTER.map(function (p) {
      return '<p class="' + p.cls + '">' + p.html + '</p>';
    }).join('');

    $('#signDate').textContent = '写于一个想你的晚上';

    // 每段的出场时间点只决定 animation-delay，真正的动画交给 CSS，
    // 这样即使 JS 定时器被微信节流，信也一定会按节奏出现。
    var STEP = 0.36;
    var BASE = 0.62;
    var ps = $$('p', body);
    ps.forEach(function (p, i) {
      p.style.setProperty('--d', (BASE + i * STEP).toFixed(2) + 's');
    });
    var signDelay = BASE + ps.length * STEP + 0.35;
    // 变量挂在场景上，信纸和底部按钮都能继承
    document.getElementById('sc4').style.setProperty('--sign-d', signDelay.toFixed(2) + 's');

    function open() {
      if (opened) return;
      opened = true;

      // 关键：先改状态，再碰音频。任何一步都不允许挡住信展开。
      env.classList.add('is-open');
      env.classList.add('is-gone');
      letter.classList.add('is-on');

      try { Sound.whoosh(); Sound.chime(3); } catch (err) {}

      // 只有「点缀」动作交给定时器；它们失败也不影响信本身
      Later.after(signDelay * 1000, function () {
        Sound.warm();
        Sky.heart();
        var r = letter.getBoundingClientRect();
        Sky.burst(r.left + r.width / 2, r.top + 40, 34, 170);
      });
      // 底部的「再看一次」由 CSS 动画自己出现，这里只补一个类方便无障碍状态
      document.getElementById('sc4').classList.add('is-read');
    }

    // 微信 / iOS 上 click 有时来得慢或干脆不来，几个事件都挂上（open 内部幂等）
    env.addEventListener('pointerup', open);
    env.addEventListener('touchend', open);
    env.addEventListener('click', open);
    // 兜底：这一幕里点信封附近的任何位置都能拆开
    document.getElementById('sc4').addEventListener('pointerup', function (e) {
      if (opened) return;
      if (e.target && e.target.closest && e.target.closest('#letter, .btn')) return;
      open();
    });
    env.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
    });

    $('#replayBtn').addEventListener('click', function () {
      $('#veil').classList.add('is-on');
      setTimeout(function () { location.reload(); }, 760);
    });
  })();

  /* ============================================================
     全局
     ============================================================ */
  (function () {
    var btn = $('#soundBtn');
    btn.classList.add('is-off');
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      Sound.boot();
      Sound.setOn(!Sound.on);
      if (Sound.on) Sound.chime(5);
    });
    setTimeout(function () { btn.classList.add('is-show'); }, 2800);
  })();

  $$('[data-next]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      Sound.tap();
      Scenes.go(parseInt(btn.getAttribute('data-next'), 10));
    });
  });

  document.getElementById('sc0').classList.add('is-active');

  window.addEventListener('load', function () {
    setTimeout(function () { Sky.resize(); }, 150);
  });
})();
