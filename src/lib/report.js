export function calculateScore(batch) {
  const waterPerUnit = batch.units > 0 ? batch.total_water / batch.units : 0
  const elecPerUnit = batch.units > 0 ? batch.total_electricity / batch.units : 0

  let score = 100
  const deductions = { water: 0, electricity: 0, fuel: 0, waste: 0, tanker: 0 }

  // Water: 1pt per 10L above 50 L/unit, max 20
  if (waterPerUnit > 50) {
    deductions.water = Math.min(Math.floor((waterPerUnit - 50) / 10), 20)
  }

  // Electricity: 1pt per 0.5 kWh above 2 kWh/unit, max 20
  if (elecPerUnit > 2) {
    deductions.electricity = Math.min(Math.floor((elecPerUnit - 2) / 0.5), 20)
  }

  // Fuel: 10 if any fuel used
  deductions.fuel = batch.has_fuel ? 10 : 0

  // Waste disposal
  if (batch.worst_disposal === 'landfill' || batch.worst_disposal === 'unknown') {
    deductions.waste = 15
  } else if (batch.worst_disposal === 'recycler') {
    deductions.waste = 5
  }

  // Tanker: 10 if any tanker water used
  deductions.tanker = batch.has_tanker ? 10 : 0

  const totalDeduction = deductions.water + deductions.electricity + deductions.fuel + deductions.waste + deductions.tanker
  score = Math.max(0, 100 - totalDeduction)

  return { score, deductions, waterPerUnit, elecPerUnit, totalDeduction }
}
