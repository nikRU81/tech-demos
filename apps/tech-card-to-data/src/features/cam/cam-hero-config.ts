/** Учебные допущения для главного блока CAM / ЧПУ — меняйте здесь кейс и горизонт. */
export const CAM_HERO_CONFIG = {
  label: "учебные данные",
  title: "Подготовка программ ЧПУ: экономия за 3 года",
  horizonYears: 3,
  manualHoursPerProgram: 4,
  draftHoursPerProgram: 1,
  hoursSavedPerProgram: 3,
  cncMachines: 40,
  programsPerMachinePerYear: 50,
  programsPerYear: 2000,
  programmerHoursSavedPerYear: 6000,
  /** 5% фонда: 40 станков × 4 000 ч/год на станок → 8 000 машино-часов/год */
  machineFundHoursPerMachinePerYear: 4000,
  idleShareOfFund: 0.05,
  machineHoursSavedPerYear: 8000,
  machineHourRateRub: 1800,
} as const;