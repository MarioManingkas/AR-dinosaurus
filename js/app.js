/**
 * ============================================================================
 * MAIN AR APPLICATION LOGIC (app.js)
 * ============================================================================
 * Mengatur seluruh alur AR:
 * - Inisialisasi & Izin Kamera (getUserMedia) dengan penanganan protokol aman
 * - Event pendeteksian marker (markerFound & markerLost) + QR BarcodeDetector
 * - Auto-fit responsif (measureStageRect) yang terlindungi dari elemen tambahan
 * - Habitat 3D prosedural, bayangan kontak, & partikel atmosfer ringan
 * - Preload audio, sinkronisasi presisi roar + tulang real-time, & footstep SFX
 * - Simulasi Berburu / Bertarung + Pemilih Lawan + Panel Edukatif
 * - Edukasi Interaktif: Hotspot Anatomi, Skala Asli vs Manusia, Timeline, Kuis & Jurnal
 * - Pinch-to-Zoom 2 jari, Drag Rotasi, & Snapshot Foto AR
 * ============================================================================
 */

document.addEventListener('DOMContentLoaded', () => {
  const db = window.DINO_DATABASE || [];
  const dinoMap = new Map();
  db.forEach(d => dinoMap.set(d.id, d));

  // State Utama
  let activeDino = null;
  let dismissedCooldown = false;
  let dismissedDinoId = null;
  let clipMode = 'idle'; // 'idle' | 'roar' | 'combat'

  // State Zoom, Tilt & Layout
  let userZoomFactor = 1.0;
  let userTiltX = 0; // 0 deg = sejajar dino (mentok bawah), max 55 deg = lihat bagian atas
  let fittedBaseScale = null; // { x, y, z } skala hasil auto-fit sebelum dikali userZoomFactor
  let currentFeetLocalY = -0.25;
  let currentFeetCenter = { x: 0, z: 0 };
  let currentDinoBounds = { width: 0.7, height: 0.7, depth: 0.7 };
  let habitatBaseScale = 1.0;
  let idleBaseTransform = null; // { pos, rot } untuk gerak terbang idle Pterodactyl

  // Tracking tulang kaki untuk penapakan tanah presisi
  let feetTracking = { bones: [], soleOffset: 0.01 };

  // State Roar & Bone Procedural Modulation
  let boundRoarBones = { jaw: [], head: [], neck: [], extra: [] };
  let boundPteroWings = { left: [], right: [] };
  let boneOverrideFade = 0; // 0..1 untuk transisi halus kembali ke idle
  let roarBaseStagePos = null;
  let lastFootstepAt = 0;

  // Tulang rig untuk simulasi bertarung (penyerang & lawan)
  let combatRig = { attacker: null, opponent: null };

  // State Fitur Interaktif
  let anatomyEnabled = false;
  let realScaleEnabled = false;
  let realScaleRestore = null;
  let realScaleRefPerZoom = null;
  let combatState = {
    active: false,
    opponentId: null,
    elapsed: 0,
    phase: 0,
    lastImpactPhase: -1,
    lastRoarCycle: -1,
    combatGroundY: -0.24,
    atkNorm: { pivotToCenterX: 0, pivotToFeetY: 0, pivotToCenterZ: 0 },
    oppNorm: null,
    oppSessionId: 0,
    savedCameraPos: null,
    savedModelPos: null,
    savedModelRot: null,
    savedModelScale: null
  };

  // DOM Elements - Camera Prompt
  const cameraPromptOverlay = document.getElementById('cameraPromptOverlay');
  const btnStartCamera = document.getElementById('btnStartCamera');
  const fileProtocolWarning = document.getElementById('fileProtocolWarning');

  // DOM Elements - HUD
  const scannerHud = document.getElementById('scannerHud');
  const dinoCard = document.getElementById('dinoCard');
  const dinoNameEl = document.getElementById('dinoName');
  const dinoSubtitleEl = document.getElementById('dinoSubtitle');
  const dinoDietBadge = document.getElementById('dinoDietBadge');
  const dinoEraBadge = document.getElementById('dinoEraBadge');
  const dinoHabitatBadge = document.getElementById('dinoHabitatBadge');
  const utilityRail = document.getElementById('utilityRail');

  // DOM Buttons
  const btnCloseDino = document.getElementById('btnCloseDino');
  const btnSound = document.getElementById('btnSound');
  const btnCombat = document.getElementById('btnCombat');
  const btnCombatLabel = document.getElementById('btnCombatLabel');
  const btnHistory = document.getElementById('btnHistory');
  const btnOpenMarkers = document.getElementById('btnOpenMarkers');
  const btnJournal = document.getElementById('btnJournal');
  const journalCountText = document.getElementById('journalCountText');

  const btnAnatomy = document.getElementById('btnAnatomy');
  const btnRealScale = document.getElementById('btnRealScale');
  const btnQuiz = document.getElementById('btnQuiz');
  const btnSnapshot = document.getElementById('btnSnapshot');

  // DOM Anatomy & Combat Overlays
  const anatomyHotspotsLayer = document.getElementById('anatomyHotspotsLayer');
  const anatomyTooltipCard = document.getElementById('anatomyTooltipCard');
  const anatomyTooltipTitle = document.getElementById('anatomyTooltipTitle');
  const anatomyTooltipDetail = document.getElementById('anatomyTooltipDetail');
  const btnCloseAnatomyTooltip = document.getElementById('btnCloseAnatomyTooltip');

  const combatOverlay = document.getElementById('combatOverlay');
  const opponentChipsEl = document.getElementById('opponentChips');
  const combatInfoPanel = document.getElementById('combatInfoPanel');
  const btnToggleCombatInfo = document.getElementById('btnToggleCombatInfo');
  const combatMatchTitle = document.getElementById('combatMatchTitle');
  const combatCompareGrid = document.getElementById('combatCompareGrid');
  const combatActionDesc = document.getElementById('combatActionDesc');
  const combatSciNote = document.getElementById('combatSciNote');

  // DOM Modals & Stage
  const modalHistory = document.getElementById('modalHistory');
  const modalMarkers = document.getElementById('modalMarkers');
  const modalQuiz = document.getElementById('modalQuiz');
  const modalJournal = document.getElementById('modalJournal');
  const toastNotice = document.getElementById('toastNotice');

  const cameraStage = document.getElementById('cameraStage');
  const stageTiltPivot = document.getElementById('stageTiltPivot');
  const stageModel = document.getElementById('stageModel');

  function getStageSpaceEl() {
    return stageTiltPivot || cameraStage;
  }
  const stageOpponent = document.getElementById('stageOpponent');
  const stageHabitat = document.getElementById('stageHabitat');
  const stageParticles = document.getElementById('stageParticles');
  const stageHumanScale = document.getElementById('stageHumanScale');
  const stageImpact = document.getElementById('stageImpact');

  // ==========================================================================
  // JURNAL PENJELAJAH (localStorage 0/5 Badge)
  // ==========================================================================
  const JOURNAL_STORAGE_KEY = 'ar_dino_journal_v1';

  function loadJournal() {
    try {
      const raw = localStorage.getItem(JOURNAL_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {};
  }

  function saveJournal(data) {
    try {
      localStorage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function markJournalScanned(dinoId) {
    const j = loadJournal();
    if (!j[dinoId]) j[dinoId] = { scanned: true, quizPassed: false };
    else j[dinoId].scanned = true;
    saveJournal(j);
    updateJournalBadgeUI();
  }

  function markJournalQuizPassed(dinoId) {
    const j = loadJournal();
    if (!j[dinoId]) j[dinoId] = { scanned: true, quizPassed: true };
    else {
      j[dinoId].scanned = true;
      j[dinoId].quizPassed = true;
    }
    saveJournal(j);
    updateJournalBadgeUI();
  }

  function updateJournalBadgeUI() {
    if (!journalCountText) return;
    const j = loadJournal();
    const count = db.filter(d => j[d.id] && j[d.id].quizPassed).length;
    journalCountText.textContent = `${count}/${db.length}`;
  }

  updateJournalBadgeUI();

  // ==========================================================================
  // TOAST & MODEL LOADED HANDLERS
  // ==========================================================================
  let toastTimer = null;
  function showToast(message, duration = 3000) {
    if (!toastNotice) return;
    toastNotice.querySelector('.toast-text').textContent = message;
    toastNotice.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastNotice.classList.remove('show');
    }, duration);
  }

  if (stageModel) {
    stageModel.addEventListener('model-loaded', () => {
      if (!activeDino) return;
      showToast(`✅ ${activeDino.name} siap`, 1800);
      bindDinoRoarBones(activeDino, stageModel);
      combatRig.attacker = findCombatRigBones(stageModel);
      if (clipMode === 'idle' && activeDino.model.idleAnimation) {
        playDinoClip(stageModel, activeDino.model.idleAnimation, { loop: 'repeat', crossFadeDuration: 0.25 });
      }
      resetFitGuard(activeDino.id);
      scheduleStageLayout(50);
    });
    stageModel.addEventListener('model-error', () => {
      if (activeDino) showToast(`⚠️ Gagal memuat model ${activeDino.name}`, 3000);
    });
  }

  if (stageOpponent) {
    stageOpponent.addEventListener('model-loaded', () => {
      if (!combatState.active || !combatState.opponentId) return;
      const opp = dinoMap.get(combatState.opponentId);
      if (!opp) return;
      finalizeCombatOpponent(opp, combatState.oppSessionId);
    });
  }

  // ==========================================================================
  // INISIALISASI & PERMISSION KAMERA
  // ==========================================================================
  if (window.location.protocol === 'file:') {
    if (fileProtocolWarning) fileProtocolWarning.classList.add('show');
  }

  async function startCameraAccess() {
    if (window.location.protocol === 'file:') {
      alert("Browser memblokir akses kamera pada 'file://'. Harap unggah proyek ini ke GitHub dan buka melalui tautan GitHub Pages (HTTPS) agar kamera langsung aktif di HP atau laptop Anda.");
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert("Browser Anda tidak mendukung akses kamera (getUserMedia) atau koneksi tidak aman (harus localhost atau HTTPS).");
      return;
    }

    try {
      showToast("Mengaktifkan kamera...", 2000);
      let video = document.querySelector('video') || document.getElementById('arjs-video');

      if (!video || !video.srcObject) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 }
          },
          audio: false
        });

        if (video) {
          video.srcObject = stream;
        } else {
          video = document.createElement('video');
          video.id = 'arjs-video';
          video.setAttribute('playsinline', 'true');
          video.setAttribute('webkit-playsinline', 'true');
          video.muted = true;
          video.autoplay = true;
          video.srcObject = stream;
          document.body.appendChild(video);
        }
      }

      if (video) {
        video.setAttribute('playsinline', 'true');
        video.setAttribute('webkit-playsinline', 'true');
        video.muted = true;
        try { await video.play(); } catch (e) {}
      }

      if (cameraPromptOverlay) cameraPromptOverlay.classList.add('hidden');
      showToast("📷 Kamera AR Aktif. Arahkan ke Marker!", 3500);
      ensureVideoPlayback();
    } catch (err) {
      console.error("[Camera] Gagal mengakses kamera:", err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        alert("Akses kamera ditolak. Harap izinkan kamera di pengaturan browser lalu muat ulang halaman.");
      } else {
        alert("Gagal mengaktifkan kamera: " + (err.message || err.name));
      }
    }
  }

  if (btnStartCamera) {
    btnStartCamera.addEventListener('click', () => {
      window.DinoAudio.getAudioContext();
      startCameraAccess();
    });
  }

  function enforceFullscreenCamera() {
    const video = document.querySelector('video') || document.getElementById('arjs-video');
    if (video) {
      video.style.setProperty('position', 'fixed', 'important');
      video.style.setProperty('top', '50%', 'important');
      video.style.setProperty('left', '50%', 'important');
      video.style.setProperty('transform', 'translate(-50%, -50%)', 'important');
      video.style.setProperty('width', '100vw', 'important');
      video.style.setProperty('height', '100vh', 'important');
      video.style.setProperty('min-width', '100vw', 'important');
      video.style.setProperty('min-height', '100vh', 'important');
      video.style.setProperty('max-width', 'none', 'important');
      video.style.setProperty('max-height', 'none', 'important');
      video.style.setProperty('margin', '0', 'important');
      video.style.setProperty('object-fit', 'cover', 'important');
      video.style.setProperty('z-index', '0', 'important');
      video.style.setProperty('display', 'block', 'important');
    }
    const canvas = document.querySelector('.a-canvas');
    if (canvas) {
      canvas.style.setProperty('position', 'fixed', 'important');
      canvas.style.setProperty('top', '0', 'important');
      canvas.style.setProperty('left', '0', 'important');
      canvas.style.setProperty('width', '100vw', 'important');
      canvas.style.setProperty('height', '100vh', 'important');
      canvas.style.setProperty('min-width', '100vw', 'important');
      canvas.style.setProperty('min-height', '100vh', 'important');
      canvas.style.setProperty('margin', '0', 'important');
      canvas.style.setProperty('z-index', '1', 'important');
    }
  }

  function syncCameraProjection() {
    const sceneEl = document.querySelector('a-scene');
    const cam = sceneEl && sceneEl.camera;
    if (!cam || !cam.projectionMatrix) return false;
    const m = cam.projectionMatrix.elements;
    if (!m[5]) return false;

    const viewAspect = window.innerWidth / Math.max(1, window.innerHeight);
    const targetP00 = m[5] / viewAspect;
    if (Math.abs(m[0] - targetP00) < 0.001) return false;

    m[0] = targetP00;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    return true;
  }

  let lastViewportW = window.innerWidth;
  let lastViewportH = window.innerHeight;

  window.addEventListener('resize', () => {
    enforceFullscreenCamera();
    syncCameraProjection();
    if (window.innerWidth === lastViewportW && window.innerHeight === lastViewportH) return;
    lastViewportW = window.innerWidth;
    lastViewportH = window.innerHeight;
    scheduleStageLayout(150);
  });

  window.addEventListener('orientationchange', () => {
    enforceFullscreenCamera();
    setTimeout(() => {
      lastViewportW = window.innerWidth;
      lastViewportH = window.innerHeight;
      syncCameraProjection();
      scheduleStageLayout(150);
    }, 300);
  });

  setInterval(() => {
    enforceFullscreenCamera();
    syncCameraProjection();
  }, 200);

  function ensureVideoPlayback() {
    const checkVideo = setInterval(() => {
      const video = document.querySelector('video') || document.getElementById('arjs-video');
      if (video) {
        video.setAttribute('playsinline', 'true');
        video.setAttribute('webkit-playsinline', 'true');
        video.muted = true;
        video.play().catch(() => {});
        if (video.readyState >= 2 && cameraPromptOverlay) {
          cameraPromptOverlay.classList.add('hidden');
        }
        enforceFullscreenCamera();
        clearInterval(checkVideo);
      }
    }, 300);
    setTimeout(() => clearInterval(checkVideo), 8000);
  }
  ensureVideoPlayback();

  // ==========================================================================
  // ANIMATION MIXER & BONE PROCEDURAL SYNC
  // ==========================================================================
  function resolveClipName(entity, requestedClip) {
    if (!entity || !requestedClip) return requestedClip;
    const mesh = entity.getObject3D('mesh');
    if (mesh && mesh.animations && mesh.animations.length > 0) {
      const match = mesh.animations.find(a => a.name.toLowerCase() === requestedClip.toLowerCase());
      if (match) return match.name;
    }
    return requestedClip;
  }

  function playDinoClip(entity, requestedClip, options = {}) {
    if (!entity || !requestedClip) return;
    // Jangan pasang animation-mixer sebelum mesh GLB termuat agar klip tidak terlewat
    if (!entity.getObject3D('mesh')) return;

    const config = {
      clip: resolveClipName(entity, requestedClip),
      loop: options.loop || 'repeat',
      clampWhenFinished: !!options.clampWhenFinished,
      crossFadeDuration: options.crossFadeDuration !== undefined ? options.crossFadeDuration : 0.2
    };
    entity.removeAttribute('animation-mixer');
    requestAnimationFrame(() => {
      if (!activeDino || !entity.getObject3D('mesh')) return;
      entity.setAttribute('animation-mixer', config);
    });
  }

  function restoreIdleAnimation(dino, entity) {
    if (!dino || !entity) return;
    clipMode = 'idle';
    playDinoClip(entity, dino.model.idleAnimation, { loop: 'repeat', crossFadeDuration: 0.22 });
    if (anatomyEnabled) {
      setTimeout(syncAnatomyPosePause, 60);
    }
    scheduleStageLayout(50);
  }

  /**
   * Normalisasi kunci nama bone agar cocok walau GLTFLoader mengubah spasi menjadi underscore
   */
  function normalizeBoneKey(str) {
    return String(str || '').toLowerCase().replace(/[\s_.\[\]:\/-]+/g, '');
  }

  /**
   * Cari bone pada mesh Three.js secara tepat maupun pencocokan substring
   */
  function findBoneByNames(mesh, names) {
    if (!mesh || !names || !names.length) return [];
    const allBones = [];
    mesh.traverse(obj => {
      if (obj.isBone || obj.type === 'Bone') allBones.push(obj);
    });

    const found = [];
    names.forEach(target => {
      const lower = String(target || '').toLowerCase();
      const normTarget = normalizeBoneKey(target);
      let match = allBones.find(b => b.name.toLowerCase() === lower);
      if (!match && normTarget) {
        match = allBones.find(b => normalizeBoneKey(b.name) === normTarget);
      }
      if (!match) {
        match = allBones.find(b => b.name.toLowerCase().includes(lower));
      }
      if (!match && normTarget) {
        match = allBones.find(b => normalizeBoneKey(b.name).includes(normTarget));
      }
      if (match && !found.includes(match)) found.push(match);
    });
    return found;
  }

  /**
   * Deteksi otomatis tulang penting untuk simulasi bertarung (rahang, leher, lengan/cakar, kaki, ekor)
   */
  function findCombatRigBones(entity) {
    const rig = {
      jaw: [], head: [], neck: [], spine: [],
      leftArm: [], rightArm: [], leftLeg: [], rightLeg: [],
      tail: [], leftWing: [], rightWing: []
    };
    if (!entity) return rig;
    const mesh = entity.getObject3D('mesh');
    if (!mesh) return rig;

    mesh.traverse(obj => {
      if (!(obj.isBone || obj.type === 'Bone')) return;
      const n = (obj.name || '').toLowerCase();
      if (n.includes('jaw')) rig.jaw.push(obj);
      else if (n.includes('head') && !n.includes('eye')) rig.head.push(obj);
      else if (n.includes('neck')) rig.neck.push(obj);
      else if (n.includes('spine')) rig.spine.push(obj);
      else if (n.includes('tail')) rig.tail.push(obj);
      else if (n.includes('wing')) {
        if (n.includes('_l_') || n.includes('left')) rig.leftWing.push(obj);
        else if (n.includes('_r_') || n.includes('right')) rig.rightWing.push(obj);
      } else if (n.includes('arm') || n.includes('bicep') || n.includes('forearm') || n.includes('shoulder') || n.includes('elbow') || n.includes('hand')) {
        if (n.includes('_l') || n.includes('left') || n.includes(' l ')) rig.leftArm.push(obj);
        else if (n.includes('_r') || n.includes('right') || n.includes(' r ')) rig.rightArm.push(obj);
      } else if (n.includes('thigh') || n.includes('calf') || n.includes('shin') || n.includes('knee')) {
        if (n.includes('_l') || n.includes('left') || n.includes(' l ')) rig.leftLeg.push(obj);
        else if (n.includes('_r') || n.includes('right') || n.includes(' r ')) rig.rightLeg.push(obj);
      }
    });
    return rig;
  }

  function findFootBones(entity) {
    const bones = [];
    if (!entity) return bones;
    const mesh = entity.getObject3D('mesh');
    if (!mesh) return bones;
    mesh.traverse(obj => {
      if (!(obj.isBone || obj.type === 'Bone')) return;
      const n = (obj.name || '').toLowerCase();
      if (n.includes('hand') || n.includes('finger') || n.includes('wing')) return;
      if (n.includes('toe') || n.includes('foot') || n.includes('ankle')) {
        bones.push(obj);
      }
    });
    return bones;
  }

  /**
   * Render khusus 1 entitas (stageModel atau stageOpponent) untuk mendapatkan
   * kotak piksel layar yang benar-benar tampil setelah GPU skinning.
   */
  function measureEntityScreenRect(entity, otherEntityToHide) {
    if (!entity || !entity.object3D) return null;
    const prevOther = otherEntityToHide && otherEntityToHide.object3D ? otherEntityToHide.object3D.visible : null;
    const prevEntity = entity.object3D.visible;
    entity.object3D.visible = true;
    if (otherEntityToHide && otherEntityToHide.object3D) otherEntityToHide.object3D.visible = false;
    try {
      return measureStageRect(entity);
    } finally {
      entity.object3D.visible = prevEntity;
      if (otherEntityToHide && otherEntityToHide.object3D && prevOther !== null) {
        otherEntityToHide.object3D.visible = prevOther;
      }
    }
  }

  /**
   * Ukur bounding box aktual entitas di ruang lokal cameraStage menggunakan
   * siluet piksel GPU + kedalaman 3D tulang kaki agar presisi untuk semua GLB.
   */
  function measureModelInStageSpace(entity, otherEntityToHide = stageOpponent) {
    const THREE = window.THREE;
    const sceneEl = document.querySelector('a-scene');
    const cam = sceneEl && sceneEl.camera;
    if (!THREE || !entity || !cameraStage || !cam || !cam.projectionMatrix) return null;
    const rootObj = entity.getObject3D('mesh');
    if (!rootObj) return null;

    const rect = measureEntityScreenRect(entity, otherEntityToHide);
    if (!rect) return null;

    const stageSpace = getStageSpaceEl();
    stageSpace.object3D.updateMatrixWorld(true);
    entity.object3D.updateMatrixWorld(true);
    cam.updateMatrixWorld(true);

    const camInv = new THREE.Matrix4().copy(cam.matrixWorld).invert();
    const stageInv = new THREE.Matrix4().copy(stageSpace.object3D.matrixWorld).invert();
    const camToStage = new THREE.Matrix4().multiplyMatrices(stageInv, cam.matrixWorld);
    const v = new THREE.Vector3();

    // Kumpulkan tulang kaki (atau semua tulang jika dinosaurus terbang tanpa kaki)
    const footBones = findFootBones(entity);
    const refBones = footBones.length > 0 ? footBones : [];
    if (refBones.length === 0) {
      rootObj.traverse(obj => {
        if (obj.isBone || obj.type === 'Bone') refBones.push(obj);
      });
    }

    let fx = 0, fz = 0, minBoneCamY = Infinity, cnt = 0;
    refBones.forEach(b => {
      b.getWorldPosition(v);
      v.applyMatrix4(camInv);
      if (isFinite(v.x) && isFinite(v.y) && isFinite(v.z)) {
        fx += v.x;
        fz += v.z;
        if (v.y < minBoneCamY) minBoneCamY = v.y;
        cnt++;
      }
    });

    if (cnt === 0) {
      entity.object3D.getWorldPosition(v);
      v.applyMatrix4(camInv);
      fx = v.x;
      fz = v.z;
      minBoneCamY = v.y;
    } else {
      fx /= cnt;
      fz /= cnt;
    }

    const m = cam.projectionMatrix.elements;
    const feetDepth = Math.max(0.25, -fz);
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);

    const ndcMaxY = 1 - (2 * rect.maxY) / h;
    const ndcMinY = 1 - (2 * rect.minY) / h;
    const ndcCenterX = ((rect.minX + rect.maxX) / w) - 1;

    const soleCamY = (ndcMaxY * feetDepth) / (m[5] || 1);
    const topCamY = (ndcMinY * feetDepth) / (m[5] || 1);
    const centerCamX = (ndcCenterX * feetDepth) / (m[0] || 1);

    const height = Math.max(0.05, topCamY - soleCamY);
    const width = Math.max(0.05, ((rect.maxX - rect.minX) / w) * (2 * feetDepth / (m[0] || 1)));

    const feetLocal = new THREE.Vector3(fx, soleCamY, -feetDepth).applyMatrix4(camToStage);
    const centerLocal = new THREE.Vector3(centerCamX, soleCamY, -feetDepth).applyMatrix4(camToStage);
    const boneMinLocal = new THREE.Vector3(fx, minBoneCamY, -feetDepth).applyMatrix4(camToStage);

    const soleOffset = footBones.length > 0
      ? Math.max(0, Math.min(0.08, boneMinLocal.y - feetLocal.y))
      : 0;

    return {
      minY: feetLocal.y,
      maxY: feetLocal.y + height,
      centerX: footBones.length > 0 ? feetLocal.x : centerLocal.x,
      centerZ: feetLocal.z,
      centerLocal,
      feetLocal,
      width,
      height,
      depth: width * 0.85,
      footBones,
      soleOffset,
      screenRect: rect
    };
  }

  function bindDinoRoarBones(dino, entity) {
    boundRoarBones = { jaw: [], head: [], neck: [], extra: [] };
    boundPteroWings = { left: [], right: [] };
    if (!dino || !entity) return;
    const mesh = entity.getObject3D('mesh');
    if (!mesh) return;
    const cfg = (dino.roarSync && dino.roarSync.bones) || {};
    boundRoarBones.jaw = findBoneByNames(mesh, cfg.jaw);
    boundRoarBones.head = findBoneByNames(mesh, cfg.head);
    boundRoarBones.neck = findBoneByNames(mesh, cfg.neck);
    boundRoarBones.extra = findBoneByNames(mesh, cfg.extra);
    if (dino.id === 'pterodactyl') {
      boundPteroWings.left = findBoneByNames(mesh, ['ptero_l_Wing_ShoulderSHJnt_015', 'ptero_l_Wing_Elbow1SHJnt_016', 'ptero_l_Wing_WristSHJnt_018']);
      boundPteroWings.right = findBoneByNames(mesh, ['ptero_r_Wing_ShoulderSHJnt_023', 'ptero_r_Wing_Elbow1SHJnt_024', 'ptero_r_Wing_WristSHJnt_026']);
    }
  }

  // ==========================================================================
  // PENEMPATAN MODEL RESPONSIF & PROTEKSI measureStageRect()
  // ==========================================================================
  const stageBasePosition = { x: 0, y: -0.35, z: -1.8 };
  if (cameraStage) {
    const basePos = cameraStage.getAttribute('position');
    if (basePos) {
      stageBasePosition.x = basePos.x;
      stageBasePosition.y = basePos.y;
      stageBasePosition.z = basePos.z;
    }
  }

  let layoutTimer = null;
  let lastLayoutAt = 0;
  const fitGuard = { dinoId: null, factor: Infinity, w: 0, h: 0 };
  let fitRetryCount = 0;

  function resetFitGuard(dinoId) {
    fitGuard.dinoId = dinoId;
    fitGuard.factor = Infinity;
    fitGuard.w = window.innerWidth;
    fitGuard.h = window.innerHeight;
    fitRetryCount = 0;
  }

  function scheduleStageLayout(delay = 0) {
    clearTimeout(layoutTimer);
    layoutTimer = setTimeout(() => {
      const sinceLast = performance.now() - lastLayoutAt;
      if (sinceLast < 700) {
        scheduleStageLayout(700 - sinceLast);
        return;
      }
      layoutActiveStage();
    }, delay);
  }

  function parseScale(value) {
    if (typeof value === 'string') {
      const n = value.trim().split(/\s+/).map(Number);
      const s = isFinite(n[0]) && n[0] !== 0 ? n[0] : 1;
      return { x: s, y: isFinite(n[1]) ? n[1] : s, z: isFinite(n[2]) ? n[2] : s };
    }
    if (value && typeof value === 'object') {
      const s = value.x || 1;
      return { x: s, y: value.y || s, z: value.z || s };
    }
    return { x: 1, y: 1, z: 1 };
  }

  function parseVec3(value, fallback) {
    if (typeof value === 'string') {
      const n = value.trim().split(/\s+/).map(Number);
      return {
        x: isFinite(n[0]) ? n[0] : fallback.x,
        y: isFinite(n[1]) ? n[1] : fallback.y,
        z: isFinite(n[2]) ? n[2] : fallback.z
      };
    }
    if (value && typeof value === 'object') {
      return {
        x: isFinite(value.x) ? value.x : fallback.x,
        y: isFinite(value.y) ? value.y : fallback.y,
        z: isFinite(value.z) ? value.z : fallback.z
      };
    }
    return { x: fallback.x, y: fallback.y, z: fallback.z };
  }

  function getSafeScreenArea() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const hudTop = document.querySelector('.hud-top');
    const overlay = document.querySelector('.ar-overlay');

    let top = hudTop ? hudTop.getBoundingClientRect().bottom + 12 : h * 0.1;
    let bottom = h - 12;

    if (dinoCard && dinoCard.classList.contains('visible')) {
      const pad = overlay ? parseFloat(getComputedStyle(overlay).paddingBottom) || 0 : 0;
      bottom = h - pad - dinoCard.offsetHeight - 20;
    }

    top = Math.max(8, top);
    bottom = Math.min(h - 8, bottom);
    if (bottom - top < h * 0.3) bottom = Math.min(h - 8, top + h * 0.3);

    const side = Math.max(12, w * 0.04);
    const rightReserve = utilityRail && utilityRail.classList.contains('visible') ? 66 : side;
    return { left: side, right: w - rightReserve, top, bottom };
  }

  /**
   * Sembunyikan sementara semua elemen tambahan (habitat, bayangan, partikel,
   * manusia skala, lawan simulasi, impact FX) agar measureStageRect() hanya
   * memindai siluet dinosaurus aktif.
   */
  function withExtrasHidden(fn, keepVisibleEntity = null) {
    const extras = [stageHabitat, stageParticles, stageHumanScale, stageOpponent, stageImpact]
      .filter(el => el && el !== keepVisibleEntity);
    const prev = extras.map(el => (el.object3D ? el.object3D.visible : false));
    extras.forEach(el => {
      if (el.object3D) el.object3D.visible = false;
    });
    try {
      return fn();
    } finally {
      extras.forEach((el, idx) => {
        if (el.object3D) el.object3D.visible = prev[idx];
      });
    }
  }

  let measureTarget = null;

  function measureStageRect(keepVisibleEntity = null) {
    const sceneEl = document.querySelector('a-scene');
    const renderer = sceneEl && sceneEl.renderer;
    const cam = sceneEl && sceneEl.camera;
    const THREE = window.THREE;
    if (!renderer || !cam || !THREE) return null;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const mw = Math.min(400, Math.max(192, Math.round(w * 0.55)));
    const mh = Math.max(1, Math.round(mw * h / w));

    if (!measureTarget || measureTarget.width !== mw || measureTarget.height !== mh) {
      if (measureTarget) measureTarget.dispose();
      measureTarget = new THREE.WebGLRenderTarget(mw, mh);
    }

    return withExtrasHidden(() => {
      const prevTarget = renderer.getRenderTarget();
      const prevClearColor = renderer.getClearColor(new THREE.Color());
      const prevClearAlpha = renderer.getClearAlpha();
      const prevAutoClear = renderer.autoClear;

      sceneEl.object3D.updateMatrixWorld(true);
      cam.updateMatrixWorld(true);

      renderer.setRenderTarget(measureTarget);
      renderer.setClearColor(0x000000, 0);
      renderer.autoClear = true;
      renderer.clear(true, true, true);
      renderer.render(sceneEl.object3D, cam);

      const buffer = new Uint8Array(mw * mh * 4);
      renderer.readRenderTargetPixels(measureTarget, 0, 0, mw, mh, buffer);

      renderer.setRenderTarget(prevTarget);
      renderer.setClearColor(prevClearColor, prevClearAlpha);
      renderer.autoClear = prevAutoClear;

      let minX = mw, minY = mh, maxX = -1, maxY = -1;
      for (let y = 0; y < mh; y++) {
        const row = y * mw * 4;
        for (let x = 0; x < mw; x++) {
          if (buffer[row + x * 4 + 3] > 8) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX < 0) return null;

      const toScreenX = (px) => (2 * (px / mw) - 1) * 0.5 * w + 0.5 * w;
      const toScreenY = (py) => (0.5 - (2 * (py / mh) - 1) * 0.5) * h;

      return {
        minX: toScreenX(minX),
        maxX: toScreenX(maxX + 1),
        minY: toScreenY(maxY + 1),
        maxY: toScreenY(minY)
      };
    });
  }

  function measureBaseRect(baseScale) {
    if (!stageModel) return null;
    const displayed = stageModel.getAttribute('scale');
    const restore = displayed && isFinite(displayed.x)
      ? `${displayed.x} ${displayed.y} ${displayed.z}`
      : null;
    const w = window.innerWidth;
    const h = window.innerHeight;

    try {
      for (let k = 1; k >= 0.015625; k /= 2) {
        stageModel.setAttribute('scale', `${baseScale.x * k} ${baseScale.y * k} ${baseScale.z * k}`);
        stageModel.object3D.updateMatrixWorld(true);
        const rect = measureStageRect();
        if (!rect) continue;
        if (rect.minX <= 1 || rect.maxX >= w - 1 || rect.minY <= 1 || rect.maxY >= h - 1) {
          continue;
        }
        return {
          minX: 0,
          minY: 0,
          maxX: (rect.maxX - rect.minX) / k,
          maxY: (rect.maxY - rect.minY) / k
        };
      }
      return null;
    } finally {
      if (restore) stageModel.setAttribute('scale', restore);
      stageModel.object3D.updateMatrixWorld(true);
    }
  }

  function measureWidestFit(baseScale, dino) {
    if (!stageModel) return null;
    const comp = stageModel.components && stageModel.components['animation-mixer'];
    const mixer = comp && comp.mixer;
    const mesh = stageModel.getObject3D('mesh');
    const clips = mesh && mesh.animations;

    const fallback = () => {
      const rect = measureBaseRect(baseScale);
      if (!rect) return null;
      return { fit: computeFitFactor(rect), limiting: [], phases: 0, duration: 0, approximate: true };
    };

    if (!mixer || !clips || !clips.length) return fallback();

    const idleName = dino && dino.model && dino.model.idleAnimation;
    const clip = (idleName && clips.find(c => c.name === idleName)) || clips[0];
    const duration = clip && clip.duration;
    if (!(duration > 0)) return fallback();

    const phases = 8;
    const fadeGuard = Math.min(0.4, duration * 0.1);
    const phaseTime = (i) => (fadeGuard + (i / phases) * duration) % duration;
    const resumeTime = mixer.time;
    const entries = [];
    try {
      for (let i = 0; i < phases; i++) {
        mixer.setTime(phaseTime(i));
        const rect = measureBaseRect(baseScale);
        if (!rect || rect.maxX <= rect.minX || rect.maxY <= rect.minY) continue;
        entries.push({ i, fit: computeFitFactor(rect) });
      }
    } finally {
      mixer.setTime(resumeTime);
      stageModel.object3D.updateMatrixWorld(true);
    }
    if (!entries.length) return fallback();

    const widest = entries.reduce((min, e) => Math.min(min, e.fit), Infinity);
    const limiting = entries.filter(e => e.fit <= widest * 1.02).map(e => e.i);
    return { fit: widest, limiting, phases, duration, phaseTime };
  }

  function refineFitAtDisplayScale(appliedFit, multiplier, baseScale, measured) {
    if (!measured || !measured.limiting.length || !(measured.duration > 0)) {
      return { fit: appliedFit, union: null };
    }
    const comp = stageModel.components && stageModel.components['animation-mixer'];
    const mixer = comp && comp.mixer;
    if (!mixer) return { fit: appliedFit, union: null };

    const w = window.innerWidth;
    const h = window.innerHeight;
    const resumeTime = mixer.time;

    const measureUnion = () => {
      let union = null;
      for (const i of measured.limiting) {
        mixer.setTime(measured.phaseTime(i));
        const rect = measureStageRect();
        if (!rect) continue;
        union = union
          ? {
              minX: Math.min(union.minX, rect.minX),
              maxX: Math.max(union.maxX, rect.maxX),
              minY: Math.min(union.minY, rect.minY),
              maxY: Math.max(union.maxY, rect.maxY)
            }
          : rect;
      }
      return union;
    };

    let fit = appliedFit;
    let union = null;
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        union = measureUnion();
        if (!union) break;
        const unionW = union.maxX - union.minX;
        const unionH = union.maxY - union.minY;
        const outOfCanvas = union.minX <= 1 || union.maxX >= w - 1 ||
          union.minY <= 1 || union.maxY >= h - 1;

        if (unionW >= w * 0.98 || unionH >= h * 0.98) {
          fit *= 0.9;
          applyFitFactor(fit, baseScale);
          continue;
        }
        if (outOfCanvas) {
          const dx = union.maxX > w - 1 ? (w - 2) - union.maxX : union.minX < 1 ? 1 - union.minX : 0;
          const dy = union.maxY > h - 1 ? (h - 2) - union.maxY : union.minY < 1 ? 1 - union.minY : 0;
          shiftStageByPixels(dx, dy);
          continue;
        }
        const correction = Math.min(1, computeFitFactor(union));
        const next = fit * correction;
        if (Math.abs(next - fit) < fit * 0.005) break;
        fit = next;
        applyFitFactor(fit, baseScale);
      }
      union = measureUnion() || union;
    } finally {
      mixer.setTime(resumeTime);
      stageModel.object3D.updateMatrixWorld(true);
    }
    fitGuard.factor = fit / multiplier;
    return { fit, union };
  }

  function shiftStageByPixels(dxPx, dyPx) {
    if (!cameraStage || !activeDino) return;
    const sceneEl = document.querySelector('a-scene');
    const cam = sceneEl && sceneEl.camera;
    if (!cam || !cam.projectionMatrix) return;
    const m = cam.projectionMatrix.elements;
    if (!m[0] || !m[5]) return;

    const modelPos = parseVec3(activeDino.model.position, { x: 0, y: 0, z: 0 });
    const depth = Math.max(0.1, -(stageBasePosition.z + modelPos.z));
    const pos = cameraStage.getAttribute('position');
    const nextX = pos.x + (dxPx * 2 / window.innerWidth) * (depth / m[0]);
    const nextY = pos.y - (dyPx * 2 / window.innerHeight) * (depth / m[5]);

    cameraStage.setAttribute('position', `${nextX} ${nextY} ${pos.z}`);
    cameraStage.object3D.updateMatrixWorld(true);
    cam.updateMatrixWorld(true);
  }

  function computeFitFactor(rect) {
    const safe = getSafeScreenArea();
    const availW = Math.max(1, safe.right - safe.left);
    const availH = Math.max(1, safe.bottom - safe.top);
    const targetW = availW * 0.9;
    const targetH = availH * 0.86;
    return Math.min(
      3,
      targetW / Math.max(1, rect.maxX - rect.minX),
      targetH / Math.max(1, rect.maxY - rect.minY)
    );
  }

  function applyFitFactor(factor, baseScale) {
    if (Math.abs(factor - 1) <= 0.001) return;
    stageModel.setAttribute('scale', `${baseScale.x * factor} ${baseScale.y * factor} ${baseScale.z * factor}`);
    cameraStage.object3D.updateMatrixWorld(true);
  }

  function getFitMultiplier(dino) {
    const value = dino && dino.model && Number(dino.model.fitScale);
    return isFinite(value) && value > 0 ? value : 1;
  }

  function getRealScaleAdj(dino) {
    if (!dino) return 1.0;
    if (dino.id === 'velociraptor') return 0.36;
    if (dino.id === 'pterodactyl') return 0.74;
    return 0.92;
  }

  /**
   * Terapkan zoom pengguna (pinch-to-zoom / scroll) di atas skala hasil auto-fit
   */
  function applyUserZoom() {
    if (!stageModel || !fittedBaseScale) return;
    const rsAdj = realScaleEnabled ? getRealScaleAdj(activeDino) : 1.0;
    stageModel.setAttribute(
      'scale',
      `${fittedBaseScale.x * userZoomFactor * rsAdj} ${fittedBaseScale.y * userZoomFactor * rsAdj} ${fittedBaseScale.z * userZoomFactor * rsAdj}`
    );
    if (!realScaleEnabled || (activeDino && activeDino.habitat && activeDino.habitat.enabled)) {
      alignHabitatToFeet();
    }
    if (realScaleEnabled) updateRealScaleFigure();
  }

  /**
   * Posisikan alas habitat & contact shadow tepat di bawah kaki dinosaurus (3D presisi)
   */
  function alignHabitatToFeet() {
    if (!activeDino || !stageModel || !stageHabitat) return;
    const modelPos = parseVec3(stageModel.getAttribute('position'), { x: 0, y: 0, z: 0 });
    const modelRot = parseVec3(stageModel.getAttribute('rotation'), { x: 0, y: 0, z: 0 });

    const bounds = measureModelInStageSpace(stageModel);
    if (bounds) {
      currentFeetLocalY = bounds.minY;
      currentFeetCenter = { x: bounds.centerX, z: bounds.centerZ };
      currentDinoBounds = { width: bounds.width, height: bounds.height, depth: bounds.depth };
      feetTracking = { bones: bounds.footBones, soleOffset: bounds.soleOffset };

      const habRadius = (activeDino.habitat && activeDino.habitat.groundRadius) || 0.72;
      const footprintSpan = Math.max(bounds.width, bounds.depth);
      habitatBaseScale = Math.max(0.75, Math.min(1.85, (footprintSpan * 0.58) / habRadius));
    } else {
      currentFeetLocalY = modelPos.y - 0.15;
      currentFeetCenter = { x: modelPos.x, z: modelPos.z };
      feetTracking = { bones: [], soleOffset: 0.01 };
      habitatBaseScale = 1.0;
    }

    stageHabitat.setAttribute('position', `${currentFeetCenter.x} ${currentFeetLocalY} ${currentFeetCenter.z}`);
    stageHabitat.setAttribute('rotation', `0 ${modelRot.y} 0`);
    stageHabitat.setAttribute('scale', `${habitatBaseScale} ${habitatBaseScale} ${habitatBaseScale}`);
    if (stageParticles) {
      stageParticles.setAttribute('position', `${currentFeetCenter.x} ${currentFeetLocalY} ${currentFeetCenter.z}`);
    }
  }

  function layoutActiveStage() {
    if (!activeDino || !cameraStage || !stageModel) return;
    if (clipMode === 'roar' || combatState.active) return;
    lastLayoutAt = performance.now();

    const baseScale = parseScale(activeDino.model.scale);
    const basePos = parseVec3(activeDino.model.position, { x: 0, y: 0, z: 0 });

    const prevScale = stageModel.getAttribute('scale');
    const prevCamPos = cameraStage.getAttribute('position');
    const restoreDisplayTransform = () => {
      if (prevScale && isFinite(prevScale.x)) {
        stageModel.setAttribute('scale', `${prevScale.x} ${prevScale.y} ${prevScale.z}`);
      }
      if (prevCamPos && isFinite(prevCamPos.x)) {
        cameraStage.setAttribute('position', `${prevCamPos.x} ${prevCamPos.y} ${prevCamPos.z}`);
      }
      cameraStage.object3D.updateMatrixWorld(true);
    };

    cameraStage.setAttribute('position', `${stageBasePosition.x} ${stageBasePosition.y} ${stageBasePosition.z}`);
    if (stageTiltPivot) stageTiltPivot.setAttribute('rotation', '0 0 0');
    stageModel.setAttribute('position', `${basePos.x} ${basePos.y} ${basePos.z}`);
    stageModel.setAttribute('scale', `${baseScale.x} ${baseScale.y} ${baseScale.z}`);
    cameraStage.object3D.updateMatrixWorld(true);

    if (fitGuard.w !== window.innerWidth || fitGuard.h !== window.innerHeight) {
      resetFitGuard(activeDino.id);
    }

    const measured = measureWidestFit(baseScale, activeDino);
    if (!measured || !(measured.fit > 0)) {
      restoreDisplayTransform();
      if (fitRetryCount < 3) {
        fitRetryCount++;
        scheduleStageLayout(250);
      }
      return;
    }
    if (measured.approximate) {
      restoreDisplayTransform();
      if (fitRetryCount < 3) {
        fitRetryCount++;
        scheduleStageLayout(250);
        return;
      }
    }
    fitRetryCount = 0;

    const safe = getSafeScreenArea();
    if (!measured.approximate && measured.fit < fitGuard.factor) fitGuard.factor = measured.fit;

    // Pusatkan dinosaurus tepat di tengah ruang layar aman (portrait maupun landscape)
    const computeDelta = (r) => ({
      dx: (safe.left + safe.right) / 2 - (r.minX + r.maxX) / 2,
      dy: (safe.top + safe.bottom) / 2 - (r.minY + r.maxY) / 2
    });

    const centerStage = (maxIter) => {
      let rect = measureStageRect();
      for (let i = 0; rect && i < maxIter; i++) {
        const d = computeDelta(rect);
        if (Math.abs(d.dx) < 1.5 && Math.abs(d.dy) < 1.5) break;
        shiftStageByPixels(d.dx, d.dy);
        rect = measureStageRect();
      }
    };

    const multiplier = getFitMultiplier(activeDino);
    let appliedFit = (isFinite(fitGuard.factor) ? fitGuard.factor : measured.fit) * multiplier;
    applyFitFactor(appliedFit, baseScale);

    centerStage(2);
    const refined = refineFitAtDisplayScale(appliedFit, multiplier, baseScale, measured);
    appliedFit = refined.fit;

    if (refined.union) {
      const d = computeDelta(refined.union);
      if (Math.abs(d.dx) >= 1 || Math.abs(d.dy) >= 1) shiftStageByPixels(d.dx, d.dy);
    }
    centerStage(2);

    // Simpan skala dasar ter-fit sebelum dikali userZoomFactor
    fittedBaseScale = {
      x: baseScale.x * appliedFit,
      y: baseScale.y * appliedFit,
      z: baseScale.z * appliedFit
    };

    idleBaseTransform = {
      pos: parseVec3(stageModel.getAttribute('position'), basePos),
      rot: parseVec3(stageModel.getAttribute('rotation'), { x: 0, y: 0, z: 0 })
    };

    if (stageTiltPivot) stageTiltPivot.setAttribute('rotation', `${userTiltX} 0 0`);
    applyUserZoom();
    // Re-align sekali lagi setelah mixer memajukan frame pertama animasi
    setTimeout(() => {
      if (activeDino && !combatState.active && clipMode === 'idle') {
        alignHabitatToFeet();
      }
    }, 180);
  }

  const arSceneEl = document.querySelector('a-scene');
  if (arSceneEl) {
    arSceneEl.addEventListener('renderstart', () => {
      syncCameraProjection();
      scheduleStageLayout(200);
    });
  }

  // ==========================================================================
  // MANAJEMEN DINOSAURUS & CLEANUP
  // ==========================================================================
  function activateDinosaur(dinoId) {
    const dino = dinoMap.get(dinoId);
    if (!dino) return;
    if (dismissedCooldown && dismissedDinoId === dinoId) return;
    if (activeDino && activeDino.id === dinoId) return;

    // Bersihkan mode sebelumnya bila berpindah dinosaurus
    stopCombatSimulation(true);
    setAnatomyEnabled(false);
    setRealScaleEnabled(false);

    activeDino = dino;
    dismissedDinoId = null;
    clipMode = 'idle';
    userZoomFactor = 1.0;
    userTiltX = 0;
    if (stageTiltPivot) stageTiltPivot.setAttribute('rotation', '0 0 0');
    fittedBaseScale = null;
    idleBaseTransform = null;
    feetTracking = { bones: [], soleOffset: 0.01 };
    boundRoarBones = { jaw: [], head: [], neck: [], extra: [] };
    boundPteroWings = { left: [], right: [] };
    combatRig = { attacker: null, opponent: null };

    window.DinoAudio.stop();
    if (btnSound) btnSound.classList.remove('playing');

    // Preload audio MP3 di background agar tombol Suara Roar merespons instan
    if (dino.sound && dino.sound.url) {
      window.DinoAudio.preload(dino.sound.url);
    }

    markJournalScanned(dino.id);

    if (cameraStage && stageModel) {
      stageModel.removeAttribute('animation-mixer');
      cameraStage.setAttribute('visible', true);
      stageModel.setAttribute('visible', true);
      stageModel.setAttribute('gltf-model', dino.model.url);
      stageModel.setAttribute('scale', dino.model.scale);
      stageModel.setAttribute('position', dino.model.position);
      stageModel.setAttribute('rotation', dino.model.rotation);

      if (dino.model.idleAnimation && stageModel.getObject3D('mesh')) {
        playDinoClip(stageModel, dino.model.idleAnimation, { loop: 'repeat', crossFadeDuration: 0.3 });
      }

      // Bangun diorama habitat 3D, bayangan kontak, & partikel (pterodactyl tanpa tanah)
      if (window.AREnvironment) {
        window.AREnvironment.buildForDinosaur(dino, stageHabitat, stageParticles);
      }

      resetFitGuard(dino.id);
      scheduleStageLayout(50);
    }

    // Perbarui HUD Informasi
    dinoNameEl.textContent = dino.name;
    dinoSubtitleEl.textContent = dino.subtitle || dino.scientificName;
    dinoDietBadge.textContent = dino.diet;
    dinoEraBadge.textContent = dino.era.split('(')[0].trim();
    if (dinoHabitatBadge) {
      dinoHabitatBadge.textContent = (dino.habitat && dino.habitat.label) || 'Habitat';
    }

    dinoCard.classList.add('visible');
    if (utilityRail) utilityRail.classList.add('visible');
    btnCloseDino.style.display = 'flex';
    scannerHud.classList.add('hidden');

    showToast(`🦕 ${dino.name} terdeteksi, memuat model...`);
  }

  function getActiveEntity() {
    return activeDino ? stageModel : null;
  }

  function dismissDinosaur() {
    if (!activeDino) return;
    const previousDinoId = activeDino.id;

    stopCombatSimulation(true);
    setAnatomyEnabled(false);
    setRealScaleEnabled(false);

    window.DinoAudio.stop();
    btnSound.classList.remove('playing');

    if (window.AREnvironment) {
      window.AREnvironment.cleanup(stageHabitat, stageParticles, stageHumanScale, stageImpact);
    }

    if (cameraStage) {
      cameraStage.setAttribute('visible', false);
      cameraStage.setAttribute('position', `${stageBasePosition.x} ${stageBasePosition.y} ${stageBasePosition.z}`);
    }
    if (stageModel) {
      stageModel.removeAttribute('animation-mixer');
      stageModel.setAttribute('visible', false);
    }
    if (stageOpponent) {
      stageOpponent.removeAttribute('animation-mixer');
      stageOpponent.setAttribute('visible', false);
    }

    activeDino = null;
    fittedBaseScale = null;
    idleBaseTransform = null;
    userZoomFactor = 1.0;
    userTiltX = 0;
    if (stageTiltPivot) stageTiltPivot.setAttribute('rotation', '0 0 0');
    feetTracking = { bones: [], soleOffset: 0.01 };
    boundRoarBones = { jaw: [], head: [], neck: [], extra: [] };
    boundPteroWings = { left: [], right: [] };
    combatRig = { attacker: null, opponent: null };

    dinoCard.classList.remove('visible');
    if (utilityRail) utilityRail.classList.remove('visible');
    btnCloseDino.style.display = 'none';

    closeModal(modalHistory);
    closeModal(modalQuiz);
    scannerHud.classList.remove('hidden');

    dismissedCooldown = true;
    dismissedDinoId = previousDinoId;
    setTimeout(() => {
      dismissedCooldown = false;
      dismissedDinoId = null;
    }, 2500);

    showToast(`Objek dihilangkan. Silakan scan marker/QR lain!`);
  }

  btnCloseDino.addEventListener('click', (e) => {
    e.stopPropagation();
    dismissDinosaur();
  });

  // ==========================================================================
  // SUARA ROAR PRESISI & SINKRONISASI ANIMASI TULANG
  // ==========================================================================
  function triggerRoar() {
    if (!activeDino) return;
    const dino = activeDino;
    const entity = getActiveEntity();

    if (window.DinoAudio.isPlaying) {
      window.DinoAudio.stop();
      btnSound.classList.remove('playing');
      boneOverrideFade = 1;
      if (!combatState.active) restoreIdleAnimation(dino, entity);
      return;
    }

    window.DinoAudio.playRoar(
      dino.sound,
      () => {
        if (activeDino !== dino) return;
        btnSound.classList.add('playing');
        showToast(`🔊 ${dino.name} Mengaum!`, 2000);
        roarBaseStagePos = parseVec3(stageModel.getAttribute('position'), { x: 0, y: 0, z: 0 });
        bindDinoRoarBones(dino, entity);

        const roarMixerComp = entity && entity.components && entity.components['animation-mixer'];
        if (roarMixerComp && roarMixerComp.mixer) {
          roarMixerComp.mixer.timeScale = 1;
        }

        if (dino.model.roarAnimation && !combatState.active) {
          clipMode = 'roar';
          const shouldLoop = !!(dino.roarSync && dino.roarSync.clipLoopDuringAudio);
          playDinoClip(entity, dino.model.roarAnimation, {
            loop: 'repeat',
            clampWhenFinished: !shouldLoop,
            crossFadeDuration: 0.12
          });
        }
      },
      () => {
        if (activeDino !== dino) return;
        btnSound.classList.remove('playing');
        boneOverrideFade = 1;
        if (roarBaseStagePos && !combatState.active) {
          stageModel.setAttribute('position', `${roarBaseStagePos.x} ${roarBaseStagePos.y} ${roarBaseStagePos.z}`);
        }
        if (!combatState.active) restoreIdleAnimation(dino, entity);
      }
    );
  }

  btnSound.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerRoar();
  });

  // ==========================================================================
  // SIMULASI BERBURU / BERTARUNG + PILIH LAWAN CEPAT
  // ==========================================================================
  function renderOpponentPicker(dino) {
    if (!opponentChipsEl) return;
    opponentChipsEl.innerHTML = '';
    const others = db.filter(d => d.id !== dino.id);
    others.forEach(opp => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'opponent-chip' + (combatState.opponentId === opp.id ? ' active' : '');
      chip.textContent = opp.name.replace('Tyrannosaurus Rex', 'T-Rex');
      chip.addEventListener('click', (e) => {
        e.stopPropagation();
        if (combatState.opponentId === opp.id) return;
        combatState.opponentId = opp.id;
        renderOpponentPicker(dino);
        spawnCombatOpponent(opp);
        updateCombatInfoPanel(dino, opp);
      });
      opponentChipsEl.appendChild(chip);
    });
  }

  function updateCombatInfoPanel(dino, opp) {
    if (!dino || !opp) return;
    combatMatchTitle.textContent = `${dino.name} vs ${opp.name}`;
    combatCompareGrid.innerHTML = `
      <div class="combat-side-box">
        <strong>${dino.name}</strong>
        <div>${dino.realScale ? dino.realScale.label : dino.size}</div>
        <div>${dino.combat ? dino.combat.weapon : ''}</div>
      </div>
      <div class="combat-side-box">
        <strong>${opp.name}</strong>
        <div>${opp.realScale ? opp.realScale.label : opp.size}</div>
        <div>${opp.combat ? opp.combat.role : opp.diet}</div>
      </div>
    `;
    combatActionDesc.textContent = dino.combat ? dino.combat.summary : '';
    combatSciNote.textContent = dino.combat ? dino.combat.scientificNote : '';
  }

  /**
   * Normalisasi ukuran dan offset pivot entitas agar tampil penuh, proporsional,
   * saling berhadapan, dan menapak tepat di arena simulasi bertarung.
   */
  function normalizeCombatEntity(entity, dinoCfg, otherEntity, rotY) {
    const fallback = { pivotToCenterX: 0, pivotToFeetY: 0, pivotToCenterZ: 0 };
    if (!entity || !dinoCfg || !entity.getObject3D('mesh')) return fallback;

    if (dinoCfg.id === 'brachiosaurus') {
      // Skala terkalibrasi agar Brachiosaurus tampil raksasa & menapak pas pada combatGroundY
      const combatScale = 0.175;
      entity.setAttribute('rotation', `0 ${rotY} 0`);
      entity.setAttribute('scale', `${combatScale} ${combatScale} ${combatScale}`);
      entity.object3D.updateMatrixWorld(true);
      return {
        pivotToCenterX: rotY >= 0 ? 0.24 : -0.24,
        pivotToFeetY: 0.512 * combatScale,
        pivotToCenterZ: 0
      };
    }

    const groundY = combatState.combatGroundY;
    entity.setAttribute('rotation', `0 ${rotY} 0`);
    entity.setAttribute('position', `0 ${groundY} 0.05`);
    entity.object3D.updateMatrixWorld(true);

    const w = window.innerWidth;
    const h = window.innerHeight;
    let m = measureModelInStageSpace(entity, otherEntity);

    // Jika terlalu tinggi hingga keluar batas atas/bawah layar, perkecil bertahap hingga terbaca
    for (let step = 0; step < 4; step++) {
      if (!m || !m.screenRect) break;
      const rectW = m.screenRect.maxX - m.screenRect.minX;
      if (m.screenRect.minY > 4 && m.screenRect.maxY < h - 4 && rectW < w * 0.96) {
        break;
      }
      const curS = parseScale(entity.getAttribute('scale'));
      entity.setAttribute('scale', `${curS.x * 0.65} ${curS.y * 0.65} ${curS.z * 0.65}`);
      entity.object3D.updateMatrixWorld(true);
      m = measureModelInStageSpace(entity, otherEntity);
    }
    if (!m) return fallback;

    const targetH = dinoCfg.id === 'brachiosaurus' ? 0.72
      : (dinoCfg.id === 'velociraptor' ? 0.32
      : (dinoCfg.id === 'pterodactyl' ? 0.42
      : (dinoCfg.id === 'trex' ? 0.44 : 0.54)));
    // Dino bertubuh panjang (Brachiosaurus, T-Rex, Spinosaurus) diberi maxW lebih lebar agar tingginya tetap gagah
    const maxW = dinoCfg.id === 'brachiosaurus' ? 1.65
      : (dinoCfg.id === 'trex' || dinoCfg.id === 'spinosaurus' ? 1.15 : 0.78);
    const ratio = Math.max(0.25, Math.min(4.0, Math.min(targetH / Math.max(0.05, m.height), maxW / Math.max(0.05, m.width))));

    const curS = parseScale(entity.getAttribute('scale'));
    entity.setAttribute('scale', `${curS.x * ratio} ${curS.y * ratio} ${curS.z * ratio}`);
    entity.object3D.updateMatrixWorld(true);

    const m2 = measureModelInStageSpace(entity, otherEntity) || m;
    const ePos = parseVec3(entity.getAttribute('position'), { x: 0, y: groundY, z: 0.05 });

    return {
      pivotToCenterX: m2.centerLocal.x - ePos.x,
      pivotToFeetY: ePos.y - m2.minY,
      pivotToCenterZ: m2.centerLocal.z - ePos.z
    };
  }

  function getCombatClipForDino(dinoCfg) {
    if (!dinoCfg) return null;
    // Spinosaurus & Brachiosaurus memakai klip horizontal agar posturnya tetap solid menghadap lawan
    if (dinoCfg.id === 'spinosaurus' || dinoCfg.id === 'brachiosaurus') {
      return dinoCfg.model.idleAnimation || dinoCfg.model.roarAnimation;
    }
    return dinoCfg.model.roarAnimation || dinoCfg.model.idleAnimation;
  }

  function finalizeCombatOpponent(opp, sessionId, retryCount = 0) {
    if (!combatState.active || combatState.oppSessionId !== sessionId || !opp) return;
    if (!stageOpponent || !stageOpponent.getObject3D('mesh')) return;

    if (retryCount === 0) {
      combatRig.opponent = findCombatRigBones(stageOpponent);
      const clip = getCombatClipForDino(opp);
      if (clip) {
        playDinoClip(stageOpponent, clip, { loop: 'repeat', crossFadeDuration: 0.18 });
      }
    }
    setTimeout(() => {
      if (!combatState.active || combatState.oppSessionId !== sessionId) return;
      if (opp.id === 'brachiosaurus') {
        combatState.oppNorm = normalizeCombatEntity(stageOpponent, opp, stageModel, -90);
        stageOpponent.setAttribute('visible', true);
        return;
      }
      const mCheck = measureModelInStageSpace(stageOpponent, stageModel);
      if (!mCheck && retryCount < 3) {
        finalizeCombatOpponent(opp, sessionId, retryCount + 1);
        return;
      }
      combatState.oppNorm = normalizeCombatEntity(stageOpponent, opp, stageModel, -90);
      stageOpponent.setAttribute('visible', true);
    }, 120);
  }

  function spawnCombatOpponent(opp) {
    if (!stageOpponent || !opp) return;
    combatState.oppNorm = null;
    combatState.oppSessionId += 1;
    const mySid = combatState.oppSessionId;
    combatRig.opponent = null;

    const prevUrl = stageOpponent.getAttribute('gltf-model');
    const baseScale = parseScale(opp.model.scale);
    stageOpponent.removeAttribute('animation-mixer');
    stageOpponent.setAttribute('visible', true);
    stageOpponent.setAttribute('scale', `${baseScale.x} ${baseScale.y} ${baseScale.z}`);
    stageOpponent.setAttribute('position', `0.38 ${combatState.combatGroundY} 0.05`);
    stageOpponent.setAttribute('rotation', `0 -90 0`);
    stageOpponent.setAttribute('gltf-model', opp.model.url);

    // Jika URL sama dengan yang sudah terpasang di stageOpponent, model-loaded tidak terpanggil ulang
    if (prevUrl === opp.model.url && stageOpponent.getObject3D('mesh')) {
      finalizeCombatOpponent(opp, mySid);
    }
  }

  function startCombatSimulation() {
    if (!activeDino || !cameraStage || !stageModel) return;
    setAnatomyEnabled(false);
    setRealScaleEnabled(false);

    const dino = activeDino;
    const defaultOppId = (dino.combat && dino.combat.defaultOpponent) || db.find(d => d.id !== dino.id).id;
    const opp = dinoMap.get(defaultOppId) || db.find(d => d.id !== dino.id);

    combatState.active = true;
    combatState.opponentId = opp.id;
    combatState.elapsed = 0;
    combatState.lastImpactPhase = -1;
    combatState.lastRoarCycle = 0;
    combatState.combatGroundY = -0.24;
    combatState.savedCameraPos = parseVec3(cameraStage.getAttribute('position'), stageBasePosition);
    combatState.savedModelPos = parseVec3(stageModel.getAttribute('position'), { x: 0, y: 0, z: 0 });
    combatState.savedModelRot = parseVec3(stageModel.getAttribute('rotation'), { x: 0, y: 0, z: 0 });
    combatState.savedModelScale = parseScale(stageModel.getAttribute('scale'));

    clipMode = 'combat';
    btnCombat.classList.add('active');
    btnCombatLabel.textContent = 'Stop';
    combatOverlay.classList.add('visible');

    // Atur framing arena duel agar kedua dinosaurus muat utuh di layar
    const hasBrachio = dino.id === 'brachiosaurus' || opp.id === 'brachiosaurus';
    combatState.combatCameraZ = hasBrachio ? -2.65 : -2.45;
    cameraStage.setAttribute('position', `0 -0.22 ${combatState.combatCameraZ}`);
    if (stageHabitat) {
      stageHabitat.setAttribute('position', `0 ${combatState.combatGroundY} 0.05`);
      stageHabitat.setAttribute('rotation', `0 0 0`);
      stageHabitat.setAttribute('scale', `${hasBrachio ? 1.55 : 1.35} 1 ${hasBrachio ? 1.55 : 1.35}`);
    }

    combatRig.attacker = findCombatRigBones(stageModel);
    const atkClip = getCombatClipForDino(dino);
    if (atkClip) {
      playDinoClip(stageModel, atkClip, { loop: 'repeat', crossFadeDuration: 0.15 });
    }
    combatState.atkNorm = normalizeCombatEntity(stageModel, dino, stageOpponent, 90);
    // Ukur ulang 120ms setelah animation-mixer klip duel aktif agar tidak memakai bind-pose
    if (dino.id === 'trex' || dino.id === 'brachiosaurus') {
      setTimeout(() => {
        if (combatState.active && activeDino && activeDino.id === dino.id) {
          const s = combatState.savedModelScale;
          if (s) stageModel.setAttribute('scale', `${s.x} ${s.y} ${s.z}`);
          combatState.atkNorm = normalizeCombatEntity(stageModel, dino, stageOpponent, 90);
        }
      }, 120);
    }

    spawnCombatOpponent(opp);
    renderOpponentPicker(dino);
    updateCombatInfoPanel(dino, opp);

    if (!window.DinoAudio.isPlaying && dino.sound) {
      window.DinoAudio.playRoar(dino.sound);
    }
    showToast(`⚔️ Simulasi: ${dino.name} vs ${opp.name}`, 2400);
  }

  function stopCombatSimulation(silent = false) {
    if (!combatState.active) return;
    combatState.active = false;
    combatState.oppNorm = null;
    resetRigOffsets(combatRig.attacker);
    resetRigOffsets(combatRig.opponent);
    btnCombat.classList.remove('active');
    btnCombatLabel.textContent = 'Simulasi';
    combatOverlay.classList.remove('visible');

    if (stageOpponent) {
      stageOpponent.removeAttribute('animation-mixer');
      stageOpponent.setAttribute('visible', false);
    }

    if (activeDino && cameraStage && stageModel) {
      if (combatState.savedCameraPos) {
        const p = combatState.savedCameraPos;
        cameraStage.setAttribute('position', `${p.x} ${p.y} ${p.z}`);
      }
      if (combatState.savedModelScale) {
        const s = combatState.savedModelScale;
        stageModel.setAttribute('scale', `${s.x} ${s.y} ${s.z}`);
      }
      if (combatState.savedModelPos) {
        const mp = combatState.savedModelPos;
        stageModel.setAttribute('position', `${mp.x} ${mp.y} ${mp.z}`);
      }
      if (combatState.savedModelRot) {
        const mr = combatState.savedModelRot;
        stageModel.setAttribute('rotation', `${mr.x} ${mr.y} ${mr.z}`);
      }
      restoreIdleAnimation(activeDino, stageModel);
      setTimeout(() => {
        if (activeDino && !combatState.active) alignHabitatToFeet();
      }, 120);
    }
    if (!silent) showToast('Simulasi bertarung dihentikan', 1800);
  }

  btnCombat.addEventListener('click', (e) => {
    e.stopPropagation();
    if (combatState.active) stopCombatSimulation();
    else startCombatSimulation();
  });

  if (btnToggleCombatInfo) {
    btnToggleCombatInfo.addEventListener('click', (e) => {
      e.stopPropagation();
      combatInfoPanel.classList.toggle('collapsed');
      btnToggleCombatInfo.textContent = combatInfoPanel.classList.contains('collapsed') ? '▸' : '▾';
    });
  }

  // ==========================================================================
  // EDUKASI INTERAKTIF: ANATOMI HOTSPOT, SKALA MANUSIA, TIMELINE, KUIS, JURNAL
  // ==========================================================================
  let anatomyAnchors = [];

  function resolveAnatomyAnchors(mesh, items) {
    anatomyAnchors = [];
    if (!items || !items.length) return;
    items.forEach(item => {
      let bone = null;
      if (mesh && item.boneHints) {
        const bones = findBoneByNames(mesh, item.boneHints);
        if (bones.length > 0) bone = bones[0];
      }
      anatomyAnchors.push({ item, bone });
    });
  }

  function syncAnatomyPosePause(seekRaisedPose = false) {
    if (!stageModel || !activeDino) return;
    const comp = stageModel.components && stageModel.components['animation-mixer'];
    const mixer = comp && comp.mixer;
    if (!mixer) return;
    const shouldPause = anatomyEnabled && activeDino.id === 'brachiosaurus' && clipMode === 'idle' && !combatState.active;
    if (shouldPause) {
      // Pada klip idle Brachiosaurus, fase t=5.8..8.2s mengangkat leher dan kepala tinggi ke atas
      const BRACHIO_HEAD_UP_TIME = 6.4;
      const clipTime = mixer.time % 13.623;
      if (seekRaisedPose || clipTime < 5.3 || clipTime > 8.6) {
        mixer.timeScale = 1;
        mixer.setTime(BRACHIO_HEAD_UP_TIME);
      }
      mixer.timeScale = 0;
      mixer.update(0);
      stageModel.object3D.updateMatrixWorld(true);
    } else {
      mixer.timeScale = 1;
    }
  }

  function setAnatomyEnabled(enabled) {
    anatomyEnabled = !!enabled;
    if (btnAnatomy) btnAnatomy.classList.toggle('active', anatomyEnabled);
    if (anatomyHotspotsLayer) anatomyHotspotsLayer.classList.toggle('visible', anatomyEnabled);
    if (!anatomyEnabled) {
      anatomyAnchors = [];
      syncAnatomyPosePause(false);
      if (anatomyTooltipCard) anatomyTooltipCard.classList.remove('visible');
      if (anatomyHotspotsLayer) anatomyHotspotsLayer.innerHTML = '';
      return;
    }
    if (!activeDino || !anatomyHotspotsLayer) return;
    anatomyHotspotsLayer.innerHTML = '';

    // Angkat kepala Brachiosaurus ke atas & jeda animasi terlebih dahulu agar pin menempel akurat
    syncAnatomyPosePause(true);
    if (activeDino.id === 'brachiosaurus' && !realScaleEnabled) {
      fittedBaseScale = null;
      scheduleStageLayout(30);
    }

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'anatomy-svg');
    anatomyHotspotsLayer.appendChild(svg);

    const mesh = stageModel ? stageModel.getObject3D('mesh') : null;
    resolveAnatomyAnchors(mesh, activeDino.anatomy || []);

    (activeDino.anatomy || []).forEach((item, idx) => {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('class', 'anatomy-line');
      svg.appendChild(line);

      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'anatomy-dot';
      dot.dataset.index = idx;
      dot.title = item.label;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'anatomy-pin';
      btn.dataset.index = idx;
      btn.textContent = item.label;

      const onSelect = (ev) => {
        ev.stopPropagation();
        anatomyHotspotsLayer.querySelectorAll('.anatomy-pin').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        anatomyTooltipTitle.textContent = item.title;
        anatomyTooltipDetail.textContent = item.detail;
        anatomyTooltipCard.classList.add('visible');
      };

      dot.addEventListener('click', onSelect);
      btn.addEventListener('click', onSelect);

      anatomyHotspotsLayer.appendChild(dot);
      anatomyHotspotsLayer.appendChild(btn);
    });

    updateAnatomyPinsProjection();
    requestAnimationFrame(() => {
      if (!anatomyEnabled) return;
      syncAnatomyPosePause();
      updateAnatomyPinsProjection();
    });
  }

  function updateAnatomyPinsProjection() {
    if (!anatomyEnabled || !activeDino || !anatomyHotspotsLayer) return;
    if (activeDino.id === 'brachiosaurus') {
      syncAnatomyPosePause();
    }
    const sceneEl = document.querySelector('a-scene');
    const cam = sceneEl && sceneEl.camera;
    const THREE = window.THREE;
    if (!cam || !THREE || !stageModel) return;

    stageModel.object3D.updateMatrixWorld(true);
    cam.updateMatrixWorld(true);

    const glCanvas = document.querySelector('.a-canvas');
    const cRect = glCanvas ? glCanvas.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    const viewW = cRect.width > 0 ? cRect.width : window.innerWidth;
    const viewH = cRect.height > 0 ? cRect.height : window.innerHeight;

    const mesh = stageModel.getObject3D('mesh');
    if (mesh && anatomyAnchors.length > 0 && anatomyAnchors.every(a => !a.bone)) {
      resolveAnatomyAnchors(mesh, activeDino.anatomy || []);
    }

    const pins = anatomyHotspotsLayer.querySelectorAll('.anatomy-pin');
    const dots = anatomyHotspotsLayer.querySelectorAll('.anatomy-dot');
    const lines = anatomyHotspotsLayer.querySelectorAll('.anatomy-line');
    const modelWorldPos = new THREE.Vector3();
    stageModel.object3D.getWorldPosition(modelWorldPos);
    const vec = new THREE.Vector3();
    const placed = [];

    (activeDino.anatomy || []).forEach((item, idx) => {
      const pin = pins[idx];
      const dot = dots[idx];
      const line = lines[idx];
      if (!pin || !dot) return;

      const anchor = anatomyAnchors[idx];
      if (anchor && anchor.bone) {
        anchor.bone.getWorldPosition(vec);
      } else {
        const off = item.fallbackOffset || [0, 0.4, 0];
        vec.set(off[0], off[1], off[2]).applyQuaternion(stageModel.object3D.quaternion).add(modelWorldPos);
      }

      vec.project(cam);
      // Jika titik tepat berada di belakang kamera, sembunyikan sementara
      const behindCam = vec.z > 1.0 || vec.z < -1.0;
      const ax = cRect.left + (vec.x * 0.5 + 0.5) * viewW;
      const ay = cRect.top + (-vec.y * 0.5 + 0.5) * viewH;

      const visibleDot = !behindCam && ax >= -20 && ax <= viewW + 20 && ay >= -20 && ay <= viewH + 20;
      dot.style.display = visibleDot ? 'block' : 'none';
      if (line) line.style.display = visibleDot ? 'block' : 'none';

      // Titik jangkar menempel persis di posisi proyeksi bone tubuh tanpa di-clamp
      dot.style.left = `${ax}px`;
      dot.style.top = `${ay}px`;

      // Label pill ditempatkan dekat titik jangkar dan dijaga tetap di area layar aman
      let px = Math.max(78, Math.min(viewW - 84, ax));
      let py = ay < 105 ? ay + 36 : ay - 36;
      py = Math.max(74, Math.min(viewH - 165, py));
      for (const prev of placed) {
        if (Math.abs(px - prev.x) < 125 && Math.abs(py - prev.y) < 34) {
          py = prev.y - 36 >= 74 ? prev.y - 36 : prev.y + 36;
        }
      }
      py = Math.max(74, Math.min(viewH - 165, py));
      placed.push({ x: px, y: py });

      pin.style.left = `${px}px`;
      pin.style.top = `${py}px`;
      if (line && visibleDot) {
        line.setAttribute('x1', ax);
        line.setAttribute('y1', ay);
        line.setAttribute('x2', px);
        line.setAttribute('y2', py);
      }
    });
  }

  if (btnAnatomy) {
    btnAnatomy.addEventListener('click', (e) => {
      e.stopPropagation();
      if (combatState.active) stopCombatSimulation(true);
      setAnatomyEnabled(!anatomyEnabled);
      if (anatomyEnabled) {
        const msg = activeDino && activeDino.id === 'brachiosaurus'
          ? '🦴 Brachiosaurus dijeda — ketuk titik anatomi di tubuhnya!'
          : '🦴 Ketuk titik anatomi pada dinosaurus!';
        showToast(msg, 2400);
      }
    });
  }
  if (btnCloseAnatomyTooltip) {
    btnCloseAnatomyTooltip.addEventListener('click', (e) => {
      e.stopPropagation();
      anatomyTooltipCard.classList.remove('visible');
    });
  }

  function updateRealScaleFigure() {
    if (!realScaleEnabled || !activeDino || !stageHumanScale || !window.AREnvironment) return;
    window.AREnvironment.ensureHumanScaleFigure(stageHumanScale);

    const bounds = measureModelInStageSpace(stageModel);
    const dinoH = (activeDino.realScale && activeDino.realScale.heightMeters) || 4.0;
    const dinoWorldHeight = bounds ? bounds.height : currentDinoBounds.height;
    const dinoWorldWidth = bounds ? bounds.width : currentDinoBounds.width;
    const groundY = bounds ? bounds.minY : currentFeetLocalY;
    const centerX = bounds ? bounds.centerX : currentFeetCenter.x;
    const centerZ = bounds ? bounds.centerZ : currentFeetCenter.z;

    if (!realScaleRefPerZoom) {
      let unitPerMeter = dinoWorldHeight / dinoH;
      if (activeDino.id === 'pterodactyl' && activeDino.realScale && activeDino.realScale.wingspanMeters) {
        unitPerMeter = dinoWorldWidth / activeDino.realScale.wingspanMeters;
      }
      realScaleRefPerZoom = unitPerMeter / Math.max(0.1, userZoomFactor);
    }

    // Skala figur manusia (tinggi dasar figur = 1,70 unit) proporsional tepat terhadap dinosaurus
    const humanScale = Math.max(0.05, Math.min(1.8, realScaleRefPerZoom * userZoomFactor));

    // Tempatkan figur manusia solid di sebelah kanan dekat kaki dinosaurus di atas tanah yang sama
    const maxOffset = activeDino.id === 'brachiosaurus' ? 0.34 : 0.42;
    const offsetX = Math.min(maxOffset, dinoWorldWidth * 0.44 + 0.12);
    stageHumanScale.setAttribute('scale', `${humanScale} ${humanScale} ${humanScale}`);
    stageHumanScale.setAttribute('position', `${centerX + offsetX} ${groundY} ${centerZ + 0.14}`);
    stageHumanScale.setAttribute('visible', true);
  }

  function setRealScaleEnabled(enabled) {
    const next = !!enabled;
    if (realScaleEnabled === next) {
      if (!next && stageHumanScale) stageHumanScale.setAttribute('visible', false);
      return;
    }
    realScaleEnabled = next;
    realScaleRefPerZoom = null;
    if (btnRealScale) btnRealScale.classList.toggle('active', realScaleEnabled);

    if (!realScaleEnabled) {
      if (stageHumanScale) stageHumanScale.setAttribute('visible', false);
      if (activeDino && cameraStage && stageModel && realScaleRestore) {
        const cp = realScaleRestore.cameraPos;
        const mp = realScaleRestore.modelPos;
        const mr = realScaleRestore.modelRot;
        cameraStage.setAttribute('position', `${cp.x} ${cp.y} ${cp.z}`);
        stageModel.setAttribute('position', `${mp.x} ${mp.y} ${mp.z}`);
        stageModel.setAttribute('rotation', `${mr.x} ${mr.y} ${mr.z}`);
        if (activeDino.id === 'pterodactyl' && window.AREnvironment) {
          // Kembalikan Pterodactyl terbang di udara tanpa alas tanah
          window.AREnvironment.buildForDinosaur(activeDino, stageHabitat, stageParticles);
        }
        applyUserZoom();
      }
      realScaleRestore = null;
      return;
    }

    if (!activeDino || !cameraStage || !stageModel) return;
    realScaleRestore = {
      cameraPos: parseVec3(cameraStage.getAttribute('position'), stageBasePosition),
      modelPos: parseVec3(stageModel.getAttribute('position'), { x: 0, y: 0, z: 0 }),
      modelRot: parseVec3(stageModel.getAttribute('rotation'), { x: 0, y: 0, z: 0 })
    };

    // Sesuaikan framing agar dinosaurus + figur manusia 1,7 m muat utuh berdampingan
    const cp = realScaleRestore.cameraPos;
    if (activeDino.id === 'pterodactyl' || activeDino.id === 'velociraptor') {
      cameraStage.setAttribute('position', `${cp.x - 0.08} ${cp.y - 0.05} ${Math.min(cp.z, -2.15)}`);
    } else {
      cameraStage.setAttribute('position', `${cp.x - 0.10} ${cp.y} ${Math.min(cp.z, -2.05)}`);
    }

    applyUserZoom();

    // Khusus Pterodactyl: turunkan ke permukaan tanah yang terlihat jelas di atas kartu HUD
    if (activeDino.id === 'pterodactyl') {
      const mr = realScaleRestore.modelRot;
      stageModel.setAttribute('rotation', `0 ${mr.y} 0`);

      const sceneEl = document.querySelector('a-scene');
      const cam = sceneEl && sceneEl.camera;
      const safe = getSafeScreenArea();
      const camPos = parseVec3(cameraStage.getAttribute('position'), stageBasePosition);
      const curPos = parseVec3(stageModel.getAttribute('position'), { x: 0, y: 0, z: 0 });
      let targetGroundY = curPos.y - 0.12;
      if (cam && cam.projectionMatrix) {
        const m = cam.projectionMatrix.elements;
        const depth = Math.max(0.5, -(camPos.z + curPos.z));
        const groundScreenY = safe.bottom - (safe.bottom - safe.top) * 0.14;
        const ndcY = 1 - (2 * groundScreenY) / Math.max(1, window.innerHeight);
        targetGroundY = (ndcY * depth) / (m[5] || 1) - camPos.y;
      }

      const b = measureModelInStageSpace(stageModel);
      if (b) {
        stageModel.setAttribute('position', `${curPos.x} ${curPos.y + (targetGroundY - b.minY)} ${curPos.z}`);
      }
      const bAfter = measureModelInStageSpace(stageModel);
      const groundY = bAfter ? bAfter.minY : targetGroundY;
      const cx = bAfter ? bAfter.centerX : curPos.x;
      const cz = bAfter ? bAfter.centerZ : curPos.z;
      currentFeetLocalY = groundY;
      currentFeetCenter = { x: cx, z: cz };

      if (window.AREnvironment && stageHabitat) {
        const span = bAfter ? Math.max(0.55, Math.min(0.85, bAfter.width * 0.62)) : 0.62;
        window.AREnvironment.showPteroMeasurementGround(stageHabitat, span);
        stageHabitat.setAttribute('position', `${cx + 0.10} ${groundY} ${cz}`);
        stageHabitat.setAttribute('rotation', `0 0 0`);
        stageHabitat.setAttribute('scale', `1 1 1`);
      }
    }

    realScaleRefPerZoom = null;
    updateRealScaleFigure();
    const label = activeDino.realScale ? activeDino.realScale.label : '';
    showToast(`📏 Skala Asli vs Manusia 1,7 m (${label})`, 2600);
  }

  if (btnRealScale) {
    btnRealScale.addEventListener('click', (e) => {
      e.stopPropagation();
      if (combatState.active) stopCombatSimulation(true);
      setRealScaleEnabled(!realScaleEnabled);
    });
  }

  function renderMesozoicTimeline(activeId) {
    const container = document.getElementById('mesozoicTimeline');
    if (!container) return;
    const activePeriod = (dinoMap.get(activeId)?.realScale?.eraPeriod) || 'cretaceous';
    const sorted = [...db].sort((a, b) => (b.realScale?.myaStart || 0) - (a.realScale?.myaStart || 0));

    container.innerHTML = `
      <div class="timeline-periods">
        <div class="timeline-era-pill triassic">Trias<br><small>252–201 jt</small></div>
        <div class="timeline-era-pill jurassic ${activePeriod === 'jurassic' ? 'active' : ''}">Jura<br><small>201–145 jt</small></div>
        <div class="timeline-era-pill cretaceous ${activePeriod === 'cretaceous' ? 'active' : ''}">Kapur<br><small>145–66 jt</small></div>
      </div>
      <div class="timeline-dino-list">
        ${sorted.map(d => {
          const rs = d.realScale || {};
          const eraName = rs.eraPeriod === 'jurassic' ? 'Jura Akhir' : 'Kapur';
          return `
            <div class="timeline-dino-row ${d.id === activeId ? 'active' : ''}">
              <span>${d.id === activeId ? '▶ ' : ''}${d.name}</span>
              <span>${eraName} (${rs.myaStart || '?'}–${rs.myaEnd || '?'} jt lalu)</span>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function openHistoryModal() {
    if (!activeDino) return;
    document.getElementById('histDinoName').textContent = activeDino.name;
    document.getElementById('histScientificName').textContent = activeDino.scientificName;
    document.getElementById('histZaman').textContent = activeDino.zaman;
    document.getElementById('histEra').textContent = activeDino.era;
    document.getElementById('histAppeared').textContent = activeDino.appeared;
    document.getElementById('histDiet').textContent = activeDino.diet;
    document.getElementById('histSize').textContent = activeDino.size;
    document.getElementById('histWeight').textContent = activeDino.weight;
    document.getElementById('histDescription').textContent = activeDino.history;
    document.getElementById('histExtinction').textContent = activeDino.extinction;

    renderMesozoicTimeline(activeDino.id);

    const funFactsEl = document.getElementById('histFunFacts');
    funFactsEl.innerHTML = '';
    (activeDino.funFacts || []).forEach(fact => {
      const li = document.createElement('li');
      li.textContent = fact;
      li.style.marginBottom = '6px';
      funFactsEl.appendChild(li);
    });
    openModal(modalHistory);
  }

  btnHistory.addEventListener('click', (e) => {
    e.stopPropagation();
    openHistoryModal();
  });

  function openQuizModal() {
    if (!activeDino) return;
    const body = document.getElementById('quizModalBody');
    document.getElementById('quizModalTitle').textContent = `Kuis Observasi: ${activeDino.name}`;
    const questions = activeDino.quiz || [];
    let correctCount = 0;
    let answeredCount = 0;

    body.innerHTML = '';
    questions.forEach((q, qIdx) => {
      const card = document.createElement('div');
      card.className = 'quiz-question-card';
      card.innerHTML = `
        <strong>${qIdx + 1}. ${q.question}</strong>
        <div class="quiz-options"></div>
        <div class="quiz-explanation">${q.explanation}</div>
      `;
      const optsWrap = card.querySelector('.quiz-options');
      const expEl = card.querySelector('.quiz-explanation');

      q.options.forEach((optText, oIdx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'quiz-option-btn';
        btn.textContent = optText;
        btn.addEventListener('click', () => {
          if (btn.disabled) return;
          answeredCount++;
          optsWrap.querySelectorAll('button').forEach((b, i) => {
            b.disabled = true;
            if (i === q.correctIndex) b.classList.add('correct');
          });
          if (oIdx === q.correctIndex) {
            correctCount++;
          } else {
            btn.classList.add('wrong');
          }
          expEl.classList.add('show');

          if (answeredCount === questions.length) {
            if (correctCount === questions.length) {
              markJournalQuizPassed(activeDino.id);
              showToast(`🏆 Lencana ${activeDino.name} terbuka!`, 2800);
            } else {
              showToast(`Skor ${correctCount}/${questions.length}. Coba lagi untuk raih lencana!`, 2800);
            }
          }
        });
        optsWrap.appendChild(btn);
      });
      body.appendChild(card);
    });

    openModal(modalQuiz);
  }

  if (btnQuiz) {
    btnQuiz.addEventListener('click', (e) => {
      e.stopPropagation();
      openQuizModal();
    });
  }

  function openJournalModal() {
    const body = document.getElementById('journalModalBody');
    const j = loadJournal();
    const badgedCount = db.filter(d => j[d.id] && j[d.id].quizPassed).length;

    body.innerHTML = `
      <p style="font-size:0.85rem; color:#94a3b8;">
        Pindai dinosaurus dan selesaikan kuis observasi 3D-nya untuk mengumpulkan seluruh <strong>5 Lencana Penjelajah Mesozoikum</strong>. Progres saat ini: <strong>${badgedCount}/${db.length}</strong>.
      </p>
      <div class="journal-grid">
        ${db.map(d => {
          const entry = j[d.id] || {};
          const statusClass = entry.quizPassed ? 'badged' : (entry.scanned ? 'scanned' : '');
          const statusText = entry.quizPassed ? '🏆 Lencana Diraih' : (entry.scanned ? '👁️ Terpindai' : '🔒 Belum Ditemukan');
          return `
            <div class="journal-item ${entry.quizPassed ? 'completed' : ''}">
              <div>
                <strong style="color:#fff; display:block;">${d.name}</strong>
                <small style="color:#94a3b8;">${d.era.split('(')[0].trim()} • ${d.habitat ? d.habitat.label : ''}</small>
              </div>
              <span class="journal-status ${statusClass}">${statusText}</span>
            </div>
          `;
        }).join('')}
      </div>
    `;
    openModal(modalJournal);
  }

  if (btnJournal) {
    btnJournal.addEventListener('click', (e) => {
      e.stopPropagation();
      openJournalModal();
    });
  }

  // ==========================================================================
  // SNAPSHOT FOTO AR (Video object-fit:cover + WebGL .a-canvas + Badge)
  // ==========================================================================
  function takeARScreenshot() {
    const sceneEl = document.querySelector('a-scene');
    const glCanvas = document.querySelector('.a-canvas');
    const video = document.querySelector('video') || document.getElementById('arjs-video');

    if (!glCanvas) {
      showToast('⚠️ Kanvas AR belum siap', 2000);
      return;
    }

    // Pastikan frame WebGL terbaru ter-render sebelum capture
    if (sceneEl && sceneEl.renderer && sceneEl.camera) {
      sceneEl.renderer.render(sceneEl.object3D, sceneEl.camera);
    }

    const outW = window.innerWidth * Math.min(2, window.devicePixelRatio || 1);
    const outH = window.innerHeight * Math.min(2, window.devicePixelRatio || 1);
    const outCanvas = document.createElement('canvas');
    outCanvas.width = Math.round(outW);
    outCanvas.height = Math.round(outH);
    const ctx = outCanvas.getContext('2d');

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);

    // 1. Gambar frame video kamera dengan perhitungan crop object-fit: cover
    if (video && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const targetRatio = outCanvas.width / outCanvas.height;
      const videoRatio = vw / vh;

      let sx = 0, sy = 0, sw = vw, sh = vh;
      if (videoRatio > targetRatio) {
        sw = vh * targetRatio;
        sx = (vw - sw) / 2;
      } else {
        sh = vw / targetRatio;
        sy = (vh - sh) / 2;
      }
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, outCanvas.width, outCanvas.height);
    }

    // 2. Komposit lapisan WebGL 3D (.a-canvas)
    try {
      ctx.drawImage(glCanvas, 0, 0, outCanvas.width, outCanvas.height);
    } catch (e) {}

    // 3. Watermark / Badge Nama Dinosaurus
    if (activeDino) {
      const pad = Math.round(outCanvas.width * 0.03);
      const badgeH = Math.round(Math.max(44, outCanvas.height * 0.065));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(pad, outCanvas.height - badgeH - pad, Math.min(outCanvas.width - pad * 2, 420), badgeH);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(pad, outCanvas.height - badgeH - pad, 6, badgeH);
      ctx.fillStyle = '#f8fafc';
      ctx.font = `bold ${Math.round(badgeH * 0.42)}px sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.fillText(`🦕 ${activeDino.name} — AR Explorer`, pad + 18, outCanvas.height - badgeH / 2 - pad);
    }

    const link = document.createElement('a');
    link.download = `ar-${activeDino ? activeDino.id : 'dino'}-${Date.now()}.png`;
    link.href = outCanvas.toDataURL('image/png');
    link.click();
    showToast('📸 Foto AR berhasil disimpan!', 2200);
  }

  if (btnSnapshot) {
    btnSnapshot.addEventListener('click', (e) => {
      e.stopPropagation();
      takeARScreenshot();
    });
  }

  // ==========================================================================
  // MODAL HELPERS & MARKER LIST
  // ==========================================================================
  function openModal(modal) {
    if (modal) modal.classList.add('active');
  }
  function closeModal(modal) {
    if (modal) modal.classList.remove('active');
  }

  document.querySelectorAll('.modal-backdrop').forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal(modal);
    });
    const closeBtn = modal.querySelector('.modal-close-btn');
    if (closeBtn) closeBtn.addEventListener('click', () => closeModal(modal));
  });

  btnOpenMarkers.addEventListener('click', () => {
    renderMarkersList();
    openModal(modalMarkers);
  });

  function renderMarkersList() {
    const container = document.getElementById('markersListContainer');
    if (!container) return;
    container.innerHTML = '';

    db.forEach(dino => {
      const item = document.createElement('div');
      item.className = 'marker-card-item';
      item.innerHTML = `
        <div class="marker-card-header">
          <strong>${dino.name}</strong>
          <span class="badge-tag">${dino.marker.type.toUpperCase()}</span>
        </div>
        <div class="marker-preview-wrap">
          <img src="${dino.marker.imagePreview}" alt="Marker ${dino.name}" />
        </div>
        <p style="font-size: 0.8rem; color: #94a3b8; text-align: center;">${dino.marker.description}</p>
        <div class="marker-item-actions">
          <a href="${dino.marker.imagePreview}" target="_blank" download class="btn-small">Unduh Marker</a>
          <button type="button" class="btn-small btn-primary btn-simulate" data-id="${dino.id}">Simulasi Scan</button>
        </div>
      `;
      container.appendChild(item);
    });

    container.querySelectorAll('.btn-simulate').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.getAttribute('data-id');
        closeModal(modalMarkers);
        activateDinosaur(id);
      });
    });
  }

  // ==========================================================================
  // AR.JS MARKER & QR BARCODE DETECTOR
  // ==========================================================================
  document.querySelectorAll('a-marker').forEach(markerEl => {
    const dinoId = markerEl.getAttribute('data-dino-id');
    markerEl.addEventListener('markerFound', () => activateDinosaur(dinoId));
    markerEl.addEventListener('markerLost', () => {});
  });

  if ('BarcodeDetector' in window) {
    try {
      const barcodeDetector = new BarcodeDetector({ formats: ['qr_code'] });
      setInterval(async () => {
        if (activeDino) return;
        const video = document.querySelector('video') || document.getElementById('arjs-video');
        if (!video || video.readyState < 2) return;
        try {
          const barcodes = await barcodeDetector.detect(video);
          for (const barcode of barcodes) {
            const raw = (barcode.rawValue || '').toLowerCase().trim();
            for (const [id] of dinoMap.entries()) {
              if (raw === id || raw.includes(`dino=${id}`) || raw.includes(id)) {
                activateDinosaur(id);
                return;
              }
            }
          }
        } catch (err) {}
      }, 1000);
    } catch (e) {}
  }

  // ==========================================================================
  // INTERAKSI SENTUH: 1-JARI DRAG ROTASI + 2-JARI PINCH-TO-ZOOM + WHEEL
  // ==========================================================================
  let isDragging = false;
  let previousMousePosition = { x: 0, y: 0 };
  let isPinching = false;
  let initialPinchDist = 0;
  let initialPinchZoom = 1.0;

  function rotateActiveStageBy(deltaX, deltaY = 0) {
    const activeEntity = getActiveEntity();
    if (!activeEntity) return;

    // Geser atas/bawah: 0 deg = sejajar dino (mentok bawah), +55 deg = lihat bagian atas dino
    if (Math.abs(deltaY) > 0.01 && stageTiltPivot) {
      userTiltX = Math.max(0, Math.min(55, userTiltX + deltaY * 0.35));
      stageTiltPivot.setAttribute('rotation', `${userTiltX} 0 0`);
    }

    if (combatState.active || Math.abs(deltaX) < 0.01) return;
    const currentRot = activeEntity.getAttribute('rotation') || { x: 0, y: 0, z: 0 };
    const nextY = currentRot.y + deltaX * 0.8;
    activeEntity.setAttribute('rotation', { x: currentRot.x, y: nextY, z: currentRot.z });
    if (idleBaseTransform) idleBaseTransform.rot.y = nextY;

    // Hitung ulang posisi kaki secara langsung agar alas habitat tetap menempel tepat di bawah kaki
    if (stageHabitat && activeDino && activeDino.habitat && activeDino.habitat.enabled) {
      const stageSpace = getStageSpaceEl();
      if (feetTracking.bones.length > 0 && window.THREE && stageSpace) {
        const THREE = window.THREE;
        stageSpace.object3D.updateMatrixWorld(true);
        const stageInv = new THREE.Matrix4().copy(stageSpace.object3D.matrixWorld).invert();
        const v = new THREE.Vector3();
        let fx = 0, fz = 0, minBY = Infinity, cnt = 0;
        feetTracking.bones.forEach(b => {
          b.getWorldPosition(v);
          v.applyMatrix4(stageInv);
          if (isFinite(v.x) && isFinite(v.y) && isFinite(v.z)) {
            fx += v.x;
            fz += v.z;
            if (v.y < minBY) minBY = v.y;
            cnt++;
          }
        });
        if (cnt > 0) {
          currentFeetCenter = { x: fx / cnt, z: fz / cnt };
          currentFeetLocalY = minBY - feetTracking.soleOffset;
        }
      }
      stageHabitat.setAttribute('position', `${currentFeetCenter.x} ${currentFeetLocalY} ${currentFeetCenter.z}`);
      stageHabitat.setAttribute('rotation', { x: 0, y: nextY, z: 0 });
      if (stageParticles) {
        stageParticles.setAttribute('position', `${currentFeetCenter.x} ${currentFeetLocalY} ${currentFeetCenter.z}`);
      }
    }
    if (realScaleEnabled) updateRealScaleFigure();
  }

  window.addEventListener('mousedown', (e) => {
    if (e.target.closest('.ar-overlay') || e.target.closest('.modal-backdrop') || e.target.closest('.camera-prompt-overlay')) return;
    isDragging = true;
    previousMousePosition = { x: e.clientX, y: e.clientY };
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDragging || !activeDino) return;
    const deltaX = e.clientX - previousMousePosition.x;
    const deltaY = e.clientY - previousMousePosition.y;
    previousMousePosition = { x: e.clientX, y: e.clientY };
    rotateActiveStageBy(deltaX, deltaY);
  });

  window.addEventListener('mouseup', () => { isDragging = false; });

  window.addEventListener('wheel', (e) => {
    if (!activeDino || combatState.active) return;
    if (e.target.closest('.modal-backdrop')) return;
    const delta = -Math.sign(e.deltaY) * 0.08;
    userZoomFactor = Math.max(0.55, Math.min(2.1, userZoomFactor + delta));
    applyUserZoom();
  }, { passive: true });

  function getTouchDistance(t1, t2) {
    return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
  }

  window.addEventListener('touchstart', (e) => {
    if (e.target.closest('.ar-overlay') || e.target.closest('.modal-backdrop') || e.target.closest('.camera-prompt-overlay')) return;
    if (e.touches.length === 1) {
      isDragging = true;
      isPinching = false;
      previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    } else if (e.touches.length === 2 && !combatState.active) {
      isDragging = false;
      isPinching = true;
      initialPinchDist = getTouchDistance(e.touches[0], e.touches[1]);
      initialPinchZoom = userZoomFactor;
    }
  }, { passive: true });

  window.addEventListener('touchmove', (e) => {
    if (!activeDino) return;
    if (isPinching && e.touches.length === 2 && initialPinchDist > 10 && !combatState.active) {
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      userZoomFactor = Math.max(0.55, Math.min(2.1, initialPinchZoom * (dist / initialPinchDist)));
      applyUserZoom();
      return;
    }
    if (isDragging && e.touches.length === 1) {
      const deltaX = e.touches[0].clientX - previousMousePosition.x;
      const deltaY = e.touches[0].clientY - previousMousePosition.y;
      previousMousePosition = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      rotateActiveStageBy(deltaX, deltaY);
    }
  }, { passive: true });

  window.addEventListener('touchend', (e) => {
    if (e.touches.length < 2) isPinching = false;
    if (e.touches.length === 0) isDragging = false;
  });

  /**
   * Terapkan offset rotasi tulang secara aman tanpa menumpuk antar frame
   * (zero-accumulation baik untuk tulang yang dianimasikan GLB maupun yang statis).
   */
  function applySafeBoneOffset(b, dx, dy, dz) {
    if (!b) return;
    const ud = b.userData;
    const prev = ud._procLast;
    const writ = ud._procWritten;
    if (prev && writ &&
        Math.abs(b.rotation.x - writ.x) < 1e-4 &&
        Math.abs(b.rotation.y - writ.y) < 1e-4 &&
        Math.abs(b.rotation.z - writ.z) < 1e-4) {
      b.rotation.x -= prev.x;
      b.rotation.y -= prev.y;
      b.rotation.z -= prev.z;
    }
    b.rotation.x += dx;
    b.rotation.y += dy;
    b.rotation.z += dz;
    ud._procLast = { x: dx, y: dy, z: dz };
    ud._procWritten = { x: b.rotation.x, y: b.rotation.y, z: b.rotation.z };
  }

  function resetBoneGroupOffsets(bones) {
    if (!bones || !bones.length) return;
    bones.forEach(b => applySafeBoneOffset(b, 0, 0, 0));
  }

  function resetRigOffsets(rig) {
    if (!rig) return;
    Object.keys(rig).forEach(k => resetBoneGroupOffsets(rig[k]));
  }

  /**
   * Modulasi tulang realistis untuk aksi bertarung (menggigit, mencakar, menendang, mengibas ekor)
   */
  function applyCombatRigAction(rig, dinoCfg, actionKind, intensity, timeSec) {
    if (!rig) return;
    if (intensity <= 0.005) {
      resetRigOffsets(rig);
      return;
    }
    // Reset ringan terlebih dahulu agar grup tulang yang tidak aktif di fase ini kembali bersih
    resetRigOffsets(rig);

    const rs = (dinoCfg && dinoCfg.roarSync) || {};
    const jawAxis = rs.jawAxis || 'x';
    const jawDir = rs.jawDir || 1;
    const applyJaw = (b, ang) => {
      applySafeBoneOffset(
        b,
        jawAxis === 'x' ? ang : 0,
        jawAxis === 'y' ? ang : 0,
        jawAxis === 'z' ? ang : 0
      );
    };

    if (actionKind === 'bite') {
      const snap = Math.sin(intensity * Math.PI);
      const tear = Math.sin(timeSec * 24) * 0.12 * intensity;
      rig.jaw.forEach(b => applyJaw(b, jawDir * 0.42 * snap));
      rig.head.forEach(b => applySafeBoneOffset(b, 0.16 * intensity, tear, tear * 0.5));
      rig.neck.forEach((b, i) => applySafeBoneOffset(b, 0.06 * intensity * (1 - i * 0.15), 0, 0));
    } else if (actionKind === 'claw') {
      const swipeL = Math.sin(timeSec * 14) * 0.42 * intensity;
      const swipeR = Math.sin(timeSec * 14 + Math.PI) * 0.42 * intensity;
      rig.leftArm.forEach((b, i) => applySafeBoneOffset(b, swipeL * (1 - i * 0.2), 0, 0.18 * intensity));
      rig.rightArm.forEach((b, i) => applySafeBoneOffset(b, swipeR * (1 - i * 0.2), 0, -0.18 * intensity));
      rig.jaw.forEach(b => applyJaw(b, jawDir * 0.28 * intensity));
      rig.head.forEach(b => applySafeBoneOffset(b, 0.08 * intensity, Math.sin(timeSec * 12) * 0.1 * intensity, 0));
    } else if (actionKind === 'pounce') {
      const kick = Math.sin(intensity * Math.PI);
      rig.leftLeg.forEach(b => applySafeBoneOffset(b, -0.38 * kick, 0, 0));
      rig.rightLeg.forEach(b => applySafeBoneOffset(b, -0.38 * kick, 0, 0));
      rig.leftArm.forEach(b => applySafeBoneOffset(b, 0.30 * kick, 0, 0));
      rig.rightArm.forEach(b => applySafeBoneOffset(b, 0.30 * kick, 0, 0));
      rig.jaw.forEach(b => applyJaw(b, jawDir * 0.36 * kick));
    } else if (actionKind === 'defense') {
      rig.neck.forEach((b, i) => applySafeBoneOffset(b, -0.10 * intensity * (1 - i * 0.12), 0, 0));
      rig.head.forEach(b => applySafeBoneOffset(b, -0.15 * intensity, 0, 0));
      rig.tail.forEach((b, i) => applySafeBoneOffset(b, 0, Math.sin(timeSec * 12 - i * 0.4) * 0.18 * intensity, 0));
    } else if (actionKind === 'dive') {
      const flap = Math.sin(timeSec * 13) * (0.44 - 0.14 * intensity);
      const sweep = intensity * 0.28;
      rig.leftWing.forEach((b, i) => applySafeBoneOffset(b, 0, -sweep * (0.4 + i * 0.12), flap * (1 - i * 0.12)));
      rig.rightWing.forEach((b, i) => applySafeBoneOffset(b, 0, sweep * (0.4 + i * 0.12), -flap * (1 - i * 0.12)));
      rig.leftLeg.forEach(b => applySafeBoneOffset(b, -0.38 * intensity, 0, 0));
      rig.rightLeg.forEach(b => applySafeBoneOffset(b, -0.38 * intensity, 0, 0));
      const snap = Math.sin(intensity * Math.PI);
      rig.jaw.forEach(b => applyJaw(b, jawDir * 0.45 * snap));
      rig.head.forEach(b => applySafeBoneOffset(b, 0.18 * intensity, 0, 0));
    } else if (actionKind === 'recoil') {
      rig.head.forEach(b => applySafeBoneOffset(b, -0.18 * intensity, 0, Math.sin(timeSec * 18) * 0.1 * intensity));
      rig.neck.forEach(b => applySafeBoneOffset(b, -0.08 * intensity, 0, 0));
    }
  }

  function getAttackKindForDino(dino) {
    const sc = dino && dino.combat && dino.combat.scenarioType;
    if (sc === 'swamp_ambush') return 'claw';
    if (sc === 'raptor_pounce') return 'pounce';
    if (sc === 'herbivore_defense') return 'defense';
    if (sc === 'aerial_dive') return 'dive';
    return 'bite';
  }

  // ==========================================================================
  // FRAME LOOP UTAMA: PARTIKEL, ROAR BONE SYNC, FOOTSTEP, & KOREOGRAFI SIMULASI
  // ==========================================================================
  let lastFrameTime = performance.now();

  function tickFrame(now) {
    requestAnimationFrame(tickFrame);
    const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;
    const elapsedSec = now / 1000;

    if (!activeDino) return;

    // 1. Update habitat water shimmer, atmosfer partikel, & impact rings
    if (window.AREnvironment) {
      window.AREnvironment.update(dt, elapsedSec);
    }

    // 2. Update proyeksi pin anatomi
    if (anatomyEnabled) {
      updateAnatomyPinsProjection();
    }

    // 3. Penapakan kaki kontinu untuk dino darat agar tetap napak saat animasi berjalan
    const stageSpace = getStageSpaceEl();
    if (!combatState.active && activeDino.habitat && activeDino.habitat.enabled && feetTracking.bones.length > 0 && window.THREE && stageSpace) {
      const THREE = window.THREE;
      stageSpace.object3D.updateMatrixWorld(true);
      const stageInv = new THREE.Matrix4().copy(stageSpace.object3D.matrixWorld).invert();
      const v = new THREE.Vector3();
      let fx = 0, fz = 0, minBY = Infinity, cnt = 0;
      feetTracking.bones.forEach(b => {
        b.getWorldPosition(v);
        v.applyMatrix4(stageInv);
        if (isFinite(v.x) && isFinite(v.y) && isFinite(v.z)) {
          fx += v.x;
          fz += v.z;
          if (v.y < minBY) minBY = v.y;
          cnt++;
        }
      });
      if (cnt > 0) {
        currentFeetCenter = { x: fx / cnt, z: fz / cnt };
        currentFeetLocalY = minBY - feetTracking.soleOffset;
        if (stageHabitat) {
          stageHabitat.setAttribute('position', `${currentFeetCenter.x} ${currentFeetLocalY} ${currentFeetCenter.z}`);
        }
        if (stageParticles) {
          stageParticles.setAttribute('position', `${currentFeetCenter.x} ${currentFeetLocalY} ${currentFeetCenter.z}`);
        }
      }
    }

    // 4. Animasi terbang idle Pterodactyl (saat tidak sedang di mode skala tanah atau bertarung)
    if (activeDino.id === 'pterodactyl' && clipMode === 'idle' && !combatState.active && !realScaleEnabled && idleBaseTransform) {
      const bp = idleBaseTransform.pos;
      const br = idleBaseTransform.rot;
      const hoverY = Math.sin(elapsedSec * 2.1) * 0.028;
      const swayZ = Math.cos(elapsedSec * 1.4) * 0.014;
      const bankZ = Math.sin(elapsedSec * 1.35) * 4.2;
      const pitchX = Math.sin(elapsedSec * 2.1 + 0.6) * 2.8;
      stageModel.setAttribute('position', `${bp.x} ${bp.y + hoverY} ${bp.z + swayZ}`);
      stageModel.setAttribute('rotation', `${br.x + pitchX} ${br.y} ${br.z + bankZ}`);

      const comp = stageModel.components && stageModel.components['animation-mixer'];
      const hasActiveAction = comp && comp.activeActions && comp.activeActions.length > 0;
      if (!hasActiveAction && (boundPteroWings.left.length || boundPteroWings.right.length)) {
        const flap = Math.sin(elapsedSec * 5.8) * 0.34;
        boundPteroWings.left.forEach((b, i) => applySafeBoneOffset(b, 0, 0, flap * (1 - i * 0.15)));
        boundPteroWings.right.forEach((b, i) => applySafeBoneOffset(b, 0, 0, -flap * (1 - i * 0.15)));
      }
    }

    // 5. Footstep SFX periodik saat Spinosaurus berjalan di mode idle
    if (activeDino.id === 'spinosaurus' && clipMode === 'idle' && !combatState.active) {
      if (now - lastFootstepAt > 680) {
        lastFootstepAt = now;
        window.DinoAudio.playFootstep(1.1);
      }
    }

    // 6. Modulasi tulang real-time berbasis AnalyserNode saat Roar
    const isRoaring = window.DinoAudio.isPlaying;
    if (isRoaring || boneOverrideFade > 0.01) {
      const energy = isRoaring ? window.DinoAudio.getAudioEnergy() : { overall: 0, low: 0, mid: 0 };
      const weight = isRoaring ? 1.0 : boneOverrideFade;
      if (!isRoaring) boneOverrideFade *= 0.82;

      const rs = activeDino.roarSync || {};
      const jawAxis = rs.jawAxis || 'x';
      const jawAngle = (rs.jawDir || 1) * energy.overall * (rs.jawAmp || 0.34) * weight;
      const headPitch = -energy.mid * (rs.headAmp || 0.14) * weight;
      const neckPitch = -energy.overall * (rs.neckAmp || 0.08) * weight;

      boundRoarBones.jaw.forEach(b => {
        applySafeBoneOffset(
          b,
          jawAxis === 'x' ? jawAngle : 0,
          jawAxis === 'y' ? jawAngle : 0,
          jawAxis === 'z' ? jawAngle : 0
        );
      });
      boundRoarBones.head.forEach(b => {
        applySafeBoneOffset(b, headPitch + (rs.proceduralRaise ? -0.18 * weight : 0), 0, 0);
      });
      boundRoarBones.neck.forEach((b, idx) => {
        applySafeBoneOffset(b, neckPitch * (1 - idx * 0.18) + (rs.proceduralRaise ? -0.12 * weight : 0), 0, 0);
      });
      if (rs.proceduralRaise && boundRoarBones.extra.length > 0) {
        boundRoarBones.extra.forEach((b, idx) => {
          applySafeBoneOffset(b, Math.sin(elapsedSec * 9 + idx) * 0.08 * energy.overall * weight, 0, 0);
        });
      }

      // Getaran tipis tubuh pada puncak volume rendah
      if (roarBaseStagePos && !combatState.active && isRoaring && energy.low > 0.35) {
        const amp = (rs.shakeAmp || 0.01) * energy.low;
        stageModel.setAttribute(
          'position',
          `${roarBaseStagePos.x + (Math.random() - 0.5) * amp} ${roarBaseStagePos.y + (Math.random() - 0.5) * amp * 0.5} ${roarBaseStagePos.z}`
        );
      }
    }

    // 7. Koreografi Simulasi Berburu / Bertarung Realistis (Gigit, Cakar, Lompat, Kibas, Tukik + Balasan Lawan)
    if (combatState.active) {
      combatState.elapsed += dt;
      const t = combatState.elapsed;
      const cycleDur = 5.2;
      const cycle = t % cycleDur;
      const opp = dinoMap.get(combatState.opponentId);
      const scenario = (activeDino.combat && activeDino.combat.scenarioType) || 'predator_duel';
      const oppScenario = (opp && opp.combat && opp.combat.scenarioType) || 'predator_duel';

      const gY = combatState.combatGroundY;
      const aNorm = combatState.atkNorm || { pivotToCenterX: 0, pivotToFeetY: 0, pivotToCenterZ: 0 };
      const oNorm = combatState.oppNorm;

      let ax = -0.38, ay = gY, az = 0.05, aRotX = 0, aRotY = 90, aRotZ = 0;
      let ox = 0.38, oy = gY, oz = 0.05, oRotX = 0, oRotY = -90, oRotZ = 0;
      let atkIntensity = 0, oppAtkIntensity = 0, atkRecoil = 0, oppRecoil = 0;
      let impactPoint = null;

      // Strike 1: Dinosaurus aktif menyerang (1.05s .. 2.35s)
      const s1 = cycle >= 1.05 && cycle <= 2.35 ? Math.sin(((cycle - 1.05) / 1.3) * Math.PI) : 0;
      // Strike 2: Lawan membalas (3.05s .. 4.35s)
      const s2 = cycle >= 3.05 && cycle <= 4.35 ? Math.sin(((cycle - 3.05) / 1.3) * Math.PI) : 0;

      // Gerak Dinosaurus Aktif
      if (scenario === 'aerial_dive') {
        // Tetap menghadap lawan (+88 deg), melayang mengepak sayap lalu menukik tajam menghantam target
        const hover = Math.sin(t * 3.0) * 0.04;
        const swoopBack = cycle < 1.05 ? Math.sin((cycle / 1.05) * Math.PI) * 0.1 : 0;
        const dodgeLift = s2 * 0.14;
        ax = -0.40 - swoopBack + s1 * 0.62 - s2 * 0.12;
        ay = gY + 0.42 + hover + swoopBack * 0.5 + dodgeLift - s1 * 0.28;
        az = 0.05 + Math.sin(t * 2.1) * 0.06;
        aRotY = 88 + Math.sin(t * 1.8) * 14;
        aRotX = s1 * 34 - swoopBack * 80 - s2 * 12;
        aRotZ = Math.sin(t * 2.5) * 14 - s1 * 10;
        atkIntensity = 0.35 + s1 * 0.65;
        if (s1 > 0.72) oppRecoil = (s1 - 0.72) / 0.28;
      } else if (scenario === 'raptor_pounce') {
        const strafe = Math.sin(t * 2.4) * 0.1;
        ax = -0.38 + s1 * 0.56 - s2 * 0.1;
        az = 0.05 + strafe * (1 - s1);
        ay = gY + s1 * 0.24;
        aRotX = -s1 * 18 + s2 * 10;
        aRotZ = strafe * 28;
        atkIntensity = s1;
        if (s1 > 0.68) oppRecoil = (s1 - 0.68) / 0.32;
      } else if (scenario === 'herbivore_defense') {
        const rear = cycle >= 0.85 && cycle <= 1.65 ? Math.sin(((cycle - 0.85) / 0.8) * Math.PI) : 0;
        ay = gY + rear * 0.08;
        ax = -0.38 + s1 * 0.16;
        aRotX = -rear * 10 + s1 * 6;
        aRotY = 90 + Math.sin(s1 * Math.PI) * 32;
        atkIntensity = Math.max(rear * 0.6, s1);
        if (s1 > 0.65) oppRecoil = (s1 - 0.65) / 0.35;
      } else {
        ax = -0.38 + s1 * 0.54 - s2 * 0.12;
        aRotX = s1 * 12 - s2 * 8;
        aRotZ = s1 > 0.7 ? Math.sin(t * 24) * 5 : 0;
        atkIntensity = s1;
        if (s1 > 0.68) oppRecoil = (s1 - 0.68) / 0.32;
      }

      // Gerak Lawan (Recoil saat diserang + Balasan Strike 2)
      if (oppScenario === 'aerial_dive') {
        const hover = Math.sin(t * 3.1 + 1.0) * 0.04;
        const swoopBack = cycle >= 2.3 && cycle < 3.05 ? Math.sin(((cycle - 2.3) / 0.75) * Math.PI) * 0.1 : 0;
        ox = 0.40 + swoopBack - s2 * 0.60 + oppRecoil * 0.14;
        oy = gY + 0.40 + hover + s1 * 0.12 - s2 * 0.26;
        oz = 0.05 + Math.cos(t * 2.0) * 0.06;
        oRotY = -88 - Math.sin(t * 1.7) * 14;
        oRotX = s2 * 34 - swoopBack * 70 - oppRecoil * 14;
        oRotZ = -Math.sin(t * 2.4) * 14;
        oppAtkIntensity = 0.35 + s2 * 0.65;
        if (s2 > 0.72) atkRecoil = (s2 - 0.72) / 0.28;
      } else {
        ox = 0.38 - s2 * 0.52 + oppRecoil * 0.18;
        oy = gY + (oppScenario === 'raptor_pounce' ? s2 * 0.22 : 0);
        oRotX = s2 * 12 - oppRecoil * 14;
        oppAtkIntensity = s2;
        if (s2 > 0.68) atkRecoil = (s2 - 0.68) / 0.32;
      }

      // Reaksi terhentak
      ax -= atkRecoil * 0.14;
      aRotX -= atkRecoil * 10;
      ox += oppRecoil * 0.14;
      oRotZ += oppRecoil * 8;

      applyCombatRigAction(
        combatRig.attacker,
        activeDino,
        atkRecoil > 0.15 ? 'recoil' : getAttackKindForDino(activeDino),
        Math.max(atkIntensity, atkRecoil),
        t
      );
      applyCombatRigAction(
        combatRig.opponent,
        opp,
        oppRecoil > 0.15 ? 'recoil' : getAttackKindForDino(opp),
        Math.max(oppAtkIntensity, oppRecoil),
        t
      );

      if (s1 > 0.76 && s1 < 0.95) impactPoint = { x: (ax + ox) * 0.5 + 0.06, y: gY + 0.28, z: 0.08 };
      else if (s2 > 0.76 && s2 < 0.95) impactPoint = { x: (ax + ox) * 0.5 - 0.06, y: gY + 0.28, z: 0.08 };

      const strikeSlot = Math.floor(t / 1.7);
      if (impactPoint && combatState.lastImpactPhase !== strikeSlot) {
        combatState.lastImpactPhase = strikeSlot;
        window.DinoAudio.playImpact(1.1);
        if (window.AREnvironment) {
          window.AREnvironment.spawnImpactBurst(stageImpact, impactPoint.x, impactPoint.y, impactPoint.z);
        }
        const cz = combatState.combatCameraZ || -2.45;
        cameraStage.setAttribute('position', `0.025 -0.21 ${cz}`);
        setTimeout(() => {
          if (combatState.active) cameraStage.setAttribute('position', `0 -0.22 ${cz}`);
        }, 70);
      }

      const roarSlot = Math.floor(t / cycleDur);
      if (roarSlot > 0 && combatState.lastRoarCycle !== roarSlot && cycle < 0.4) {
        combatState.lastRoarCycle = roarSlot;
        if (!window.DinoAudio.isPlaying && activeDino.sound) {
          window.DinoAudio.playRoar(activeDino.sound);
        }
      }

      // Terapkan posisi dengan kompensasi offset pivot & kaki agar kedua dino menapak pas
      stageModel.setAttribute(
        'position',
        `${ax - aNorm.pivotToCenterX} ${ay + aNorm.pivotToFeetY} ${az - aNorm.pivotToCenterZ}`
      );
      stageModel.setAttribute('rotation', `${aRotX} ${aRotY} ${aRotZ}`);

      if (stageOpponent && oNorm) {
        stageOpponent.setAttribute(
          'position',
          `${ox - oNorm.pivotToCenterX} ${oy + oNorm.pivotToFeetY} ${oz - oNorm.pivotToCenterZ}`
        );
        stageOpponent.setAttribute('rotation', `${oRotX} ${oRotY} ${oRotZ}`);
      }

      if (now - lastFootstepAt > 560) {
        lastFootstepAt = now;
        window.DinoAudio.playFootstep(activeDino.id === 'brachiosaurus' ? 1.5 : 1.0);
      }
    }
  }

  requestAnimationFrame(tickFrame);

  // ==========================================================================
  // CEK PARAMETER URL (?dino=trex)
  // ==========================================================================
  const urlParams = new URLSearchParams(window.location.search);
  const requestedDino = urlParams.get('dino');
  if (requestedDino && dinoMap.has(requestedDino)) {
    setTimeout(() => activateDinosaur(requestedDino), 1200);
  }
});
