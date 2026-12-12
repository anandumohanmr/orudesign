(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const NAV = [
    ['Home', 'index.html'],
    ['Apps', 'apps.html'],
    ['Store', 'https://store.orudesign.in'],
    ['Tools', 'tools.html'],
    ['AI Lab', 'ai-tools.html'],
    ['Services', 'services.html'],
    ['Software', 'software.html'],
    ['Showcase', 'showcase.html'],
    ['About', 'about.html'],
    ['Contact', 'contact.html']
  ];

  const WORLDS = {
    home: { label: 'Aether Nexus', chord: [55, 82.41, 110, 164.81], shape: 'knot' },
    apps: { label: 'Quantum Grid', chord: [65.41, 98.0, 130.81, 196.0], shape: 'cubes' },
    games: { label: 'Neon Arena', chord: [73.42, 110.0, 146.83, 220.0], shape: 'arena' },
    tools: { label: 'Precision Forge', chord: [61.74, 92.5, 123.47, 185.0], shape: 'gyro' },
    ai: { label: 'Neural Synapse', chord: [69.3, 103.83, 138.59, 207.65], shape: 'neural' },
    services: { label: 'Architect Orbit', chord: [58.27, 87.31, 116.54, 174.61], shape: 'orbit' },
    software: { label: 'Core Kernel', chord: [51.91, 77.78, 103.83, 155.56], shape: 'monoliths' },
    showcase: { label: 'Spatial Gallery', chord: [65.41, 98.0, 146.83, 220.0], shape: 'helix' },
    about: { label: 'Origin Horizon', chord: [55.0, 82.41, 123.47, 164.81], shape: 'horizon' },
    contact: { label: 'Signal Beacon', chord: [61.74, 92.5, 138.59, 185.0], shape: 'beacon' }
  };

  const worldKey = document.body.dataset.world || 'home';
  const world = WORLDS[worldKey] || WORLDS.home;
  const cur = location.pathname.split('/').pop() || 'index.html';
  const links = NAV.map(([n, h]) => `<a href="${h}"${h === cur ? ' class="on"' : ''}>${n}</a>`).join('');

  /* Inject Common Header & Footer */
  const hdrEl = $('#hdr');
  if (hdrEl) {
    hdrEl.outerHTML = `
      <header id="top-hdr">
        <a class="logo" href="index.html" aria-label="Oru Design home">
          <img src="images/logo.png" alt="Oru Design logo" width="400" height="400">
        </a>
        <span class="world-pill">${world.label}</span>
        <nav id="nv" aria-label="Primary navigation">${links}</nav>
        <div class="hdr-actions">
          <button class="ib" id="sd" aria-label="Toggle futuristic audio">
            <span class="eq"><i></i><i></i><i></i></span>
            <span id="sd-txt">SFX</span>
          </button>
          <button class="ib" id="bu" aria-label="Toggle menu">☰</button>
        </div>
      </header>`;
  }

  const ftrEl = $('#ftr');
  if (ftrEl) {
    ftrEl.outerHTML = `
      <footer>
        <a class="footer-logo" href="index.html" aria-label="Oru Design home">
          <img src="images/logo.png" alt="Oru Design logo" width="400" height="400">
        </a>
        <p class="orb" style="color:var(--tx);font-size:.95rem;letter-spacing:.12em">ORU DESIGN • CREATIVE TECHNOLOGY STUDIO</p>
        <nav aria-label="Footer navigation">${links}</nav>
        <p>Graphic Design, Branding, Video Editing and Digital Design Products — Kochi, Kerala, India.</p>
        <p>
          <a href="mailto:orudesignindia@gmail.com">orudesignindia@gmail.com</a> ·
          <a href="tel:+918157811334">+91 81578 11334</a> ·
          <a href="https://wa.me/918157811334" target="_blank" rel="noopener">WhatsApp</a> ·
          <a href="https://instagram.com/oru.design.in" target="_blank" rel="noopener">Instagram</a> ·
          <a href="https://behance.net/anandumohanmr" target="_blank" rel="noopener">Behance</a>
        </p>
        <p><a href="terms-and-conditions.html">Terms &amp; Conditions</a> · <a href="refund-policy.html">Refund &amp; Cancellation Policy</a></p>
        <p style="font-size:.82rem;opacity:.75">© 2026–2027 Oru Design (www.orudesign.in). All rights reserved.</p>
      </footer>`;
  }

  /* Scroll progress bar + cursor aura */
  const bar = document.createElement('div');
  bar.id = 'scroll-bar';
  document.body.appendChild(bar);

  const aura = document.createElement('div');
  aura.id = 'aura';
  document.body.appendChild(aura);

  const wipe = $('#wipe');
  if (wipe && !wipe.querySelector('span')) {
    wipe.innerHTML = `<span>Entering ${world.label}</span>`;
  }

  /* Mobile Nav */
  const bu = $('#bu'), nv = $('#nv');
  if (bu && nv) {
    bu.onclick = () => {
      nv.classList.toggle('o');
      SFX.playClick();
    };
  }

  /* Synthesized Futuristic Sound Engine (Web Audio API) */
  const S = {
    on: localStorage.oruSnd !== '0',
    ctx: null,
    droneGain: null,
    droneOscs: null,
    started: false
  };

  function getCtx() {
    if (!S.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) S.ctx = new AC();
    }
    return S.ctx;
  }

  function tone(freq, dur, type = 'sine', vol = 0.045, endFreq = null) {
    if (!S.on) return;
    try {
      const c = getCtx();
      if (!c) return;
      if (c.state === 'suspended') c.resume();
      const now = c.currentTime;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(Math.max(20, freq), now);
      if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g);
      g.connect(c.destination);
      o.start(now);
      o.stop(now + dur + 0.02);
    } catch (_) {}
  }

  function startDrone() {
    if (S.droneOscs || !S.on) return;
    try {
      const c = getCtx();
      if (!c) return;
      if (c.state === 'suspended') c.resume();
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      const master = c.createGain();
      master.gain.value = 0.018;
      filter.connect(master);
      master.connect(c.destination);
      S.droneOscs = world.chord.map((f, idx) => {
        const o = c.createOscillator();
        o.type = idx % 2 === 0 ? 'sine' : 'triangle';
        o.frequency.value = f;
        o.connect(filter);
        o.start();
        return o;
      });
      S.droneGain = master;
      S.droneFilter = filter;
      S.started = true;
    } catch (_) {}
  }

  function updateSoundUI() {
    const btn = $('#sd');
    const txt = $('#sd-txt');
    if (btn) btn.classList.toggle('on', S.on);
    if (txt) txt.textContent = S.on ? 'SFX ON' : 'MUTED';
    if (S.droneGain && S.ctx) {
      S.droneGain.gain.setTargetAtTime(S.on ? 0.018 : 0.0001, S.ctx.currentTime, 0.1);
    }
  }

  const SFX = {
    playClick: () => tone(780, 0.09, 'triangle', 0.055, 360),
    playHover: () => tone(1380, 0.032, 'sine', 0.014, 1620),
    playScroll: (ratio) => {
      const base = world.chord[1] * 2.5;
      tone(base + ratio * 380, 0.06, 'sine', 0.014, base + ratio * 420);
      if (S.droneFilter && S.ctx) {
        S.droneFilter.frequency.setTargetAtTime(260 + ratio * 420, S.ctx.currentTime, 0.12);
      }
    },
    playTransition: () => {
      tone(140, 0.45, 'sawtooth', 0.035, 920);
      setTimeout(() => tone(520, 0.35, 'triangle', 0.03, 1280), 80);
    },
    playSuccess: () => {
      tone(523.25, 0.14, 'triangle', 0.05, 659.25);
      setTimeout(() => tone(659.25, 0.16, 'triangle', 0.05, 783.99), 90);
      setTimeout(() => tone(783.99, 0.25, 'sine', 0.055, 1046.5), 180);
    },
    playError: () => tone(240, 0.22, 'sawtooth', 0.04, 140)
  };
  window.ORU_SFX = SFX;

  const sdBtn = $('#sd');
  if (sdBtn) {
    sdBtn.onclick = () => {
      S.on = !S.on;
      localStorage.oruSnd = S.on ? '1' : '0';
      if (S.on) {
        startDrone();
        SFX.playSuccess();
      }
      updateSoundUI();
    };
  }
  updateSoundUI();

  addEventListener('pointerdown', () => {
    if (S.on && !S.started) startDrone();
  }, { once: true });

  document.addEventListener('click', (e) => {
    if (e.target.closest('a,button,.card,.tool-card,.chip,summary')) SFX.playClick();
  });

  let lastHoverEl = null;
  document.addEventListener('pointerover', (e) => {
    const el = e.target.closest('nav a,.card,.tool-card,.btn,.chip');
    if (el && el !== lastHoverEl) {
      lastHoverEl = el;
      SFX.playHover();
    }
  });

  /* Scroll Sound + Header + Progress Bar */
  let lastScrollY = 0;
  let lastScrollTime = 0;
  addEventListener('scroll', () => {
    const y = scrollY;
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const ratio = Math.min(1, Math.max(0, y / max));
    bar.style.width = (ratio * 100).toFixed(2) + '%';
    const topHdr = $('#top-hdr');
    if (topHdr) topHdr.classList.toggle('scrolled', y > 24);

    const now = performance.now();
    if (Math.abs(y - lastScrollY) > 120 && now - lastScrollTime > 95) {
      SFX.playScroll(ratio);
      lastScrollY = y;
      lastScrollTime = now;
    }
  }, { passive: true });

  /* Mouse Spotlight Aura + 3D Card Tilt */
  if (!matchMedia('(pointer:coarse)').matches) {
    addEventListener('pointermove', (e) => {
      document.body.classList.add('has-mouse');
      aura.style.left = e.clientX + 'px';
      aura.style.top = e.clientY + 'px';
      const c = e.target.closest('.card, .tool-card');
      if (c) {
        const r = c.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        c.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
        c.style.setProperty('--my', (y * 100).toFixed(1) + '%');
        if (c.classList.contains('card')) {
          c.style.transform = `perspective(800px) rotateY(${(x - 0.5) * 11}deg) rotateX(${-(y - 0.5) * 11}deg) translateZ(8px)`;
        }
      }
    }, { passive: true });
    document.addEventListener('pointerout', (e) => {
      const c = e.target.closest('.card');
      if (c) c.style.transform = '';
    });
  }

  /* Portal Page Transitions */
  document.body.classList.add('ld');
  setTimeout(() => document.body.classList.remove('ld'), 750);
  addEventListener('pageshow', (e) => {
    if (e.persisted && wipe) wipe.classList.remove('go');
  });

  let warpBoost = 0;
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || a.target || e.metaKey || e.ctrlKey || a.hasAttribute('download')) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin) return;
    if (u.pathname === location.pathname && u.hash) return;
    if (/^(mailto|tel|javascript|blob):/.test(a.protocol)) return;
    e.preventDefault();
    warpBoost = 1;
    SFX.playTransition();
    const label = a.textContent.trim() || 'New World';
    if (wipe) {
      const sp = wipe.querySelector('span');
      if (sp) sp.textContent = `Warping to ${label}`;
      wipe.classList.add('go');
    }
    setTimeout(() => { location.href = a.href; }, 380);
  });

  /* Reveal Observer + Stat Counters */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add('in');
      const cntEl = en.target.querySelector('[data-count]');
      if (cntEl && !cntEl.dataset.done) {
        cntEl.dataset.done = '1';
        const target = parseInt(cntEl.dataset.count, 10) || 0;
        const suffix = cntEl.dataset.suffix || '';
        const start = performance.now();
        const step = (now) => {
          const p = Math.min(1, (now - start) / 1100);
          const eased = 1 - Math.pow(1 - p, 3);
          cntEl.textContent = Math.round(target * eased) + suffix;
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }
      io.unobserve(en.target);
    });
  }, { threshold: 0.12 });

  const observeAll = () => $$('.rv:not(.in)').forEach((el) => io.observe(el));
  window.ORU_OBS = observeAll;
  observeAll();

  /* Apps & Games 50+ Showcase Catalog Renderer */
  const cat = $('#cat');
  if (cat) {
    const kind = cat.dataset.k;
    const all = (window.ORU || {})[kind] || [];
    const platforms = ['All', 'Windows', 'macOS', 'iOS', 'Android', 'Web'];
    let activePlat = 'All', query = '', limit = 24;

    const chipsEl = $('#chips');
    if (chipsEl) {
      chipsEl.innerHTML = platforms.map((p) => `<button type="button" class="chip${p === 'All' ? ' on' : ''}">${p}</button>`).join('');
      chipsEl.onclick = (e) => {
        if (!e.target.matches('.chip')) return;
        activePlat = e.target.textContent;
        $$('.chip', chipsEl).forEach((c) => c.classList.toggle('on', c === e.target));
        limit = 24;
        draw();
      };
    }

    const qEl = $('#q'), cntEl = $('#cnt'), moreEl = $('#more'), allBtn = $('#show-all');
    const draw = () => {
      const list = all.filter((item) =>
        (activePlat === 'All' || item.p.includes(activePlat)) &&
        (item.n + ' ' + item.t + ' ' + item.d + ' ' + item.p.join(' ')).toLowerCase().includes(query)
      );
      cat.innerHTML = list.slice(0, limit).map((item) => {
        const badge = item.s === 'soon' ? '<span class="tag s">Slot Ready</span>' : `<span class="tag live">Live • ${item.t}</span>`;
        const pTags = item.p.map((p) => `<span class="tag">${p}</span>`).join('');
        const hrefAttr = item.u ? `href="${item.u}"` : `href="#slot-${encodeURIComponent(item.n)}" data-slot="${item.n}"`;
        return `<a class="card rv" ${hrefAttr}>
          <div style="display:flex;justify-content:space-between;align-items:center">
            <div class="ic">${item.ic || item.n.slice(0, 2).toUpperCase()}</div>
            <span class="tag">${item.id || ''}</span>
          </div>
          <h3>${item.n}</h3>
          <p>${item.d}</p>
          <div class="tag-row">${badge}${pTags}</div>
        </a>`;
      }).join('') || '<p class="sub">No matching entries found. Try another search or platform filter.</p>';
      if (cntEl) cntEl.textContent = `Showing ${Math.min(limit, list.length)} of ${list.length} ${kind} (${all.length} total showcase slots)`;
      if (moreEl) moreEl.style.display = list.length > limit ? '' : 'none';
      if (allBtn) allBtn.style.display = list.length > limit ? '' : 'none';
      setTimeout(observeAll, 25);
    };

    if (qEl) qEl.oninput = (e) => { query = e.target.value.trim().toLowerCase(); limit = 24; draw(); };
    if (moreEl) moreEl.onclick = () => { limit += 24; draw(); };
    if (allBtn) allBtn.onclick = () => { limit = all.length; draw(); };
    cat.addEventListener('click', (e) => {
      const card = e.target.closest('a[data-slot]');
      if (!card) return;
      e.preventDefault();
      const name = card.dataset.slot;
      const item = all.find((x) => x.n === name);
      if (!item) return;
      const info = $('#slot-info');
      if (info) {
        info.innerHTML = `<strong>${item.n}</strong> (${item.t} — ${item.p.join(', ')}): Ready to connect! Add its URL property <code>u: "your-app-url"</code> inside <code>js/data.js</code> to launch it live.`;
        info.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
    draw();
  }

  /* 3D WebGL Multi-World Engine (Three.js) */
  const cv = $('#bg');
  if (window.THREE && cv && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    const T = THREE;
    const renderer = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true });
    const scene = new T.Scene();
    const cam = new T.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 240);
    cam.position.z = 32;

    const resize = () => {
      renderer.setSize(innerWidth, innerHeight);
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
      cam.aspect = innerWidth / innerHeight;
      cam.updateProjectionMatrix();
    };
    resize();
    addEventListener('resize', resize);

    const getVar = (name, fb) => getComputedStyle(document.body).getPropertyValue(name).trim() || fb;
    const colA = new T.Color(getVar('--a', '#7c5cff'));
    const colB = new T.Color(getVar('--b', '#00e5ff'));
    const colC = new T.Color(getVar('--c', '#6dff00'));

    // Starfield particle cloud
    const starCount = innerWidth < 700 ? 900 : 2500;
    const pos = new Float32Array(starCount * 3);
    const cols = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 140;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 140;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 140;
      const pick = i % 3 === 0 ? colA : i % 3 === 1 ? colB : colC;
      cols[i * 3] = pick.r;
      cols[i * 3 + 1] = pick.g;
      cols[i * 3 + 2] = pick.b;
    }
    const pGeo = new T.BufferGeometry();
    pGeo.setAttribute('position', new T.BufferAttribute(pos, 3));
    pGeo.setAttribute('color', new T.BufferAttribute(cols, 3));
    const pMat = new T.PointsMaterial({ size: 0.24, vertexColors: true, transparent: true, opacity: 0.85 });
    const stars = new T.Points(pGeo, pMat);
    scene.add(stars);

    const wireA = new T.MeshBasicMaterial({ color: colA, wireframe: true, transparent: true, opacity: 0.34 });
    const wireB = new T.MeshBasicMaterial({ color: colB, wireframe: true, transparent: true, opacity: 0.24 });

    const heroGroup = new T.Group();
    const sidePos = innerWidth < 900 ? 0 : 12;
    heroGroup.position.set(sidePos, 0, -4);
    scene.add(heroGroup);

    const satellites = [];
    const sh = world.shape;

    if (sh === 'knot') {
      heroGroup.add(new T.Mesh(new T.TorusKnotGeometry(7.2, 1.8, 150, 18), wireA));
      const ring = new T.Mesh(new T.TorusGeometry(11.5, 0.14, 12, 80), wireB);
      ring.rotation.x = 1.1;
      heroGroup.add(ring);
    } else if (sh === 'cubes') {
      for (let i = 0; i < 6; i++) {
        const m = new T.Mesh(new T.BoxGeometry(3.8, 3.8, 3.8), i % 2 ? wireB : wireA);
        m.position.set(Math.cos(i * 1.05) * 7, Math.sin(i * 1.05) * 7, (i - 2.5) * 2);
        heroGroup.add(m);
        satellites.push(m);
      }
    } else if (sh === 'arena') {
      for (let i = 0; i < 5; i++) {
        const ring = new T.Mesh(new T.TorusGeometry(4 + i * 2.3, 0.22, 8, 6), i % 2 ? wireB : wireA);
        ring.position.z = -i * 5;
        heroGroup.add(ring);
        satellites.push(ring);
      }
      heroGroup.add(new T.Mesh(new T.DodecahedronGeometry(3.5, 0), wireB));
    } else if (sh === 'gyro') {
      [9.5, 7.2, 4.8].forEach((r, idx) => {
        const g = new T.Mesh(new T.TorusGeometry(r, 0.16, 12, 64), idx % 2 ? wireB : wireA);
        g.rotation.set(idx * 0.7, idx * 0.5, 0);
        heroGroup.add(g);
        satellites.push(g);
      });
      heroGroup.add(new T.Mesh(new T.OctahedronGeometry(2.6, 0), wireA));
    } else if (sh === 'neural') {
      heroGroup.add(new T.Mesh(new T.IcosahedronGeometry(7.5, 2), wireA));
      heroGroup.add(new T.Mesh(new T.IcosahedronGeometry(4.5, 1), wireB));
    } else if (sh === 'helix') {
      for (let i = 0; i < 18; i++) {
        const m = new T.Mesh(new T.OctahedronGeometry(1.1, 0), i % 2 ? wireA : wireB);
        const a = i * 0.55;
        m.position.set(Math.cos(a) * 6.5, (i - 9) * 1.3, Math.sin(a) * 6.5);
        heroGroup.add(m);
        satellites.push(m);
      }
    } else if (sh === 'monoliths') {
      for (let i = 0; i < 5; i++) {
        const m = new T.Mesh(new T.BoxGeometry(2.4, 9, 0.8), i % 2 ? wireA : wireB);
        const a = (i / 5) * Math.PI * 2;
        m.position.set(Math.cos(a) * 6.5, 0, Math.sin(a) * 6.5);
        m.lookAt(0, 0, 0);
        heroGroup.add(m);
        satellites.push(m);
      }
    } else if (sh === 'beacon') {
      heroGroup.add(new T.Mesh(new T.ConeGeometry(4.5, 12, 16, 4, true), wireA));
      for (let i = 1; i <= 3; i++) {
        const ring = new T.Mesh(new T.TorusGeometry(i * 3.5, 0.12, 10, 64), wireB);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = -4;
        heroGroup.add(ring);
        satellites.push(ring);
      }
    } else {
      heroGroup.add(new T.Mesh(new T.IcosahedronGeometry(7.2, 1), wireA));
      const ring = new T.Mesh(new T.TorusGeometry(10.5, 0.18, 12, 72), wireB);
      ring.rotation.x = 1.25;
      heroGroup.add(ring);
      satellites.push(ring);
    }

    // Floating background polyhedra
    const floaters = [
      new T.Mesh(new T.IcosahedronGeometry(2.2, 0), wireB),
      new T.Mesh(new T.OctahedronGeometry(1.8, 0), wireA),
      new T.Mesh(new T.TetrahedronGeometry(1.9, 0), wireB)
    ];
    floaters[0].position.set(-16, 9, -2);
    floaters[1].position.set(-13, -10, 4);
    floaters[2].position.set(5, -12, -8);
    scene.add(...floaters);

    let mx = 0, my = 0;
    addEventListener('pointermove', (e) => {
      mx = e.clientX / innerWidth - 0.5;
      my = e.clientY / innerHeight - 0.5;
    }, { passive: true });

    const animate = (t) => {
      requestAnimationFrame(animate);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      const s = scrollY / maxScroll;
      heroGroup.rotation.x = t * 0.00022 + s * 3.2;
      heroGroup.rotation.y = t * 0.00035 + s * 2.1;
      satellites.forEach((m, i) => {
        m.rotation.x = t * 0.0004 * (i % 2 ? 1 : -1);
        m.rotation.y = t * 0.0005;
      });
      floaters.forEach((m, i) => {
        m.rotation.x = t * 0.00045 * (i + 1);
        m.rotation.y = t * 0.0003;
      });
      stars.rotation.y = t * 0.00004 + s * 1.4;
      stars.rotation.x = s * 0.55;
      if (warpBoost > 0) warpBoost += 0.08;
      cam.position.x += (mx * 9 - cam.position.x) * 0.045;
      cam.position.y += (-my * 6 - cam.position.y) * 0.045;
      cam.position.z = 32 - s * 13 - warpBoost * 18;
      cam.lookAt(0, 0, 0);
      renderer.render(scene, cam);
    };
    requestAnimationFrame(animate);
  }
})();
