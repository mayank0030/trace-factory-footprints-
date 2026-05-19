import { useNavigate } from 'react-router-dom';
import { useLang } from '../i18n/LanguageContext.jsx';

export default function Landing() {
  const navigate = useNavigate();
  const { t, lang, toggleLang } = useLang();

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <div className="max-w-lg mx-auto px-4">
        {/* Top bar */}
        <div className="flex items-center justify-between pt-4 pb-2">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 bg-trace-500 rounded-xl flex items-center justify-center text-white text-sm font-bold">Tr</span>
            <span className="font-bold text-xl text-[#1E293B]">{t('app.name')}</span>
          </div>
          <button
            onClick={toggleLang}
            className="px-3 py-1.5 rounded-lg bg-gray-100 text-sm font-medium text-gray-600"
          >
            {lang === 'en' ? 'हिंदी' : 'EN'}
          </button>
        </div>

        {/* Hero */}
        <div className="mt-8 text-center">
          <h1 className="text-3xl font-extrabold text-[#1E293B] leading-tight">
            {t('landing.hero_title')}
          </h1>
          <p className="mt-4 text-gray-500 text-base leading-relaxed">
            {t('landing.hero_sub')}
          </p>
          <div className="mt-8 space-y-3">
            <button
              onClick={() => navigate('/dashboard')}
              className="btn-primary"
            >
              {t('landing.try_demo')}
            </button>
            <button
              onClick={() => navigate('/judges')}
              className="btn-secondary"
            >
              {t('landing.view_sample')}
            </button>
          </div>
        </div>

        {/* Feature cards */}
        <div className="mt-10 space-y-3">
          {[
            { icon: '📊', title: t('landing.feature1_title'), desc: t('landing.feature1_desc') },
            { icon: '📄', title: t('landing.feature2_title'), desc: t('landing.feature2_desc') },
            { icon: '📱', title: t('landing.feature3_title'), desc: t('landing.feature3_desc') },
          ].map((f, i) => (
            <div key={i} className="card flex items-start gap-3">
              <span className="text-2xl flex-shrink-0">{f.icon}</span>
              <div>
                <h3 className="font-semibold text-[#1E293B]">{f.title}</h3>
                <p className="text-sm text-gray-500 mt-0.5">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Stats strip */}
        <div className="mt-8 grid grid-cols-4 gap-2">
          {[
            { val: '240+', label: t('landing.stats_batches') },
            { val: '98%', label: t('landing.stats_uptime') },
            { val: '3s', label: t('landing.stats_load') },
            { val: '₹0', label: t('landing.stats_free') },
          ].map((s, i) => (
            <div key={i} className="text-center p-3">
              <p className="text-lg font-bold text-trace-500">{s.val}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Built for India */}
        <div className="mt-8 card bg-trace-50 border-trace-100 text-center py-6">
          <p className="text-lg font-bold text-trace-700">{t('landing.built_for')}</p>
          <p className="text-sm text-trace-600 mt-1">{t('landing.built_for_desc')}</p>
        </div>

        {/* Footer */}
        <div className="mt-10 pb-8 text-center">
          <p className="text-xs text-gray-400">{t('landing.footer')}</p>
        </div>
      </div>
    </div>
  );
}
