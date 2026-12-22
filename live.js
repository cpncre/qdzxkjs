(function () {
  'use strict';

  // ============ 社团开放日图文直播：数据渲染 ============
  // 数据来自 live-data.js：window.QD_LIVE_DATA = { eventEnd, posts: [{ time, title, text, images }] }
  var data = window.QD_LIVE_DATA || {};
  var posts = Array.isArray(data.posts) ? data.posts : [];

  var statusEl = document.getElementById('liveStatus');
  var statusText = document.getElementById('liveStatusText');
  var statusTitle = document.getElementById('liveStatusTitle');
  var feedSection = document.getElementById('live-feed');
  var timeline = document.getElementById('liveTimeline');
  var feedSub = document.getElementById('liveFeedSub');
  var featuresSub = document.getElementById('liveFeaturesSub');
  var preNote = document.getElementById('livePreNote');

  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function parseTime(v) {
    if (typeof v === 'number') return new Date(v);
    if (v instanceof Date) return v;
    // 兼容 "2026-12-23 16:42" / "2026-12-23T16:42" 这种没写时区的写法，按北京时间 +08:00 处理
    var s = String(v || '').trim();
    if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(s)) s = s.replace(' ', 'T') + '+08:00';
    return new Date(s);
  }

  // 活动开始前的记录（如提前上传的测试照片）不显示，不计入状态判断
  var startMs = parseTime(data.eventStart).getTime();

  // 统一按北京时间显示
  function bjParts(d) {
    var bj = new Date(d.getTime() + 8 * 3600 * 1000);
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return {
      date: (bj.getUTCMonth() + 1) + ' 月 ' + bj.getUTCDate() + ' 日',
      hm: p(bj.getUTCHours()) + ':' + p(bj.getUTCMinutes())
    };
  }

  // 先按时间解析、倒序排序；同一时间戳（精确到分钟）的记录合并成一条，多张照片归到同一时间戳下
  var groups = [];
  posts.filter(function (p) {
    return p && (p.text || p.title || (Array.isArray(p.images) && p.images.length));
  }).map(function (p, i) {
    return { p: p, t: parseTime(p.time), i: i };
  }).filter(function (o) {
    return !isNaN(o.t.getTime());
  }).filter(function (o) {
    return isNaN(startMs) || o.t.getTime() >= startMs;
  }).sort(function (a, b) {
    return (b.t - a.t) || (a.i - b.i); // 新的在上；同一时间戳内按上传先后顺序
  }).forEach(function (o) {
    var tp = bjParts(o.t);
    var key = tp.date + ' ' + tp.hm;
    var g = groups.length ? groups[groups.length - 1] : null;
    var imgs = Array.isArray(o.p.images) ? o.p.images.filter(Boolean) : [];
    if (g && g.key === key) {
      if (o.p.title && g.titles.indexOf(o.p.title) < 0) g.titles.push(o.p.title);
      if (o.p.text) g.texts.push(o.p.text);
      imgs.forEach(function (src) {
        if (g.images.indexOf(src) < 0) g.images.push(src);
      });
    } else {
      groups.push({
        key: key,
        t: o.t,
        tp: tp,
        titles: o.p.title ? [o.p.title] : [],
        texts: o.p.text ? [o.p.text] : [],
        images: imgs.slice()
      });
    }
  });

  function renderPosts() {
    if (!timeline || !groups.length) return;
    var html = '';
    groups.forEach(function (g, idx) {
      var imgs = g.images;
      html += '<article class="live-post">';
      html += '<div class="live-post-body">';
      html += '<div class="live-post-meta">';
      html += '<time class="live-post-time" datetime="' + esc(g.t.toISOString()) + '">' + esc(g.tp.hm) + '</time>';
      html += '<span class="live-post-date">' + esc(g.tp.date) + '</span>';
      if (idx === 0) html += '<span class="live-post-new">最新</span>';
      html += '</div>';
      if (g.titles.length) html += '<h4 class="live-post-title">' + esc(g.titles.join(' · ')) + '</h4>';
      if (g.texts.length) html += '<p class="live-post-text">' + esc(g.texts.join('\n')) + '</p>';
      if (imgs.length) {
        html += '<div class="live-post-imgs' + (imgs.length === 1 ? ' single' : '') + '">';
        imgs.forEach(function (src) {
          html += '<button type="button" class="live-img-btn" data-src="' + esc(src) + '" aria-label="查看大图">';
          html += '<img loading="lazy" decoding="async" src="' + esc(src) + '" alt="社团开放日现场照片">';
          html += '</button>';
        });
        html += '</div>';
      }
      html += '</div></article>';
    });
    timeline.innerHTML = html;
  }

  function updateState() {
    var now = new Date();
    var end = parseTime(data.eventEnd);
    // 开放日开始前，或还没有活动当天的现场图文 → 暂未开始：展示社团特色
    var started = isNaN(startMs) || now.getTime() >= startMs;

    if (!started || !groups.length) {
      if (statusEl) statusEl.setAttribute('data-state', 'pending');
      if (statusText) statusText.textContent = '暂未开始';
      if (statusTitle) statusTitle.textContent = '社团开放日图文直播暂未开始';
      if (feedSection) feedSection.hidden = true;
      if (preNote) preNote.hidden = false;
      if (featuresSub) featuresSub.textContent = '直播还没开始，先了解一下科技社有哪些好玩的～';
      return;
    }

    if (feedSection) feedSection.hidden = false;
    if (preNote) preNote.hidden = true;
    if (featuresSub) featuresSub.textContent = '开放日现场之外，再看看科技社的日常～';

    var ended = !isNaN(end.getTime()) && now > end;
    if (statusEl) statusEl.setAttribute('data-state', ended ? 'ended' : 'live');
    if (statusText) statusText.textContent = ended ? '直播已结束' : '图文直播进行中';
    if (statusTitle) statusTitle.textContent = ended ? '社团开放日图文直播已结束' : '社团开放日图文直播进行中';
    if (feedSub) {
      var photoCount = groups.reduce(function (n, g) { return n + g.images.length; }, 0);
      feedSub.textContent = '共 ' + groups.length + ' 条' + (photoCount ? ' · ' + photoCount + ' 张照片' : '') + ' · 按上传时间倒序排列';
    }
  }

  if (timeline) {
    renderPosts();
    timeline.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.live-img-btn') : null;
      if (btn) openLightbox(btn.getAttribute('data-src'));
    });
  }
  updateState();

  // ============ 图片大图预览 ============
  var lightbox = document.getElementById('liveLightbox');
  var lightboxImg = document.getElementById('liveLightboxImg');
  function openLightbox(src) {
    if (!lightbox || !lightboxImg || !src) return;
    lightboxImg.src = src;
    lightbox.classList.add('open');
  }
  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove('open');
    if (lightboxImg) lightboxImg.removeAttribute('src');
  }
  if (lightbox) {
    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox || e.target.id === 'liveLightboxClose') closeLightbox();
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeLightbox();
  });

  // ============ Particles Background（手机低分辨率、电脑高清，和主站一致） ============
  var canvas = document.getElementById('particles');
  if (canvas && canvas.getContext) {
    var ctx = canvas.getContext('2d');
    var particles = [];
    var mouse = { x: null, y: null, radius: 150 };
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var isSmallScreen = window.matchMedia('(max-width: 768px), (pointer: coarse)').matches;
    var isLowPowerDevice = isSmallScreen || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
    var FRAME_INTERVAL = isLowPowerDevice ? 160 : 33;
    var PARTICLE_PIXEL_BUDGET = 12000000;
    var particleScale = isSmallScreen ? 0.5 : 1;
    var viewW = window.innerWidth;
    var viewH = window.innerHeight;
    var particleRaf = null;
    var particleRunning = false;
    var lastFrame = 0;

    function calcParticleScale() {
      if (isSmallScreen) return 0.5;
      var dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
      var area = Math.max(1, viewW * viewH);
      return Math.max(1, Math.min(dpr, Math.sqrt(PARTICLE_PIXEL_BUDGET / area)));
    }

    function resizeCanvas() {
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      particleScale = calcParticleScale();
      canvas.width = Math.max(1, Math.round(viewW * particleScale));
      canvas.height = Math.max(1, Math.round(viewH * particleScale));
      ctx.setTransform(particleScale, 0, 0, particleScale, 0, 0);
    }

    resizeCanvas();
    var resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        resizeCanvas();
        initParticles();
        if (!particleRunning && !reduceMotion) startParticles();
      }, 150);
    });

    canvas.addEventListener('mousemove', function (e) {
      mouse.x = e.x;
      mouse.y = e.y;
    });
    canvas.addEventListener('mouseleave', function () {
      mouse.x = null;
      mouse.y = null;
    });

    function Particle() {
      this.x = Math.random() * viewW;
      this.y = Math.random() * viewH;
      this.size = Math.random() * 2 + 0.5;
      this.speedX = (Math.random() - 0.5) * 0.5;
      this.speedY = (Math.random() - 0.5) * 0.5;
      this.opacity = Math.random() * 0.5 + 0.2;
    }
    Particle.prototype.update = function () {
      this.x += this.speedX;
      this.y += this.speedY;
      if (this.x < 0 || this.x > viewW) this.speedX *= -1;
      if (this.y < 0 || this.y > viewH) this.speedY *= -1;
      if (mouse.x !== null && mouse.y !== null) {
        var dx = mouse.x - this.x;
        var dy = mouse.y - this.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < mouse.radius) {
          var force = (mouse.radius - dist) / mouse.radius;
          this.x -= dx * force * 0.02;
          this.y -= dy * force * 0.02;
        }
      }
    };
    Particle.prototype.draw = function () {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 212, 255, ' + this.opacity + ')';
      ctx.fill();
    };

    function initParticles() {
      var maxCount = isSmallScreen ? 12 : 64;
      var count = Math.min(maxCount, Math.max(isSmallScreen ? 6 : 10, Math.floor((viewW * viewH) / 22000)));
      particles = [];
      for (var i = 0; i < count; i++) particles.push(new Particle());
    }

    function connectParticles() {
      if (isSmallScreen) return;
      for (var i = 0; i < particles.length; i++) {
        for (var j = i + 1; j < particles.length; j++) {
          var dx = particles[i].x - particles[j].x;
          var dy = particles[i].y - particles[j].y;
          var dist2 = dx * dx + dy * dy;
          if (dist2 < 14400) {
            var dist = Math.sqrt(dist2);
            ctx.beginPath();
            ctx.strokeStyle = 'rgba(0, 212, 255, ' + (0.08 * (1 - dist / 120)) + ')';
            ctx.lineWidth = 0.5;
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.stroke();
          }
        }
      }
    }

    function drawParticles() {
      ctx.clearRect(0, 0, viewW, viewH);
      particles.forEach(function (p) { p.update(); p.draw(); });
      connectParticles();
    }

    function animateParticles(ts) {
      if (!particleRunning) return;
      particleRaf = requestAnimationFrame(animateParticles);
      if (ts - lastFrame < FRAME_INTERVAL) return;
      lastFrame = ts;
      drawParticles();
    }

    function startParticles() {
      if (particleRunning || reduceMotion || document.hidden) return;
      particleRunning = true;
      lastFrame = 0;
      particleRaf = requestAnimationFrame(animateParticles);
    }

    function stopParticles() {
      particleRunning = false;
      if (particleRaf) cancelAnimationFrame(particleRaf);
      particleRaf = null;
    }

    initParticles();
    if (reduceMotion) {
      drawParticles();
    } else {
      startParticles();
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopParticles();
      else startParticles();
    });
  }

  // ============ Navbar Scroll ============
  var navbar = document.getElementById('navbar');
  if (navbar) {
    var scrollTicking = false;
    function onScroll() {
      if (scrollTicking) return;
      scrollTicking = true;
      requestAnimationFrame(function () {
        if (window.scrollY > 50) navbar.classList.add('scrolled');
        else navbar.classList.remove('scrolled');
        scrollTicking = false;
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
})();
