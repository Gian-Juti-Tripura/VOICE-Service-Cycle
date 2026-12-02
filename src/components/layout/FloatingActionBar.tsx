import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowUp } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const FloatingActionBar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { language } = useLanguage();
  const isBn = language === 'bn';
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const checkScroll = () => {
      setShowScrollTop(window.scrollY > 300);
    };
    window.addEventListener('scroll', checkScroll, { passive: true });
    return () => window.removeEventListener('scroll', checkScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBack = () => {
    if (window.history.length > 1 && location.pathname !== '/') {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  const isSubPage = location.pathname !== '/';

  if (!isSubPage && !showScrollTop) {
    return null;
  }

  return (
    <aside
      aria-label="Quick Actions"
      className="fixed bottom-20 md:bottom-6 right-3 sm:right-6 z-40 flex flex-col items-end gap-2.5 pointer-events-none transition-all duration-300 no-print"
    >
      {isSubPage && (
        <button
          onClick={handleBack}
          title={isBn ? 'পেছনে ফিরে যান' : 'Go Back'}
          className="pointer-events-auto flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-lg backdrop-blur-md text-xs font-semibold hover:border-amber-400 hover:text-amber-600 dark:hover:text-amber-400 transition-all cursor-pointer hover:scale-105 active:scale-95"
        >
          <ArrowLeft size={14} className="text-amber-500" />
          <span className="text-[11px] font-bold">{isBn ? 'পেছনে' : 'Back'}</span>
        </button>
      )}

      {showScrollTop && (
        <button
          onClick={scrollToTop}
          title={isBn ? 'উপরে স্ক্রোল করুন' : 'Scroll to Top'}
          className="pointer-events-auto w-9 h-9 rounded-full bg-white/95 dark:bg-slate-900/95 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 shadow-md border border-slate-200 dark:border-slate-700 backdrop-blur-md flex items-center justify-center transition-all duration-150 hover:scale-105 active:scale-95 cursor-pointer"
        >
          <ArrowUp size={16} strokeWidth={2.2} />
        </button>
      )}
    </aside>
  );
};

export default FloatingActionBar;
