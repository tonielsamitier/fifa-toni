// ---------------------------------------------------------------------------
//  Keyboard and on-screen input, merged into one set of actions.
//  Keyboard (optional): arrows/WASD move, 1 pass (or Space), 2 switch player
//  and centre (or L/Tab), 0 shoot with hold-to-charge (or J, K cross),
//  P or Esc pause. The digits work from the top row and from the numeric
//  keypad, so a laptop without a numpad and a full keyboard behave the same.
//  On screen, always visible on phone and on PC: a big round stick bottom-left
//  and three round buttons bottom-right - PASAR, CAMBIAR, CHUTAR (hold to
//  charge). Both work with touch events and with the mouse.
// ---------------------------------------------------------------------------

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  // the three number keys, from the top row and from the numeric keypad:
  // 1 passes, 2 switches player (and centres), 0 shoots (hold = power)
  Digit1: 'pass', Numpad1: 'pass',
  Digit2: 'switch', Numpad2: 'switch',
  Digit0: 'shoot', Numpad0: 'shoot',
  Space: 'pass',
  KeyK: 'cross',
  KeyJ: 'shoot',
  KeyL: 'switch', Tab: 'switch',
  KeyP: 'pause', Escape: 'pause',
  Enter: 'confirm'
};

// Every key belongs to the field while the person is typing in one: inside the
// coach's name box (or any search box later) W, A, S, D, J, K, L, P and the
// space bar must type like any other letter. They are game controls only when
// nothing is being typed into.
function escribiendo(e) {
  const t = e && e.target;
  if (!t || !t.tagName) return false;
  const tag = String(t.tagName).toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return t.isContentEditable === true;
}

export class Input {
  constructor() {
    this.down = new Set();        // actions currently held
    this.pressed = new Set();     // actions that went down this frame
    this.released = new Set();    // actions that came up this frame
    this.touchAxis = { x: 0, y: 0 };
    this.usingTouch = false;
    this.touchAvailable = false;
    this._stickId = null;
    this._stickCentre = { x: 0, y: 0 };
    this.resetStick = null;       // set when the stick is wired up
    this.onAnyInput = null;       // used to unlock audio
  }

  attach(root = document) {
    window.addEventListener('keydown', (e) => {
      if (escribiendo(e)) return;      // typing a name: the keys are text
      const a = KEYMAP[e.code];
      if (!a) return;
      if (e.repeat) { e.preventDefault(); return; }
      e.preventDefault();
      this._trigger(a);
    });
    window.addEventListener('keyup', (e) => {
      if (escribiendo(e)) return;      // same on the way up, so no action sticks
      const a = KEYMAP[e.code];
      if (!a) return;
      e.preventDefault();
      this._release(a);
    });
    window.addEventListener('blur', () => {
      // never leave a key or a button stuck down when the window loses focus
      for (const a of Array.from(this.down)) this._release(a);
      if (this.resetStick) this.resetStick();
      document.querySelectorAll('#pad .action.held').forEach((el) => el.classList.remove('held'));
    });

    this.touchAvailable = ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0;
    if (this.touchAvailable) document.body.classList.add('touch');

    // first real gesture anywhere unlocks the audio context
    const wake = () => { if (this.onAnyInput) this.onAnyInput(); };
    window.addEventListener('pointerdown', wake, { once: false });
    window.addEventListener('keydown', wake, { once: false });

    this._blockZoomAndScroll();
    this._attachPad();
  }

  // A finger tapping a button must never zoom the page or drag it up and down.
  _blockZoomAndScroll() {
    const stop = (e) => { if (e.cancelable) e.preventDefault(); };
    // iOS Safari pinch
    document.addEventListener('gesturestart', stop, { passive: false });
    document.addEventListener('gesturechange', stop, { passive: false });
    document.addEventListener('gestureend', stop, { passive: false });
    const pad = document.getElementById('pad');
    if (!pad) return;
    // the whole controls area swallows scrolls and long-press menus, even in the
    // gaps between the buttons
    pad.addEventListener('touchmove', stop, { passive: false });
    pad.addEventListener('contextmenu', stop);
    pad.addEventListener('dragstart', stop);
    pad.addEventListener('dblclick', stop, { passive: false });
  }

  _trigger(a) {
    if (!this.down.has(a)) this.pressed.add(a);
    this.down.add(a);
    if (this.onAnyInput) this.onAnyInput();
  }

  _release(a) {
    if (this.down.has(a)) this.released.add(a);
    this.down.delete(a);
  }

  _attachPad() {
    const stick = document.getElementById('stick');
    const knob = document.getElementById('knob');

    if (stick && knob) {
      // how far the knob may travel: measured from the stick's own size, so it
      // stays comfortable on a small phone and on a desktop window
      let radius = 52;
      const measure = () => {
        const r = stick.getBoundingClientRect();
        const knobW = knob.offsetWidth || r.width * 0.4;
        radius = Math.max(30, Math.min(r.width, r.height) / 2 - knobW / 2);
      };

      const place = (clientX, clientY) => {
        let dx = clientX - this._stickCentre.x;
        let dy = clientY - this._stickCentre.y;
        const len = Math.hypot(dx, dy) || 1;
        const cl = Math.min(len, radius);
        dx = (dx / len) * cl;
        dy = (dy / len) * cl;
        knob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
        // full 360 degrees, any direction, dead zone at the very centre
        this.touchAxis.x = dx / radius;
        this.touchAxis.y = dy / radius;
      };

      const begin = (clientX, clientY) => {
        measure();
        const r = stick.getBoundingClientRect();
        this._stickCentre.x = r.left + r.width / 2;
        this._stickCentre.y = r.top + r.height / 2;
        this.usingTouch = true;
        this.down.add('touchstick');
        place(clientX, clientY);
      };

      const finish = () => {
        this._stickId = null;
        this.touchAxis.x = 0;
        this.touchAxis.y = 0;
        knob.style.transform = 'translate(0px, 0px)';
        this.down.delete('touchstick');
      };
      this.resetStick = finish;

      // ---- a finger
      stick.addEventListener('touchstart', (e) => {
        const t = e.changedTouches[0];
        if (!t) return;
        this._stickId = t.identifier;
        begin(t.clientX, t.clientY);
        e.preventDefault();
      }, { passive: false });

      stick.addEventListener('touchmove', (e) => {
        if (this._stickId === null) return;
        const t = Array.from(e.changedTouches).find((x) => x.identifier === this._stickId);
        if (!t) return;
        place(t.clientX, t.clientY);
        e.preventDefault();
      }, { passive: false });

      const touchEnd = (e) => {
        if (this._stickId === null) return;
        if (e.changedTouches) {
          const mine = Array.from(e.changedTouches).some((x) => x.identifier === this._stickId);
          if (!mine) return;            // another finger came up, keep steering
        }
        finish();
        if (e.cancelable) e.preventDefault();
      };
      stick.addEventListener('touchend', touchEnd);
      stick.addEventListener('touchcancel', touchEnd);

      // ---- the mouse (and a pen), so the stick also works on a PC
      stick.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch') return;   // touch is handled above
        this._stickId = 'mouse';
        if (stick.setPointerCapture) {
          try { stick.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
        }
        e.preventDefault();
        begin(e.clientX, e.clientY);
      });
      stick.addEventListener('pointermove', (e) => {
        if (this._stickId !== 'mouse' || e.pointerType === 'touch') return;
        place(e.clientX, e.clientY);
      });
      const pointerEnd = () => { if (this._stickId === 'mouse') finish(); };
      window.addEventListener('pointerup', pointerEnd);
      window.addEventListener('pointercancel', pointerEnd);
    }

    // ---- the three round buttons. Holding one is a hold: CHUTAR charges the
    // shot while it stays down, and the shot leaves when the finger or the
    // mouse button comes up, just like holding J.
    document.querySelectorAll('#pad [data-action]').forEach((el) => {
      const action = el.dataset.action;
      const press = (e) => {
        if (e && e.cancelable) e.preventDefault();
        this.usingTouch = true;
        el.classList.add('held');
        if (e && e.pointerId !== undefined && el.setPointerCapture && e.pointerType !== 'touch') {
          try { el.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
        }
        this._trigger(action);
      };
      const release = (e) => {
        if (e && e.cancelable) e.preventDefault();
        el.classList.remove('held');
        this._release(action);
      };

      el.addEventListener('touchstart', press, { passive: false });
      el.addEventListener('touchend', release);
      el.addEventListener('touchcancel', release);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
      el.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') press(e); });
      // the mouse can let go anywhere: release on the window, not just on the button
      window.addEventListener('pointerup', (e) => {
        if (e.pointerType === 'touch') return;
        if (this.down.has(action)) { el.classList.remove('held'); this._release(action); }
      });
      el.addEventListener('pointercancel', release);
    });
  }

  isDown(a) { return this.down.has(a); }
  justPressed(a) { return this.pressed.has(a); }
  justReleased(a) { return this.released.has(a); }

  // Driving the game from a script (the self-test) goes through the very same
  // actions a key or a finger produces.
  simulateDown(a) { this._trigger(a); }
  simulateUp(a) { this._release(a); }
  simulateMove(x, y) { this.touchAxis.x = x; this.touchAxis.y = y; }

  // Combined movement direction, length <= 1.
  move() {
    let x = 0, y = 0;
    if (this.down.has('left')) x -= 1;
    if (this.down.has('right')) x += 1;
    if (this.down.has('up')) y -= 1;
    if (this.down.has('down')) y += 1;
    if (this.touchAxis.x || this.touchAxis.y) {
      x = this.touchAxis.x;
      y = this.touchAxis.y;
    }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  }

  aim() {
    // direction used for penalties: joystick or arrows, defaults to "no aim"
    const m = this.move();
    return m;
  }

  endFrame() {
    this.pressed.clear();
    this.released.clear();
  }

  releaseAll() {
    this.down.clear();
    this.pressed.clear();
    this.released.clear();
    this.touchAxis.x = 0;
    this.touchAxis.y = 0;
    if (this.resetStick) this.resetStick();
  }
}
