export function createLoop(ctx) {
  let rafId = 0;
  let running = false;
  let lastTime = 0;
  let elapsed = 0;
  let lighting = null;
  let ui = null;
  let fallbackUpdate = null;
  let frameErrorReported = false;

  function tick(now) {
    if (!running) return;
    rafId = requestAnimationFrame(tick);

    const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.1) : 0.016;
    lastTime = now;
    elapsed += dt;

    try {
      if (ui && typeof ui.update === 'function') {
        ui.update(dt, elapsed);
      } else if (fallbackUpdate) {
        fallbackUpdate(dt, elapsed);
      }

      ctx._runFrameCallbacks(dt, elapsed);

      if (lighting && typeof lighting.update === 'function') {
        lighting.update(dt, elapsed);
      }

      if (lighting && typeof lighting.render === 'function') {
        lighting.render(dt);
      } else {
        ctx.renderer.render(ctx.scene, ctx.camera);
      }
    } catch (err) {
      if (!frameErrorReported) {
        frameErrorReported = true;
        console.error('[loop] render frame error:', err);
        ctx.reportError('render-loop', err);
      }
    }
  }

  return {
    setLighting(l) {
      lighting = l;
    },
    setUI(u) {
      ui = u;
    },
    setFallbackUpdate(fn) {
      fallbackUpdate = fn;
    },
    start() {
      if (running) return;
      running = true;
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
  };
}
