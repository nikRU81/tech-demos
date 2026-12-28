export type MoveAxes = {
  forward: number
  strafe: number
}

export type LookDelta = {
  dx: number
  dy: number
}

type Stick = {
  pointerId: number
  originX: number
  originY: number
  x: number
  y: number
}

export class InputController {
  readonly keys = new Set<string>()
  scripted: MoveAxes = { forward: 0, strafe: 0 }
  lookDx = 0
  lookDy = 0
  flashlightPressed = false
  interactPressed = false
  stickVisible = false
  stickX = 0
  stickY = 0
  stickOriginX = 0
  stickOriginY = 0

  private canvas: HTMLCanvasElement
  private draggingLook = false
  private lastLookX = 0
  private lastLookY = 0
  private stick: Stick | null = null
  private lookPointer: number | null = null
  private locked = false

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    canvas.addEventListener('pointerdown', this.onPointerDown)
    canvas.addEventListener('pointermove', this.onPointerMove)
    canvas.addEventListener('pointerup', this.onPointerUp)
    canvas.addEventListener('pointercancel', this.onPointerUp)
    document.addEventListener('pointerlockchange', this.onLockChange)
    canvas.addEventListener('click', this.onClick)
  }

  consumeLook(): LookDelta {
    const delta = { dx: this.lookDx, dy: this.lookDy }
    this.lookDx = 0
    this.lookDy = 0
    return delta
  }

  consumeFlashlight(): boolean {
    const pressed = this.flashlightPressed
    this.flashlightPressed = false
    return pressed
  }

  consumeInteract(): boolean {
    const pressed = this.interactPressed
    this.interactPressed = false
    return pressed
  }

  axes(): MoveAxes {
    let forward = this.scripted.forward
    let strafe = this.scripted.strafe
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
      forward += 1
    }
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
      forward -= 1
    }
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) {
      strafe += 1
    }
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) {
      strafe -= 1
    }
    if (this.stick) {
      const dx = this.stick.x - this.stick.originX
      const dy = this.stick.y - this.stick.originY
      const max = 56
      strafe += Math.max(-1, Math.min(1, dx / max))
      forward += Math.max(-1, Math.min(1, -dy / max))
    }
    const mag = Math.hypot(forward, strafe)
    if (mag > 1) {
      forward /= mag
      strafe /= mag
    }
    return { forward, strafe }
  }

  addLook(dx: number, dy: number): void {
    this.lookDx += dx
    this.lookDy += dy
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    this.canvas.removeEventListener('pointerdown', this.onPointerDown)
    this.canvas.removeEventListener('pointermove', this.onPointerMove)
    this.canvas.removeEventListener('pointerup', this.onPointerUp)
    this.canvas.removeEventListener('pointercancel', this.onPointerUp)
    document.removeEventListener('pointerlockchange', this.onLockChange)
    this.canvas.removeEventListener('click', this.onClick)
  }

  private onClick = (): void => {
    if (window.matchMedia('(pointer: coarse)').matches) {
      return
    }
    if (document.pointerLockElement !== this.canvas) {
      void this.canvas.requestPointerLock()
    }
  }

  private onLockChange = (): void => {
    this.locked = document.pointerLockElement === this.canvas
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    this.keys.add(event.code)
    if (event.code === 'KeyF') {
      this.flashlightPressed = true
    }
    if (event.code === 'KeyE') {
      this.interactPressed = true
    }
  }

  private onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code)
  }

  private onPointerDown = (event: PointerEvent): void => {
    this.canvas.setPointerCapture(event.pointerId)
    const rect = this.canvas.getBoundingClientRect()
    const localX = event.clientX - rect.left
    const coarse = event.pointerType !== 'mouse'
    if (coarse && localX < rect.width * 0.5) {
      this.stick = {
        pointerId: event.pointerId,
        originX: event.clientX,
        originY: event.clientY,
        x: event.clientX,
        y: event.clientY,
      }
      this.stickVisible = true
      this.stickOriginX = localX
      this.stickOriginY = event.clientY - rect.top
      this.stickX = 0
      this.stickY = 0
      return
    }
    if (event.pointerType === 'mouse' && this.locked) {
      return
    }
    this.draggingLook = true
    this.lookPointer = event.pointerId
    this.lastLookX = event.clientX
    this.lastLookY = event.clientY
  }

  private onPointerMove = (event: PointerEvent): void => {
    if (this.locked && event.pointerType === 'mouse') {
      this.lookDx += event.movementX
      this.lookDy += event.movementY
      return
    }
    if (this.stick && event.pointerId === this.stick.pointerId) {
      this.stick.x = event.clientX
      this.stick.y = event.clientY
      this.stickX = event.clientX - this.stick.originX
      this.stickY = event.clientY - this.stick.originY
      return
    }
    if (this.draggingLook && event.pointerId === this.lookPointer) {
      this.lookDx += event.clientX - this.lastLookX
      this.lookDy += event.clientY - this.lastLookY
      this.lastLookX = event.clientX
      this.lastLookY = event.clientY
    }
  }

  private onPointerUp = (event: PointerEvent): void => {
    if (this.stick && event.pointerId === this.stick.pointerId) {
      this.stick = null
      this.stickVisible = false
      this.stickX = 0
      this.stickY = 0
    }
    if (this.lookPointer === event.pointerId) {
      this.draggingLook = false
      this.lookPointer = null
    }
  }
}
