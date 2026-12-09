import { CAM_HERO_CONFIG } from "./cam-hero-config";

export type CamHorizonRow = {
  year: number;
  programmerHoursThisYear: number;
  programmerHoursCumulative: number;
  machineHoursThisYear: number;
  machineHoursCumulative: number;
};

export type CamSavingsSummary = {
  manualHoursPerProgram: number;
  draftHoursPerProgram: number;
  horizonRows: CamHorizonRow[];
  programmerHoursTotalHorizon: number;
  machineHoursTotalHorizon: number;
  machineCostRubPerYear: number;
  machineCostRubHorizon: number;
};

export function computeCamSavings(): CamSavingsSummary {
  const c = CAM_HERO_CONFIG;
  const horizonRows: CamHorizonRow[] = [];
  for (let year = 1; year <= c.horizonYears; year++) {
    const programmerThisYear = c.programmerHoursSavedPerYear;
    const machineThisYear = c.machineHoursSavedPerYear;
    const prev = horizonRows[year - 2];
    horizonRows.push({
      year,
      programmerHoursThisYear: programmerThisYear,
      programmerHoursCumulative:
        (prev?.programmerHoursCumulative ?? 0) + programmerThisYear,
      machineHoursThisYear: machineThisYear,
      machineHoursCumulative:
        (prev?.machineHoursCumulative ?? 0) + machineThisYear,
    });
  }

  const machineCostRubPerYear =
    c.machineHoursSavedPerYear * c.machineHourRateRub;
  const machineCostRubHorizon =
    machineCostRubPerYear * c.horizonYears;

  return {
    manualHoursPerProgram: c.manualHoursPerProgram,
    draftHoursPerProgram: c.draftHoursPerProgram,
    horizonRows,
    programmerHoursTotalHorizon:
      c.programmerHoursSavedPerYear * c.horizonYears,
    machineHoursTotalHorizon:
      c.machineHoursSavedPerYear * c.horizonYears,
    machineCostRubPerYear,
    machineCostRubHorizon,
  };
}

export function verifyCamConfigConsistency(): void {
  const c = CAM_HERO_CONFIG;
  const expectedPrograms =
    c.cncMachines * c.programsPerMachinePerYear;
  if (expectedPrograms !== c.programsPerYear) {
    throw new Error("programsPerYear не сходится с парком станков");
  }
  const expectedProgrammerHours =
    c.programsPerYear * c.hoursSavedPerProgram;
  if (expectedProgrammerHours !== c.programmerHoursSavedPerYear) {
    throw new Error("programmerHoursSavedPerYear не сходится");
  }
  const totalFund = c.cncMachines * c.machineFundHoursPerMachinePerYear;
  const expectedMachine =
    Math.round(totalFund * c.idleShareOfFund);
  if (expectedMachine !== c.machineHoursSavedPerYear) {
    throw new Error("machineHoursSavedPerYear не сходится с долей простоя");
  }
}