import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLang } from '../i18n/LanguageContext.jsx';
import { api } from '../lib/api.js';

const PRODUCT_TYPES = ['garment', 'leather', 'food', 'ceramic', 'paper', 'other'];

export default function BatchNew() {
  const navigate = useNavigate();
  const { t } = useLang();
  const [form, setForm] = useState({
    batch_id: '',
    product_type: '',
    units: '',
    start_date: new Date().toISOString().split('T')[0],
    primary_raw_material: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.batch_id || !form.product_type || !form.units) {
      setError('Batch ID, Product Type, and Units are required');
      return;
    }
    setSaving(true);
    try {
      const result = await api.createBatch({
        ...form,
        units: parseInt(form.units),
      });
      navigate(`/batches/${result.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-4">
      <h1 className="text-xl font-bold text-[#1E293B] mb-4">{t('batch.create_title')}</h1>

      <form onSubmit={handleSubmit} className="card space-y-4">
        <div>
          <label className="label">{t('batch.batch_id')}</label>
          <input
            className="input-field"
            placeholder={t('batch.batch_id_placeholder')}
            value={form.batch_id}
            onChange={e => setForm(p => ({ ...p, batch_id: e.target.value }))}
            autoFocus
          />
        </div>

        <div>
          <label className="label">{t('batch.product_type')}</label>
          <select
            className="select-field"
            value={form.product_type}
            onChange={e => setForm(p => ({ ...p, product_type: e.target.value }))}
          >
            <option value="">Select product type</option>
            {PRODUCT_TYPES.map(pt => (
              <option key={pt} value={pt}>{t(`batch.products.${pt}`)}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="label">{t('batch.units')}</label>
          <input
            className="input-field"
            type="number"
            min="1"
            placeholder={t('batch.units_placeholder')}
            value={form.units}
            onChange={e => setForm(p => ({ ...p, units: e.target.value }))}
          />
        </div>

        <div>
          <label className="label">{t('batch.start_date')}</label>
          <input
            className="input-field"
            type="date"
            value={form.start_date}
            onChange={e => setForm(p => ({ ...p, start_date: e.target.value }))}
          />
        </div>

        <div>
          <label className="label">{t('batch.raw_material')}</label>
          <input
            className="input-field"
            placeholder={t('batch.raw_material_placeholder')}
            value={form.primary_raw_material}
            onChange={e => setForm(p => ({ ...p, primary_raw_material: e.target.value }))}
          />
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 text-sm p-3 rounded-xl">{error}</div>
        )}

        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? 'Creating...' : t('batch.create_btn')}
        </button>
      </form>
    </div>
  );
}
