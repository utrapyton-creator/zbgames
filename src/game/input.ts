import type { InputState } from './types';

export function createInputState(): InputState {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    moveX: 0,
    moveY: 0,
    mouseScreenX: window.innerWidth * 0.5 + 140,
    mouseScreenY: window.innerHeight * 0.5,
    firing: false,
    justPressedFire: false,
  };
}

export class InputController {
  public state: InputState;
  private onKeyAction: (code: string) => void;
  private onFirstGesture: () => void;
  private onWheelStep: ((dir: number) => void) | null = null;
  private targetEl: HTMLElement | null = null;
  private activeTouch = false;

  constructor(
    onKeyAction: (code: string) => void,
    onFirstGesture: () => void,
    onWheelStep?: (dir: number) => void
  ) {
    this.state = createInputState();
    this.onKeyAction = onKeyAction;
    this.onFirstGesture = onFirstGesture;
    this.onWheelStep = onWheelStep ?? null;
  }

  public attach(el: HTMLElement): void {
    this.targetEl = el;
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    el.addEventListener('mousemove', this.handleMouseMove);
    el.addEventListener('mousedown', this.handleMouseDown);
    el.addEventListener('wheel', this.handleWheel, { passive: false });
    window.addEventListener('mouseup', this.handleMouseUp);
    el.addEventListener('contextmenu', this.handleContextMenu);
  }

  public detach(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('mouseup', this.handleMouseUp);
    if (this.targetEl) {
      this.targetEl.removeEventListener('mousemove', this.handleMouseMove);
      this.targetEl.removeEventListener('mousedown', this.handleMouseDown);
      this.targetEl.removeEventListener('wheel', this.handleWheel);
      this.targetEl.removeEventListener('contextmenu', this.handleContextMenu);
      this.targetEl = null;
    }
  }

  public resetMovement(): void {
    this.state.up = false;
    this.state.down = false;
    this.state.left = false;
    this.state.right = false;
    this.state.moveX = 0;
    this.state.moveY = 0;
    this.state.firing = false;
    this.state.justPressedFire = false;
  }

  public setVirtualMove(x: number, y: number): void {
    this.activeTouch = Math.abs(x) > 0.01 || Math.abs(y) > 0.01;
    this.state.moveX = x;
    this.state.moveY = y;
  }

  public setVirtualFire(firing: boolean): void {
    if (firing && !this.state.firing) {
      this.state.justPressedFire = true;
    }
    this.state.firing = firing;
  }

  public getNormalizedMove(): { x: number; y: number } {
    if (this.activeTouch) {
      const len = Math.hypot(this.state.moveX, this.state.moveY);
      if (len > 1) {
        return { x: this.state.moveX / len, y: this.state.moveY / len };
      }
      return { x: this.state.moveX, y: this.state.moveY };
    }
    let x = 0;
    let y = 0;
    if (this.state.left) x -= 1;
    if (this.state.right) x += 1;
    if (this.state.up) y -= 1;
    if (this.state.down) y += 1;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    this.onFirstGesture();
    const code = e.code;

    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (code === 'KeyW' || code === 'ArrowUp') this.state.up = true;
    if (code === 'KeyS' || code === 'ArrowDown') this.state.down = true;
    if (code === 'KeyA' || code === 'ArrowLeft') this.state.left = true;
    if (code === 'KeyD' || code === 'ArrowRight') this.state.right = true;

    if (!e.repeat) {
      this.onKeyAction(code);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    if (code === 'KeyW' || code === 'ArrowUp') this.state.up = false;
    if (code === 'KeyS' || code === 'ArrowDown') this.state.down = false;
    if (code === 'KeyA' || code === 'ArrowLeft') this.state.left = false;
    if (code === 'KeyD' || code === 'ArrowRight') this.state.right = false;
  };

  private handleMouseMove = (e: MouseEvent): void => {
    const rect = this.targetEl?.getBoundingClientRect();
    if (!rect) return;
    this.state.mouseScreenX = e.clientX - rect.left;
    this.state.mouseScreenY = e.clientY - rect.top;
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0) return;
    this.onFirstGesture();
    this.state.firing = true;
    this.state.justPressedFire = true;
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button !== 0) return;
    this.state.firing = false;
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleWheel = (e: WheelEvent): void => {
    if (!this.onWheelStep || Math.abs(e.deltaY) < 4) return;
    e.preventDefault();
    this.onWheelStep(e.deltaY > 0 ? 1 : -1);
  };

  private handleBlur = (): void => {
    this.resetMovement();
  };
}
