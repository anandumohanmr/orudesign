// ORU DESIGN CATALOG — 50+ Apps & 50+ Games Showcase Ready to Connect
// Properties: id, n (name), t (category), p (platforms), d (description), u (live URL), s ('soon' if slot ready)
(() => {
  const PLATFORMS = [
    ['Windows', 'macOS'],
    ['Windows', 'macOS', 'Android'],
    ['iOS', 'Android'],
    ['Windows', 'Web'],
    ['Windows', 'macOS', 'iOS', 'Android', 'Web']
  ];
  const APP_CATS = ['Productivity', 'Creator Suite', 'AI Utility', 'Developer Tool', 'Media Engine', 'Cloud Sync'];
  const GAME_CATS = ['Arcade', 'Cyber Racing', 'Puzzle', 'Sci-Fi Action', 'Strategy', 'Multiplayer'];

  const apps = [
    { id: 'APP-01', n: 'OneCut', ic: 'OC', t: 'Video Editor', p: ['Windows', 'macOS', 'Android'], d: 'Ultra-fast timeline video editor built for creators, reels, colour grading and sound design.', u: 'onecut/index.html' },
    { id: 'APP-02', n: 'OneArt', ic: 'OA', t: 'Image Studio', p: ['Windows', 'macOS'], d: 'Next-gen raster & vector image workspace with AI masking, upscaling and layer FX.', s: 'soon' },
    { id: 'APP-03', n: 'ORU Studio', ic: 'OS', t: 'Motion & Post', p: ['Windows', 'macOS'], d: 'GPU-accelerated motion graphics and real-time render pipeline for creative teams.', s: 'soon' },
    { id: 'APP-04', n: 'OruChat', ic: 'CH', t: 'Encrypted Comms', p: ['iOS', 'Android', 'Web'], d: 'Privacy-first spatial messaging, crystal voice calls and instant file transfer.', s: 'soon' },
    { id: 'APP-05', n: 'OruPDF Desktop', ic: 'PD', t: 'Document Suite', p: ['Windows', 'macOS'], d: 'Offline desktop companion to our 32+ browser PDF & OCR utilities.', s: 'soon' },
    { id: 'APP-06', n: 'VectorForge', ic: 'VF', t: '3D & UI Design', p: ['Windows', 'macOS', 'Web'], d: 'Parametric icon, logo and design-system builder with instant SVG/React export.', s: 'soon' }
  ];

  for (let i = 7; i <= 54; i++) {
    const num = String(i).padStart(2, '0');
    apps.push({
      id: `APP-${num}`,
      n: `Oru App Slot ${num}`,
      ic: `A${num}`,
      t: APP_CATS[i % APP_CATS.length],
      p: PLATFORMS[i % PLATFORMS.length],
      d: `Reserved future release slot #${num} — ready to connect upcoming Oru Design software for desktop, mobile or web.`,
      s: 'soon'
    });
  }

  const games = [
    { id: 'GAME-01', n: 'Neon Drift 2027', ic: 'ND', t: 'Cyber Racing', p: ['Windows', 'Android', 'iOS'], d: 'High-velocity antigravity cyber racer through synthwave megacities.', s: 'soon' },
    { id: 'GAME-02', n: 'Aether Pulse', ic: 'AP', t: 'Arcade', p: ['Web', 'Android', 'iOS'], d: 'Rhythm-reactive 3D orbital dodge challenge powered by WebGL.', s: 'soon' },
    { id: 'GAME-03', n: 'Quantum Shift', ic: 'QS', t: 'Puzzle', p: ['Windows', 'macOS', 'iOS', 'Android'], d: 'Spatial gravity-bending puzzle odyssey across 60+ dimensional levels.', s: 'soon' },
    {
    id: 'GAME-04',
    n: 'Kochi Cyberfront',
    ic: 'KC',
    t: 'Sci-Fi Action',
    p: ['Windows', 'macOS'],
    d: 'Futuristic tactical action adventure set in a stylized coastal cyber-metropolis.',
    s: 'ready',
    u: './games/kochi-cyberfront/index.html'
},
    { id: 'GAME-05', n: 'Orbital Command', ic: 'OC', t: 'Strategy', p: ['Windows', 'Web', 'Android'], d: 'Real-time star-fleet tactics and modular base defense in deep orbit.', s: 'soon' }
  ];

  for (let i = 6; i <= 54; i++) {
    const num = String(i).padStart(2, '0');
    games.push({
      id: `GAME-${num}`,
      n: `Oru Game Slot ${num}`,
      ic: `G${num}`,
      t: GAME_CATS[i % GAME_CATS.length],
      p: PLATFORMS[i % PLATFORMS.length],
      d: `Reserved interactive game slot #${num} — connect your upcoming WebGL, mobile or PC title directly in js/data.js.`,
      s: 'soon'
    });
  }

  window.ORU = { apps, games };
})();
