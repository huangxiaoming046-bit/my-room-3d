// Room-center CubeCamera -> PMREM bounce light & specular reflection approximation.
// Captures the enclosed room (temporarily making cutaway walls & ceiling visible)
// while nulling scene.environment to avoid feedback runaway.

export function createEnvCapture(ctx, cfg) {
  const { THREE, renderer, scene } = ctx;

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileCubemapShader();

  let currentQuality = ctx.quality || 'high';
  let cubeRT = null;
  let cubeCamera = null;
  let envRT = null;

  let pendingTimer = -1;
  let disposed = false;

  function getRoomCenter() {
    const r = ctx.config?.room || cfg.roomDefaults;
    const w = r.width ?? 2.77;
    const d = r.depth ?? 4.35;
    const h = r.height ?? 2.75;
    // Place slightly below pendant bottom (y=2.05) and well clear of floor/rug
    return new THREE.Vector3(w * 0.5, Math.min(1.35, h * 0.49), d * 0.5);
  }

  function buildCubeTarget(resolution) {
    if (cubeRT) {
      cubeRT.dispose();
      cubeRT = null;
    }
    const res = Math.max(32, resolution || 128);
    cubeRT = new THREE.WebGLCubeRenderTarget(res, {
      type: THREE.HalfFloatType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
    });
    cubeCamera = new THREE.CubeCamera(0.08, 25, cubeRT);
    cubeCamera.position.copy(getRoomCenter());
  }

  function setQuality(q) {
    currentQuality = q || 'high';
    const qCfg = cfg.quality[currentQuality] || cfg.quality.high;
    const desiredRes = qCfg.envResolution || 128;
    if (!cubeRT || cubeRT.width !== desiredRes) {
      buildCubeTarget(desiredRes);
    }
  }

  function capture() {
    if (disposed || !cubeCamera || !cubeRT) return;

    cubeCamera.position.copy(getRoomCenter());

    // Save current visibility of cutaway walls & ceiling so bounce map always sees an enclosed room
    const savedVis = [];
    const rememberAndShow = (obj) => {
      if (!obj) return;
      savedVis.push([obj, obj.visible]);
      obj.visible = true;
    };

    if (ctx.walls) {
      rememberAndShow(ctx.walls.north);
      rememberAndShow(ctx.walls.south);
      rememberAndShow(ctx.walls.east);
      rememberAndShow(ctx.walls.west);
    }
    rememberAndShow(ctx.ceiling);

    // Avoid self-amplifying feedback during indirect bounce capture
    const prevEnv = scene.environment;
    const prevToneMapping = renderer.toneMapping;
    scene.environment = null;
    renderer.toneMapping = THREE.NoToneMapping;

    try {
      cubeCamera.update(renderer, scene);
      const nextEnvRT = pmremGenerator.fromCubemap(cubeRT.texture);

      scene.environment = nextEnvRT.texture;

      if (envRT) {
        envRT.dispose();
      }
      envRT = nextEnvRT;
    } catch (err) {
      console.warn('[lighting/env] CubeCamera PMREM capture failed:', err);
      scene.environment = prevEnv;
    } finally {
      renderer.toneMapping = prevToneMapping;
      for (const [obj, vis] of savedVis) {
        obj.visible = vis;
      }
    }
  }

  function scheduleCapture(delaySec = 0.05, reset = false) {
    if (disposed) return;
    const safeDelay = Math.max(0, delaySec);
    if (reset || pendingTimer < 0 || safeDelay < pendingTimer) {
      pendingTimer = safeDelay;
    }
  }

  function update(dt) {
    if (disposed || pendingTimer < 0) return;
    pendingTimer -= dt;
    if (pendingTimer <= 0) {
      pendingTimer = -1;
      capture();
    }
  }

  function dispose() {
    disposed = true;
    pendingTimer = -1;
    if (envRT) {
      if (scene.environment === envRT.texture) {
        scene.environment = null;
      }
      envRT.dispose();
      envRT = null;
    }
    if (cubeRT) {
      cubeRT.dispose();
      cubeRT = null;
    }
    pmremGenerator.dispose();
  }

  setQuality(currentQuality);

  return {
    capture,
    scheduleCapture,
    setQuality,
    update,
    dispose,
  };
}
