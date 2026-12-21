import { getMaterial } from "@/domain/materials";
import type { BodyMetrics, FlangeParams, FrameParams, HousingParams, PartParams } from "@/domain/types";

const MACHINING_RATE_RUB_PER_NH = 2_850;
const WELDING_RATE_RUB_PER_NH = 3_100;

function housingInnerDiaMm(p: HousingParams): number {
  return Math.max(0, p.outerDiaMm - 2 * p.wallThicknessMm);
}

function housingVolumeCm3(p: HousingParams): number {
  const rOut = p.outerDiaMm / 2;
  const rIn = housingInnerDiaMm(p) / 2;
  const shell = Math.PI * (rOut * rOut - rIn * rIn) * p.lengthMm;
  const ribVolumeEach = p.wallThicknessMm * p.wallThicknessMm * p.lengthMm * 0.65;
  const ribs = p.ribCount * ribVolumeEach;
  return (shell + ribs) / 1000;
}

function housingSurfaceDm2(p: HousingParams): number {
  const rOut = p.outerDiaMm / 2;
  const rIn = housingInnerDiaMm(p) / 2;
  const outer = (2 * Math.PI * rOut * p.lengthMm) / 10_000;
  const inner = (2 * Math.PI * rIn * p.lengthMm) / 10_000;
  const ends = (2 * Math.PI * (rOut * rOut - rIn * rIn)) / 10_000;
  const ribFaces = (p.ribCount * p.wallThicknessMm * p.lengthMm * 2) / 10_000;
  return outer + inner + ends + ribFaces;
}

function housingWeldDm(p: HousingParams): number {
  return (p.ribCount * p.lengthMm * 2) / 100 + p.lengthMm / 50;
}

function flangeVolumeCm3(p: FlangeParams): number {
  const rOut = p.outerDiaMm / 2;
  const rHub = p.hubDiaMm / 2;
  const disk = Math.PI * rOut * rOut * p.thicknessMm;
  const holes = p.holeCount * Math.PI * (p.holeDiaMm / 2) ** 2 * p.thicknessMm;
  const hub = Math.PI * rHub * rHub * p.thicknessMm * 0.35;
  return (disk - holes + hub) / 1000;
}

function flangeSurfaceDm2(p: FlangeParams): number {
  const rOut = p.outerDiaMm / 2;
  const face = (2 * Math.PI * rOut * rOut) / 10_000;
  const edge = (Math.PI * p.outerDiaMm * p.thicknessMm) / 10_000;
  const holes = (p.holeCount * Math.PI * p.holeDiaMm * p.thicknessMm) / 10_000;
  return face + edge + holes;
}

function frameVolumeCm3(p: FrameParams): number {
  const perimeter =
    2 * (p.lengthMm + p.widthMm) + 4 * p.heightMm;
  const section =
    (p.tubeWallMm * p.tubeWallMm * 4 - (p.tubeWallMm - 2) ** 2 * 4) * 0.85;
  const rails = (perimeter * section) / 1000;
  const ribEach = p.tubeWallMm * p.heightMm * p.widthMm * 0.12;
  const ribs = (p.ribCount * ribEach) / 1000;
  return rails + ribs;
}

function frameSurfaceDm2(p: FrameParams): number {
  const perimeter = 2 * (p.lengthMm + p.widthMm) + 4 * p.heightMm;
  return (perimeter * p.tubeWallMm * 4) / 10_000;
}

function frameWeldDm(p: FrameParams): number {
  const joints = 8 + p.ribCount * 2;
  return (joints * 120) / 100;
}

export function computeBodyMetrics(params: PartParams): BodyMetrics {
  const material = getMaterial(params.materialId);
  let volumeCm3 = 0;
  let surfaceDm2 = 0;
  let weldDm = 0;

  switch (params.kind) {
    case "housing":
      volumeCm3 = housingVolumeCm3(params);
      surfaceDm2 = housingSurfaceDm2(params);
      weldDm = housingWeldDm(params);
      break;
    case "flange":
      volumeCm3 = flangeVolumeCm3(params);
      surfaceDm2 = flangeSurfaceDm2(params);
      weldDm = params.thicknessMm * 0.1;
      break;
    case "frame":
      volumeCm3 = frameVolumeCm3(params);
      surfaceDm2 = frameSurfaceDm2(params);
      weldDm = frameWeldDm(params);
      break;
    default: {
      const _exhaustive: never = params;
      return _exhaustive;
    }
  }

  const netMassKg = (volumeCm3 * material.densityGPerCm3) / 1000;
  const blankMassKg = netMassKg / material.kim;
  const machiningNormHours =
    volumeCm3 * material.machiningNormPerCm3 + surfaceDm2 * 0.08;
  const weldingNormHours = weldDm * material.weldNormPerDm;

  void MACHINING_RATE_RUB_PER_NH;
  void WELDING_RATE_RUB_PER_NH;

  return {
    volumeCm3,
    netMassKg,
    blankMassKg,
    machiningNormHours,
    weldingNormHours,
    surfaceDm2,
  };
}

export const PROCESSING_RATES = {
  machiningRubPerNh: MACHINING_RATE_RUB_PER_NH,
  weldingRubPerNh: WELDING_RATE_RUB_PER_NH,
};