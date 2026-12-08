/**
 * ============================================================================
 * AR ENVIRONMENT & DIORAMA MODULE (ar-environment.js)
 * ============================================================================
 * Mengelola seluruh elemen lingkungan 3D realistis & ringan berbasis Three.js:
 * 1. Diorama habitat berlapis per dinosaurus (kecuali pterodactyl terbang):
 *    - Tekstur prosedural 256x256 berdetail (tanah, lumpur, pasir berombak, lumut)
 *    - Kontur permukaan bergelombang di tepi namun rata presisi di tengah kaki
 *    - Properti bioma kaya: pakis melengkung, kayu tumbang berlumut, pohon conifer
 *      bertingkat, batu berlapis/sandstone, alang-alang rawa, teratai, & tulang fosil
 * 2. Contact shadow ganda (inti gelap + ambient lembut) + shadow map
 * 3. Partikel atmosfer ringan (debu gurun, percikan air, daun/spora, angin)
 * 4. Figur siluet 3D manusia (1,7 m) untuk mode Skala Asli
 * 5. Efek benturan/debu & percikan untuk simulasi berburu & bertarung
 * ============================================================================
 */

class AREnvironmentManager {
  constructor() {
    this.habitatGroup = null;
    this.particleGroup = null;
    this.particleSystem = null;
    this.particleData = null;
    this.particleType = null;

    this.humanGroup = null;
    this.impactGroup = null;
    this.impactRings = [];

    this.waterMesh = null;
    this.waterRippleMesh = null;
    this.contactShadowMesh = null;
    this.shadowTex = null;
    this.groundTexCache = new Map();
    this.particleTexCache = new Map();
    this.activeDino = null;
  }

  getTHREE() {
    return window.THREE;
  }

  /**
   * Tekstur radial lembut untuk contact shadow
   */
  getContactShadowTexture() {
    if (this.shadowTex) return this.shadowTex;
    const THREE = this.getTHREE();
    if (!THREE) return null;

    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.38)');
    grad.addColorStop(0.8, 'rgba(0, 0, 0, 0.1)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    this.shadowTex = new THREE.CanvasTexture(canvas);
    return this.shadowTex;
  }

  /**
   * Tekstur prosedural 256x256 kaya detail untuk permukaan tanah sesuai bioma
   */
  getGroundTexture(type, baseHex, accentHex) {
    const key = `${type}:${baseHex}:${accentHex}`;
    if (this.groundTexCache.has(key)) return this.groundTexCache.get(key);
    const THREE = this.getTHREE();
    if (!THREE) return null;

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    // Gradien dasar dari tengah ke tepi
    const bgGrad = ctx.createRadialGradient(128, 128, 20, 128, 128, 140);
    bgGrad.addColorStop(0, baseHex);
    bgGrad.addColorStop(1, accentHex);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 256, 256);

    // Bercak organik tanah / lumut / pasir
    for (let i = 0; i < 160; i++) {
      const rx = ((Math.sin(i * 19.31) * 43758.54) % 1 + 1) % 1 * 256;
      const ry = ((Math.sin(i * 63.71) * 43758.54) % 1 + 1) % 1 * 256;
      const rad = 6 + (i % 18);
      ctx.globalAlpha = 0.08 + (i % 4) * 0.025;
      ctx.fillStyle = i % 3 === 0 ? accentHex : (i % 3 === 1 ? '#1e1b16' : baseHex);
      ctx.beginPath();
      ctx.arc(rx, ry, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Riak pasir khusus gurun Gobi
    if (type === 'gobi_desert') {
      ctx.strokeStyle = 'rgba(245, 200, 130, 0.28)';
      ctx.lineWidth = 3;
      for (let y = 10; y < 256; y += 16) {
        ctx.beginPath();
        for (let x = 0; x <= 256; x += 16) {
          const wy = y + Math.sin(x * 0.06 + y * 0.1) * 4;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
    }

    // Kerikil halus & serat rumput
    for (let i = 0; i < 950; i++) {
      const px = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * 256;
      const py = ((Math.sin(i * 78.233) * 43758.5453) % 1 + 1) % 1 * 256;
      ctx.globalAlpha = 0.14 + (i % 5) * 0.04;
      ctx.fillStyle = i % 4 === 0 ? '#d6d3d1' : (i % 2 === 0 ? accentHex : '#141414');
      ctx.fillRect(px, py, 1.5 + (i % 3), 1.5 + (i % 2));
    }
    ctx.globalAlpha = 1;

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    this.groundTexCache.set(key, tex);
    return tex;
  }

  /**
   * Tekstur partikel lembut
   */
  getParticleTexture(kind) {
    if (this.particleTexCache.has(kind)) return this.particleTexCache.get(kind);
    const THREE = this.getTHREE();
    if (!THREE) return null;

    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    if (kind === 'wind') {
      const grad = ctx.createLinearGradient(0, 32, 64, 32);
      grad.addColorStop(0, 'rgba(226, 244, 255, 0)');
      grad.addColorStop(0.5, 'rgba(226, 244, 255, 0.85)');
      grad.addColorStop(1, 'rgba(226, 244, 255, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(4, 26, 56, 12);
    } else if (kind === 'leaves') {
      ctx.fillStyle = 'rgba(163, 230, 118, 0.9)';
      ctx.beginPath();
      ctx.ellipse(32, 32, 18, 9, Math.PI / 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const color = kind === 'water' ? '147, 229, 255' : '245, 200, 130';
      const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
      grad.addColorStop(0, `rgba(${color}, 0.9)`);
      grad.addColorStop(1, `rgba(${color}, 0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
    }

    const tex = new THREE.CanvasTexture(canvas);
    this.particleTexCache.set(kind, tex);
    return tex;
  }

  clearGroup(group) {
    if (!group) return;
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse(node => {
        if (node.geometry && node.geometry.dispose) node.geometry.dispose();
        if (node.material) {
          if (Array.isArray(node.material)) {
            node.material.forEach(m => m && m.dispose && m.dispose());
          } else if (node.material.dispose) {
            node.material.dispose();
          }
        }
      });
    }
  }

  /**
   * Bangun diorama habitat 3D realistis + contact shadow + partikel.
   * Khusus Pterodactyl (habitat.enabled === false): TIDAK membuat alas tanah.
   */
  buildForDinosaur(dino, stageHabitatEl, stageParticlesEl) {
    const THREE = this.getTHREE();
    if (!THREE || !dino) return;
    this.activeDino = dino;

    if (stageHabitatEl) {
      this.habitatGroup = stageHabitatEl.object3D;
      this.clearGroup(this.habitatGroup);
      this.waterMesh = null;
      this.waterRippleMesh = null;
      this.contactShadowMesh = null;

      const hab = dino.habitat || { enabled: false };
      if (hab.enabled) {
        const radius = hab.groundRadius || 0.75;
        const groundTex = this.getGroundTexture(hab.type, hab.groundColor || '#3d3326', hab.accentColor || '#4f6237');

        // 1. Piringan tanah berlapis: lempeng tepi batu/tanah + permukaan atas bertekstur
        const skirtGeo = new THREE.CylinderGeometry(radius * 0.99, radius * 1.08, 0.055, 36, 1);
        const skirtColor = hab.type === 'gobi_desert' ? 0x824c28 : (hab.type === 'swamp_river' ? 0x2f2922 : 0x322b22);
        const skirtMat = new THREE.MeshStandardMaterial({
          color: skirtColor,
          roughness: 0.96,
          metalness: 0.02
        });
        const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
        skirtMesh.position.y = -0.032; // Tutup atas di -0.0045 agar tidak menembus permukaan atas
        skirtMesh.receiveShadow = true;
        this.habitatGroup.add(skirtMesh);

        // Permukaan atas dengan kontur halus di tepi (tengah tetap datar agar kaki menapak pas)
        const topGeo = new THREE.CircleGeometry(radius, 36, 0, Math.PI * 2);
        topGeo.rotateX(-Math.PI / 2);
        const posAttr = topGeo.attributes.position;
        for (let i = 0; i < posAttr.count; i++) {
          const x = posAttr.getX(i);
          const z = posAttr.getZ(i);
          const d = Math.hypot(x, z) / radius;
          if (d > 0.55) {
            const edgeFactor = (d - 0.55) / 0.45;
            const wave = Math.sin(x * 7.2 + z * 5.4) * 0.010 + Math.cos(z * 8.1) * 0.006;
            posAttr.setY(i, 0.001 + Math.max(0, wave) * edgeFactor);
          } else {
            posAttr.setY(i, 0.001);
          }
        }
        topGeo.computeVertexNormals();

        const topMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: groundTex,
          roughness: hab.type === 'swamp_river' ? 0.72 : 0.92,
          metalness: hab.type === 'swamp_river' ? 0.08 : 0.02
        });
        const topMesh = new THREE.Mesh(topGeo, topMat);
        topMesh.position.y = 0.0;
        topMesh.receiveShadow = true;
        this.habitatGroup.add(topMesh);

        // Tambah gundukan pasir bergelombang untuk gurun Gobi
        if (hab.type === 'gobi_desert') {
          const duneGeo = new THREE.RingGeometry(radius * 0.42, radius * 0.95, 32, 3);
          duneGeo.rotateX(-Math.PI / 2);
          const dPos = duneGeo.attributes.position;
          for (let i = 0; i < dPos.count; i++) {
            const vx = dPos.getX(i);
            const vz = dPos.getZ(i);
            dPos.setY(i, 0.008 + Math.sin(vx * 9.0 + vz * 3.0) * 0.015);
          }
          duneGeo.computeVertexNormals();
          const duneMat = new THREE.MeshStandardMaterial({
            color: 0xd99b52,
            roughness: 0.94,
            transparent: true,
            opacity: 0.65,
            side: THREE.DoubleSide
          });
          const duneMesh = new THREE.Mesh(duneGeo, duneMat);
          duneMesh.receiveShadow = true;
          this.habitatGroup.add(duneMesh);
        }

        // Air sungai/rawa dangkal semi-transparan dengan riak untuk Spinosaurus
        if (hab.type === 'swamp_river') {
          const waterGeo = new THREE.CircleGeometry(radius * 0.96, 36);
          waterGeo.rotateX(-Math.PI / 2);
          const waterMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(hab.waterColor || '#1b5e68'),
            roughness: 0.14,
            metalness: 0.4,
            transparent: true,
            opacity: 0.64
          });
          this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
          this.waterMesh.position.y = 0.007;
          this.waterMesh.receiveShadow = true;
          this.habitatGroup.add(this.waterMesh);

          const rippleGeo = new THREE.RingGeometry(radius * 0.25, radius * 0.72, 32);
          rippleGeo.rotateX(-Math.PI / 2);
          const rippleMat = new THREE.MeshBasicMaterial({
            color: 0xa5f3fc,
            transparent: true,
            opacity: 0.22,
            depthWrite: false
          });
          this.waterRippleMesh = new THREE.Mesh(rippleGeo, rippleMat);
          this.waterRippleMesh.position.y = 0.009;
          this.habitatGroup.add(this.waterRippleMesh);
        }

        // Properti bioma detail & padat di sekeliling diorama
        this.addRichBiomeProps(this.habitatGroup, hab.type, radius);

        // Contact shadow ganda (luas lembut + inti gelap di bawah telapak kaki)
        const shadowScale = hab.contactShadowScale || 1.0;
        if (shadowScale > 0) {
          const shadowGeo = new THREE.PlaneGeometry(radius * 1.15 * shadowScale, radius * 0.85 * shadowScale);
          shadowGeo.rotateX(-Math.PI / 2);
          const shadowMat = new THREE.MeshBasicMaterial({
            map: this.getContactShadowTexture(),
            transparent: true,
            depthWrite: false,
            opacity: 0.82
          });
          this.contactShadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
          this.contactShadowMesh.position.y = 0.01;
          this.habitatGroup.add(this.contactShadowMesh);
        }

        stageHabitatEl.setAttribute('visible', true);
      } else {
        stageHabitatEl.setAttribute('visible', false);
      }
    }

    if (stageParticlesEl) {
      this.particleGroup = stageParticlesEl.object3D;
      this.clearGroup(this.particleGroup);
      this.buildParticles((dino.habitat && dino.habitat.particleType) || 'wind');
      stageParticlesEl.setAttribute('visible', true);
    }
  }

  /**
   * Helper: buat rumpun pakis purba dengan daun melengkung berlapis
   */
  createFernCluster(scale = 1, colorHex = 0x3f6e30) {
    const THREE = this.getTHREE();
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.82,
      side: THREE.DoubleSide
    });
    const fronds = 7;
    for (let i = 0; i < fronds; i++) {
      const ang = (i / fronds) * Math.PI * 2 + (i % 2) * 0.2;
      const frondGeo = new THREE.PlaneGeometry(0.024 * scale, 0.095 * scale, 1, 3);
      const p = frondGeo.attributes.position;
      for (let v = 0; v < p.count; v++) {
        const py = p.getY(v);
        const norm = (py / (0.095 * scale)) + 0.5;
        // Runcingkan ujung daun & lengkungkan keluar
        p.setX(v, p.getX(v) * (1 - norm * 0.78));
        p.setZ(v, Math.pow(norm, 1.8) * 0.045 * scale);
      }
      frondGeo.computeVertexNormals();
      const frond = new THREE.Mesh(frondGeo, mat);
      frond.position.y = 0.032 * scale;
      frond.rotation.y = ang;
      frond.rotation.x = 0.45 + (i % 3) * 0.12;
      group.add(frond);
    }
    return group;
  }

  /**
   * Helper: buat pohon conifer Jura bertingkat realistis
   */
  createConiferTree(scale = 1) {
    const THREE = this.getTHREE();
    const tree = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3221, roughness: 0.95 });
    const needleDark = new THREE.MeshStandardMaterial({ color: 0x224622, roughness: 0.85 });
    const needleMid = new THREE.MeshStandardMaterial({ color: 0x2f5e2c, roughness: 0.82 });

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.011 * scale, 0.02 * scale, 0.14 * scale, 7), trunkMat);
    trunk.position.y = 0.07 * scale;
    trunk.castShadow = true;
    tree.add(trunk);

    const tiers = [
      { y: 0.10, r: 0.062, h: 0.075, mat: needleDark },
      { y: 0.145, r: 0.050, h: 0.070, mat: needleMid },
      { y: 0.185, r: 0.038, h: 0.062, mat: needleDark },
      { y: 0.220, r: 0.024, h: 0.050, mat: needleMid }
    ];
    tiers.forEach(t => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r * scale, t.h * scale, 8), t.mat);
      cone.position.y = t.y * scale;
      cone.castShadow = true;
      tree.add(cone);
    });
    return tree;
  }

  /**
   * Tambahkan bebatuan berlapis, vegetasi, kayu tumbang, alang-alang, & detail bioma
   */
  addRichBiomeProps(group, type, radius) {
    const THREE = this.getTHREE();

    const rockPalette = type === 'gobi_desert'
      ? [0xa35a30, 0x8a4824, 0xc27744]
      : (type === 'swamp_river' ? [0x4c5352, 0x3b4241, 0x646b68] : [0x57534e, 0x44403c, 0x6b6661]);

    // 1. Klaster batu alami (batu induk + batu pendamping + kerikil) di tepi diorama
    const clusterCount = 7;
    for (let i = 0; i < clusterCount; i++) {
      const angle = (i / clusterCount) * Math.PI * 2 + 0.25;
      const dist = radius * (0.68 + (i % 3) * 0.09);
      const cx = Math.cos(angle) * dist;
      const cz = Math.sin(angle) * dist;

      const mainSize = 0.035 + (i % 3) * 0.016;
      const rockMat = new THREE.MeshStandardMaterial({
        color: rockPalette[i % rockPalette.length],
        roughness: 0.92
      });
      const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(mainSize, 1), rockMat);
      mainRock.position.set(cx, mainSize * 0.36, cz);
      mainRock.scale.set(1.35, 0.62, 1.05);
      mainRock.rotation.set(i * 0.4, angle, i * 0.2);
      mainRock.castShadow = true;
      mainRock.receiveShadow = true;
      group.add(mainRock);

      // Batu kecil pendamping & kerikil
      for (let k = 0; k < 2; k++) {
        const subS = mainSize * (0.42 + k * 0.16);
        const sub = new THREE.Mesh(new THREE.DodecahedronGeometry(subS, 0), rockMat);
        sub.position.set(
          cx + Math.cos(angle + k + 1) * mainSize * 1.15,
          subS * 0.32,
          cz + Math.sin(angle + k + 1) * mainSize * 1.15
        );
        sub.scale.set(1.2, 0.55, 0.9);
        sub.receiveShadow = true;
        group.add(sub);
      }
    }

    // 2. Properti spesifik per bioma
    if (type === 'cretaceous_forest') {
      // Pakis rimbun & batang kayu tumbang berlumut untuk T-Rex
      for (let i = 0; i < 9; i++) {
        const ang = (i / 9) * Math.PI * 2 + 0.55;
        const dist = radius * (0.66 + (i % 2) * 0.16);
        const fern = this.createFernCluster(0.85 + (i % 3) * 0.22, i % 2 === 0 ? 0x3b692c : 0x4f7d38);
        fern.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
        group.add(fern);
      }
      // Kayu tumbang berlumut di sisi belakang/samping
      const logMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.95 });
      const mossMat = new THREE.MeshStandardMaterial({ color: 0x4a7337, roughness: 0.9 });
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, radius * 0.45, 8), logMat);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = 0.65;
      log.position.set(-radius * 0.52, 0.018, -radius * 0.42);
      log.castShadow = true;
      group.add(log);
      const moss = new THREE.Mesh(new THREE.SphereGeometry(0.024, 7, 5), mossMat);
      moss.scale.set(1.8, 0.45, 0.9);
      moss.position.set(-radius * 0.52, 0.032, -radius * 0.42);
      group.add(moss);
    } else if (type === 'swamp_river') {
      // Alang-alang rawa (reeds), teratai air, & pakis basah untuk Spinosaurus
      const reedMat = new THREE.MeshStandardMaterial({ color: 0x4d7c3f, roughness: 0.8 });
      const tipMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + 0.4;
        const dist = radius * 0.78;
        const clump = new THREE.Group();
        for (let s = 0; s < 5; s++) {
          const h = 0.11 + (s % 3) * 0.035;
          const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.005, h, 5), reedMat);
          stalk.position.set((s - 2) * 0.012, h * 0.48, ((s % 2) - 0.5) * 0.015);
          stalk.rotation.z = (s - 2) * 0.08;
          clump.add(stalk);
          if (s % 2 === 0) {
            const head = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.024, 6), tipMat);
            head.position.set(stalk.position.x, h * 0.9, stalk.position.z);
            clump.add(head);
          }
        }
        clump.position.set(Math.cos(ang) * dist, 0.005, Math.sin(ang) * dist);
        group.add(clump);
      }
      // Daun teratai mengapung di air rawa
      const padMat = new THREE.MeshStandardMaterial({ color: 0x3f7d47, roughness: 0.7, side: THREE.DoubleSide });
      for (let i = 0; i < 8; i++) {
        const ang = i * 0.85 + 0.3;
        const dist = radius * (0.48 + (i % 3) * 0.14);
        const pad = new THREE.Mesh(new THREE.CircleGeometry(0.026 + (i % 2) * 0.01, 10, 0.2, Math.PI * 1.8), padMat);
        pad.rotation.x = -Math.PI / 2;
        pad.rotation.z = ang;
        pad.position.set(Math.cos(ang) * dist, 0.011, Math.sin(ang) * dist);
        group.add(pad);
      }
    } else if (type === 'gobi_desert') {
      // Semak gurun kering, tebing batu sandstone kecil, & fragmen tulang fosil
      const shrubMat = new THREE.MeshStandardMaterial({ color: 0x8b6e3c, roughness: 0.95 });
      for (let i = 0; i < 7; i++) {
        const ang = (i / 7) * Math.PI * 2 + 0.7;
        const dist = radius * (0.68 + (i % 2) * 0.12);
        const bush = new THREE.Group();
        for (let b = 0; b < 4; b++) {
          const twig = new THREE.Mesh(new THREE.IcosahedronGeometry(0.02, 0), shrubMat);
          twig.position.set(Math.cos(b * 1.6) * 0.016, 0.014, Math.sin(b * 1.6) * 0.016);
          twig.scale.set(1.1, 0.75, 1.1);
          bush.add(twig);
        }
        bush.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
        group.add(bush);
      }
      // Fragmen tulang purba setengah terkubur pasir
      const boneMat = new THREE.MeshStandardMaterial({ color: 0xe5dec9, roughness: 0.85 });
      for (let r = 0; r < 3; r++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.005, 5, 10, Math.PI * 0.65), boneMat);
        rib.position.set(radius * 0.56 + r * 0.022, 0.004, -radius * 0.35 + r * 0.018);
        rib.rotation.set(0.3, 0.7, 0.4);
        group.add(rib);
      }
    } else if (type === 'jurassic_conifer') {
      // Pohon conifer bertingkat + pakis hutan Jura untuk Brachiosaurus
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + 0.45;
        const dist = radius * 0.82;
        const tree = this.createConiferTree(0.85 + (i % 3) * 0.25);
        tree.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
        group.add(tree);
      }
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + 0.2;
        const dist = radius * (0.64 + (i % 2) * 0.14);
        const fern = this.createFernCluster(0.8 + (i % 2) * 0.2, 0x3b6e32);
        fern.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
        group.add(fern);
      }
    }
  }

  /**
   * Bangun sistem partikel atmosfer ringan
   */
  buildParticles(type) {
    const THREE = this.getTHREE();
    if (!THREE || !this.particleGroup) return;

    this.particleType = type;
    const count = type === 'wind' ? 24 : 34;
    const positions = new Float32Array(count * 3);
    const velocities = [];

    for (let i = 0; i < count; i++) {
      if (type === 'water') {
        positions[i * 3] = (Math.random() - 0.5) * 1.1;
        positions[i * 3 + 1] = 0.02 + Math.random() * 0.18;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 1.1;
        velocities.push({
          vx: (Math.random() - 0.5) * 0.08,
          vy: 0.06 + Math.random() * 0.12,
          vz: (Math.random() - 0.5) * 0.08,
          phase: Math.random() * Math.PI * 2
        });
      } else if (type === 'wind') {
        positions[i * 3] = (Math.random() - 0.5) * 1.6;
        positions[i * 3 + 1] = 0.15 + Math.random() * 0.9;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 0.9;
        velocities.push({
          vx: 0.45 + Math.random() * 0.45,
          vy: (Math.random() - 0.5) * 0.06,
          vz: (Math.random() - 0.5) * 0.05,
          phase: Math.random() * Math.PI * 2
        });
      } else if (type === 'sand') {
        positions[i * 3] = (Math.random() - 0.5) * 1.2;
        positions[i * 3 + 1] = 0.03 + Math.random() * 0.45;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 1.2;
        velocities.push({
          vx: 0.16 + Math.random() * 0.18,
          vy: (Math.random() - 0.5) * 0.04,
          vz: (Math.random() - 0.5) * 0.08,
          phase: Math.random() * Math.PI * 2
        });
      } else {
        positions[i * 3] = (Math.random() - 0.5) * 1.2;
        positions[i * 3 + 1] = 0.1 + Math.random() * 0.75;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 1.2;
        velocities.push({
          vx: (Math.random() - 0.5) * 0.08,
          vy: -0.05 - Math.random() * 0.06,
          vz: (Math.random() - 0.5) * 0.08,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      size: type === 'wind' ? 0.085 : (type === 'leaves' ? 0.045 : 0.035),
      map: this.getParticleTexture(type),
      transparent: true,
      opacity: type === 'wind' ? 0.55 : 0.72,
      depthWrite: false
    });

    this.particleSystem = new THREE.Points(geo, mat);
    this.particleData = velocities;
    this.particleGroup.add(this.particleSystem);
  }

  /**
   * Bangun figur 3D manusia dewasa (tinggi tepat 1,70 unit = 1,7 m) yang solid & jelas
   * lengkap dengan bayangan kaki, mistar tinggi 1,7 m, dan label
   */
  ensureHumanScaleFigure(stageHumanEl) {
    const THREE = this.getTHREE();
    if (!THREE || !stageHumanEl) return;
    this.humanGroup = stageHumanEl.object3D;
    if (this.humanGroup.children.length > 0) return;

    const shirtMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.55, metalness: 0.08 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.6 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.85 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 });

    const root = new THREE.Group();

    // Sepatu / alas kaki tepat menyentuh y = 0.00
    const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.19), bootMat);
    bootL.position.set(-0.095, 0.04, 0.03);
    bootL.castShadow = true;
    const bootR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.19), bootMat);
    bootR.position.set(0.095, 0.04, 0.03);
    bootR.castShadow = true;

    // Kaki (celana solid)
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.78, 10), pantsMat);
    legL.position.set(-0.095, 0.45, 0);
    legL.castShadow = true;
    const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.78, 10), pantsMat);
    legR.position.set(0.095, 0.45, 0);
    legR.castShadow = true;

    // Pinggul & Torso jaket penjelajah
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.14, 0.14, 12), pantsMat);
    pelvis.position.set(0, 0.86, 0);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.145, 0.50, 12), shirtMat);
    torso.position.set(0, 1.15, 0);
    torso.castShadow = true;

    // Lengan kiri-kanan + telapak tangan
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.04, 0.46, 8), shirtMat);
    armL.position.set(-0.23, 1.13, 0);
    armL.rotation.z = 0.09;
    armL.castShadow = true;
    const handL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
    handL.position.set(-0.25, 0.88, 0);

    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.04, 0.46, 8), shirtMat);
    armR.position.set(0.23, 1.13, 0);
    armR.rotation.z = -0.09;
    armR.castShadow = true;
    const handR = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
    handR.position.set(0.25, 0.88, 0);

    // Leher, Kepala & Rambut (puncak kepala tepat di y = 1.70)
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.08, 8), skinMat);
    neck.position.set(0, 1.43, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), skinMat);
    head.position.set(0, 1.56, 0);
    head.castShadow = true;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    hair.position.set(0, 1.58, -0.01);

    // Bayangan kontak di bawah kaki manusia
    const shadowGeo = new THREE.CircleGeometry(0.26, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.78
    });
    const footShadow = new THREE.Mesh(shadowGeo, shadowMat);
    footShadow.position.y = 0.005;

    // Mistar garis vertikal 1,7 m di samping figur
    const rulerMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const rulerLine = new THREE.Mesh(new THREE.BoxGeometry(0.018, 1.70, 0.018), rulerMat);
    rulerLine.position.set(0.34, 0.85, 0);
    const tickTop = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.02, 0.02), rulerMat);
    tickTop.position.set(0.30, 1.69, 0);
    const tickBot = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.02, 0.02), rulerMat);
    tickBot.position.set(0.30, 0.01, 0);

    // Label jelas "Manusia 1,7 m"
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 320;
    labelCanvas.height = 80;
    const lctx = labelCanvas.getContext('2d');
    lctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    if (lctx.roundRect) lctx.roundRect(8, 8, 304, 64, 18);
    else lctx.fillRect(8, 8, 304, 64);
    lctx.fill();
    lctx.strokeStyle = '#38bdf8';
    lctx.lineWidth = 4;
    lctx.stroke();
    lctx.fillStyle = '#f8fafc';
    lctx.font = 'bold 30px sans-serif';
    lctx.textAlign = 'center';
    lctx.textBaseline = 'middle';
    lctx.fillText('Manusia 1,7 m', 160, 41);

    const spriteMat = new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(labelCanvas),
      transparent: true,
      depthTest: false
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(0, 1.96, 0);
    sprite.scale.set(1.15, 0.28, 1);

    root.add(
      bootL, bootR, legL, legR, pelvis, torso,
      armL, handL, armR, handR, neck, head, hair,
      footShadow, rulerLine, tickTop, tickBot, sprite
    );
    this.humanGroup.add(root);
  }

  /**
   * Tanah alami sederhana sementara saat mengukur skala Pterodactyl di darat vs manusia
   */
  showPteroMeasurementGround(stageHabitatEl, radius = 0.62) {
    const THREE = this.getTHREE();
    if (!THREE || !stageHabitatEl) return;
    this.habitatGroup = stageHabitatEl.object3D;
    this.clearGroup(this.habitatGroup);

    const groundTex = this.getGroundTexture('ptero_ground', '#5b4c39', '#3f3427');

    const skirtGeo = new THREE.CylinderGeometry(radius * 0.99, radius * 1.06, 0.045, 32, 1);
    const skirtMat = new THREE.MeshStandardMaterial({ color: 0x3b3024, roughness: 0.95 });
    const skirt = new THREE.Mesh(skirtGeo, skirtMat);
    skirt.position.y = -0.024;
    skirt.receiveShadow = true;

    const topGeo = new THREE.CircleGeometry(radius, 32);
    topGeo.rotateX(-Math.PI / 2);
    const topMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: groundTex,
      roughness: 0.93,
      metalness: 0.02
    });
    const topMesh = new THREE.Mesh(topGeo, topMat);
    topMesh.position.y = 0.0;
    topMesh.receiveShadow = true;

    // Sedikit batu kerikil alami di tepi agar menyatu sebagai tanah biasa
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x625c54, roughness: 0.92 });
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + 0.5;
      const dist = radius * 0.8;
      const sz = 0.024 + (i % 2) * 0.01;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(sz, 0), rockMat);
      rock.position.set(Math.cos(ang) * dist, sz * 0.35, Math.sin(ang) * dist);
      rock.scale.set(1.3, 0.6, 1.0);
      rock.receiveShadow = true;
      this.habitatGroup.add(rock);
    }

    const shadowGeo = new THREE.PlaneGeometry(radius * 0.95, radius * 0.62);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.72
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.005;

    this.habitatGroup.add(skirt, topMesh, shadow);
    stageHabitatEl.setAttribute('visible', true);
  }

  /**
   * Munculkan efek gelombang benturan & percikan debu saat simulasi bertarung
   */
  spawnImpactBurst(stageImpactEl, x, y, z) {
    const THREE = this.getTHREE();
    if (!THREE || !stageImpactEl) return;
    this.impactGroup = stageImpactEl.object3D;
    stageImpactEl.setAttribute('visible', true);

    const ringGeo = new THREE.RingGeometry(0.05, 0.09, 20);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(x, y, z);
    ring.lookAt(x, y + 0.3, z + 1);
    this.impactGroup.add(ring);
    this.impactRings.push({ mesh: ring, age: 0, maxAge: 0.45, vx: 0, vy: 0, vz: 0, isSpark: false });

    for (let i = 0; i < 6; i++) {
      const sparkGeo = new THREE.SphereGeometry(0.018, 6, 6);
      const sparkMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xf59e0b : 0xfef08a,
        transparent: true,
        opacity: 0.95,
        depthWrite: false
      });
      const spark = new THREE.Mesh(sparkGeo, sparkMat);
      spark.position.set(x, y, z);
      this.impactGroup.add(spark);
      const ang = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 0.65 + Math.random() * 0.55;
      this.impactRings.push({
        mesh: spark,
        age: 0,
        maxAge: 0.38,
        vx: Math.cos(ang) * spd,
        vy: 0.35 + Math.random() * 0.45,
        vz: Math.sin(ang) * spd,
        isSpark: true
      });
    }
  }

  update(dt, elapsedSec) {
    if (dt <= 0) return;

    if (this.waterMesh && this.waterMesh.material) {
      this.waterMesh.position.y = 0.007 + Math.sin(elapsedSec * 2.4) * 0.0022;
      this.waterMesh.material.opacity = 0.58 + Math.sin(elapsedSec * 1.9) * 0.06;
    }
    if (this.waterRippleMesh) {
      const s = 0.92 + Math.sin(elapsedSec * 1.8) * 0.08;
      this.waterRippleMesh.scale.set(s, s, 1);
    }

    if (this.particleSystem && this.particleData) {
      const posAttr = this.particleSystem.geometry.attributes.position;
      const arr = posAttr.array;
      const count = this.particleData.length;
      const type = this.particleType;

      for (let i = 0; i < count; i++) {
        const v = this.particleData[i];
        let x = arr[i * 3];
        let y = arr[i * 3 + 1];
        let z = arr[i * 3 + 2];

        x += v.vx * dt;
        y += v.vy * dt + (type === 'leaves' ? Math.sin(elapsedSec * 2 + v.phase) * 0.001 : 0);
        z += v.vz * dt;

        if (type === 'water') {
          v.vy -= 0.35 * dt;
          if (y < 0.01) {
            x = (Math.random() - 0.5) * 1.0;
            y = 0.02;
            z = (Math.random() - 0.5) * 1.0;
            v.vy = 0.08 + Math.random() * 0.12;
          }
        } else if (type === 'wind') {
          if (x > 0.85) {
            x = -0.85;
            y = 0.15 + Math.random() * 0.85;
          }
        } else if (type === 'sand') {
          if (x > 0.65) {
            x = -0.65;
            y = 0.03 + Math.random() * 0.42;
          }
        } else {
          if (y < 0.02) {
            x = (Math.random() - 0.5) * 1.1;
            y = 0.78;
            z = (Math.random() - 0.5) * 1.1;
          }
        }

        arr[i * 3] = x;
        arr[i * 3 + 1] = y;
        arr[i * 3 + 2] = z;
      }
      posAttr.needsUpdate = true;
    }

    for (let i = this.impactRings.length - 1; i >= 0; i--) {
      const item = this.impactRings[i];
      item.age += dt;
      const t = item.age / item.maxAge;
      if (t >= 1) {
        if (this.impactGroup) this.impactGroup.remove(item.mesh);
        item.mesh.geometry.dispose();
        item.mesh.material.dispose();
        this.impactRings.splice(i, 1);
      } else if (item.isSpark) {
        item.mesh.position.x += item.vx * dt;
        item.mesh.position.y += item.vy * dt;
        item.mesh.position.z += item.vz * dt;
        item.vy -= 1.8 * dt;
        item.mesh.material.opacity = 0.95 * (1 - t);
      } else {
        const s = 1 + t * 3.8;
        item.mesh.scale.set(s, s, s);
        item.mesh.material.opacity = 0.9 * (1 - t);
      }
    }
  }

  cleanup(stageHabitatEl, stageParticlesEl, stageHumanEl, stageImpactEl) {
    if (stageHabitatEl) {
      this.clearGroup(stageHabitatEl.object3D);
      stageHabitatEl.setAttribute('visible', false);
    }
    if (stageParticlesEl) {
      this.clearGroup(stageParticlesEl.object3D);
      stageParticlesEl.setAttribute('visible', false);
    }
    if (stageHumanEl) {
      stageHumanEl.setAttribute('visible', false);
    }
    if (stageImpactEl) {
      this.clearGroup(stageImpactEl.object3D);
      stageImpactEl.setAttribute('visible', false);
    }
    this.particleSystem = null;
    this.particleData = null;
    this.waterMesh = null;
    this.waterRippleMesh = null;
    this.contactShadowMesh = null;
    this.impactRings = [];
    this.activeDino = null;
  }
}

window.AREnvironment = new AREnvironmentManager();
