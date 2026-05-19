import supabase from './supabase.js'
import { calculateScore } from './report.js'

// ---- Helper: compute batch report data from Supabase rows ----
function buildBatchReport(batch, water, electricity, fuel, waste) {
  const totalWater = water.reduce((s, e) => s + (e.litres || 0), 0)
  const totalElectricity = electricity.reduce((s, e) => s + (e.kwh || 0), 0)
  const totalSolar = electricity.reduce((s, e) => s + (e.solar_kwh || 0), 0)
  const totalFuel = fuel.reduce((s, e) => s + (e.amount || 0), 0)
  const totalWaste = waste.reduce((s, e) => s + (e.kg || 0), 0)

  const hasFuel = fuel.length > 0
  const hasTanker = water.some(w => w.source === 'tanker')

  let worstDisposal = null
  if (waste.length > 0) {
    if (waste.some(w => w.disposal_method === 'landfill')) worstDisposal = 'landfill'
    else if (waste.some(w => w.disposal_method === 'unknown')) worstDisposal = 'unknown'
    else if (waste.some(w => w.disposal_method === 'recycler')) worstDisposal = 'recycler'
    else worstDisposal = 'composted'
  }

  const report = {
    ...batch,
    total_water: totalWater,
    total_electricity: totalElectricity,
    total_solar: totalSolar,
    total_fuel: totalFuel,
    total_waste: totalWaste,
    has_fuel: hasFuel,
    has_tanker: hasTanker,
    worst_disposal: worstDisposal,
    water_entries: water,
    electricity_entries: electricity,
    fuel_entries: fuel,
    waste_entries: waste,
  }

  const { score, deductions, waterPerUnit, elecPerUnit, totalDeduction } = calculateScore(report)
  report.score = score
  report.deductions = deductions
  report.water_per_unit = Math.round(waterPerUnit * 100) / 100
  report.elec_per_unit = Math.round(elecPerUnit * 100) / 100
  report.fuel_per_unit = batch.units > 0 ? Math.round((totalFuel / batch.units) * 100) / 100 : 0
  report.waste_per_unit = batch.units > 0 ? Math.round((totalWaste / batch.units) * 100) / 100 : 0

  return report
}

// ---- API object ----
export const api = {
  // Factories
  getFactories: async () => {
    const { data } = await supabase.from('factories').select('*')
    return data || []
  },

  // Batches
  getBatches: async (factoryId) => {
    let query = supabase.from('batches').select('*').order('created_at', { ascending: false })
    if (factoryId) query = query.eq('factory_id', factoryId)
    const { data } = await query
    return data || []
  },

  getBatch: async (id) => {
    const { data: batch } = await supabase.from('batches').select('*').eq('id', id).single()
    if (!batch) return null

    const { data: water } = await supabase.from('water_entries').select('*').eq('batch_id', id)
    const { data: electricity } = await supabase.from('electricity_entries').select('*').eq('batch_id', id)
    const { data: fuel } = await supabase.from('fuel_entries').select('*').eq('batch_id', id)
    const { data: waste } = await supabase.from('waste_entries').select('*').eq('batch_id', id)

    return { ...batch, water: water || [], electricity: electricity || [], fuel: fuel || [], waste: waste || [] }
  },

  getRawBatch: async (id) => {
    const { data } = await supabase.from('batches').select('*').eq('id', id).single()
    return data
  },

  createBatch: async (data) => {
    const { data: result, error } = await supabase.from('batches').insert({
      batch_id: data.batch_id,
      product_type: data.product_type,
      units: data.units,
      start_date: data.start_date || new Date().toISOString().split('T')[0],
      primary_raw_material: data.primary_raw_material || '',
      factory_id: data.factory_id || 1,
      status: 'active',
    }).select().single()

    if (error) throw new Error(error.message)
    return result
  },

  completeBatch: async (id) => {
    const { error } = await supabase.from('batches').update({ status: 'completed' }).eq('id', id)
    if (error) throw new Error(error.message)
    return true
  },

  // Resources
  addWater: async (batchId, data) => {
    const { error } = await supabase.from('water_entries').insert({
      batch_id: batchId,
      litres: data.litres,
      source: data.source,
      tanker_cost_per_litre: data.source === 'tanker' ? (data.tanker_cost_per_litre || null) : null,
      date: data.date || new Date().toISOString().split('T')[0],
      notes: data.notes || '',
    })
    if (error) throw new Error(error.message)
    return true
  },

  addElectricity: async (batchId, data) => {
    const { error } = await supabase.from('electricity_entries').insert({
      batch_id: batchId,
      kwh: data.kwh,
      solar_kwh: data.solar_kwh || 0,
      date: data.date || new Date().toISOString().split('T')[0],
      notes: data.notes || '',
    })
    if (error) throw new Error(error.message)
    return true
  },

  addFuel: async (batchId, data) => {
    const { error } = await supabase.from('fuel_entries').insert({
      batch_id: batchId,
      amount: data.amount,
      fuel_type: data.fuel_type,
      date: data.date || new Date().toISOString().split('T')[0],
      notes: data.notes || '',
    })
    if (error) throw new Error(error.message)
    return true
  },

  addWaste: async (batchId, data) => {
    const { error } = await supabase.from('waste_entries').insert({
      batch_id: batchId,
      kg: data.kg,
      waste_type: data.waste_type,
      disposal_method: data.disposal_method,
      date: data.date || new Date().toISOString().split('T')[0],
      notes: data.notes || '',
    })
    if (error) throw new Error(error.message)
    return true
  },

  // Report
  getReport: async (id) => {
    const batch = await api.getBatch(id)
    if (!batch) return null

    const water = batch.water || []
    const electricity = batch.electricity || []
    const fuel = batch.fuel || []
    const waste = batch.waste || []

    const report = buildBatchReport(batch, water, electricity, fuel, waste)

    // Comparison with previous batch of same product type
    const { data: prevBatch } = await supabase
      .from('batches')
      .select('id, units')
      .eq('product_type', batch.product_type)
      .eq('status', 'completed')
      .lt('id', batch.id)
      .order('id', { ascending: false })
      .limit(1)
      .single()

    if (prevBatch) {
      const { data: prevWater } = await supabase
        .from('water_entries')
        .select('litres')
        .eq('batch_id', prevBatch.id)

      const prevTotalWater = (prevWater || []).reduce((s, e) => s + (e.litres || 0), 0)
      const prevWaterPerUnit = prevBatch.units > 0 ? prevTotalWater / prevBatch.units : 0
      const change = prevWaterPerUnit > 0
        ? Math.round(((report.water_per_unit - prevWaterPerUnit) / prevWaterPerUnit) * 100)
        : 0

      report.comparison_change = change
      if (change > 0) {
        report.observation = `Water consumption per unit increased ${change}% compared to your last batch of this type. Check if the dyeing process changed.`
      } else if (change < 0) {
        report.observation = `Water consumption per unit decreased ${Math.abs(change)}% compared to your last batch. Good efficiency improvement.`
      } else {
        report.observation = 'Water consumption per unit is unchanged compared to your last batch of this type.'
      }
    } else {
      report.observation = `This is your first batch of ${batch.product_type}. No comparison available.`
      report.comparison_change = null
    }

    return report
  },

  // Dashboard
  getDashboard: async (factoryId) => {
    let batchQuery = supabase.from('batches').select('*').eq('status', 'completed').order('start_date', { ascending: true })
    if (factoryId) batchQuery = batchQuery.eq('factory_id', factoryId)
    const { data: completedBatches } = await batchQuery

    let allBatchesQuery = supabase.from('batches').select('id', { count: 'exact', head: true })
    if (factoryId) allBatchesQuery = allBatchesQuery.eq('factory_id', factoryId)
    const { count: totalBatches } = await allBatchesQuery

    // Total water across all batches (including active)
    let waterQuery = supabase.from('water_entries').select('litres')
    if (factoryId) {
      const { data: factoryBatchIds } = await supabase.from('batches').select('id').eq('factory_id', factoryId)
      const ids = (factoryBatchIds || []).map(b => b.id)
      if (ids.length > 0) waterQuery = waterQuery.in('batch_id', ids)
    }
    const { data: allWater } = await waterQuery
    const totalWater = (allWater || []).reduce((s, e) => s + (e.litres || 0), 0)

    // Compute scores for all completed batches
    const scoredBatches = []
    for (const batch of completedBatches || []) {
      const { data: water } = await supabase.from('water_entries').select('litres, source').eq('batch_id', batch.id)
      const { data: electricity } = await supabase.from('electricity_entries').select('kwh').eq('batch_id', batch.id)
      const { data: fuel } = await supabase.from('fuel_entries').select('amount').eq('batch_id', batch.id)
      const { data: waste } = await supabase.from('waste_entries').select('kg, disposal_method').eq('batch_id', batch.id)

      const totalW = (water || []).reduce((s, e) => s + (e.litres || 0), 0)
      const totalE = (electricity || []).reduce((s, e) => s + (e.kwh || 0), 0)
      const totalF = (fuel || []).reduce((s, e) => s + (e.amount || 0), 0)
      const totalWs = (waste || []).reduce((s, e) => s + (e.kg || 0), 0)

      let worstDisposal = null
      if (waste && waste.length > 0) {
        if (waste.some(w => w.disposal_method === 'landfill')) worstDisposal = 'landfill'
        else if (waste.some(w => w.disposal_method === 'unknown')) worstDisposal = 'unknown'
        else if (waste.some(w => w.disposal_method === 'recycler')) worstDisposal = 'recycler'
        else worstDisposal = 'composted'
      }

      const report = {
        ...batch,
        total_water: totalW,
        total_electricity: totalE,
        total_waste: totalWs,
        has_fuel: fuel && fuel.length > 0,
        has_tanker: water && water.some(w => w.source === 'tanker'),
        worst_disposal: worstDisposal,
      }

      const { score } = calculateScore(report)
      scoredBatches.push({
        id: batch.id,
        batch_id: batch.batch_id,
        product_type: batch.product_type,
        units: batch.units,
        score,
        start_date: batch.start_date,
        total_water: totalW,
      })
    }

    const scores = scoredBatches.map(s => s.score).filter(s => !isNaN(s))
    const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0

    const sorted = [...scoredBatches].sort((a, b) => b.score - a.score)
    const bestBatch = sorted.length > 0 ? sorted[0] : null
    const top3 = sorted.slice(0, 3)
    const bottom3 = [...scoredBatches].sort((a, b) => a.score - b.score).slice(0, 3)

    const trendData = scoredBatches.map(b => ({
      date: b.start_date,
      score: b.score,
      batch_id: b.batch_id,
      product_type: b.product_type,
    }))

    return {
      total_batches: totalBatches || 0,
      avg_score: avgScore,
      best_batch: bestBatch,
      total_water: totalWater,
      top_3: top3,
      bottom_3: bottom3,
      trend: trendData,
    }
  },

  // Seed demo data
  seedDemoData: async () => {
    // Check if data already exists
    const { count: existingBatches } = await supabase.from('batches').select('id', { count: 'exact', head: true })
    if (existingBatches > 0) {
      // Clear existing data first
      await supabase.from('waste_entries').delete().neq('id', -1)
      await supabase.from('fuel_entries').delete().neq('id', -1)
      await supabase.from('electricity_entries').delete().neq('id', -1)
      await supabase.from('water_entries').delete().neq('id', -1)
      await supabase.from('batches').delete().neq('id', -1)
      await supabase.from('factories').delete().neq('id', -1)
    }

    // Insert factories and capture their real IDs
    const { data: factories } = await supabase.from('factories').insert([
      { name: 'Shreeji Garments', location: 'Tirupur, Tamil Nadu', product_category: 'garment' },
      { name: 'Kashi Tiles', location: 'Morbi, Gujarat', product_category: 'ceramic' },
      { name: 'Amber Snacks', location: 'Jaipur, Rajasthan', product_category: 'food' },
    ]).select()
    if (!factories || factories.length < 3) return

    const fId = { garment: factories[0].id, ceramic: factories[1].id, food: factories[2].id }

    const batches = [
      { factory_id: fId.garment, batch_id: 'GRM-241', product_type: 'garment', units: 2500, start_date: '2025-10-05', primary_raw_material: 'Cotton Fabric', status: 'completed' },
      { factory_id: fId.garment, batch_id: 'GRM-242', product_type: 'garment', units: 3000, start_date: '2025-11-12', primary_raw_material: 'Cotton Fabric', status: 'completed' },
      { factory_id: fId.garment, batch_id: 'GRM-243', product_type: 'garment', units: 2200, start_date: '2025-12-20', primary_raw_material: 'Polyester Blend', status: 'completed' },
      { factory_id: fId.garment, batch_id: 'GRM-244', product_type: 'garment', units: 4000, start_date: '2026-01-15', primary_raw_material: 'Cotton Fabric', status: 'completed' },
      { factory_id: fId.garment, batch_id: 'GRM-245', product_type: 'garment', units: 1800, start_date: '2026-02-08', primary_raw_material: 'Linen', status: 'completed' },
      { factory_id: fId.garment, batch_id: 'GRM-246', product_type: 'garment', units: 3500, start_date: '2026-03-01', primary_raw_material: 'Cotton Fabric', status: 'completed' },
      { factory_id: fId.garment, batch_id: 'GRM-247', product_type: 'garment', units: 2800, start_date: '2026-04-10', primary_raw_material: 'Polyester Blend', status: 'completed' },
      { factory_id: fId.garment, batch_id: 'GRM-248', product_type: 'garment', units: 3200, start_date: '2026-05-01', primary_raw_material: 'Cotton Fabric', status: 'active' },
      { factory_id: fId.ceramic, batch_id: 'KSH-101', product_type: 'ceramic', units: 800, start_date: '2025-10-10', primary_raw_material: 'Clay', status: 'completed' },
      { factory_id: fId.ceramic, batch_id: 'KSH-102', product_type: 'ceramic', units: 1200, start_date: '2025-12-05', primary_raw_material: 'Clay', status: 'completed' },
      { factory_id: fId.ceramic, batch_id: 'KSH-103', product_type: 'ceramic', units: 600, start_date: '2026-01-20', primary_raw_material: 'Porcelain', status: 'completed' },
      { factory_id: fId.ceramic, batch_id: 'KSH-104', product_type: 'ceramic', units: 1500, start_date: '2026-03-01', primary_raw_material: 'Clay', status: 'completed' },
      { factory_id: fId.ceramic, batch_id: 'KSH-105', product_type: 'ceramic', units: 900, start_date: '2026-04-15', primary_raw_material: 'Porcelain', status: 'completed' },
      { factory_id: fId.ceramic, batch_id: 'KSH-106', product_type: 'ceramic', units: 1100, start_date: '2026-05-05', primary_raw_material: 'Clay', status: 'active' },
      { factory_id: fId.food, batch_id: 'SNK-005', product_type: 'food', units: 5000, start_date: '2025-11-01', primary_raw_material: 'Potatoes', status: 'completed' },
      { factory_id: fId.food, batch_id: 'SNK-006', product_type: 'food', units: 8000, start_date: '2025-12-15', primary_raw_material: 'Rice Flour', status: 'completed' },
      { factory_id: fId.food, batch_id: 'SNK-007', product_type: 'food', units: 6000, start_date: '2026-02-01', primary_raw_material: 'Chickpea Flour', status: 'completed' },
      { factory_id: fId.food, batch_id: 'SNK-008', product_type: 'food', units: 4500, start_date: '2026-03-10', primary_raw_material: 'Potatoes', status: 'completed' },
      { factory_id: fId.food, batch_id: 'SNK-009', product_type: 'food', units: 7000, start_date: '2026-04-20', primary_raw_material: 'Rice Flour', status: 'completed' },
      { factory_id: fId.food, batch_id: 'SNK-010', product_type: 'food', units: 5500, start_date: '2026-05-10', primary_raw_material: 'Chickpea Flour', status: 'active' },
    ]

    const { data: createdBatches } = await supabase.from('batches').insert(batches).select()
    if (!createdBatches) return

    // Resource data for each batch
    const resources = []
    for (const b of createdBatches) {
      const bid = b.batch_id
      switch (bid) {
        case 'GRM-241':
          resources.push(
            { table: 'water_entries', row: { batch_id: b.id, litres: 45000, source: 'municipal', date: '2025-10-05', notes: 'Standard supply' } },
            { table: 'water_entries', row: { batch_id: b.id, litres: 12000, source: 'borewell', date: '2025-10-08' } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 4800, solar_kwh: 0, date: '2025-10-10' } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 3200, solar_kwh: 800, date: '2025-10-15' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 180, waste_type: 'fabric_offcuts', disposal_method: 'recycler', date: '2025-10-12' } },
          )
          break
        case 'GRM-242':
          resources.push(
            { table: 'water_entries', row: { batch_id: b.id, litres: 162000, source: 'municipal', date: '2025-11-12', notes: 'High usage' } },
            { table: 'water_entries', row: { batch_id: b.id, litres: 30000, source: 'tanker', date: '2025-11-15', tanker_cost_per_litre: 15 } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 7200, solar_kwh: 0, date: '2025-11-18' } },
            { table: 'fuel_entries', row: { batch_id: b.id, amount: 80, fuel_type: 'diesel', date: '2025-11-14', notes: 'Generator for power cut' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 250, waste_type: 'fabric_offcuts', disposal_method: 'landfill', date: '2025-11-16' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 40, waste_type: 'mixed', disposal_method: 'recycler', date: '2025-11-18' } },
          )
          break
        case 'GRM-243':
          resources.push(
            { table: 'water_entries', row: { batch_id: b.id, litres: 38000, source: 'municipal', date: '2025-12-20' } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 3500, solar_kwh: 1200, date: '2025-12-22' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 120, waste_type: 'fabric_offcuts', disposal_method: 'recycler', date: '2025-12-23' } },
          )
          break
        case 'GRM-244':
          resources.push(
            { table: 'water_entries', row: { batch_id: b.id, litres: 72000, source: 'borewell', date: '2026-01-15' } },
            { table: 'water_entries', row: { batch_id: b.id, litres: 10000, source: 'tanker', date: '2026-01-18', tanker_cost_per_litre: 12 } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 6500, solar_kwh: 500, date: '2026-01-20' } },
            { table: 'fuel_entries', row: { batch_id: b.id, amount: 60, fuel_type: 'diesel', date: '2026-01-17' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 300, waste_type: 'fabric_offcuts', disposal_method: 'recycler', date: '2026-01-19' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 50, waste_type: 'chemical', disposal_method: 'landfill', date: '2026-01-20' } },
          )
          break
        case 'GRM-245':
          resources.push(
            { table: 'water_entries', row: { batch_id: b.id, litres: 25000, source: 'borewell', date: '2026-02-08' } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 2000, solar_kwh: 1800, date: '2026-02-10' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 90, waste_type: 'fabric_offcuts', disposal_method: 'recycler', date: '2026-02-11' } },
          )
          break
        case 'GRM-246':
          resources.push(
            { table: 'water_entries', row: { batch_id: b.id, litres: 45000, source: 'municipal', date: '2026-03-01' } },
            { table: 'water_entries', row: { batch_id: b.id, litres: 8000, source: 'borewell', date: '2026-03-05' } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 5500, solar_kwh: 2000, date: '2026-03-08' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 200, waste_type: 'fabric_offcuts', disposal_method: 'composted', date: '2026-03-06' } },
          )
          break
        case 'GRM-247':
          resources.push(
            { table: 'water_entries', row: { batch_id: b.id, litres: 40000, source: 'borewell', date: '2026-04-10' } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 4200, solar_kwh: 1500, date: '2026-04-12' } },
            { table: 'fuel_entries', row: { batch_id: b.id, amount: 40, fuel_type: 'diesel', date: '2026-04-11' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 150, waste_type: 'fabric_offcuts', disposal_method: 'recycler', date: '2026-04-13' } },
          )
          break
        case 'GRM-248':
          resources.push(
            { table: 'water_entries', row: { batch_id: b.id, litres: 35000, source: 'municipal', date: '2026-05-01' } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 4000, solar_kwh: 1000, date: '2026-05-03' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 100, waste_type: 'fabric_offcuts', disposal_method: 'recycler', date: '2026-05-04' } },
          )
          break
        case 'KSH-101':
          resources.push(
            { table: 'water_entries', row: { batch_id: b.id, litres: 64000, source: 'borewell', date: '2025-10-10' } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 2400, solar_kwh: 0, date: '2025-10-15' } },
            { table: 'fuel_entries', row: { batch_id: b.id, amount: 200, fuel_type: 'coal', date: '2025-10-12', notes: 'Kiln firing' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 400, waste_type: 'mixed', disposal_method: 'landfill', date: '2025-10-14' } },
          )
          break
        case 'KSH-102':
          resources.push(
            { table: 'water_entries', row: { batch_id: b.id, litres: 84000, source: 'borewell', date: '2025-12-05' } },
            { table: 'water_entries', row: { batch_id: b.id, litres: 20000, source: 'tanker', date: '2025-12-08', tanker_cost_per_litre: 18 } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 3600, solar_kwh: 0, date: '2025-12-10' } },
            { table: 'fuel_entries', row: { batch_id: b.id, amount: 350, fuel_type: 'coal', date: '2025-12-07' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 600, waste_type: 'mixed', disposal_method: 'unknown', date: '2025-12-09' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 100, waste_type: 'chemical', disposal_method: 'landfill', date: '2025-12-10' } },
          )
          break
        case 'KSH-103':
          resources.push(
            { table: 'water_entries', row: { batch_id: b.id, litres: 30000, source: 'borewell', date: '2026-01-20' } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 1200, solar_kwh: 600, date: '2026-01-22' } },
            { table: 'fuel_entries', row: { batch_id: b.id, amount: 150, fuel_type: 'coal', date: '2026-01-21' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 200, waste_type: 'mixed', disposal_method: 'recycler', date: '2026-01-23' } },
          )
          break
        case 'KSH-104':
          resources.push(
            { table: 'water_entries', row: { batch_id: b.id, litres: 75000, source: 'borewell', date: '2026-03-01' } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 4500, solar_kwh: 0, date: '2026-03-05' } },
            { table: 'fuel_entries', row: { batch_id: b.id, amount: 400, fuel_type: 'coal', date: '2026-03-03' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 800, waste_type: 'mixed', disposal_method: 'landfill', date: '2026-03-04' } },
          )
          break
        case 'KSH-105':
          resources.push(
            { table: 'water_entries', row: { batch_id: b.id, litres: 36000, source: 'borewell', date: '2026-04-15' } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 1800, solar_kwh: 900, date: '2026-04-18' } },
            { table: 'fuel_entries', row: { batch_id: b.id, amount: 180, fuel_type: 'coal', date: '2026-04-16' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 250, waste_type: 'mixed', disposal_method: 'recycler', date: '2026-04-17' } },
          )
          break
        case 'KSH-106':
          resources.push(
            { table: 'water_entries', row: { batch_id: b.id, litres: 40000, source: 'borewell', date: '2026-05-05' } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 2200, solar_kwh: 500, date: '2026-05-08' } },
            { table: 'fuel_entries', row: { batch_id: b.id, amount: 200, fuel_type: 'coal', date: '2026-05-06' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 300, waste_type: 'mixed', disposal_method: 'recycler', date: '2026-05-07' } },
          )
          break
        case 'SNK-005':
          resources.push(
            { table: 'water_entries', row: { batch_id: b.id, litres: 25000, source: 'municipal', date: '2025-11-01' } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 10000, solar_kwh: 0, date: '2025-11-05' } },
            { table: 'fuel_entries', row: { batch_id: b.id, amount: 300, fuel_type: 'lpg', date: '2025-11-02', notes: 'Frying' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 500, waste_type: 'food', disposal_method: 'composted', date: '2025-11-03' } },
          )
          break
        case 'SNK-006':
          resources.push(
            { table: 'water_entries', row: { batch_id: b.id, litres: 32000, source: 'municipal', date: '2025-12-15' } },
            { table: 'water_entries', row: { batch_id: b.id, litres: 8000, source: 'borewell', date: '2025-12-18' } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 16000, solar_kwh: 0, date: '2025-12-20' } },
            { table: 'fuel_entries', row: { batch_id: b.id, amount: 500, fuel_type: 'lpg', date: '2025-12-16' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 800, waste_type: 'food', disposal_method: 'composted', date: '2025-12-17' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 200, waste_type: 'mixed', disposal_method: 'landfill', date: '2025-12-19' } },
          )
          break
        case 'SNK-007':
          resources.push(
            { table: 'water_entries', row: { batch_id: b.id, litres: 18000, source: 'borewell', date: '2026-02-01' } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 9000, solar_kwh: 3000, date: '2026-02-05' } },
            { table: 'fuel_entries', row: { batch_id: b.id, amount: 250, fuel_type: 'lpg', date: '2026-02-02' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 400, waste_type: 'food', disposal_method: 'composted', date: '2026-02-03' } },
          )
          break
        case 'SNK-008':
          resources.push(
            { table: 'water_entries', row: { batch_id: b.id, litres: 15000, source: 'municipal', date: '2026-03-10' } },
            { table: 'water_entries', row: { batch_id: b.id, litres: 12000, source: 'tanker', date: '2026-03-12', tanker_cost_per_litre: 20, notes: 'Shortage period' } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 8000, solar_kwh: 0, date: '2026-03-15' } },
            { table: 'fuel_entries', row: { batch_id: b.id, amount: 350, fuel_type: 'lpg', date: '2026-03-11' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 350, waste_type: 'food', disposal_method: 'composted', date: '2026-03-13' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 150, waste_type: 'mixed', disposal_method: 'recycler', date: '2026-03-14' } },
          )
          break
        case 'SNK-009':
          resources.push(
            { table: 'water_entries', row: { batch_id: b.id, litres: 28000, source: 'municipal', date: '2026-04-20' } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 12000, solar_kwh: 4000, date: '2026-04-25' } },
            { table: 'fuel_entries', row: { batch_id: b.id, amount: 400, fuel_type: 'lpg', date: '2026-04-21' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 600, waste_type: 'food', disposal_method: 'composted', date: '2026-04-22' } },
          )
          break
        case 'SNK-010':
          resources.push(
            { table: 'water_entries', row: { batch_id: b.id, litres: 20000, source: 'municipal', date: '2026-05-10' } },
            { table: 'electricity_entries', row: { batch_id: b.id, kwh: 8000, solar_kwh: 2000, date: '2026-05-12' } },
            { table: 'fuel_entries', row: { batch_id: b.id, amount: 300, fuel_type: 'lpg', date: '2026-05-11' } },
            { table: 'waste_entries', row: { batch_id: b.id, kg: 400, waste_type: 'food', disposal_method: 'composted', date: '2026-05-12' } },
          )
          break
      }
    }

    // Insert all resources
    for (const r of resources) {
      await supabase.from(r.table).insert(r.row)
    }
  },
}
