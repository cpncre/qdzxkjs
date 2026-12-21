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
  // 手机端保持 0.5 低分辨率（省性能）；电脑端按 devicePixelRatio 高清渲染（上限 2x、总像素控制在约 1200 万内），
  // 高分屏/高缩放屏幕上颗粒边缘清晰，不再被放大拉糊成马赛克
  const PARTICLE_PIXEL_BUDGET = 12000000;
  let particleScale = isSmallScreen ? 0.5 : 1;
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let particleRaf = null;
  let particleRunning = false;
  let lastFrame = 0;

  function calcParticleScale() {
    if (isSmallScreen) return 0.5;
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
    const area = Math.max(1, viewW * viewH);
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
  if (navToggle && navMenu) {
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
  }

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

    const BOT_ICON = '<img class="ai-avatar-img" src="images/linzhihao-avatar.jpg" alt="" width="64" height="64" draggable="false">';

    const AI_WELCOME = '哈喽～我是林智浩，钱东中学科技社的 AI 小助手🤖\n怎么加入、活动时间、设备、社团成员、近期资讯、比赛获奖……有想问的直接说，用大白话就行～';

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
    const AI_FALLBACK = '这个问题有点超纲了，林智浩我暂时答不上来😅\n你可以发邮件到 qq13413406981@outlook.com 问社长，或者换个问法问我——比如「怎么加入」「活动时间」「有什么设备」「社长是谁」「拿过哪些奖」「近期资讯」。';

    const AI_TROLL_RULES = [
      {
        re: /吴俊鑫/,
        replies: [
          '这个是大美人'
        ]
      },
      {
        re: /李佳殷/,
        replies: [
          '这个是gay'
        ]
      },
      {
        re: /扎啤/,
        replies: [
          '你才是扎啤～'
        ]
      },
      {
        re: /((?:社团|科技社|社里|你们社|这社|这个社|咱社).{0,4}(?:水吗|太水|水不|水啊|水得很|水不水)|水不水|很水|多水|水社团|垃圾社团|垃圾|废物|混日子|烂社团|没意思|骗人的)/,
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
        re: /(社长|副社长|部长).*(女朋友|男朋友|对象|漂亮吗|好看吗|几岁|多大|结婚|喜欢谁|单身)/,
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
        answers: ['我叫林智浩，身高180，是钱东中学科技社的 AI 小助手～ 关于科技社的大大小小问题——怎么加入、活动时间、设备、成员、比赛获奖这些，都可以问我！\n（至于名字嘛，我是高二四班的一位帅哥，身高180，我是自愿想上来的😎）']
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
        answers: ['我可以帮你解答这些：\n· 加入与招新：怎么报名、面试、零基础能不能来、收不收费\n· 社团介绍：成立时间、成员、部门、特色\n· 活动相关：活动时间、地点、平时都做什么\n· 技术学习：编程、机器人、无人机、AI、STM32\n· 近期资讯：最近动态、近一年获奖项目、招新通知\n· 成员与获奖、联系方式等等\n直接问我，用大白话就行～']
      },
      {
        id: 'join',
        keywords: ['加入', '入社', '进社', '报名', '招新', '招人', '纳新', '收人', '进科技社', '进社团', '加入你们', '加入科技社', '加入社团'],
        patterns: ['加入', '入社', '报名', '招新', '怎么加入', '如何加入', '我想加入', '我要加入', '我想进', '怎么进', '加入方式', '报名方式', '怎么报名', '我要报名', '能加入吗', '可以加入吗', '还能加入吗', '现在还能进吗', '现在还能报名吗', '现在可以报名吗', '还招人吗', '招新吗', '招新时间', '入社流程', '加入流程', '怎么入社', '报名流程', '怎么进科技社', '怎么加入你们', '怎么才能加入', '怎样才能加入', '我想加入科技社', '我想进科技社', '我能加入吗', '容易进吗', '容易进', '好进吗', '好不好进', '难进吗', '容易进去吗', '进得去吗', '容不容易进', '好进不', '容易加入吗', '好加入吗', '加社团容易吗', '进社团容易吗', '加入容易吗', '进社团难吗', '加社团难吗', '入社难吗', '难进不难进', '进得去不', '能进去吗'],
        answers: ['想加入我们的话，先把流程记一下～ 入社流程就三步：扫码报名 → 面试交流 → 正式入社。\n我们主要面向高一、高二，零基础完全可以来，有一点基础更好，最看重的是上进、虚心、好学。\n不过要跟你说清楚：近期有招新计划，但招新人数待定～ 人数和报名安排确定后，会第一时间在「近期资讯」页发布通知，到时候按流程报名就行。想提前咨询可以发邮件到 qq13413406981@outlook.com 找社长～']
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
        keywords: ['设备', '器材', '电脑', '开发板', '套件', '买设备', '自己买', '自带', '带电脑', '要准备', '准备什么', 'vr', 'vr眼镜', '虚拟现实', '头显', 'vr设备', 'vr体验'],
        patterns: ['设备', '有什么设备', '设备有哪些', '要自己买设备吗', '设备要自己买吗', '需要自带设备吗', '需要带电脑吗', '要带电脑吗', '社团有什么设备', '学校有设备吗', '有无人机吗', '有机器人套件吗', '有电脑吗', '要准备什么', '要带什么', '需要带什么', 'stm32要自己买吗', '开发板要自己买吗', '要买开发板吗', '需要自己买吗', '要自己买吗', '设备谁提供', '器材有哪些', '要买什么东西', '要自己准备吗', '机器人套件是学校提供吗', '套件要自己买吗', '有vr吗', '有vr眼镜吗', 'vr眼镜', 'vr眼镜有吗', '社团有vr吗', '能玩vr吗', '可以玩vr吗', '能体验vr吗', '可以体验vr吗', 'vr怎么玩', 'vr眼镜怎么玩', 'vr设备有哪些', 'vr眼镜是学校提供吗', 'vr眼镜要自己买吗', 'vr眼镜需要自己买吗', '有没有vr', '有虚拟现实设备吗', 'vr眼镜给我们用吗', 'vr好玩吗'],
        answers: [
          '设备这块很省心～ 无人机、机器人套件、电脑、VR 眼镜这些都是学校提供的，不用自己掏钱买，VR 眼镜来了就能体验～\n不过像 STM32 开发板这类，一般看个人爱好自己准备；如果你想深入学，社团里会有人陪你一起学、一起做。两位社长就用 STM32 开发板做过一个超声波测距仪，还在嘉立创 EDA 上自己画了电路板呢～',
          '社团设备挺全的：无人机、机器人套件、电脑，还有 VR 眼镜，都是学校提供的，不用自己掏钱买～\nVR 眼镜戴上就能体验虚拟现实，零基础也能玩；STM32 开发板这类就看个人爱好自己准备啦～'
        ]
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
        answers: ['科技社大概是在 2020 年成立的，到现在有 6 年左右啦～（成立时间其实没有特别精确的纪录，可能还要更早一点。）\n目前页面上的 80 位成员、50 个项目、50 次获奖都是累计数据，不是精确统计哈。']
      },
      {
        id: 'members_list',
        keywords: ['多少人', '成员', '社员', '几个人', '名单', '成员名单', '有哪些人', '都有谁', '哪些成员'],
        patterns: ['成员', '有多少人', '有多少成员', '有几个成员', '成员有哪些', '社团成员名单', '成员名单', '有哪些成员', '都有谁', '社员有哪些', '成员都是谁', '社团有几个人', '社团有哪些人', '有哪些社员', '成员有谁', '社团成员有哪些', '成员介绍', '社团里都是些什么人', '都是些什么人'],
        answers: ['页面统计的成员累计大概有 80 人（累计数据），目前展示的是这些：\n· 社长 罗俊淋（也是我们社最帅的人），副社长 江俊锐，技术部部长也是他们两位；\n· 社团成员：钟汉杰、吴涵欣、林佳琪、吴凌志、黄家仪、吴佳翼、吴奕纯、吴志豪、林彦洽、吴恩泽。\n在「社团成员」区域能看到每位成员的名字，直接问我名字我也能告诉你他们是谁～']
      },
      {
        id: 'president',
        keywords: ['社长', '副社长', '负责人', '会长', '部长', '罗俊淋', '江俊锐', '老大'],
        patterns: ['社长', '副社长', '社长是谁', '谁是社长', '副社长是谁', '谁是副社长', '负责人是谁', '技术部部长是谁', '技术部长是谁', '部长是谁', '社长叫什么', '社长哪个', '你们社长', '谁是负责人', '社长和副社长'],
        answers: ['我们社长是罗俊淋，副社长是江俊锐～ 技术部部长也是他们两位一起担任。\n社长罗俊淋是我们社最帅的人，主要折腾球型无人机和机器人搭建；副社长江俊锐也是球型无人机、机器人方向，还做前端开发。有什么想了解的，可以通过页面上的二维码或邮箱联系他们～']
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
        answers: ['最大的特色就是开放、自由，想学什么都可以～ 我们不搞一堆条条框框，更鼓励大家去学一些比较创新的东西。\n设备学校有（连 VR 眼镜都有）、无人机进来就能学、机器人从搭建到图形化编程一步步带你，还有学长陪着你深入学。比起按部就班，我们更希望你真的能做出点东西来～']
      },
      {
        id: 'activity_content',
        keywords: ['活动内容', '有什么活动', '活动有哪些', '平时做什么', '平时干嘛', '平时都', '日常', '社团活动', '活动干什么', '有哪些活动', '有什么安排', '近期安排', '活动安排', '活动计划'],
        patterns: ['平时做什么', '平时活动做什么', '平时都做什么', '活动内容', '活动内容是什么', '有什么活动', '有哪些活动', '平时做什么活动', '进社团干什么', '进去以后干什么', '活动是干什么的', '日常活动', '平时都干嘛', '社团活动有哪些', '活动都有什么', '平时活动有哪些', '社团平时做什么', '平时都玩什么', '平时干什么', '活动内容有哪些', '平时有什么活动', '活动有什么', '有什么安排', '有啥安排', '社团有什么安排', '社团有啥安排', '社团平时有啥安排', '社团平时有什么安排', '近期有什么安排', '接下来有什么安排', '接下来社团有什么安排', '最近有什么活动', '最近有什么安排'],
        answers: ['我们平时的活动大致是这些：\n· 无人机：基础入门，进去就可以直接学；\n· 机器人：先学基础搭建、认识配件，然后做图形化编程；\n· 还有技术工作坊、技术分享会、项目实战和成果展示，也会组织参加广东省 ATC、WRC 等机器人比赛。\n固定活动时间是周一至周五 12:30–14:00，以及周一和周三 16:05–17:05～']
      },
      {
        id: 'time',
        keywords: ['活动时间', '什么时候活动', '时间段', '中午', '下午', '周末'],
        patterns: ['活动时间', '几点活动', '什么时候活动', '活动在什么时候', '几点到几点', '什么时候可以去', '活动时间是', '几点开始', '几点结束', '什么时候开始', '什么时候结束', '中午活动', '下午活动', '活动什么时候', '什么时候有活动', '中午有活动吗', '几点钟', '固定活动时间', '活动的时间', '活动到几点', '活动几点开始', '活动几点结束', '活动到几点结束', '晚上有活动吗', '早上有活动吗', '周末有活动吗', '周末活动', '周末有课吗'],
        answers: ['固定活动时间有两个时段：\n· 周一至周五 12:30–14:00\n· 周一和周三 16:05–17:05\n地点在学校高二楼 综合实践活动室～']
      },
      {
        id: 'location',
        keywords: ['地点', '教室', '活动室', '地址', '几楼', '哪栋', '高二楼', '综合实践', '位置', '在哪活动', '哪里活动'],
        patterns: ['在哪活动', '在哪里活动', '活动地点', '活动地点在哪', '活动在哪', '社团在哪', '社团在哪里', '你们在哪', '你们在哪里', '活动室在哪', '活动室在哪里', '在哪个教室', '在哪间教室', '社团位置', '社团地址', '去哪里找你们', '怎么去社团', '怎么去活动室', '在哪栋楼', '在几楼', '几楼', '高二楼', '综合实践活动室', '哪个教室', '活动室'],
        answers: ['我们固定在 高二楼 综合实践活动室，就在学校高二楼～\n活动时间：周一至周五 12:30–14:00，以及周一、周三 16:05–17:05。欢迎来玩！']
      },
      {
        id: 'awards',
        keywords: ['获奖', '奖项', '荣誉', '一等奖', '三等奖', '几等奖', '什么奖', '季军', '殿军', '名次', '什么名次', '第几名', '排第几', 'atc', '什么成绩', '拿奖', '比赛成绩', '得过什么奖', '拿过什么奖', '创业创客赛', '创客赛', '无人机比赛', '科技创新大赛', '青少年科技创新大赛', '校内比赛', '校内获奖', '校内奖', '校内的奖', '人工智能大赛', '第十四届广东省人工智能大赛'],
        patterns: ['获奖', '拿过什么奖', '获得过哪些奖', '有什么荣誉', '比赛成绩怎么样', '获奖情况', '拿过哪些奖', '拿过奖吗', '得过什么奖', '都获过什么奖', '获奖多吗', '获过什么奖', '得奖', '拿奖', '有什么奖', '比赛拿了什么奖', '成绩怎么样', '比赛拿奖了吗', '拿奖了吗', '有拿奖吗', '比赛获奖', '获过奖吗', '拿了第几名', '第几名', '什么名次', '名次怎么样', '排第几', '几等奖', '拿了什么奖', '拿了第几', '什么成绩', 'atc成绩', '科技创新大赛', '青少年科技创新大赛', '钱东中学青少年科技创新大赛', '饶平县钱东中学青少年科技创新大赛', '校内比赛', '校内拿奖', '校内获奖', '校内的奖', '人工智能大赛', '广东省人工智能大赛', '第十四届广东省人工智能大赛'],
        answers: ['成绩这块拿得出手～ 学校去参加比赛基本都能拿到奖。\n举几个近一年的例子：\n· 今年 12 月在潮州市举办的广东省创业创客赛：无人机项目一等奖，同一个比赛里的 ATC 机器人项目三等奖；\n· 2026 年 10 月校内的饶平县钱东中学青少年科技创新大赛：一等奖；\n· 2025 年 12 月 14 日在佛山顺德举办的第十四届广东省人工智能大赛（ATC 机器人比赛）：一共 3 个奖项，两个一等奖（一个季军、一个殿军）和一个三等奖。\n其中这次 ATC 的季军和 10 月校内的一等奖，都是社长罗俊淋和副社长江俊锐两个人一起拿的～\n页面上的「获奖累计 50」是累计下来的数据哈～']
      },
      {
        id: 'leader_awards',
        keywords: ['社长拿奖', '社长获奖', '副社长拿奖', '社长奖项', '社长荣誉', '季军', '社长成绩'],
        patterns: ['社长拿过什么奖', '社长获得过什么奖项', '社长获过什么奖', '副社长拿过什么奖', '社长得过什么奖', '两位社长拿过什么奖', '社长比赛成绩', '社长拿过什么名次', '社长获得过什么荣誉'],
        answers: ['社长罗俊淋和副社长江俊锐一起拿过这些奖～\n· 2025 年 12 月 14 日在佛山顺德举办的第十四届广东省人工智能大赛（ATC 机器人比赛）的季军（一等奖），是社长和副社长两个人一起获得的；\n· 2026 年 10 月校内的饶平县钱东中学青少年科技创新大赛一等奖，也是两位社长共同获得的。\n想看社团全部的获奖成绩，可以问我「拿过哪些奖」～']
      },
      {
        id: 'competitions',
        keywords: ['比赛', '竞赛', 'wrc'],
        patterns: ['参加什么比赛', '有什么比赛', '打哪些比赛', '比赛有哪些', '会去打比赛吗', '能参加比赛吗', 'wrc', 'atc', 'atc是什么', '有什么竞赛', '参加哪些比赛', '比什么赛', '有哪些比赛'],
        answers: ['比赛方面我们会参加广东省 ATC 机器人比赛（第十四届广东省人工智能大赛）、世界机器人 WRC 比赛，还有无人机、创客类的比赛，比如最近参加的广东省创业创客赛无人机比赛。\n比赛当然会有点辛苦，但拿奖的机会很大，基本出去比赛都能有收获～']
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
        answers: ['入社流程（有招新时）就三步：\n1. 扫码报名（点页面「加入我们」或底部微信/QQ 二维码）；\n2. 面试交流——轻松聊聊你对社团和科技的兴趣；\n3. 正式入社，面试通过后会被拉进微信群。\n不过近期有招新计划、招新人数待定；人数和报名安排确定后，会在「近期资讯」页发布通知，到时候按这个流程来就行。也可以先发邮件到 qq13413406981@outlook.com 问问社长～']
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
        answers: ['活动时间都安排在固定时段（12:30–14:00 和 16:05–17:05），就是怕耽误大家学习～ 只要把时间安排好，社团和学习是可以兼顾的。\n当然啦，学习永远是第一位的，别为了玩社团把正课落下了哈。']
      },
      {
        id: 'choose',
        keywords: ['不知道学什么', '选方向', '选什么', '学哪个', '先学什么', '从哪开始', '入门先学'],
        patterns: ['不知道学什么', '不知道怎么选', '选什么方向好', '学哪个好', '不知道选哪个', '零基础先学什么', '新手先学什么', '先学什么好', '从哪开始学', '入门学什么', '我该学什么', '学什么比较好'],
        answers: ['可以这样选～ 想直接上手、玩得开心就先试无人机；喜欢动手搭东西就选机器人，从搭建到图形化编程一步步来；对写代码感兴趣就从 Python 起步，以后还能往 AI、Web、App 走。\n反正我们很开放，试了不喜欢随时换方向，技多不压身嘛～']
      },
      {
        id: 'news',
        keywords: ['近期资讯', '今日资讯', '最新资讯', '近期资讯', '社团资讯', '资讯', '新闻', '动态', '社团动态', '最新消息', '最新通知', '最近消息', '最近通知', '通知', '公告', '喜报', '新鲜事', '近况', '最近情况', '最近发生', '发生了什么', '社团新闻', '科技社新闻', '科技社动态', '获奖项目', '近一年获奖项目', '获奖名单', '活动预告'],
        patterns: ['近期资讯', '今日资讯', '近期资讯有什么', '近期资讯有什么内容', '资讯页有什么', '资讯页在哪', '怎么看近期资讯', '科技社有什么新闻', '科技社有什么资讯', '科技社最近有什么动态', '科技社最近怎么样', '社团最近有什么新闻', '社团最近有什么动态', '社团最近怎么样', '最近有什么新闻', '最近有什么资讯', '最近有什么动态', '最近有什么消息', '最近有什么通知', '最近有什么新鲜事', '最近发生了什么', '最近社团发生了什么', '近期有什么新闻', '近期有什么通知', '近期有什么动态', '最近有什么新消息', '有什么最新消息', '有什么通知', '有什么公告', '最新通知是什么', '社团近况', '科技社近况', '最近有什么喜报', '近一年获奖项目', '近一年获奖项目有哪些', '获奖项目有哪些', '最近拿了什么奖', '最近有什么新闻吗'],
        answers: ['我帮你看了一下「近期资讯」～ 最近整理的内容有这些：\n· 🏆 近一年获奖 6 项（按时间从近到远）：\n  - 2026 年 12 月 · 潮州，广东省创业创客赛：无人机一等奖、ATC 机器人三等奖（共 2 项）；\n  - 2026 年 10 月 · 校内，饶平县钱东中学青少年科技创新大赛：一等奖（共 1 项）；\n  - 2025 年 12 月 14 日 · 佛山顺德，第十四届广东省人工智能大赛（ATC 机器人比赛）：两个一等奖（一个季军、一个殿军）+ 一个三等奖（共 3 项）。\n· 📢 社团动态：本月广东省创业创客大赛在潮州市举办，我们学校获无人机一等奖、ATC 机器人比赛三等奖，12 月 21 日在学校举行颁奖仪式（页面有奖牌实拍）；设备升级，新增 VR 眼镜体验；比赛方面会参加 ATC、WRC 以及无人机、创客类比赛。\n· 📣 小喇叭：本周三（12 月 23 日）下午放学后社团开放日，地点在学校高二楼综合实践活动室，想过去的同学都可以到场体验。\n· 📋 招新通知：近期有招新计划，招新人数待定；人数和报名安排确定后，会在「近期资讯」页第一时间发布通知。\n· 📊 速览数据：6 项近一年获奖 / 50+ 累计获奖 / 0 元社团费 / 近期招新计划人数待定。\n活动时间固定在周一至周五 12:30–14:00、周一和周三 16:05–17:05，地点在学校高二楼综合实践活动室。\n想看完整版就点页面顶部的「近期资讯」标签～']
      },
      {
        id: 'open_day',
        keywords: ['开放日', '社团开放日', '校园开放日', '开放日时间', '开放日地点', '开放日什么时候', '开放日在哪里', '开放日去哪', '开放日体验'],
        patterns: ['社团开放日是什么时候', '开放日是什么时候', '开放日在哪里', '开放日在哪', '开放日地点在哪', '开放日几点', '开放日几点开始', '开放日有什么活动', '开放日可以体验什么', '开放日能做什么', '开放日能去吗', '开放日可以干嘛'],
        answers: ['📣 社团开放日就在本周三（12 月 23 日）下午放学后～\n地点：学校高二楼综合实践活动室。\n想过去的同学都可以到场体验一下！']
      }
    ];

    // ============ 语言泛化层：书面语 / 生僻说法 / 同义词 → 大白话 ============
    // 让「贵社何时纳新」「鄙人毫无基础，未知可否入社」这类偏书面的问法，
    // 也能落到跟「什么时候招新」「零基础能进吗」同一套知识库上。
    // 注意：只映射知识库本身不常用的词，避免把已有高频词改乱；
    // 查询和知识库两边都会过一遍 aiCanon，保证双向一致。
    const AI_SYNONYMS = [
      // ---- 敬语 / 人称 / 书面称呼 ----
      ['尊姓大名', '名字'],
      ['阁下', '你'],
      ['您', '你'],
      ['贵社团', '你们社团'],
      ['贵社', '你们社团'],
      ['贵校', '学校'],
      ['贵方', '你们'],
      ['鄙人', '我'],
      ['敝人', '我'],
      ['在下', '我'],
      ['吾辈', '我们'],
      ['吾', '我'],
      ['诸位同学', '同学们'],
      ['诸位', '大家'],
      ['各位同学', '同学们'],
      ['各位', '大家'],
      ['同窗', '同学'],
      ['学子', '学生'],
      ['我社', '我们社团'],
      ['本社', '我们社团'],
      ['咱社', '我们社团'],
      ['咱们社团', '我们社团'],
      ['咱们社', '我们社团'],
      ['咱们', '我们'],
      ['社团组织', '社团'],
      ['协会', '社团'],
      ['俱乐部', '社团'],
      ['团体', '社团'],
      // ---- 疑问词 / 文言句式 ----
      ['何时何地', '什么时候在哪里'],
      ['何年何月', '什么时候'],
      ['何时', '什么时候'],
      ['何日', '什么时候'],
      ['几时', '什么时候'],
      ['甚时', '什么时候'],
      ['何地', '哪里'],
      ['何处', '哪里'],
      ['何所', '哪里'],
      ['何在', '在哪里'],
      ['何故', '为什么'],
      ['何因', '为什么'],
      ['缘何', '为什么'],
      ['因何', '为什么'],
      ['为何', '为什么'],
      ['何以', '怎么'],
      ['如何', '怎么'],
      ['怎生', '怎么'],
      ['何等', '什么'],
      ['何种', '什么'],
      ['何样', '什么样'],
      ['有何', '有什么'],
      ['君之名', '你的名字'],
      ['当面相见', '线下见面'],
      ['当面见', '线下见面'],
      ['当面聊', '线下聊'],
      ['当面', '线下'],
      ['手续', '流程'],
      ['办理', '处理'],
      ['习得', '学习'],
      ['配备', '有'],
      ['提供', '有'],
      ['期许', '要求'],
      ['期望', '要求'],
      ['期待', '要求'],
      ['前往', '来'],
      ['从何', '从哪'],
      ['应当', '应该'],
      ['加入之后', '进去之后'],
      ['加入以后', '进去之后'],
      ['入社之后', '进去之后'],
      ['入社以后', '进去之后'],
      ['进社之后', '进去之后'],
      ['进社以后', '进去之后'],
      ['加入后', '进去之后'],
      ['入社后', '进去之后'],
      ['进社后', '进去之后'],
      ['相见', '见面'],
      ['会面', '见面'],
      ['碰面', '见面'],
      ['之名', '名字'],
      ['君', '你'],
      ['何人', '谁'],
      ['几许', '多少'],
      ['几何', '多少'],
      ['若干', '多少'],
      ['是否', '是不是'],
      ['能否', '能不能'],
      ['可否', '可不可以'],
      ['有无', '有没有'],
      ['未知可否', '可以吗'],
      ['不知可否', '可以吗'],
      ['未知能否', '能不能'],
      ['不知能否', '能不能'],
      ['是否可行', '可以吗'],
      ['是否允许', '可以吗'],
      ['能否告知', '能不能告诉我'],
      ['可否告知', '可不可以告诉我'],
      ['望告知', '告诉我'],
      ['请告知', '告诉我'],
      ['烦请告知', '告诉我'],
      ['麻烦告知', '告诉我'],
      ['劳烦告知', '告诉我'],
      ['麻烦告知一下', '告诉我'],
      ['需要否', '需要吗'],
      ['须要', '需要'],
      ['需不需要', '要不要'],
      ['准许', '允许'],

      // ---- 书面动词 / 名词 ----
      ['招募', '招新'],
      ['招收', '招新'],
      ['招揽', '招新'],
      ['吸纳', '招新'],
      ['延揽', '招新'],
      ['纳贤', '招新'],
      ['招贤', '招新'],
      ['招生对象', '招新对象'],
      ['纳新', '招新'],
      ['招生', '招新'],
      ['招人', '招新'],
      ['入会', '加入'],
      ['入伙', '加入'],
      ['加盟', '加入'],
      ['投身', '加入'],
      ['投奔', '加入'],
      ['加入进来', '加入'],
      ['申请加入', '报名'],
      ['申请', '报名'],
      ['登记', '报名'],
      ['面谈', '面试'],
      ['面见', '面试'],
      ['约谈', '面试'],
      ['面聊', '面试'],
      ['考核', '面试'],
      ['遴选', '面试'],
      ['选拔', '面试'],
      ['筛选', '面试'],
      ['考察', '面试'],
      ['经由', '通过'],
      ['途径', '方式'],
      ['渠道', '方式'],

      // ---- 费用 ----
      ['经费', '收费'],
      ['开销', '收费'],
      ['花销', '收费'],
      ['花费', '收费'],
      ['资费', '收费'],
      ['款项', '收费'],
      ['入社费', '收费'],
      ['报名费', '收费'],
      ['培训费', '收费'],
      ['缴纳', '交钱'],
      ['缴交', '交钱'],
      ['缴付', '交钱'],
      ['付钱', '交钱'],
      ['付款', '交钱'],
      ['付费', '交钱'],
      ['缴费', '交钱'],
      ['交费', '交钱'],
      ['纳费', '交钱'],
      ['无偿', '免费'],
      ['免收', '免费'],

      // ---- 设备 ----
      ['教学设备', '设备'],
      ['仪器', '设备'],
      ['器材', '设备'],
      ['装置', '设备'],
      ['设施', '设备'],
      ['装备', '设备'],
      ['硬件', '设备'],
      ['工具', '设备'],

      // ---- 时间 / 地点 ----
      ['时刻', '时间'],
      ['时段', '时间'],
      ['日程', '时间'],
      ['时间表', '时间'],
      ['场所', '地点'],
      ['场地', '地点'],
      ['所在地', '地点'],
      ['方位', '地点'],
      ['坐标', '地点'],
      ['位置', '地点'],

      // ---- 人物 / 成员 ----
      ['最高负责人', '社长'],
      ['负责人', '社长'],
      ['会长', '社长'],
      ['带头人', '社长'],
      ['领头人', '社长'],
      ['主席', '社长'],
      ['总管', '社长'],
      ['领导者', '社长'],
      ['管理人', '社长'],
      ['社长大人', '社长'],
      ['社员们', '成员'],
      ['社员', '成员'],
      ['队员', '成员'],
      ['人员', '成员'],
      ['社友', '成员'],
      ['学员', '成员'],

      // ---- 获奖 / 比赛 ----
      ['荣膺', '获得'],
      ['斩获', '获得'],
      ['荣获', '获得'],
      ['夺得', '获得'],
      ['赢取', '获得'],
      ['摘得', '获得'],
      ['殊荣', '获奖'],
      ['奖牌', '获奖'],
      ['奖杯', '获奖'],
      ['奖状', '获奖'],
      ['战绩', '获奖'],
      ['战果', '获奖'],
      ['竞赛', '比赛'],
      ['赛事', '比赛'],
      ['大赛', '比赛'],
      ['锦标赛', '比赛'],
      ['联赛', '比赛'],
      ['比拼', '比赛'],

      // ---- 学习 / 零基础 / 要求 ----
      ['研习', '学习'],
      ['钻研', '学习'],
      ['修习', '学习'],
      ['进修', '学习'],
      ['涉猎', '学习'],
      ['修读', '学习'],
      ['掌握', '学习'],
      ['毫无基础', '零基础'],
      ['没有任何基础', '零基础'],
      ['无基础', '零基础'],
      ['零起点', '零基础'],
      ['从零开始', '零基础'],
      ['零基础起步', '零基础'],
      ['从没学过', '零基础'],
      ['没接触过', '零基础'],
      ['完全不会', '零基础'],
      ['资格', '要求'],
      ['规定', '要求'],
      ['必备条件', '要求'],
      ['硬性要求', '要求'],

      // ---- 技术方向 ----
      ['程序设计', '编程'],
      ['编写程序', '编程'],
      ['写程序', '编程'],
      ['敲代码', '编程'],
      ['码代码', '编程'],
      ['代码编写', '编程'],
      ['软件开发', '编程'],
      ['程序开发', '编程'],
      ['无人飞行器', '无人机'],
      ['飞行器', '无人机'],
      ['航拍机', '无人机'],
      ['航模', '无人机'],
      ['四旋翼', '无人机'],
      ['多旋翼', '无人机'],
      ['无人飞机', '无人机'],
      ['智能机器人', '机器人'],
      ['机械人', '机器人'],
      ['机器智能', '人工智能'],
      ['智能科学', '人工智能'],
      ['智能技术', '人工智能'],
      ['微控制器', '开发板'],
      ['控制板', '开发板'],

      // ---- 历史 / 特色 / 介绍 ----
      ['创办', '成立'],
      ['创立', '成立'],
      ['创建', '成立'],
      ['建立', '成立'],
      ['诞生', '成立'],
      ['发起', '成立'],
      ['兴办', '成立'],
      ['亮点', '特色'],
      ['优势', '特色'],
      ['长处', '特色'],
      ['优点', '特色'],
      ['特长', '特色'],
      ['特性', '特色'],
      ['特质', '特色'],
      ['卖点', '特色'],
      ['不同之处', '特色'],
      ['与众不同的地方', '特色'],
      ['概况', '介绍'],
      ['简介', '介绍'],
      ['概貌', '介绍'],
      ['概述', '介绍'],
      ['基本介绍', '介绍'],
      ['大致情况', '情况'],
      ['基本情况', '情况'],
      ['总体情况', '情况'],

      // ---- 参观 / 联系 / 年级 / 性别 ----
      ['观摩', '参观'],
      ['走访', '参观'],
      ['到访', '参观'],
      ['探访', '参观'],
      ['来访', '参观'],
      ['联络', '联系'],
      ['电子邮箱', '邮箱'],
      ['电邮', '邮箱'],
      ['邮件地址', '邮箱'],
      ['微信号', '微信'],
      ['企鹅号', 'qq'],
      ['公号', '公众号'],
      ['官方公众号', '公众号'],
      ['官方账号', '公众号'],
      ['官方微信', '微信'],
      ['高一新生', '高一'],
      ['高二学子', '高二'],
      ['高三学子', '高三'],
      ['初中生', '初中'],
      ['女性', '女生'],
      ['女孩子', '女生'],
      ['女学子', '女生'],
      ['姑娘', '女生'],
      ['男性', '男生'],
      ['男学子', '男生'],

      // ---- 学业 / 名字 ----
      ['学业成绩', '成绩'],
      ['学习成绩', '成绩'],
      ['学业', '学习'],
      ['课业', '学习'],
      ['功课', '学习'],
      ['姓名', '名字'],
      ['名号', '名字'],
      ['称谓', '名字'],
      ['称号', '名字'],
      ['命名', '起名'],
      ['取名', '起名'],
      ['赐名', '起名'],
      ['寓意', '含义'],
      ['涵义', '含义'],
      ['意义', '含义'],
      ['缘由', '由来'],
      ['缘故', '由来'],
      ['原委', '由来'],
      ['因由', '由来'],
      ['根由', '由来'],
      ['心甘情愿', '自愿'],
      ['主动报名', '报名'],
      ['主动要求', '自愿'],

      // ---- 难度 ----
      ['难度大吗', '难吗'],
      ['难易程度', '难吗'],
      ['复杂度', '难吗'],
      ['难度', '难'],
      ['难易', '难'],

      // ---- 年龄 ----
      ['岁数', '年龄'],
      ['年纪', '年龄'],

      // ---- 口语里的礼貌开场，直接去掉 ----
      ['我想问一下', ''],
      ['我想问', ''],
      ['想问一下', ''],
      ['想问下', ''],
      ['想问', ''],
      ['想咨询一下', ''],
      ['想咨询', ''],
      ['咨询一下', ''],
      ['咨询下', ''],
      ['咨询', ''],
      ['求教一下', ''],
      ['求教', ''],
      ['请教一下', ''],
      ['请教', ''],
      ['麻烦问一下', ''],
      ['麻烦问下', ''],
      ['麻烦问', ''],
      ['冒昧地问一下', ''],
      ['冒昧的问一下', ''],
      ['冒昧地问', ''],
      ['冒昧问一下', ''],
      ['冒昧问', ''],
      ['打扰一下', ''],
      ['打扰了', ''],
      ['不好意思', ''],
      ['抱歉打扰', ''],
      ['劳驾', ''],
      ['我想了解一下', ''],
      ['我想了解', ''],
      ['想了解一下', ''],
      ['想了解', ''],
      ['我想知道一下', ''],
      ['我想知道', ''],
      ['想知道', ''],
      ['想晓得', ''],
      ['欲知', ''],
      ['欲了解', ''],
      ['烦请', ''],
      ['劳烦', ''],
      ['麻烦你', ''],
      ['麻烦您', ''],
      ['请告诉我', ''],
      ['告诉我一下', ''],
      ['请问一下', ''],
      ['请问你们', ''],
      ['请问您', ''],
      ['请问', '']
    ].sort(function (a, b) { return b[0].length - a[0].length; });

    function aiCanon(input) {
      let t = String(input || '');
      for (let i = 0; i < AI_SYNONYMS.length; i++) {
        const from = AI_SYNONYMS[i][0];
        if (t.indexOf(from) !== -1) {
          t = t.split(from).join(AI_SYNONYMS[i][1]);
        }
      }
      return t;
    }

    function aiUniq(arr) {
      const seen = {};
      const out = [];
      for (let i = 0; i < arr.length; i++) {
        const x = arr[i];
        if (!x || seen['$' + x]) continue;
        seen['$' + x] = true;
        out.push(x);
      }
      return out;
    }

    // 各主题补充的书面 / 同义问法，和原有关键词、短语一起参与打分
    const AI_KB_EXTRA = {
      identity: {
        keywords: ['你是谁啊', '你叫啥名字', '怎么称呼你', '怎么称呼', '你的身份', '你是谁呀', '你哪位', '你是什么ai', '你是不是ai', '你是不是机器人', '你是哪种ai', '你是什么模型'],
        patterns: ['你是谁啊', '请问你是谁', '你是哪位', '我该怎么称呼你', '怎么称呼你', '介绍一下你自己吧', '你是做什么的', '你是做什么工作的', '你是什么机器人', '你是哪里的ai', '你是哪家ai', '你是哪个ai', '你是什么模型', '你的身份是什么', '你是人工智能吗', '你是chatgpt吗', '你是不是机器人啊']
      },
      name_origin: {
        keywords: ['名字含义', '寓意', '谁取的名字', '谁给取的名字', '谁帮你起的名字', '谁帮你取的名字', '起名', '取名', '命名', '怎么取名', '怎么起的名字', '名字谁定', '名字谁想', '名字的由来是什么', '为什么取名林智浩', '名字有什么寓意', '名字是谁取', '名字谁起', '名字的来历是什么', '名字来源是什么', '名字的来由是什么', '为什么你叫这个名字', '为什么你叫林智浩', '主动来的', '主动报名来的'],
        patterns: ['你的名字有什么寓意', '名字有什么寓意', '名字的寓意是什么', '为什么给你起名叫林智浩', '谁给你取的名字', '谁帮你起的名字', '谁帮你取的名字', '你的名字是谁取的', '你的名字谁取的', '你的名字谁起的', '这名字是谁起的', '名字是怎么来的', '这名字怎么来的', '名字的由来是什么', '名字的来由是什么', '你的名字有什么含义', '你名字有什么含义', '名字的含义是什么', '名字有什么讲究', '起这个名字有什么含义', '你为什么叫林智浩啊', '你怎么会叫林智浩', '你是自愿来科技社的吗', '你是自愿加入的吗', '你是主动来的吗', '你是主动报名的吗']
      },
      join: {
        keywords: ['想加入', '想进', '想报名', '怎么进', '参与', '入社方式', '加入方式', '加入方法', '报名方法', '加入条件', '入社条件', '加入要求', '报名要求', '进社方式', '新生', '新同学', '进你们社团', '加入你们社团'],
        patterns: ['加入你们', '加入科技社', '加入社团', '想加入科技社', '我想加入你们', '我想进社团', '怎么才能进', '怎么才能加入你们', '请问怎么加入', '怎样加入', '如何加入', '加入需要什么', '加入要什么条件', '加入有什么流程', '报名怎么报', '在哪报名', '报名找谁', '怎么申请加入', '我想报名', '我要报名科技社', '招新什么时候', '什么时候招新', '还招人吗', '还招收吗', '现在还招人吗', '现在还能加入吗', '现在还能进吗', '能加入科技社吗', '能进科技社吗', '进科技社容易吗', '科技社好进吗', '进你们社团难吗', '进你们社团容易吗', '加入难吗', '加入困难吗', '进社团有门槛吗']
      },
      interview: {
        keywords: ['面试难吗', '面试会问什么', '面谈', '考核', '选拔', '筛选', '面试准备', '面试要注意什么', '面试紧张', '面试会淘汰吗', '面试刷人吗', '面试官', '面试官是谁', '面试谁面'],
        patterns: ['面试难不难', '面试难吗', '面试会很难吗', '面试都问些什么', '面试一般问什么', '面试会问什么问题', '面试需要注意什么', '面试需要准备什么', '面试紧张怎么办', '面试会刷人吗', '面试淘汰吗', '面试通过率高吗', '面试怎么准备', '面试考什么内容', '面试是聊天吗', '面试是干嘛', '面试要考试吗', '进社需要面试吗', '加入需要面试吗', '面试要多久', '面试多长时间', '面试谁面', '谁面试', '谁来面试', '面试官是谁', '面试会问技术吗', '面试要会编程吗', '面试看重什么']
      },
      zero_base: {
        keywords: ['零基础', '毫无基础', '无基础', '没有底子', '没底子', '零基础学', '什么也不懂', '啥也不会', '完全不会', '一点不会', '不会技术', '没有技术', '从零开始', '零起点', '没接触过', '没有经验', '零经验', '没有编程基础', '不会电脑', '零基础进'],
        patterns: ['零基础可以加入吗', '零基础能参加吗', '零基础能学吗', '我完全没有基础', '我什么都不会可以进吗', '什么都不会能加入吗', '完全零基础能进吗', '零基础进去跟得上吗', '什么基础都没有能进吗', '不会写代码能进吗', '不会编程能加入吗', '没有编程基础能学吗', '没有技术基础可以吗', '一点基础也没有可以吗', '从零开始学可以吗', '零基础学得会吗', '零基础好学吗', '零基础能跟上吗', '零基础会不会跟不上']
      },
      requirement: {
        keywords: ['要求高吗', '条件高吗', '门槛高吗', '招新条件', '招新要求', '入社要求', '加入条件', '需要什么条件', '看重什么', '看什么', '选拔标准', '招人要求', '需要会什么', '要会什么', '要懂什么', '成绩不好', '成绩差', '成绩一般', '学习不好', '学业不好'],
        patterns: ['加入科技社有什么要求', '进科技社有什么要求', '招新有什么要求', '招新有什么门槛', '招新有什么条件', '招新门槛是什么', '招新条件是什么', '招新要求是什么', '入社要求是什么', '加入需要什么条件', '需要满足什么条件', '有什么硬性要求', '要求高不高', '门槛高不高', '看重哪些方面', '看重什么东西', '最看重什么', '需要什么能力', '需要什么技能', '需要会编程吗', '要会编程吗', '要懂电脑吗', '要会什么技能', '成绩不好可以加入吗', '成绩差能进吗', '学习不好能进吗', '成绩一般能进吗', '成绩不好能参加吗']
      },
      fee: {
        keywords: ['经费', '开销', '花销', '花费', '资费', '款项', '入社费', '报名费', '培训费', '交费', '缴费', '付费', '纳费', '无偿', '免收', '不收钱', '不用钱', '花钱', '花多少钱', '要花钱吗', '自费', '公费', '费用自理', '报销', '退费'],
        patterns: ['要不要收费', '需要交费吗', '需要缴费吗', '要缴费吗', '要不要交费', '入社要交费吗', '加入要收费吗', '参加活动要收费吗', '活动要收费吗', '社团活动收费吗', '需要花费多少钱', '要花多少钱', '有没有额外费用', '有没有其他费用', '除了社团费还要交什么', '培训费用谁出', '培训费谁承担', '比赛费用谁出', '比赛要自己出钱吗', '要自己掏钱吗', '需要自费吗']
      },
      device: {
        keywords: ['仪器', '器材', '装置', '设施', '装备', '硬件', '电脑设备', '教学设备', '教学器材', 'vr眼镜', 'vr设备', '虚拟现实', 'vr体验', '要买什么', '需要买什么', '需要带什么', '自备', '自带设备', '学校提供吗', '学校提供设备吗', '谁提供设备', '设备谁买', '要自己准备', '准备器材', '准备设备'],
        patterns: ['社团有哪些设备', '社团设备有哪些', '设备是学校提供吗', '设备需要自己买吗', '设备要自己准备吗', '需要自己准备设备吗', '需要自己带设备吗', '要带自己的电脑吗', '电脑是学校提供吗', '无人机是学校提供吗', '机器人套件是学校提供吗', '套件是学校提供吗', '需要购买什么设备', '要买什么设备', '要准备哪些东西', '活动需要带什么', '需要带什么东西', '需要自带什么', '需要自己买什么', '有电脑与无人机吗', '有电脑和无人机吗', '电脑和无人机都有吗', '学校提供电脑和无人机吗', '有电脑吗', '有没有电脑', '学校有电脑吗', '社团有电脑吗', '电脑需要自己买吗', '电脑要自己带吗', '有电脑吗', '学校有电脑设备吗', '有vr吗', '有vr眼镜吗', '社团有vr眼镜吗', '学校有vr吗', 'vr眼镜是学校提供的吗', 'vr眼镜能体验吗', '可以玩vr眼镜吗', 'vr设备有什么']
      },
      about: {
        keywords: ['社团概况', '社团简介', '社团性质', '社团类型', '什么性质', '什么类型', '什么样的社团', '宗旨', '理念', '初心', '目标', '定位', '使命', '科技社怎么样', '这个社团怎么样', '你们社团怎么样', '社团整体', '社团氛围', '氛围', '风气'],
        patterns: ['科技社是一个什么社团', '科技社是什么样的社团', '你们是一个什么样的社团', '你们社团是什么样的', '你们社团是做什么的', '你们社团主要做什么', '你们社团主要干什么', '你们社团是干什么的', '你们社团搞什么的', '科技社主要搞什么', '科技社主要做什么', '科技社主要学什么', '科技社是学什么的', '社团是学什么的', '社团主要是干什么的', '社团平时是干什么的', '能介绍一下科技社吗', '能介绍一下你们社团吗', '能否介绍一下你们社团', '麻烦介绍一下你们社团', '请介绍一下科技社', '说说你们社团', '聊聊你们社团', '你们社团有什么特点', '你们社团怎么样啊', '科技社好玩吗', '科技社有意思吗', '科技社氛围怎么样', '社团氛围好不好', '这个社团值得加入吗', '科技社值得去吗', '科技社靠谱吗', '科技社厉害吗', '科技社牛吗', '科技社强不强', '科技社好不好', '科技社怎么样呀', '你们社团好不好', '你们社团厉害吗', '你们社团到底怎么样', '科技社到底怎么样', '科技社的宗旨是什么', '社团的宗旨是什么', '科技社的理念是什么', '社团的理念是什么', '科技社的定位是什么', '社团的定位是什么', '科技社的使命是什么', '社团的初心是什么', '社团的目标是什么']
      },
      history: {
        keywords: ['创办', '创立', '创建', '建立', '诞生', '成立时间', '建社时间', '办了多少年', '办多久了', '有多少年', '几年历史', '多久历史', '哪一年', '哪年建的', '谁创办的', '谁创建的', '谁建立的', '谁办的', '谁创立的', '悠久'],
        patterns: ['科技社是什么时候成立的', '科技社成立多久了', '科技社有多少年历史', '科技社是哪一年成立的', '科技社是哪年创办的', '社团是什么时候创办的', '社团是什么时候建立的', '社团是哪一年创立的', '这个社团成立多久了', '科技社办了几年了', '科技社办了多久', '科技社成立几年了', '科技社历史有多久', '科技社的历史', '成立有多少年了', '社团成立时间是什么时候', '科技社谁创办的', '科技社是谁创立的', '这个社团是谁建的']
      },
      members_list: {
        keywords: ['成员有哪些', '成员有谁', '社员有哪些', '社员名单', '社员有谁', '有多少社员', '几个人', '多少人', '人数', '成员人数', '社团人数', '成员构成', '有哪些社员', '社团成员', '有哪些人', '分别是谁', '都是谁'],
        patterns: ['科技社有多少人', '科技社有多少成员', '科技社有多少社员', '社团一共有多少人', '社团有多少人', '社团成员都有谁', '社团成员有哪些人', '科技社的成员有哪些', '科技社成员名单', '科技社成员都有谁', '成员都有哪些人', '社团里有哪些成员', '社团里都有谁', '社团都有哪些人', '社团成员有几个人', '一共有多少成员', '目前有多少成员', '成员一共有多少', '成员都有谁', '社员都有谁', '社员有哪些人', '社员名单是什么', '成员名单有哪些', '社团有哪些成员', '社团有哪些社员', '介绍下社团成员', '介绍一下社团成员', '社团成员分别是谁']
      },
      president: {
        keywords: ['最高负责人', '社长叫什么名字', '社长是谁', '副社长是谁', '社长名字', '副社长的名字', '技术部长', '技术部部长', '两位社长', '两个社长', '社长和副社长', '社长副社长', '管事的', '管事的是谁', '谁负责', '谁管事', '谁当家', '社长是哪位', '社长是哪位同学', '社长哪个班', '社长几班', '副社长哪个班', '社长是谁啊', '谁当社长', '谁是社长', '谁当副社长', '谁是副社长'],
        patterns: ['科技社社长是谁', '科技社的社长是谁', '科技社社长叫什么', '科技社社长叫什么名字', '社长是谁啊', '社长是哪位', '社长是哪个', '社长叫什么名字啊', '谁是社长啊', '谁是副社长啊', '副社长是谁啊', '副社长叫什么', '副社长叫什么名字', '负责人是谁啊', '社团负责人是谁', '社团的负责人是谁', '社长和副社长分别是谁', '两位社长是谁', '两位社长叫什么', '社长和副社长叫什么', '技术部部长是谁', '技术部长是谁啊', '谁负责科技社', '科技社谁负责', '科技社谁管事']
      },
      department: {
        keywords: ['技术部分', '其他部门', '别的部门', '部门有哪些', '部门有几个', '有几个部门', '有多少部门', '宣传部', '组织部', '秘书部', '外联部', '财务部', '分支', '分部门', '技术部门', '技术组', '分几个部门', '分多少个部门', '有没有别的组', '只有技术部吗'],
        patterns: ['科技社有哪些部门', '科技社有几个部门', '社团有哪些部门', '社团有几个部门', '社团分几个部门', '社团有哪些分组', '科技社有哪些分组', '科技社分几个组', '有没有其他部门', '有其他部门吗', '除了技术部还有别的吗', '只有技术部吗', '科技社有几个组', '科技社有宣传部吗', '科技社有组织部吗', '社团部门怎么分', '部门是怎么分的', '部门怎么划分', '有哪些小组', '分哪些组', '分几个小组']
      },
      feature: {
        keywords: ['特色是什么', '有什么特色', '特别之处', '与众不同', '优势', '好处', '亮点', '优点', '长处', '强项', '特长', '吸引力', '为什么加入', '为什么选', '理由', '值不值得', '值得参加吗', '有什么好', '哪好', '强在哪', '厉害在哪', '牛在哪', '特别在哪', '独特', '独到', '区别', '不同点', '跟别的社团有什么不同', '和其他社团有什么不同'],
        patterns: ['科技社有什么特色', '科技社的特色是什么', '科技社有什么特别的地方', '科技社有什么优势', '科技社的亮点是什么', '科技社跟其他社团有什么不同', '科技社和别的社团有什么不一样', '科技社有什么与众不同的地方', '为什么要加入科技社', '为什么选择科技社', '加入科技社有什么好处', '加入科技社的理由是什么', '科技社值得加入吗', '科技社值得去吗', '科技社值不值得进', '科技社有什么吸引力', '科技社强在哪里', '科技社厉害在哪里', '科技社独特在哪里', '科技社和别的社团有什么区别', '你们社团有什么特别之处', '你们社团有什么优势', '你们社团有什么亮点']
      },
      activity_content: {
        keywords: ['平时活动', '活动内容', '活动安排', '日常安排', '近期活动', '平时干嘛', '平时做什么', '平时都干嘛', '平时都做什么', '活动做什么', '活动干什么', '有什么活动', '活动有哪些', '有哪些活动', '活动项目', '社团日常', '日常活动', '活动计划', '活动流程', '平时有哪些活动', '社团活动有哪些', '一般做什么', '一般都做什么', '进去之后做什么', '进去以后做什么', '进来之后做什么', '进来做什么', '参加活动做什么', '主要做什么', '进去之后主要做什么', '进去以后主要做什么', '加入之后主要做什么'],
        patterns: ['科技社平时有什么活动', '科技社平时都做什么', '科技社平时做什么', '科技社活动有哪些', '科技社有什么活动', '社团平时有什么活动', '社团平时都做些什么', '社团日常活动有哪些', '社团日常活动是什么', '平时社团活动内容是什么', '社团活动内容有哪些', '社团活动安排是什么', '近期有什么活动安排', '最近有什么活动吗', '接下来有什么安排', '活动内容是什么呀', '进社团之后做什么', '加入之后做什么', '进去之后主要做什么', '进社以后可以做什么', '社团一般活动是什么', '平时都搞些什么活动', '平时搞什么活动', '活动一般做什么', '科技社都搞什么活动']
      },
      time: {
        keywords: ['几点', '几点钟', '什么时候', '时间安排', '每周什么时候', '周几有活动', '周几活动', '中午几点', '下午几点', '什么时段', '活动时间表', '时间表', '活动几点', '几点开始', '几点结束', '几点到几点', '多久一次', '一周几次', '一周活动几次', '每天都活动吗', '每天都有活动吗', '放学后活动吗', '周末活动吗', '周末有活动吗', '假期有活动吗', '寒暑假有活动吗'],
        patterns: ['科技社什么时候活动', '科技社活动时间是什么时候', '科技社活动时间是几点', '社团活动时间是几点', '社团活动一般几点', '社团一般什么时候活动', '活动一般在什么时候', '平时几点活动', '几点到几点活动', '中午活动是几点', '下午活动是几点', '放学后还有活动吗', '活动是一周几次', '一周有几次活动', '活动频率是怎样的', '每天都有活动吗', '科技社周末有活动吗', '周末有活动吗', '活动时间怎么安排', '活动怎么安排的', '活动安排时间', '什么时候可以去活动室', '什么时候可以去社团', '都是什么时候活动', '一般什么时候活动']
      },
      location: {
        keywords: ['活动地点在哪', '活动室在哪里', '活动室在哪', '在哪里活动', '活动在哪', '在哪栋楼', '哪栋楼', '几楼', '哪个楼', '哪个教室', '哪间教室', '哪一间', '什么地方', '在哪里举行', '在哪举办', '哪里活动', '活动场所', '地点是哪里', '具体地点', '具体位置', '学校哪里', '学校什么地方', '综合实践活动室在哪', '高二楼在哪', '在哪活动室'],
        patterns: ['科技社活动地点在哪', '科技社活动在哪里', '科技社在哪里活动', '活动地点在哪里', '活动地点是哪里', '活动室在哪里', '活动室在哪个楼', '活动室在几楼', '综合实践活动室在哪里', '综合实践活动室在哪', '科技社在哪栋楼', '科技社在几楼', '科技社在哪个教室', '社团在哪里', '你们社团在哪里', '你们在哪里', '在哪里找你们', '去哪找你们', '去哪里找你们', '活动地点怎么走', '怎么走到活动室', '活动室怎么走', '具体在哪个位置', '具体在哪里活动', '平时在哪里活动', '一般在哪里活动']
      },
      awards: {
        keywords: ['获奖情况', '获奖记录', '获奖经历', '获奖名单', '得了什么奖', '得奖吗', '获奖吗', '获奖多吗', '得过奖吗', '拿过奖吗', '获得过什么奖', '获得过哪些奖', '获得什么奖', '获得奖项', '比赛成绩', '竞赛成绩', '拿过什么名次', '拿过第几名', '得过第几名', '获奖等级', '奖有什么', '什么奖', '二等奖', '冠军', '亚军', '排第几', '多久拿一次奖'],
        patterns: ['科技社拿过哪些奖', '科技社获得过哪些奖', '科技社获过什么奖', '科技社得过什么奖', '科技社获奖情况怎么样', '科技社获奖多吗', '科技社拿过什么名次', '科技社拿过什么奖', '科技社比赛成绩怎么样', '科技社比赛拿过什么奖', '科技社比赛成绩如何', '科技社有什么荣誉', '科技社有什么获奖', '社团获奖情况', '社团拿过哪些奖', '社团获得过哪些奖', '社团得过什么奖', '社团获过什么奖', '社团拿过什么名次', '社团比赛成绩怎么样', '你们拿过什么奖', '你们获过什么奖', '你们得过什么奖', '你们获奖多吗', '你们比赛成绩怎么样', '拿过哪些奖啊', '拿过什么奖啊', '获得过什么荣誉', '有什么获奖经历', '有哪些获奖经历', '获奖经历有哪些']
      },
      competitions: {
        keywords: ['参加比赛', '打比赛', '比赛项目', '比赛类型', '都参加什么比赛', '参加哪些比赛', '有哪些比赛', '什么比赛', '比赛有哪些', '机器人比赛', '无人机比赛', '比赛有什么', '参加什么竞赛', '竞赛有哪些', '赛事有哪些', '比哪些赛', '比什么赛', '外出比赛', '出去比赛', '校外比赛', '省级比赛', '市级比赛', '全国比赛', '省赛', '市赛', '国赛'],
        patterns: ['科技社参加什么比赛', '科技社会参加哪些比赛', '科技社都打什么比赛', '科技社能打哪些比赛', '科技社打什么比赛', '科技社参加什么竞赛', '社团参加什么比赛', '社团会打什么比赛', '社团参加哪些比赛', '你们参加什么比赛', '你们打什么比赛', '平时打什么比赛', '能参加什么比赛', '会参加哪些比赛', '有哪些比赛可以参加', '比赛有哪些呀', '都参加些什么比赛', '会不会出去比赛', '会去外面比赛吗', '比赛在哪参加', '比赛在哪里参加', '参加的是哪些比赛']
      },
      learn: {
        keywords: ['学习内容', '学什么内容', '学习哪些', '可以学什么', '能学到什么', '都学什么', '都学些啥', '主要学习什么', '主要学什么', '能学什么', '学点什么', '可以学到什么', '教什么', '教哪些', '开什么课', '课程内容', '课程有哪些', '有哪些课程', '学习方向', '学什么好', '能学到哪些', '学哪些内容', '学啥呀', '学些啥', '主要教什么', '平时教什么', '平时学什么', '能学哪些东西', '能学什么东西', '能学习什么', '可以学习什么', '学习哪些知识', '学哪方面的内容'],
        patterns: ['科技社主要学习什么', '科技社主要学什么', '科技社主要教什么', '科技社能学什么', '科技社可以学什么', '科技社都学些什么', '科技社平时学什么', '科技社学习内容是什么', '科技社学习内容有哪些', '科技社有哪些课程', '科技社开什么课', '社团主要学什么', '社团主要学习什么', '社团都学些什么', '社团平时学什么', '社团能学到什么', '社团可以学什么', '社团教什么', '社团有哪些学习内容', '加入科技社能学到什么', '加入能学到什么', '来到科技社能学到什么', '进去能学到什么', '进去主要学什么', '进去可以学什么', '能学到哪些东西', '能学到什么东西', '都教些什么内容', '主要学习哪些方面', '主要学哪些东西']
      },
      programming: {
        keywords: ['学python', 'python', '写代码', '敲代码', '编程开发', '编码', '代码', '程序编写', '软件开发', '编程学习', '学写代码', '学敲代码', '编程教什么', 'python教吗', 'python学什么', '编程方向', '程序开发', '编程难不难', '编程难学吗', '编程好不好学', '代码好不好写'],
        patterns: ['科技社编程学什么', '科技社编程难吗', '科技社编程好学吗', '科技社教什么编程语言', '科技社教编程吗', '科技社有编程课吗', '编程方向学什么', '编程要学什么', '编程学哪些内容', '编程主要学什么', '编程一般学什么', '编程基础学什么', '编程是不是很难', '编程难学吗', '编程好不好学', '学编程难不难', '学编程难吗', '学编程要多久', 'python难学吗', 'python好学吗', 'python要学多久', 'python学什么内容', 'python是什么语言', 'python用来做什么', '写代码难吗', '写代码好学吗', '敲代码难吗', '不会写代码怎么办', 'web开发学什么', 'app开发学什么']
      },
      robot: {
        keywords: ['机器人方向', '机器人编程', '机器人课程', '机器人学习', '机器人怎么学', '机器人入门', '学机器人', '玩机器人', '机器人好玩吗', '机器人难学吗', '机器人需要基础吗', '搭建机器人', '组装机器人', '机器人套件', 'arduino', '智能车', '机械臂', '图形化编程', '图形化编程难吗', '图形化软件', '机器人软件', '机器人配件', '配件', '搭建', '组装'],
        patterns: ['科技社机器人怎么学', '科技社机器人学什么', '科技社机器人难吗', '科技社机器人好学吗', '机器人方向学什么', '机器人方向主要学什么', '机器人入门学什么', '机器人先学什么好', '学机器人难吗', '学机器人要多久', '机器人好不好学', '机器人需要编程基础吗', '机器人编程难不难', '机器人是用什么软件', '机器人套件用什么软件', '图形化编程好学吗', '图形化编程要学多久', '图形化编程难学吗', '图形化编程是什么东西', '多久能学会图形化编程', '三天能学会图形化编程吗', '机器人是搭建什么', '机器人要自己组装吗', '机器人先认识什么配件', '机械臂是学什么的', '智能车是学什么的']
      },
      drone: {
        keywords: ['无人机方向', '学无人机', '无人机课程', '无人机好玩吗', '无人机难学吗', '无人机怎么学', '无人机入门', '无人机要基础吗', '无人机学习', '无人机要买吗', '玩无人机', '飞无人机', '无人机操控', '球型无人机', '球形无人机', '无人机是学什么的', '无人机教什么', '无人机有什么'],
        patterns: ['科技社无人机怎么学', '科技社无人机学什么', '科技社无人机难吗', '科技社无人机好学吗', '无人机方向学什么', '无人机入门学什么', '学无人机难吗', '学无人机要多久', '无人机好不好学', '无人机需要基础吗', '无人机需要自己买吗', '无人机是学校提供吗', '玩无人机难不难', '飞无人机难吗', '无人机基础入门是什么', '无人机进去就能学吗', '球型无人机是什么', '球形无人机是什么', '无人机主要学什么', '无人机教什么内容']
      },
      ai: {
        keywords: ['ai方向', '人工智能方向', '学人工智能', '学ai', '人工智能学什么', 'ai学什么', '人工智能难吗', 'ai难吗', '人工智能好学吗', '机器学习', '深度学习', '神经网络', '机器学习学什么', '深度学习学什么', '人工智能教什么', 'ai教什么', '有ai方向吗', '有ai吗', '人工智能是什么', 'ai是什么', '人工智能有什么用', '学ai要基础吗'],
        patterns: ['科技社有ai吗', '科技社有人工智能吗', '科技社ai学什么', '科技社人工智能学什么', '人工智能方向学什么', 'ai方向学什么', '学ai难吗', '学人工智能难吗', '人工智能好学吗', 'ai好学吗', '人工智能要什么基础', '学ai要会编程吗', '机器学习学什么内容', '深度学习学什么内容', '神经网络是什么东西', '人工智能能学什么', 'ai主要学什么', '人工智能主要学什么', '科技社教ai吗', '科技社教人工智能吗']
      },
      stm32: {
        keywords: ['单片机', 'stm32', 'stm32开发板', '开发板', '开发板要买吗', '开发板要自己买吗', '开发板谁买', '单片机怎么学', 'stm32是学什么的', 'stm32学什么', 'stm32难吗', '单片机难吗', '电路板', '画电路板', '嘉立创', 'eda', '超声波测距仪', '超声波', '测距仪', '作品', '代表作', '代表作是什么', '做过什么', '做过什么东西', '有什么作品', '开发板怎么学', '开发板学什么', '开发板是什么'],
        patterns: ['科技社有stm32吗', '科技社stm32学什么', '科技社单片机学什么', 'stm32开发板要自己买吗', 'stm32开发板是学校提供吗', '开发板要自己准备吗', '开发板是学校买的吗', '单片机开发板谁提供', '科技社有什么作品', '科技社做过什么作品', '科技社的代表作品是什么', '你们做过什么东西', '你们有什么作品', '超声波测距仪是谁做的', '超声波测距仪怎么做的', '嘉立创eda是什么', '怎么在嘉立创画电路板', 'stm32难学吗', 'stm32好学吗', '单片机好学吗', '开发板好学吗']
      },
      difficulty: {
        keywords: ['难度', '难易', '难不难', '难学吗', '好学吗', '难吗', '很难吗', '会不会很难', '学得会吗', '学得会', '能学会吗', '跟得上吗', '跟不上怎么办', '太难了', '学不懂', '听不懂', '有天赋', '需要天赋', '需要智商', '吃力吗', '会不会吃力', '学习难度', '难度大吗', '难度高吗', '有门槛吗', '难上手吗', '上手难吗', '好上手吗', '容易学吗', '容易上手吗'],
        patterns: ['科技社难吗', '科技社难不难', '科技社好学吗', '科技社难学吗', '科技社学习难吗', '科技社的东西难学吗', '科技社好不好学', '科技社容易学吗', '科技社难上手吗', '科技社好上手吗', '学起来难吗', '学起来会不会很难', '我学得会吗', '我能学会吗', '我能学得会吗', '会不会学不会', '跟不上进度怎么办', '学习吃力吗', '学这些会很难吗', '需要天赋吗', '需要很聪明吗', '零基础会不会很难', '这些技术难不难', '这些好学吗', '是不是很难学', '难不难学啊', '能学得会吗', '我能不能学会', '我基础不好跟得上吗']
      },
      grade_target: {
        keywords: ['高一', '高二', '高三', '初中', '初中生', '高中生', '几年级', '什么年级', '哪些年级', '年级', '招生对象', '招新对象', '招生年级', '招哪几年级', '只招高一吗', '只招高二吗', '招高三吗', '招初中生吗', '招初中吗', '初三', '初一', '初二', '高一新生', '高二学生', '高三学生', '年龄限制', '年龄要求', '几岁', '多大', '岁数', '年纪', '未成年人', '未成年', '成年', '超龄'],
        patterns: ['科技社招几年级', '科技社招哪些年级', '科技社招什么年级', '科技社招生对象是什么', '科技社招新对象是谁', '科技社只招高一吗', '科技社只招高二吗', '科技社招高三吗', '科技社招初中生吗', '科技社招初中吗', '科技社招高一吗', '科技社招高二吗', '招不招高一', '招不招高二', '招不招高三', '高一学生可以加入吗', '高二学生可以加入吗', '高三学生可以加入吗', '高三还能参加吗', '高三还能进吗', '初中生可以加入吗', '初中生能进吗', '初中可以加入吗', '只招高中生吗', '招初中毕业生吗', '几岁可以加入', '多大可以加入', '有年龄限制吗', '年龄有限制吗', '未满十八岁可以吗', '未成年可以参加吗', '高一新生能进吗', '我是高一学生可以吗', '我是高二学生能进吗', '我高三了还能加入吗', '我高三了能参加吗', '我读高三能进吗', '我读高一能进吗', '我读高二能加入吗', '高一高二都能进吗', '招新高一学生吗', '招新高二学生吗', '招新高三学生吗', '招收高一学生吗', '招收高二学生吗', '招收高三学生吗', '是否招收高一学生', '是否招收高二学生', '招不招高一学生', '招不招高二学生', '招高一学生吗', '收高一学生吗', '收高二学生吗', '要高一学生吗', '招新高一吗', '招新高二吗', '招新高三吗']
      },
      contact: {
        keywords: ['联系方式', '怎么联系', '联系谁', '找谁', '邮箱', '电子邮箱', '邮件', '发邮件', '邮箱地址', '邮箱号', '微信', '微信号', 'qq', 'qq号', '二维码', '扫码', '公众号', '官方公众号', '官方微信', '私信', '留言', '电话', '手机号', '怎么找社长', '联系社长', '怎么找你们', '怎么联系你们', '怎么联系社长', '加微信', '加qq', '邮箱是什么', '邮箱是多少', '二维码在哪', '二维码在哪里', '二维码怎么扫', '在哪里扫码', '群二维码'],
        patterns: ['科技社的联系方式是什么', '科技社怎么联系', '科技社怎么联系你们', '怎么联系科技社', '联系科技社的方式', '联系方式有哪些', '有什么联系方式', '怎么找你们社团', '怎么找到你们', '怎么加你们微信', '怎么加你的微信', '加你们的微信', '加你们qq', '社长微信是多少', '社长qq是多少', '社长邮箱是多少', '社长电话是多少', '邮箱地址是什么', '邮箱是多少呀', '邮件发到哪里', '发邮件给谁', '发邮件到哪', '二维码在哪里', '二维码怎么扫', '扫码在哪里扫', '在哪里扫码', '公众号是多少', '公众号叫什么名字', '有官方公众号吗', '有公众号吗', '怎么私信你们', '能给个联系方式吗', '留个联系方式', '联系方式给一下', '怎么找到社长', '怎么联系到社长', '怎么联系到你们']
      },
      wechat_group: {
        keywords: ['微信群', 'qq群', '群', '群号', '群二维码', '加群', '进群', '入群', '交流群', '招新群', '官方群', '群聊', '群在哪里', '群怎么加', '有群吗', '群号多少', '进群要钱吗', '没有群吗'],
        patterns: ['科技社有微信群吗', '科技社有qq群吗', '科技社有群吗', '有微信群吗', '有qq群吗', '微信群是多少', 'qq群是多少', '群号是多少', '怎么进群', '怎么加群', '怎么加入群', '群怎么进', '群怎么加', '可以进群吗', '能拉我进群吗', '拉我进群', '怎么被拉进群', '群二维码是什么', '有招新群吗', '有交流群吗', '有没有官方群', '群是谁建的', '群主是谁']
      },
      join_process: {
        keywords: ['流程', '步骤', '怎么报名', '报名流程', '入社流程', '加入流程', '报名步骤', '手续', '材料', '报名材料', '什么材料', '哪些材料', '准备什么材料', '准备哪些材料', '需要什么材料', '要带什么材料', '报名手续', '入社手续', '加入手续', '入社步骤', '加入步骤', '报名方法', '入社方式', '加入方式', '怎么申请', '申请流程', '申请方式', '如何报名', '在哪报名', '报名入口', '扫码报名', '报名要带什么', '报名材料', '需要什么材料', '需要准备什么材料', '要准备什么材料', '怎么操作', '如何操作', '几步骤', '分几步', '具体流程', '具体步骤'],
        patterns: ['加入科技社的流程是什么', '加入科技社要几步', '加入科技社怎么操作', '入社流程是什么', '入社流程是怎样的', '入社步骤是什么', '报名流程是什么', '报名流程是怎样的', '报名步骤是什么', '加入流程是怎样的', '加入流程是什么', '具体流程是怎样的', '加入需要走什么流程', '报名要怎么做', '怎么报名加入', '怎么申请加入科技社', '在哪里报名', '去哪报名', '报名要准备什么', '报名需要什么材料', '报名要带什么东西', '报名要不要带证件', '报名入口在哪里', '报名入口在哪', '怎么扫码报名', '扫码之后做什么', '报名之后做什么', '报名以后干嘛', '报名完了做什么', '入社分几步', '需要准备哪些材料', '需要准备什么材料', '要准备哪些材料', '需要办理什么手续', '办理什么手续', '入社需要什么手续', '加入需要什么手续', '怎么办理入社', '怎么办理加入', '报名需要什么手续']
      },
      visit: {
        keywords: ['参观', '观摩', '旁听', '试听', '试玩', '体验', '体验一下', '去看看', '来看一下', '去玩', '参观一下', '参观社团', '能去吗', '可以去吗', '能来吗', '我可以去吗', '我可以来吗', '能不能去', '能不能来', '能去参观吗', '能去体验吗', '可以旁听吗', '可以试听吗', '能试玩吗', '先去看看', '想先看看', '先去体验一下', '先体验一下', '能随便来吗', '外人可以来吗'],
        patterns: ['可以去科技社看看吗', '能去科技社参观吗', '科技社可以参观吗', '科技社让不让参观', '社团可以参观吗', '能去活动室看看吗', '可以去活动室吗', '能到活动室参观吗', '先去活动室看看可以吗', '能旁听吗', '可以旁听吗', '可以试听吗', '能试玩吗', '可以试玩吗', '能先体验一下吗', '可以先体验吗', '我想去体验一下', '我想去参观一下', '我能去参观吗', '我能去看看吗', '我可以去看看吗', '我能不能去看看', '能不能去活动室看看', '可以去参观吗', '能去参观吗', '能去看看吗', '可以过去看看吗', '能不能过去看看', '可以来活动室吗', '我能来活动室吗', '可以随便参观吗', '没有报名能去吗', '没报名可以去吗', '外来人员可以参观吗', '外人可以参观吗', '非社员可以参观吗', '家长可以参观吗', '家长能来参观吗', '家长可以来吗', '校外人员可以参观吗', '没有加入可以参观吗', '没加入能参观吗', '外人可以来吗', '校外可以来吗']
      },
      girl: {
        keywords: ['女生', '女孩', '女孩子', '女同学', '女性', '男生', '男孩子', '男同学', '性别', '女的', '男的'],
        patterns: ['女生可以参加吗', '女生能进吗', '只招男生吗', '有女生吗', '女生适合学吗', '女生能加入吗', '女生可以吗', '招女生吗', '女生能学编程吗', '女生适合学编程吗', '女生能玩机器人吗', '女生能飞无人机吗', '只收男生吗', '男生可以参加吗', '男生能进吗']
      },
      study_impact: {
        keywords: ['影响学习', '耽误学习', '影响成绩', '耽误成绩', '影响学业', '耽误学业', '影响功课', '耽误功课', '影响课业', '耽误课业', '学习会不会下降', '成绩会不会下降', '影响写作业', '耽误写作业', '占用学习时间', '占用时间', '学习压力', '学习紧张', '学习忙', '作业多', '怕影响学习', '担心影响学习', '怕耽误学习', '耽误正课', '影响正课'],
        patterns: ['参加科技社会影响学习吗', '加入科技社会影响学习吗', '进科技社会耽误学习吗', '社团会影响学习吗', '社团会耽误学习吗', '参加社团影响成绩吗', '加社团会影响成绩吗', '会影响学习吗', '会不会耽误学习', '会不会影响学习', '会不会影响成绩', '耽误学习吗', '影响学业吗', '影响功课吗', '耽误课业吗', '作业多还能参加吗', '学习压力大能参加吗', '快考试了还能参加吗', '考试期间有活动吗', '会占用很多时间吗', '要花很多时间吗', '每周要花多少时间', '占用学习时间吗', '学习紧张能参加吗', '学习忙能参加吗']
      },
      choose: {
        keywords: ['不知道学什么', '不知道选什么', '选方向', '选什么', '学哪个', '学哪一个', '选哪个', '选哪一个', '先学什么', '从哪开始', '从哪学起', '从哪开始学', '入门学什么', '入门先学什么', '新手学什么', '初学者学什么', '零基础先学什么', '零基础学什么', '不知道选哪个好', '不知道学哪个好', '我该学什么', '我该选什么', '建议学什么', '推荐学什么', '学什么好', '哪个方向好', '哪个方向适合我', '适合学什么', '适合学哪个', '有什么推荐', '求推荐', '推荐一下', '新手', '初学者', '从哪学起', '从哪开始学', '怎么开始学', '从哪入手', '从何下手', '该怎么开始', '从哪入手学', '从哪开始比较好'],
        patterns: ['不知道学什么好', '不知道选什么方向', '不知道选哪个方向', '选什么方向好', '选哪个方向好', '我该选什么方向', '我应该学什么', '我应该选什么', '我应该从哪开始', '从哪开始学比较好', '先学哪个比较好', '先学什么比较好', '学什么比较容易', '学什么比较有趣', '学什么比较有前途', '哪个方向比较容易', '哪个方向比较好学', '哪个方向适合零基础', '推荐学什么方向', '有什么方向推荐', '有什么推荐的方向', '初学者先学什么好', '新手先学哪个', '完全不知道学什么', '不懂选哪个方向', '应该先学什么', '应该先学哪个']
      },
      ability: {
        keywords: ['你能做什么', '你会什么', '你能干嘛', '你能干什么', '你有什么功能', '有什么功能', '你能帮我什么', '能帮我什么', '可以问你什么', '能问什么', '可以问什么', '你能回答什么', '你能回答哪些问题', '你知道什么', '能问你什么', '可以问你哪些', '你能做什么事', '你会干什么', '你能干嘛的', '你有什么用', '你能回答什么问题', '你可以回答什么', '能问哪些问题', '可以问哪些问题', '你能帮我做什么', '你可以帮我什么', '你会回答什么'],
        patterns: ['你能做什么呀', '你能做些什么', '你都可以做什么', '你可以做什么', '你能帮我做什么事', '你能帮我什么忙', '你能帮我解答什么', '你可以帮我解答什么', '你能回答什么问题', '你能回答哪些问题', '可以问你什么问题', '能问你什么问题', '有什么问题可以问你', '我可以问你什么', '我可以问你哪些问题', '你能回答什么内容', '你都懂什么', '你知道哪些东西', '你都了解什么', '你都懂些什么', '你可以回答哪些问题', '你能给我什么帮助', '你能提供什么帮助', '你有什么本领', '你的功能是什么', '你有哪些功能']
      },
      see_real: {
        keywords: ['真实人物', '真实的人', '真人', '见面', '本人', '真面目', '真身', '真容', '本人照片', '真人照片', '你照片', '你的照片', '露脸', '见你', '见到你', '见到真人', '面基', '线下', '线下见', '哪个班', '几班', '高二几班', '哪班', '哪个班级', '来找你', '去找你', '找你玩', '看看真人', '看到真人', '看到你', '看看你', '你人在哪', '你在哪', '你在哪里', '你在哪个教室', '能见到你吗', '能见你吗', '能来找你吗', '能去找你吗', '可以去找你吗', '在哪能找到你', '社长在哪个班', '社长几班', '社长在几班', '社长他们几班', '社长哪个班', '真实长相', '你长什么样', '你长啥样', '你长什么样子'],
        patterns: ['你真人长什么样', '你真人长啥样', '你本人长什么样', '你本人长啥样', '能见到你真人吗', '可以看到你真人吗', '我想见你', '想见你真人', '你人在哪里', '你人在哪呢', '你在哪个班呀', '你在几班呀', '你高二几班', '你读几班', '我可以在哪找你', '怎么找到你', '去哪找你玩', '可以去找你玩吗', '我能去找你吗', '能去找你吗', '能来找你吗', '可以来找你吗', '社长在哪个班', '社长在几班', '社长和高二几班', '社长他们是几班的', '社长读几班', '社长在哪个教室', '社长长什么样', '社长的真人', '社长本人', '能看到你的照片吗', '有你的照片吗', '发张你的照片', '给我看看你的照片', '看看你的真实长相', '你的真容是什么', '可以见面吗', '能见面吗', '真人可以见面吗', '能见到你本人吗', '可以见到你本人吗', '可以当面见到你吗', '能当面见吗', '可以当面见吗', '可以线下见面吗', '能线下见面吗', '社长他们在哪个班', '社长他们在几班', '社长他们在哪个教室', '社长他们读几班', '社长他们高二几班', '社长和高二一班', '社长高二一班', '社长高二1班', '社长在高二几班']
      }
    };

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
      const extra = AI_KB_EXTRA[AI_KB[i].id];
      if (extra) {
        AI_KB[i].keywords = (AI_KB[i].keywords || []).concat(extra.keywords || []);
        AI_KB[i].patterns = (AI_KB[i].patterns || []).concat(extra.patterns || []);
      }
      AI_KB[i]._k = aiUniq((AI_KB[i].keywords || []).map(function (x) { return aiCanon(aiNormalize(x)); }));
      AI_KB[i]._p = aiUniq((AI_KB[i].patterns || []).map(function (x) { return aiCanon(aiNormalize(x)); }));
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
      const canon = aiCanon(text);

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

      // 吴思瀚 / 锣鼓社社长
      if (/吴思瀚/.test(canon)) {
        return '这个是高二3班的帅哥，他也是我们学校锣鼓社的社长';
      }
      if (/锣鼓社/.test(canon) && /(社长|负责人|老大|主席|谁|名字|叫什么|哪位)/.test(canon)) {
        return '锣鼓社的社长是吴思瀚～ 他是高二3班的帅哥！';
      }

      // 提到社长/罗俊淋时，夸他是最帅的人；问谁最帅也答社长
      const AI_HANDSOME_REPLY = '最帅的人当然是我们社长罗俊淋啦～ 平时折腾球型无人机和机器人搭建，人还帅！';
      if (/((?:^|[^副])社长|罗俊淋)/.test(canon) && /(最帅|谁帅|帅吗|帅不帅|帅哥|颜值)/.test(canon)) {
        return AI_HANDSOME_REPLY;
      }
      if (/(谁最帅|最帅的是谁|最帅的人是谁|谁是最帅|全社最帅|社团最帅|科技社最帅)/.test(canon)) {
        return AI_HANDSOME_REPLY;
      }

      // 问社长/副社长（或两位社长名字）拿过什么奖：ATC 季军和校内一等奖都是两位社长一起拿的
      if (/(社长|罗俊淋|江俊锐)/.test(canon) &&
          /(奖|获奖|荣誉|季军|殿军|冠军|名次|第几|成绩|拿过|得过|获得)/.test(canon)) {
        for (let i = 0; i < AI_KB.length; i++) {
          if (AI_KB[i].id === 'leader_awards') return aiPick(AI_KB[i].answers);
        }
      }

      // 提到社团成员名字时，直接说出对方身份/职位
      if (/罗俊淋/.test(canon) && /江俊锐/.test(canon)) {
        return '我们社长是罗俊淋，副社长是江俊锐～ 两人都兼技术部部长，罗俊淋还是我们社最帅的人，主要折腾球型无人机和机器人搭建，江俊锐也是球型无人机、机器人方向，还做前端开发。';
      }
      const AI_MEMBER_LEADERS = {
        '罗俊淋': ['罗俊淋是我们科技社的社长，也是全社最帅的人，还兼着技术部部长～ 主要折腾球型无人机和机器人搭建，有事可以找他聊！'],
        '江俊锐': ['江俊锐是我们科技社的副社长，也兼技术部部长～ 球型无人机、机器人都玩，还做前端开发，有问题可以找他！']
      };
      const AI_MEMBER_PLAIN_RE = /钟汉杰|吴涵欣|林佳琪|吴凌志|黄家仪|吴佳翼|吴奕纯|吴志豪|林彦洽|吴恩泽/;
      const aiMemberLeader = canon.match(/罗俊淋|江俊锐/);
      if (aiMemberLeader) {
        return aiPick(AI_MEMBER_LEADERS[aiMemberLeader[0]]);
      }
      const aiMemberPlain = canon.match(AI_MEMBER_PLAIN_RE);
      if (aiMemberPlain) {
        const aiMemberName = aiMemberPlain[0];
        return aiPick([
          aiMemberName + '是我们科技社的成员之一～ 平时一起搞机器人、无人机、编程这些，想认识的话活动时间来高二楼综合实践活动室！',
          aiMemberName + '是科技社的社员呀～ 和大家一块玩机器人、无人机、编程，人挺好相处的，来活动室就能见着！'
        ]);
      }

      // 问名字由来 / 名字含义 / 谁起的名字 / 是不是自愿的，直接按名字由来回答，避免被当成超纲
      const AI_NAME_ORIGIN_RE = /(?:(?:名字|姓名|这名|林智浩).{0,10}(?:由来|来源|来历|来由|起源|含义|意思|怎么来|咋来|从哪来|哪来的|怎么起|咋起|怎么取|咋取|谁起|谁取|谁给|谁定|谁想|谁帮|为什么叫|为啥叫|为何叫|怎么叫|咋叫))|(?:(?:为什么|为啥|为何|怎么|咋|谁).{0,8}(?:叫|起|取|定|想|给).{0,8}(?:林智浩|这个名字|这名|你的名字|你名字))|(?:(?:谁|谁给|谁帮|谁替).{0,8}(?:起|取|定|想|给).{0,6}(?:名字|名|林智浩))|(?:名字).{0,6}(?:什么意思|啥意思|含义|寓意)|(?:(?:你|您|林智浩|ai)?(?:为什么|为啥|为何|怎么|咋|凭啥)(?:会)?(?:在|来|出现|待|留|跑到|冒出来)(?:这里|这儿|这上面|这网页|这页面|这个网站|这|这呢))|(?:为什么|为啥|为何|怎么|咋)(?:会)?有(?:你|您|林智浩)|(?:谁|什么|是啥)(?:让|叫|派|安排|放|弄)(?:你|您|林智浩)(?:来|在|待|上)|(?:你|您|林智浩)(?:是)?(?:从)?哪(?:里|儿)?来|(?:你|您)?(?:是)?自愿/;
      if (AI_NAME_ORIGIN_RE.test(canon)) {
        for (let i = 0; i < AI_KB.length; i++) {
          if (AI_KB[i].id === 'name_origin') return aiPick(AI_KB[i].answers);
        }
      }

      // 社团开放日：直接回答开放日的时间与地点
      if (/开放日/.test(canon)) {
        for (let i = 0; i < AI_KB.length; i++) {
          if (AI_KB[i].id === 'open_day') return aiPick(AI_KB[i].answers);
        }
      }

      // 近期资讯：问新闻 / 动态 / 通知 / 近况 / 近一年获奖项目，统一按资讯页内容回答
      const AI_NEWS_HIT = /(近期资讯|今日资讯|最新资讯|近期资讯|社团资讯|资讯|新闻|动态|喜报|最新消息|最新通知|最近消息|最近通知|最近发生|发生了什么|新鲜事|近况|公告|通知|活动预告|颁奖|仪式|小喇叭|开放日|社团开放日|奖牌实拍|奖牌照片)/.test(canon) ||
        /(近一年|今年|最近|近期).{0,6}(获奖项目|获奖名单)/.test(canon) ||
        /(?:最近|近期|近来).{0,8}(?:社团|科技社|社里|你们).{0,8}(?:怎么样|如何|情况|动静|消息|新闻|动态|发生)/.test(canon) ||
        /(?:社团|科技社|社里|你们).{0,8}(?:最近|近期|近来).{0,8}(?:怎么样|如何|情况|动静|消息|新闻|动态|发生)/.test(canon);
      if (AI_NEWS_HIT) {
        for (let i = 0; i < AI_KB.length; i++) {
          if (AI_KB[i].id === 'news') return aiPick(AI_KB[i].answers);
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
      if (AI_SHORT[canon]) {
        for (let i = 0; i < AI_KB.length; i++) {
          if (AI_KB[i].id === AI_SHORT[text]) return aiPick(AI_KB[i].answers);
        }
      }

      // ---- 意图优先级：避免「加入 / 招新」这类高频词把具体问题带偏 ----
      if (/(收费|费用|社费|会费|学费|经费|开销|花销|资费|交钱|缴费|交费|付费|纳费|免费|押金|自费|公费|报销|入社费|报名费|培训费|缴纳|收钱)/.test(canon)) {
        for (let i = 0; i < AI_KB.length; i++) {
          if (AI_KB[i].id === 'fee') return aiPick(AI_KB[i].answers);
        }
      }
      if (/(耽误学习|影响学习|耽误学业|影响学业|耽误功课|影响功课|耽误课业|影响课业|耽误正课|影响正课|影响成绩|耽误成绩|学习下降|成绩下降|影响写作业|耽误写作业|学习压力|学习紧张|学业繁重|课业繁重|学习繁重|怕影响|担心影响|占用学习时间|影响学习时间)/.test(canon)) {
        for (let i = 0; i < AI_KB.length; i++) {
          if (AI_KB[i].id === 'study_impact') return aiPick(AI_KB[i].answers);
        }
      }
      if (/(什么要求|有什么要求|要求是什么|什么条件|需要什么条件|条件是什么|有什么条件|门槛|招新要求|入社要求|招新条件|加入条件|加入要求|报名要求|什么基础|需要什么基础|资质|要会什么|需要会什么|要懂什么|需要懂什么|看重|选拔标准|招人标准|招新标准|要求高|门槛高|有什么标准|硬性要求)/.test(canon)) {
        for (let i = 0; i < AI_KB.length; i++) {
          if (AI_KB[i].id === 'requirement') return aiPick(AI_KB[i].answers);
        }
      }
      if (/(面试|面谈|考核|选拔)/.test(canon)) {
        for (let i = 0; i < AI_KB.length; i++) {
          if (AI_KB[i].id === 'interview') return aiPick(AI_KB[i].answers);
        }
      }
      if (/(流程|步骤|手续|材料|扫码报名|报名入口|报名方式)/.test(canon)) {
        for (let i = 0; i < AI_KB.length; i++) {
          if (AI_KB[i].id === 'join_process') return aiPick(AI_KB[i].answers);
        }
      }
      if (/(零基础|毫无基础|无基础|没有基础|没基础|没有底子|没底子|什么都不会|啥也不会|零起点|初学者|新手|小白|菜鸟|没学过|没接触过|不会编程|不会写代码|不会技术|不会电脑|没有经验|零经验|完全不会|一点不会)/.test(canon) &&
          /(加入|入社|进社|进社团|进科技社|能进|可以进|能不能进|可以加入|能加入|能不能加入|可以来|能来|收吗|招吗|要吗|行吗|可以吗|能参加|可以参加|能报|可以报)/.test(canon) &&
          !/(学什么|学习什么|教什么|课程|主要学|方向|选什么|学哪)/.test(canon)) {
        for (let i = 0; i < AI_KB.length; i++) {
          if (AI_KB[i].id === 'zero_base') return aiPick(AI_KB[i].answers);
        }
      }
      if (/(高一|高二|高三|初中|初一|初二|初三|高中|几年级|什么年级|哪个年级)/.test(canon) &&
          /(招新|招收|招生|招募|收人|招人|加入|入社|进社|进社团|报名|参加|能进|可以进|能来|可以来|收不收|招不招|收吗|招吗|要吗)/.test(canon) &&
          !/(学什么|学习什么|教什么|课程|主要学|能学|可以学|能教)/.test(canon)) {
        for (let i = 0; i < AI_KB.length; i++) {
          if (AI_KB[i].id === 'grade_target') return aiPick(AI_KB[i].answers);
        }
      }
      if (/(联系方式|联系|联络|邮箱|邮件|微信号?|qq号?|二维码|扫码|公众号|电话|手机号|私信|找谁|加微信|加qq)/.test(canon) &&
          !/(微信群|qq群|群号|加群|进群|交流群|招新群|群二维码|群主|有群吗|群聊)/.test(canon)) {
        for (let i = 0; i < AI_KB.length; i++) {
          if (AI_KB[i].id === 'contact') return aiPick(AI_KB[i].answers);
        }
      }
      if (/(女生|女孩|女性|男生|男孩|男性)/.test(canon)) {
        for (let i = 0; i < AI_KB.length; i++) {
          if (AI_KB[i].id === 'girl') return aiPick(AI_KB[i].answers);
        }
      }
      if (/(参观|观摩|旁听|试听|试玩|体验|去看看|去玩|能去|可以去|能来|可以来|外来|外人|校外)/.test(canon) &&
          !/(什么时候|几点|何时|几时|时间)/.test(canon) &&
          !/(vr|虚拟现实|眼镜|头显|设备|器材|无人机|机器人)/.test(canon)) {
        for (let i = 0; i < AI_KB.length; i++) {
          if (AI_KB[i].id === 'visit') return aiPick(AI_KB[i].answers);
        }
      }

      // 问“好不好进 / 容易进吗 / 难进吗”这类加入难度，统一按加入门槛来答
      if (!/(学习|学吗|学会|难学|编程|课程|上课)/.test(canon) && (/(进得去|进不去|能进去|进得去不)/.test(canon) ||
          /(?:容易|好|难|容不容易|好不好|难不难).{0,3}(?:进|加入|入社|入团)/.test(canon) ||
          /(?:加入|进社团|进社|入社|加社团|加社).{0,3}(?:容易|难吗|难不难|难进|好不好|好进|好加|简单吗|麻烦吗)/.test(canon) || /进.{0,4}(?:社团|科技社|社里).{0,3}(?:容易|难吗|难不难|难进|好不好|好进|好加|简单吗|麻烦吗)/.test(canon))) {
        for (let i = 0; i < AI_KB.length; i++) {
          if (AI_KB[i].id === 'join') return aiPick(AI_KB[i].answers);
        }
      }

      let best = null;
      let bestScore = 0;
      for (let i = 0; i < AI_KB.length; i++) {
        const entry = AI_KB[i];
        const s = aiScoreEntry(canon, entry);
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
      if (AI_CLUB_REF_RE.test(canon) && AI_CLUB_ASK_RE.test(canon)) {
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
    // 打开面板时把视口尺寸记下来并锁定面板高度（像素），键盘弹出时只平移不改大小
    let aiRefVh = window.innerHeight || 0;
    let aiRefVw = window.innerWidth || 0;
    let aiLockedH = 0;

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

    const aiIsTouch = () => !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const aiIsNarrow = () => aiIsTouch() || window.innerWidth <= 768;

    // 按当前视口锁定面板高度（px），之后键盘弹出/视口变矮都不再改变面板尺寸
    function aiLockChatSize() {
      aiRefVh = window.innerHeight || 0;
      aiRefVw = window.innerWidth || 0;
      if (!aiIsNarrow()) {
        aiLockedH = 0;
        aiChatPanel.style.height = '';
        aiChatPanel.style.maxHeight = '';
        return;
      }
      const h = Math.min(560, Math.round(aiRefVh * 0.7));
      aiLockedH = h;
      aiChatPanel.style.height = h + 'px';
      aiChatPanel.style.maxHeight = h + 'px';
    }

    // 键盘弹出时：面板尺寸保持不变，只把整块面板平移到键盘正上方，
    // 既不被键盘遮挡，也不会像以前那样被压扁导致聊天内容显示不全
    function aiSyncKeyboard() {
      if (!aiOpen || !aiLockedH) {
        aiChatPanel.classList.remove('kb-open');
        aiChatPanel.style.bottom = '';
        return;
      }
      const vv = window.visualViewport;
      const layoutShrunk = window.innerHeight < aiRefVh - 80;
      const visualShrunk = !!(vv && vv.height < aiRefVh - 80);
      let availH = aiLockedH;
      let nextBottom = '';
      if (layoutShrunk) {
        // Android / 微信 X5：键盘把布局视口压矮，面板底边贴键盘上沿
        availH = window.innerHeight - 16;
        nextBottom = '8px';
      } else if (visualShrunk) {
        // iOS：布局视口不变，键盘盖在视觉视口上，按可视区底部算偏移
        const above = Math.max(0, aiRefVh - (vv.offsetTop || 0) - vv.height);
        availH = vv.height - 16;
        nextBottom = Math.round(above + 8) + 'px';
      }
      if (availH < 260) availH = 260; // 极端小屏兜底
      // 有键盘时：面板贴键盘上方、高度按剩余空间收齐（快捷问题条保留只收紧间距，
      // 9 个提示词都在）；没键盘时恢复打开时锁定的尺寸
      const h = nextBottom ? Math.min(aiLockedH, Math.round(availH)) : aiLockedH;
      aiChatPanel.classList.toggle('kb-open', !!nextBottom);
      aiChatPanel.style.height = h + 'px';
      aiChatPanel.style.maxHeight = h + 'px';
      aiChatPanel.style.bottom = nextBottom;
    }

    function aiOnViewport() {
      if (!aiOpen) {
        // 面板没开时跟着当前视口记录基准尺寸（横竖屏切换也不会残留旧值）
        aiRefVh = window.innerHeight || 0;
        aiRefVw = window.innerWidth || 0;
        return;
      }
      const cw = window.innerWidth || 0;
      if (Math.abs(cw - aiRefVw) > 40) {
        // 横竖屏切换/旋转：按新视口重新锁定尺寸
        aiLockChatSize();
      }
      aiSyncKeyboard();
    }

    // ============ 进站提示卡片：社团开放日（显示约 10 秒后自动消失） ============
    const aiVoiceToast = document.getElementById('aiVoiceToast');
    const aiVoiceBody = document.getElementById('aiVoiceBody');
    const aiVoiceClose = document.getElementById('aiVoiceClose');
    let aiVoiceHideTimer = 0;
    function hideAiVoiceToast() {
      if (!aiVoiceToast) return;
      if (aiVoiceHideTimer) {
        clearTimeout(aiVoiceHideTimer);
        aiVoiceHideTimer = 0;
      }
      aiVoiceToast.classList.remove('show');
    }
    function showAiVoiceToast() {
      if (!aiVoiceToast || aiOpen) return;
      aiVoiceToast.classList.add('show');
      if (aiVoiceHideTimer) clearTimeout(aiVoiceHideTimer);
      aiVoiceHideTimer = setTimeout(hideAiVoiceToast, 10000);
    }
    if (aiVoiceToast) {
      // 进页面约 0.9 秒后滑入，显示 10 秒后自动消失
      setTimeout(showAiVoiceToast, 900);
      if (aiVoiceClose) {
        aiVoiceClose.addEventListener('click', (e) => {
          e.stopPropagation();
          hideAiVoiceToast();
        });
      }
      if (aiVoiceBody) {
        aiVoiceBody.addEventListener('click', () => {
          hideAiVoiceToast();
          if (!aiOpen) openAiChat();
          setTimeout(() => askAi('社团开放日是什么时候？地点在哪？', true), 420);
        });
      }
    }

    function openAiChat() {
      aiOpen = true;
      hideAiVoiceToast();
      aiLockChatSize();
      aiChatPanel.classList.add('active');
      aiChatPanel.setAttribute('aria-hidden', 'false');
      aiAssistantBtn.classList.add('is-open');
      aiAssistantBtn.setAttribute('aria-expanded', 'true');
      if (!aiHasWelcome) {
        aiHasWelcome = true;
        aiAddMessage(AI_WELCOME, 'bot');
      }
      aiSyncKeyboard();
      setTimeout(() => {
        if (aiChatInput) aiChatInput.focus();
      }, 260);
    }

    function closeAiChat() {
      aiOpen = false;
      aiLockedH = 0;
      aiChatPanel.style.height = '';
      aiChatPanel.style.maxHeight = '';
      aiChatPanel.style.bottom = '';
      aiChatPanel.classList.remove('kb-open');
      aiChatPanel.classList.remove('active');
      aiChatPanel.setAttribute('aria-hidden', 'true');
      aiAssistantBtn.classList.remove('is-open');
      aiAssistantBtn.setAttribute('aria-expanded', 'false');
    }

    function askAi(raw, fromChip) {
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
        // 只在桌面端且不是点快捷问题时才自动聚焦输入框；
        // 手机/微信里回复后再 focus 会把键盘重新顶起来，把刚出的回答顶出可视区
        if (!fromChip && !aiIsTouch() && aiOpen && aiChatInput) aiChatInput.focus();
        // 滚到最新一条；键盘收起/弹出引起视口变化后再补滚一次
        aiScrollToBottom();
        setTimeout(aiScrollToBottom, 120);
        setTimeout(aiScrollToBottom, 360);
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
      // 点快捷问题时不让按钮抢走输入框焦点（避免微信/手机键盘先收再弹）
      aiQuickChips.addEventListener('mousedown', (e) => {
        if (e.target.closest('.ai-chip')) e.preventDefault();
      });
      aiQuickChips.addEventListener('click', (e) => {
        const chip = e.target.closest('.ai-chip');
        if (!chip) return;
        askAi(chip.getAttribute('data-q') || chip.textContent, true);
      });
    }

    // 手机端键盘收起/弹出或旋转屏幕后，保持对话滚到最新回复
    let aiScrollRaf = 0;
    const aiKeepBottom = () => {
      if (!aiOpen) return;
      if (aiScrollRaf) cancelAnimationFrame(aiScrollRaf);
      aiScrollRaf = requestAnimationFrame(() => {
        aiScrollRaf = 0;
        aiScrollToBottom();
      });
    };
    window.addEventListener('resize', aiOnViewport);
    window.addEventListener('resize', aiKeepBottom);
    window.addEventListener('orientationchange', () => {
      setTimeout(aiOnViewport, 150);
      setTimeout(aiOnViewport, 420);
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', aiSyncKeyboard);
      window.visualViewport.addEventListener('resize', aiKeepBottom);
      // iOS 键盘弹出时可视区会平移，跟着重新贴合键盘上沿
      window.visualViewport.addEventListener('scroll', aiSyncKeyboard);
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && aiOpen) closeAiChat();
    });
  }

  // ============ 近期资讯：颁奖仪式已过，自动切换为「奖项已颁发」 ============
  // data-held-at 为切换时间点（2026-12-21 00:00 北京时间），到点后标题/标签/正文自动换成「奖项已颁发」版本
  (function initCeremonyState() {
    const card = document.getElementById('news-ceremony');
    if (!card) return;
    const heldAt = new Date(card.getAttribute('data-held-at') || '2026-12-21T00:00:00+08:00').getTime();
    const updateCeremonyState = function (now) {
      const t = now ? new Date(now).getTime() : Date.now();
      const held = !isNaN(t) && t >= heldAt;
      card.classList.toggle('is-held', held);
      const items = card.querySelectorAll('[data-held]');
      for (let i = 0; i < items.length; i++) {
        const el = items[i];
        if (!el.hasAttribute('data-default')) el.setAttribute('data-default', el.textContent);
        el.textContent = held ? el.getAttribute('data-held') : el.getAttribute('data-default');
      }
    };
    updateCeremonyState();
    window.qdUpdateCeremonyState = updateCeremonyState;
    // 页面一直开着跨过零点时，每分钟再检查一次
    setInterval(updateCeremonyState, 60000);
  })();

})();
