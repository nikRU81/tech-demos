export type MaterialId = "steel45" | "steel09g2s" | "al5083";

export type MaterialSpec = {
  id: MaterialId;
  label: string;
  densityGPerCm3: number;
  pricePerKgRub: number;
  kim: number;
  machiningNormPerCm3: number;
  weldNormPerDm: number;
};

export type HousingParams = {
  kind: "housing";
  wallThicknessMm: number;
  outerDiaMm: number;
  innerDiaMm: number;
  lengthMm: number;
  ribCount: number;
  materialId: MaterialId;
};

export type FlangeParams = {
  kind: "flange";
  outerDiaMm: number;
  thicknessMm: number;
  holeCount: number;
  holeDiaMm: number;
  hubDiaMm: number;
  materialId: MaterialId;
};

export type FrameParams = {
  kind: "frame";
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  tubeWallMm: number;
  ribCount: number;
  materialId: MaterialId;
};

export type PartParams = HousingParams | FlangeParams | FrameParams;

export type PartId = "kn180" | "fp240" | "ro420";

export type EngineeringPreset = {
  id: string;
  label: string;
  apply: (base: PartParams) => PartParams;
};

export type PartDefinition = {
  id: PartId;
  designation: string;
  title: string;
  revisionABaseline: PartParams;
  paramSchema: ParamControl[];
  presets: EngineeringPreset[];
  unitBudgetRub: number;
  batchBudgetRub: number;
};

export type ParamControl =
  | {
      key: string;
      label: string;
      type: "number";
      min: number;
      max: number;
      step: number;
      unit: string;
    }
  | {
      key: "materialId";
      label: string;
      type: "material";
    };

export type BodyMetrics = {
  volumeCm3: number;
  netMassKg: number;
  blankMassKg: number;
  machiningNormHours: number;
  weldingNormHours: number;
  surfaceDm2: number;
};

export type CostLine = {
  volumeCm3: number;
  netMassKg: number;
  blankMassKg: number;
  machiningNormHours: number;
  weldingNormHours: number;
  materialCostRub: number;
  processingCostRub: number;
  unitCostRub: number;
};

export type CostComparison = {
  revisionA: CostLine;
  revisionB: CostLine;
  delta: {
    volumeCm3: number;
    volumePct: number;
    netMassKg: number;
    netMassPct: number;
    blankMassKg: number;
    blankMassPct: number;
    machiningNormHours: number;
    machiningPct: number;
    weldingNormHours: number;
    weldingPct: number;
    materialCostRub: number;
    materialPct: number;
    processingCostRub: number;
    processingPct: number;
    unitCostRub: number;
    unitPct: number;
    batchCostRub: number;
    batchPct: number;
  };
  batchSize: number;
  batchCostA: number;
  batchCostB: number;
  budget: {
    unitLimitRub: number;
    batchLimitRub: number;
    withinBudget: boolean;
    overrunRub: number;
    verdict: string;
  };
  drivers: CostDriver[];
};

export type CostDriver = {
  label: string;
  impactRub: number;
};

export type McpToolName =
  | "fusion.get_parameters"
  | "fusion.update_parameter"
  | "fusion.get_body_metrics"
  | "fusion.diff_revisions";

export type McpCallRecord = {
  tool: McpToolName;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  timestamp: number;
};

export type RevisionDiff = {
  changedParameters: Array<{
    name: string;
    revisionA: string | number;
    revisionB: string | number;
  }>;
  metricsDelta: {
    volumeCm3: number;
    netMassKg: number;
  };
};