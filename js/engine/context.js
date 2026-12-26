import * as THREE from 'three';

/**
 * Default fallback box-projection UV mapper (meters) used until materials/uv.js attaches boxUV.
 */
function fallbackBoxUV(geometry, opts = {}) {
  if (!geometry || !geometry.attributes || !geometry.attributes.position) return geometry;
  const grain = opts.grain || 'x';
  const scale = opts.scale ?? 1;

  if (!geometry.attributes.normal) {
    geometry.computeVertexNormals();
  }

  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  const uvArr = new Float32Array(pos.count * 2);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));

    let u = 0;
    let v = 0;
    if (nx >= ny && nx >= nz) {
      // Face normal along X (YZ plane)
      if (grain === 'y') {
        u = y;
        v = z;
      } else {
        u = z;
        v = y;
      }
    } else if (ny >= nx && ny >= nz) {
      // Face normal along Y (XZ plane)
      if (grain === 'z') {
        u = z;
        v = x;
      } else {
        u = x;
        v = z;
      }
    } else {
      // Face normal along Z (XY plane)
      if (grain === 'y') {
        u = y;
        v = x;
      } else {
        u = x;
        v = y;
      }
    }

    uvArr[i * 2] = u * scale;
    uvArr[i * 2 + 1] = v * scale;
  }

  geometry.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  geometry.attributes.uv.needsUpdate = true;
  return geometry;
}

export function createContext({ renderer, scene, camera, canvas, quality, isMobile, reportError }) {
  const listeners = new Map();
  const frameCallbacks = new Set();
  const missingMatWarned = new Set();
  const placeholderMats = new Map();

  let envUpdateQueued = false;
  let boxUVImpl = fallbackBoxUV;

  function getPlaceholderMaterial(key) {
    const isGlass = key === 'glass_clear' || key === 'glass_fluted';
    const cacheKey = isGlass ? '__glass__' : '__gray__';
    if (!placeholderMats.has(cacheKey)) {
      if (isGlass) {
        placeholderMats.set(
          cacheKey,
          new THREE.MeshPhysicalMaterial({
            color: 0xdce6ee,
            roughness: 0.1,
            metalness: 0.0,
            transparent: true,
            opacity: 0.25,
            depthWrite: false,
            side: THREE.DoubleSide,
          })
        );
      } else {
        placeholderMats.set(
          cacheKey,
          new THREE.MeshStandardMaterial({
            color: 0x999999,
            roughness: 0.8,
            metalness: 0.05,
          })
        );
      }
    }
    return placeholderMats.get(cacheKey);
  }

  const state = {
    mood: 'day',
    wallScheme: 'A',
    showCeiling: true,
    showLabels: false,
    mode: '3d',
    view: 'orbit',
    blindMount: 'flush',
    blindDrop: 1,
    blindTilt: 35,
    doorAngle: 35,
    gamingMode: 'window',
    lightIntensity: 1.0,
    lamps: {
      pendant: false,
      nightLamp: false,
      deskLamp: false,
      chestLamp: false,
      shelfLight: false,
    },
  };

  const ctx = {
    THREE,
    renderer,
    scene,
    camera,
    canvas,
    quality,
    isMobile,
    config: {
      room: null,
      palette: null,
      casework: null,
      soft: null,
      lighting: null,
      cameras: null,
    },
    lib: null,

    mat(key) {
      if (ctx.lib && typeof ctx.lib.get === 'function') {
        const m = ctx.lib.get(key);
        if (m) return m;
      }
      if (!missingMatWarned.has(key)) {
        missingMatWarned.add(key);
        console.warn(`[ctx.mat] Material "${key}" not found, using gray placeholder.`);
      }
      return getPlaceholderMaterial(key);
    },

    setUVImpl(fn) {
      if (typeof fn === 'function') {
        boxUVImpl = fn;
      }
    },

    uv(geometry, opts) {
      return boxUVImpl(geometry, opts);
    },

    shadow(obj, opts = {}) {
      if (!obj) return obj;
      const cast = opts.cast !== undefined ? opts.cast : true;
      const receive = opts.receive !== undefined ? opts.receive : true;
      obj.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = cast;
          child.receiveShadow = receive;
        }
      });
      return obj;
    },

    colliders: [],
    addCollider({ minX, maxX, minZ, maxZ, name = 'unnamed' }) {
      const box = {
        minX: Math.min(minX, maxX),
        maxX: Math.max(minX, maxX),
        minZ: Math.min(minZ, maxZ),
        maxZ: Math.max(minZ, maxZ),
        name,
      };
      ctx.colliders.push(box);
      return box;
    },

    anchors: {},
    addAnchor(name, object3D) {
      ctx.anchors[name] = object3D;
      return object3D;
    },

    emissives: [],
    addEmissive(name, material, levels = {}) {
      const entry = {
        name,
        material,
        day: levels.day ?? 0,
        dusk: levels.dusk ?? 0,
        night: levels.night ?? 1,
        levels: {
          day: levels.day ?? 0,
          dusk: levels.dusk ?? 0,
          night: levels.night ?? 1,
        },
      };
      ctx.emissives.push(entry);
      return entry;
    },

    labels: [],
    addLabel({ id, text, position }) {
      let pos;
      if (position && position.isVector3) {
        pos = position.clone();
      } else if (Array.isArray(position)) {
        pos = new THREE.Vector3(position[0] || 0, position[1] || 0, position[2] || 0);
      } else if (position && typeof position === 'object') {
        pos = new THREE.Vector3(position.x || 0, position.y || 0, position.z || 0);
      } else {
        pos = new THREE.Vector3();
      }
      const label = { id, text, position: pos };
      ctx.labels.push(label);
      return label;
    },

    walls: {
      north: null,
      south: null,
      east: null,
      west: null,
    },
    ceiling: null,

    state,

    on(evt, fn) {
      if (typeof fn !== 'function') return () => {};
      if (!listeners.has(evt)) listeners.set(evt, new Set());
      listeners.get(evt).add(fn);
      return () => ctx.off(evt, fn);
    },

    off(evt, fn) {
      const set = listeners.get(evt);
      if (set) set.delete(fn);
    },

    emit(evt, data) {
      // Keep canonical state synced when state-bearing events fire
      if (evt === 'mood' && typeof data === 'string') {
        ctx.state.mood = data;
      } else if (evt === 'wallScheme' && typeof data === 'string') {
        ctx.state.wallScheme = data;
      } else if (evt === 'blindMount' && (data === 'flush' || data === 'inset')) {
        ctx.state.blindMount = data;
      } else if (evt === 'blindDrop') {
        const dropVal = typeof data === 'number' ? data : (data && typeof data.drop === 'number' ? data.drop : null);
        if (dropVal !== null && Number.isFinite(dropVal)) {
          const clamped = Math.max(0, Math.min(1, dropVal));
          ctx.state.blindDrop = clamped;
          if (typeof data === 'number') {
            data = clamped;
          } else {
            data = { ...data, drop: clamped };
          }
        }
      } else if (evt === 'blindTilt' && typeof data === 'number') {
        ctx.state.blindTilt = data;
      } else if (evt === 'doorAngle') {
        const angVal = typeof data === 'number' ? data : (data && typeof data.angle === 'number' ? data.angle : null);
        if (angVal !== null && Number.isFinite(angVal)) {
          const clamped = Math.max(0, Math.min(85, angVal));
          ctx.state.doorAngle = clamped;
          data = clamped;
        }
      } else if (evt === 'gamingMode') {
        const norm = data === 'hidden' ? 'window' : (data === 'gaming' ? 'sofa' : data);
        if (norm === 'window' || norm === 'bed' || norm === 'sofa') {
          ctx.state.gamingMode = norm;
          data = norm;
        }
      } else if (evt === 'lampToggle' && data && typeof data.id === 'string') {
        if (data.id in ctx.state.lamps) {
          ctx.state.lamps[data.id] = Boolean(data.on);
        }
      } else if (evt === 'lightIntensity' && typeof data === 'number') {
        ctx.state.lightIntensity = data;
      } else if (evt === 'quality' && typeof data === 'string') {
        ctx.quality = data;
      } else if (evt === 'showCeiling' && typeof data === 'boolean') {
        ctx.state.showCeiling = data;
      } else if (evt === 'showLabels' && typeof data === 'boolean') {
        ctx.state.showLabels = data;
      } else if (evt === 'mode' && typeof data === 'string') {
        ctx.state.mode = data;
      } else if (evt === 'view' && typeof data === 'string') {
        ctx.state.view = data;
      }

      const set = listeners.get(evt);
      if (!set) return;
      for (const fn of Array.from(set)) {
        try {
          fn(data);
        } catch (err) {
          console.error(`[ctx.emit:${evt}] listener error:`, err);
          if (reportError) reportError(`event:${evt}`, err);
        }
      }
    },

    onFrame(fn) {
      if (typeof fn !== 'function') return () => {};
      frameCallbacks.add(fn);
      return () => frameCallbacks.delete(fn);
    },

    _runFrameCallbacks(dt, elapsed) {
      for (const fn of Array.from(frameCallbacks)) {
        try {
          fn(dt, elapsed);
        } catch (err) {
          console.error('[ctx.onFrame] callback error:', err);
          if (reportError) reportError('frame', err);
          frameCallbacks.delete(fn);
        }
      }
    },

    requestEnvUpdate() {
      if (envUpdateQueued) return;
      envUpdateQueued = true;
      queueMicrotask(() => {
        envUpdateQueued = false;
        ctx.emit('envUpdate');
      });
    },

    reportError: reportError || ((source, err) => console.error(`[${source}]`, err)),
  };

  return ctx;
}
