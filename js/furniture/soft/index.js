import * as THREE from 'three';
import { SOFT } from '../../config/soft.js';
import { safeMerge } from './cloth.js';
import { buildBed } from './bed.js';
import { buildBlinds } from './blinds.js';
import { buildBayWindowSoft } from './baywindow.js';
import { buildRug } from './rug.js';
import { buildLamps } from './lamps.js';
import { buildPlants } from './plants.js';
import { buildDecor } from './decor.js';
import { buildWardrobeTop } from './wardrobeTop.js';
import { buildWestSoft } from './westSoft.js';

/**
 * Safely merges static non-instanced shadow-casting meshes that share the exact
 * same material reference into one batched mesh per material (cuts ~30 draw calls
 * with zero visual change and preserves dynamic blinds, emissives, glass, and rug).
 *
 * V3: also skips any object flagged `userData.skipMerge === true` (or any of its
 * descendants) as well as the dynamic gaming beanbag sofa and the custom-textured
 * bed-foot poster art, so their per-frame animation / unique CanvasTexture survive.
 */
function mergeStaticSharedMeshes(root, skipSet) {
  root.updateMatrixWorld(true);
  const buckets = new Map(); // material -> { cast, receive, meshes: [] }

  const SKIP_NAMES = new Set(['gaming_beanbag_sofa', 'bed_foot_poster_art']);

  const isInsideSkip = (obj) => {
    let cur = obj;
    while (cur && cur !== root) {
      if (skipSet.has(cur)) return true;
      if (cur.userData?.skipMerge === true) return true;
      if (cur.name && SKIP_NAMES.has(cur.name)) return true;
      cur = cur.parent;
    }
    return false;
  };

  root.traverse((obj) => {
    if (!obj.isMesh || obj.isInstancedMesh) return;
    if (isInsideSkip(obj)) return;
    if (obj.userData?.noCastShadow) return;
    if (obj.userData?.skipMerge === true) return;
    if (obj.name && SKIP_NAMES.has(obj.name)) return;
    // Keep vertex-colored book_cover meshes batched separately from non-color meshes
    const hasColor = Boolean(obj.geometry?.attributes?.color);
    const mat = obj.material;
    if (!mat || Array.isArray(mat)) return;

    const keyObj = { mat, hasColor, cast: obj.castShadow, receive: obj.receiveShadow };
    let bucketKey = `${mat.uuid}|${hasColor ? 1 : 0}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`;
    if (!buckets.has(bucketKey)) {
      buckets.set(bucketKey, { ...keyObj, meshes: [] });
    }
    buckets.get(bucketKey).meshes.push(obj);
  });

  const mergedGroup = new THREE.Group();
  mergedGroup.name = 'soft_static_merged';

  for (const [, bucket] of buckets) {
    if (bucket.meshes.length < 2) continue;

    const geos = [];
    for (const m of bucket.meshes) {
      const g = m.geometry.clone();
      g.applyMatrix4(m.matrixWorld);
      geos.push(g);
    }

    const mergedGeo = safeMerge(geos, bucket.hasColor);
    for (const g of geos) g.dispose();

    const mergedMesh = new THREE.Mesh(mergedGeo, bucket.mat);
    mergedMesh.name = `soft_merged_${bucket.mat.name || bucket.mat.uuid.slice(0, 6)}`;
    mergedMesh.castShadow = bucket.cast;
    mergedMesh.receiveShadow = bucket.receive;
    mergedGroup.add(mergedMesh);

    // Remove originals cleanly (keep their parent groups intact for anchors/labels)
    for (const m of bucket.meshes) {
      if (m.parent) m.parent.remove(m);
      m.geometry.dispose();
    }
  }

  if (mergedGroup.children.length > 0) {
    root.add(mergedGroup);
  }
}

/**
 * Builds all V3 softgoods (1.35m high-leg slatted bed + bedding, flush/inset animated
 * wooden Venetian blinds, bay window cushion & decor, vintage rug, rattan pendant &
 * mushroom night lamp, botanical plants, cork photo wall & zakka accents, East
 * wardrobe-top zakka stacking, West wall chest lamp / art / indigo tapestry / dried
 * flowers / succulent, and the dynamic gaming beanbag sofa), adds them to ctx.scene,
 * sets shadow flags, batches static same-material meshes, and registers colliders,
 * anchors, emissives, and labels.
 */
export function buildSoft(ctx) {
  const cfg = ctx.config?.soft || SOFT;

  const group = new THREE.Group();
  group.name = 'softgoods';

  const bedGroup = buildBed(ctx, cfg.bed);
  const blindsApi = buildBlinds(ctx, cfg.blinds);
  const bayGroup = buildBayWindowSoft(ctx, cfg.bayWindow);
  const rugGroup = buildRug(ctx, cfg.rug);
  const lampsGroup = buildLamps(ctx, cfg.pendant, cfg.nightLamp);
  const plantsGroup = buildPlants(ctx, cfg.plants);
  const decorGroup = buildDecor(ctx, cfg.corkBoard, cfg.decor);
  const wardrobeTopGroup = buildWardrobeTop(ctx, cfg.wardrobeTop || SOFT.wardrobeTop);
  const westSoftGroup = buildWestSoft(
    ctx,
    cfg.chestLamp || SOFT.chestLamp,
    cfg.westSoft || SOFT.westSoft
  );

  group.add(
    bedGroup,
    blindsApi.group,
    bayGroup,
    rugGroup,
    lampsGroup,
    plantsGroup,
    decorGroup,
    wardrobeTopGroup,
    westSoftGroup
  );

  // Enable cast & receive shadows across all softgoods meshes
  if (typeof ctx.shadow === 'function') {
    ctx.shadow(group);
  }

  // Respect explicit shadow overrides (emissive shades/bulbs, rug floor contact, glass)
  group.traverse((child) => {
    if (!child.isMesh) return;
    if (child.userData.noCastShadow) {
      child.castShadow = false;
    }
  });
  rugGroup.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = false;
      child.receiveShadow = true;
    }
  });

  // Ensure blinds slats & rails strictly cast shadows for crisp sunlight stripe bands
  blindsApi.group.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  // Batch static same-material meshes across softgoods (exclude animated blinds,
  // flat floor rug, the dynamic gaming beanbag sofa, and the custom-textured
  // bed-foot poster art — the latter two are also protected by skipMerge flags).
  mergeStaticSharedMeshes(group, new Set([blindsApi.group, rugGroup]));

  group.userData.blinds = blindsApi;
  group.userData.setTilt = blindsApi.setTilt;
  group.userData.setDrop = blindsApi.setDrop;
  group.userData.setMount = blindsApi.setMount;

  ctx.scene.add(group);
  return group;
}

export default buildSoft;
