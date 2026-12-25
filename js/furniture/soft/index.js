import * as THREE from 'three';
import { SOFT } from '../../config/soft.js';
import { buildBed } from './bed.js';
import { buildBlinds } from './blinds.js';
import { buildBayWindowSoft } from './baywindow.js';
import { buildRug } from './rug.js';
import { buildLamps } from './lamps.js';
import { buildPlants } from './plants.js';
import { buildDecor } from './decor.js';

/**
 * Builds all softgoods (bed + bedding, wooden Venetian blinds, bay window cushion &
 * decor, vintage rug, rattan pendant & mushroom night lamp, botanical plants, cork
 * photo wall & zakka accents), adds them to ctx.scene, sets shadow flags, and
 * registers colliders, anchors, emissives, and labels.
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

  group.add(bedGroup, blindsApi.group, bayGroup, rugGroup, lampsGroup, plantsGroup, decorGroup);

  // Enable cast & receive shadows across all softgoods meshes
  if (typeof ctx.shadow === 'function') {
    ctx.shadow(group);
  }

  // Respect explicit shadow overrides (e.g. emissive lamp shades/bulbs, rug floor contact, glass)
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

  // Ensure blinds slats & rails strictly cast shadows for sunlight stripe bands
  blindsApi.group.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  group.userData.blinds = blindsApi;
  group.userData.setTilt = blindsApi.setTilt;

  ctx.scene.add(group);
  return group;
}

export default buildSoft;
