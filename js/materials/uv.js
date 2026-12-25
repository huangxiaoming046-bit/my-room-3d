/**
 * Box-projection UV generator in real-world meters.
 *
 * Projects each face (or triangle on non-indexed geometry such as RoundedBoxGeometry)
 * onto its dominant normal plane so that:
 *   - 1 UV unit = 1 meter when `scale = 1`
 *   - `u` always aligns with the wood/stripe/flute grain axis (`'x' | 'y' | 'z'`)
 *   - bevel triangles on non-indexed geometry share a single projection plane
 *     to avoid texture-wrap stretching across rounded edges.
 *
 * @param {import('three').BufferGeometry} geometry
 * @param {Object} [opts]
 * @param {'x'|'y'|'z'} [opts.grain='x'] - World/local axis that `u` aligns with.
 * @param {number|[number,number]} [opts.scale=1] - UV units per meter (number or [scaleU, scaleV]).
 * @param {[number,number]} [opts.offset] - Optional [offsetU, offsetV] in UV units (for per-plank variation).
 * @returns {import('three').BufferGeometry} The mutated geometry (chainable).
 */
export function boxUV(geometry, opts = {}) {
  if (!geometry || !geometry.attributes || !geometry.attributes.position) {
    return geometry;
  }

  const grainRaw = typeof opts.grain === 'string' ? opts.grain.toLowerCase() : 'x';
  const grain = grainRaw === 'y' || grainRaw === 'z' ? grainRaw : 'x';

  let scaleU = 1;
  let scaleV = 1;
  if (Array.isArray(opts.scale)) {
    scaleU = Number.isFinite(opts.scale[0]) ? opts.scale[0] : 1;
    scaleV = Number.isFinite(opts.scale[1]) ? opts.scale[1] : scaleU;
  } else if (Number.isFinite(opts.scale)) {
    scaleU = opts.scale;
    scaleV = opts.scale;
  }

  const offsetU = Array.isArray(opts.offset) && Number.isFinite(opts.offset[0])
    ? opts.offset[0]
    : (Number.isFinite(opts.offsetU) ? opts.offsetU : 0);
  const offsetV = Array.isArray(opts.offset) && Number.isFinite(opts.offset[1])
    ? opts.offset[1]
    : (Number.isFinite(opts.offsetV) ? opts.offsetV : 0);

  if (!geometry.attributes.normal && typeof geometry.computeVertexNormals === 'function') {
    geometry.computeVertexNormals();
  }

  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  const count = pos.count;
  const uvArray = new Float32Array(count * 2);

  function dominantAxis(nx, ny, nz) {
    const ax = Math.abs(nx);
    const ay = Math.abs(ny);
    const az = Math.abs(nz);
    if (ax >= ay && ax >= az) return 'x';
    if (ay >= ax && ay >= az) return 'y';
    return 'z';
  }

  function projectVertex(vi, dom) {
    const x = pos.getX(vi);
    const y = pos.getY(vi);
    const z = pos.getZ(vi);
    let u = 0;
    let v = 0;

    if (grain === 'x') {
      if (dom === 'y') {
        u = x;
        v = z;
      } else if (dom === 'z') {
        u = x;
        v = y;
      } else {
        // End-grain cap (dom === 'x'): span YZ plane
        u = z;
        v = y;
      }
    } else if (grain === 'y') {
      if (dom === 'x') {
        u = y;
        v = z;
      } else if (dom === 'z') {
        u = y;
        v = x;
      } else {
        // End-grain cap (dom === 'y'): span XZ plane
        u = x;
        v = z;
      }
    } else {
      // grain === 'z'
      if (dom === 'y') {
        u = z;
        v = x;
      } else if (dom === 'x') {
        u = z;
        v = y;
      } else {
        // End-grain cap (dom === 'z'): span XY plane
        u = x;
        v = y;
      }
    }

    uvArray[vi * 2] = u * scaleU + offsetU;
    uvArray[vi * 2 + 1] = v * scaleV + offsetV;
  }

  if (!geometry.index) {
    // Non-indexed geometry (e.g. RoundedBoxGeometry): project per triangle so
    // bevel triangles crossing a 45-degree normal boundary never stretch UVs.
    const triEnd = count - (count % 3);
    for (let i = 0; i < triEnd; i += 3) {
      let nx = 0;
      let ny = 0;
      let nz = 0;
      if (norm) {
        nx = norm.getX(i) + norm.getX(i + 1) + norm.getX(i + 2);
        ny = norm.getY(i) + norm.getY(i + 1) + norm.getY(i + 2);
        nz = norm.getZ(i) + norm.getZ(i + 1) + norm.getZ(i + 2);
      }
      if (nx * nx + ny * ny + nz * nz < 1e-12) {
        const ax = pos.getX(i + 1) - pos.getX(i);
        const ay = pos.getY(i + 1) - pos.getY(i);
        const az = pos.getZ(i + 1) - pos.getZ(i);
        const bx = pos.getX(i + 2) - pos.getX(i);
        const by = pos.getY(i + 2) - pos.getY(i);
        const bz = pos.getZ(i + 2) - pos.getZ(i);
        nx = ay * bz - az * by;
        ny = az * bx - ax * bz;
        nz = ax * by - ay * bx;
      }
      const dom = dominantAxis(nx, ny, nz);
      projectVertex(i, dom);
      projectVertex(i + 1, dom);
      projectVertex(i + 2, dom);
    }
    for (let i = triEnd; i < count; i++) {
      const dom = norm ? dominantAxis(norm.getX(i), norm.getY(i), norm.getZ(i)) : 'y';
      projectVertex(i, dom);
    }
  } else {
    // Indexed geometry (e.g. BoxGeometry, PlaneGeometry, CylinderGeometry)
    for (let i = 0; i < count; i++) {
      const dom = norm ? dominantAxis(norm.getX(i), norm.getY(i), norm.getZ(i)) : 'y';
      projectVertex(i, dom);
    }
  }

  const existingUv = geometry.attributes.uv;
  if (
    existingUv &&
    !existingUv.isInterleavedBufferAttribute &&
    existingUv.array instanceof Float32Array &&
    existingUv.array.length === uvArray.length
  ) {
    existingUv.array.set(uvArray);
    existingUv.needsUpdate = true;
  } else {
    const AttrCtor =
      (existingUv && !existingUv.isInterleavedBufferAttribute && existingUv.constructor) ||
      pos.constructor;
    if (typeof geometry.setAttribute === 'function' && typeof AttrCtor === 'function') {
      geometry.setAttribute('uv', new AttrCtor(uvArray, 2));
    }
  }

  return geometry;
}

export default boxUV;
