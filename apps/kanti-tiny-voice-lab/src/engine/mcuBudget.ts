import { ENGINE_BYTES, SMALL_BYTES } from "./kantiRunner.ts";

export type FitVerdict = "fits" | "tight" | "no-fit" | "unknown";
export type RtfKind = "measured" | "estimated" | "unknown";

export type BoardSpec = {
  id: "esp32-c3" | "stm32f4" | "rp2040";
  name: string;
  core: string;
  clockMhz: number;
  sramBytes: number;
  flashBytes: number;
  tinyRamBytes: number;
  tinyFlashBytes: number;
  tinyRtf: number | null;
  rtfKind: RtfKind;
  notes: string;
};

export type VoiceBudget = {
  voice: "tiny" | "small";
  bytes: number;
  flashUsed: number;
  flashFree: number;
  sramUsed: number | null;
  sramFree: number | null;
  flashFit: FitVerdict;
  sramFit: FitVerdict;
  rtf: number | null;
  rtfKind: RtfKind;
};

export type BoardBudget = {
  board: BoardSpec;
  tiny: VoiceBudget;
  small: VoiceBudget;
};

export const BOARDS: BoardSpec[] = [
  {
    id: "esp32-c3",
    name: "ESP32-C3",
    core: "RISC-V",
    clockMhz: 160,
    sramBytes: 400 * 1024,
    flashBytes: 4 * 1024 * 1024,
    tinyRamBytes: 293580,
    tinyFlashBytes: 683344,
    tinyRtf: 6.0,
    rtfKind: "measured",
    notes:
      "docs/ESP32-C3.md: 293580 bytes RAM, RTF 6.0 measured, tables stay in flash.",
  },
  {
    id: "stm32f4",
    name: "STM32F407",
    core: "Cortex-M4",
    clockMhz: 168,
    sramBytes: 192 * 1024,
    flashBytes: 1024 * 1024,
    tinyRamBytes: 512 * 1024,
    tinyFlashBytes: ENGINE_BYTES,
    tinyRtf: null,
    rtfKind: "unknown",
    notes:
      "docs/BOARDS.md: STM32F407 Discovery needs more memory for Kanti Tiny.",
  },
  {
    id: "rp2040",
    name: "RP2040",
    core: "Cortex-M0+",
    clockMhz: 133,
    sramBytes: 264 * 1024,
    flashBytes: 2 * 1024 * 1024,
    tinyRamBytes: 512 * 1024,
    tinyFlashBytes: ENGINE_BYTES,
    tinyRtf: null,
    rtfKind: "unknown",
    notes:
      "docs/BOARDS.md: Raspberry Pi Pico / Pico W need more memory for Kanti Tiny.",
  },
];

function fit(used: number, capacity: number): FitVerdict {
  if (used > capacity) return "no-fit";
  if (used > capacity * 0.85) return "tight";
  return "fits";
}

function tinyBudget(board: BoardSpec): VoiceBudget {
  return {
    voice: "tiny",
    bytes: ENGINE_BYTES,
    flashUsed: board.tinyFlashBytes,
    flashFree: board.flashBytes - board.tinyFlashBytes,
    sramUsed: board.tinyRamBytes,
    sramFree: board.sramBytes - board.tinyRamBytes,
    flashFit: fit(board.tinyFlashBytes, board.flashBytes),
    sramFit: fit(board.tinyRamBytes, board.sramBytes),
    rtf: board.tinyRtf,
    rtfKind: board.rtfKind,
  };
}

function smallBudget(board: BoardSpec): VoiceBudget {
  return {
    voice: "small",
    bytes: SMALL_BYTES,
    flashUsed: SMALL_BYTES,
    flashFree: board.flashBytes - SMALL_BYTES,
    sramUsed: null,
    sramFree: null,
    flashFit: fit(SMALL_BYTES, board.flashBytes),
    sramFit: "unknown",
    rtf: null,
    rtfKind: "unknown",
  };
}

export function budgetFor(boardId: BoardSpec["id"]): BoardBudget {
  const board = BOARDS.find((item) => item.id === boardId);
  if (!board) throw new Error(`Unknown board ${boardId}`);
  return {
    board,
    tiny: tinyBudget(board),
    small: smallBudget(board),
  };
}

export function allBudgets(): BoardBudget[] {
  return BOARDS.map((board) => budgetFor(board.id));
}

export function formatBytes(bytes: number): string {
  const sign = bytes < 0 ? "-" : "";
  const abs = Math.abs(bytes);
  if (abs >= 1024 * 1024) return `${sign}${(abs / (1024 * 1024)).toFixed(2)} MB`;
  if (abs >= 1024) return `${sign}${(abs / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}
