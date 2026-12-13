(function () {
  "use strict";
  let musicHasStarted = false;

  window.addEventListener("DOMContentLoaded", init);

  const TREE_HEIGHT = 18.6;
  const TREE_BASE_Y = 0.25;
  const TREE_BASE_RADIUS = 5.4;
  const REVEAL_DURATION = 11.5; // seconds for serene bottom-to-top lighting sweep

  const THEMES = [
    {
      name: "Ánh sáng: Vàng Ấm",
      bgCss: "radial-gradient(circle at 50% 62%, #1f1105 0%, #090502 48%, #020101 100%)",
      floorGlow: 0x9b5a18,
      dustColors: [0xffe9ad, 0xf7b955, 0xfff8e6, 0xc77e32],
      ribbonColor: 0xffd578,
      bulbColors: [0xfff1ba, 0xffcc5c, 0xffe48f],
      crystalSpecs: [
        { glass: 0xffcdd6, core: 0xd91c2e, emissive: 0xa80e1f, isColored: true },
        { glass: 0xc2ffdf, core: 0x19a854, emissive: 0x0e7338, isColored: true },
        { glass: 0xfff5e0, core: 0xffe094, emissive: 0xffb946, isColored: false }
      ],
      starCore: 0xfffef4,
      starHalo: 0xffbe55,
      waveColor: 0xffd87a
    },
    {
      name: "Ánh sáng: Pha Lê Băng",
      bgCss: "radial-gradient(circle at 50% 62%, #071628 0%, #030812 52%, #010205 100%)",
      floorGlow: 0x1e5c8c,
      dustColors: [0xcff3ff, 0x7fd2ff, 0xffffff, 0x9ab8ff],
      ribbonColor: 0xaee8ff,
      bulbColors: [0xeafaff, 0x8ad8ff, 0xb8c8ff],
      crystalSpecs: [
        { glass: 0xdff6ff, core: 0x62c7ff, emissive: 0x2699e6, isColored: false },
        { glass: 0xf4f0ff, core: 0xd2c4ff, emissive: 0x9c82ff, isColored: false }
      ],
      starCore: 0xf4fcff,
      starHalo: 0x7fd4ff,
      waveColor: 0x9ce7ff
    },
    {
      name: "Ánh sáng: Ngân Hà",
      bgCss: "radial-gradient(circle at 50% 62%, #1b0a22 0%, #08040e 52%, #020104 100%)",
      floorGlow: 0x6f2c78,
      dustColors: [0xffc2e2, 0x9cf4ff, 0xffe69c, 0xc69eff],
      ribbonColor: 0xffc6e3,
      bulbColors: [0xff99cc, 0x8ef9ff, 0xffe885],
      crystalSpecs: [
        { glass: 0xffdce8, core: 0xff4f8b, emissive: 0xd62463, isColored: true },
        { glass: 0xdffbff, core: 0x94ecff, emissive: 0x3ec8e8, isColored: false }
      ],
      starCore: 0xfff6fb,
      starHalo: 0xffa6d6,
      waveColor: 0xffb8e2
    }
  ];

  function treeRadiusAtY(y) {
    const t = THREE.MathUtils.clamp((y - TREE_BASE_Y) / TREE_HEIGHT, 0, 1);
    return TREE_BASE_RADIUS * Math.pow(1 - t, 0.94);
  }

  function easeInOutCubic(x) {
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }

  function gaussianRandom() {
    const u = 1 - Math.random();
    const v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  function createGlowTexture(innerRgba, midRgba) {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    const c = size / 2;

    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, "rgba(255,255,255,1)");
    grad.addColorStop(0.16, innerRgba);
    grad.addColorStop(0.45, midRgba);
    grad.addColorStop(1.0, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  function createSoftHaloTexture() {
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    const c = size / 2;

    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0.0, "rgba(255,252,235,0.95)");
    grad.addColorStop(0.14, "rgba(255,216,135,0.62)");
    grad.addColorStop(0.4, "rgba(255,172,62,0.18)");
    grad.addColorStop(0.75, "rgba(180,95,20,0.04)");
    grad.addColorStop(1.0, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  // Procedural environment map for glossy reflections on crystal & ruby balls
  function buildCrystalEnvironment(renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x0c0703);

    const sphereGeo = new THREE.SphereGeometry(1, 16, 16);
    const spots = [
      { pos: [10, 14, 12], scale: 3.0, color: 0xffe8b0 },
      { pos: [-12, 11, 10], scale: 2.6, color: 0xffd382 },
      { pos: [6, 20, -10], scale: 3.2, color: 0xffffff },
      { pos: [-10, 5, -12], scale: 2.4, color: 0xffb85c },
      { pos: [0, 24, 2], scale: 3.5, color: 0xfff5d4 },
      { pos: [12, -2, -6], scale: 2.0, color: 0xff9d42 }
    ];

    spots.forEach((s) => {
      const m = new THREE.MeshBasicMaterial({ color: s.color });
      const mesh = new THREE.Mesh(sphereGeo, m);
      mesh.position.set(s.pos[0], s.pos[1], s.pos[2]);
      mesh.scale.setScalar(s.scale);
      envScene.add(mesh);
    });

    const envRT = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    sphereGeo.dispose();
    return envRT.texture;
  }

  function init() {
    if (typeof THREE === "undefined") {
      console.error("Three.js failed to load.");
      return;
    }

    const canvas = document.getElementById("christmas-canvas");
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance"
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.outputEncoding = THREE.sRGBEncoding;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    const camera = new THREE.PerspectiveCamera(
      44,
      window.innerWidth / window.innerHeight,
      0.1,
      240
    );
    camera.position.set(0, 9.6, 27.5);

    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 9.4, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.minDistance = 9;
    controls.maxDistance = 42;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI * 0.51;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.35;

    let userDragging = false;
    controls.addEventListener("start", () => {
      userDragging = true;
      controls.autoRotate = false;
    });
    controls.addEventListener("end", () => {
      userDragging = false;
      setTimeout(() => {
        if (!userDragging) controls.autoRotate = true;
      }, 3000);
    });

    // Post-processing Bloom for radiant golden glow
    const composer = new THREE.EffectComposer(renderer);
    const renderPass = new THREE.RenderPass(scene, camera);
    composer.addPass(renderPass);

    const bloomPass = new THREE.UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.44,
      0.50,
      0.68
    );
    composer.addPass(bloomPass);

    const envMap = buildCrystalEnvironment(renderer);
    scene.environment = envMap;

    const ambientLight = new THREE.AmbientLight(0x2a1a0c, 0.55);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffe7b8, 0.85);
    keyLight.position.set(10, 22, 16);
    scene.add(keyLight);

    const warmCoreLight = new THREE.PointLight(0xffbe5c, 0, 28, 1.45);
    warmCoreLight.position.set(0, 8.5, 0);
    scene.add(warmCoreLight);

    const glowTex = createGlowTexture("rgba(255,244,210,0.9)", "rgba(255,180,68,0.24)");
    const softHaloTex = createSoftHaloTexture();
    const snowTex = createGlowTexture("rgba(255,252,245,0.88)", "rgba(255,236,195,0.18)");

    buildAmbientNightDust(scene);
    const bgStars = { update() {} };
    const floorGlow = buildFloorGlow(scene, softHaloTex);
    const asciiFlowers = buildAsciiGroundFlowers(scene);
    const baseGiftBoxes = buildBaseGiftBoxes(scene);
    const stardustTree = buildStardustTree(scene, glowTex);
    const spiralSystem = buildSpiralAndBulbs(scene, glowTex);
    const crystalBalls = buildCrystalBalls(scene, glowTex, envMap);
    const topStar = buildTopStar(scene, softHaloTex);
    const revealWave = buildRevealWave(scene, glowTex);
    const snowSystem = buildFallingSnow(scene, snowTex);
    const burstSystem = buildSparkleBurstSystem(scene, glowTex);

    let currentThemeIdx = 0;
    let revealTime = 0;
    let postRevealTime = 0;
    let isRevealing = false;
    let hasStartedReveal = false;
    let starIgnited = false;

    const bgDark = new THREE.Color(0x000000);
    const bgLit = new THREE.Color(0x090502);
    const heroHeader = document.getElementById("hero-header");

    function startReveal() {
      hasStartedReveal = true;
      revealTime = 0;
      postRevealTime = 0;
      isRevealing = true;
      starIgnited = false;
      scene.background.copy(bgDark);
      heroHeader.classList.remove("visible");
      topStar.resetBurst();
    }

    function applyTheme(idx) {
      currentThemeIdx = idx % THEMES.length;
      const theme = THEMES[currentThemeIdx];
      bgLit.setHex(
        currentThemeIdx === 0 ? 0x090502 : currentThemeIdx === 1 ? 0x030812 : 0x07030c
      );

      floorGlow.setColor(theme.floorGlow);
      stardustTree.setColors(theme.dustColors);
      spiralSystem.setTheme(theme.ribbonColor, theme.bulbColors);
      crystalBalls.setTheme(theme.crystalSpecs);
      topStar.setTheme(theme.starCore, theme.starHalo);
      revealWave.setColor(theme.waveColor);
    }

    applyTheme(0);

    // Interactive click on Crystal Balls & Top Star
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    renderer.domElement.addEventListener("pointerdown", (e) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    renderer.domElement.addEventListener("pointerup", (e) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (dx * dx + dy * dy > 36) return;

      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const starHits = raycaster.intersectObjects(topStar.hitTargets, false);
      if (starHits.length > 0) {
        window.ChristmasAudio.playStarBurstChime();
        topStar.triggerBurst();
        burstSystem.emit(topStar.group.position, THEMES[currentThemeIdx].starHalo, 44);
        return;
      }

      const ballHits = raycaster.intersectObjects(crystalBalls.hitTargets, false);
      if (ballHits.length > 0) {
        const ball = ballHits[0].object.userData.ballRef;
        if (ball) {
          ball.pulse = 1.0;
          window.ChristmasAudio.playCrystalChime();
          const worldPos = new THREE.Vector3();
          ball.group.getWorldPosition(worldPos);
          burstSystem.emit(worldPos, ball.burstColorHex, 24);
        }
      }
    });

    renderer.domElement.addEventListener("pointermove", (e) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(
        topStar.hitTargets.concat(crystalBalls.hitTargets),
        false
      );
      renderer.domElement.style.cursor =
        hits.length > 0 ? "pointer" : userDragging ? "grabbing" : "grab";
    });

    window.addEventListener("resize", () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
      bloomPass.resolution.set(w, h);
    });

    setupGiftUI({
      onReplay: () => startReveal()
    });

    const clock = new THREE.Clock();

    function animate() {
      requestAnimationFrame(animate);

      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      let revealProgress = hasStartedReveal ? 1.08 : -0.1;
      if (isRevealing) {
        revealTime += dt;
        const rawT = THREE.MathUtils.clamp(revealTime / REVEAL_DURATION, 0, 1);
        revealProgress = easeInOutCubic(rawT) * 1.06;
        if (rawT >= 1) {
          isRevealing = false;
        }
      }

      const revealY = TREE_BASE_Y + revealProgress * (TREE_HEIGHT + 1.4);
      const lightFactor = THREE.MathUtils.clamp(revealProgress, 0, 1);

      if (starIgnited) {
        postRevealTime += dt;
      }
      const postRaw = THREE.MathUtils.clamp(postRevealTime / 2.8, 0, 1);
      const postRevealFactor = easeInOutCubic(postRaw);

      scene.background.copy(bgDark).lerp(bgLit, postRevealFactor);
      ambientLight.intensity = 0.08 + 0.55 * postRevealFactor;
      warmCoreLight.intensity =
        0.85 * THREE.MathUtils.smoothstep(lightFactor, 0.05, 0.7) + 0.45 * postRevealFactor;
      keyLight.intensity = 0.12 + 0.35 * lightFactor + 0.65 * postRevealFactor;

      bgStars.update(elapsed, postRevealFactor);
      floorGlow.update(postRevealFactor, elapsed);
      asciiFlowers.update(revealY, postRevealFactor, elapsed);
      baseGiftBoxes.update(postRevealFactor);
      stardustTree.update(revealY, elapsed);
      spiralSystem.update(revealY, elapsed);
      crystalBalls.update(revealY, elapsed, dt);
      topStar.update(revealY, elapsed, dt);

      if (!starIgnited && hasStartedReveal && revealY >= TREE_BASE_Y + TREE_HEIGHT + 0.1) {
        starIgnited = true;
        topStar.triggerBurst();
        burstSystem.emit(topStar.group.position, THEMES[currentThemeIdx].starHalo, 52);
        heroHeader.classList.add("visible");
      }

      revealWave.update(revealY, isRevealing, elapsed);
      snowSystem.update(elapsed, dt, postRevealFactor);
      burstSystem.update(dt);

      controls.update();
      composer.render();
    }

    animate();
  }

  // =========================================================================
  // 1. Subtle Warm Starry Background Dust (matching dark starry backdrop)
  // =========================================================================
  function buildAmbientNightDust(scene) {
    const count = 900;
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const r = 24 + Math.random() * 55;
      positions[i * 3] = Math.cos(theta) * r;
      positions[i * 3 + 1] = -2 + Math.random() * 38;
      positions[i * 3 + 2] = Math.sin(theta) * r - 10;

      phases[i] = Math.random() * Math.PI * 2;
      sizes[i] = 0.9 + Math.random() * 1.9;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBrightness: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
      },
      vertexShader: `
        attribute float aPhase;
        attribute float aSize;
        uniform float uTime;
        uniform float uBrightness;
        uniform float uPixelRatio;
        varying float vAlpha;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
          float twinkle = 0.25 + 0.55 * (0.5 + 0.5 * sin(uTime * 1.2 + aPhase * 4.0));
          vAlpha = twinkle * (0.12 + 0.88 * uBrightness);
          gl_PointSize = aSize * uPixelRatio * (130.0 / -mvPos.z);
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float g = smoothstep(0.5, 0.05, d);
          gl_FragColor = vec4(1.0, 0.9, 0.72, g * vAlpha * 0.65);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    scene.add(new THREE.Points(geo, mat));

    return {
      update(elapsed, postRevealFactor) {
        mat.uniforms.uTime.value = elapsed;
        mat.uniforms.uBrightness.value = postRevealFactor;
      }
    };
  }

  // =========================================================================
  // 2. Warm Radial Floor & Backdrop Glow Beneath/Behind the Tree
  // =========================================================================
  function buildFloorGlow(scene, softHaloTex) {
    const planeGeo = new THREE.PlaneGeometry(24, 24);
    planeGeo.rotateX(-Math.PI / 2);

    const planeMat = new THREE.MeshBasicMaterial({
      map: softHaloTex,
      color: 0x9b5a18,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const floorMesh = new THREE.Mesh(planeGeo, planeMat);
    floorMesh.position.y = 0.03;
    scene.add(floorMesh);

    const auraMat = new THREE.SpriteMaterial({
      map: softHaloTex,
      color: 0x9b5a18,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const auraSprite = new THREE.Sprite(auraMat);
    auraSprite.position.set(0, 9.5, -14);
    auraSprite.scale.set(52, 42, 1);
    scene.add(auraSprite);

    return {
      setColor(hex) {
        planeMat.color.setHex(hex);
        auraMat.color.setHex(hex);
      },
      update(postRevealFactor, elapsed) {
        const breathe = 0.94 + 0.06 * Math.sin(elapsed * 1.5);
        planeMat.opacity = postRevealFactor * 0.48 * breathe;
        auraMat.opacity = postRevealFactor * 0.16 * breathe;
      }
    };
  }

  // =========================================================================
  // 2b. Wrapped 3D Gift Boxes Under the Tree (illuminate after tree is lit)
  // =========================================================================
  function buildBaseGiftBoxes(scene) {
    const giftSpecs = [
      { angle: 0.25, dist: 2.35, size: [1.05, 0.85, 1.05], boxCol: 0xb5182b, ribCol: 0xffd478 },
      { angle: 0.85, dist: 3.15, size: [0.85, 1.15, 0.85], boxCol: 0x166e3f, ribCol: 0xffe49e },
      { angle: 1.48, dist: 2.65, size: [1.22, 0.72, 0.95], boxCol: 0x9c1626, ribCol: 0xf7d070 },
      { angle: 2.15, dist: 3.45, size: [0.92, 0.92, 0.92], boxCol: 0x1e5c45, ribCol: 0xffd97d },
      { angle: 2.82, dist: 2.45, size: [1.10, 0.82, 1.10], boxCol: 0xc28a32, ribCol: 0xfff0c4 },
      { angle: 3.48, dist: 3.35, size: [0.78, 0.78, 0.78], boxCol: 0xb81d34, ribCol: 0xffd478 },
      { angle: 4.15, dist: 2.75, size: [1.00, 1.02, 0.96], boxCol: 0x195e3a, ribCol: 0xffe59c },
      { angle: 4.82, dist: 3.55, size: [0.88, 0.68, 1.08], boxCol: 0x264b78, ribCol: 0xffd878 },
      { angle: 5.42, dist: 2.40, size: [0.95, 0.88, 0.95], boxCol: 0xc92238, ribCol: 0xffe69c },
      { angle: 5.95, dist: 3.65, size: [0.80, 0.96, 0.80], boxCol: 0x14663b, ribCol: 0xffd166 }
    ];

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const bowGeo = new THREE.TorusGeometry(0.16, 0.042, 8, 16);
    const entries = [];

    giftSpecs.forEach((spec) => {
      const group = new THREE.Group();
      const [w, h, d] = spec.size;

      const boxMat = new THREE.MeshStandardMaterial({
        color: 0x000000,
        roughness: 0.42,
        metalness: 0.16,
        emissive: new THREE.Color(spec.boxCol),
        emissiveIntensity: 0
      });
      const ribMat = new THREE.MeshStandardMaterial({
        color: 0x000000,
        roughness: 0.24,
        metalness: 0.75,
        emissive: new THREE.Color(spec.ribCol),
        emissiveIntensity: 0
      });

      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
      box.position.y = h / 2;
      group.add(box);

      const rib1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, h + 0.04, 0.14), ribMat);
      rib1.position.y = h / 2;
      group.add(rib1);

      const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, h + 0.04, d + 0.04), ribMat);
      rib2.position.y = h / 2;
      group.add(rib2);

      const bow1 = new THREE.Mesh(bowGeo, ribMat);
      bow1.position.set(-0.14, h + 0.09, 0);
      bow1.rotation.set(0.4, 0, 0.45);
      group.add(bow1);

      const bow2 = new THREE.Mesh(bowGeo, ribMat);
      bow2.position.set(0.14, h + 0.09, 0);
      bow2.rotation.set(0.4, 0, -0.45);
      group.add(bow2);

      group.position.set(
        Math.cos(spec.angle) * spec.dist,
        0,
        Math.sin(spec.angle) * spec.dist
      );
      group.rotation.y = -spec.angle + 0.35;
      rootGroup.add(group);

      entries.push({
        boxMat,
        ribMat,
        baseBoxColor: new THREE.Color(spec.boxCol),
        baseRibColor: new THREE.Color(spec.ribCol)
      });
    });

    return {
      update(postRevealFactor) {
        if (postRevealFactor <= 0.005) {
          rootGroup.visible = false;
          return;
        }
        rootGroup.visible = true;
        entries.forEach((g) => {
          g.boxMat.color.copy(g.baseBoxColor).multiplyScalar(postRevealFactor);
          g.boxMat.emissiveIntensity = 0.08 * postRevealFactor;
          g.ribMat.color.copy(g.baseRibColor).multiplyScalar(postRevealFactor);
          g.ribMat.emissiveIntensity = 0.22 * postRevealFactor;
        });
      }
    };
  }

  // =========================================================================
  // 3. Ethereal Golden Stardust Particle Christmas Tree
  // =========================================================================
  function buildStardustTree(scene, glowTex) {
    const totalCount = 14800;
    const positions = new Float32Array(totalCount * 3);
    const colorIndices = new Float32Array(totalCount);
    const sizes = new Float32Array(totalCount);
    const phases = new Float32Array(totalCount);

    for (let i = 0; i < totalCount; i++) {
      let x, y, z, size;

      if (i < 1300) {
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.pow(Math.random(), 0.7) * (TREE_BASE_RADIUS * 1.38);
        x = Math.cos(angle) * dist;
        z = Math.sin(angle) * dist;
        y = 0.04 + Math.random() * 0.65 * Math.max(0, 1 - dist / (TREE_BASE_RADIUS * 1.45));
        size = 0.45 + Math.random() * 1.05;
      } else if (i < 3400) {
        const t = Math.pow(Math.random(), 0.92);
        y = TREE_BASE_Y + 0.25 + t * (TREE_HEIGHT - 0.35);
        const spiralAngle = t * 5.6 * Math.PI * 2 + gaussianRandom() * 0.48;
        const r = treeRadiusAtY(y) * (0.86 + gaussianRandom() * 0.16);
        x = Math.cos(spiralAngle) * Math.max(0.04, r);
        z = Math.sin(spiralAngle) * Math.max(0.04, r);
        size = 0.55 + Math.random() * 1.3;
      } else {
        const t = Math.pow(Math.random(), 0.84);
        y = TREE_BASE_Y + t * TREE_HEIGHT;
        const baseR = treeRadiusAtY(y);
        const radialMix = Math.pow(Math.random(), 0.42);
        const r = Math.max(0.02, baseR * radialMix + gaussianRandom() * (0.28 * (1 - t * 0.5)));
        const angle = Math.random() * Math.PI * 2;
        x = Math.cos(angle) * r;
        z = Math.sin(angle) * r;
        size = Math.random() < 0.07 ? 1.5 + Math.random() * 1.4 : 0.42 + Math.random() * 0.95;
      }

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      colorIndices[i] = Math.floor(Math.random() * 4);
      sizes[i] = size;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aColorIdx", new THREE.BufferAttribute(colorIndices, 1));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));

    const paletteUniform = [
      new THREE.Color(0xffe9ad),
      new THREE.Color(0xf7b955),
      new THREE.Color(0xfff8e6),
      new THREE.Color(0xc77e32)
    ];

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uRevealY: { value: 0 },
        uTime: { value: 0 },
        uTex: { value: glowTex },
        uPalette: { value: paletteUniform },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
      },
      vertexShader: `
        attribute float aColorIdx;
        attribute float aSize;
        attribute float aPhase;
        uniform float uRevealY;
        uniform float uTime;
        uniform vec3 uPalette[4];
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vec3 pos = position;
          pos.x += sin(uTime * 0.9 + aPhase * 6.0) * 0.025;
          pos.z += cos(uTime * 0.8 + aPhase * 5.0) * 0.025;

          vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPos;

          float lit = smoothstep(pos.y - 1.35, pos.y + 0.45, uRevealY);
          float waveFlash = exp(-pow((pos.y - uRevealY) * 1.05, 2.0));
          float twinkle = 0.62 + 0.38 * sin(uTime * 2.4 + aPhase * 7.0);

          int cIdx = int(aColorIdx + 0.5);
          vec3 baseCol = uPalette[0];
          if (cIdx == 1) baseCol = uPalette[1];
          else if (cIdx == 2) baseCol = uPalette[2];
          else if (cIdx == 3) baseCol = uPalette[3];

          vColor = mix(baseCol, vec3(1.0, 0.94, 0.78), waveFlash * 0.38);
          vAlpha = lit * twinkle * (0.48 + waveFlash * 0.24);

          gl_PointSize = aSize * (1.0 + waveFlash * 0.4) * uPixelRatio * (145.0 / -mvPos.z);
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uTex, gl_PointCoord);
          if (tex.a * vAlpha < 0.015) discard;
          gl_FragColor = vec4(vColor * tex.rgb, tex.a * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    scene.add(new THREE.Points(geo, mat));

    return {
      setColors(hexArr) {
        for (let i = 0; i < 4; i++) {
          paletteUniform[i].setHex(hexArr[i % hexArr.length]);
        }
      },
      update(revealY, elapsed) {
        mat.uniforms.uRevealY.value = revealY;
        mat.uniforms.uTime.value = elapsed;
      }
    };
  }

  // =========================================================================
  // 4. Delicate Golden Spiral Wire + Warm Glowing Fairy Light Orbs
  // =========================================================================
  function buildSpiralAndBulbs(scene, glowTex) {
    const turns = 5.6;
    const steps = 220;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const y = TREE_BASE_Y + 0.55 + t * (TREE_HEIGHT - 0.72);
      const r = treeRadiusAtY(y) + 0.08;
      const angle = t * turns * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
    }

    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 260, 0.022, 6, false);

    const ribbonMat = new THREE.ShaderMaterial({
      uniforms: {
        uRevealY: { value: 0 },
        uColor: { value: new THREE.Color(0xffd578) }
      },
      vertexShader: `
        varying float vWorldY;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldY = wp.y;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uRevealY;
        uniform vec3 uColor;
        varying float vWorldY;
        void main() {
          float lit = smoothstep(vWorldY - 0.5, vWorldY + 0.3, uRevealY);
          float head = exp(-pow((vWorldY - uRevealY) * 1.8, 2.0));
          if (lit < 0.01) discard;
          vec3 col = mix(uColor * 0.82, vec3(1.0, 0.94, 0.78), head * 0.45);
          gl_FragColor = vec4(col, lit * 0.65);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    scene.add(new THREE.Mesh(tubeGeo, ribbonMat));

    const bulbCount = 64;
    const bulbGeo = new THREE.SphereGeometry(0.13, 12, 12);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const bulbInstanced = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbCount);
    bulbInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(bulbInstanced);

    const haloPositions = new Float32Array(bulbCount * 3);
    const haloColors = new Float32Array(bulbCount * 3);
    const haloVis = new Float32Array(bulbCount);
    const haloSizes = new Float32Array(bulbCount);

    const bulbMeta = [];
    const dummy = new THREE.Object3D();

    for (let i = 0; i < bulbCount; i++) {
      let pos;
      if (i < 38) {
        const t = (i + 0.4) / 38;
        pos = curve.getPointAt(Math.min(0.99, t));
        pos.x += (Math.random() - 0.5) * 0.25;
        pos.z += (Math.random() - 0.5) * 0.25;
      } else {
        const t = Math.pow((i - 38) / (bulbCount - 38), 0.85) * 0.92;
        const y = TREE_BASE_Y + 0.65 + t * (TREE_HEIGHT - 1.4);
        const r = treeRadiusAtY(y) * (0.45 + Math.random() * 0.48);
        const angle = i * 2.39996;
        pos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
      }

      dummy.position.copy(pos);
      dummy.scale.setScalar(0.001);
      dummy.updateMatrix();
      bulbInstanced.setMatrixAt(i, dummy.matrix);

      haloPositions[i * 3] = pos.x;
      haloPositions[i * 3 + 1] = pos.y;
      haloPositions[i * 3 + 2] = pos.z;

      const sizeMult = 0.8 + Math.random() * 0.55;
      haloSizes[i] = 6.2 * sizeMult;

      bulbMeta.push({
        pos,
        sizeMult,
        phase: Math.random() * Math.PI * 2,
        speed: 1.5 + Math.random() * 1.8,
        colorIdx: i % 3,
        baseColor: new THREE.Color(0xfff1ba)
      });
    }

    const haloGeo = new THREE.BufferGeometry();
    haloGeo.setAttribute("position", new THREE.BufferAttribute(haloPositions, 3));
    haloGeo.setAttribute("aColor", new THREE.BufferAttribute(haloColors, 3));
    haloGeo.setAttribute("aVis", new THREE.BufferAttribute(haloVis, 1));
    haloGeo.setAttribute("aSize", new THREE.BufferAttribute(haloSizes, 1));

    const haloMat = new THREE.ShaderMaterial({
      uniforms: {
        uTex: { value: glowTex },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aVis;
        attribute float aSize;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vVis;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
          vColor = aColor;
          vVis = aVis;
          gl_PointSize = aSize * aVis * uPixelRatio * (145.0 / -mvPos.z);
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex;
        varying vec3 vColor;
        varying float vVis;
        void main() {
          vec4 tex = texture2D(uTex, gl_PointCoord);
          if (vVis < 0.02 || tex.a < 0.015) discard;
          gl_FragColor = vec4(vColor, tex.a * vVis * 0.42);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    scene.add(new THREE.Points(haloGeo, haloMat));
    const tempColor = new THREE.Color();

    return {
      setTheme(ribbonHex, bulbPalette) {
        ribbonMat.uniforms.uColor.value.setHex(ribbonHex);
        bulbMeta.forEach((b) => {
          b.baseColor.setHex(bulbPalette[b.colorIdx % bulbPalette.length]);
        });
      },
      update(revealY, elapsed) {
        ribbonMat.uniforms.uRevealY.value = revealY;

        for (let i = 0; i < bulbMeta.length; i++) {
          const b = bulbMeta[i];
          const lit = THREE.MathUtils.smoothstep(revealY, b.pos.y - 0.6, b.pos.y + 0.35);

          if (lit <= 0.01) {
            dummy.position.copy(b.pos);
            dummy.scale.setScalar(0.001);
            dummy.updateMatrix();
            bulbInstanced.setMatrixAt(i, dummy.matrix);
            haloVis[i] = 0;
            continue;
          }

          const pop = lit < 0.99 ? 1.0 + Math.sin(lit * Math.PI) * 0.4 : 1.0;
          const twinkle = 0.84 + 0.2 * Math.sin(elapsed * b.speed + b.phase);

          dummy.position.copy(b.pos);
          dummy.scale.setScalar(b.sizeMult * lit * pop);
          dummy.updateMatrix();
          bulbInstanced.setMatrixAt(i, dummy.matrix);

          tempColor.copy(b.baseColor).multiplyScalar(0.88 * lit * twinkle);
          bulbInstanced.setColorAt(i, tempColor);

          haloColors[i * 3] = b.baseColor.r;
          haloColors[i * 3 + 1] = b.baseColor.g;
          haloColors[i * 3 + 2] = b.baseColor.b;
          haloVis[i] = lit * twinkle * (0.72 + 0.2 * pop);
        }

        bulbInstanced.instanceMatrix.needsUpdate = true;
        if (bulbInstanced.instanceColor) bulbInstanced.instanceColor.needsUpdate = true;
        haloGeo.attributes.aColor.needsUpdate = true;
        haloGeo.attributes.aVis.needsUpdate = true;
      }
    };
  }

  // =========================================================================
  // 5. 3D Crystal Balls & Glossy Red / Emerald-Green / Champagne Ornaments
  // =========================================================================
  function buildCrystalBalls(scene, glowTex, envMap) {
    const ballCount = 66;
    const balls = [];
    const hitTargets = [];

    const sphereGeo = new THREE.SphereGeometry(1, 28, 28);
    const coreGeo = new THREE.OctahedronGeometry(0.46, 0);
    const capGeo = new THREE.CylinderGeometry(0.2, 0.25, 0.2, 12);

    const capMat = new THREE.MeshStandardMaterial({
      color: 0xffd37a,
      metalness: 0.9,
      roughness: 0.18
    });

    const goldenAngle = 2.3999632;
    const colorPattern = [0, 1, 0, 2, 1, 0, 1];

    for (let i = 0; i < ballCount; i++) {
      const t = (i + 0.5) / ballCount;
      const hFrac = Math.pow(t, 0.86) * 0.87 + 0.04;
      const y = TREE_BASE_Y + 0.5 + hFrac * (TREE_HEIGHT - 1.45);
      const depthFactor = i % 3 === 0 ? 0.74 : 0.96;
      const r = treeRadiusAtY(y) * depthFactor;
      const angle = i * goldenAngle;
      const radius = THREE.MathUtils.lerp(0.36, 0.21, hFrac) + (i % 4 === 0 ? 0.04 : 0);

      const group = new THREE.Group();
      group.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);

      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xffd7df,
        transparent: true,
        opacity: 0.42,
        roughness: 0.04,
        metalness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        reflectivity: 1.0,
        envMap,
        envMapIntensity: 0.4,
        depthWrite: false
      });

      const glassMesh = new THREE.Mesh(sphereGeo, glassMat);
      glassMesh.scale.setScalar(radius);
      group.add(glassMesh);

      const coreMat = new THREE.MeshStandardMaterial({
        color: 0xd91c2e,
        emissive: 0xb80f22,
        emissiveIntensity: 0,
        roughness: 0.14,
        metalness: 0.28
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.scale.setScalar(radius);
      group.add(coreMesh);

      const spriteMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffd27a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const innerGlow = new THREE.Sprite(spriteMat);
      innerGlow.scale.setScalar(radius * 2.5);
      group.add(innerGlow);

      const cap = new THREE.Mesh(capGeo, capMat);
      cap.scale.setScalar(radius);
      cap.position.y = radius * 0.96;
      group.add(cap);

      scene.add(group);

      const specIdx = colorPattern[i % colorPattern.length];
      const ballObj = {
        group,
        baseY: y,
        radius,
        specIdx,
        isColored: specIdx !== 2,
        glassMat,
        coreMesh,
        coreMat,
        spriteMat,
        innerGlow,
        burstColorHex: 0xffe094,
        phase: Math.random() * Math.PI * 2,
        pulse: 0
      };

      glassMesh.userData.ballRef = ballObj;
      hitTargets.push(glassMesh);
      balls.push(ballObj);
    }

    return {
      hitTargets,
      setTheme(specs) {
        balls.forEach((b) => {
          const spec = specs[b.specIdx % specs.length];
          b.isColored = spec.isColored;
          b.glassMat.color.setHex(spec.glass);
          b.coreMat.color.setHex(spec.core);
          b.coreMat.emissive.setHex(spec.emissive);
          b.spriteMat.color.setHex(spec.core);
          b.burstColorHex = spec.core;
        });
      },
      update(revealY, elapsed, dt) {
        balls.forEach((b) => {
          const lit = THREE.MathUtils.smoothstep(revealY, b.baseY - 0.6, b.baseY + 0.35);

          if (lit <= 0.01) {
            b.group.visible = false;
            b.group.scale.setScalar(0.001);
            return;
          }

          b.group.visible = true;
          const pop = lit < 0.99 ? 1.0 + Math.sin(lit * Math.PI) * 0.22 : 1.0;
          b.group.scale.setScalar(lit * pop);

          const waveFlash = Math.exp(-Math.pow((b.baseY - revealY) * 1.15, 2));

          if (b.pulse > 0) {
            b.pulse = Math.max(0, b.pulse - dt * 1.6);
          }

          b.group.position.y = b.baseY + Math.sin(elapsed * 1.25 + b.phase) * 0.035;
          b.coreMesh.rotation.y += dt * (0.6 + b.pulse * 3.2);
          b.coreMesh.rotation.x = Math.sin(elapsed * 0.9 + b.phase) * 0.28;

          const shimmer = 0.9 + 0.1 * Math.sin(elapsed * 2.2 + b.phase);
          b.glassMat.envMapIntensity = 0.25 + 1.65 * lit + b.pulse * 1.4;
          b.glassMat.opacity = b.isColored ? 0.68 * lit : 0.42 * lit;

          const energy = lit * shimmer + waveFlash * 0.55 + b.pulse * 1.4;
          b.coreMat.emissiveIntensity = energy * (b.isColored ? 0.72 : 0.85);
          b.spriteMat.opacity = THREE.MathUtils.clamp(
            lit * (b.isColored ? 0.24 : 0.36) + waveFlash * 0.2 + b.pulse * 0.4,
            0,
            0.85
          );
          b.innerGlow.scale.setScalar(b.radius * (2.0 + b.pulse * 1.3 + waveFlash * 0.5));
        });
      }
    };
  }

  // =========================================================================
  // 6. Radiant 5-Pointed White-Gold Star on Top (matching reference glow)
  // =========================================================================
  function buildTopStar(scene, softHaloTex) {
    const starGroup = new THREE.Group();
    starGroup.position.set(0, TREE_BASE_Y + TREE_HEIGHT + 0.45, 0);
    scene.add(starGroup);

    const shape = new THREE.Shape();
    const spikes = 5;
    const outerR = 1.42;
    const innerR = 0.58;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / (spikes * 2)) * Math.PI * 2 + Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();

    const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.18,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.08,
      bevelThickness: 0.1
    });
    extrudeGeo.center();

    const starMat = new THREE.MeshStandardMaterial({
      color: 0xfffef4,
      emissive: 0xfff2c6,
      emissiveIntensity: 0.02,
      metalness: 0.25,
      roughness: 0.15
    });

    const starMain = new THREE.Mesh(extrudeGeo, starMat);
    starGroup.add(starMain);

    const starCross = new THREE.Mesh(extrudeGeo, starMat);
    starCross.rotation.y = Math.PI / 2;
    starCross.scale.setScalar(0.78);
    starGroup.add(starCross);

    const haloMat = new THREE.SpriteMaterial({
      map: softHaloTex,
      color: 0xffbe55,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.scale.setScalar(11.8);
    starGroup.add(haloSprite);

    const starLight = new THREE.PointLight(0xffe09e, 0, 32, 1.35);
    starGroup.add(starLight);

    const shockMat = new THREE.MeshBasicMaterial({
      color: 0xffe8a6,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const shockRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.96, 48), shockMat);
    shockRing.rotation.x = Math.PI / 2.4;
    starGroup.add(shockRing);

    const hitMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.7, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    starGroup.add(hitMesh);

    let burstAnim = 0;

    return {
      group: starGroup,
      hitTargets: [hitMesh],
      setTheme(coreHex, haloHex) {
        starMat.color.setHex(coreHex);
        starMat.emissive.setHex(coreHex);
        haloMat.color.setHex(haloHex);
        starLight.color.setHex(haloHex);
        shockMat.color.setHex(haloHex);
      },
      resetBurst() {
        burstAnim = 0;
        shockMat.opacity = 0;
        shockRing.scale.setScalar(1);
      },
      triggerBurst() {
        burstAnim = 0.001;
      },
      update(revealY, elapsed, dt) {
        const starY = starGroup.position.y;
        const lit = THREE.MathUtils.smoothstep(revealY, starY - 0.85, starY + 0.45);

        if (lit <= 0.01) {
          starGroup.visible = false;
          starGroup.scale.setScalar(0.001);
          starLight.intensity = 0;
          return;
        }

        starGroup.visible = true;
        starGroup.rotation.y = Math.sin(elapsed * 0.45) * 0.38;

        if (burstAnim > 0) {
          burstAnim += dt * 1.15;
          if (burstAnim >= 1) {
            burstAnim = 0;
            shockMat.opacity = 0;
          } else {
            shockRing.scale.setScalar(1 + burstAnim * 6.5);
            shockMat.opacity = (1 - burstAnim) * 0.52;
          }
        }

        const pulse = 0.94 + 0.08 * Math.sin(elapsed * 2.8);
        const burstBoost = burstAnim > 0 ? Math.sin(burstAnim * Math.PI) * 0.65 : 0;

        starMat.emissiveIntensity = lit * (0.92 * pulse + burstBoost);
        haloMat.opacity = lit * (0.52 * pulse + burstBoost * 0.18);
        haloSprite.scale.setScalar(8.4 * (0.92 + 0.1 * pulse) + burstBoost * 1.8);
        starLight.intensity = lit * (1.35 * pulse + burstBoost * 0.6);
        starGroup.scale.setScalar(lit * (0.95 + 0.05 * lit) + burstBoost * 0.08);
      }
    };
  }

  // =========================================================================
  // 7. Rising Golden Wave During Bottom-to-Top Reveal
  // =========================================================================
  function buildRevealWave(scene, glowTex) {
    const count = 280;
    const positions = new Float32Array(count * 3);
    const meta = [];

    for (let i = 0; i < count; i++) {
      meta.push({
        angle: (i / count) * Math.PI * 2 + Math.random() * 0.25,
        yOffset: (Math.random() - 0.5) * 1.15,
        rJitter: 0.12 + Math.random() * 0.55,
        speed: 1.1 + Math.random() * 1.5
      });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.4,
      map: glowTex,
      color: 0xffd87a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    scene.add(new THREE.Points(geo, mat));

    return {
      setColor(hex) {
        mat.color.setHex(hex);
      },
      update(revealY, active, elapsed) {
        if (!active || revealY > TREE_BASE_Y + TREE_HEIGHT + 1.0) {
          mat.opacity = Math.max(0, mat.opacity - 0.06);
          return;
        }
        mat.opacity = THREE.MathUtils.lerp(mat.opacity, 0.52, 0.15);

        const posArr = geo.attributes.position.array;
        for (let i = 0; i < count; i++) {
          const m = meta[i];
          const y = THREE.MathUtils.clamp(
            revealY + m.yOffset,
            TREE_BASE_Y,
            TREE_BASE_Y + TREE_HEIGHT + 0.6
          );
          const r = treeRadiusAtY(y) + m.rJitter;
          const a = m.angle + elapsed * m.speed;

          posArr[i * 3] = Math.cos(a) * r;
          posArr[i * 3 + 1] = y;
          posArr[i * 3 + 2] = Math.sin(a) * r;
        }
        geo.attributes.position.needsUpdate = true;
      }
    };
  }

  // =========================================================================
  // 8. Falling Snow System (Soft White + Warm Golden Dust Flakes)
  // =========================================================================
  function buildFallingSnow(scene, snowTex) {
    function createLayer(count, spreadXZ, minY, maxY, baseSize, minSpeed, maxSpeed, maxOpacity, tintHex) {
      const positions = new Float32Array(count * 3);
      const meta = [];

      for (let i = 0; i < count; i++) {
        const x = (Math.random() - 0.5) * spreadXZ;
        const y = minY + Math.random() * (maxY - minY);
        const z = (Math.random() - 0.5) * spreadXZ;
        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;

        meta.push({
          baseX: x,
          baseZ: z,
          speed: minSpeed + Math.random() * (maxSpeed - minSpeed),
          swayAmp: 0.35 + Math.random() * 0.75,
          swayFreq: 0.4 + Math.random() * 0.65,
          phase: Math.random() * Math.PI * 2
        });
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

      const mat = new THREE.PointsMaterial({
        size: baseSize,
        map: snowTex,
        color: tintHex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      const points = new THREE.Points(geo, mat);
      points.visible = false;
      scene.add(points);

      return {
        update(elapsed, dt, snowFactor) {
          const clamped = THREE.MathUtils.clamp(snowFactor, 0, 1);
          if (clamped <= 0.005) {
            mat.opacity = 0;
            points.visible = false;
            return;
          }

          points.visible = true;
          mat.opacity = maxOpacity * clamped;
          const arr = geo.attributes.position.array;
          for (let i = 0; i < count; i++) {
            const m = meta[i];
            let y = arr[i * 3 + 1] - m.speed * dt;
            if (y < minY) y = maxY;
            arr[i * 3] = m.baseX + Math.sin(elapsed * m.swayFreq + m.phase) * m.swayAmp;
            arr[i * 3 + 1] = y;
            arr[i * 3 + 2] =
              m.baseZ + Math.cos(elapsed * m.swayFreq * 0.8 + m.phase) * m.swayAmp * 0.55;
          }
          geo.attributes.position.needsUpdate = true;
        }
      };
    }

    const whiteSnow = createLayer(2000, 60, 0.05, 34, 0.22, 0.9, 2.2, 0.72, 0xfffaf0);
    const bokehSnow = createLayer(220, 44, 0.2, 28, 0.46, 1.2, 2.6, 0.38, 0xffe8bd);

    return {
      update(elapsed, dt, snowFactor) {
        whiteSnow.update(elapsed, dt, snowFactor);
        bokehSnow.update(elapsed, dt, snowFactor);
      }
    };
  }
// =========================================================================
  // 8b. Glowing ASCII Lisianthus (Hoa Cát Tường) Around Base & Surroundings
  // =========================================================================
  function buildAsciiGroundFlowers(scene) {
    // Đặc trưng hoa cát tường: cánh mỏng xếp lớp, màu phấn/pastel dịu sáng
    const palettes = [
      { core: "#fff7e6", petal: "#ffb3c6", glow: "rgba(255, 179, 198, 0.42)", stem: "#6fd39c" },
      { core: "#fffdf5", petal: "#e0bbff", glow: "rgba(224, 187, 255, 0.42)", stem: "#74c69d" },
      { core: "#fff9eb", petal: "#ffd6e0", glow: "rgba(255, 214, 224, 0.40)", stem: "#68d89b" },
      { core: "#f4f1ff", petal: "#c8b6ff", glow: "rgba(200, 182, 255, 0.40)", stem: "#52b788" },
      { core: "#fffaf0", petal: "#ff9ebb", glow: "rgba(255, 158, 187, 0.42)", stem: "#7bd389" },
      { core: "#f0fffd", petal: "#bde0fe", glow: "rgba(189, 224, 254, 0.38)", stem: "#64dfdf" }
    ];

    // Dáng bông cát tường nhiều lớp cánh mềm mại + lá thon
    const lisianthusPatterns = [
      [
        "   .~. .~.   ",
        " .(~o~~~o~). ",
        "(~o*#####*o~)",
        " (~*#####*~) ",
        "  `(.o.o.)`  ",
        "     | |     ",
        "   _/   \\_   "
      ],
      [
        "    .~~~.    ",
        " .(~.o#o.~). ",
        "(~*o#####o*~)",
        " (~#######~) ",
        "  `~(.o.)~`  ",
        "      |      ",
        "    _/ \\_    "
      ],
      [
        "  .~.   .~.  ",
        " (~o*~~~*o~) ",
        "(~*o#####o*~)",
        " (~~#####~~) ",
        "  `~(.o.)~`  ",
        "     | |     ",
        "    /   \\    "
      ]
    ];

    function makeLisianthusTexture(pattern, pal, openRatio) {
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const cx = canvas.width / 2;
      const cy = canvas.height / 2 + 8;

      const radGrad = ctx.createRadialGradient(cx, cy - 10, 4, cx, cy - 10, 98);
      radGrad.addColorStop(0, pal.glow);
      radGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = radGrad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.font = "bold 19px 'Courier New', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowBlur = 12;

      const rows = pattern.length;
      const lineH = 21.5;
      const charW = 13.5;
      const spreadX = 0.74 + openRatio * 0.32;
      const spreadY = 0.78 + openRatio * 0.26;

      for (let r = 0; r < rows; r++) {
        const line = pattern[r];
        const yOffset = (r - (rows - 1) / 2) * lineH * spreadY;

        for (let c = 0; c < line.length; c++) {
          const ch = line[c];
          if (ch === " ") continue;

          const xOffset = (c - (line.length - 1) / 2) * charW * spreadX;
          let color = pal.petal;
          if (ch === "#" || ch === "o") {
            color = pal.core;
          } else if (ch === "|" || ch === "/" || ch === "\\" || ch === "_") {
            color = pal.stem;
          }

          ctx.fillStyle = color;
          ctx.shadowColor = color;
          ctx.fillText(ch, cx + xOffset, cy + yOffset);
        }
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.needsUpdate = true;
      return tex;
    }

    const group = new THREE.Group();
    scene.add(group);

// Nhiều hoa hơn, kích thước lớn hơn và vùng nở rộng lớn (~28)
    const flowerCount = 240;
    const minRadius = 1.45;
    const maxSpreadRadius = 26.5; // bán kính tới ~28
    const items = [];

    for (let i = 0; i < flowerCount; i++) {
      const pal = palettes[i % palettes.length];
      const pat = lisianthusPatterns[i % lisianthusPatterns.length];
      const texClosed = makeLisianthusTexture(pat, pal, 0.16);
      const texOpen = makeLisianthusTexture(pat, pal, 1.0);

      const mat = new THREE.SpriteMaterial({
        map: texOpen,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      const sprite = new THREE.Sprite(mat);

      // Dùng căn bậc 2 (0.55) để phân bố đều diện tích hơn, tránh vùng ngoài quá thưa
      const ringT = i / (flowerCount - 1);
      const jitterR = (((i * 13) % 9) - 4) * 0.22;
      const radius = minRadius + Math.pow(ringT, 0.56) * maxSpreadRadius + jitterR;
      const angle = i * 2.3999632 + Math.sin(i * 1.9) * 0.28;

      // Tăng kích thước tổng thể để bông hoa rõ dáng cánh cát tường hơn
      const scale =
        radius < 5.0
          ? 1.45 + (i % 4) * 0.22
          : radius < 14.0
          ? 1.25 + (i % 4) * 0.2
          : 1.08 + (i % 3) * 0.18;

      const groundLift = (i % 6) * 0.05;
      sprite.position.set(
        Math.cos(angle) * radius,
        0.45 * scale + groundLift,
        Math.sin(angle) * radius
      );
      sprite.scale.set(scale, scale, 1);
      group.add(sprite);

      items.push({
        sprite,
        mat,
        texClosed,
        texOpen,
        radius,
        baseY: sprite.position.y,
        scale,
        phase: i * 0.67,
        speed: 1.3 + (i % 6) * 0.22
      });
    }

    return {
      update(revealY, postRevealFactor, elapsed) {
        const baseVis = THREE.MathUtils.clamp(
          THREE.MathUtils.smoothstep(revealY, 0.2, 4.5) * (0.45 + 0.55 * postRevealFactor),
          0,
          1
        );

        if (baseVis <= 0.01) {
          group.visible = false;
          return;
        }
        group.visible = true;

        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          const ringDelay = THREE.MathUtils.clamp(
            (item.radius - minRadius) / maxSpreadRadius,
            0,
            1
          );
          const itemVis = THREE.MathUtils.clamp(
            baseVis * (1.15 - ringDelay * 0.32 + postRevealFactor * 0.25),
            0,
            1
          );

          const wave = 0.5 + 0.5 * Math.sin(elapsed * item.speed + item.phase);
          item.mat.map = wave > 0.45 ? item.texOpen : item.texClosed;
          item.mat.opacity = itemVis * (0.74 + 0.26 * wave);
          item.sprite.position.y = item.baseY + Math.sin(elapsed * 1.35 + item.phase) * 0.045;
          const s = item.scale * (0.95 + 0.08 * wave);
          item.sprite.scale.set(s, s, 1);
        }
      }
    };
  }
  // =========================================================================
  // 9. Interactive Sparkle Burst Pool
  // =========================================================================
  function buildSparkleBurstSystem(scene, glowTex) {
    const maxParticles = 240;
    const positions = new Float32Array(maxParticles * 3);
    const colors = new Float32Array(maxParticles * 3);
    const alphas = new Float32Array(maxParticles);

    const particles = [];
    for (let i = 0; i < maxParticles; i++) {
      particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        color: new THREE.Color(0xffffff)
      });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
    geo.setAttribute("aAlpha", new THREE.BufferAttribute(alphas, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTex: { value: glowTex },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aAlpha;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
          vColor = aColor;
          vAlpha = aAlpha;
          gl_PointSize = (4.5 * aAlpha) * uPixelRatio * (140.0 / -mvPos.z);
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uTex, gl_PointCoord);
          if (vAlpha < 0.01 || tex.a < 0.02) discard;
          gl_FragColor = vec4(vColor, tex.a * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    scene.add(new THREE.Points(geo, mat));

    let cursor = 0;
    return {
      emit(origin, hexColor, amount) {
        const col = new THREE.Color(hexColor);
        for (let i = 0; i < amount; i++) {
          const p = particles[cursor];
          cursor = (cursor + 1) % maxParticles;

          p.active = true;
          p.pos.copy(origin);
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          const speed = 1.6 + Math.random() * 3.4;
          p.vel.set(
            Math.sin(phi) * Math.cos(theta) * speed,
            Math.cos(phi) * speed + 0.8,
            Math.sin(phi) * Math.sin(theta) * speed
          );
          p.life = 0;
          p.maxLife = 0.75 + Math.random() * 0.65;
          p.color.copy(col);
        }
      },
      update(dt) {
        for (let i = 0; i < maxParticles; i++) {
          const p = particles[i];
          if (!p.active) {
            alphas[i] = 0;
            continue;
          }
          p.life += dt;
          if (p.life >= p.maxLife) {
            p.active = false;
            alphas[i] = 0;
            continue;
          }
          p.vel.y -= 2.2 * dt;
          p.pos.addScaledVector(p.vel, dt);

          positions[i * 3] = p.pos.x;
          positions[i * 3 + 1] = p.pos.y;
          positions[i * 3 + 2] = p.pos.z;
          colors[i * 3] = p.color.r;
          colors[i * 3 + 1] = p.color.g;
          colors[i * 3 + 2] = p.color.b;
          alphas[i] = 1 - p.life / p.maxLife;
        }
        geo.attributes.position.needsUpdate = true;
        geo.attributes.aColor.needsUpdate = true;
        geo.attributes.aAlpha.needsUpdate = true;
      }
    };
  }

  // =========================================================================
  // 10. Gift Box Open Reveal & Greeting Card
  // =========================================================================
  function setupGiftUI({ onReplay }) {
    const params = new URLSearchParams(window.location.search);

    const defaultGift = {
      to: params.get("to") || "",
      msg:
        params.get("msg") ||
        "请原谅我的中文不太好，可能会有一些错误哦。这个冬天也许不会像往年那样冷，但我觉得它会是有史以来最棒的一个冬天。祝你这个圣诞节过得温暖又开心，也能在日常生活中发现那些小小的幸福。离考研还有一段时间，希望你一定要注意身体，平衡好学习和休息哦。愿你以后在生活中收获满满的成功，也愿我们永远都是好朋友！",
      from: params.get("from") || "Applepiee"
    };

    const cardEl = document.getElementById("greeting-card");
    const giftBoxBtn = document.getElementById("btn-gift-box");
    const volumeSlider = document.getElementById("volume-slider");
    if (volumeSlider) {
      volumeSlider.value = "65";
      if (window.ChristmasAudio && typeof window.ChristmasAudio.setVolume === "function") {
        window.ChristmasAudio.setVolume(0.65);
      }
      volumeSlider.addEventListener("input", (e) => {
        if (window.ChristmasAudio && typeof window.ChristmasAudio.setVolume === "function") {
          window.ChristmasAudio.setVolume(Number(e.target.value) / 100);
        }
      });
    }

    const headerDedication = document.getElementById("header-dedication");
    const cardTitle = document.getElementById("card-title");
    const cardMessage = document.getElementById("card-message");
    const cardSignature = document.getElementById("card-signature");

    function renderGiftText(gift) {
      const cleanTo = gift.to.trim();
      const cleanMsg = gift.msg.trim();
      const cleanFrom = gift.from.trim();

      headerDedication.textContent = cleanTo ? `Gửi tặng ${cleanTo}` : "";
      cardTitle.textContent = cleanTo ? `Gửi ${cleanTo} thân mến,` : "Gửi bạn thân của mình,";
      cardMessage.textContent = cleanMsg || defaultGift.msg;
      cardSignature.textContent = cleanFrom ? `— ${cleanFrom} ✨` : "— Chúc Giáng Sinh an lành ✨";
    }

    renderGiftText(defaultGift);

    let isGiftOpen = false;
    let cardOpenTimer = null;

    function openGift() {
      isGiftOpen = true;
      giftBoxBtn.classList.add("is-open");
      giftBoxBtn.setAttribute("aria-expanded", "true");
      window.ChristmasAudio.playCrystalChime();
      window.ChristmasAudio.startMusic();
      clearTimeout(cardOpenTimer);
      cardOpenTimer = setTimeout(() => {
        if (isGiftOpen) cardEl.classList.remove("hidden");
      }, 220);
    }

    function closeGift() {
      isGiftOpen = false;
      clearTimeout(cardOpenTimer);
      giftBoxBtn.classList.remove("is-open");
      giftBoxBtn.setAttribute("aria-expanded", "false");
      cardEl.classList.add("hidden");
    }

    document.getElementById("btn-replay").addEventListener("click", () => {
      if (!musicHasStarted) {
        musicHasStarted = true;
        if (window.ChristmasAudio && typeof window.ChristmasAudio.startMusic === "function") {
          window.ChristmasAudio.startMusic();
        }
      }
      onReplay();
    });

    giftBoxBtn.addEventListener("click", () => {
      if (isGiftOpen) closeGift();
      else openGift();
    });

    document.getElementById("btn-close-card").addEventListener("click", () => {
      closeGift();
    });
  }
})();