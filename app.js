(function () {
  "use strict";
  let musicHasStarted = false;

  window.addEventListener("DOMContentLoaded", init);

  const TREE_HEIGHT = 18.6;
  const TREE_BASE_Y = 0.25;
  const TREE_BASE_RADIUS = 5.4;
  const REVEAL_DURATION = 11.5; // seconds for serene bottom-to-top lighting sweep

  const SNOWMAN_PROMPT_INITIAL = "nhấn vào mình đi";
  const SNOWMAN_PROMPT_AFTER_CLICK =
    "nếu ngôi sao kia tỏa sáng đủ 8 lần thì chắc là có bất ngờ đó";

  const THEMES = [
    {
      name: "Ánh sáng: Vàng Ấm & Xanh Ngọc",
      bgCss: "radial-gradient(circle at 50% 62%, #241405 0%, #0b0602 48%, #020101 100%)",
      floorGlow: 0xb8741e,
      dustColors: [0x6dff9e, 0x2ee679, 0x9effc2, 0x18b863],
      ribbonColor: 0x58ff9a,
      bulbColors: [0x5eff9e, 0x38d9ff, 0xff5978],
      crystalSpecs: [
        { glass: 0xffd2da, core: 0xe6243b, emissive: 0xa81122, isColored: true },
        { glass: 0xc2ffdf, core: 0x19c95d, emissive: 0x0d8a3d, isColored: true },
        { glass: 0xc4ecff, core: 0x22a8ff, emissive: 0x0f6ec2, isColored: true },
        { glass: 0xffe9a3, core: 0xf5b82e, emissive: 0xb57a08, isColored: true },
        { glass: 0xffd1f0, core: 0xf052b6, emissive: 0xa81b74, isColored: true },
        { glass: 0xe2ccff, core: 0x9d5cff, emissive: 0x5f28bd, isColored: true }
      ],
      starCore: 0xfff3c4,
      starHalo: 0xffe08a,
      waveColor: 0xffcf6e
    },
    {
      name: "Ánh sáng: Pha Lê Băng",
      bgCss: "radial-gradient(circle at 50% 62%, #071628 0%, #030812 52%, #010205 100%)",
      floorGlow: 0x9c6621,
      dustColors: [0x6dff9e, 0x2ee679, 0x9effc2, 0x18b863],
      ribbonColor: 0x5ce1ff,
      bulbColors: [0x4ef59b, 0x47d7ff, 0xff5c7c],
      crystalSpecs: [
        { glass: 0xffd2da, core: 0xe6243b, emissive: 0xa81122, isColored: true },
        { glass: 0xc2ffdf, core: 0x19c95d, emissive: 0x0d8a3d, isColored: true },
        { glass: 0xc4ecff, core: 0x22a8ff, emissive: 0x0f6ec2, isColored: true },
        { glass: 0xffe9a3, core: 0xf5b82e, emissive: 0xb57a08, isColored: true }
      ],
      starCore: 0xfff3c4,
      starHalo: 0xffe08a,
      waveColor: 0xffcf6e
    },
    {
      name: "Ánh sáng: Ngân Hà",
      bgCss: "radial-gradient(circle at 50% 62%, #1b0a22 0%, #08040e 52%, #020104 100%)",
      floorGlow: 0x9c6621,
      dustColors: [0x6dff9e, 0x2ee679, 0x9effc2, 0x18b863],
      ribbonColor: 0x6dff9e,
      bulbColors: [0x4ef59b, 0xff4d6d, 0x38c6ff],
      crystalSpecs: [
        { glass: 0xffd2da, core: 0xe6243b, emissive: 0xa81122, isColored: true },
        { glass: 0xc2ffdf, core: 0x19c95d, emissive: 0x0d8a3d, isColored: true },
        { glass: 0xc4ecff, core: 0x22a8ff, emissive: 0x0f6ec2, isColored: true },
        { glass: 0xffd1f0, core: 0xf052b6, emissive: 0xa81b74, isColored: true }
      ],
      starCore: 0xfff3c4,
      starHalo: 0xffe08a,
      waveColor: 0xffcf6e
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
    grad.addColorStop(0.0, "rgba(255,250,224,0.95)");
    grad.addColorStop(0.14, "rgba(255,220,128,0.62)");
    grad.addColorStop(0.4, "rgba(245,175,56,0.22)");
    grad.addColorStop(0.75, "rgba(175,105,20,0.05)");
    grad.addColorStop(1.0, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  function buildCrystalEnvironment(renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x140c04);

    const sphereGeo = new THREE.SphereGeometry(1, 16, 16);
    const spots = [
      { pos: [10, 14, 12], scale: 3.0, color: 0xffe8b0 },
      { pos: [-12, 11, 10], scale: 2.6, color: 0xff6b88 },
      { pos: [6, 20, -10], scale: 3.2, color: 0x66dcff },
      { pos: [-10, 5, -12], scale: 2.4, color: 0x45e88c },
      { pos: [0, 24, 2], scale: 3.5, color: 0xfff3c4 },
      { pos: [12, -2, -6], scale: 2.0, color: 0xffb85c }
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

    const ambientLight = new THREE.AmbientLight(0x2b1a06, 0.58);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffe7b8, 0.88);
    keyLight.position.set(10, 22, 16);
    scene.add(keyLight);

    const warmCoreLight = new THREE.PointLight(0xffbe55, 0, 28, 1.45);
    warmCoreLight.position.set(0, 8.5, 0);
    scene.add(warmCoreLight);

    const glowTex = createGlowTexture("rgba(195,255,216,0.92)", "rgba(45,225,120,0.28)");
    const softHaloTex = createSoftHaloTexture();
    const snowTex = createGlowTexture("rgba(255,255,255,0.96)", "rgba(235,245,255,0.28)");

    buildAmbientNightDust(scene);
    const bgStars = { update() {} };
    const floorGlow = buildFloorGlow(scene, softHaloTex);
    const lisianthusFlowers = build3DLisianthusFlowers(scene);
    const baseGiftBoxes = buildBaseGiftBoxes(scene);
    const smallSnowman = buildSmallSnowman(scene, envMap);
    const stardustTree = buildStardustTree(scene, glowTex);
    const spiralSystem = buildSpiralAndBulbs(scene, glowTex);
    const descendingRibbons = buildDescendingRibbons(scene, glowTex);
    const crystalBalls = buildCrystalBalls(scene, glowTex, envMap);
    const topStar = buildTopStar(scene, softHaloTex);
    const revealWave = buildRevealWave(scene, glowTex);
    const snowSystem = buildFallingSnow(scene, snowTex);
    const burstSystem = buildSparkleBurstSystem(scene, glowTex);

    const speechEl = document.getElementById("snowman-speech");
    let snowmanClicked = false;

    function syncSnowmanSpeech() {
      if (!speechEl) return;
      speechEl.textContent = snowmanClicked
        ? SNOWMAN_PROMPT_AFTER_CLICK
        : SNOWMAN_PROMPT_INITIAL;
    }

    function resetSnowmanSpeech() {
      snowmanClicked = false;
      syncSnowmanSpeech();
    }

    syncSnowmanSpeech();

    let currentThemeIdx = 0;
    let revealTime = 0;
    let postRevealTime = 0;
    let isRevealing = false;
    let hasStartedReveal = false;
    let starIgnited = false;

    const bgDark = new THREE.Color(0x000000);
    const bgLit = new THREE.Color(0x140b02);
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
      lisianthusFlowers.reset();
      resetSnowmanSpeech();
    }

    function applyTheme(idx) {
      currentThemeIdx = idx % THEMES.length;
      const theme = THEMES[currentThemeIdx];
      bgLit.setHex(
        currentThemeIdx === 0 ? 0x140b02 : currentThemeIdx === 1 ? 0x120a02 : 0x160c02
      );

      floorGlow.setColor(theme.floorGlow);
      stardustTree.setColors(theme.dustColors);
      spiralSystem.setTheme(theme.ribbonColor, theme.bulbColors);
      crystalBalls.setTheme(theme.crystalSpecs);
      topStar.setTheme(theme.starCore, theme.starHalo);
      revealWave.setColor(theme.waveColor);
    }

    applyTheme(0);

    // Easter egg: click the top star 8 times to reveal the ASCII cat
    const STAR_CLICKS_REQUIRED = 8;
    let starClickCount = 0;
    const catEgg = setupCatEasterEgg();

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
        if (window.ChristmasAudio && typeof window.ChristmasAudio.playStarBurstChime === "function") {
          window.ChristmasAudio.playStarBurstChime();
        }
        topStar.triggerBurst();
        burstSystem.emit(topStar.group.position, THEMES[currentThemeIdx].starHalo, 44);

        starClickCount++;
        if (starClickCount >= STAR_CLICKS_REQUIRED) {
          starClickCount = 0;
          burstSystem.emit(topStar.group.position, 0xff8fb8, 60);
          if (window.ChristmasAudio && typeof window.ChristmasAudio.playCrystalChime === "function") {
            window.ChristmasAudio.playCrystalChime();
          }
          catEgg.show();
        }
        return;
      }

      if (hasStartedReveal) {
        const snowmanHits = raycaster.intersectObjects(smallSnowman.hitTargets, false);
        if (snowmanHits.length > 0) {
          snowmanClicked = true;
          syncSnowmanSpeech();
          smallSnowman.triggerHop();
          if (window.ChristmasAudio && typeof window.ChristmasAudio.playCrystalChime === "function") {
            window.ChristmasAudio.playCrystalChime();
          }
          const topPos = new THREE.Vector3();
          smallSnowman.headAnchor.getWorldPosition(topPos);
          burstSystem.emit(topPos, 0xfff0b8, 22);
          return;
        }
      }

      const ballHits = raycaster.intersectObjects(crystalBalls.hitTargets, false);
      if (ballHits.length > 0) {
        const ball = ballHits[0].object.userData.ballRef;
        if (ball) {
          ball.pulse = 1.0;
          if (window.ChristmasAudio && typeof window.ChristmasAudio.playCrystalChime === "function") {
            window.ChristmasAudio.playCrystalChime();
          }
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
      const interactiveTargets = topStar.hitTargets
        .concat(crystalBalls.hitTargets)
        .concat(hasStartedReveal ? smallSnowman.hitTargets : []);
      const hits = raycaster.intersectObjects(interactiveTargets, false);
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
    const speechWorldPos = new THREE.Vector3();

    function updateSpeechPosition() {
      if (!speechEl) return;
      const showBubble = hasStartedReveal && !catEgg.isOpen();
      if (!showBubble) {
        speechEl.classList.remove("visible");
        speechEl.classList.add("hidden");
        return;
      }

      smallSnowman.headAnchor.getWorldPosition(speechWorldPos);
      speechWorldPos.project(camera);

      const isInFront = speechWorldPos.z < 1;
      const sx = (speechWorldPos.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-speechWorldPos.y * 0.5 + 0.5) * window.innerHeight;

      if (!isInFront || sx < -120 || sx > window.innerWidth + 120 || sy < -80 || sy > window.innerHeight + 80) {
        speechEl.classList.remove("visible");
        return;
      }

      speechEl.classList.remove("hidden");
      speechEl.classList.add("visible");
      speechEl.style.left = `${sx.toFixed(1)}px`;
      speechEl.style.top = `${sy.toFixed(1)}px`;
    }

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
      ambientLight.intensity = 0.08 + 0.58 * postRevealFactor;
      warmCoreLight.intensity =
        0.85 * THREE.MathUtils.smoothstep(lightFactor, 0.05, 0.7) + 0.45 * postRevealFactor;
      keyLight.intensity = 0.12 + 0.35 * lightFactor + 0.65 * postRevealFactor;

      bgStars.update(elapsed, postRevealFactor);
      floorGlow.update(postRevealFactor, elapsed);
      lisianthusFlowers.update(dt, elapsed, hasStartedReveal, revealProgress, starIgnited);
      baseGiftBoxes.update(postRevealFactor);
      smallSnowman.update(dt, elapsed, hasStartedReveal, lightFactor, postRevealFactor);
      stardustTree.update(revealY, elapsed);
      spiralSystem.update(revealY, elapsed);
      descendingRibbons.update(revealY, postRevealFactor, elapsed, dt);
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
      updateSpeechPosition();

      controls.update();
      composer.render();
    }

    animate();
  }

  // =========================================================================
  // 2c. Small 3D Snowman Appearing Alongside the Tree
  // =========================================================================
  function buildSmallSnowman(scene, envMap) {
    const rootGroup = new THREE.Group();
    const angle = 0.52;
    const dist = 6.35;
    rootGroup.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
    rootGroup.rotation.y = Math.atan2(-rootGroup.position.x, -rootGroup.position.z) + Math.PI;
    rootGroup.visible = false;
    scene.add(rootGroup);

    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xf7fbff,
      emissive: 0x2a241b,
      emissiveIntensity: 0.12,
      roughness: 0.45,
      metalness: 0.04,
      envMap,
      envMapIntensity: 0.4
    });

    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x1d1b1e,
      roughness: 0.5,
      metalness: 0.1
    });

    const carrotMat = new THREE.MeshStandardMaterial({
      color: 0xff7a29,
      emissive: 0x662200,
      emissiveIntensity: 0.18,
      roughness: 0.48
    });

    const scarfMat = new THREE.MeshStandardMaterial({
      color: 0xd92638,
      emissive: 0x5c0912,
      emissiveIntensity: 0.2,
      roughness: 0.72
    });

    const hatMat = new THREE.MeshStandardMaterial({
      color: 0xc92238,
      emissive: 0x520810,
      emissiveIntensity: 0.2,
      roughness: 0.76
    });

    const pomMat = new THREE.MeshStandardMaterial({
      color: 0xffe699,
      emissive: 0x705314,
      emissiveIntensity: 0.24,
      roughness: 0.65
    });

    const twigMat = new THREE.MeshStandardMaterial({
      color: 0x6e4726,
      roughness: 0.85
    });

    const bodyGroup = new THREE.Group();
    rootGroup.add(bodyGroup);

    const lowerBall = new THREE.Mesh(new THREE.SphereGeometry(0.66, 22, 22), snowMat);
    lowerBall.position.y = 0.62;
    lowerBall.scale.set(1.04, 0.94, 1.04);
    bodyGroup.add(lowerBall);

    const upperBall = new THREE.Mesh(new THREE.SphereGeometry(0.46, 22, 22), snowMat);
    upperBall.position.y = 1.42;
    upperBall.scale.set(1.0, 0.95, 1.0);
    bodyGroup.add(upperBall);

    const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.085, 10, 22), scarfMat);
    scarfRing.rotation.x = Math.PI / 2 + 0.08;
    scarfRing.position.y = 1.76;
    bodyGroup.add(scarfRing);

    const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.06), scarfMat);
    scarfTail.position.set(0.24, 1.54, 0.32);
    scarfTail.rotation.set(0.18, 0.4, -0.22);
    bodyGroup.add(scarfTail);

    const btnGeo = new THREE.SphereGeometry(0.055, 10, 10);
    [1.48, 1.24, 0.98].forEach((by, idx) => {
      const btn = new THREE.Mesh(btnGeo, idx === 1 ? pomMat : darkMat);
      btn.position.set(0, by, idx === 0 ? 0.44 : idx === 1 ? 0.55 : 0.62);
      bodyGroup.add(btn);
    });

    const armGeo = new THREE.CylinderGeometry(0.032, 0.048, 0.56, 8);
    const leftArm = new THREE.Mesh(armGeo, twigMat);
    leftArm.position.set(-0.62, 1.44, 0.04);
    leftArm.rotation.z = 0.72;
    bodyGroup.add(leftArm);

    const rightArm = new THREE.Mesh(armGeo, twigMat);
    rightArm.position.set(0.62, 1.44, 0.04);
    rightArm.rotation.z = -0.72;
    bodyGroup.add(rightArm);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 2.15, 0);
    bodyGroup.add(headGroup);

    const headBall = new THREE.Mesh(new THREE.SphereGeometry(0.37, 22, 22), snowMat);
    headGroup.add(headBall);

    const eyeGeo = new THREE.SphereGeometry(0.045, 10, 10);
    const leftEye = new THREE.Mesh(eyeGeo, darkMat);
    leftEye.position.set(-0.13, 0.07, 0.33);
    headGroup.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeo, darkMat);
    rightEye.position.set(0.13, 0.07, 0.33);
    headGroup.add(rightEye);

    const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 12), carrotMat);
    noseCone.rotation.x = Math.PI / 2;
    noseCone.position.set(0, -0.01, 0.44);
    headGroup.add(noseCone);

    const hatDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hatMat
    );
    hatDome.position.y = 0.14;
    headGroup.add(hatDome);

    const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.055, 10, 20), pomMat);
    hatBrim.rotation.x = Math.PI / 2;
    hatBrim.position.y = 0.2;
    headGroup.add(hatBrim);

    const hatPom = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 12), pomMat);
    hatPom.position.y = 0.52;
    headGroup.add(hatPom);

    const headAnchor = new THREE.Object3D();
    headAnchor.position.set(0, 2.75, 0);
    bodyGroup.add(headAnchor);

    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.85, 2.85, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.y = 1.42;
    rootGroup.add(hitMesh);

    let appearProgress = 0;
    let hopAnim = 0;

    return {
      group: rootGroup,
      headAnchor,
      hitTargets: [hitMesh],
      triggerHop() {
        hopAnim = 0.001;
      },
      update(dt, elapsed, hasStartedReveal, lightFactor, postRevealFactor) {
        if (!hasStartedReveal) {
          appearProgress = 0;
          hopAnim = 0;
          rootGroup.visible = false;
          return;
        }

        appearProgress = Math.min(1, appearProgress + dt * 0.25);
        const eased = easeInOutCubic(appearProgress);
        rootGroup.visible = true;

        if (hopAnim > 0) {
          hopAnim += dt * 3.1;
          if (hopAnim >= 1) hopAnim = 0;
        }

        const hopLift = hopAnim > 0 ? Math.sin(hopAnim * Math.PI) * 0.28 : 0;
        const breathe = Math.sin(elapsed * 2.1) * 0.025;

        rootGroup.scale.setScalar(Math.max(0.001, eased));
        bodyGroup.position.y = hopLift + breathe;
        headGroup.rotation.z = Math.sin(elapsed * 1.4) * 0.06;
        headGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.14;

        const glow = 0.1 + 0.16 * lightFactor + 0.14 * postRevealFactor;
        snowMat.emissiveIntensity = glow;
        scarfMat.emissiveIntensity = 0.16 + glow * 0.6;
        hatMat.emissiveIntensity = 0.16 + glow * 0.6;
        pomMat.emissiveIntensity = 0.2 + glow * 0.8;
      }
    };
  }

  // =========================================================================
  // 1. Warm Golden Starry Background Dust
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
          gl_FragColor = vec4(1.0, 0.86, 0.52, g * vAlpha * 0.72);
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
  // 2. Warm Golden Radial Floor & Backdrop Glow
  // =========================================================================
  function buildFloorGlow(scene, softHaloTex) {
    const planeGeo = new THREE.PlaneGeometry(24, 24);
    planeGeo.rotateX(-Math.PI / 2);

    const planeMat = new THREE.MeshBasicMaterial({
      map: softHaloTex,
      color: 0xb8741e,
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
      color: 0xb8741e,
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
        planeMat.opacity = postRevealFactor * 0.52 * breathe;
        auraMat.opacity = postRevealFactor * 0.2 * breathe;
      }
    };
  }

  // =========================================================================
  // 2b. Wrapped 3D Gift Boxes Under the Tree
  // =========================================================================
  function buildBaseGiftBoxes(scene) {
    const giftSpecs = [
      { angle: 0.25, dist: 2.35, size: [1.05, 0.85, 1.05], boxCol: 0xb5182b, ribCol: 0xffd478 },
      { angle: 0.85, dist: 3.15, size: [0.85, 1.15, 0.85], boxCol: 0x168a4c, ribCol: 0xffe49e },
      { angle: 1.48, dist: 2.65, size: [1.22, 0.72, 0.95], boxCol: 0x1b7fb8, ribCol: 0xffd478 },
      { angle: 2.15, dist: 3.45, size: [0.92, 0.92, 0.92], boxCol: 0x1e7a48, ribCol: 0xffd97d },
      { angle: 2.82, dist: 2.45, size: [1.10, 0.82, 1.10], boxCol: 0xc2253b, ribCol: 0xffd478 },
      { angle: 3.48, dist: 3.35, size: [0.78, 0.78, 0.78], boxCol: 0x1888cc, ribCol: 0xffe49e },
      { angle: 4.15, dist: 2.75, size: [1.00, 1.02, 0.96], boxCol: 0x198c4e, ribCol: 0xffd478 },
      { angle: 4.82, dist: 3.55, size: [0.88, 0.68, 1.08], boxCol: 0x2278b5, ribCol: 0xffd878 },
      { angle: 5.42, dist: 2.40, size: [0.95, 0.88, 0.95], boxCol: 0xc92238, ribCol: 0xffe69c },
      { angle: 5.95, dist: 3.65, size: [0.80, 0.96, 0.80], boxCol: 0x148a4c, ribCol: 0xffd166 }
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
  // 3. Green Stardust Particle Christmas Tree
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
      new THREE.Color(0x6dff9e),
      new THREE.Color(0x2ee679),
      new THREE.Color(0x9effc2),
      new THREE.Color(0x18b863)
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

          vColor = mix(baseCol, vec3(0.62, 1.0, 0.78), waveFlash * 0.38);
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
  // 4. Spiral Wire + Multicolor Fairy Light Orbs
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
        uColor: { value: new THREE.Color(0x58ff9a) }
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
          vec3 col = mix(uColor * 0.85, vec3(0.68, 1.0, 0.82), head * 0.45);
          gl_FragColor = vec4(col, lit * 0.65);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    scene.add(new THREE.Mesh(tubeGeo, ribbonMat));

    const bulbCount = 72;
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
      if (i < 42) {
        const t = (i + 0.4) / 42;
        pos = curve.getPointAt(Math.min(0.99, t));
        pos.x += (Math.random() - 0.5) * 0.25;
        pos.z += (Math.random() - 0.5) * 0.25;
      } else {
        const t = Math.pow((i - 42) / (bulbCount - 42), 0.85) * 0.92;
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
        baseColor: new THREE.Color(0x5eff9e)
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
  // 4b. Multicolor Descending Ribbons Sliding From Top to Bottom
  // =========================================================================
  function buildDescendingRibbons(scene, glowTex) {
    const ribbonCount = 6;
    const pointsPerRibbon = 44;
    const totalPoints = ribbonCount * pointsPerRibbon;

    const paletteHex = [
      0xff3b5c,
      0x2ee679,
      0x29b6ff,
      0xffd147,
      0xe666ff,
      0x26e8c8
    ];

    const positions = new Float32Array(totalPoints * 3);
    const colors = new Float32Array(totalPoints * 3);

    const ribbons = [];
    for (let r = 0; r < ribbonCount; r++) {
      const col = new THREE.Color(paletteHex[r % paletteHex.length]);
      for (let p = 0; p < pointsPerRibbon; p++) {
        const idx = r * pointsPerRibbon + p;
        colors[idx * 3] = col.r;
        colors[idx * 3 + 1] = col.g;
        colors[idx * 3 + 2] = col.b;
      }
      ribbons.push({
        baseAngle: (r / ribbonCount) * Math.PI * 2,
        phase: r / ribbonCount,
        speed: 0.16 + (r % 3) * 0.035,
        spanHeight: 4.2 + (r % 2) * 1.1,
        radialOffset: 0.22 + (r % 3) * 0.08
      });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.44,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const pointsObj = new THREE.Points(geo, mat);
    pointsObj.visible = false;
    scene.add(pointsObj);

    let slideClock = 0;

    return {
      update(revealY, postRevealFactor, elapsed, dt) {
        const treeReady = THREE.MathUtils.clamp(
          THREE.MathUtils.smoothstep(revealY, TREE_BASE_Y + TREE_HEIGHT * 0.75, TREE_BASE_Y + TREE_HEIGHT + 0.6),
          0,
          1
        );
        const vis = Math.max(treeReady, postRevealFactor);

        if (vis <= 0.01) {
          pointsObj.visible = false;
          mat.opacity = 0;
          return;
        }

        slideClock += dt;
        pointsObj.visible = true;
        mat.opacity = 0.85 * vis;

        const topY = TREE_BASE_Y + TREE_HEIGHT - 0.2;
        const bottomY = TREE_BASE_Y + 0.35;
        const totalSpan = topY - bottomY;

        for (let r = 0; r < ribbonCount; r++) {
          const rb = ribbons[r];
          const headT = (rb.phase + slideClock * rb.speed) % 1;
          const headY = topY - headT * totalSpan;

          for (let p = 0; p < pointsPerRibbon; p++) {
            const segT = p / (pointsPerRibbon - 1);
            const y = THREE.MathUtils.clamp(headY + segT * rb.spanHeight, bottomY, topY);
            const yNorm = (y - TREE_BASE_Y) / TREE_HEIGHT;
            const radius = treeRadiusAtY(y) + rb.radialOffset;
            const angle =
              rb.baseAngle +
              (1 - yNorm) * Math.PI * 5.2 -
              elapsed * 0.9 +
              segT * 1.45;

            const idx = (r * pointsPerRibbon + p) * 3;
            positions[idx] = Math.cos(angle) * radius;
            positions[idx + 1] = y;
            positions[idx + 2] = Math.sin(angle) * radius;
          }
        }

        geo.attributes.position.needsUpdate = true;
      }
    };
  }

  // =========================================================================
  // 5. Multicolor 3D Christmas Baubles
  // =========================================================================
  function buildCrystalBalls(scene, glowTex, envMap) {
    const ballCount = 92;
    const balls = [];
    const hitTargets = [];

    const sphereGeo = new THREE.SphereGeometry(1, 28, 28);
    const coreGeo = new THREE.OctahedronGeometry(0.46, 0);
    const capGeo = new THREE.CylinderGeometry(0.2, 0.25, 0.2, 12);

    const capMat = new THREE.MeshStandardMaterial({
      color: 0xffd778,
      metalness: 0.9,
      roughness: 0.18
    });

    const goldenAngle = 2.3999632;

    for (let i = 0; i < ballCount; i++) {
      const t = (i + 0.5) / ballCount;
      const hFrac = Math.pow(t, 0.86) * 0.88 + 0.04;
      const y = TREE_BASE_Y + 0.5 + hFrac * (TREE_HEIGHT - 1.45);
      const depthFactor = i % 3 === 0 ? 0.78 : 0.98;
      const r = treeRadiusAtY(y) * depthFactor;
      const angle = i * goldenAngle;
      const radius = THREE.MathUtils.lerp(0.38, 0.22, hFrac) + (i % 4 === 0 ? 0.045 : 0);

      const group = new THREE.Group();
      group.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);

      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xffd2da,
        transparent: true,
        opacity: 0.65,
        roughness: 0.04,
        metalness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        reflectivity: 1.0,
        envMap,
        envMapIntensity: 0.45,
        depthWrite: false
      });

      const glassMesh = new THREE.Mesh(sphereGeo, glassMat);
      glassMesh.scale.setScalar(radius);
      group.add(glassMesh);

      const coreMat = new THREE.MeshStandardMaterial({
        color: 0xe6243b,
        emissive: 0xa81122,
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

      const specIdx = i;
      const ballObj = {
        group,
        baseY: y,
        radius,
        specIdx,
        isColored: true,
        glassMat,
        coreMesh,
        coreMat,
        spriteMat,
        innerGlow,
        burstColorHex: 0xffd27a,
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
          b.glassMat.opacity = 0.68 * lit;

          const energy = lit * shimmer + waveFlash * 0.55 + b.pulse * 1.4;
          b.coreMat.emissiveIntensity = energy * 0.82;
          b.spriteMat.opacity = THREE.MathUtils.clamp(
            lit * 0.3 + waveFlash * 0.2 + b.pulse * 0.4,
            0,
            0.85
          );
          b.innerGlow.scale.setScalar(b.radius * (2.0 + b.pulse * 1.3 + waveFlash * 0.5));
        });
      }
    };
  }

  // =========================================================================
  // 6. Pastel Yellow Glowing 5-Pointed Star on Top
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
      color: 0xfff3c4,
      emissive: 0xffe494,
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
      color: 0xffe08a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.scale.setScalar(11.8);
    starGroup.add(haloSprite);

    const starLight = new THREE.PointLight(0xffe69c, 0, 32, 1.35);
    starGroup.add(starLight);

    const shockMat = new THREE.MeshBasicMaterial({
      color: 0xfff0b8,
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
        haloMat.opacity = lit * (0.56 * pulse + burstBoost * 0.18);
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
      color: 0xffcf6e,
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
  // 8. White Falling Snow Flakes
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

    const whiteSnow = createLayer(2000, 60, 0.05, 34, 0.22, 0.9, 2.2, 0.78, 0xffffff);
    const bokehWhiteSnow = createLayer(220, 44, 0.2, 28, 0.46, 1.2, 2.6, 0.42, 0xf8fbff);

    return {
      update(elapsed, dt, snowFactor) {
        whiteSnow.update(elapsed, dt, snowFactor);
        bokehWhiteSnow.update(elapsed, dt, snowFactor);
      }
    };
  }

  // =========================================================================
  // 8b. Ruffled Multi-Layered Lisianthus Flowers + Green & Pastel Pink Buds
  // =========================================================================
  function createRuffledPetalGeometry(width, height, ruffleAmp) {
    const segU = 18;
    const segV = 14;
    const geo = new THREE.PlaneGeometry(width, height, segU, segV);
    const pos = geo.attributes.position;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);

      const u = x / (width * 0.5);
      const v = THREE.MathUtils.clamp((y + height * 0.5) / height, 0, 1);

      const widthProfile = Math.sin(Math.pow(v, 0.72) * Math.PI) * 1.15 + 0.18;
      const newX = u * (width * 0.5) * widthProfile;
      const newY = v * height;

      const cupZ = Math.sin(v * Math.PI) * 0.14 - Math.pow(Math.abs(u), 1.6) * 0.11;
      const edgeFactor = Math.pow(Math.abs(u), 1.35) * (0.35 + 0.65 * v);
      const ruffleWave =
        Math.sin(v * Math.PI * 3.5 + Math.abs(u) * 2.4) * ruffleAmp * edgeFactor +
        Math.cos(u * Math.PI * 3.0) * ruffleAmp * 0.35 * v;

      pos.setXYZ(i, newX, newY, cupZ + ruffleWave);
    }

    geo.computeVertexNormals();
    return geo;
  }

  function build3DLisianthusFlowers(scene) {
    const palettes = [
      {
        center: 0xc92a65,
        inner: 0xe64980,
        mid: 0xf783ac,
        outer: 0xffadc8,
        core: 0xffd43b,
        leaf: 0x2b8a3e
      },
      {
        center: 0x0ca678,
        inner: 0x12b886,
        mid: 0x38d9a9,
        outer: 0x63e6be,
        core: 0xffe066,
        leaf: 0x1e6f43
      },
      {
        center: 0xe8799f,
        inner: 0xf8b4cb,
        mid: 0xfff0f5,
        outer: 0xffffff,
        core: 0xffc078,
        leaf: 0x2f7d4a
      },
      {
        center: 0x9c36b5,
        inner: 0xcc5de8,
        mid: 0xe599f7,
        outer: 0xf3d9fa,
        core: 0xffec99,
        leaf: 0x2b7a4b
      }
    ];

    const outerPetalGeo = createRuffledPetalGeometry(0.68, 0.76, 0.085);
    const midPetalGeo = createRuffledPetalGeometry(0.58, 0.66, 0.072);
    const innerPetalGeo = createRuffledPetalGeometry(0.46, 0.54, 0.055);
    const centerPetalGeo = createRuffledPetalGeometry(0.32, 0.42, 0.035);

    const budOuterGeo = createRuffledPetalGeometry(0.42, 0.52, 0.035);
    const budInnerGeo = createRuffledPetalGeometry(0.34, 0.44, 0.025);

    const leafGeo = createRuffledPetalGeometry(0.34, 0.52, 0.03);
    const stemGeo = new THREE.CylinderGeometry(0.03, 0.045, 0.72, 8);
    stemGeo.translate(0, 0.36, 0);

    const centerGeo = new THREE.SphereGeometry(0.12, 12, 12);

    const rootGroup = new THREE.Group();
    rootGroup.visible = false;
    scene.add(rootGroup);

    const outsideMinRadius = TREE_BASE_RADIUS * 1.25;
    const outsideMaxRadius = 24.5;
    const outsideFlowerCount = 155;
    const items = [];

    const makePetalMat = (hex, roughness = 0.86) =>
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness,
        metalness: 0.0,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0
      });

    const budGreenOuterMat = makePetalMat(0x2fb364, 0.82);
    const budGreenInnerMat = makePetalMat(0x69db7c, 0.78);
    const budPinkOuterMat = makePetalMat(0xf06595, 0.82);
    const budPinkInnerMat = makePetalMat(0xffa8c7, 0.78);
    const budWhiteOuterMat = makePetalMat(0xf1f3f5, 0.84);
    const budWhiteInnerMat = makePetalMat(0xffffff, 0.8);

    function createBudMesh(budType, leafMat) {
      const budGroup = new THREE.Group();
      const bStem = new THREE.Mesh(stemGeo, leafMat);
      bStem.scale.set(0.8, 0.68, 0.8);
      budGroup.add(bStem);

      const bHead = new THREE.Group();
      bHead.position.y = 0.46;
      bHead.rotation.z = budType === "pink" ? -0.22 : budType === "white" ? 0.06 : 0.24;
      budGroup.add(bHead);

      let outerMat = budGreenOuterMat;
      let innerMat = budGreenInnerMat;
      if (budType === "pink") {
        outerMat = budPinkOuterMat;
        innerMat = budPinkInnerMat;
      } else if (budType === "white") {
        outerMat = budWhiteOuterMat;
        innerMat = budWhiteInnerMat;
      }

      for (let p = 0; p < 5; p++) {
        const pivot = new THREE.Group();
        pivot.rotation.y = (p / 5) * Math.PI * 2;
        const holder = new THREE.Group();
        holder.rotation.x = 0.16;
        const mesh = new THREE.Mesh(budOuterGeo, outerMat);
        holder.add(mesh);
        pivot.add(holder);
        bHead.add(pivot);
      }

      for (let p = 0; p < 4; p++) {
        const pivot = new THREE.Group();
        pivot.position.y = 0.03;
        pivot.rotation.y = (p / 4) * Math.PI * 2 + 0.35;
        const holder = new THREE.Group();
        holder.rotation.x = 0.1;
        const mesh = new THREE.Mesh(budInnerGeo, innerMat);
        holder.add(mesh);
        pivot.add(holder);
        bHead.add(pivot);
      }

      return budGroup;
    }

    const budCycle = ["green", "pink", "white"];

    for (let i = 0; i < outsideFlowerCount; i++) {
      const pal = palettes[i % palettes.length];
      const t = i / (outsideFlowerCount - 1);
      const radius = outsideMinRadius + Math.pow(t, 0.62) * (outsideMaxRadius - outsideMinRadius);
      const angle = i * 2.3999632 + Math.sin(i * 1.7) * 0.24;

      const flowerBaseY = 0.0;
      const treeRAtFlower = treeRadiusAtY(flowerBaseY + 0.6);
      const safeRadius = Math.max(radius, treeRAtFlower + 0.85);

      const x = Math.cos(angle) * safeRadius;
      const z = Math.sin(angle) * safeRadius;

      const isPureBud = i % 5 === 4;
      const budType = budCycle[i % budCycle.length];
      const sideBudType = budCycle[(i + 1) % budCycle.length];

      const flowerGroup = new THREE.Group();
      flowerGroup.position.set(x, flowerBaseY, z);
      flowerGroup.rotation.y = angle + (i % 3) * 0.35;

      const leafMat = makePetalMat(pal.leaf, 0.85);
      const outerMat = makePetalMat(pal.outer, 0.84);
      const midMat = makePetalMat(pal.mid, 0.82);
      const innerMat = makePetalMat(pal.inner, 0.8);
      const centerPetalMat = makePetalMat(pal.center, 0.78);
      const coreMat = new THREE.MeshStandardMaterial({
        color: pal.core,
        emissive: pal.core,
        emissiveIntensity: 0.08,
        roughness: 0.6,
        transparent: true,
        opacity: 0
      });

      const stem = new THREE.Mesh(stemGeo, leafMat);
      flowerGroup.add(stem);

      for (let l = 0; l < 2; l++) {
        const leaf = new THREE.Mesh(leafGeo, leafMat);
        leaf.position.y = 0.16;
        leaf.rotation.y = l * Math.PI + 0.45;
        leaf.rotation.z = 0.95;
        flowerGroup.add(leaf);
      }

      const headPivot = new THREE.Group();
      headPivot.position.set(0, 0.68, 0);
      headPivot.rotation.x = 0.28;
      headPivot.rotation.z = 0.16;
      flowerGroup.add(headPivot);

      const layers = [];
      const itemMats = [leafMat];

      if (!isPureBud) {
        const coreMesh = new THREE.Mesh(centerGeo, coreMat);
        coreMesh.position.y = 0.08;
        headPivot.add(coreMesh);
        itemMats.push(outerMat, midMat, innerMat, centerPetalMat, coreMat);

        function addPetalRing(count, geo, mat, baseTilt, openTilt, yOffset, yawOffset) {
          const ringPivots = [];
          for (let p = 0; p < count; p++) {
            const pivot = new THREE.Group();
            pivot.position.y = yOffset;
            pivot.rotation.y = (p / count) * Math.PI * 2 + yawOffset;

            const tiltHolder = new THREE.Group();
            tiltHolder.rotation.x = baseTilt;

            const mesh = new THREE.Mesh(geo, mat);
            tiltHolder.add(mesh);
            pivot.add(tiltHolder);
            headPivot.add(pivot);

            ringPivots.push({ tiltHolder, baseTilt, openTilt });
          }
          layers.push(ringPivots);
        }

        addPetalRing(4, centerPetalGeo, centerPetalMat, 0.16, 0.56, 0.06, 0.15);
        addPetalRing(5, innerPetalGeo, innerMat, 0.20, 0.84, 0.04, 0.48);
        addPetalRing(6, midPetalGeo, midMat, 0.24, 1.12, 0.02, 0.22);
        addPetalRing(7, outerPetalGeo, outerMat, 0.28, 1.38, 0.0, 0.55);

        const sideBud = createBudMesh(sideBudType, leafMat);
        sideBud.position.set(0.36, 0.0, 0.12);
        sideBud.rotation.y = (i % 4) * 1.1;
        sideBud.scale.setScalar(0.68);
        flowerGroup.add(sideBud);
        itemMats.push(
          budGreenOuterMat,
          budGreenInnerMat,
          budPinkOuterMat,
          budPinkInnerMat,
          budWhiteOuterMat,
          budWhiteInnerMat
        );
      } else {
        const mainBud = createBudMesh(budType, leafMat);
        mainBud.scale.setScalar(0.86);
        flowerGroup.add(mainBud);

        const twinBud = createBudMesh(sideBudType, leafMat);
        twinBud.position.set(-0.28, 0.0, 0.18);
        twinBud.scale.setScalar(0.64);
        flowerGroup.add(twinBud);

        itemMats.push(
          budGreenOuterMat,
          budGreenInnerMat,
          budPinkOuterMat,
          budPinkInnerMat,
          budWhiteOuterMat,
          budWhiteInnerMat
        );
      }

      const scale =
        safeRadius < 9.5
          ? 0.5 + (i % 4) * 0.12
          : safeRadius < 16.5
          ? 0.8 + (i % 3) * 0.1
          : 0.75 + (i % 3) * 0.08;

      flowerGroup.scale.set(scale, 0.001, scale);
      flowerGroup.visible = false;
      rootGroup.add(flowerGroup);

      items.push({
        group: flowerGroup,
        headPivot,
        layers,
        mats: itemMats,
        scale,
        delay: t * 1.6 + (i % 6) * 0.14,
        progress: 0,
        phase: i * 0.71,
        speed: 1.1 + (i % 5) * 0.18
      });
    }

    let afterClickTimer = 0;

    return {
      reset() {
        afterClickTimer = 0;
        rootGroup.visible = false;
        for (let i = 0; i < items.length; i++) {
          items[i].progress = 0;
          items[i].group.visible = false;
          items[i].group.scale.set(items[i].scale, 0.001, items[i].scale);
        }
      },
      update(dt, elapsed, hasStartedReveal, revealProgress, starIgnited) {
        if (!hasStartedReveal) {
          rootGroup.visible = false;
          return;
        }

        const canBloom = revealProgress > 0.25 || starIgnited;
        if (!canBloom) {
          rootGroup.visible = false;
          return;
        }

        afterClickTimer += dt;
        rootGroup.visible = true;

        for (let i = 0; i < items.length; i++) {
          const f = items[i];
          if (afterClickTimer > f.delay) {
            f.progress = Math.min(1, f.progress + dt * 0.72);
          }

          if (f.progress <= 0.005) {
            f.group.visible = false;
            continue;
          }

          f.group.visible = true;

          const riseRaw = THREE.MathUtils.clamp(f.progress / 0.55, 0, 1);
          const stemRise = easeInOutCubic(riseRaw);

          const openRaw = THREE.MathUtils.clamp((f.progress - 0.38) / 0.62, 0, 1);
          const petalOpen = easeInOutCubic(openRaw);

          const sway = Math.sin(elapsed * f.speed + f.phase) * 0.045 * stemRise;
          const xzScale = f.scale * (0.45 + 0.55 * stemRise);
          const yScale = f.scale * Math.max(0.01, stemRise);

          f.group.scale.set(xzScale, yScale, xzScale);
          f.headPivot.rotation.x = 0.28 + sway;
          f.headPivot.rotation.z = 0.16 + sway * 0.7;

          for (let l = 0; l < f.layers.length; l++) {
            const layerStagger = THREE.MathUtils.clamp((petalOpen - l * 0.1) / 0.9, 0, 1);
            const ring = f.layers[l];
            for (let p = 0; p < ring.length; p++) {
              const item = ring[p];
              item.tiltHolder.rotation.x =
                THREE.MathUtils.lerp(item.baseTilt, item.openTilt, layerStagger) +
                sway * 0.3 * petalOpen;
            }
          }

          const op = THREE.MathUtils.clamp(stemRise * 0.88, 0, 0.88);
          for (let m = 0; m < f.mats.length; m++) {
            f.mats[m].opacity = op;
          }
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
  // 9b. Hidden Easter Egg: dark scene -> messages -> ASCII gift -> ASCII cat + fireworks
  // =========================================================================
  const EGG_MESSAGES = [
    { text: "你终于来到这里了，真好", hold: 2800 },
    { text: "这是我专门为你一个人做的小礼物", hold: 3600 }
  ];
  const EGG_FADE_MS = 2600;

  function eggSleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function buildAsciiGiftLayers() {
    const COLS = 50;
    const ROWS = 35;
    const CW = 9;
    const CH = 15;
    const SCALE = 2;
    const cx = (COLS - 1) / 2;

    function makeLayer() {
      const c = document.createElement("canvas");
      c.width = COLS * CW * SCALE;
      c.height = ROWS * CH * SCALE;
      const x = c.getContext("2d");
      x.scale(SCALE, SCALE);
      x.font = 'bold 14px "Courier New", Menlo, Consolas, monospace';
      x.textAlign = "center";
      x.textBaseline = "middle";
      return { c, x };
    }

    const body = makeLayer();
    const lid = makeLayer();
    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    const mix = (a, b, t) =>
      `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(
        a[2] + (b[2] - a[2]) * t
      )})`;

    const RED_D = [92, 8, 22];
    const RED_L = [255, 72, 90];
    const GOLD_D = [168, 106, 22];
    const GOLD_L = [255, 234, 152];
    const RED_RAMP = ".:+*#%@";
    const GOLD_RAMP = "=+*##";
    const RIBBON_HALF = 3.0;

    function put(layer, col, row, ch, color) {
      layer.x.fillStyle = color;
      layer.x.fillText(ch, col * CW + CW / 2, row * CH + CH / 2);
    }

    function paintBox(layer, box, topShadow, bottomShadow) {
      for (let r = box.top; r <= box.bot; r++) {
        for (let c = box.x0; c <= box.x1; c++) {
          const tx = (c - box.x0) / (box.x1 - box.x0);
          const ty = (r - box.top) / (box.bot - box.top);
          if (Math.abs(c - cx) <= RIBBON_HALF) {
            const s = clamp01(1 - (Math.abs(c - cx) / RIBBON_HALF) * 0.55 - ty * 0.18);
            const ch = GOLD_RAMP[Math.min(GOLD_RAMP.length - 1, Math.floor(s * GOLD_RAMP.length))];
            put(layer, c, r, ch, mix(GOLD_D, GOLD_L, s));
          } else {
            let s = clamp01(1 - 0.62 * tx - 0.22 * ty);
            if (r - box.top < topShadow) s *= 0.55;
            if (box.bot - r < bottomShadow) s *= 0.68;
            const idx = Math.min(RED_RAMP.length - 1, Math.floor(s * RED_RAMP.length));
            put(layer, c, r, RED_RAMP[idx], mix(RED_D, RED_L, s));
          }
        }
      }
    }

    function paintLoop(layer, mirror) {
      const ccx = cx + (mirror ? 1 : -1) * 6.6;
      const ccy = 7.4;
      const phi = 0.42;
      const a = 8.8 * CW;
      const b = 4.4 * CH;
      for (let r = 0; r <= 14; r++) {
        for (let c = 0; c < COLS; c++) {
          let dx = (c - ccx) * CW;
          if (mirror) dx = -dx;
          const dy = (r - ccy) * CH;
          const u = dx * -Math.cos(phi) + dy * -Math.sin(phi);
          const v = dx * Math.sin(phi) + dy * -Math.cos(phi);
          const d = Math.hypot(u / a, v / b);
          if (d > 1.0) continue;
          if (d >= 0.6) {
            const s = clamp01(1 - (Math.abs(d - 0.8) / 0.22) * 0.55 - (v / b) * 0.12);
            const ch = s > 0.7 ? "#" : s > 0.45 ? "*" : "=";
            put(layer, c, r, ch, mix(GOLD_D, GOLD_L, s));
          } else {
            put(layer, c, r, ".", "rgba(150,95,20,0.55)");
          }
        }
      }
    }

    paintBox(body, { top: 17, bot: 34, x0: 6, x1: 43 }, 2, 1);
    paintBox(lid, { top: 11, bot: 16, x0: 3, x1: 46 }, 0, 2);
    paintLoop(lid, false);
    paintLoop(lid, true);

    for (let r = 7; r <= 13; r++) {
      for (let c = 18; c <= 31; c++) {
        const d = Math.hypot(((c - cx) * CW) / 28, ((r - 10.2) * CH) / 30);
        if (d > 1) continue;
        const s = clamp01(1 - d * 0.5);
        put(lid, c, r, d < 0.55 ? "@" : "#", mix(GOLD_D, GOLD_L, s));
      }
    }

    return { body: body.c, lid: lid.c };
  }

  function createAsciiFireworks(canvas, getAvoidRect, onBurst) {
    const ctx = canvas.getContext("2d");
    const PALETTES = [
      ["#ff6b8b", "#ffb3c4"],
      ["#ffd36b", "#fff0b0"],
      ["#7dffb2", "#c9ffe0"],
      ["#6fd6ff", "#c2efff"],
      ["#d28bff", "#ecd0ff"],
      ["#ff9a5c", "#ffd0a8"]
    ];
    const rockets = [];
    const sparks = [];
    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let running = false;
    let auto = false;
    let last = 0;
    let nextLaunch = 0;

    const rand = (a, b) => a + Math.random() * (b - a);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const inside = (x, y, r, pad) =>
      !!r && x > r.left - pad && x < r.right + pad && y > r.top - pad && y < r.bottom + pad;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function launch() {
      const avoid = getAvoidRect();
      for (let t = 0; t < 16; t++) {
        const tx = rand(0.07, 0.93) * w;
        const ty = rand(0.1, 0.58) * h;
        if (inside(tx, ty, avoid, 34)) continue;
        const dur = rand(0.85, 1.25);
        const x0 = tx + rand(-50, 50);
        rockets.push({
          x: x0,
          y: h + 8,
          vx: (tx - x0) / dur,
          vy: -(h + 8 - ty) / dur,
          ty,
          palette: PALETTES[(Math.random() * PALETTES.length) | 0],
          trail: 0
        });
        return;
      }
    }

    function burstAt(x, y, opts) {
      const o = opts || {};
      const palette = o.palette || PALETTES[(Math.random() * PALETTES.length) | 0];
      const count = o.count || Math.round(rand(48, 72));
      const type = o.type || ["sphere", "ring", "willow"][(Math.random() * 3) | 0];
      const sc = clamp(Math.min(w, h) / 800, 0.55, 1.3);

      for (let i = 0; i < count && sparks.length < 1000; i++) {
        const ang = type === "ring" ? (i / count) * Math.PI * 2 : rand(0, Math.PI * 2);
        let speed;
        let max;
        let grav;
        let drag;
        if (type === "ring") {
          speed = 230 * sc * rand(0.97, 1.03);
          max = rand(1.3, 1.6);
          grav = 30 * sc;
          drag = 1.4;
        } else if (type === "willow") {
          speed = rand(60, 170) * sc;
          max = rand(1.9, 2.6);
          grav = 120 * sc;
          drag = 1.2;
        } else {
          speed = rand(40, 215) * sc;
          max = rand(1.1, 1.6);
          grav = 55 * sc;
          drag = 1.3;
        }
        const roll = Math.random();
        sparks.push({
          x,
          y,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          t: 0,
          max,
          grav,
          drag,
          base: roll < 0.15 ? "@" : roll < 0.4 ? "o" : "*",
          color: Math.random() < 0.72 ? palette[0] : palette[1]
        });
      }
      if (!o.silent && onBurst) onBurst();
    }

    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      ctx.clearRect(0, 0, w, h);
      const avoid = getAvoidRect();

      if (auto) {
        nextLaunch -= dt;
        if (nextLaunch <= 0) {
          launch();
          if (Math.random() < 0.35) launch();
          nextLaunch = rand(0.45, 1.1);
        }
      }

      const fs = Math.round(clamp(Math.min(w, h) / 60, 11, 17));
      ctx.font = `bold ${fs}px "Courier New", Menlo, Consolas, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.globalCompositeOperation = "lighter";

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.trail -= dt;
        if (r.trail <= 0 && sparks.length < 1000) {
          r.trail = 0.03;
          sparks.push({
            x: r.x,
            y: r.y + 6,
            vx: rand(-8, 8),
            vy: rand(20, 50),
            t: 0,
            max: 0.5,
            grav: 0,
            drag: 1,
            base: ".",
            color: "#ffe9b0"
          });
        }
        if (r.y <= r.ty) {
          burstAt(r.x, r.y, { palette: r.palette });
          rockets.splice(i, 1);
          continue;
        }
        if (!inside(r.x, r.y, avoid, 0)) {
          ctx.globalAlpha = 1;
          ctx.fillStyle = "#fff4cf";
          ctx.fillText("|", r.x, r.y);
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.t += dt;
        if (p.t >= p.max) {
          sparks.splice(i, 1);
          continue;
        }
        const k = Math.exp(-p.drag * dt);
        p.vx *= k;
        p.vy = p.vy * k + p.grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        const life = p.t / p.max;
        const alpha = Math.pow(1 - life, 0.9);
        const ch = p.base === "." ? "." : life < 0.45 ? p.base : life < 0.75 ? "+" : ".";
        ctx.fillStyle = p.color;
        for (let g = 0; g < 3; g++) {
          const px = p.x - p.vx * 0.022 * g;
          const py = p.y - p.vy * 0.022 * g;
          if (inside(px, py, avoid, 0)) continue;
          ctx.globalAlpha = g === 0 ? alpha : alpha * (g === 1 ? 0.42 : 0.2);
          ctx.fillText(g === 0 ? ch : ".", px, py);
        }
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }

    return {
      resize,
      burstAt,
      start() {
        if (running) return;
        resize();
        running = true;
        last = performance.now();
        raf = requestAnimationFrame(frame);
      },
      stop() {
        running = false;
        auto = false;
        cancelAnimationFrame(raf);
        rockets.length = 0;
        sparks.length = 0;
        ctx.clearRect(0, 0, w, h);
      },
      setAuto(v) {
        auto = !!v;
        nextLaunch = 0.2;
      }
    };
  }

  function setupCatEasterEgg() {
    const overlay = document.getElementById("cat-overlay");
    const catCanvas = document.getElementById("cat-canvas");
    const fwCanvas = document.getElementById("fw-canvas");
    const textEl = document.getElementById("egg-text");
    const giftBtn = document.getElementById("egg-gift");
    const giftBodyCv = document.getElementById("egg-gift-body");
    const giftLidCv = document.getElementById("egg-gift-lid");
    const data = window.CAT_ASCII;

    if (!overlay || !catCanvas || !fwCanvas || !textEl || !giftBtn || !giftBodyCv || !giftLidCv || !data) {
      return { show() {}, hide() {}, isOpen: () => false };
    }

    const CELL_W = 4;
    const CELL_H = 8;
    const FONT_PX = 7;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { cols, rows, chars, colors } = data;

    const off = document.createElement("canvas");
    off.width = cols * CELL_W * dpr;
    off.height = rows * CELL_H * dpr;
    const octx = off.getContext("2d");
    octx.scale(dpr, dpr);
    octx.font = `${FONT_PX}px "Courier New", Menlo, Consolas, monospace`;
    octx.textBaseline = "middle";
    octx.textAlign = "center";

    for (let r = 0; r < rows; r++) {
      const line = chars[r];
      for (let c = 0; c < cols; c++) {
        const ch = line[c];
        if (ch === " ") continue;
        const k = (r * cols + c) * 3;
        octx.fillStyle =
          "#" + colors[k] + colors[k] + colors[k + 1] + colors[k + 1] + colors[k + 2] + colors[k + 2];
        octx.fillText(ch, c * CELL_W + CELL_W / 2, r * CELL_H + CELL_H / 2);
      }
    }

    catCanvas.width = off.width;
    catCanvas.height = off.height;
    const catCtx = catCanvas.getContext("2d");

    function fitCat() {
      const natW = cols * CELL_W;
      const natH = rows * CELL_H;
      const s = Math.min((window.innerWidth * 0.8) / natW, (window.innerHeight * 0.82) / natH, 1.35);
      catCanvas.style.width = natW * s + "px";
      catCanvas.style.height = natH * s + "px";
    }

    const giftLayers = buildAsciiGiftLayers();
    [
      [giftBodyCv, giftLayers.body],
      [giftLidCv, giftLayers.lid]
    ].forEach(([el, src]) => {
      el.width = src.width;
      el.height = src.height;
      el.getContext("2d").drawImage(src, 0, 0);
    });

    let stage = "idle";
    let lastChime = 0;
    const fw = createAsciiFireworks(
      fwCanvas,
      () => (stage === "cat" ? catCanvas.getBoundingClientRect() : null),
      () => {
        const now = performance.now();
        if (now - lastChime > 450 && Math.random() < 0.6) {
          lastChime = now;
          if (window.ChristmasAudio) window.ChristmasAudio.playCrystalChime();
        }
      }
    );

    let open = false;
    let token = 0;
    let rafId = 0;
    let resetTimer = 0;
    let giftResolve = null;

    function setStage(s) {
      stage = s;
      overlay.dataset.stage = s;
    }

    function playReveal() {
      cancelAnimationFrame(rafId);
      const duration = 2400;
      const start = performance.now();
      const band = off.height * 0.08;

      function frame(now) {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        const edge = eased * (off.height + band);

        catCtx.clearRect(0, 0, catCanvas.width, catCanvas.height);
        const solidH = Math.max(0, Math.min(off.height, edge - band));
        if (solidH > 0) {
          catCtx.globalAlpha = 1;
          catCtx.drawImage(off, 0, 0, off.width, solidH, 0, 0, off.width, solidH);
        }
        const fadeH = Math.min(band, off.height - solidH, Math.max(0, edge - solidH));
        if (fadeH > 0) {
          catCtx.globalAlpha = 0.55;
          catCtx.drawImage(off, 0, solidH, off.width, fadeH, 0, solidH, off.width, fadeH);
          catCtx.globalAlpha = 1;
        }
        if (t < 1 && open) rafId = requestAnimationFrame(frame);
      }
      rafId = requestAnimationFrame(frame);
    }

    function resetVisuals() {
      textEl.classList.remove("visible");
      textEl.textContent = "";
      giftBtn.classList.remove("visible", "opening", "gone");
      catCanvas.classList.remove("show");
      catCtx.clearRect(0, 0, catCanvas.width, catCanvas.height);
      fw.stop();
      giftResolve = null;
      setStage("idle");
    }

    async function run(tok) {
      const alive = () => open && tok === token;

      setStage("dark");
      await eggSleep(1900);
      if (!alive()) return;

      setStage("text");
      for (const m of EGG_MESSAGES) {
        textEl.textContent = m.text;
        void textEl.offsetWidth;
        textEl.classList.add("visible");
        await eggSleep(EGG_FADE_MS + m.hold);
        if (!alive()) return;
        textEl.classList.remove("visible");
        await eggSleep(EGG_FADE_MS + 300);
        if (!alive()) return;
      }

      setStage("gift");
      giftBtn.classList.add("visible");
      await new Promise((resolve) => {
        giftResolve = resolve;
      });
      if (!alive()) return;

      setStage("opening");
      giftBtn.classList.add("opening");
      if (window.ChristmasAudio) window.ChristmasAudio.playStarBurstChime();
      fw.start();
      const gr = giftBtn.getBoundingClientRect();
      fw.burstAt(gr.left + gr.width / 2, gr.top + gr.height * 0.46, {
        palette: ["#ffd36b", "#fff0b0"],
        count: 90,
        type: "sphere",
        silent: true
      });
      await eggSleep(1150);
      if (!alive()) return;
      giftBtn.classList.add("gone");
      await eggSleep(1000);
      if (!alive()) return;

      setStage("cat");
      fitCat();
      catCanvas.classList.add("show");
      playReveal();
      fw.setAuto(true);
    }

    function show() {
      if (open) return;
      clearTimeout(resetTimer);
      resetVisuals();
      open = true;
      token++;
      overlay.classList.remove("hidden");
      overlay.setAttribute("aria-hidden", "false");
      run(token);
    }

    function hide() {
      if (!open) return;
      open = false;
      token++;
      cancelAnimationFrame(rafId);
      overlay.classList.add("hidden");
      overlay.setAttribute("aria-hidden", "true");
      resetTimer = setTimeout(() => {
        if (!open) resetVisuals();
      }, 600);
    }

    giftBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (stage !== "gift" || !giftResolve) return;
      const resolve = giftResolve;
      giftResolve = null;
      resolve();
    });

    overlay.addEventListener("click", () => {
      if (stage === "cat") hide();
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") hide();
    });
    window.addEventListener("resize", () => {
      if (!open) return;
      fw.resize();
      if (stage === "cat") fitCat();
    });

    return { show, hide, isOpen: () => open };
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
        "不好意思，我的中文还不太好。今年冬天真的很冷，但或许它也会成为对你来说最棒的一个冬天。我知道你这段时间不仅要忙着毕业，还要准备考研，一定经历了不少辛苦的日子；不过这一次也请相信我，你一定能跨过所有这些难关，迎来自己非凡努力换来的甜美果实。这个圣诞节，祝你在困难面前依然坚强、坚定信念，也愿未来的日子能对你温柔以待，让你在平凡的日常生活里找到自己的幸福。希望无论以后发生什么，我们依然是好朋友，加油哦，我的朋友！！！",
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
      cardTitle.textContent = cleanTo ? `Gửi ${cleanTo} thân mến,` : "Gửi cho người bạn Sakura,";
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
      if (window.ChristmasAudio && typeof window.ChristmasAudio.playCrystalChime === "function") {
        window.ChristmasAudio.playCrystalChime();
      }
      if (window.ChristmasAudio && typeof window.ChristmasAudio.startMusic === "function") {
        window.ChristmasAudio.startMusic();
      }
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