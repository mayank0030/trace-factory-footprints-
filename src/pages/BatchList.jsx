import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLang } from '../i18n/LanguageContext.jsx';
import { api } from '../lib/api.js';

export default function BatchList() {
  const navigate = useNavigate();
  const { t } = useLang();
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getBatches().then(setBatches).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-trace-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-4">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-[#1E293B]">{t('nav.batches')}</h1>
        <button
          onClick={() => navigate('/batches/new')}
          className="w-9 h-9 bg-trace-500 text-white rounded-xl flex items-center justify-center"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </div>

      {batches.length === 0 ? (
        <div className="card text-center py-12">
          <p className="text-gray-400 text-lg mb-4">📋</p>
          <p className="text-gray-500">{t('dashboard.no_data')}</p>
          <button onClick={() => navigate('/batches/new')} className="btn-primary mt-4 max-w-xs mx-auto">
            {t('batch.create_btn')}
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {batches.map(b => (
            <button
              key={b.id}
              onClick={() => navigate(b.status === 'completed' ? `/report/${b.id}` : `/batches/${b.id}`)}
              className="card w-full text-left flex items-center justify-between active:scale-[0.99] transition-transform"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[#1E293B]">{b.batch_id}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                    b.status === 'completed' ? 'bg-trace-50 text-trace-600' : 'bg-amber-50 text-amber-600'
                  }`}>
                    {b.status === 'completed' ? t('batch.status_completed') : t('batch.status_active')}
                  </span>
                </div>
                <p className="text-sm text-gray-500 mt-0.5">
                  {b.product_type} · {b.units?.toLocaleString()} units · {b.start_date}
                </p>
              </div>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="2">
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
