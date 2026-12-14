import type { InputMode, InputSnapshot, PlayerInputFrame } from './types';

const GAMEPAD_DEADZONE = 0.24;

interface PadLatch {
  pickupDown: boolean;
  actionDown: boolean;
  secondaryDown: boolean;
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
    { pickupDown: false, actionDown: false, secondaryDown: false },
    { pickupDown: false, actionDown: false, secondaryDown: false },
  ];
  private readonly lastMode: [InputMode, InputMode] = ['keyboard', 'keyboard'];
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
      code === 'Enter'
    ) {
      // Prevent Enter/Space from accidentally clicking a focused HUD button (e.g. Mute!) during gameplay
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

  private readonly onBlur = (): void => {
    this.keysDown.clear();
    this.queuedPresses.clear();
  };

  attach(): void {
    if (this.attached || typeof window === 'undefined') return;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    this.attached = true;
  }

  detach(): void {
    if (!this.attached || typeof window === 'undefined') return;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.keysDown.clear();
    this.queuedPresses.clear();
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
      return {
        moveX: 0,
        moveY: 0,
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

    // D-Pad support (Standard Gamepad mapping: 12=Up, 13=Down, 14=Left, 15=Right)
    if (pad.buttons[14]?.pressed) moveX = -1;
    if (pad.buttons[15]?.pressed) moveX = 1;
    if (pad.buttons[12]?.pressed) moveY = -1;
    if (pad.buttons[13]?.pressed) moveY = 1;

    // Button 0 = A/Cross (Pickup/Serve), Button 2 = X/Square (Action 1), Button 3 = Y/Triangle (Action 2)
    const pickupNow = Boolean(pad.buttons[0]?.pressed);
    const actionNow = Boolean(pad.buttons[2]?.pressed);
    const secondaryNow = Boolean(pad.buttons[3]?.pressed);

    const pickupPressed = pickupNow && !latch.pickupDown;
    const actionPressed = actionNow && !latch.actionDown;
    const secondaryActionPressed = secondaryNow && !latch.secondaryDown;

    latch.pickupDown = pickupNow;
    latch.actionDown = actionNow;
    latch.secondaryDown = secondaryNow;

    const active =
      moveX !== 0 ||
      moveY !== 0 ||
      pickupPressed ||
      actionPressed ||
      secondaryActionPressed;

    return {
      moveX,
      moveY,
      pickupPressed,
      actionPressed,
      secondaryActionPressed,
      active,
    };
  }

  poll(): InputSnapshot {
    // Player 1 Keyboard: WASD + E/Space + Q + F
    const p1KeyX =
      (this.keysDown.has('KeyD') ? 1 : 0) - (this.keysDown.has('KeyA') ? 1 : 0);
    const p1KeyY =
      (this.keysDown.has('KeyS') ? 1 : 0) - (this.keysDown.has('KeyW') ? 1 : 0);
    const p1KeyPickup = this.consumeKeyPress('KeyE', 'Space');
    const p1KeyAction = this.consumeKeyPress('KeyQ');
    const p1KeySecondary = this.consumeKeyPress('KeyF');
    const p1KeyActive =
      p1KeyX !== 0 || p1KeyY !== 0 || p1KeyPickup || p1KeyAction || p1KeySecondary;

    // Player 2 Keyboard: Arrows + Enter/RightShift + Slash/RightCtrl + Period/Numpad0
    const p2KeyX =
      (this.keysDown.has('ArrowRight') ? 1 : 0) -
      (this.keysDown.has('ArrowLeft') ? 1 : 0);
    const p2KeyY =
      (this.keysDown.has('ArrowDown') ? 1 : 0) -
      (this.keysDown.has('ArrowUp') ? 1 : 0);
    const p2KeyPickup = this.consumeKeyPress('Enter', 'ShiftRight');
    const p2KeyAction = this.consumeKeyPress('Slash', 'ControlRight');
    const p2KeySecondary = this.consumeKeyPress('Period', 'Numpad0');
    const p2KeyActive =
      p2KeyX !== 0 || p2KeyY !== 0 || p2KeyPickup || p2KeyAction || p2KeySecondary;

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
        pickupPressed: p1KeyPickup || p1Pad.pickupPressed,
        actionPressed: p1KeyAction || p1Pad.actionPressed,
        secondaryActionPressed: p1KeySecondary || p1Pad.secondaryActionPressed,
        inputMode: this.lastMode[0],
      },
      p2: {
        moveX: p2KeyX !== 0 ? p2KeyX : p2Pad.moveX,
        moveY: p2KeyY !== 0 ? p2KeyY : p2Pad.moveY,
        pickupPressed: p2KeyPickup || p2Pad.pickupPressed,
        actionPressed: p2KeyAction || p2Pad.actionPressed,
        secondaryActionPressed: p2KeySecondary || p2Pad.secondaryActionPressed,
        inputMode: this.lastMode[1],
      },
      connectedGamepads,
    };
  }
}
