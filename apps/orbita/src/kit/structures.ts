import * as T from 'three'
import { Parts } from '../scene/materials'

type XYZ = [number, number, number]
export const turn = Math.PI * 2
export const radial = (r: number, angle: number, y: number): XYZ => [
  r * Math.sin(angle),
  y,
  r * Math.cos(angle),
]

export class Structure {
  private parts = new Parts()
  private rounds: { middle: XYZ; r: number; length: number; color: number }[] = []

  cylinder(middle: XYZ, r: number, length: number, color: number) {
    this.rounds.push({ middle, r, length, color })
  }

  box(middle: XYZ, size: XYZ, color: number, yaw = 0, pitch = 0) {
    this.parts.add(new T.BoxGeometry(...size), color, ...middle, 'steel', pitch, yaw)
  }

  span(a: XYZ, b: XYZ, width: number, color: number, round = false) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b)
    if (round) {
      this.parts.rod(start, end, width * 0.5, color, 'steel')
      return
    }
    const beam = new T.BoxGeometry(width, start.distanceTo(end), width)
    const middle = start.clone().lerp(end, 0.5)
    beam.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(start).normalize()),
    )
    this.parts.add(beam, color, middle.x, middle.y, middle.z, 'steel')
  }

  build(parent: T.Group, metalness: number, roughness: number, castShadow: boolean, sides = 12) {
    for (const { middle, r, length, color } of this.rounds) {
      this.parts.add(new T.CylinderGeometry(r, r, length, sides), color, ...middle, 'steel')
    }
    this.rounds.length = 0
    const group = new T.Group()
    this.parts.assemble(group)
    for (const mesh of group.children) {
      if (mesh instanceof T.Mesh) {
        mesh.material.roughness = roughness
        mesh.material.metalness = metalness
        mesh.castShadow = castShadow
      }
    }
    parent.add(group)
  }
}
