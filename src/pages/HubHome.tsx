import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { VisitorWelcomeModal } from '../components/hub/VisitorWelcomeModal';
import { Footer } from '../components/layout/Footer';
import { VOICE_HANDBOOK_DATA } from '../data/voiceHandbookData';
import { HUB_MODULE_SECTIONS, type HubCardAccent, type HubModuleCard } from '../config/hubModules';
import { triggerHaptic } from '../utils/haptics';
import {
  getThemeSettings,
  THEME_UPDATED_EVENT,
  type ThemeSettingsState,
} from '../utils/themeSettings';

const TRANSLUCENT_CARD_STYLES: Record<
  HubCardAccent,
  {
    card: string;
    icon: string;
    titleHover: string;
    chevron: string;
  }
> = {
  amber: {
    card: 'bg-gradient-to-br from-amber-50/65 via-amber-100/55 to-amber-200/80 dark:from-amber-950/20 dark:via-amber-900/35 dark:to-amber-800/55 hover:from-amber-50/90 hover:via-amber-100/80 hover:to-amber-200/95 dark:hover:from-amber-950/35 dark:hover:via-amber-900/50 dark:hover:to-amber-800/70 border-amber-300/80 dark:border-amber-500/35 border-b-2 border-b-amber-400/85 dark:border-b-amber-400/60 hover:border-amber-400 ring-1 ring-inset ring-white/75 dark:ring-white/5',
    icon: 'bg-gradient-to-br from-white/95 via-amber-100/80 to-amber-200/90 dark:from-amber-900/40 dark:to-amber-700/55 border-amber-300/85 dark:border-amber-500/45 shadow-sm',
    titleHover: 'group-hover:text-amber-800 dark:group-hover:text-amber-300',
    chevron: 'text-amber-600/60 group-hover:text-amber-700 dark:text-amber-400/60 dark:group-hover:text-amber-300',
  },
  indigo: {
    card: 'bg-gradient-to-br from-indigo-50/65 via-indigo-100/55 to-indigo-200/80 dark:from-indigo-950/20 dark:via-indigo-900/35 dark:to-indigo-800/55 hover:from-indigo-50/90 hover:via-indigo-100/80 hover:to-indigo-200/95 dark:hover:from-indigo-950/35 dark:hover:via-indigo-900/50 dark:hover:to-indigo-800/70 border-indigo-300/80 dark:border-indigo-500/35 border-b-2 border-b-indigo-400/85 dark:border-b-indigo-400/60 hover:border-indigo-400 ring-1 ring-inset ring-white/75 dark:ring-white/5',
    icon: 'bg-gradient-to-br from-white/95 via-indigo-100/80 to-indigo-200/90 dark:from-indigo-900/40 dark:to-indigo-700/55 border-indigo-300/85 dark:border-indigo-500/45 shadow-sm',
    titleHover: 'group-hover:text-indigo-800 dark:group-hover:text-indigo-300',
    chevron: 'text-indigo-600/60 group-hover:text-indigo-700 dark:text-indigo-400/60 dark:group-hover:text-indigo-300',
  },
  orange: {
    card: 'bg-gradient-to-br from-orange-50/65 via-orange-100/55 to-orange-200/80 dark:from-orange-950/20 dark:via-orange-900/35 dark:to-orange-800/55 hover:from-orange-50/90 hover:via-orange-100/80 hover:to-orange-200/95 dark:hover:from-orange-950/35 dark:hover:via-orange-900/50 dark:hover:to-orange-800/70 border-orange-300/80 dark:border-orange-500/35 border-b-2 border-b-orange-400/85 dark:border-b-orange-400/60 hover:border-orange-400 ring-1 ring-inset ring-white/75 dark:ring-white/5',
    icon: 'bg-gradient-to-br from-white/95 via-orange-100/80 to-orange-200/90 dark:from-orange-900/40 dark:to-orange-700/55 border-orange-300/85 dark:border-orange-500/45 shadow-sm',
    titleHover: 'group-hover:text-orange-800 dark:group-hover:text-orange-300',
    chevron: 'text-orange-600/60 group-hover:text-orange-700 dark:text-orange-400/60 dark:group-hover:text-orange-300',
  },
  rose: {
    card: 'bg-gradient-to-br from-rose-50/65 via-rose-100/55 to-rose-200/80 dark:from-rose-950/20 dark:via-rose-900/35 dark:to-rose-800/55 hover:from-rose-50/90 hover:via-rose-100/80 hover:to-rose-200/95 dark:hover:from-rose-950/35 dark:hover:via-rose-900/50 dark:hover:to-rose-800/70 border-rose-300/80 dark:border-rose-500/35 border-b-2 border-b-rose-400/85 dark:border-b-rose-400/60 hover:border-rose-400 ring-1 ring-inset ring-white/75 dark:ring-white/5',
    icon: 'bg-gradient-to-br from-white/95 via-rose-100/80 to-rose-200/90 dark:from-rose-900/40 dark:to-rose-700/55 border-rose-300/85 dark:border-rose-500/45 shadow-sm',
    titleHover: 'group-hover:text-rose-800 dark:group-hover:text-rose-300',
    chevron: 'text-rose-600/60 group-hover:text-rose-700 dark:text-rose-400/60 dark:group-hover:text-rose-300',
  },
  sky: {
    card: 'bg-gradient-to-br from-sky-50/65 via-sky-100/55 to-sky-200/80 dark:from-sky-950/20 dark:via-sky-900/35 dark:to-sky-800/55 hover:from-sky-50/90 hover:via-sky-100/80 hover:to-sky-200/95 dark:hover:from-sky-950/35 dark:hover:via-sky-900/50 dark:hover:to-sky-800/70 border-sky-300/80 dark:border-sky-500/35 border-b-2 border-b-sky-400/85 dark:border-b-sky-400/60 hover:border-sky-400 ring-1 ring-inset ring-white/75 dark:ring-white/5',
    icon: 'bg-gradient-to-br from-white/95 via-sky-100/80 to-sky-200/90 dark:from-sky-900/40 dark:to-sky-700/55 border-sky-300/85 dark:border-sky-500/45 shadow-sm',
    titleHover: 'group-hover:text-sky-800 dark:group-hover:text-sky-300',
    chevron: 'text-sky-600/60 group-hover:text-sky-700 dark:text-sky-400/60 dark:group-hover:text-sky-300',
  },
  purple: {
    card: 'bg-gradient-to-br from-purple-50/65 via-purple-100/55 to-purple-200/80 dark:from-purple-950/20 dark:via-purple-900/35 dark:to-purple-800/55 hover:from-purple-50/90 hover:via-purple-100/80 hover:to-purple-200/95 dark:hover:from-purple-950/35 dark:hover:via-purple-900/50 dark:hover:to-purple-800/70 border-purple-300/80 dark:border-purple-500/35 border-b-2 border-b-purple-400/85 dark:border-b-purple-400/60 hover:border-purple-400 ring-1 ring-inset ring-white/75 dark:ring-white/5',
    icon: 'bg-gradient-to-br from-white/95 via-purple-100/80 to-purple-200/90 dark:from-purple-900/40 dark:to-purple-700/55 border-purple-300/85 dark:border-purple-500/45 shadow-sm',
    titleHover: 'group-hover:text-purple-800 dark:group-hover:text-purple-300',
    chevron: 'text-purple-600/60 group-hover:text-purple-700 dark:text-purple-400/60 dark:group-hover:text-purple-300',
  },
  emerald: {
    card: 'bg-gradient-to-br from-emerald-50/65 via-emerald-100/55 to-emerald-200/80 dark:from-emerald-950/20 dark:via-emerald-900/35 dark:to-emerald-800/55 hover:from-emerald-50/90 hover:via-emerald-100/80 hover:to-emerald-200/95 dark:hover:from-emerald-950/35 dark:hover:via-emerald-900/50 dark:hover:to-emerald-800/70 border-emerald-300/80 dark:border-emerald-500/35 border-b-2 border-b-emerald-400/85 dark:border-b-emerald-400/60 hover:border-emerald-400 ring-1 ring-inset ring-white/75 dark:ring-white/5',
    icon: 'bg-gradient-to-br from-white/95 via-emerald-100/80 to-emerald-200/90 dark:from-emerald-900/40 dark:to-emerald-700/55 border-emerald-300/85 dark:border-emerald-500/45 shadow-sm',
    titleHover: 'group-hover:text-emerald-800 dark:group-hover:text-emerald-300',
    chevron: 'text-emerald-600/60 group-hover:text-emerald-700 dark:text-emerald-400/60 dark:group-hover:text-emerald-300',
  },
  blue: {
    card: 'bg-gradient-to-br from-blue-50/65 via-blue-100/55 to-blue-200/80 dark:from-blue-950/20 dark:via-blue-900/35 dark:to-blue-800/55 hover:from-blue-50/90 hover:via-blue-100/80 hover:to-blue-200/95 dark:hover:from-blue-950/35 dark:hover:via-blue-900/50 dark:hover:to-blue-800/70 border-blue-300/80 dark:border-blue-500/35 border-b-2 border-b-blue-400/85 dark:border-b-blue-400/60 hover:border-blue-400 ring-1 ring-inset ring-white/75 dark:ring-white/5',
    icon: 'bg-gradient-to-br from-white/95 via-blue-100/80 to-blue-200/90 dark:from-blue-900/40 dark:to-blue-700/55 border-blue-300/85 dark:border-blue-500/45 shadow-sm',
    titleHover: 'group-hover:text-blue-800 dark:group-hover:text-blue-300',
    chevron: 'text-blue-600/60 group-hover:text-blue-700 dark:text-blue-400/60 dark:group-hover:text-blue-300',
  },
  teal: {
    card: 'bg-gradient-to-br from-teal-50/65 via-teal-100/55 to-teal-200/80 dark:from-teal-950/20 dark:via-teal-900/35 dark:to-teal-800/55 hover:from-teal-50/90 hover:via-teal-100/80 hover:to-teal-200/95 dark:hover:from-teal-950/35 dark:hover:via-teal-900/50 dark:hover:to-teal-800/70 border-teal-300/80 dark:border-teal-500/35 border-b-2 border-b-teal-400/85 dark:border-b-teal-400/60 hover:border-teal-400 ring-1 ring-inset ring-white/75 dark:ring-white/5',
    icon: 'bg-gradient-to-br from-white/95 via-teal-100/80 to-teal-200/90 dark:from-teal-900/40 dark:to-teal-700/55 border-teal-300/85 dark:border-teal-500/45 shadow-sm',
    titleHover: 'group-hover:text-teal-800 dark:group-hover:text-teal-300',
    chevron: 'text-teal-600/60 group-hover:text-teal-700 dark:text-teal-400/60 dark:group-hover:text-teal-300',
  },
};

export const HubHome: React.FC = () => {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const [themeSettings, setThemeSettings] = useState<ThemeSettingsState>(() => getThemeSettings());

  useEffect(() => {
    const handleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<ThemeSettingsState>;
      if (customEvent.detail) {
        setThemeSettings(customEvent.detail);
      }
    };
    window.addEventListener(THEME_UPDATED_EVENT, handleUpdate);
    return () => window.removeEventListener(THEME_UPDATED_EVENT, handleUpdate);
  }, []);

  const isBn = language === 'bn';

  const openRoute = (route: string) => {
    triggerHaptic('selection');
    navigate(route);
  };

  const renderCard = (card: HubModuleCard) => {
    const style = TRANSLUCENT_CARD_STYLES[card.accent];

    return (
      <button
        key={card.id}
        onClick={() => openRoute(card.route)}
        className={`group p-2.5 sm:p-3.5 lg:p-4 rounded-xl border backdrop-blur-md shadow-sm hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 flex flex-col lg:flex-row items-start lg:items-center text-left justify-between lg:justify-start gap-2 lg:gap-3.5 cursor-pointer h-full ${style.card}`}
      >
        <div
          className={`w-8 h-8 sm:w-10 sm:h-10 lg:w-12 lg:h-12 rounded-lg lg:rounded-xl border flex items-center justify-center p-1 lg:p-1.5 shrink-0 transition-transform duration-200 group-hover:scale-105 ${style.icon}`}
        >
          <img
            src={card.iconSrc}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="w-6 h-6 sm:w-7 sm:h-7 lg:w-8 lg:h-8 object-contain drop-shadow-sm transition-transform duration-200 group-hover:scale-110"
          />
        </div>

        <div className="w-full min-w-0 flex-1">
          <h3
            className={`text-[11px] sm:text-[13px] lg:text-[15px] font-semibold text-slate-900 dark:text-slate-100 tracking-tight leading-tight truncate transition-colors ${style.titleHover}`}
          >
            {isBn ? card.titleBn : card.titleEn}
          </h3>
          <p className="text-[9.5px] sm:text-[11px] lg:text-xs text-slate-600/90 dark:text-slate-400 mt-0.5 leading-tight truncate">
            {isBn ? card.subtitleBn : card.subtitleEn}
          </p>
        </div>

        <ChevronRight
          size={16}
          className={`hidden lg:block shrink-0 ml-auto transition-transform duration-200 group-hover:translate-x-0.5 ${style.chevron}`}
        />
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-transparent text-slate-900 dark:text-slate-100 font-sans transition-colors duration-300 pb-0">
      <VisitorWelcomeModal />

      <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-5 lg:py-6 space-y-3 sm:space-y-4 lg:space-y-5">
        {/* ================= FULL FORM + CENTERED LOGO & DEITY ENTRYWAYS ================= */}
        <section
          style={{
            background: 'var(--advaita-hero-bg)',
            borderColor: 'var(--advaita-hero-border)',
            boxShadow: 'var(--advaita-hero-shadow)',
          }}
          className="relative overflow-hidden rounded-2xl py-3.5 px-3 sm:py-5 sm:px-6 md:py-6 md:px-10 text-[var(--advaita-hero-text)] border-2 ring-1 ring-inset ring-white/55 dark:ring-white/10 backdrop-blur-xl transition-all duration-500"
        >
          {/* Low-to-deep tonal depth gradient across the hero */}
          <div
            style={{
              background:
                'linear-gradient(155deg, rgba(255,255,255,0.24) 0%, transparent 48%, var(--advaita-glow) 100%)',
            }}
            className="absolute inset-0 opacity-65 pointer-events-none"
          />
          {themeSettings.lightingEffects && (
            <div
              style={{
                background: 'radial-gradient(circle at 50% 42%, var(--advaita-glow) 0%, transparent 65%)',
              }}
              className="absolute inset-0 opacity-45 pointer-events-none"
            />
          )}

          <div className="relative z-10 flex flex-col items-center text-center space-y-2 md:space-y-3">
            {/* 1-Line Full Form of VOICE Before the Logos */}
            <p
              style={{ color: 'var(--advaita-nav-active-text)' }}
              className="font-full-form text-[9.5px] sm:text-xs md:text-[13px] lg:text-sm font-normal uppercase tracking-[0.11em] sm:tracking-[0.2em] lg:tracking-[0.26em] whitespace-nowrap opacity-95 max-w-full overflow-hidden text-ellipsis"
            >
              {isBn
                ? 'বৈদিক ওয়েসিস ফর ইন্সপায়ারেশন, কালচার অ্যান্ড এডুকেশন'
                : 'Vedic Oasis for Inspiration, Culture & Education'}
            </p>

            {/* Trapezoidal Spiritual Windows Flanking Center Emblem */}
            <div className="w-full flex items-center justify-center gap-3 sm:gap-5 md:gap-7 lg:gap-9 py-0.5 md:py-1">
              {/* Left Spiritual Window: Sri Sri Radha Madhav (portrait 4:5 window ratio) */}
              <div className="deity-window-wrap-left shrink-0">
                <button
                  type="button"
                  onClick={() => openRoute('/explore?tab=darshan&deity=radha_madhav')}
                  aria-label={isBn ? 'শ্রীশ্রী রাধামাধব দর্শন' : 'Sri Sri Radha Madhav Darshan'}
                  title={isBn ? 'শ্রীশ্রী রাধামাধব দর্শন' : 'Sri Sri Radha Madhav'}
                  style={{
                    background:
                      'linear-gradient(135deg, rgba(255,255,255,0.85) 0%, var(--advaita-primary) 50%, var(--advaita-accent) 100%)',
                  }}
                  className="deity-window-left relative w-[68px] h-[84px] sm:w-20 sm:h-24 md:w-28 md:h-32 lg:w-32 lg:h-36 p-[2px] md:p-[3px] active:scale-95 cursor-pointer block"
                >
                  <div className="deity-window-left relative w-full h-full overflow-hidden bg-slate-950">
                    <img
                      src="/assets/sri_sri_radha_madhava.jpg"
                      alt="Sri Sri Radha Madhav"
                      className="w-full h-full object-cover object-top"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-black/15 via-transparent to-white/10 pointer-events-none" />
                  </div>
                </button>
              </div>

              {/* Center Logo: IYF / VOICE Emblem */}
              <div className="relative z-10 flex items-center justify-center shrink-0">
                {themeSettings.lightingEffects && (
                  <>
                    <div className="divine-sunrays-layer1 opacity-25 dark:opacity-50" />
                    <div
                      style={{
                        background: 'linear-gradient(135deg, var(--advaita-primary), var(--advaita-accent))',
                      }}
                      className="absolute -inset-1 rounded-full opacity-50 blur-md animate-glow-aura pointer-events-none"
                    />
                  </>
                )}
                <div
                  style={{
                    boxShadow: '0 4px 18px var(--advaita-glow)',
                    background: 'linear-gradient(135deg, var(--advaita-primary), var(--advaita-accent))',
                  }}
                  className="relative w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 lg:w-[72px] lg:h-[72px] rounded-full p-0.5 md:p-[3px] overflow-hidden"
                >
                  <img
                    src="/assets/iyf_logo.png"
                    alt="Advaita VOICE Hub"
                    className="w-full h-full object-cover rounded-full bg-slate-950 ring-1 ring-white/85"
                  />
                </div>
              </div>

              {/* Right Spiritual Window: Sri Sri Gaura Nitai (portrait 4:5 window ratio) */}
              <div className="deity-window-wrap-right shrink-0">
                <button
                  type="button"
                  onClick={() => openRoute('/explore?tab=darshan&deity=gaura_nitai')}
                  aria-label={isBn ? 'শ্রীশ্রী গৌর নিতাই দর্শন' : 'Sri Sri Gaura Nitai Darshan'}
                  title={isBn ? 'শ্রীশ্রী গৌর নিতাই দর্শন' : 'Sri Sri Gaura Nitai'}
                  style={{
                    background:
                      'linear-gradient(225deg, rgba(255,255,255,0.85) 0%, var(--advaita-primary) 50%, var(--advaita-accent) 100%)',
                  }}
                  className="deity-window-right relative w-[68px] h-[84px] sm:w-20 sm:h-24 md:w-28 md:h-32 lg:w-32 lg:h-36 p-[2px] md:p-[3px] active:scale-95 cursor-pointer block"
                >
                  <div className="deity-window-right relative w-full h-full overflow-hidden bg-slate-950">
                    <img
                      src="/assets/sri_sri_gaura_nitai.jpg"
                      alt="Sri Sri Gaura Nitai"
                      className="w-full h-full object-cover object-top"
                    />
                    <div className="absolute inset-0 bg-gradient-to-l from-black/15 via-transparent to-white/10 pointer-events-none" />
                  </div>
                </button>
              </div>
            </div>

            {/* Title & Classic Latin Italic Motto */}
            <div className="space-y-1">
              <h1
                style={{ backgroundImage: 'var(--advaita-hero-title-gradient)' }}
                className={`text-base sm:text-xl md:text-2xl font-black tracking-wider uppercase leading-tight bg-clip-text text-transparent ${
                  !isBn ? 'font-cinzel' : ''
                }`}
              >
                {isBn ? 'অদ্বৈত ভয়েস হাব' : 'ADVAITA VOICE HUB'}
              </h1>

              <p
                style={{ color: 'var(--advaita-hero-text)' }}
                className="font-motto-italic text-xs sm:text-base md:text-lg lg:text-[20px] font-semibold leading-snug"
              >
                “{isBn ? VOICE_HANDBOOK_DATA.mottoBn : VOICE_HANDBOOK_DATA.mottoEn}”
              </p>
            </div>
          </div>
        </section>

        {/* ================= 3-COLUMN TRANSLUCENT RECTANGULAR CARDS ================= */}
        {HUB_MODULE_SECTIONS.map(section => (
          <section
            key={section.id}
            className="rounded-2xl p-3 sm:p-4 lg:p-5 bg-white/75 dark:bg-slate-900/70 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800/90 ring-1 ring-inset ring-white/80 dark:ring-white/5 shadow-[0_4px_20px_-6px_rgba(15,23,42,0.08)] space-y-2.5 lg:space-y-3.5"
          >
            <h2 className="text-[10.5px] sm:text-xs lg:text-[13px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 px-0.5">
              {isBn ? section.titleBn : section.titleEn}
            </h2>

            <div className="grid grid-cols-3 gap-2 sm:gap-3 lg:gap-4">
              {section.cards.map(renderCard)}
            </div>
          </section>
        ))}
      </div>

      <Footer />
    </div>
  );
};

export default HubHome;
