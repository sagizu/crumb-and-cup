import type { InputMode, InputSnapshot, PlayerId, PlayerInputFrame } from './types';

export type HapticPreset = 'pickup' | 'craft' | 'sweet_spot' | 'serve' | 'celebration';

interface HapticActuator {
  playEffect?: (
    type: string,
    params: {
      startDelay?: number;
      duration: number;
      weakMagnitude: number;
      strongMagnitude: number;
    },
  ) => Promise<string> | void;
}

const HAPTIC_PROFILES: Record<
  HapticPreset,
  { duration: number; weakMagnitude: number; strongMagnitude: number }
> = {
  pickup: { duration: 35, weakMagnitude: 0.14, strongMagnitude: 0.04 },
  craft: { duration: 72, weakMagnitude: 0.26, strongMagnitude: 0.12 },
  sweet_spot: { duration: 115, weakMagnitude: 0.52, strongMagnitude: 0.34 },
  serve: { duration: 92, weakMagnitude: 0.4, strongMagnitude: 0.2 },
  celebration: { duration: 175, weakMagnitude: 0.62, strongMagnitude: 0.44 },
};

const GAMEPAD_DEADZONE = 0.24;
const GAMEPAD_LOOK_DEADZONE = 0.18;

interface PadLatch {
  pickupDown: boolean;
  actionDown: boolean;
  secondaryDown: boolean;
  quickTurnDown: boolean;
}

function shapeStickAxis(raw: number, deadzone: number): number {
  const abs = Math.abs(raw);
  if (abs < deadzone) return 0;
  const norm = (abs - deadzone) / (1 - deadzone);
  return Math.sign(raw) * Math.pow(norm, 1.35);
}

/**
 * Unified 2-Player Local Co-op 3-Action input manager supporting:
 * - Shared Keyboard:
 *   - P1: WASD + E/Space (Pickup/Serve) + Q (Action 1) + F (Action 2)
 *   - P2: Arrows + Enter/RightShift (Pickup/Serve) + / or RightCtrl (Action 1) + . or Numpad0 (Action 2)
 * - 2 Controllers simultaneously via Browser Gamepad API:
 *   - Left Stick / D-Pad + A/Cross (Pickup/Serve) + X/Square (Action 1) + Y/Triangle (Action 2)
 */
export class InputManager {
  private readonly keysDown = new Set<string>();
  private readonly queuedPresses = new Set<string>();
  private readonly padLatches: [PadLatch, PadLatch] = [
    { pickupDown: false, actionDown: false, secondaryDown: false, quickTurnDown: false },
    { pickupDown: false, actionDown: false, secondaryDown: false, quickTurnDown: false },
  ];
  private readonly lastMode: [InputMode, InputMode] = ['keyboard', 'keyboard'];
  private mouseDeltaX = 0;
  private mouseDeltaY = 0;
  private mousePickupQueued = false;
  private mouseActionQueued = false;
  private attached = false;

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target;
    const inTextOrDialog =
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      (target instanceof HTMLElement && Boolean(target.closest('[role="dialog"]')));
    if (inTextOrDialog) {
      return;
    }

    const code = event.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space' ||
      code === 'Enter' ||
      code === 'Slash'
    ) {
      // Prevent Enter/Space from clicking focused HUD buttons and prevent Slash from opening Firefox Quick Find!
      event.preventDefault();
    }
    if (!this.keysDown.has(code)) {
      this.queuedPresses.add(code);
    }
    this.keysDown.add(code);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.keysDown.delete(event.code);
  };

  private readonly onMouseMove = (event: MouseEvent): void => {
    if (typeof document === 'undefined' || !document.pointerLockElement) return;
    // Clamp wild pointer-lock spikes on tab refocus
    const dx = Math.max(-140, Math.min(140, event.movementX));
    const dy = Math.max(-140, Math.min(140, event.movementY));
    this.mouseDeltaX += dx;
    this.mouseDeltaY += dy;
  };

  private readonly onMouseDown = (event: MouseEvent): void => {
    if (typeof document === 'undefined' || !document.pointerLockElement) return;
    if (event.button === 0) {
      this.mousePickupQueued = true;
    } else if (event.button === 2) {
      this.mouseActionQueued = true;
    }
  };

  private readonly onContextMenu = (event: MouseEvent): void => {
    if (typeof document !== 'undefined' && document.pointerLockElement) {
      event.preventDefault();
    }
  };

  private readonly onBlur = (): void => {
    this.keysDown.clear();
    this.queuedPresses.clear();
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.mousePickupQueued = false;
    this.mouseActionQueued = false;
  };

  attach(): void {
    if (this.attached || typeof window === 'undefined') return;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('blur', this.onBlur);
    this.attached = true;
  }

  detach(): void {
    if (!this.attached || typeof window === 'undefined') return;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('blur', this.onBlur);
    this.keysDown.clear();
    this.queuedPresses.clear();
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.mousePickupQueued = false;
    this.mouseActionQueued = false;
    this.attached = false;
  }

  private consumeKeyPress(...codes: string[]): boolean {
    let triggered = false;
    for (const code of codes) {
      if (this.queuedPresses.delete(code)) {
        triggered = true;
      }
    }
    return triggered;
  }

  private readGamepad(
    pad: Gamepad | null | undefined,
    latch: PadLatch,
  ): PlayerInputFrame & { active: boolean } {
    if (!pad || !pad.connected) {
      latch.pickupDown = false;
      latch.actionDown = false;
      latch.secondaryDown = false;
      latch.quickTurnDown = false;
      return {
        moveX: 0,
        moveY: 0,
        lookX: 0,
        lookY: 0,
        quickTurnPressed: false,
        pickupPressed: false,
        actionPressed: false,
        secondaryActionPressed: false,
        active: false,
      };
    }

    let moveX = pad.axes[0] ?? 0;
    let moveY = pad.axes[1] ?? 0;
    if (Math.hypot(moveX, moveY) < GAMEPAD_DEADZONE) {
      moveX = 0;
      moveY = 0;
    }

    // Right Stick (axes[2], axes[3]) for smooth First-Person 3D look!
    const lookX = shapeStickAxis(pad.axes[2] ?? 0, GAMEPAD_LOOK_DEADZONE);
    const lookY = shapeStickAxis(pad.axes[3] ?? 0, GAMEPAD_LOOK_DEADZONE);

    // D-Pad support (Standard Gamepad mapping: 12=Up, 13=Down, 14=Left, 15=Right)
    if (pad.buttons[14]?.pressed) moveX = -1;
    if (pad.buttons[15]?.pressed) moveX = 1;
    if (pad.buttons[12]?.pressed) moveY = -1;
    if (pad.buttons[13]?.pressed) moveY = 1;

    // Button 0 = A/Cross or Button 7 = RT (Pickup/Serve), Button 2 = X/Square (Action 1), Button 3 = Y/Triangle (Action 2)
    // Button 1 = B/Circle or LB/RB (4/5) = Smooth 180° Quick-Flip between Espresso Wall & Serving Window!
    const pickupNow = Boolean(pad.buttons[0]?.pressed || pad.buttons[7]?.pressed);
    const actionNow = Boolean(pad.buttons[2]?.pressed);
    const secondaryNow = Boolean(pad.buttons[3]?.pressed);
    const quickTurnNow = Boolean(
      pad.buttons[1]?.pressed || pad.buttons[4]?.pressed || pad.buttons[5]?.pressed,
    );

    const pickupPressed = pickupNow && !latch.pickupDown;
    const actionPressed = actionNow && !latch.actionDown;
    const secondaryActionPressed = secondaryNow && !latch.secondaryDown;
    const quickTurnPressed = quickTurnNow && !latch.quickTurnDown;

    latch.pickupDown = pickupNow;
    latch.actionDown = actionNow;
    latch.secondaryDown = secondaryNow;
    latch.quickTurnDown = quickTurnNow;

    const active =
      moveX !== 0 ||
      moveY !== 0 ||
      lookX !== 0 ||
      lookY !== 0 ||
      quickTurnPressed ||
      pickupPressed ||
      actionPressed ||
      secondaryActionPressed;

    return {
      moveX,
      moveY,
      lookX,
      lookY,
      quickTurnPressed,
      pickupPressed,
      actionPressed,
      secondaryActionPressed,
      active,
    };
  }

  poll(): InputSnapshot {
    // Player 1 Keyboard: WASD + Z/C (Look) + R (180° Flip) + E/Space + Q + F (+ optional Pointer Lock mouse)
    const p1KeyX =
      (this.keysDown.has('KeyD') ? 1 : 0) - (this.keysDown.has('KeyA') ? 1 : 0);
    const p1KeyY =
      (this.keysDown.has('KeyS') ? 1 : 0) - (this.keysDown.has('KeyW') ? 1 : 0);
    const p1KeyLookX =
      (this.keysDown.has('KeyC') ? 0.85 : 0) - (this.keysDown.has('KeyZ') ? 0.85 : 0);
    const p1KeyQuickTurn = this.consumeKeyPress('KeyR');
    const p1KeyPickup = this.consumeKeyPress('KeyE', 'Space') || this.mousePickupQueued;
    const p1KeyAction = this.consumeKeyPress('KeyQ') || this.mouseActionQueued;
    const p1KeySecondary = this.consumeKeyPress('KeyF');
    const p1MouseDx = this.mouseDeltaX;
    const p1MouseDy = this.mouseDeltaY;
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.mousePickupQueued = false;
    this.mouseActionQueued = false;
    const p1KeyActive =
      p1KeyX !== 0 ||
      p1KeyY !== 0 ||
      p1KeyLookX !== 0 ||
      p1KeyQuickTurn ||
      p1MouseDx !== 0 ||
      p1MouseDy !== 0 ||
      p1KeyPickup ||
      p1KeyAction ||
      p1KeySecondary;

    // Player 2 Keyboard: Arrows + [ / ] (Look) + Comma/Numpad1 (180° Flip) + Enter/RightShift + / + .
    const p2KeyX =
      (this.keysDown.has('ArrowRight') ? 1 : 0) -
      (this.keysDown.has('ArrowLeft') ? 1 : 0);
    const p2KeyY =
      (this.keysDown.has('ArrowDown') ? 1 : 0) -
      (this.keysDown.has('ArrowUp') ? 1 : 0);
    const p2KeyLookX =
      (this.keysDown.has('BracketRight') ? 0.85 : 0) -
      (this.keysDown.has('BracketLeft') ? 0.85 : 0);
    const p2KeyQuickTurn = this.consumeKeyPress('Comma', 'Numpad1');
    const p2KeyPickup = this.consumeKeyPress('Enter', 'ShiftRight');
    const p2KeyAction = this.consumeKeyPress('Slash', 'ControlRight');
    const p2KeySecondary = this.consumeKeyPress('Period', 'Numpad0');
    const p2KeyActive =
      p2KeyX !== 0 ||
      p2KeyY !== 0 ||
      p2KeyLookX !== 0 ||
      p2KeyQuickTurn ||
      p2KeyPickup ||
      p2KeyAction ||
      p2KeySecondary;

    // Browser Gamepad API
    let connectedGamepads = 0;
    let pad0: Gamepad | null = null;
    let pad1: Gamepad | null = null;

    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      const pads = navigator.getGamepads();
      const activePads: Gamepad[] = [];
      for (const pad of pads) {
        if (pad && pad.connected) {
          activePads.push(pad);
        }
      }
      connectedGamepads = activePads.length;
      pad0 = activePads[0] ?? null;
      pad1 = activePads[1] ?? null;
    }

    const p1Pad = this.readGamepad(pad0, this.padLatches[0]);
    const p2Pad = this.readGamepad(pad1, this.padLatches[1]);

    if (p1KeyActive) this.lastMode[0] = 'keyboard';
    else if (p1Pad.active) this.lastMode[0] = 'gamepad';

    if (p2KeyActive) this.lastMode[1] = 'keyboard';
    else if (p2Pad.active) this.lastMode[1] = 'gamepad';

    return {
      p1: {
        moveX: p1KeyX !== 0 ? p1KeyX : p1Pad.moveX,
        moveY: p1KeyY !== 0 ? p1KeyY : p1Pad.moveY,
        lookX: p1KeyLookX !== 0 ? p1KeyLookX : (p1Pad.lookX ?? 0),
        lookY: p1Pad.lookY ?? 0,
        mouseDeltaX: p1MouseDx,
        mouseDeltaY: p1MouseDy,
        quickTurnPressed: p1KeyQuickTurn || Boolean(p1Pad.quickTurnPressed),
        pickupPressed: p1KeyPickup || p1Pad.pickupPressed,
        actionPressed: p1KeyAction || p1Pad.actionPressed,
        secondaryActionPressed: p1KeySecondary || p1Pad.secondaryActionPressed,
        inputMode: this.lastMode[0],
      },
      p2: {
        moveX: p2KeyX !== 0 ? p2KeyX : p2Pad.moveX,
        moveY: p2KeyY !== 0 ? p2KeyY : p2Pad.moveY,
        lookX: p2KeyLookX !== 0 ? p2KeyLookX : (p2Pad.lookX ?? 0),
        lookY: p2Pad.lookY ?? 0,
        quickTurnPressed: p2KeyQuickTurn || Boolean(p2Pad.quickTurnPressed),
        pickupPressed: p2KeyPickup || p2Pad.pickupPressed,
        actionPressed: p2KeyAction || p2Pad.actionPressed,
        secondaryActionPressed: p2KeySecondary || p2Pad.secondaryActionPressed,
        inputMode: this.lastMode[1],
      },
      connectedGamepads,
    };
  }

  /**
   * Gentle, cozy per-player controller haptic feedback via the standard Gamepad Vibration API.
   * Gracefully no-ops on browsers or controllers that do not expose vibrationActuator.
   */
  triggerHaptic(target: PlayerId | 'both', preset: HapticPreset): void {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return;
    }
    const pads = navigator.getGamepads();
    const activePads: Gamepad[] = [];
    for (const pad of pads) {
      if (pad && pad.connected) {
        activePads.push(pad);
      }
    }
    if (activePads.length === 0) return;

    const indices = target === 'both' ? [0, 1] : [target === 1 ? 0 : 1];
    const profile = HAPTIC_PROFILES[preset];
    for (const idx of indices) {
      const pad = activePads[idx] as (Gamepad & { vibrationActuator?: HapticActuator }) | undefined;
      const actuator = pad?.vibrationActuator;
      if (actuator && typeof actuator.playEffect === 'function') {
        try {
          const res = actuator.playEffect('dual-rumble', {
            startDelay: 0,
            duration: profile.duration,
            weakMagnitude: profile.weakMagnitude,
            strongMagnitude: profile.strongMagnitude,
          });
          if (res && typeof (res as Promise<string>).catch === 'function') {
            void (res as Promise<string>).catch(() => {
              // Ignore browser gesture/focus rejection on vibrationActuator
            });
          }
        } catch {
          // Ignore unsupported haptic actuator implementations
        }
      }
    }
  }
}
