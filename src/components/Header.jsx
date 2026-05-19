import { useNavigate } from 'react-router-dom';
import { useLang } from '../i18n/LanguageContext.jsx';

export default function Header() {
  const navigate = useNavigate();
  const { lang, t, toggleLang } = useLang();

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-100 h-14 safe-top">
      <div className="max-w-lg mx-auto h-full px-4 flex items-center justify-between">
        <button onClick={() => navigate('/dashboard')} className="flex items-center gap-2">
          <span className="w-7 h-7 bg-trace-500 rounded-lg flex items-center justify-center text-white text-xs font-bold">Tr</span>
          <span className="font-bold text-lg text-[#1E293B]">{t('app.name')}</span>
        </button>
        <button
          onClick={toggleLang}
          className="px-3 py-1.5 rounded-lg bg-gray-100 text-sm font-medium text-gray-600 active:bg-gray-200 transition-colors"
        >
          {lang === 'en' ? 'हिंदी' : 'EN'}
        </button>
      </div>
    </header>
  );
}
