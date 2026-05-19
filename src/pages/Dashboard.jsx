import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { useLang } from '../i18n/LanguageContext.jsx';
import { api } from '../lib/api.js';
import StatCard from '../components/StatCard.jsx';

export default function Dashboard() {
  const navigate = useNavigate();
  const { t } = useLang();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getDashboard().then(setData).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-trace-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const scoreColor = (s) => {
    if (s >= 75) return 'text-trace-500';
    if (s >= 50) return 'text-amber-500';
    return 'text-red-500';
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-4 space-y-4">
      <h1 className="text-xl font-bold text-[#1E293B]">{t('dashboard.title')}</h1>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 gap-3">
        <StatCard
          label={t('dashboard.total_batches')}
          value={data?.total_batches || 0}
          icon="📦"
          color="text-trace-500"
          bg="bg-trace-50"
        />
        <StatCard
          label={t('dashboard.avg_score')}
          value={data?.avg_score || 0}
          icon="⭐"
          color={scoreColor(data?.avg_score)}
          bg={data?.avg_score >= 75 ? 'bg-green-50' : data?.avg_score >= 50 ? 'bg-amber-50' : 'bg-red-50'}
        />
        <StatCard
          label={t('dashboard.best_batch')}
          value={data?.best_batch?.batch_id || 'N/A'}
          icon="🏆"
          color="text-trace-500"
          bg="bg-trace-50"
        />
        <StatCard
          label={t('dashboard.total_water')}
          value={`${(data?.total_water || 0).toLocaleString()}L`}
          icon="💧"
          color="text-blue-500"
          bg="bg-blue-50"
        />
      </div>

      {/* Trend Line Chart */}
      <div className="card">
        <h2 className="font-semibold text-[#1E293B] mb-3">{t('dashboard.trend_title')}</h2>
        {data?.trend?.length > 1 ? (
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.trend} margin={{ top: 5, right: 5, bottom: 5, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: '#94A3B8' }}
                  tickFormatter={(v) => v ? v.slice(5) : ''}
                />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #E2E8F0' }}
                  labelFormatter={(v) => `Date: ${v}`}
                  formatter={(value, name, props) => [`${value}`, `Score: ${props.payload.batch_id}`]}
                />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="#0D7C66"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#0D7C66' }}
                  activeDot={{ r: 5, fill: '#0D7C66' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="text-sm text-gray-400 py-8 text-center">{t('dashboard.no_data')}</p>
        )}
      </div>

      {/* Top 3 / Bottom 3 */}
      <div className="grid grid-cols-1 gap-3">
        {/* Highest */}
        <div className="card">
          <h2 className="font-semibold text-[#1E293B] mb-2">{t('dashboard.highest')}</h2>
          {data?.top_3?.length > 0 ? (
            <div className="space-y-1">
              {data.top_3.map((b, i) => (
                <button
                  key={b.id}
                  onClick={() => navigate(`/report/${b.id}`)}
                  className="w-full flex items-center justify-between p-2.5 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-trace-50 text-trace-500 text-xs font-bold flex items-center justify-center">
                      {i + 1}
                    </span>
                    <span className="font-medium text-sm">{b.batch_id}</span>
                    <span className="text-xs text-gray-400">{b.product_type}</span>
                  </div>
                  <span className={`font-bold text-sm ${scoreColor(b.score)}`}>{b.score}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400 py-4 text-center">{t('dashboard.no_data')}</p>
          )}
        </div>

        {/* Lowest */}
        <div className="card">
          <h2 className="font-semibold text-[#1E293B] mb-2">{t('dashboard.lowest')}</h2>
          {data?.bottom_3?.length > 0 ? (
            <div className="space-y-1">
              {data.bottom_3.map((b, i) => (
                <button
                  key={b.id}
                  onClick={() => navigate(`/report/${b.id}`)}
                  className="w-full flex items-center justify-between p-2.5 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-red-50 text-red-500 text-xs font-bold flex items-center justify-center">
                      {i + 1}
                    </span>
                    <span className="font-medium text-sm">{b.batch_id}</span>
                    <span className="text-xs text-gray-400">{b.product_type}</span>
                  </div>
                  <span className={`font-bold text-sm ${scoreColor(b.score)}`}>{b.score}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400 py-4 text-center">{t('dashboard.no_data')}</p>
          )}
        </div>
      </div>

      {/* FAB */}
      <button
        onClick={() => navigate('/batches/new')}
        className="fixed bottom-24 right-6 w-14 h-14 bg-trace-500 text-white rounded-2xl shadow-lg flex items-center justify-center active:scale-95 transition-transform z-40"
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
    </div>
  );
}
