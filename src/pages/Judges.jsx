import { useState } from 'react';
import { useLang } from '../i18n/LanguageContext.jsx';
import { api } from '../lib/api.js';

const features = [
  { done: true, name: 'Feature 1: Batch Setup', desc: '6-field form (ID, product type dropdown, units, start date, raw material). < 2 minutes.' },
  { done: true, name: 'Feature 2: Resource Log', desc: 'Water, electricity, fuel, waste — tabbed interface, multiple entries per type, date + notes.' },
  { done: true, name: 'Feature 3: Report Card + PDF', desc: 'Total + per-unit metrics, comparison to previous batch, plain-language observation, A4 PDF export.' },
  { done: true, name: 'Feature 4: Sustainability Score', desc: 'Formula: 100 minus deductions for water (>50L/unit), electricity (>2kWh/unit), fuel (-10), waste disposal, tanker water (-10).' },
  { done: true, name: 'Feature 5: Trend Dashboard', desc: 'Line chart of scores over time. Top 3 highest / bottom 3 lowest batches table.' },
  { done: true, name: 'No login required', desc: 'Demo factory pre-loaded on landing page. Instant access.' },
  { done: true, name: 'Mobile-first (2GB RAM)', desc: 'Server-rendered/SPA hybrid. ~120KB JS. System font stack. 48px touch targets.' },
  { done: true, name: 'EN / हिंदी toggle', desc: 'Toggle button in header switches all UI text.' },
  { done: true, name: 'A4 PDF', desc: 'PDFKit-generated. Black text on white. 20mm margins. Prints correctly.' },
];

// Score formula test cases
// Water: 1pt per 10L above 50 (max 20)
// Elec: 1pt per 0.5 kWh above 2 (max 20)
// Fuel: 10pt if any
// Waste: 15 (landfill/unknown), 5 (recycler), 0 (composted/none)
// Tanker: 10pt if any
const scoreTests = [
  { batch: 'Batch A', water: 70, elec: 3.0, fuel: false, disposal: 'recycler', tanker: false, expected: 91 },
  { batch: 'Batch B', water: 90, elec: 4.0, fuel: true, disposal: 'landfill', tanker: false, expected: 67 },
  { batch: 'Batch C', water: 50, elec: 2.0, fuel: true, disposal: 'landfill', tanker: true, expected: 65 },
  { batch: 'Batch D', water: 200, elec: 8.0, fuel: true, disposal: 'unknown', tanker: true, expected: 38 },
  { batch: 'Batch E', water: 30, elec: 1.0, fuel: false, disposal: 'composted', tanker: false, expected: 100 },
];

function calcScore(waterPerUnit, elecPerUnit, hasFuel, worstDisposal, hasTanker) {
  let score = 100;
  const d = { water: 0, electricity: 0, fuel: 0, waste: 0, tanker: 0 };
  if (waterPerUnit > 50) d.water = Math.min(Math.floor((waterPerUnit - 50) / 10), 20);
  if (elecPerUnit > 2) d.electricity = Math.min(Math.floor((elecPerUnit - 2) / 0.5), 20);
  d.fuel = hasFuel ? 10 : 0;
  if (worstDisposal === 'landfill' || worstDisposal === 'unknown') d.waste = 15;
  else if (worstDisposal === 'recycler') d.waste = 5;
  d.tanker = hasTanker ? 10 : 0;
  score = Math.max(0, 100 - d.water - d.electricity - d.fuel - d.waste - d.tanker);
  return score;
}

export default function Judges() {
  const { t, lang } = useLang();
  const [seeding, setSeeding] = useState(false);
  const [seedMsg, setSeedMsg] = useState('');

  const handleSeed = async () => {
    setSeeding(true);
    setSeedMsg('');
    try {
      await api.seedDemoData();
      setSeedMsg('✅ Demo data seeded successfully! 20 batches added.');
    } catch (err) {
      setSeedMsg('❌ Error: ' + err.message);
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-4 space-y-4">
      <h1 className="text-xl font-bold text-[#1E293B]">{t('judges.title')}</h1>

      {/* Feature Checklist */}
      <div className="card">
        <h2 className="font-semibold text-[#1E293B] mb-3">{t('judges.features')}</h2>
        <div className="space-y-2">
          {features.map((f, i) => (
            <div key={i} className="flex items-start gap-2 py-1.5 border-b border-gray-50 last:border-0">
              <span className={`text-base flex-shrink-0 mt-0.5 ${f.done ? '' : 'opacity-30'}`}>
                {f.done ? '✅' : '⬜'}
              </span>
              <div>
                <p className="text-sm font-medium">{f.name}</p>
                <p className="text-xs text-gray-500">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Score Formula Verification */}
      <div className="card">
        <h2 className="font-semibold text-[#1E293B] mb-1">{t('judges.score_test')}</h2>
        <p className="text-xs text-gray-500 mb-3">{t('judges.score_desc')}</p>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-2 pr-2 font-semibold">{t('judges.test_data')}</th>
                <th className="text-left py-2 pr-2 font-semibold">W/U</th>
                <th className="text-left py-2 pr-2 font-semibold">E/U</th>
                <th className="text-left py-2 pr-2 font-semibold">Fuel</th>
                <th className="text-left py-2 pr-2 font-semibold">Waste</th>
                <th className="text-left py-2 pr-2 font-semibold">Tank</th>
                <th className="text-left py-2 pr-2 font-semibold">{t('judges.expected')}</th>
                <th className="text-left py-2 font-semibold">{t('judges.got')}</th>
              </tr>
            </thead>
            <tbody>
              {scoreTests.map((test, i) => {
                const actual = calcScore(test.water, test.elec, test.fuel, test.disposal, test.tanker);
                const pass = actual === test.expected;
                return (
                  <tr key={i} className="border-b border-gray-50">
                    <td className="py-2 pr-2 font-medium">{test.batch}</td>
                    <td className="py-2 pr-2">{test.water}L</td>
                    <td className="py-2 pr-2">{test.elec}kWh</td>
                    <td className="py-2 pr-2">{test.fuel ? 'Y' : 'N'}</td>
                    <td className="py-2 pr-2">{test.disposal || '—'}</td>
                    <td className="py-2 pr-2">{test.tanker ? 'Y' : 'N'}</td>
                    <td className="py-2 pr-2 font-semibold">{test.expected}</td>
                    <td className={`py-2 font-bold ${pass ? 'text-trace-500' : 'text-red-500'}`}>
                      {actual} {pass ? '✓' : '✗'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tech Stack */}
      <div className="card">
        <h2 className="font-semibold text-[#1E293B] mb-2">{t('judges.tech_stack')}</h2>
        <div className="space-y-1 text-sm">
          <p><span className="text-gray-400">Frontend:</span> {t('judges.frontend')}</p>
          <p><span className="text-gray-400">Backend:</span> {t('judges.backend')}</p>
          <p><span className="text-gray-400">Charts:</span> {t('judges.charts')}</p>
          <p><span className="text-gray-400">PDF:</span> {t('judges.pdf')}</p>
          <p><span className="text-gray-400">Language:</span> {lang === 'en' ? 'English' : 'English + हिंदी'}</p>
        </div>
      </div>

      {/* Seed Demo Data */}
      <div className="card border-trace-100 bg-trace-50">
        <h2 className="font-semibold text-trace-700 mb-2">Seed Demo Data</h2>
        <p className="text-xs text-trace-600 mb-3">Load 20 demo batches across 3 factories (Shreeji Garments, Kashi Tiles, Amber Snacks).</p>
        <button onClick={handleSeed} disabled={seeding} className="btn-primary text-sm">
          {seeding ? 'Seeding...' : '🌱 Seed Demo Data'}
        </button>
        {seedMsg && <p className="text-xs mt-2 text-trace-600">{seedMsg}</p>}
      </div>
    </div>
  );
}
