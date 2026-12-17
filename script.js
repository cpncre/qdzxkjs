(function() {
  'use strict';

  // ============ Image Load Detection ============
  document.querySelectorAll('.image-box img, .card-image img, .member-avatar img').forEach(img => {
    const parent = img.parentElement;
    const onLoad = () => { parent.classList.add('has-image'); };
    if (img.complete && img.naturalWidth > 0) {
      onLoad();
    } else {
      img.addEventListener('load', onLoad, { once: true });
    }
  });

  // ============ Particles Background（性能优化版：低帧率 + 减量 + 后台暂停） ============
  const canvas = document.getElementById('particles');
  const ctx = canvas.getContext('2d');
  let particles = [];
  let mouse = { x: null, y: null, radius: 150 };
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isSmallScreen = window.matchMedia('(max-width: 768px), (pointer: coarse)').matches;
  const isLowPowerDevice = isSmallScreen || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  const FRAME_INTERVAL = isLowPowerDevice ? 160 : 33; // 低配/手机约 6fps，桌面约 30fps，肉眼仍有轻微流动感
  const PARTICLE_SCALE = isSmallScreen ? 0.5 : 0.7; // 手机画布再降分辨率，像素量减半，进一步减轻 GPU 压力
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let particleRaf = null;
  let particleRunning = false;
  let lastFrame = 0;

  function resizeCanvas() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.max(1, Math.round(viewW * PARTICLE_SCALE));
    canvas.height = Math.max(1, Math.round(viewH * PARTICLE_SCALE));
    ctx.setTransform(PARTICLE_SCALE, 0, 0, PARTICLE_SCALE, 0, 0);
  }

  resizeCanvas();
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeCanvas();
      initParticles();
      if (!particleRunning && !reduceMotion) startParticles();
    }, 150);
  });

  canvas.addEventListener('mousemove', (e) => {
    mouse.x = e.x;
    mouse.y = e.y;
  });

  canvas.addEventListener('mouseleave', () => {
    mouse.x = null;
    mouse.y = null;
  });

  class Particle {
    constructor() {
      this.x = Math.random() * viewW;
      this.y = Math.random() * viewH;
      this.size = Math.random() * 2 + 0.5;
      this.speedX = (Math.random() - 0.5) * 0.5;
      this.speedY = (Math.random() - 0.5) * 0.5;
      this.opacity = Math.random() * 0.5 + 0.2;
    }
    update() {
      this.x += this.speedX;
      this.y += this.speedY;
      if (this.x < 0 || this.x > viewW) this.speedX *= -1;
      if (this.y < 0 || this.y > viewH) this.speedY *= -1;

      if (mouse.x !== null && mouse.y !== null) {
        const dx = mouse.x - this.x;
        const dy = mouse.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < mouse.radius) {
          const force = (mouse.radius - dist) / mouse.radius;
          this.x -= dx * force * 0.02;
          this.y -= dy * force * 0.02;
        }
      }
    }
    draw() {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0, 212, 255, ${this.opacity})`;
      ctx.fill();
    }
  }

  function initParticles() {
    // 粒子数量按屏幕大小收缩，小屏最多 24 颗，桌面最多 64 颗
    const maxCount = isSmallScreen ? 12 : 64;
    const count = Math.min(maxCount, Math.max(isSmallScreen ? 6 : 10, Math.floor((viewW * viewH) / 22000)));
    particles = [];
    for (let i = 0; i < count; i++) {
      particles.push(new Particle());
    }
  }

  function connectParticles() {
    if (isSmallScreen) return; // 手机端不画粒子连线，省掉大量描边开销
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist2 = dx * dx + dy * dy;
        if (dist2 < 14400) {
          const dist = Math.sqrt(dist2);
          ctx.beginPath();
          ctx.strokeStyle = `rgba(0, 212, 255, ${0.08 * (1 - dist / 120)})`;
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
    particles.forEach(p => {
      p.update();
      p.draw();
    });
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
    // 用户开启「减少动态效果」时只画一帧静态背景
    drawParticles();
  } else {
    startParticles();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopParticles();
    } else {
      startParticles();
    }
  });

  // ============ Navbar Scroll（rAF 节流） ============
  const navbar = document.getElementById('navbar');
  let scrollTicking = false;
  window.addEventListener('scroll', () => {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(() => {
      if (window.scrollY > 50) {
        navbar.classList.add('scrolled');
      } else {
        navbar.classList.remove('scrolled');
      }
      updateActiveNav();
      scrollTicking = false;
    });
  }, { passive: true });

  // ============ Mobile Menu ============
  const navToggle = document.getElementById('navToggle');
  const navMenu = document.querySelector('.nav-menu');
  navToggle.addEventListener('click', () => {
    navMenu.classList.toggle('active');
  });
  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', () => {
      navMenu.classList.remove('active');
    });
  });
  window.addEventListener('scroll', () => {
    if (window.scrollY > 50) {
      navMenu.classList.remove('active');
    }
  }, { passive: true });

  // ============ Active Nav Link ============
  function updateActiveNav() {
    const sections = document.querySelectorAll('section[id]');
    const scrollY = window.scrollY + 200;
    sections.forEach(section => {
      const top = section.offsetTop;
      const height = section.offsetHeight;
      const id = section.getAttribute('id');
      const link = document.querySelector(`.nav-link[href="#${id}"]`);
      if (link) {
        if (scrollY >= top && scrollY < top + height) {
          document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
          link.classList.add('active');
        }
      }
    });
  }

  // ============ Counter Animation ============
  function animateCounters() {
    const counters = document.querySelectorAll('.stat-number');
    counters.forEach(counter => {
      const target = parseInt(counter.getAttribute('data-target'));
      const duration = 2000;
      const step = target / (duration / 16);
      let current = 0;
      const update = () => {
        current += step;
        if (current < target) {
          counter.textContent = Math.floor(current);
          requestAnimationFrame(update);
        } else {
          counter.textContent = target + '+';
        }
      };
      update();
    });
  }

  const statsSection = document.querySelector('.hero-stats');
  if (statsSection) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          animateCounters();
          observer.disconnect();
        }
      });
    }, { threshold: 0.5 });
    observer.observe(statsSection);
  }

  // ============ Scroll Reveal ============
  const revealElements = document.querySelectorAll('.activity-card, .member-card');

  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const delay = parseInt(entry.target.getAttribute('data-delay')) || 0;
        setTimeout(() => {
          entry.target.classList.add('visible');
        }, delay);
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });

  revealElements.forEach(el => revealObserver.observe(el));

  // ============ Smooth Scroll for Anchor ============
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
      const href = this.getAttribute('href');
      if (href === '#') return;
      const target = document.querySelector(href);
      if (target) {
        e.preventDefault();
        const offset = 70;
        const top = target.offsetTop - offset;
        window.scrollTo({ top, behavior: 'smooth' });
      }
    });
  });

  // ============ QR Code Modal ============
  const qrModal = document.getElementById('qrModal');
  const qrClose = document.getElementById('qrClose');
  const signupBtn = document.getElementById('signupBtn');
  const qrTitle = document.getElementById('qrTitle');
  const qrRowWechat = document.getElementById('qrRowWechat');
  const qrRowQq = document.getElementById('qrRowQq');
  const qrEmailBox = document.getElementById('qrEmailBox');

  function openQrModal(mode) {
    qrRowWechat.style.display = 'none';
    qrRowQq.style.display = 'none';
    qrEmailBox.style.display = 'none';

    if (mode === 'all') {
      qrTitle.textContent = '加入我们';
      qrRowWechat.style.display = 'flex';
      qrRowQq.style.display = 'flex';
      qrEmailBox.style.display = 'block';
    } else if (mode === 'wechat') {
      qrTitle.textContent = '微信二维码';
      qrRowWechat.style.display = 'flex';
    } else if (mode === 'qq') {
      qrTitle.textContent = 'QQ二维码';
      qrRowQq.style.display = 'flex';
    }
    qrModal.classList.add('active');
  }

  if (signupBtn) signupBtn.addEventListener('click', (e) => { e.preventDefault(); openQrModal('all'); });
  document.querySelectorAll('.social-link').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      openQrModal(link.classList.contains('wechat-btn') ? 'wechat' : 'qq');
    });
  });

  if (qrClose) qrClose.addEventListener('click', () => qrModal.classList.remove('active'));
  if (qrModal) qrModal.querySelector('.qr-modal-backdrop').addEventListener('click', () => qrModal.classList.remove('active'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && qrModal) qrModal.classList.remove('active');
  });

  // ============ Group Member Photo Modal ============
  const memberModal = document.getElementById('memberModal');
  const memberClose = document.getElementById('memberClose');
  const memberPhoto = document.getElementById('memberPhoto');
  const memberName = document.getElementById('memberName');
  const memberEmpty = document.getElementById('memberEmpty');
  const memberPhotoWrap = document.querySelector('.member-photo-wrap');

  function openMemberModal(index, name) {
    memberName.textContent = name;
    const photoUrl = 'images/member-group-' + index + '.jpg';
    memberPhotoWrap.classList.remove('has-photo');
    memberPhoto.src = photoUrl;
    memberPhoto.onload = () => {
      memberPhotoWrap.classList.add('has-photo');
    };
    memberPhoto.onerror = () => {
      memberPhotoWrap.classList.remove('has-photo');
    };
    memberModal.classList.add('active');
  }

  // 社团成员照片暂时屏蔽：点击成员卡不再弹出照片弹窗
  const MEMBER_PHOTO_ENABLED = false;
  if (MEMBER_PHOTO_ENABLED) {
    document.querySelectorAll('.group-member-card').forEach(card => {
      card.addEventListener('click', () => {
        const idx = card.getAttribute('data-index');
        const name = card.getAttribute('data-name');
        openMemberModal(idx, name);
      });
    });
  }

  if (memberClose) memberClose.addEventListener('click', () => memberModal.classList.remove('active'));
  if (memberModal) memberModal.querySelector('.member-modal-backdrop').addEventListener('click', () => memberModal.classList.remove('active'));
  // ============ AI 助手 林智浩 ============
  const aiAssistantBtn = document.getElementById('aiAssistantBtn');
  const aiChatPanel = document.getElementById('aiChatPanel');

  if (aiAssistantBtn && aiChatPanel) {
    const aiChatClose = document.getElementById('aiChatClose');
    const aiChatMessages = document.getElementById('aiChatMessages');
    const aiChatForm = document.getElementById('aiChatForm');
    const aiChatInput = document.getElementById('aiChatInput');
    const aiChatSend = document.getElementById('aiChatSend');
    const aiQuickChips = document.getElementById('aiQuickChips');

    const BOT_ICON = '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="4.2" y="7.2" width="15.6" height="11.6" rx="4" stroke="currentColor" stroke-width="1.7"/><path d="M12 4.2V7.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="12" cy="3.4" r="1.4" fill="currentColor"/><circle cx="9.1" cy="12.6" r="1.5" fill="currentColor"/><circle cx="14.9" cy="12.6" r="1.5" fill="currentColor"/><path d="M9.4 15.8C10.2 16.6 11 16.9 12 16.9C13 16.9 13.8 16.6 14.6 15.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';

    const AI_WELCOME = '哈喽～我是林智浩，钱东中学科技社的 AI 小助手🤖\n怎么加入、活动时间、设备、社团成员、比赛获奖……有想问的直接说，用大白话就行～';

    const AI_GREETINGS = [
      '哈喽～我是林智浩，科技社的 AI 小助手！想问什么直接说就行～',
      '在的在的～我是林智浩，有什么想了解的尽管问！',
      '你好呀～我是林智浩，关于科技社的事都可以问我哦～'
    ];
    const AI_THANKS = [
      '不客气～ 还有想问的随时来找我！',
      '小事～ 能帮上忙就好，还有问题尽管问！'
    ];
    const AI_BYES = [
      '拜拜～ 有空来高二楼综合实践活动室玩呀！',
      '好嘞，下次见～ 想了解了随时来问我！'
    ];
    const AI_FALLBACK = '这个问题有点超纲了，林智浩我暂时答不上来😅\n你可以发邮件到 qq13413406981@outlook.com 问社长，或者换个问法问我——比如「怎么加入」「活动时间」「有什么设备」「社长是谁」「拿过哪些奖」。';

    const AI_TROLL_RULES = [
      {
        re: /扎啤/,
        replies: [
          '你才是扎啤～'
        ]
      },
      {
        re: /(水不水|很水|多水|水社团|垃圾社团|垃圾|废物|混日子|烂社团|没意思|骗人的)/,
        replies: [
          '水不水？我们社团还真不水——比赛能拿奖、设备管够、想学什么都可以。倒是来了不认真学，再好的社团也带不动你～',
          '这些问题不需要你去想，社长会考虑。社团水不水，你自己来高二楼综合实践活动室看一圈就知道了～'
        ]
      },
      {
        re: /(白嫖|白拿|拿走|顺走|免费拿|蹭设备|空手套白狼)/,
        replies: [
          '这些问题不需要你去想，社长会考虑。设备是给认真学的人用的，想空手套白狼可不行～',
          '这些问题不需要你去想，社长会考虑。想玩设备就正经来学，社团不收你钱，但也不是让人白拿的哈～'
        ]
      },
      {
        re: /(有工资|发工资|有钱拿|有钱吗|赚钱吗|能赚钱|有学分|加学分|加分吗|有补贴|进自己口袋|进谁口袋|贪污)/,
        replies: [
          '这些问题不需要你去想，社长会考虑。社团不收社团费，但也不发工资哈～',
          '这些问题不需要你去想，社长会考虑。想赚钱的话，外面的兼职可能更直接😉'
        ]
      },
      {
        re: /(有什么用|有啥用|能当饭吃|能找工作|包找工作|有前途吗|有出路吗|能干嘛用)/,
        replies: [
          '这些问题不需要你去想，社长会考虑。先把手上的本事学扎实，出路自然不会差～',
          '这些问题不需要你去想，社长会考虑。学的东西有没有用，得看你学没学进去～'
        ]
      },
      {
        re: /(内定|黑幕|走后门|关系户|暗箱|靠关系|有内幕)/,
        replies: [
          '这些问题不需要你去想，社长会考虑。要不你先来面个试，看看是不是靠实力进的～'
        ]
      },
      {
        re: /(取代人类|取代你|抢饭碗|会取代|取代我们|ai.*取代|人工智能.*取代)/,
        replies: [
          '这些问题不需要你去想，社长会考虑。我就是社里的一个小助手，取代不了谁，也抢不了你饭碗～'
        ]
      },
      {
        re: /(你懂什么|你算老几|你不就是个|不就是个机器人|不就是个ai|别装了|吹牛|骗人|不靠谱|谁信|假的吧|你行你上)/,
        replies: [
          '这些问题不需要你去想，社长会考虑。信不信由你，反正社团就在高二楼综合实践活动室～',
          '这些问题不需要你去想，社长会考虑。你要是有疑问，欢迎直接来活动室眼见为实～'
        ]
      },
      {
        re: /(社长|副社长|部长).*(女朋友|男朋友|对象|帅吗|漂亮吗|好看吗|几岁|多大|结婚|喜欢谁|单身)/,
        replies: [
          '这些问题不需要你去想，社长会考虑。社长的私人问题就别八卦啦，想认识就正经来社团～'
        ]
      },
      {
        re: /(你是男是女|你是男的女的|有女朋友|有男朋友|你几岁|你多大|你结婚|你会生气吗|你喜欢什么|你有对象吗)/,
        replies: [
          '这些问题不需要你去想，社长会考虑。我只是个 AI 小助手，专心回答科技社的问题，不吃这套哈～'
        ]
      },
      {
        re: /(滚|闭嘴|傻逼|脑残|白痴|神经病|有病|去死|别烦|垃圾ai|智障)/,
        replies: [
          '这些问题不需要你去想，社长会考虑。好好说话，我还能多帮你几句～'
        ]
      }
    ];
    const AI_TROLL_DEFAULT = '这些问题不需要你去想，社长会考虑。社团的事有社长操心，你先把自己的学习搞好～';

    const AI_KB = [
      {
        id: 'identity',
        keywords: ['你是谁', '你叫什么', '你的名字', '你叫啥', '你是什么', '林智浩是谁'],
        patterns: ['你是谁', '你叫什么', '你叫什么名字', '你的名字是什么', '你叫啥', '你是ai吗', '你是机器人吗', '你是人工智能吗', '你是什么', '介绍一下你自己', '自我介绍', '你谁', '你是什么东西', '你是干嘛的', '你是干什么的', '你是人吗', '你是真人吗', '你有名字吗', '介绍下自己', '介绍下你自己', '说说你自己', '林智浩是谁', '林智浩是什么', '林智浩'],
        answers: ['我叫林智浩，是钱东中学科技社的 AI 小助手～ 关于科技社的大大小小问题——怎么加入、活动时间、设备、成员、比赛获奖这些，都可以问我！\n（至于名字嘛，我是高二四班的一位帅哥，我是自愿想上来的😎）']
      },
      {
        id: 'name_origin',
        keywords: ['名字由来', '名字的由来', '名字来源', '名字的来源', '名字来历', '名字的来历', '名字来由', '名字的来由', '名字起源', '名字含义', '名字的意思', '为什么叫林智浩', '为什么叫这个名字', '为啥叫林智浩', '怎么叫林智浩', '名字怎么来的', '名字是谁起的', '谁起的名字', '谁取的名字', '谁给你起的名字', '为什么是你', '你是自愿的吗', '你是自愿的吧', '自愿的'],
        patterns: ['为什么叫林智浩', '为什么你叫林智浩', '你为什么叫林智浩', '名字由来', '名字的由来', '名字的由来是什么', '名字由来是什么', '名字怎么来的', '你的名字怎么来的', '你名字怎么来的', '为什么叫林智浩啊', '为什么叫这个名字', '你为什么叫这个名字', '谁给你起的名字', '谁起的名字', '名字是谁起的', '名字谁取的', '谁取的名字', '这名字谁取的', '你为什么叫林智浩呢', '为什么是你', '你怎么叫林智浩', '你为啥叫林智浩', '为啥叫林智浩', '名字的来历', '名字来历', '名字的来源', '名字来源', '名字的含义', '名字什么意思', '名字是什么意思', '名字有什么含义', '名字有什么由来', '你名字的来历', '你名字的由来', '你名字的来由', '你名字从哪来', '名字怎么取的', '名字谁起的', '谁起的这名字', '你是自愿的吗', '你是自愿来的吗', '你是自愿的吧'],
        answers: [
          '我是高二四班的一位帅哥，我是自愿想上来的～\n科技社有什么不懂的，问我就行！',
          '问名字由来呀～ 我嘛，是高二四班的一位帅哥，自愿想上来的😎 社团的事有啥想知道的，尽管问我！',
          '这名字的由来其实很简单：我是高二四班的一位帅哥，我是自愿想上来的～ 还有什么想了解的，直接问我就好！'
        ]
      },
      {
        id: 'see_real',
        keywords: ['真实人物', '真人', '本人', '真面目', '真身', '长什么样', '长啥样', '你的照片', '你照片', '露脸', '见你', '见到你', '面基', '线下', '哪个班', '几班', '高二几班', '能来找你', '去找你', '看看真人', '看到你'],
        patterns: ['我想看到你的真实人物', '想看到你的真实人物', '看到你的真实人物', '你的真实人物', '真实人物', '你是真人吗', '你是真人吗？', '你真人长什么样', '你长什么样', '你长什么样子', '你长啥样', '能见到你吗', '我能见到你吗', '可以见到你吗', '能见到真人吗', '能见到你真人吗', '有你的照片吗', '给我看看你的照片', '你本人长什么样', '你本人呢', '你人在哪', '你人在哪里', '你在哪个班', '你在几班', '你在高二几班', '可以来找你吗', '我能来找你吗', '能去找你吗', '可以去找你吗', '怎么找你', '去哪找你', '线下见你', '可以面基吗', '能不能面基', '想见你', '想看看你真人', '我想见你真人', '社长在哪个班', '社长在几班', '社长他们几班', '想见社长真人'],
        answers: ['社长他们在高二 1 班，我在高二 4 班，可以来找我啊～']
      },
      {
        id: 'ability',
        keywords: ['能做什么', '会什么', '有什么功能', '能干嘛', '能帮我什么'],
        patterns: ['你能做什么', '你能干嘛', '你能干什么', '你会什么', '你可以做什么', '你能帮我什么', '能问什么', '可以问什么', '你能回答什么', '有什么功能', '怎么用你', '你能回答哪些问题', '你可以回答什么', '你知道什么', '能问你吗', '可以问你吗', '能问问题吗'],
        answers: ['我可以帮你解答这些：\n· 加入与招新：怎么报名、面试、零基础能不能来、收不收费\n· 社团介绍：成立时间、成员、部门、特色\n· 活动相关：活动时间、地点、平时都做什么\n· 技术学习：编程、机器人、无人机、AI、STM32\n· 成员与获奖、联系方式等等\n直接问我，用大白话就行～']
      },
      {
        id: 'join',
        keywords: ['加入', '入社', '进社', '报名', '招新', '招人', '纳新', '收人', '进科技社', '进社团', '加入你们', '加入科技社', '加入社团'],
        patterns: ['加入', '入社', '报名', '招新', '怎么加入', '如何加入', '我想加入', '我要加入', '我想进', '怎么进', '加入方式', '报名方式', '怎么报名', '我要报名', '能加入吗', '可以加入吗', '还能加入吗', '现在还能进吗', '现在还能报名吗', '现在可以报名吗', '还招人吗', '招新吗', '招新时间', '入社流程', '加入流程', '怎么入社', '报名流程', '怎么进科技社', '怎么加入你们', '怎么才能加入', '怎样才能加入', '我想加入科技社', '我想进科技社', '我能加入吗', '容易进吗', '容易进', '好进吗', '好不好进', '难进吗', '容易进去吗', '进得去吗', '容不容易进', '好进不', '容易加入吗', '好加入吗', '加社团容易吗', '进社团容易吗', '加入容易吗', '进社团难吗', '加社团难吗', '入社难吗', '难进不难进', '进得去不', '能进去吗'],
        answers: ['想加入我们超简单～ 流程就三步：扫码报名 → 面试交流 → 正式入社。\n我们主要面向高一、高二，随时都可以报名、随时约面试，不设固定招新周；零基础完全可以来，有一点基础更好，最看重的是上进、虚心、好学。\n点击页面上的「加入我们」就能看到微信/QQ 二维码，也可以发邮件到 qq13413406981@outlook.com 找社长～']
      },
      {
        id: 'interview',
        keywords: ['面试', '面谈', '面试内容', '面试难', '面试流程'],
        patterns: ['面试', '面试考什么', '面试难吗', '面试难不难', '面试内容是什么', '面试问什么', '面试聊什么', '面试要准备什么', '面试怎么面', '面试流程', '要面试吗', '需要面试吗', '怎么面试', '面试是干嘛的', '面试严吗', '加入要面试吗', '进社要面试吗', '面试是什么'],
        answers: ['面试不用紧张～就是轻松聊聊天：聊聊你对科技社的了解、对科技这方面的兴趣和了解，不是考试，不用背题。\n只要你上进、虚心、好学，零基础也完全没问题。面试通过后，社长会把你拉进社团微信群～']
      },
      {
        id: 'zero_base',
        keywords: ['零基础', '没基础', '没有基础', '新手', '小白', '不会编程', '什么都不会', '没学过', '没经验', '初学者', '菜鸟', '不会技术'],
        patterns: ['零基础', '零基础可以吗', '零基础能进吗', '我零基础', '没有基础可以吗', '什么都不会能进吗', '什么都不会', '不会编程能进吗', '不会编程可以吗', '新手可以吗', '小白能来吗', '没有经验可以吗', '没学过编程能进吗', '零基础能学吗', '零基础学得会吗', '零基础可以加入吗', '我什么都不会', '我不会编程', '什么都不会可以吗', '没有基础能进吗', '需要会编程吗', '要会编程吗', '要懂电脑吗', '一点基础都没有', '基础很差', '基础都没有'],
        answers: ['当然可以！零基础完全可以进，我们很多同学也是从零开始的～ 有一点点基础当然更好，但不是门槛。\n我们更看重的是你上不上进、虚不虚心、好不好学。进来了大家会带着你一起学：无人机基础入门进去就能上手，机器人也是从搭建、认识配件开始～']
      },
      {
        id: 'requirement',
        keywords: ['要求', '条件', '门槛', '标准', '看重', '招人标准', '需要什么'],
        patterns: ['要求', '有什么要求', '加入有什么要求', '招人标准', '招新标准', '需要什么条件', '有什么条件', '有什么门槛', '门槛高吗', '看重什么', '看重什么样的人', '要什么样的人', '我符合吗', '成绩不好能进吗', '成绩差能进吗', '需要什么基础', '要会什么', '不会技术能进吗'],
        answers: ['我们招人最看重三点：上进、虚心、好学～ 不看你现在会多少技术，也不卡成绩。\n只要你愿意学、肯动手、愿意听别人的建议，就可以来试试。有一点基础是加分项，但没有也不影响，进来慢慢学就行～']
      },
      {
        id: 'fee',
        keywords: ['社团费', '会费', '收费', '交钱', '要钱', '费用', '多少钱', '报名费', '学费', '押金', '免费', '贵不贵', '价格'],
        patterns: ['收费', '社团费', '多少钱', '要交钱吗', '要收费吗', '社团费多少', '收不收社团费', '要不要交钱', '有费用吗', '加入要钱吗', '要交学费吗', '收钱吗', '免费吗', '要押金吗', '培训费', '报名要交钱吗', '加入要交钱吗', '要钱吗', '贵吗', '贵不贵', '费用是多少'],
        answers: ['社团本身不收社团费，学校也不征收～\n不过提前说清楚：如果参加国赛这类外部比赛，涉及培训机构的费用是需要自己承担的。日常社团活动不用交钱，设备也是学校提供的，放心～']
      },
      {
        id: 'device',
        keywords: ['设备', '器材', '电脑', '开发板', '套件', '买设备', '自己买', '自带', '带电脑', '要准备', '准备什么'],
        patterns: ['设备', '有什么设备', '设备有哪些', '要自己买设备吗', '设备要自己买吗', '需要自带设备吗', '需要带电脑吗', '要带电脑吗', '社团有什么设备', '学校有设备吗', '有无人机吗', '有机器人套件吗', '有电脑吗', '要准备什么', '要带什么', '需要带什么', 'stm32要自己买吗', '开发板要自己买吗', '要买开发板吗', '需要自己买吗', '要自己买吗', '设备谁提供', '器材有哪些', '要买什么东西', '要自己准备吗', '机器人套件是学校提供吗', '套件要自己买吗'],
        answers: ['设备这块很省心～ 无人机、机器人套件、电脑这些都是学校提供的，不用自己掏钱买。\n不过像 STM32 开发板这类，一般看个人爱好自己准备；如果你想深入学，社团里会有人陪你一起学、一起做。两位社长就用 STM32 开发板做过一个超声波测距仪，还在嘉立创 EDA 上自己画了电路板呢～']
      },
      {
        id: 'about',
        keywords: ['关于你们', '关于社团', '什么社团', '干什么的', '做什么的', '是干嘛的', '社团介绍', '介绍社团', '社团简介', '怎样的社团', '什么类型', '哪种社团', '主要搞什么'],
        patterns: ['介绍一下科技社', '介绍一下你们社团', '介绍一下社团', '介绍一下咱社团', '介绍一下咱们社团', '介绍下社团', '科技社是干嘛的', '社团是干嘛的', '社团是做什么的', '你们社团是干嘛的', '你们是干什么的', '这是一个什么社团', '关于科技社', '关于你们社团', '关于社团', '你们是做什么的', '科技社怎么样', '社团怎么样', '社团好不好', '你们社团怎么样', '科技社是什么', '社团是什么', '氛围怎么样', '气氛怎么样', '社团氛围怎么样', '是怎么样的', '是怎样的', '是怎么样的社团', '是怎样的社团', '是什么样的社团', '是个怎样的社团', '是个什么样的社团', '是个怎样的存在', '什么样的存在', '怎么样的存在', '社团是哪种', '科技社是哪种', '社团属于什么', '属于什么类型', '属于哪类', '社团主要搞什么', '社团主要做什么', '社团主打什么', '社团好玩吗', '社团有意思吗', '科技社好玩吗', '科技社有意思吗', '社团值不值得去', '值不值得加入', '社团靠谱吗', '社团牛吗', '社团厉害吗', '社团强吗', '社团是干什么的', '社团是啥', '科技社是啥', '什么是科技社', '科技社是什么社团', '科技社是个什么社团', '社团是个什么社团', '你们社团是什么社团', '咱社团怎么样', '咱们社团怎么样', '咱们社团是个怎样的存在'],
        answers: ['钱东中学科技社是一个爱折腾、爱创造的科技社团～ 主要玩这几个方向：编程开发（Python / Web / App）、机器人（Arduino / STM32、智能车、机械臂）、无人机，还有 AI 人工智能。\n社团从 2020 年左右办到现在，整体氛围很开放，想学什么都可以，特别鼓励大家学一些有创新性的东西。不管零基础还是有点底子，只要你上进、虚心、好学，都欢迎来～']
      },
      {
        id: 'history',
        keywords: ['成立', '建社', '创办', '历史', '几年了', '多久了', '哪年'],
        patterns: ['成立多久', '成立多久了', '什么时候成立的', '哪一年成立', '哪年成立', '建社几年', '成立几年', '几年了', '社团历史', '有多少年历史', '成立时间', '什么时候创办', '哪年创办', '历史多久'],
        answers: ['科技社大概是在 2020 年成立的，到现在有 6 年左右啦～（成立时间其实没有特别精确的纪录，可能还要更早一点。）\n目前页面上的 80 位成员、50 个项目、50 次获奖都是累计下来的大概数据，不是精确统计哈。']
      },
      {
        id: 'members_list',
        keywords: ['多少人', '成员', '社员', '几个人', '名单', '成员名单', '有哪些人', '都有谁', '哪些成员'],
        patterns: ['成员', '有多少人', '有多少成员', '有几个成员', '成员有哪些', '社团成员名单', '成员名单', '有哪些成员', '都有谁', '社员有哪些', '成员都是谁', '社团有几个人', '社团有哪些人', '有哪些社员', '成员有谁', '社团成员有哪些', '成员介绍', '社团里都是些什么人', '都是些什么人'],
        answers: ['页面统计的成员累计大概有 80 人（累计数据），目前展示的是这些：\n· 社长 罗俊淋，副社长 江俊锐，技术部部长也是他们两位；\n· 社团成员：钟汉杰、吴涵欣、林佳琪、吴凌志、黄家仪、吴佳翼、吴奕纯、吴志豪、林彦洽、吴恩泽。\n在「社团成员」区域点每位成员还能看照片～']
      },
      {
        id: 'president',
        keywords: ['社长', '副社长', '负责人', '会长', '部长', '罗俊淋', '江俊锐', '老大'],
        patterns: ['社长', '副社长', '社长是谁', '谁是社长', '副社长是谁', '谁是副社长', '负责人是谁', '技术部部长是谁', '技术部长是谁', '部长是谁', '社长叫什么', '社长哪个', '你们社长', '谁是负责人', '社长和副社长'],
        answers: ['我们社长是罗俊淋，副社长是江俊锐～ 技术部部长也是他们两位一起担任。\n社长罗俊淋主要折腾球型无人机和机器人搭建；副社长江俊锐也是球型无人机、机器人方向，还做前端开发。有什么想了解的，可以通过页面上的二维码或邮箱联系他们～']
      },
      {
        id: 'department',
        keywords: ['部门', '分组', '技术部', '宣传部', '组织部'],
        patterns: ['部门', '有哪些部门', '有几个部门', '有没有宣传部', '除了技术部还有什么', '技术部是干嘛的', '技术部', '部门怎么分', '有什么分组', '怎么分组', '分几个组', '有别的部门吗', '有宣传部吗'],
        answers: ['我们只有技术部一个部门，没有其他分组～ 理念就是「技多不压身」，想学什么都可以，没有那么多条条框框。\n无人机、机器人、编程、AI，你对哪个感兴趣就往哪个方向钻，学长们会带着你学～']
      },
      {
        id: 'feature',
        keywords: ['特色', '特点', '优势', '亮点', '创新', '不一样', '特别的地方'],
        patterns: ['有什么特色', '特色是什么', '社团有什么特色', '有什么特别的地方', '特别的地方', '和别的社团有什么不同', '有什么不同', '有什么亮点', '为什么加入你们', '为什么选你们', '有什么优势', '优势是什么', '有什么与众不同的', '为什么要加入', '加入的理由', '值得加入吗', '值得去吗', '值得吗', '社团有什么好的'],
        answers: ['最大的特色就是开放、自由，想学什么都可以～ 我们不搞一堆条条框框，更鼓励大家去学一些比较创新的东西。\n设备学校有、无人机进来就能学、机器人从搭建到图形化编程一步步带你，还有学长陪着你深入学。比起按部就班，我们更希望你真的能做出点东西来～']
      },
      {
        id: 'activity_content',
        keywords: ['活动内容', '有什么活动', '活动有哪些', '平时做什么', '平时干嘛', '平时都', '日常', '社团活动', '活动干什么', '有哪些活动', '有什么安排', '近期安排', '活动安排', '活动计划'],
        patterns: ['平时做什么', '平时活动做什么', '平时都做什么', '活动内容', '活动内容是什么', '有什么活动', '有哪些活动', '平时做什么活动', '进社团干什么', '进去以后干什么', '活动是干什么的', '日常活动', '平时都干嘛', '社团活动有哪些', '活动都有什么', '平时活动有哪些', '社团平时做什么', '平时都玩什么', '平时干什么', '活动内容有哪些', '平时有什么活动', '活动有什么', '有什么安排', '有啥安排', '社团有什么安排', '社团有啥安排', '社团平时有啥安排', '社团平时有什么安排', '近期有什么安排', '接下来有什么安排', '接下来社团有什么安排', '最近有什么活动', '最近有什么安排'],
        answers: ['我们平时的活动大致是这些：\n· 无人机：基础入门，进去就可以直接学；\n· 机器人：先学基础搭建、认识配件，然后做图形化编程；\n· 还有技术工作坊、技术分享会、项目实战和成果展示，也会组织参加广东省 ATC、WRC 等机器人比赛。\n固定活动时间是周一至周五中午 12:30–14:00，以及周一和周三下午 16:05–17:05～']
      },
      {
        id: 'time',
        keywords: ['活动时间', '什么时候活动', '时间段', '中午', '下午', '周末'],
        patterns: ['活动时间', '几点活动', '什么时候活动', '活动在什么时候', '几点到几点', '什么时候可以去', '活动时间是', '几点开始', '几点结束', '什么时候开始', '什么时候结束', '中午活动', '下午活动', '活动什么时候', '什么时候有活动', '中午有活动吗', '几点钟', '固定活动时间', '活动的时间', '活动到几点', '活动几点开始', '活动几点结束', '活动到几点结束', '晚上有活动吗', '早上有活动吗', '周末有活动吗', '周末活动', '周末有课吗'],
        answers: ['固定活动时间有两个时段：\n· 周一至周五 中午 12:30–14:00\n· 周一和周三 下午 16:05–17:05\n地点在学校高二楼 综合实践活动室～']
      },
      {
        id: 'location',
        keywords: ['地点', '教室', '活动室', '地址', '几楼', '哪栋', '高二楼', '综合实践', '位置', '在哪活动', '哪里活动'],
        patterns: ['在哪活动', '在哪里活动', '活动地点', '活动地点在哪', '活动在哪', '社团在哪', '社团在哪里', '你们在哪', '你们在哪里', '活动室在哪', '活动室在哪里', '在哪个教室', '在哪间教室', '社团位置', '社团地址', '去哪里找你们', '怎么去社团', '怎么去活动室', '在哪栋楼', '在几楼', '几楼', '高二楼', '综合实践活动室', '哪个教室', '活动室'],
        answers: ['我们固定在 高二楼 综合实践活动室，就在学校高二楼～\n活动时间：周一至周五 12:30–14:00，以及周一、周三 16:05–17:05。欢迎来玩！']
      },
      {
        id: 'awards',
        keywords: ['获奖', '奖项', '荣誉', '一等奖', '三等奖', '几等奖', '什么奖', '季军', '殿军', '名次', '什么名次', '第几名', '排第几', 'atc', '什么成绩', '拿奖', '比赛成绩', '得过什么奖', '拿过什么奖'],
        patterns: ['获奖', '拿过什么奖', '获得过哪些奖', '有什么荣誉', '比赛成绩怎么样', '获奖情况', '拿过哪些奖', '拿过奖吗', '得过什么奖', '都获过什么奖', '获奖多吗', '获过什么奖', '得奖', '拿奖', '有什么奖', '比赛拿了什么奖', '成绩怎么样', '比赛拿奖了吗', '拿奖了吗', '有拿奖吗', '比赛获奖', '获过奖吗', '拿了第几名', '第几名', '什么名次', '名次怎么样', '排第几', '几等奖', '拿了什么奖', '拿了第几', '什么成绩', 'atc成绩'],
        answers: ['成绩这块拿得出手～ 学校去参加比赛基本都能拿到奖。\n举几个近期的例子：\n· 去年的广东省 ATC 机器人比赛：获奖的是两队，分别是季军和殿军（也就是第三名、第四名，每队 2 人）；\n· 最近在潮州市举办的广东省创业创客赛无人机比赛：一等奖；\n· ATC 机器人比赛：三等奖。\n页面上的「获奖累计 50」是累计大概数据，不保证精确哈～']
      },
      {
        id: 'competitions',
        keywords: ['比赛', '竞赛', 'wrc'],
        patterns: ['参加什么比赛', '有什么比赛', '打哪些比赛', '比赛有哪些', '会去打比赛吗', '能参加比赛吗', 'wrc', 'atc', 'atc是什么', '有什么竞赛', '参加哪些比赛', '比什么赛', '有哪些比赛'],
        answers: ['比赛方面我们会参加广东省 ATC 机器人比赛、世界机器人 WRC 比赛，还有无人机、创客类的比赛，比如最近参加的广东省创业创客赛无人机比赛。\n比赛当然会有点辛苦，但拿奖的机会很大，基本出去比赛都能有收获～']
      },
      {
        id: 'learn',
        keywords: ['学什么', '能学', '课程', '教什么', '学到', '可以学', '学哪些', '开课', '教哪些', '学习什么', '主要学习', '学习内容', '学些啥', '学啥', '教啥', '学点啥', '学习哪些'],
        patterns: ['能学什么', '可以学什么', '在社团能学到什么', '学哪些东西', '有什么课程', '教什么内容', '课程有哪些', '能学到什么', '我想学技术', '可以学到什么', '能学哪些', '学什么内容', '有什么可以学的', '能学东西吗', '能学到啥', '学得到什么', '主要学习什么', '主要学习什么内容', '主要学习哪些内容', '主要学什么', '主要学什么内容', '主要学些啥', '主要学啥', '主要教什么', '社团主要教什么', '主要教哪些', '平时主要学什么', '平时学什么', '都学些啥', '都学什么', '学点啥', '学习内容是什么', '学习内容有哪些', '学习内容有什么', '学习哪些东西', '学习什么内容', '进去主要学什么', '进去学什么', '具体学什么', '具体学哪些'],
        answers: ['能学的东西可多了～ 主要四个方向：\n· 编程开发：Python、Web、App；\n· 机器人：Arduino、STM32、智能车、机械臂；\n· 无人机：操控和入门；\n· AI 人工智能。\n而且我们很开放，想学什么都可以提，不局限于这几个方向～']
      },
      {
        id: 'programming',
        keywords: ['编程', 'python', '代码', '写代码', '编程语言', '学编程', '程序', 'c语言', 'java', 'web', 'app'],
        patterns: ['编程学什么', '学什么编程语言', 'python难吗', '学编程难吗', '零基础学编程', '编程是学什么的', '教python吗', '要学编程吗', 'python要学多久', 'python难学吗', 'python要学什么', '编程难吗', '编程学什么语言', '学python', 'python', '编程入门', '写程序', '编程课', '几岁学编程', '介绍一下编程', '介绍编程', '编程是什么', '编程是干嘛的', '编程是做什么的', '什么是编程', '介绍一下python', 'python是什么', '介绍一下web', 'web开发是什么'],
        answers: ['编程方向主要学 Python，也会接触 Web 和 App 开发～\nPython 这类通用语言需要长期、慢慢地积累，不是三天两天就能学透的；零基础也不用怕，大家都是从写第一行代码开始的。\n另外，机器人套件有专用的软件，那个是图形化编程，最基本操作 3 天内就能上手～']
      },
      {
        id: 'robot',
        keywords: ['机器人', '图形化', '套件', 'arduino', '智能车', '机械臂', '搭建', '配件'],
        patterns: ['机器人怎么学', '机器人学什么', '机器人难吗', '图形化编程是什么', '图形化编程难吗', '多久能学会', '机器人多久能上手', '机器人先学什么', '图形化编程', '机器人学什么内容', '学机器人', '机器人入门', '机器人怎么玩'],
        answers: ['机器人方向很友好～ 一般是先学一小部分基础搭建、认识各种配件，然后开始学图形化编程。\n用的是机器人套件专用软件，图形化编程最基本操作 3 天内就能学会，后面越玩越有意思。\n如果有兴趣深入，还能接触 Arduino、STM32、智能车、机械臂这些内容～']
      },
      {
        id: 'drone',
        keywords: ['无人机', '飞机', '飞行', '球型无人机'],
        patterns: ['无人机怎么学', '无人机学什么', '能学无人机吗', '无人机难吗', '无人机入门', '有无人机吗', '无人机要自己买吗', '无人机怎么玩', '学无人机', '无人机好玩吗', '无人机是什么', '无人机教吗'],
        answers: ['无人机是我们很拿手的方向～ 社团有球型无人机，基础入门进去就可以直接学，不需要什么功底。\n设备是学校提供的，不用自己买。社长和副社长也都玩球型无人机，可以跟着他们学～']
      },
      {
        id: 'ai',
        keywords: ['人工智能', 'ai', '机器学习', '深度学习', '神经网络'],
        patterns: ['ai学什么', '人工智能学什么', '能学ai吗', 'ai难吗', '有没有人工智能', '机器学习学什么', '深度学习难吗', '人工智能', 'ai怎么学', '学ai', '人工智能方向', 'ai方向', '有ai吗'],
        answers: ['社团有 AI 人工智能方向～ 会涉及机器学习、深度学习这些内容，跟着项目一点点实战。\n如果你对 AI 感兴趣，也可以先把 Python 基础打牢，再慢慢往 AI 方向深入～']
      },
      {
        id: 'stm32',
        keywords: ['stm32', '开发板', '单片机', '嘉立创', 'eda', '电路板', '超声波', '测距仪'],
        patterns: ['stm32', 'stm32是什么', 'stm32开发板要自己买吗', '开发板谁提供', '超声波测距仪', '嘉立创eda', '画电路板', '做过什么东西', '有什么作品', '代表作品', '开发板怎么学', '单片机怎么学', 'stm32难吗'],
        answers: ['STM32 开发板这类一般是按自己的爱好准备的；想深入学的话，社团里有人会陪你一起学、一起做。\n比如我们两位社长就用 STM32 开发板做了一个超声波测距仪，还自己在嘉立创 EDA 上画了电路板——还挺酷的～']
      },
      {
        id: 'difficulty',
        keywords: ['难不难', '难吗', '好学吗', '太难', '学不会', '跟不上', '有难度', '难学'],
        patterns: ['难不难学', '会很难吗', '我学不会怎么办', '跟不上怎么办', '难学吗', '学起来难吗', '需要天赋吗', '难不难', '学不会', '太难了', '会不会太难', '好难啊', '难吗', '会不会很难', '很难吗'],
        answers: ['不用太担心难度～ 无人机基础入门进去就能学，机器人图形化编程 3 天内就能掌握基本操作。\n当然，Python 这类真的要长期啃，不可能一口吃成胖子。关键是别急，跟着节奏一步步来，学不会随时问学长学姐，大家会带着你的～']
      },
      {
        id: 'grade_target',
        keywords: ['高一', '高二', '高三', '几年级', '什么年级', '初中', '招生对象', '年龄', '几岁', '大一'],
        patterns: ['招几年级', '招哪些年级', '招什么年级', '招新对象', '招生对象', '高一可以吗', '高二能进吗', '高三能进吗', '招高三吗', '招初中生吗', '只招高一吗', '我高二能加入吗', '我高三了能参加吗', '高二能加吗', '高一能加吗', '高三能加吗', '初中能进吗', '招初中吗', '什么年级可以', '多大能进', '多大能来', '几岁能来', '我高一', '我高二', '我高三'],
        answers: ['我们主要面向高一、高二的同学～ 高三要忙高考，一般就不建议啦，除非你特别学有余力，可以单独问问社长。\n其他年级或者校外的话，这个我得老实说：不太确定，最好直接问社长哈～']
      },
      {
        id: 'contact',
        keywords: ['联系', '联系方式', '邮箱', '微信', 'qq', '公众号', '二维码', '找谁', '私信', '邮件'],
        patterns: ['怎么联系', '联系方式', '联系方式是什么', '怎么联系社长', '邮箱是多少', '怎么找你们', '公众号', '公众号是什么', '怎么加你', '怎么私信', '发邮件', '邮箱是什么', '联系谁', '找谁问', '怎么联系你们', '联系方式在哪', '微信怎么加', '怎么加微信', '二维码在哪', '二维码'],
        answers: ['联系方式看这里～\n· 邮箱：qq13413406981@outlook.com\n· 微信 / QQ：点击页面底部的微信/QQ按钮，或者点「加入我们」，都会弹出二维码；\n· 微信群：面试通过后社长会拉你进去，不对外公开群号；公众号暂时没有公开信息，想确认可以发邮件问问社长～\n有问题直接发邮件也可以～']
      },
      {
        id: 'wechat_group',
        keywords: ['微信群', 'qq群', '群号', '加群', '进群', '招新群'],
        patterns: ['有微信群吗', '微信群怎么加', '有群吗', '群号是多少', '怎么进群', '加群要钱吗', '有qq群吗', '微信群', 'qq群', '有没有群', '怎么加群', '群号', '微信群在哪', '有q群吗', '有没有q群', '招新群'],
        answers: ['微信群是面试通过之后，社长会把你拉进去的～ 我们不公开群号。\n在那之前，可以先扫页面上的微信/QQ 二维码，或者发邮件到 qq13413406981@outlook.com 联系社长～']
      },
      {
        id: 'join_process',
        keywords: ['流程', '步骤', '扫码报名'],
        patterns: ['加入流程', '入社流程', '报名流程', '步骤是什么', '怎么报名', '去哪报名', '在哪里报名', '报名方式', '扫码报名', '怎么扫码', '报名要带什么', '报名流程是什么', '流程是怎样的', '怎么加入的步骤', '要几步'],
        answers: ['入社流程就三步：\n1. 扫码报名（点页面「加入我们」或底部微信/QQ 二维码）；\n2. 面试交流——轻松聊聊你对社团和科技的兴趣；\n3. 正式入社，面试通过后会被拉进微信群。\n全程不用紧张，零基础也欢迎～']
      },
      {
        id: 'visit',
        keywords: ['参观', '旁听', '观摩', '体验', '试听', '试玩'],
        patterns: ['能参观吗', '可以来参观吗', '能旁听吗', '可以去看看吗', '能先去体验吗', '我可以去看看吗', '能试听吗', '可以旁听吗', '能去玩吗', '可以去玩吗', '想去看看', '能去看看吗', '可以参观吗', '能去吗', '我能去吗', '可以去吗', '能来吗', '我可以来吗'],
        answers: ['当然可以来玩～ 活动时间直接来高二楼综合实践活动室看看就行：周一至周五 12:30–14:00，周一、周三 16:05–17:05。\n不过为了不扑空，最好先在微信/QQ上或者发邮件跟社长打个招呼哈～']
      },
      {
        id: 'girl',
        keywords: ['女生', '女孩', '女同学', '性别', '女的'],
        patterns: ['女生可以参加吗', '女生能进吗', '只招男生吗', '有女生吗', '女生适合学吗', '女生能加入吗', '女生可以吗', '招女生吗'],
        answers: ['当然可以！科技社不看性别，看的是你上不上进、好不好学～ 女生一样可以玩机器人、飞无人机、写代码，欢迎来～']
      },
      {
        id: 'study_impact',
        keywords: ['影响学习', '耽误学习', '成绩', '学习压力', '耽误', '影响成绩'],
        patterns: ['会影响学习吗', '会耽误学习吗', '加社团影响成绩吗', '学习紧张能参加吗', '耽误学习吗', '影响学习吗', '会影响成绩吗', '学习不好能来吗'],
        answers: ['活动时间都安排在中午和下午放学后的固定时段，就是怕耽误大家学习～ 只要把时间安排好，社团和学习是可以兼顾的。\n当然啦，学习永远是第一位的，别为了玩社团把正课落下了哈。']
      },
      {
        id: 'choose',
        keywords: ['不知道学什么', '选方向', '选什么', '学哪个', '先学什么', '从哪开始', '入门先学'],
        patterns: ['不知道学什么', '不知道怎么选', '选什么方向好', '学哪个好', '不知道选哪个', '零基础先学什么', '新手先学什么', '先学什么好', '从哪开始学', '入门学什么', '我该学什么', '学什么比较好'],
        answers: ['可以这样选～ 想直接上手、玩得开心就先试无人机；喜欢动手搭东西就选机器人，从搭建到图形化编程一步步来；对写代码感兴趣就从 Python 起步，以后还能往 AI、Web、App 走。\n反正我们很开放，试了不喜欢随时换方向，技多不压身嘛～']
      }
    ];

    function aiNormalize(input) {
      let t = String(input || '').toLowerCase();
      t = t.replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0));
      return t.replace(/[^\u4e00-\u9fa5a-z0-9]/g, '');
    }

    function aiBigrams(s) {
      const set = new Set();
      if (!s) return set;
      if (s.length === 1) {
        set.add(s);
        return set;
      }
      for (let i = 0; i < s.length - 1; i++) {
        set.add(s.slice(i, i + 2));
      }
      return set;
    }

    function aiDice(a, b) {
      const A = aiBigrams(a);
      const B = aiBigrams(b);
      if (!A.size || !B.size) return 0;
      let inter = 0;
      A.forEach((g) => { if (B.has(g)) inter++; });
      return (2 * inter) / (A.size + B.size);
    }

    function aiSimilarity(text, pattern) {
      if (!pattern) return 0;
      if (text === pattern) return 1;
      if (pattern.length >= 2 && text.includes(pattern)) {
        return 0.78 + 0.22 * (pattern.length / text.length);
      }
      if (text.length >= 2 && pattern.includes(text)) {
        return 0.5 + 0.3 * (text.length / pattern.length);
      }
      return aiDice(text, pattern) * 0.92;
    }

    for (let i = 0; i < AI_KB.length; i++) {
      AI_KB[i]._k = (AI_KB[i].keywords || []).map(aiNormalize);
      AI_KB[i]._p = (AI_KB[i].patterns || []).map(aiNormalize);
    }

    function aiPick(arr) {
      return arr[Math.floor(Math.random() * arr.length)];
    }

    function aiScoreEntry(text, entry) {
      let score = 0;
      const kws = entry._k;
      for (let i = 0; i < kws.length; i++) {
        const k = kws[i];
        if (k && text.includes(k)) {
          score += 8 + Math.min(k.length, 5) * 3;
        }
      }
      let bestSim = 0;
      const ps = entry._p;
      for (let i = 0; i < ps.length; i++) {
        const sim = aiSimilarity(text, ps[i]);
        if (sim > bestSim) bestSim = sim;
      }
      return score + bestSim * 55;
    }

    function aiGetReply(raw) {
      const text = aiNormalize(raw);
      if (!text) return AI_FALLBACK;

      if (/^(你好|您好|嗨|hi|hello|hey|哈喽|哈啰|在吗|在不在|有人吗|早上好|中午好|下午好|晚上好|早)(呀|啊|哦|呢|啦|哈|喽|呦)*$/.test(text)) {
        return aiPick(AI_GREETINGS);
      }
      if (/^(谢谢|感谢|多谢|谢了|thanks|thankyou|辛苦了|好的谢谢|谢谢你)(你|啦|哈|呀|了)*$/.test(text)) {
        return aiPick(AI_THANKS);
      }
      if (/^(再见|拜拜|bye|我走了|先走了|下次见|晚安)(啦|哈|呀|喽|了)*$/.test(text)) {
        return aiPick(AI_BYES);
      }

      for (let i = 0; i < AI_TROLL_RULES.length; i++) {
        if (AI_TROLL_RULES[i].re.test(text)) {
          return aiPick(AI_TROLL_RULES[i].replies);
        }
      }

      // 问名字由来 / 名字含义 / 谁起的名字 / 是不是自愿的，直接按名字由来回答，避免被当成超纲
      const AI_NAME_ORIGIN_RE = /(?:(?:名字|姓名|这名|林智浩).{0,10}(?:由来|来源|来历|来由|起源|含义|意思|怎么来|咋来|从哪来|哪来的|怎么起|咋起|怎么取|咋取|谁起|谁取|谁给|谁定|谁想|谁帮|为什么叫|为啥叫|为何叫|怎么叫|咋叫))|(?:(?:为什么|为啥|为何|怎么|咋|谁).{0,8}(?:叫|起|取|定|想|给).{0,8}(?:林智浩|这个名字|这名|你的名字|你名字))|(?:(?:谁|谁给|谁帮|谁替).{0,8}(?:起|取|定|想|给).{0,6}(?:名字|名|林智浩))|(?:名字).{0,6}(?:什么意思|啥意思|含义|寓意)|(?:你|您)?(?:是)?自愿/;
      if (AI_NAME_ORIGIN_RE.test(text)) {
        for (let i = 0; i < AI_KB.length; i++) {
          if (AI_KB[i].id === 'name_origin') return aiPick(AI_KB[i].answers);
        }
      }

      const AI_SHORT = {
        '几点': 'time',
        '什么时候': 'time',
        '在哪': 'location',
        '在哪里': 'location',
        '设备': 'device',
        '社长': 'president',
        '面试': 'interview'
      };
      if (AI_SHORT[text]) {
        for (let i = 0; i < AI_KB.length; i++) {
          if (AI_KB[i].id === AI_SHORT[text]) return aiPick(AI_KB[i].answers);
        }
      }

      // 问“好不好进 / 容易进吗 / 难进吗”这类加入难度，统一按加入门槛来答
      if (!/(学习|学吗|学会|难学|编程|课程|上课)/.test(text) && (/(进得去|进不去|能进去|进得去不)/.test(text) ||
          /(?:容易|好|难|容不容易|好不好|难不难).{0,3}(?:进|加入|入社|入团)/.test(text) ||
          /(?:加入|进社团|进社|入社|加社团|加社).{0,3}(?:容易|难吗|难不难|难进|好不好|好进|好加|简单吗|麻烦吗)/.test(text) || /进.{0,4}(?:社团|科技社|社里).{0,3}(?:容易|难吗|难不难|难进|好不好|好进|好加|简单吗|麻烦吗)/.test(text))) {
        for (let i = 0; i < AI_KB.length; i++) {
          if (AI_KB[i].id === 'join') return aiPick(AI_KB[i].answers);
        }
      }

      let best = null;
      let bestScore = 0;
      for (let i = 0; i < AI_KB.length; i++) {
        const entry = AI_KB[i];
        const s = aiScoreEntry(text, entry);
        if (s > bestScore) {
          bestScore = s;
          best = entry;
        }
      }
      if (best && bestScore >= 26) {
        return aiPick(best.answers);
      }
      // 宽泛兜底：像是问“社团整体怎么样 / 是什么样的 / 主要搞什么”的随意说法，
      // 长句会拉低相似度分数，这里单独识别一下，避免被当成超纲。
      const AI_CLUB_REF_RE = /(社团|科技社|科技社团|咱社|社里|你们社|这个社)/;
      const AI_CLUB_ASK_RE = /(怎么样|怎样|什么样|什么样子|是怎样的|是个什么|是个怎样的|是什么|是啥|是干嘛|干嘛的|干什么的|做什么的|干啥的|搞啥的|干啥|做啥|干什么|做什么|搞什么|介绍|简介|了解|情况|特色|特点|氛围|好不好|好玩|有意思|值得|靠谱|牛吗|厉害吗|强吗|主要搞|主打|哪个方向|哪些方向|哪种|属于什么|什么类型)/;
      if (AI_CLUB_REF_RE.test(text) && AI_CLUB_ASK_RE.test(text)) {
        for (let i = 0; i < AI_KB.length; i++) {
          if (AI_KB[i].id === 'about') return aiPick(AI_KB[i].answers);
        }
      }
      if (/^[?？!！。.]+$/.test(String(raw || '').trim())) {
        return AI_TROLL_DEFAULT;
      }
      return AI_FALLBACK;
    }

    let aiOpen = false;
    let aiReplying = false;
    let aiHasWelcome = false;

    function aiScrollToBottom() {
      if (aiChatMessages) {
        aiChatMessages.scrollTop = aiChatMessages.scrollHeight;
      }
    }

    function aiAddMessage(text, who) {
      const row = document.createElement('div');
      row.className = 'ai-msg ' + (who === 'user' ? 'user' : 'bot');
      if (who !== 'user') {
        const avatar = document.createElement('div');
        avatar.className = 'ai-msg-avatar';
        avatar.setAttribute('aria-hidden', 'true');
        avatar.innerHTML = BOT_ICON;
        row.appendChild(avatar);
      }
      const bubble = document.createElement('div');
      bubble.className = 'ai-msg-bubble';
      bubble.textContent = text;
      row.appendChild(bubble);
      aiChatMessages.appendChild(row);
      aiScrollToBottom();
      return row;
    }

    function aiAddTyping() {
      const row = document.createElement('div');
      row.className = 'ai-msg bot';
      const avatar = document.createElement('div');
      avatar.className = 'ai-msg-avatar';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.innerHTML = BOT_ICON;
      const bubble = document.createElement('div');
      bubble.className = 'ai-msg-bubble';
      bubble.innerHTML = '<span class="ai-typing"><span></span><span></span><span></span></span>';
      row.appendChild(avatar);
      row.appendChild(bubble);
      aiChatMessages.appendChild(row);
      aiScrollToBottom();
      return row;
    }

    function openAiChat() {
      aiOpen = true;
      aiChatPanel.classList.add('active');
      aiChatPanel.setAttribute('aria-hidden', 'false');
      aiAssistantBtn.classList.add('is-open');
      aiAssistantBtn.setAttribute('aria-expanded', 'true');
      if (!aiHasWelcome) {
        aiHasWelcome = true;
        aiAddMessage(AI_WELCOME, 'bot');
      }
      setTimeout(() => {
        if (aiChatInput) aiChatInput.focus();
      }, 260);
    }

    function closeAiChat() {
      aiOpen = false;
      aiChatPanel.classList.remove('active');
      aiChatPanel.setAttribute('aria-hidden', 'true');
      aiAssistantBtn.classList.remove('is-open');
      aiAssistantBtn.setAttribute('aria-expanded', 'false');
    }

    function askAi(raw) {
      const q = String(raw || '').trim();
      if (!q || aiReplying) return;
      aiAddMessage(q, 'user');
      if (aiChatInput) aiChatInput.value = '';
      aiReplying = true;
      if (aiChatSend) aiChatSend.disabled = true;
      const typingRow = aiAddTyping();
      const reply = aiGetReply(q);
      const delay = Math.max(380, Math.min(950, 380 + reply.length * 4));
      setTimeout(() => {
        if (typingRow && typingRow.parentNode) {
          typingRow.parentNode.removeChild(typingRow);
        }
        aiAddMessage(reply, 'bot');
        aiReplying = false;
        if (aiChatSend) aiChatSend.disabled = false;
        if (aiOpen && aiChatInput) aiChatInput.focus();
      }, delay);
    }

    aiAssistantBtn.setAttribute('aria-expanded', 'false');
    aiAssistantBtn.setAttribute('aria-controls', 'aiChatPanel');

    aiAssistantBtn.addEventListener('click', () => {
      aiAssistantBtn.classList.add('is-pressed');
      setTimeout(() => aiAssistantBtn.classList.remove('is-pressed'), 220);
      if (aiOpen) {
        closeAiChat();
      } else {
        openAiChat();
      }
    });

    if (aiChatClose) {
      aiChatClose.addEventListener('click', closeAiChat);
    }

    if (aiChatForm) {
      aiChatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        askAi(aiChatInput ? aiChatInput.value : '');
      });
    }

    if (aiQuickChips) {
      aiQuickChips.addEventListener('click', (e) => {
        const chip = e.target.closest('.ai-chip');
        if (!chip) return;
        askAi(chip.getAttribute('data-q') || chip.textContent);
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && aiOpen) closeAiChat();
    });
  }

})();
