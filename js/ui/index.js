/**
 * UI 主入口 (V2)：导出 createUI(ctx) -> { update(dt), setProgress, flyTo, setMode, setView }
 * 同时重导出加载页 setProgress(p, text) 供 core 调用。
 */

import { setProgress } from './loader.js';
import { createControls } from './controls.js';
import { createFloorplan } from './floorplan.js';
import { createLabels } from './labels.js';
import { createPanel } from './panel.js';

export { setProgress };

export function createUI(ctx) {
  const appEl = document.getElementById('app') || document.body;

  const old = document.getElementById('ui-root');
  if (old && old.parentNode) old.parentNode.removeChild(old);

  const uiRoot = document.createElement('div');
  uiRoot.id = 'ui-root';
  uiRoot.className = 'ui-root';
  appEl.appendChild(uiRoot);

  const toastEl = document.createElement('div');
  toastEl.className = 'ui-toast';
  uiRoot.appendChild(toastEl);
  let toastTimer = 0;

  function showToast(msg, ms = 1900) {
    if (!msg) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, ms);
  }

  let panelApi = null;
  let floorplanApi = null;

  const controls = createControls(ctx, {
    uiRoot,
    onPresetChange: (presetId) => {
      if (panelApi) panelApi.setPresetHighlight(presetId);
    },
    onViewChange: () => {
      if (panelApi) panelApi.syncAllUI();
    },
    onToast: showToast,
  });

  floorplanApi = createFloorplan(ctx, {
    uiRoot,
    onSelectFurniture: (cameraId, labelName) => {
      if (panelApi) panelApi.setMode('3d');
      controls.flyTo(cameraId);
      if (labelName) showToast(`正在飞往：${labelName}`);
    },
  });

  const labels = createLabels(ctx, {
    uiRoot,
    onSelectLabel: (cameraId, labelText) => {
      controls.flyTo(cameraId);
      if (labelText) showToast(`聚焦：${labelText}`);
    },
  });

  panelApi = createPanel(ctx, {
    uiRoot,
    controls,
    floorplan: floorplanApi,
    showToast,
  });

  function update(dt) {
    controls.update(dt);
    labels.update();
    if (panelApi && panelApi.update) {
      panelApi.update(dt);
    }
  }

  return {
    update,
    setProgress,
    flyTo: (id, dur) => controls.flyTo(id, dur),
    setMode: (m) => panelApi.setMode(m),
    setView: (v) => controls.setView(v),
  };
}

export default { createUI, setProgress };
