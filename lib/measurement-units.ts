export const measurementUnits = [
  "metres",
  "millimetres",
  "kilometres",
  "pcs",
  "lengths",
  "rolls",
  "coils",
  "packs",
  "boxes",
  "cartons",
  "bags",
  "drums",
  "sets",
  "pairs",
  "kilograms",
  "grams",
  "litres",
  "millilitres",
  "units",
] as const

export type MeasurementUnit = (typeof measurementUnits)[number]
