import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useLang } from '../i18n/LanguageContext.jsx';
import { api } from '../lib/api.js';
import BottomSheet from '../components/BottomSheet.jsx';

const TABS = ['water', 'electricity', 'fuel', 'waste'];

const SOURCES = ['municipal', 'borewell', 'tanker'];
const FUEL_TYPES = ['diesel', 'lpg', 'coal'];
const WASTE_TYPES = ['fabric_offcuts', 'chemical', 'food', 'mixed'];
const DISPOSAL_METHODS = ['landfill', 'recycler', 'composted', 'unknown'];

const TODAY = new Date().toISOString().split('T')[0];

export default function BatchDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useLang();
  const [batch, setBatch] = useState(null);
  const [activeTab, setActiveTab] = useState('water');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [completing, setCompleting] = useState(false);

  // Form state
  const [form, setForm] = useState({
    litres: '',
    source: 'municipal',
    tanker_cost_per_litre: '',
    kwh: '',
    solar_kwh: '',
    amount: '',
    fuel_type: 'diesel',
    kg: '',
    waste_type: 'fabric_offcuts',
    disposal_method: 'recycler',
    date: TODAY,
    notes: '',
  });

  const loadBatch = useCallback(() => {
    setLoading(true);
    api.getBatch(id).then(data => {
      setBatch(data);
      // Fuzzy compute running totals
      data.totalWater = data.water?.reduce((s, e) => s + e.litres, 0) || 0;
      data.totalElectricity = data.electricity?.reduce((s, e) => s + e.kwh, 0) || 0;
      data.totalFuel = data.fuel?.reduce((s, e) => s + e.amount, 0) || 0;
      data.totalWaste = data.waste?.reduce((s, e) => s + e.kg, 0) || 0;
      data.hasTanker = data.water?.some(w => w.source === 'tanker') || false;
      setBatch(data);
    }).catch(console.error).finally(() => setLoading(false));
  }, [id]);

  useEffect(() => { loadBatch(); }, [loadBatch]);

  const handleAddEntry = async () => {
    setSaving(true);
    try {
      const data = { ...form, date: form.date || TODAY };
      if (activeTab === 'water') {
        await api.addWater(id, { litres: parseFloat(data.litres), source: data.source, tanker_cost_per_litre: data.source === 'tanker' ? parseFloat(data.tanker_cost_per_litre) || null : null, date: data.date, notes: data.notes });
      } else if (activeTab === 'electricity') {
        await api.addElectricity(id, { kwh: parseFloat(data.kwh), solar_kwh: parseFloat(data.solar_kwh) || 0, date: data.date, notes: data.notes });
      } else if (activeTab === 'fuel') {
        await api.addFuel(id, { amount: parseFloat(data.amount), fuel_type: data.fuel_type, date: data.date, notes: data.notes });
      } else if (activeTab === 'waste') {
        await api.addWaste(id, { kg: parseFloat(data.kg), waste_type: data.waste_type, disposal_method: data.disposal_method, date: data.date, notes: data.notes });
      }
      setSheetOpen(false);
      setForm({
        litres: '', source: 'municipal', tanker_cost_per_litre: '',
        kwh: '', solar_kwh: '',
        amount: '', fuel_type: 'diesel',
        kg: '', waste_type: 'fabric_offcuts', disposal_method: 'recycler',
        date: TODAY, notes: '',
      });
      loadBatch();
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleComplete = async () => {
    if (!confirm('Mark this batch complete and generate Report Card?')) return;
    setCompleting(true);
    try {
      await api.completeBatch(id);
      navigate(`/report/${id}`);
    } catch (err) {
      alert(err.message);
    } finally {
      setCompleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-trace-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!batch) {
    return <div className="text-center py-12 text-gray-500">Batch not found</div>;
  }

  const entries = {
    water: batch.water || [],
    electricity: batch.electricity || [],
    fuel: batch.fuel || [],
    waste: batch.waste || [],
  };

  const totals = {
    water: batch.totalWater || 0,
    electricity: batch.totalElectricity || 0,
    fuel: batch.totalFuel || 0,
    waste: batch.totalWaste || 0,
  };

  const resourceIcons = { water: '💧', electricity: '⚡', fuel: '🔥', waste: '🗑️' };

  return (
    <div className="max-w-lg mx-auto px-4 py-4">
      {/* Batch header */}
      <div className="card mb-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-[#1E293B]">{batch.batch_id}</h1>
            <p className="text-sm text-gray-500">{batch.product_type} · {batch.units?.toLocaleString()} units</p>
            {batch.primary_raw_material && (
              <p className="text-xs text-gray-400 mt-0.5">Raw: {batch.primary_raw_material}</p>
            )}
          </div>
          <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${
            batch.status === 'completed' ? 'bg-trace-50 text-trace-600' : 'bg-amber-50 text-amber-600'
          }`}>
            {batch.status === 'completed' ? t('batch.status_completed') : t('batch.status_active')}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 mb-4 overflow-x-auto pb-1">
        {TABS.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`tab-btn whitespace-nowrap ${activeTab === tab ? 'active' : 'inactive'}`}
          >
            {resourceIcons[tab]} {t(`resources.${tab}`)}
          </button>
        ))}
      </div>

      {/* Resource entries list */}
      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-semibold text-[#1E293B]">{t(`resources.${activeTab}`)}</h2>
            {totals[activeTab] > 0 && (
              <p className="text-xs text-gray-400 mt-0.5">
                {t('resources.total')}: {activeTab === 'electricity' ? `${totals[activeTab]} kWh` : `${totals[activeTab]} ${activeTab === 'water' ? 'L' : activeTab === 'fuel' ? '' : 'kg'}`}
              </p>
            )}
          </div>
          <button
            onClick={() => setSheetOpen(true)}
            className="w-9 h-9 bg-trace-500 text-white rounded-xl flex items-center justify-center"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </div>

        {entries[activeTab].length === 0 ? (
          <div className="text-center py-8 text-gray-400 text-sm">
            <p className="text-3xl mb-2">{resourceIcons[activeTab]}</p>
            <p>{t('resources.no_entries')}</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {entries[activeTab].map((entry, i) => (
              <div key={entry.id || i} className="flex items-center justify-between p-2.5 bg-gray-50 rounded-xl text-sm">
                <div>
                  <p className="font-medium text-[#1E293B]">
                    {activeTab === 'water' && `${entry.litres} L (${entry.source})`}
                    {activeTab === 'electricity' && `${entry.kwh} kWh${entry.solar_kwh ? ` (Solar: ${entry.solar_kwh})` : ''}`}
                    {activeTab === 'fuel' && `${entry.amount} ${entry.fuel_type}`}
                    {activeTab === 'waste' && `${entry.kg} kg ${entry.waste_type} → ${entry.disposal_method}`}
                  </p>
                  <p className="text-xs text-gray-400">{entry.date}{entry.notes ? ` · ${entry.notes}` : ''}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Complete button */}
      {batch.status === 'active' && (
        <button
          onClick={handleComplete}
          disabled={completing}
          className="btn-primary mt-4"
        >
          {completing ? 'Generating...' : t('batch.mark_complete')}
        </button>
      )}
      {batch.status === 'completed' && (
        <button
          onClick={() => navigate(`/report/${id}`)}
          className="btn-primary mt-4"
        >
          {t('report.title')}
        </button>
      )}

      {/* Bottom Sheet Form */}
      <BottomSheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={t(`resources.add_${activeTab}`)}
      >
        <div className="space-y-3">
          {activeTab === 'water' && (
            <>
              <div>
                <label className="label">{t('resources.litres')}</label>
                <input className="input-field" type="number" min="0" placeholder={t('resources.litres_placeholder')} value={form.litres} onChange={e => setForm(p => ({ ...p, litres: e.target.value }))} />
              </div>
              <div>
                <label className="label">{t('resources.source')}</label>
                <select className="select-field" value={form.source} onChange={e => setForm(p => ({ ...p, source: e.target.value }))}>
                  {SOURCES.map(s => <option key={s} value={s}>{t(`resources.${s}`)}</option>)}
                </select>
              </div>
              {form.source === 'tanker' && (
                <div>
                  <label className="label">{t('resources.tanker_cost')}</label>
                  <input className="input-field" type="number" min="0" step="0.01" placeholder="e.g. 15" value={form.tanker_cost_per_litre} onChange={e => setForm(p => ({ ...p, tanker_cost_per_litre: e.target.value }))} />
                </div>
              )}
            </>
          )}

          {activeTab === 'electricity' && (
            <>
              <div>
                <label className="label">{t('resources.kwh')}</label>
                <input className="input-field" type="number" min="0" placeholder={t('resources.kwh_placeholder')} value={form.kwh} onChange={e => setForm(p => ({ ...p, kwh: e.target.value }))} />
              </div>
              <div>
                <label className="label">{t('resources.solar_kwh')}</label>
                <input className="input-field" type="number" min="0" placeholder={t('resources.solar_placeholder')} value={form.solar_kwh} onChange={e => setForm(p => ({ ...p, solar_kwh: e.target.value }))} />
              </div>
            </>
          )}

          {activeTab === 'fuel' && (
            <>
              <div>
                <label className="label">{t('resources.amount')}</label>
                <div className="flex gap-2">
                  <input className="input-field flex-1" type="number" min="0" placeholder="e.g. 40" value={form.amount} onChange={e => setForm(p => ({ ...p, amount: e.target.value }))} />
                </div>
              </div>
              <div>
                <label className="label">{t('resources.fuel_type')}</label>
                <select className="select-field" value={form.fuel_type} onChange={e => setForm(p => ({ ...p, fuel_type: e.target.value }))}>
                  {FUEL_TYPES.map(ft => <option key={ft} value={ft}>{t(`resources.${ft}`)}</option>)}
                </select>
              </div>
            </>
          )}

          {activeTab === 'waste' && (
            <>
              <div>
                <label className="label">{t('resources.kg')}</label>
                <input className="input-field" type="number" min="0" placeholder="e.g. 100" value={form.kg} onChange={e => setForm(p => ({ ...p, kg: e.target.value }))} />
              </div>
              <div>
                <label className="label">{t('resources.waste_type')}</label>
                <select className="select-field" value={form.waste_type} onChange={e => setForm(p => ({ ...p, waste_type: e.target.value }))}>
                  {WASTE_TYPES.map(wt => <option key={wt} value={wt}>{t(`resources.${wt}`)}</option>)}
                </select>
              </div>
              <div>
                <label className="label">{t('resources.disposal')}</label>
                <select className="select-field" value={form.disposal_method} onChange={e => setForm(p => ({ ...p, disposal_method: e.target.value }))}>
                  {DISPOSAL_METHODS.map(dm => <option key={dm} value={dm}>{t(`resources.${dm}`)}</option>)}
                </select>
              </div>
            </>
          )}

          <div>
            <label className="label">{t('resources.date')}</label>
            <input className="input-field" type="date" value={form.date} onChange={e => setForm(p => ({ ...p, date: e.target.value }))} />
          </div>

          <div>
            <label className="label">{t('resources.notes')}</label>
            <input className="input-field" placeholder={t('resources.notes_placeholder')} value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} />
          </div>

          <button onClick={handleAddEntry} disabled={saving} className="btn-primary">
            {saving ? 'Saving...' : t('resources.save')}
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
