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
  var wrapSection = document.getElementById('live-wrapup');
  var wrapText = document.getElementById('liveWrapupText');

  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // 列表用小图：images/live/xxx.jpg -> images/live/thumbs/xxx.jpg（原图留给点击后的高清预览）
  function thumbSrc(src) {
    return String(src || '').replace(/(^|\/)images\/live\//, '$1images/live/thumbs/');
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
        imgs.forEach(function (src, n) {
          html += '<button type="button" class="live-img-btn" data-src="' + esc(src) + '" data-thumb="' + esc(thumbSrc(src)) + '" aria-label="查看大图（第 ' + (n + 1) + ' 张）">';
          html += '<img class="live-lazy-img" data-src="' + esc(thumbSrc(src)) + '" decoding="async" alt="社团开放日现场照片">';
          html += '</button>';
        });
        html += '</div>';
      }
      html += '</div></article>';
    });
    timeline.innerHTML = html;
    setupLazyImages(timeline);
  }

  // ============ 滚动到附近才加载图片 ============
  var lazyObserver = null;
  function loadLazyImg(img) {
    if (img.getAttribute('data-loaded')) return;
    img.setAttribute('data-loaded', '1');
    img.src = img.getAttribute('data-src');
  }
  function setupLazyImages(root) {
    var imgs = root.querySelectorAll('img.live-lazy-img[data-src]');
    Array.prototype.forEach.call(imgs, function (img) {
      img.addEventListener('load', function () { img.classList.add('is-loaded'); }, { once: true });
      img.addEventListener('error', function () { img.classList.add('is-error'); }, { once: true });
    });
    if (!('IntersectionObserver' in window)) {
      Array.prototype.forEach.call(imgs, loadLazyImg);
      return;
    }
    if (!lazyObserver) {
      lazyObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            lazyObserver.unobserve(en.target);
            loadLazyImg(en.target);
          }
        });
      }, { rootMargin: '300px 0px 0px 0px', threshold: 0.01 });
    }
    Array.prototype.forEach.call(imgs, function (img) { lazyObserver.observe(img); });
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
      if (wrapSection) wrapSection.hidden = true;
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
    if (wrapSection) {
      wrapSection.hidden = !ended;
      if (ended && wrapText && data.wrapUp) wrapText.textContent = data.wrapUp;
    }
    if (feedSub) {
      var photoCount = groups.reduce(function (n, g) { return n + g.images.length; }, 0);
      feedSub.textContent = '共 ' + groups.length + ' 条' + (photoCount ? ' · ' + photoCount + ' 张照片' : '') + ' · 按上传时间倒序排列';
    }
  }

  if (timeline) {
    renderPosts();
    timeline.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.live-img-btn') : null;
      if (!btn) return;
      var all = Array.prototype.slice.call(timeline.querySelectorAll('.live-img-btn'));
      var i = all.indexOf(btn);
      if (i < 0) i = 0;
      openGalleryAt(all, i);
    });
  }
  updateState();

  // ============ 图片大图预览 ============
  var lightbox = document.getElementById('liveLightbox');
  var lightboxImg = document.getElementById('liveLightboxImg');
  var lightboxDl = document.getElementById('liveLightboxDl');
  var lightboxSave = document.getElementById('liveLightboxSave');
  var lightboxPrev = document.getElementById('liveLightboxPrev');
  var lightboxNext = document.getElementById('liveLightboxNext');
  var lightboxCount = document.getElementById('liveLightboxCount');
  var lightboxReq = 0;
  var currentFull = '';
  var fullLoaded = false;
  var gallery = [];
  var galleryIndex = -1;
  // 已加载过的 4K 原图缓存（同一张再切回来直接用原图，不再重新加载）
  var fullCache = {};
  var fullCacheOrder = [];
  var FULL_CACHE_LIMIT = 8;
  function cacheFull(src, img) {
    if (!src || !img) return;
    if (!fullCache[src]) fullCacheOrder.push(src);
    fullCache[src] = img;
    while (fullCacheOrder.length > FULL_CACHE_LIMIT) {
      var old = fullCacheOrder.shift();
      if (old !== src) delete fullCache[old];
    }
  }
  function fileNameOf(src) {
    var s = String(src || '').split('?')[0];
    return s.substring(s.lastIndexOf('/') + 1) || 'photo.jpg';
  }
  function setDlState(state) { // '' | 'loading' | 'done' | 'error'
    if (!lightboxDl) return;
    lightboxDl.classList.remove('is-loading', 'is-done', 'is-error');
    if (state) lightboxDl.classList.add('is-' + state);
    var label = lightboxDl.querySelector('.live-lightbox-dl-text');
    if (label) {
      label.textContent = state === 'loading' ? '正在加载原图…'
        : state === 'done' ? '原图已加载'
        : state === 'error' ? '原图加载失败，点此重试'
        : '查看原图';
    }
    if (lightboxDl) lightboxDl.setAttribute('title', state === 'done' ? '原图已加载，可放大查看或点「保存原图」保存' : '在灯箱中加载 4K 高清原图（不会自动下载）');
  }
  function updateNav() {
    var total = gallery.length;
    if (lightboxCount) lightboxCount.textContent = total ? (galleryIndex + 1) + ' / ' + total : '';
    if (lightboxPrev) {
      lightboxPrev.classList.toggle('is-disabled', galleryIndex <= 0);
      lightboxPrev.disabled = galleryIndex <= 0;
    }
    if (lightboxNext) {
      lightboxNext.classList.toggle('is-disabled', galleryIndex >= total - 1);
      lightboxNext.disabled = galleryIndex >= total - 1;
    }
  }
  function preloadNeighbors() {
    [galleryIndex - 1, galleryIndex + 1].forEach(function (i) {
      var b = gallery[i];
      if (!b) return;
      var t = b.getAttribute('data-thumb');
      if (t) { var im = new Image(); im.src = t; }
    });
  }
  function showGalleryIndex(i) {
    if (i < 0 || i >= gallery.length) return;
    galleryIndex = i;
    var btn = gallery[i];
    openLightbox(btn.getAttribute('data-src'), btn.getAttribute('data-thumb'));
    updateNav();
    preloadNeighbors();
  }
  function openGalleryAt(all, i) {
    gallery = all || [];
    if (!gallery.length) return;
    if (i < 0) i = 0;
    if (i >= gallery.length) i = gallery.length - 1;
    if (lightbox) lightbox.classList.toggle('single-image', gallery.length <= 1);
    showGalleryIndex(i);
  }
  // ============ 灯箱内缩放 / 拖动（双指捏合、双击、滚轮、放大后拖动查看） ============
  var zoom = { scale: 1, tx: 0, ty: 0 };
  var ZOOM_MIN = 1, ZOOM_MAX = 4;
  var gestureUntil = 0;
  function applyZoom(animate) {
    if (!lightboxImg) return;
    lightboxImg.classList.toggle('no-zoom-anim', !animate);
    if (zoom.scale <= 1.001) {
      zoom.scale = 1; zoom.tx = 0; zoom.ty = 0;
      lightboxImg.style.transform = '';
    } else {
      lightboxImg.style.transform = 'translate(' + zoom.tx + 'px,' + zoom.ty + 'px) scale(' + zoom.scale + ')';
    }
  }
  function resetZoom() {
    zoom.scale = 1; zoom.tx = 0; zoom.ty = 0;
    if (lightboxImg) {
      lightboxImg.classList.remove('no-zoom-anim');
      lightboxImg.style.transform = '';
    }
  }
  function clampZoom() {
    if (!lightboxImg) return;
    var iw = lightboxImg.clientWidth || 0;
    var ih = lightboxImg.clientHeight || 0;
    var cx = window.innerWidth / 2, cy = window.innerHeight / 2;
    var maxTx = Math.max(0, (iw * zoom.scale) / 2 - (cx - 10));
    var maxTy = Math.max(0, (ih * zoom.scale) / 2 - (cy - 10));
    zoom.tx = Math.max(-maxTx, Math.min(maxTx, zoom.tx));
    zoom.ty = Math.max(-maxTy, Math.min(maxTy, zoom.ty));
  }
  function zoomAt(newScale, clientX, clientY, animate) {
    if (!lightboxImg) return;
    newScale = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, newScale));
    var cx = window.innerWidth / 2, cy = window.innerHeight / 2;
    var px = (clientX == null ? cx : clientX) - cx;
    var py = (clientY == null ? cy : clientY) - cy;
    var ix = (px - zoom.tx) / zoom.scale;
    var iy = (py - zoom.ty) / zoom.scale;
    zoom.scale = newScale;
    zoom.tx = px - ix * newScale;
    zoom.ty = py - iy * newScale;
    clampZoom();
    applyZoom(animate !== false);
    gestureUntil = Date.now() + 350;
  }
  function toggleZoom(clientX, clientY) {
    if (zoom.scale > 1.05) {
      zoom.scale = 1; zoom.tx = 0; zoom.ty = 0;
      applyZoom(true);
    } else {
      zoomAt(2.4, clientX, clientY, true);
    }
    gestureUntil = Date.now() + 350;
  }
  function openLightbox(src, thumb) {
    if (!lightbox || !lightboxImg || !src) return;
    lightboxReq++;
    resetZoom();
    currentFull = src;
    var preview = thumb || src;
    // 之前已加载过这张的原图：直接展示原图并显示「原图已加载」，无需重新加载
    var cachedFull = fullCache[src];
    fullLoaded = !!cachedFull || preview === src;
    lightboxImg.src = cachedFull ? src : preview;
    if (lightboxSave) {
      lightboxSave.setAttribute('href', src);
      lightboxSave.setAttribute('download', fileNameOf(src));
    }
    setDlState(fullLoaded ? 'done' : '');
    lightbox.classList.add('open');
    // 打开时锁住背后页面，防止滑动/缩放穿透到网页
    document.documentElement.classList.add('live-lightbox-open');
  }
  function closeLightbox() {
    if (!lightbox) return;
    lightboxReq++;
    resetZoom();
    currentFull = '';
    fullLoaded = false;
    gallery = [];
    galleryIndex = -1;
    lightbox.classList.remove('open');
    document.documentElement.classList.remove('live-lightbox-open');
    setDlState('');
    if (lightboxImg) lightboxImg.removeAttribute('src');
  }
  if (lightboxDl) {
    // 点击「查看原图」：只把 4K 原图加载进灯箱显示，不触发下载（下载走「保存原图」）
    lightboxDl.addEventListener('click', function () {
      if (!currentFull || fullLoaded) return;
      var req = lightboxReq;
      var src = currentFull;
      fullLoaded = true;
      setDlState('loading');
      var full = new Image();
      full.onload = function () {
        cacheFull(src, full);
        if (req !== lightboxReq || !lightboxImg) return;
        lightboxImg.src = src;
        setDlState('done');
      };
      full.onerror = function () {
        if (req !== lightboxReq) return;
        fullLoaded = false;
        setDlState('error');
      };
      full.src = src;
    });
  }
  if (lightbox) {
    lightbox.addEventListener('click', function (e) {
      if (Date.now() < gestureUntil) return;
      if (e.target === lightbox || e.target.id === 'liveLightboxClose') closeLightbox();
    });
    if (lightboxPrev) {
      lightboxPrev.addEventListener('click', function (e) {
        e.stopPropagation();
        showGalleryIndex(galleryIndex - 1);
      });
    }
    if (lightboxNext) {
      lightboxNext.addEventListener('click', function (e) {
        e.stopPropagation();
        showGalleryIndex(galleryIndex + 1);
      });
    }
    function isControl(target) {
      return !!(target && target.closest && target.closest('a,button'));
    }
    function touchDist(t) {
      var dx = t[0].clientX - t[1].clientX;
      var dy = t[0].clientY - t[1].clientY;
      return Math.sqrt(dx * dx + dy * dy) || 1;
    }
    var gStartX = 0, gStartY = 0, gLastX = 0, gLastY = 0, gStartT = 0, gMode = '', gMoved = false;
    var pinching = false, pinchD = 1, pinchS = 1;
    var lastTapT = 0, lastTapX = 0, lastTapY = 0, lastTouchZoom = 0;
    // 双击（双触）放大 / 复原；放大状态下也能双击缩回
    function handleTap(x, y) {
      var now = Date.now();
      if (now - lastTapT < 320 && Math.abs(x - lastTapX) < 45 && Math.abs(y - lastTapY) < 45) {
        lastTapT = 0;
        lastTouchZoom = Date.now();
        toggleZoom(x, y);
      } else {
        lastTapT = now;
        lastTapX = x;
        lastTapY = y;
      }
    }

    // 触摸：单指左右滑切图；放大后单指拖动；双指捏合缩放；双击放大/复原
    lightbox.addEventListener('touchstart', function (e) {
      if (!e.touches || !e.touches.length) return;
      if (e.touches.length >= 2) {
        pinching = true;
        pinchD = touchDist(e.touches);
        pinchS = zoom.scale;
        gMode = '';
        return;
      }
      if (isControl(e.target)) { gMode = ''; return; }
      var t = e.touches[0];
      gStartX = gLastX = t.clientX;
      gStartY = gLastY = t.clientY;
      gStartT = Date.now();
      gMode = zoom.scale > 1.01 ? 'pan' : 'swipe';
      gMoved = false;
    }, { passive: true });
    lightbox.addEventListener('touchmove', function (e) {
      if (!e.touches || !e.touches.length) return;
      if (e.touches.length >= 2) {
        e.preventDefault();
        if (!pinching) {
          pinching = true;
          pinchD = touchDist(e.touches);
          pinchS = zoom.scale;
          gMode = '';
        }
        var d = touchDist(e.touches);
        var mx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
        var my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        zoomAt(pinchS * (d / pinchD), mx, my, false);
        return;
      }
      if (pinching) { e.preventDefault(); return; }
      if (gMode === 'pan' && zoom.scale > 1.01) {
        e.preventDefault();
        var t = e.touches[0];
        zoom.tx += t.clientX - gLastX;
        zoom.ty += t.clientY - gLastY;
        gLastX = t.clientX;
        gLastY = t.clientY;
        gMoved = true;
        clampZoom();
        applyZoom(false);
        gestureUntil = Date.now() + 350;
      }
    }, { passive: false });
    lightbox.addEventListener('touchend', function (e) {
      if (e.touches && e.touches.length === 1) {
        // 双指松开一指：转为单指拖动
        pinching = false;
        if (zoom.scale > 1.01) {
          gMode = 'pan';
          gLastX = e.touches[0].clientX;
          gLastY = e.touches[0].clientY;
        } else {
          gMode = '';
        }
        return;
      }
      if (e.touches && e.touches.length >= 2) return;
      if (pinching) {
        pinching = false;
        gMode = '';
        if (zoom.scale <= 1.04) resetZoom();
        else { clampZoom(); applyZoom(true); }
        gestureUntil = Date.now() + 350;
        return;
      }
      var ct = e.changedTouches && e.changedTouches.length ? e.changedTouches[0] : null;
      if (gMode === 'pan') {
        var wasMoved = gMoved;
        gMode = '';
        if (zoom.scale <= 1.04) resetZoom();
        gestureUntil = Date.now() + 350;
        // 放大状态下原地双击：复原
        if (!wasMoved && ct && Date.now() - gStartT <= 320 &&
            Math.abs(ct.clientX - gStartX) < 14 && Math.abs(ct.clientY - gStartY) < 14) {
          handleTap(ct.clientX, ct.clientY);
        }
        return;
      }
      if (gMode !== 'swipe' || !ct) { gMode = ''; return; }
      var dx = ct.clientX - gStartX;
      var dy = ct.clientY - gStartY;
      var dt = Date.now() - gStartT;
      gMode = '';
      if (dt <= 900 && Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        if (dx < 0) showGalleryIndex(galleryIndex + 1);
        else showGalleryIndex(galleryIndex - 1);
        return;
      }
      if (Math.abs(dx) < 14 && Math.abs(dy) < 14) handleTap(ct.clientX, ct.clientY);
    }, { passive: true });
    lightbox.addEventListener('touchcancel', function () { pinching = false; gMode = ''; }, { passive: true });

    // 桌面端：滚轮缩放、双击缩放、放大后鼠标拖动
    lightbox.addEventListener('wheel', function (e) {
      if (!lightbox.classList.contains('open')) return;
      if (isControl(e.target)) return;
      e.preventDefault();
      var factor = Math.exp(-e.deltaY * 0.0015);
      zoomAt(zoom.scale * factor, e.clientX, e.clientY, false);
    }, { passive: false });
    var dragging = false, dragX = 0, dragY = 0;
    if (lightboxImg) {
      lightboxImg.addEventListener('mousedown', function (e) {
        if (zoom.scale <= 1.01) return;
        e.preventDefault();
        dragging = true;
        dragX = e.clientX; dragY = e.clientY;
      });
    }
    window.addEventListener('mousemove', function (e) {
      if (!dragging) return;
      zoom.tx += e.clientX - dragX;
      zoom.ty += e.clientY - dragY;
      dragX = e.clientX; dragY = e.clientY;
      clampZoom();
      applyZoom(false);
      gestureUntil = Date.now() + 200;
    });
    window.addEventListener('mouseup', function () { dragging = false; });

    // 灯箱内双击不触发浏览器缩放；桌面双击图片放大 / 复原
    lightbox.addEventListener('dblclick', function (e) {
      e.preventDefault();
      if (Date.now() - lastTouchZoom < 800) return;
      if (e.target === lightboxImg) toggleZoom(e.clientX, e.clientY);
    });
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (evt) {
      lightbox.addEventListener(evt, function (e) { e.preventDefault(); }, { passive: false });
    });
  }
  document.addEventListener('keydown', function (e) {
    if (!lightbox || !lightbox.classList.contains('open')) return;
    if (e.key === 'Escape') closeLightbox();
    else if (e.key === 'ArrowLeft') showGalleryIndex(galleryIndex - 1);
    else if (e.key === 'ArrowRight') showGalleryIndex(galleryIndex + 1);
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
