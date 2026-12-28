import {
  boltCylinder,
  coneX,
  cylinderX,
  halfTubeX,
  instanceMatrices,
  makeBlade,
  meshVolumeM3,
  revolveProfile,
  translateMesh,
} from './mesh'
import { clampSpec } from './params'
import {
  ALLOYS,
  type AlloyId,
  type AssemblyModel,
  type MeshData,
  type PartKind,
  type PartSpec,
  type SolidInstance,
  type SolidRole,
  type TurbineSpec,
} from './types'

type DraftPart = {
  id: string
  name: string
  alloyId: AlloyId
  kind: PartKind
  bladeCount: number
  solids: SolidInstance[]
}

const SEG = 36

function solid(partial: Omit<SolidInstance, 'instances'> & { instances?: Float32Array | null }): SolidInstance {
  return { instances: null, ...partial }
}

function paint(
  color: number,
  metalness: number,
  roughness: number,
  emissive = 0,
  emissiveIntensity = 0,
) {
  return { color, metalness, roughness, emissive, emissiveIntensity }
}

function addMesh(
  part: DraftPart,
  id: string,
  meshData: MeshData,
  look: ReturnType<typeof paint>,
  role: SolidRole,
  spin: boolean,
  stationX: number,
  explodeX: number,
  explodeY = 0,
  instances: Float32Array | null = null,
) {
  part.solids.push(
    solid({
      id,
      partId: part.id,
      mesh: meshData,
      ...look,
      role,
      spin,
      stationX,
      explodeX,
      explodeY,
      instances,
    }),
  )
}

function finishPart(part: DraftPart): PartSpec {
  const alloy = ALLOYS[part.alloyId]
  let volumeM3 = 0
  let solidCount = 0
  for (const item of part.solids) {
    const copies = item.instances ? item.instances.length / 16 : 1
    volumeM3 += meshVolumeM3(item.mesh) * copies
    solidCount += copies
  }
  return {
    id: part.id,
    name: part.name,
    alloy: alloy.name,
    densityKgM3: alloy.densityKgM3,
    solidCount,
    bladeCount: part.bladeCount,
    volumeM3,
    massKg: volumeM3 * alloy.densityKgM3,
    kind: part.kind,
  }
}

function layout(spec: TurbineSpec) {
  const r = spec.rotorDiameterM / 2
  const hub = r * 0.38
  const casingR = r * 1.18
  const intakeLen = r * 0.72
  const stagePitch = r * 0.36
  const compressorLen = spec.compressorStages * stagePitch
  const combustorLen = r * 0.95
  const turbinePitch = r * 0.34
  const turbineLen = spec.turbineStages * turbinePitch
  const exhaustLen = r * 0.85
  const length =
    intakeLen + compressorLen + combustorLen + turbineLen + exhaustLen
  const x0 = -length / 2
  const intakeX = x0 + intakeLen / 2
  const compressorStart = x0 + intakeLen
  const combustorX = compressorStart + compressorLen + combustorLen / 2
  const turbineStart = compressorStart + compressorLen + combustorLen
  const exhaustX = turbineStart + turbineLen + exhaustLen / 2
  return {
    r,
    hub,
    casingR,
    intakeLen,
    stagePitch,
    compressorLen,
    combustorLen,
    turbinePitch,
    turbineLen,
    exhaustLen,
    length,
    x0,
    intakeX,
    compressorStart,
    combustorX,
    turbineStart,
    exhaustX,
  }
}

export function compileAssembly(input: TurbineSpec): AssemblyModel {
  const spec = clampSpec(input)
  const L = layout(spec)
  const parts: DraftPart[] = []

  const intake: DraftPart = {
    id: 'intake',
    name: 'Входной конус и НА',
    alloyId: '12kh18n10t',
    kind: 'intake',
    bladeCount: spec.bladesPerStage,
    solids: [],
  }
  addMesh(
    intake,
    'intake-cone',
    translateMesh(coneX(L.hub * 0.35, L.hub * 1.05, L.intakeLen * 0.72, SEG), L.intakeX - L.intakeLen * 0.08, 0, 0),
    paint(0xb7c0c8, 0.72, 0.28),
    'static',
    false,
    L.intakeX,
    -0.85,
  )
  addMesh(
    intake,
    'intake-lip',
    translateMesh(cylinderX(L.casingR * 1.02, L.r * 0.08, SEG, L.r * 0.92), L.x0 + L.r * 0.04, 0, 0),
    paint(0x8d98a3, 0.8, 0.25),
    'housing',
    false,
    L.intakeX,
    -0.7,
  )
  const igv = makeBlade(L.r * 0.58, L.r * 0.16, L.r * 0.028, 0.35)
  addMesh(
    intake,
    'intake-vanes',
    igv,
    paint(0x9aa6b2, 0.7, 0.3),
    'static',
    false,
    L.intakeX + L.intakeLen * 0.28,
    -0.42,
    0,
    instanceMatrices(spec.bladesPerStage, L.hub * 1.02, L.intakeX + L.intakeLen * 0.28),
  )
  parts.push(intake)

  for (let stage = 0; stage < spec.compressorStages; stage += 1) {
    const x = L.compressorStart + (stage + 0.5) * L.stagePitch
    const taper = 1 - stage * 0.035
    const tip = L.r * taper
    const hub = L.hub * (1 + stage * 0.03)
    const part: DraftPart = {
      id: `compressor-${stage + 1}`,
      name: `Компрессор, ступень ${stage + 1}`,
      alloyId: 'vt6',
      kind: 'compressor',
      bladeCount: spec.bladesPerStage,
      solids: [],
    }
    addMesh(
      part,
      `compressor-${stage + 1}-disc`,
      translateMesh(cylinderX(hub, L.stagePitch * 0.42, SEG, L.hub * 0.42), x, 0, 0),
      paint(0xc5ced6, 0.78, 0.24),
      'rotor',
      true,
      x,
      -0.18 + stage * 0.02,
    )
    const blade = makeBlade((tip - hub) * 0.98, L.r * 0.16, L.r * 0.034, 0.7)
    addMesh(
      part,
      `compressor-${stage + 1}-blades`,
      blade,
      paint(0xd5dee6, 0.82, 0.2),
      'rotor',
      true,
      x,
      -0.18 + stage * 0.02,
      0,
      instanceMatrices(spec.bladesPerStage, hub * 0.98, x, stage * 0.08),
    )
    const stator = makeBlade((tip - hub) * 0.9, L.r * 0.11, L.r * 0.02, -0.4)
    addMesh(
      part,
      `compressor-${stage + 1}-stator`,
      stator,
      paint(0x8f9aa6, 0.68, 0.32),
      'static',
      false,
      x + L.stagePitch * 0.38,
      -0.12 + stage * 0.02,
      0,
      instanceMatrices(spec.bladesPerStage + 2, hub * 0.98, x + L.stagePitch * 0.38),
    )
    parts.push(part)
  }

  const combustor: DraftPart = {
    id: 'combustor',
    name: 'Кольцевая камера сгорания',
    alloyId: 'ei868',
    kind: 'combustor',
    bladeCount: 0,
    solids: [],
  }
  const linerProfile: Array<[number, number]> = [
    [-L.combustorLen / 2, L.hub * 1.15],
    [-L.combustorLen / 2, L.r * 0.92],
    [-L.combustorLen * 0.2, L.r * 0.98],
    [L.combustorLen * 0.25, L.r * 0.9],
    [L.combustorLen / 2, L.r * 0.78],
    [L.combustorLen / 2, L.hub * 1.2],
    [-L.combustorLen / 2, L.hub * 1.15],
  ]
  addMesh(
    combustor,
    'combustor-liner',
    translateMesh(revolveProfile(linerProfile, SEG), L.combustorX, 0, 0),
    paint(0xc47a3a, 0.55, 0.38, 0xff6a1a, 0.35),
    'static',
    false,
    L.combustorX,
    0.08,
  )
  const injectorCount = 12
  const injector = cylinderX(L.r * 0.035, L.r * 0.16, 10)
  addMesh(
    combustor,
    'combustor-injectors',
    injector,
    paint(0xd9b15a, 0.7, 0.28),
    'static',
    false,
    L.combustorX - L.combustorLen * 0.28,
    0.02,
    0,
    instanceMatrices(injectorCount, L.r * 0.86, L.combustorX - L.combustorLen * 0.28),
  )
  parts.push(combustor)

  for (let stage = 0; stage < spec.turbineStages; stage += 1) {
    const x = L.turbineStart + (stage + 0.5) * L.turbinePitch
    const tip = L.r * (0.92 + stage * 0.03)
    const hub = L.hub * 1.08
    const part: DraftPart = {
      id: `turbine-${stage + 1}`,
      name: `Турбина, ступень ${stage + 1}`,
      alloyId: 'zhS6k',
      kind: 'turbine',
      bladeCount: spec.bladesPerStage,
      solids: [],
    }
    addMesh(
      part,
      `turbine-${stage + 1}-disc`,
      translateMesh(cylinderX(hub, L.turbinePitch * 0.4, SEG, L.hub * 0.4), x, 0, 0),
      paint(0xc9a36a, 0.7, 0.3),
      'rotor',
      true,
      x,
      0.22 + stage * 0.04,
    )
    const blade = makeBlade((tip - hub) * 1.05, L.r * 0.22, L.r * 0.042, 0.85)
    addMesh(
      part,
      `turbine-${stage + 1}-blades`,
      blade,
      paint(0xe0b56a, 0.74, 0.26, 0x5a2208, 0.12),
      'rotor',
      true,
      x,
      0.22 + stage * 0.04,
      0,
      instanceMatrices(spec.bladesPerStage, hub * 0.98, x, 0.2),
    )
    const ngv = makeBlade((tip - hub) * 0.95, L.r * 0.15, L.r * 0.026, -0.5)
    addMesh(
      part,
      `turbine-${stage + 1}-ngv`,
      ngv,
      paint(0xb08958, 0.62, 0.34),
      'static',
      false,
      x - L.turbinePitch * 0.36,
      0.16 + stage * 0.04,
      0,
      instanceMatrices(spec.bladesPerStage + 1, hub * 0.98, x - L.turbinePitch * 0.36),
    )
    parts.push(part)
  }

  const shafts: DraftPart = {
    id: 'shafts',
    name: 'Валы и опоры',
    alloyId: 'ei437',
    kind: 'shaft',
    bladeCount: 0,
    solids: [],
  }
  addMesh(
    shafts,
    'shaft-outer',
    cylinderX(L.hub * 0.42, L.length * 0.78, SEG, L.hub * 0.26),
    paint(0x6f7b86, 0.85, 0.22),
    'rotor',
    true,
    0,
    0,
  )
  addMesh(
    shafts,
    'shaft-inner',
    cylinderX(L.hub * 0.24, L.length * 0.9, SEG),
    paint(0x4d5964, 0.88, 0.2),
    'rotor',
    true,
    0,
    0,
  )
  const bearingXs = [L.intakeX, L.combustorX, L.exhaustX]
  bearingXs.forEach((x, index) => {
    addMesh(
      shafts,
      `bearing-${index + 1}`,
      translateMesh(cylinderX(L.hub * 0.62, L.r * 0.08, SEG, L.hub * 0.44), x, 0, 0),
      paint(0x2f3840, 0.9, 0.18),
      'static',
      false,
      x,
      index === 0 ? -0.3 : index === 2 ? 0.3 : 0,
    )
  })
  parts.push(shafts)

  const casing: DraftPart = {
    id: 'casing',
    name: 'Разъёмный корпус',
    alloyId: 'hn77',
    kind: 'casing',
    bladeCount: 0,
    solids: [],
  }
  addMesh(
    casing,
    'casing-upper',
    halfTubeX(L.casingR * 1.04, L.casingR * 0.9, L.length * 0.92, SEG, 0),
    paint(0x8b959f, 0.7, 0.32),
    'housing',
    false,
    0,
    0,
    0.42,
  )
  addMesh(
    casing,
    'casing-lower',
    halfTubeX(L.casingR * 1.04, L.casingR * 0.9, L.length * 0.92, SEG, Math.PI),
    paint(0x7b858f, 0.7, 0.34),
    'housing',
    false,
    0,
    0,
    -0.42,
  )
  const flangeXs = [L.x0 + L.r * 0.1, L.combustorX, L.x0 + L.length - L.r * 0.08]
  flangeXs.forEach((x, index) => {
    addMesh(
      casing,
      `flange-${index + 1}`,
      translateMesh(cylinderX(L.casingR * 1.12, L.r * 0.05, SEG, L.casingR * 0.98), x, 0, 0),
      paint(0x9aa3ad, 0.8, 0.24),
      'housing',
      false,
      x,
      0,
    )
    const bolts = 16
    addMesh(
      casing,
      `bolts-${index + 1}`,
      boltCylinder(L.r * 0.018, L.r * 0.07),
      paint(0xcfd6dc, 0.85, 0.2),
      'housing',
      false,
      x,
      0,
      0,
      instanceMatrices(bolts, L.casingR * 1.06, x),
    )
  })
  parts.push(casing)

  const exhaust: DraftPart = {
    id: 'exhaust',
    name: 'Выходной диффузор',
    alloyId: '12kh18n10t',
    kind: 'exhaust',
    bladeCount: 0,
    solids: [],
  }
  addMesh(
    exhaust,
    'exhaust-nozzle',
    translateMesh(coneX(L.r * 0.78, L.casingR * 1.05, L.exhaustLen, SEG), L.exhaustX, 0, 0),
    paint(0x8b959f, 0.7, 0.3),
    'housing',
    false,
    L.exhaustX,
    0.95,
  )
  addMesh(
    exhaust,
    'exhaust-plug',
    translateMesh(coneX(L.hub * 1.05, L.hub * 0.35, L.exhaustLen * 0.7, SEG), L.exhaustX, 0, 0),
    paint(0xa8b1ba, 0.74, 0.26),
    'static',
    false,
    L.exhaustX,
    0.48,
  )
  parts.push(exhaust)

  const finished = parts.map(finishPart)
  const totals = {
    solidCount: finished.reduce((sum, part) => sum + part.solidCount, 0),
    partCount: finished.length,
    rotorBladeCount: finished
      .filter((part) => part.kind === 'compressor' || part.kind === 'turbine')
      .reduce((sum, part) => sum + part.bladeCount, 0),
    massKg: finished.reduce((sum, part) => sum + part.massKg, 0),
  }

  return {
    spec,
    parts: finished,
    solids: parts.flatMap((part) => part.solids),
    totals,
    lengthM: L.length,
    radiusM: L.casingR,
  }
}
