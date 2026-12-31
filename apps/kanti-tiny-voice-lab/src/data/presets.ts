export type Preset = {
  id: string;
  label: string;
  text: string;
};

export const PRESETS: Preset[] = [
  {
    id: "hello",
    label: "Hello Kanti",
    text: "Hello! Welcome to Kanti.",
  },
  {
    id: "visual",
    label: "Visual design",
    text: "I do the visual design, my partner does the technical design.",
  },
  {
    id: "switch",
    label: "Power switch",
    text: "Leave the switch in the off position until all the cables are plugged in safely.",
  },
  {
    id: "pressure",
    label: "Radiator pressure",
    text: "Pressure is 2.4 bar in the upstairs radiator.",
  },
  {
    id: "tiny",
    label: "Tiny footprint",
    text: "The Kanti Tiny engine is 254 KB and speaks at 24 kHz.",
  },
  {
    id: "mcu",
    label: "ESP32-C3 clock",
    text: "The ESP32-C3 runs at 160 MHz with 3.3 V logic.",
  },
  {
    id: "fox",
    label: "Reference fox",
    text: "The quick brown fox jumps over the lazy dog.",
  },
  {
    id: "battery",
    label: "Battery empty",
    text: "The battery is almost empty.",
  },
];
