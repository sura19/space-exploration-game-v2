// Keyboard and mouse for PERIHELION: WASD/arrows thrust, E scans and
// docks, Space fires the tractor pulse, click a point to fly there, P
// pauses, M mutes, R restarts, Enter/Space launches from the title screen.
export function createInput(canvas, hooks) {
  const keys = new Set();
  const state = { thrust: { x: 0, y: 0 }, scan: false, pulse: false };

  function keyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space') state.pulse = true;
    if (e.code === 'KeyM') hooks.toggleMute();
    if (e.code === 'KeyP' || e.code === 'Escape') hooks.togglePause();
    if (e.code === 'KeyR') hooks.restart();
    if (e.code === 'Enter' || e.code === 'Space') hooks.launch();
  }

  function keyUp(e) {
    keys.delete(e.code);
  }

  function mouseDown(e) {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 1280;
    const y = ((e.clientY - rect.top) / rect.height) * 720;
    hooks.flyTo(x, y);
  }

  function poll() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    state.thrust.x = x;
    state.thrust.y = y;
    state.scan = keys.has('KeyE');
    return state;
  }

  function consumePulse() {
    const p = state.pulse;
    state.pulse = false;
    return p;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('mousedown', mouseDown);
  return { poll, consumePulse };
}
