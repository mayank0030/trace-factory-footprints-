import { db } from './firebase.js'
import {
  collection, doc, getDoc, getDocs, addDoc, setDoc, updateDoc, deleteDoc,
  query, where, limit,
} from 'firebase/firestore'
import { calculateScore } from './report.js'

async function deleteAllDocs(colName) {
  const snap = await getDocs(collection(db, colName))
  await Promise.all(snap.docs.map(d => deleteDoc(doc(db, colName, d.id))))
}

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

  const { score, deductions, waterPerUnit, elecPerUnit } = calculateScore(report)
  report.score = score
  report.deductions = deductions
  report.water_per_unit = Math.round(waterPerUnit * 100) / 100
  report.elec_per_unit = Math.round(elecPerUnit * 100) / 100
  report.fuel_per_unit = batch.units > 0 ? Math.round((totalFuel / batch.units) * 100) / 100 : 0
  report.waste_per_unit = batch.units > 0 ? Math.round((totalWaste / batch.units) * 100) / 100 : 0

  return report
}

export const api = {
  getFactories: async () => {
    const snap = await getDocs(collection(db, 'factories'))
    return snap.docs.map(d => ({ id: d.id, ...d.data() }))
  },

  getBatches: async (factoryId) => {
    let q = query(collection(db, 'batches'))
    if (factoryId) q = query(q, where('factory_id', '==', factoryId))
    const snap = await getDocs(q)
    const batches = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    return batches.sort((a, b) => (b.start_date || '').localeCompare(a.start_date || ''))
  },

  getBatch: async (id) => {
    const batchDoc = await getDoc(doc(db, 'batches', id))
    if (!batchDoc.exists()) return null
    const batch = { id: batchDoc.id, ...batchDoc.data() }

    const [waterSnap, elecSnap, fuelSnap, wasteSnap] = await Promise.all([
      getDocs(query(collection(db, 'water_entries'), where('batch_id', '==', id))),
      getDocs(query(collection(db, 'electricity_entries'), where('batch_id', '==', id))),
      getDocs(query(collection(db, 'fuel_entries'), where('batch_id', '==', id))),
      getDocs(query(collection(db, 'waste_entries'), where('batch_id', '==', id))),
    ])

    return {
      ...batch,
      water: waterSnap.docs.map(d => ({ id: d.id, ...d.data() })),
      electricity: elecSnap.docs.map(d => ({ id: d.id, ...d.data() })),
      fuel: fuelSnap.docs.map(d => ({ id: d.id, ...d.data() })),
      waste: wasteSnap.docs.map(d => ({ id: d.id, ...d.data() })),
    }
  },

  getRawBatch: async (id) => {
    const batchDoc = await getDoc(doc(db, 'batches', id))
    return batchDoc.exists() ? { id: batchDoc.id, ...batchDoc.data() } : null
  },

  createBatch: async (data) => {
    const batchData = {
      batch_id: data.batch_id,
      product_type: data.product_type,
      units: data.units,
      start_date: data.start_date || new Date().toISOString().split('T')[0],
      primary_raw_material: data.primary_raw_material || '',
      factory_id: data.factory_id || null,
      status: 'active',
    }
    await setDoc(doc(db, 'batches', data.batch_id), batchData)
    return { id: data.batch_id, ...batchData }
  },

  completeBatch: async (id) => {
    await updateDoc(doc(db, 'batches', id), { status: 'completed' })
    return true
  },

  addWater: async (batchId, data) => {
    await addDoc(collection(db, 'water_entries'), {
      batch_id: batchId,
      litres: data.litres,
      source: data.source,
      tanker_cost_per_litre: data.source === 'tanker' ? (data.tanker_cost_per_litre || null) : null,
      date: data.date || new Date().toISOString().split('T')[0],
      notes: data.notes || '',
    })
    return true
  },

  addElectricity: async (batchId, data) => {
    await addDoc(collection(db, 'electricity_entries'), {
      batch_id: batchId,
      kwh: data.kwh,
      solar_kwh: data.solar_kwh || 0,
      date: data.date || new Date().toISOString().split('T')[0],
      notes: data.notes || '',
    })
    return true
  },

  addFuel: async (batchId, data) => {
    await addDoc(collection(db, 'fuel_entries'), {
      batch_id: batchId,
      amount: data.amount,
      fuel_type: data.fuel_type,
      date: data.date || new Date().toISOString().split('T')[0],
      notes: data.notes || '',
    })
    return true
  },

  addWaste: async (batchId, data) => {
    await addDoc(collection(db, 'waste_entries'), {
      batch_id: batchId,
      kg: data.kg,
      waste_type: data.waste_type,
      disposal_method: data.disposal_method,
      date: data.date || new Date().toISOString().split('T')[0],
      notes: data.notes || '',
    })
    return true
  },

  getReport: async (id) => {
    const batch = await api.getBatch(id)
    if (!batch) return null

    const water = batch.water || []
    const electricity = batch.electricity || []
    const fuel = batch.fuel || []
    const waste = batch.waste || []

    const report = buildBatchReport(batch, water, electricity, fuel, waste)

    const snap = await getDocs(
      query(collection(db, 'batches'), where('product_type', '==', batch.product_type), where('status', '==', 'completed'))
    )
    const prevBatches = snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .filter(b => b.id < id)
      .sort((a, b) => (b.start_date || '').localeCompare(a.start_date || ''))

    if (prevBatches.length > 0) {
      const prev = prevBatches[0]
      const prevWaterSnap = await getDocs(query(collection(db, 'water_entries'), where('batch_id', '==', prev.id)))
      const prevTotalWater = prevWaterSnap.docs.reduce((s, d) => s + (d.data().litres || 0), 0)
      const prevWaterPerUnit = prev.units > 0 ? prevTotalWater / prev.units : 0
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

  getDashboard: async (factoryId) => {
    const batchSnap = await getDocs(collection(db, 'batches'))
    let allBatches = batchSnap.docs.map(d => ({ id: d.id, ...d.data() }))

    if (factoryId) {
      allBatches = allBatches.filter(b => b.factory_id === factoryId)
    }

    const totalBatches = allBatches.length
    const completedBatches = allBatches
      .filter(b => b.status === 'completed')
      .sort((a, b) => (a.start_date || '').localeCompare(b.start_date || ''))

    const [waterSnap, elecSnap, fuelSnap, wasteSnap] = await Promise.all([
      getDocs(collection(db, 'water_entries')),
      getDocs(collection(db, 'electricity_entries')),
      getDocs(collection(db, 'fuel_entries')),
      getDocs(collection(db, 'waste_entries')),
    ])

    const allWater = waterSnap.docs.map(d => d.data())
    const allElectricity = elecSnap.docs.map(d => d.data())
    const allFuel = fuelSnap.docs.map(d => d.data())
    const allWaste = wasteSnap.docs.map(d => d.data())

    const batchIds = allBatches.map(b => b.id)
    const waterForBatches = allWater.filter(w => batchIds.includes(w.batch_id))
    const totalWater = waterForBatches.reduce((s, e) => s + (e.litres || 0), 0)

    const scoredBatches = completedBatches.map(batch => {
      const water = allWater.filter(w => w.batch_id === batch.id)
      const electricity = allElectricity.filter(e => e.batch_id === batch.id)
      const fuel = allFuel.filter(f => f.batch_id === batch.id)
      const waste = allWaste.filter(w => w.batch_id === batch.id)

      const totalW = water.reduce((s, e) => s + (e.litres || 0), 0)
      const totalE = electricity.reduce((s, e) => s + (e.kwh || 0), 0)
      const totalF = fuel.reduce((s, e) => s + (e.amount || 0), 0)
      const totalWs = waste.reduce((s, e) => s + (e.kg || 0), 0)

      let worstDisposal = null
      if (waste.length > 0) {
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
        has_fuel: fuel.length > 0,
        has_tanker: water.some(w => w.source === 'tanker'),
        worst_disposal: worstDisposal,
      }

      const { score } = calculateScore(report)
      return {
        id: batch.id,
        batch_id: batch.batch_id,
        product_type: batch.product_type,
        units: batch.units,
        score,
        start_date: batch.start_date,
        total_water: totalW,
      }
    })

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
      total_batches: totalBatches,
      avg_score: avgScore,
      best_batch: bestBatch,
      total_water: totalWater,
      top_3: top3,
      bottom_3: bottom3,
      trend: trendData,
    }
  },

  seedDemoData: async () => {
    const checkSnap = await getDocs(query(collection(db, 'batches'), limit(1)))
    if (!checkSnap.empty) {
      await deleteAllDocs('waste_entries')
      await deleteAllDocs('fuel_entries')
      await deleteAllDocs('electricity_entries')
      await deleteAllDocs('water_entries')
      await deleteAllDocs('batches')
      await deleteAllDocs('factories')
    }

    const factoryRefs = await Promise.all([
      addDoc(collection(db, 'factories'), { name: 'Shreeji Garments', location: 'Tirupur, Tamil Nadu', product_category: 'garment' }),
      addDoc(collection(db, 'factories'), { name: 'Kashi Tiles', location: 'Morbi, Gujarat', product_category: 'ceramic' }),
      addDoc(collection(db, 'factories'), { name: 'Amber Snacks', location: 'Jaipur, Rajasthan', product_category: 'food' }),
    ])
    const fId = { garment: factoryRefs[0].id, ceramic: factoryRefs[1].id, food: factoryRefs[2].id }

    const batchDataList = [
      { batch_id: 'GRM-241', factory_id: fId.garment, product_type: 'garment', units: 2500, start_date: '2025-10-05', primary_raw_material: 'Cotton Fabric', status: 'completed' },
      { batch_id: 'GRM-242', factory_id: fId.garment, product_type: 'garment', units: 3000, start_date: '2025-11-12', primary_raw_material: 'Cotton Fabric', status: 'completed' },
      { batch_id: 'GRM-243', factory_id: fId.garment, product_type: 'garment', units: 2200, start_date: '2025-12-20', primary_raw_material: 'Polyester Blend', status: 'completed' },
      { batch_id: 'GRM-244', factory_id: fId.garment, product_type: 'garment', units: 4000, start_date: '2026-01-15', primary_raw_material: 'Cotton Fabric', status: 'completed' },
      { batch_id: 'GRM-245', factory_id: fId.garment, product_type: 'garment', units: 1800, start_date: '2026-02-08', primary_raw_material: 'Linen', status: 'completed' },
      { batch_id: 'GRM-246', factory_id: fId.garment, product_type: 'garment', units: 3500, start_date: '2026-03-01', primary_raw_material: 'Cotton Fabric', status: 'completed' },
      { batch_id: 'GRM-247', factory_id: fId.garment, product_type: 'garment', units: 2800, start_date: '2026-04-10', primary_raw_material: 'Polyester Blend', status: 'completed' },
      { batch_id: 'GRM-248', factory_id: fId.garment, product_type: 'garment', units: 3200, start_date: '2026-05-01', primary_raw_material: 'Cotton Fabric', status: 'active' },
      { batch_id: 'KSH-101', factory_id: fId.ceramic, product_type: 'ceramic', units: 800, start_date: '2025-10-10', primary_raw_material: 'Clay', status: 'completed' },
      { batch_id: 'KSH-102', factory_id: fId.ceramic, product_type: 'ceramic', units: 1200, start_date: '2025-12-05', primary_raw_material: 'Clay', status: 'completed' },
      { batch_id: 'KSH-103', factory_id: fId.ceramic, product_type: 'ceramic', units: 600, start_date: '2026-01-20', primary_raw_material: 'Porcelain', status: 'completed' },
      { batch_id: 'KSH-104', factory_id: fId.ceramic, product_type: 'ceramic', units: 1500, start_date: '2026-03-01', primary_raw_material: 'Clay', status: 'completed' },
      { batch_id: 'KSH-105', factory_id: fId.ceramic, product_type: 'ceramic', units: 900, start_date: '2026-04-15', primary_raw_material: 'Porcelain', status: 'completed' },
      { batch_id: 'KSH-106', factory_id: fId.ceramic, product_type: 'ceramic', units: 1100, start_date: '2026-05-05', primary_raw_material: 'Clay', status: 'active' },
      { batch_id: 'SNK-005', factory_id: fId.food, product_type: 'food', units: 5000, start_date: '2025-11-01', primary_raw_material: 'Potatoes', status: 'completed' },
      { batch_id: 'SNK-006', factory_id: fId.food, product_type: 'food', units: 8000, start_date: '2025-12-15', primary_raw_material: 'Rice Flour', status: 'completed' },
      { batch_id: 'SNK-007', factory_id: fId.food, product_type: 'food', units: 6000, start_date: '2026-02-01', primary_raw_material: 'Chickpea Flour', status: 'completed' },
      { batch_id: 'SNK-008', factory_id: fId.food, product_type: 'food', units: 4500, start_date: '2026-03-10', primary_raw_material: 'Potatoes', status: 'completed' },
      { batch_id: 'SNK-009', factory_id: fId.food, product_type: 'food', units: 7000, start_date: '2026-04-20', primary_raw_material: 'Rice Flour', status: 'completed' },
      { batch_id: 'SNK-010', factory_id: fId.food, product_type: 'food', units: 5500, start_date: '2026-05-10', primary_raw_material: 'Chickpea Flour', status: 'active' },
    ]

    await Promise.all(batchDataList.map(b => setDoc(doc(db, 'batches', b.batch_id), b)))

    const allResources = [
      { col: 'water_entries', data: { batch_id: 'GRM-241', litres: 45000, source: 'municipal', date: '2025-10-05', notes: 'Standard supply' } },
      { col: 'water_entries', data: { batch_id: 'GRM-241', litres: 12000, source: 'borewell', date: '2025-10-08' } },
      { col: 'electricity_entries', data: { batch_id: 'GRM-241', kwh: 4800, solar_kwh: 0, date: '2025-10-10' } },
      { col: 'electricity_entries', data: { batch_id: 'GRM-241', kwh: 3200, solar_kwh: 800, date: '2025-10-15' } },
      { col: 'waste_entries', data: { batch_id: 'GRM-241', kg: 180, waste_type: 'fabric_offcuts', disposal_method: 'recycler', date: '2025-10-12' } },
      { col: 'water_entries', data: { batch_id: 'GRM-242', litres: 162000, source: 'municipal', date: '2025-11-12', notes: 'High usage' } },
      { col: 'water_entries', data: { batch_id: 'GRM-242', litres: 30000, source: 'tanker', date: '2025-11-15', tanker_cost_per_litre: 15 } },
      { col: 'electricity_entries', data: { batch_id: 'GRM-242', kwh: 7200, solar_kwh: 0, date: '2025-11-18' } },
      { col: 'fuel_entries', data: { batch_id: 'GRM-242', amount: 80, fuel_type: 'diesel', date: '2025-11-14', notes: 'Generator for power cut' } },
      { col: 'waste_entries', data: { batch_id: 'GRM-242', kg: 250, waste_type: 'fabric_offcuts', disposal_method: 'landfill', date: '2025-11-16' } },
      { col: 'waste_entries', data: { batch_id: 'GRM-242', kg: 40, waste_type: 'mixed', disposal_method: 'recycler', date: '2025-11-18' } },
      { col: 'water_entries', data: { batch_id: 'GRM-243', litres: 38000, source: 'municipal', date: '2025-12-20' } },
      { col: 'electricity_entries', data: { batch_id: 'GRM-243', kwh: 3500, solar_kwh: 1200, date: '2025-12-22' } },
      { col: 'waste_entries', data: { batch_id: 'GRM-243', kg: 120, waste_type: 'fabric_offcuts', disposal_method: 'recycler', date: '2025-12-23' } },
      { col: 'water_entries', data: { batch_id: 'GRM-244', litres: 72000, source: 'borewell', date: '2026-01-15' } },
      { col: 'water_entries', data: { batch_id: 'GRM-244', litres: 10000, source: 'tanker', date: '2026-01-18', tanker_cost_per_litre: 12 } },
      { col: 'electricity_entries', data: { batch_id: 'GRM-244', kwh: 6500, solar_kwh: 500, date: '2026-01-20' } },
      { col: 'fuel_entries', data: { batch_id: 'GRM-244', amount: 60, fuel_type: 'diesel', date: '2026-01-17' } },
      { col: 'waste_entries', data: { batch_id: 'GRM-244', kg: 300, waste_type: 'fabric_offcuts', disposal_method: 'recycler', date: '2026-01-19' } },
      { col: 'waste_entries', data: { batch_id: 'GRM-244', kg: 50, waste_type: 'chemical', disposal_method: 'landfill', date: '2026-01-20' } },
      { col: 'water_entries', data: { batch_id: 'GRM-245', litres: 25000, source: 'borewell', date: '2026-02-08' } },
      { col: 'electricity_entries', data: { batch_id: 'GRM-245', kwh: 2000, solar_kwh: 1800, date: '2026-02-10' } },
      { col: 'waste_entries', data: { batch_id: 'GRM-245', kg: 90, waste_type: 'fabric_offcuts', disposal_method: 'recycler', date: '2026-02-11' } },
      { col: 'water_entries', data: { batch_id: 'GRM-246', litres: 45000, source: 'municipal', date: '2026-03-01' } },
      { col: 'water_entries', data: { batch_id: 'GRM-246', litres: 8000, source: 'borewell', date: '2026-03-05' } },
      { col: 'electricity_entries', data: { batch_id: 'GRM-246', kwh: 5500, solar_kwh: 2000, date: '2026-03-08' } },
      { col: 'waste_entries', data: { batch_id: 'GRM-246', kg: 200, waste_type: 'fabric_offcuts', disposal_method: 'composted', date: '2026-03-06' } },
      { col: 'water_entries', data: { batch_id: 'GRM-247', litres: 40000, source: 'borewell', date: '2026-04-10' } },
      { col: 'electricity_entries', data: { batch_id: 'GRM-247', kwh: 4200, solar_kwh: 1500, date: '2026-04-12' } },
      { col: 'fuel_entries', data: { batch_id: 'GRM-247', amount: 40, fuel_type: 'diesel', date: '2026-04-11' } },
      { col: 'waste_entries', data: { batch_id: 'GRM-247', kg: 150, waste_type: 'fabric_offcuts', disposal_method: 'recycler', date: '2026-04-13' } },
      { col: 'water_entries', data: { batch_id: 'GRM-248', litres: 35000, source: 'municipal', date: '2026-05-01' } },
      { col: 'electricity_entries', data: { batch_id: 'GRM-248', kwh: 4000, solar_kwh: 1000, date: '2026-05-03' } },
      { col: 'waste_entries', data: { batch_id: 'GRM-248', kg: 100, waste_type: 'fabric_offcuts', disposal_method: 'recycler', date: '2026-05-04' } },
      { col: 'water_entries', data: { batch_id: 'KSH-101', litres: 64000, source: 'borewell', date: '2025-10-10' } },
      { col: 'electricity_entries', data: { batch_id: 'KSH-101', kwh: 2400, solar_kwh: 0, date: '2025-10-15' } },
      { col: 'fuel_entries', data: { batch_id: 'KSH-101', amount: 200, fuel_type: 'coal', date: '2025-10-12', notes: 'Kiln firing' } },
      { col: 'waste_entries', data: { batch_id: 'KSH-101', kg: 400, waste_type: 'mixed', disposal_method: 'landfill', date: '2025-10-14' } },
      { col: 'water_entries', data: { batch_id: 'KSH-102', litres: 84000, source: 'borewell', date: '2025-12-05' } },
      { col: 'water_entries', data: { batch_id: 'KSH-102', litres: 20000, source: 'tanker', date: '2025-12-08', tanker_cost_per_litre: 18 } },
      { col: 'electricity_entries', data: { batch_id: 'KSH-102', kwh: 3600, solar_kwh: 0, date: '2025-12-10' } },
      { col: 'fuel_entries', data: { batch_id: 'KSH-102', amount: 350, fuel_type: 'coal', date: '2025-12-07' } },
      { col: 'waste_entries', data: { batch_id: 'KSH-102', kg: 600, waste_type: 'mixed', disposal_method: 'unknown', date: '2025-12-09' } },
      { col: 'waste_entries', data: { batch_id: 'KSH-102', kg: 100, waste_type: 'chemical', disposal_method: 'landfill', date: '2025-12-10' } },
      { col: 'water_entries', data: { batch_id: 'KSH-103', litres: 30000, source: 'borewell', date: '2026-01-20' } },
      { col: 'electricity_entries', data: { batch_id: 'KSH-103', kwh: 1200, solar_kwh: 600, date: '2026-01-22' } },
      { col: 'fuel_entries', data: { batch_id: 'KSH-103', amount: 150, fuel_type: 'coal', date: '2026-01-21' } },
      { col: 'waste_entries', data: { batch_id: 'KSH-103', kg: 200, waste_type: 'mixed', disposal_method: 'recycler', date: '2026-01-23' } },
      { col: 'water_entries', data: { batch_id: 'KSH-104', litres: 75000, source: 'borewell', date: '2026-03-01' } },
      { col: 'electricity_entries', data: { batch_id: 'KSH-104', kwh: 4500, solar_kwh: 0, date: '2026-03-05' } },
      { col: 'fuel_entries', data: { batch_id: 'KSH-104', amount: 400, fuel_type: 'coal', date: '2026-03-03' } },
      { col: 'waste_entries', data: { batch_id: 'KSH-104', kg: 800, waste_type: 'mixed', disposal_method: 'landfill', date: '2026-03-04' } },
      { col: 'water_entries', data: { batch_id: 'KSH-105', litres: 36000, source: 'borewell', date: '2026-04-15' } },
      { col: 'electricity_entries', data: { batch_id: 'KSH-105', kwh: 1800, solar_kwh: 900, date: '2026-04-18' } },
      { col: 'fuel_entries', data: { batch_id: 'KSH-105', amount: 180, fuel_type: 'coal', date: '2026-04-16' } },
      { col: 'waste_entries', data: { batch_id: 'KSH-105', kg: 250, waste_type: 'mixed', disposal_method: 'recycler', date: '2026-04-17' } },
      { col: 'water_entries', data: { batch_id: 'KSH-106', litres: 40000, source: 'borewell', date: '2026-05-05' } },
      { col: 'electricity_entries', data: { batch_id: 'KSH-106', kwh: 2200, solar_kwh: 500, date: '2026-05-08' } },
      { col: 'fuel_entries', data: { batch_id: 'KSH-106', amount: 200, fuel_type: 'coal', date: '2026-05-06' } },
      { col: 'waste_entries', data: { batch_id: 'KSH-106', kg: 300, waste_type: 'mixed', disposal_method: 'recycler', date: '2026-05-07' } },
      { col: 'water_entries', data: { batch_id: 'SNK-005', litres: 25000, source: 'municipal', date: '2025-11-01' } },
      { col: 'electricity_entries', data: { batch_id: 'SNK-005', kwh: 10000, solar_kwh: 0, date: '2025-11-05' } },
      { col: 'fuel_entries', data: { batch_id: 'SNK-005', amount: 300, fuel_type: 'lpg', date: '2025-11-02', notes: 'Frying' } },
      { col: 'waste_entries', data: { batch_id: 'SNK-005', kg: 500, waste_type: 'food', disposal_method: 'composted', date: '2025-11-03' } },
      { col: 'water_entries', data: { batch_id: 'SNK-006', litres: 32000, source: 'municipal', date: '2025-12-15' } },
      { col: 'water_entries', data: { batch_id: 'SNK-006', litres: 8000, source: 'borewell', date: '2025-12-18' } },
      { col: 'electricity_entries', data: { batch_id: 'SNK-006', kwh: 16000, solar_kwh: 0, date: '2025-12-20' } },
      { col: 'fuel_entries', data: { batch_id: 'SNK-006', amount: 500, fuel_type: 'lpg', date: '2025-12-16' } },
      { col: 'waste_entries', data: { batch_id: 'SNK-006', kg: 800, waste_type: 'food', disposal_method: 'composted', date: '2025-12-17' } },
      { col: 'waste_entries', data: { batch_id: 'SNK-006', kg: 200, waste_type: 'mixed', disposal_method: 'landfill', date: '2025-12-19' } },
      { col: 'water_entries', data: { batch_id: 'SNK-007', litres: 18000, source: 'borewell', date: '2026-02-01' } },
      { col: 'electricity_entries', data: { batch_id: 'SNK-007', kwh: 9000, solar_kwh: 3000, date: '2026-02-05' } },
      { col: 'fuel_entries', data: { batch_id: 'SNK-007', amount: 250, fuel_type: 'lpg', date: '2026-02-02' } },
      { col: 'waste_entries', data: { batch_id: 'SNK-007', kg: 400, waste_type: 'food', disposal_method: 'composted', date: '2026-02-03' } },
      { col: 'water_entries', data: { batch_id: 'SNK-008', litres: 15000, source: 'municipal', date: '2026-03-10' } },
      { col: 'water_entries', data: { batch_id: 'SNK-008', litres: 12000, source: 'tanker', date: '2026-03-12', tanker_cost_per_litre: 20, notes: 'Shortage period' } },
      { col: 'electricity_entries', data: { batch_id: 'SNK-008', kwh: 8000, solar_kwh: 0, date: '2026-03-15' } },
      { col: 'fuel_entries', data: { batch_id: 'SNK-008', amount: 350, fuel_type: 'lpg', date: '2026-03-11' } },
      { col: 'waste_entries', data: { batch_id: 'SNK-008', kg: 350, waste_type: 'food', disposal_method: 'composted', date: '2026-03-13' } },
      { col: 'waste_entries', data: { batch_id: 'SNK-008', kg: 150, waste_type: 'mixed', disposal_method: 'recycler', date: '2026-03-14' } },
      { col: 'water_entries', data: { batch_id: 'SNK-009', litres: 28000, source: 'municipal', date: '2026-04-20' } },
      { col: 'electricity_entries', data: { batch_id: 'SNK-009', kwh: 12000, solar_kwh: 4000, date: '2026-04-25' } },
      { col: 'fuel_entries', data: { batch_id: 'SNK-009', amount: 400, fuel_type: 'lpg', date: '2026-04-21' } },
      { col: 'waste_entries', data: { batch_id: 'SNK-009', kg: 600, waste_type: 'food', disposal_method: 'composted', date: '2026-04-22' } },
      { col: 'water_entries', data: { batch_id: 'SNK-010', litres: 20000, source: 'municipal', date: '2026-05-10' } },
      { col: 'electricity_entries', data: { batch_id: 'SNK-010', kwh: 8000, solar_kwh: 2000, date: '2026-05-12' } },
      { col: 'fuel_entries', data: { batch_id: 'SNK-010', amount: 300, fuel_type: 'lpg', date: '2026-05-11' } },
      { col: 'waste_entries', data: { batch_id: 'SNK-010', kg: 400, waste_type: 'food', disposal_method: 'composted', date: '2026-05-12' } },
    ]

    await Promise.all(allResources.map(r => addDoc(collection(db, r.col), r.data)))
  },
}
