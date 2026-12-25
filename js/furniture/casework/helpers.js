// 木作共享几何与合批工具：RoundedBox 倒角、真实米制 UV、按材质合并控制 draw call

import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 确定性伪随机数（保证每次刷新书本/杂货排布一致）
export function createRNG(seed = 20260402) {
  let s = seed >>> 0;
  return function next() {
    s += 0x6D2B79F5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 兜底盒投影 UV（若 ctx.uv 尚未注入时使用，单位：米）
function fallbackBoxUV(geometry, { grain = 'y', scale = 1 } = {}) {
  const pos = geometry.attributes.position;
  if (!pos) return geometry;
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  const norm = geometry.attributes.normal;
  const count = pos.count;
  const uvs = new Float32Array(count * 2);

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));

    let u = 0;
    let v = 0;
    if (nx >= ny && nx >= nz) {
      // X 面：yz 平面
      if (grain === 'y') { u = y; v = z; }
      else { u = z; v = y; }
    } else if (ny >= nx && ny >= nz) {
      // Y 面：xz 平面
      if (grain === 'z') { u = z; v = x; }
      else { u = x; v = z; }
    } else {
      // Z 面：xy 平面
      if (grain === 'y') { u = y; v = x; }
      else { u = x; v = y; }
    }
    uvs[i * 2] = u * scale;
    uvs[i * 2 + 1] = v * scale;
  }

  geometry.setAttribute('uv', new pos.constructor(uvs, 2));
  return geometry;
}

export function applyBoxUV(ctx, geometry, opts = {}) {
  if (ctx && typeof ctx.uv === 'function') {
    ctx.uv(geometry, opts);
  } else {
    fallbackBoxUV(geometry, opts);
  }
  return geometry;
}

// 构造倒角方盒（3–8mm 倒角，自动针对极薄构件做安全钳位防止自交）
export function createRoundedBox(w, h, d, radius = 0.005, segments = 2) {
  const minDim = Math.min(w, h, d);
  const safeR = Math.max(0.0008, Math.min(radius, minDim * 0.44));
  return new RoundedBoxGeometry(w, h, d, segments, safeR);
}

// 统一几何属性以便 mergeGeometries 安全合并
function normalizeGeometry(THREE, geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!g.attributes.normal) g.computeVertexNormals();

  const count = g.attributes.position.count;
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }

  // 只保留 position / normal / uv 三个标准属性，避免合并失败
  for (const attrName of Object.keys(g.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
      g.deleteAttribute(attrName);
    }
  }
  g.clearGroups();
  return g;
}

function hashOffset(x, y, z) {
  const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return h - Math.floor(h);
}

function inferGrain(w, h, d) {
  if (w >= h && w >= d) return 'x';
  if (h >= d) return 'y';
  return 'z';
}

// 不投射实心阴影的透明材质列表（玻璃罩、亚克力盒）
const NO_CAST_SHADOW_KEYS = new Set(['glass_clear']);

// 按材质桶收集静态几何体并在 commit 时合并，大幅压缩 draw call
export class GeometryBatcher {
  constructor(ctx, { segments = 2 } = {}) {
    this.ctx = ctx;
    this.THREE = ctx.THREE;
    this.defaultSegments = ctx.quality === 'low' ? 1 : segments;
    this.buckets = new Map();
    this._mat4 = new this.THREE.Matrix4();
    this._pos = new this.THREE.Vector3();
    this._quat = new this.THREE.Quaternion();
    this._euler = new this.THREE.Euler();
    this._scale = new this.THREE.Vector3();
  }

  _push(matKey, geo) {
    if (!this.buckets.has(matKey)) this.buckets.set(matKey, []);
    this.buckets.get(matKey).push(geo);
  }

  addGeo(matKey, rawGeo, opts = {}) {
    const THREE = this.THREE;
    const {
      pos = [0, 0, 0],
      rot = [0, 0, 0],
      scale = [1, 1, 1],
      matrix = null,
      grain = 'y',
      uvScale = 1,
      skipUV = false,
      uvOffset = true,
    } = opts;

    const geo = normalizeGeometry(THREE, rawGeo);
    rawGeo.dispose();

    // 先应用缩放使几何体处于真实米制尺寸，再投射 UV
    if (scale[0] !== 1 || scale[1] !== 1 || scale[2] !== 1) {
      geo.scale(scale[0], scale[1], scale[2]);
    }

    if (!skipUV) {
      const offset = uvOffset
        ? [
            hashOffset(pos[0] + 0.13, pos[1] + 0.29, pos[2] + 0.47) * 0.85,
            hashOffset(pos[2] + 0.71, pos[0] + 0.37, pos[1] + 0.19) * 0.85,
          ]
        : [0, 0];
      applyBoxUV(this.ctx, geo, { grain, scale: uvScale, offset });
    }

    if (matrix) {
      geo.applyMatrix4(matrix);
    } else {
      this._pos.set(pos[0], pos[1], pos[2]);
      this._euler.set(rot[0], rot[1], rot[2]);
      this._quat.setFromEuler(this._euler);
      this._scale.set(1, 1, 1);
      this._mat4.compose(this._pos, this._quat, this._scale);
      geo.applyMatrix4(this._mat4);
    }

    this._push(matKey, geo);
    return this;
  }

  // 倒角方盒（3-8mm 倒角），默认按最长边自动推断木纹方向；小于 4cm 的微件自动降细分省面数
  addBox(matKey, w, h, d, opts = {}) {
    const radius = opts.radius !== undefined ? opts.radius : 0.0045;
    const autoSegs = Math.max(w, h, d) < 0.045 ? 1 : this.defaultSegments;
    const segments = opts.segments !== undefined ? opts.segments : autoSegs;
    const grain = opts.grain || inferGrain(w, h, d);
    const geo = createRoundedBox(w, h, d, radius, segments);
    return this.addGeo(matKey, geo, { ...opts, grain });
  }

  // 圆柱 / 圆台（收分腿、旋钮、镜头、挂衣杆等）
  addCylinder(matKey, rt, rb, h, radialSegs = 16, opts = {}) {
    const segs = this.ctx.quality === 'low' ? Math.max(8, Math.floor(radialSegs * 0.65)) : radialSegs;
    const geo = new this.THREE.CylinderGeometry(rt, rb, h, segs, 1, !!opts.openEnded);
    return this.addGeo(matKey, geo, { grain: 'y', ...opts });
  }

  // 球体 / 椭球（玻璃罩顶部、手办圆体、灯珠等）
  addSphere(matKey, r, wSegs = 18, hSegs = 12, opts = {}) {
    const ws = this.ctx.quality === 'low' ? Math.max(10, Math.floor(wSegs * 0.65)) : wSegs;
    const hs = this.ctx.quality === 'low' ? Math.max(8, Math.floor(hSegs * 0.65)) : hSegs;
    const geo = new this.THREE.SphereGeometry(
      r,
      ws,
      hs,
      opts.phiStart ?? 0,
      opts.phiLength ?? Math.PI * 2,
      opts.thetaStart ?? 0,
      opts.thetaLength ?? Math.PI
    );
    return this.addGeo(matKey, geo, { grain: 'y', ...opts });
  }

  // 圆环（拉手外圈、万年历磁环、耳机垫圈等）
  addTorus(matKey, r, tube, rSegs = 10, tSegs = 20, opts = {}) {
    const geo = new this.THREE.TorusGeometry(r, tube, rSegs, tSegs, opts.arc ?? Math.PI * 2);
    return this.addGeo(matKey, geo, { grain: 'x', ...opts });
  }

  // 弯管（镀铬扶手椅弯曲管架、挂钩等）
  addTube(matKey, points, radius, tubularSegs = 24, radialSegs = 10, opts = {}) {
    const THREE = this.THREE;
    const vecs = points.map((p) => (p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2])));
    const curve = new THREE.CatmullRomCurve3(vecs, !!opts.closed, 'catmullrom', opts.tension ?? 0.25);
    const geo = new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, !!opts.closed);
    return this.addGeo(matKey, geo, { grain: 'y', ...opts });
  }

  // 门框 / 画框四边组合（faceAxis = 'x' 表示框面法线朝 X；'z' 表示朝 Z）
  addFrame(matKey, width, height, depth, border, opts = {}) {
    const {
      pos = [0, 0, 0],
      faceAxis = 'x',
      radius = 0.003,
      innerBorder = border,
    } = opts;
    const [cx, cy, cz] = pos;
    const bH = innerBorder;
    const innerH = Math.max(0.01, height - border * 2);

    if (faceAxis === 'x') {
      // 宽沿 Z，厚沿 X，高沿 Y
      this.addBox(matKey, depth, border, width, {
        pos: [cx, cy + height / 2 - border / 2, cz],
        grain: 'z',
        radius,
      });
      this.addBox(matKey, depth, border, width, {
        pos: [cx, cy - height / 2 + border / 2, cz],
        grain: 'z',
        radius,
      });
      this.addBox(matKey, depth, innerH, bH, {
        pos: [cx, cy, cz - width / 2 + bH / 2],
        grain: 'y',
        radius,
      });
      this.addBox(matKey, depth, innerH, bH, {
        pos: [cx, cy, cz + width / 2 - bH / 2],
        grain: 'y',
        radius,
      });
    } else {
      // 宽沿 X，厚沿 Z，高沿 Y
      this.addBox(matKey, width, border, depth, {
        pos: [cx, cy + height / 2 - border / 2, cz],
        grain: 'x',
        radius,
      });
      this.addBox(matKey, width, border, depth, {
        pos: [cx, cy - height / 2 + border / 2, cz],
        grain: 'x',
        radius,
      });
      this.addBox(matKey, bH, innerH, depth, {
        pos: [cx - width / 2 + bH / 2, cy, cz],
        grain: 'y',
        radius,
      });
      this.addBox(matKey, bH, innerH, depth, {
        pos: [cx + width / 2 - bH / 2, cy, cz],
        grain: 'y',
        radius,
      });
    }
    return this;
  }

  // 合并所有材质桶并添加到目标 Group
  commit(parentGroup, namePrefix = 'casework') {
    const THREE = this.THREE;
    const meshes = [];
    for (const [matKey, geos] of this.buckets.entries()) {
      if (!geos.length) continue;
      const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (geos.length > 1) {
        for (const g of geos) g.dispose();
      }
      if (!merged) {
        console.warn(`[casework] mergeGeometries failed for material "${matKey}"`);
        continue;
      }
      const mesh = new THREE.Mesh(merged, this.ctx.mat(matKey));
      mesh.name = `${namePrefix}_${matKey}`;
      if (typeof this.ctx.shadow === 'function') {
        this.ctx.shadow(mesh);
      } else {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
      if (NO_CAST_SHADOW_KEYS.has(matKey)) {
        mesh.castShadow = false;
      }
      parentGroup.add(mesh);
      meshes.push(mesh);
    }
    this.buckets.clear();
    return meshes;
  }
}

// 克隆一个可独立发光的材质（避免修改共享材质的 emissive 影响其他物体）
export function cloneEmissiveMat(ctx, baseMatKey, colorHex, initialIntensity = 0.0) {
  const base = ctx.mat(baseMatKey);
  const mat = base.clone();
  if (mat.emissive) {
    mat.emissive.setHex(colorHex);
    mat.emissiveIntensity = initialIntensity;
  }
  return mat;
}
