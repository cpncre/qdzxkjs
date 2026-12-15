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

  // ============ Particles Background ============
  const canvas = document.getElementById('particles');
  const ctx = canvas.getContext('2d');
  let particles = [];
  let mouse = { x: null, y: null, radius: 150 };

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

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
      this.x = Math.random() * canvas.width;
      this.y = Math.random() * canvas.height;
      this.size = Math.random() * 2 + 0.5;
      this.speedX = (Math.random() - 0.5) * 0.5;
      this.speedY = (Math.random() - 0.5) * 0.5;
      this.opacity = Math.random() * 0.5 + 0.2;
    }
    update() {
      this.x += this.speedX;
      this.y += this.speedY;
      if (this.x < 0 || this.x > canvas.width) this.speedX *= -1;
      if (this.y < 0 || this.y > canvas.height) this.speedY *= -1;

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
    const count = Math.min(120, Math.floor((canvas.width * canvas.height) / 15000));
    particles = [];
    for (let i = 0; i < count; i++) {
      particles.push(new Particle());
    }
  }

  function connectParticles() {
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 120) {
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

  function animateParticles() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => {
      p.update();
      p.draw();
    });
    connectParticles();
    requestAnimationFrame(animateParticles);
  }

  initParticles();
  animateParticles();
  window.addEventListener('resize', initParticles);

  // ============ Navbar Scroll ============
  const navbar = document.getElementById('navbar');
  window.addEventListener('scroll', () => {
    if (window.scrollY > 50) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }
    updateActiveNav();
  });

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

  document.querySelectorAll('.group-member-card').forEach(card => {
    card.addEventListener('click', () => {
      const idx = card.getAttribute('data-index');
      const name = card.getAttribute('data-name');
      openMemberModal(idx, name);
    });
  });

  if (memberClose) memberClose.addEventListener('click', () => memberModal.classList.remove('active'));
  if (memberModal) memberModal.querySelector('.member-modal-backdrop').addEventListener('click', () => memberModal.classList.remove('active'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && memberModal) memberModal.classList.remove('active');
  });

})();
