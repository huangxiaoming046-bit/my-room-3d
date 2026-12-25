/**
 * 简洁米白加载进度页（支持在 main.js 启动最早期独立调用）
 */

let loaderEl = null;
let fillEl = null;
let statusEl = null;
let pctEl = null;
let currentProgress = 0;
let finished = false;

function ensureLoaderDOM() {
  if (loaderEl) return loaderEl;
  loaderEl = document.getElementById('ui-loader');
  if (!loaderEl) {
    loaderEl = document.createElement('div');
    loaderEl.id = 'ui-loader';
    loaderEl.className = 'ui-loader';
    loaderEl.innerHTML = `
      <div class="ui-loader-card">
        <div class="ui-loader-stamp" aria-hidden="true">室</div>
        <h1 class="ui-loader-title">我的房间</h1>
        <p class="ui-loader-sub">日式古典 · 空间与光影鉴赏</p>
        <div class="ui-loader-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
          <div class="ui-loader-fill"></div>
        </div>
        <div class="ui-loader-meta">
          <span class="ui-loader-status">正在准备场景...</span>
          <span class="ui-loader-pct">0%</span>
        </div>
      </div>
    `;
    const host = document.getElementById('app') || document.body;
    host.appendChild(loaderEl);
  }
  fillEl = loaderEl.querySelector('.ui-loader-fill');
  statusEl = loaderEl.querySelector('.ui-loader-status');
  pctEl = loaderEl.querySelector('.ui-loader-pct');
  return loaderEl;
}

/**
 * 更新加载进度
 * @param {number} p 进度 0 ~ 1（也兼容 0 ~ 100）
 * @param {string} [text] 当前阶段文案
 */
export function setProgress(p, text) {
  if (finished && p < 1) return;
  ensureLoaderDOM();

  let norm = Number.isFinite(p) ? p : 0;
  if (norm > 1.001) norm = norm / 100;
  norm = Math.max(0, Math.min(1, norm));
  currentProgress = Math.max(currentProgress, norm);

  const pct = Math.round(currentProgress * 100);
  if (fillEl) {
    fillEl.style.width = `${pct}%`;
    const track = fillEl.parentElement;
    if (track) track.setAttribute('aria-valuenow', String(pct));
  }
  if (pctEl) pctEl.textContent = `${pct}%`;
  if (text && statusEl) statusEl.textContent = text;

  if (currentProgress >= 0.999 && !finished) {
    finished = true;
    setTimeout(() => {
      if (loaderEl) {
        loaderEl.classList.add('is-done');
        setTimeout(() => {
          if (loaderEl && loaderEl.parentNode) {
            loaderEl.parentNode.removeChild(loaderEl);
          }
        }, 620);
      }
    }, 180);
  }
}

export default { setProgress };
