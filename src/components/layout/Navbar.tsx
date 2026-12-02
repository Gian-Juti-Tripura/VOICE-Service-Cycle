import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  getStoredNotices,
  NOTICES_STORAGE_KEY,
  NOTICES_UPDATED_EVENT,
  type ManagerAnnouncement,
} from '../../utils/noticesStore';
import { diffDaysLocal, formatLocalYMD } from '../../utils/notificationPrefs';
import { isPushPermissionGranted, requestPushPermission } from '../../utils/onesignal';
import { 
  Sun, Moon, Globe, LogOut, User,
  Bell, Menu, X, CheckCircle2,
  Settings, ArrowRight, Calendar, Megaphone, Palette
} from 'lucide-react';
import { NotificationSettingsModal } from '../notifications/NotificationSettingsModal';
import { UserProfileModal } from '../profile/UserProfileModal';
import { ThemeCustomizerModal } from '../theme/ThemeCustomizerModal';
import { getUserProfile, PROFILE_UPDATED_EVENT, type UserProfileState } from '../../utils/userProfile';
import { getThemeSettings, THEME_UPDATED_EVENT, isDarkEffective, type ThemeSettingsState } from '../../utils/themeSettings';
import { CALENDAR_2026_DATA } from '../../data/calendar2026Data';

interface DynamicNotification {
  id: string;
  titleEn: string;
  titleBn: string;
  roleTitleEn?: string;
  roleTitleBn?: string;
  inchargeEn?: string;
  inchargeBn?: string;
  descEn: string;
  descBn: string;
  timeEn: string;
  timeBn: string;
  read: boolean;
  type: 'ANNOUNCEMENT' | 'FESTIVAL' | 'SEVA' | 'EKADASHI';
  priority?: 'HIGH' | 'MEDIUM' | 'NORMAL';
  link: string;
}

const formatCalendarBadgeDate = (dateStr: string, lang: 'en' | 'bn'): string => {
  try {
    const [year, month, day] = dateStr.split('-');
    if (lang === 'bn') {
      const monthsBn = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];
      const bnDigits = ['০','১','২','৩','৪','৫','৬','৭','৮','৯'];
      const dayBn = parseInt(day, 10).toString().replace(/\d/g, d => bnDigits[parseInt(d, 10)]);
      const yearBn = year.replace(/\d/g, d => bnDigits[parseInt(d, 10)]);
      return `${dayBn} ${monthsBn[parseInt(month, 10) - 1]} ${yearBn}`;
    } else {
      const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${day} ${monthsEn[parseInt(month, 10) - 1]} ${year}`;
    }
  } catch {
    return dateStr;
  }
};

const getUpcomingCalendarNotifications = (): DynamicNotification[] => {
  const now = new Date();
  const todayStr = formatLocalYMD(now);

  let upcoming = CALENDAR_2026_DATA.filter(ev => ev.date >= todayStr);
  if (upcoming.length === 0) {
    upcoming = CALENDAR_2026_DATA.slice(0, 3);
  } else if (upcoming.length < 3) {
    upcoming = [...upcoming, ...CALENDAR_2026_DATA.slice(0, 3 - upcoming.length)];
  }

  const selected = upcoming.slice(0, 3);

  const festivalNotifs: DynamicNotification[] = selected.map(ev => {
    const dateEn = formatCalendarBadgeDate(ev.date, 'en');
    const dateBn = formatCalendarBadgeDate(ev.date, 'bn');
    const daysUntil = diffDaysLocal(ev.date, now);
    const isToday = daysUntil === 0;
    const isTomorrow = daysUntil === 1;

    let timeEn = dateEn;
    let timeBn = dateBn;
    if (isToday) {
      timeEn = `Today • ${dateEn}`;
      timeBn = `আজ • ${dateBn}`;
    } else if (isTomorrow) {
      timeEn = `Tomorrow • ${dateEn}`;
      timeBn = `আগামীকাল • ${dateBn}`;
    } else if (daysUntil > 1 && daysUntil <= 7) {
      timeEn = `In ${daysUntil} days • ${dateEn}`;
      timeBn = `${daysUntil} দিন পর • ${dateBn}`;
    }

    return {
      id: `fest_${ev.id}`,
      titleEn: `${ev.nameEn} (${dateEn})`,
      titleBn: `${ev.nameBn} (${dateBn})`,
      descEn: `${ev.fastingEn}${ev.paranaEn ? ` • Parana: ${ev.paranaEn}` : ''}`,
      descBn: `${ev.fastingBn}${ev.paranaBn ? ` • পারণ: ${ev.paranaBn}` : ''}`,
      timeEn,
      timeBn,
      read: false,
      type: (ev.type === 'EKADASHI' ? 'EKADASHI' : 'FESTIVAL') as DynamicNotification['type'],
      priority: ev.type === 'EKADASHI' || (daysUntil >= 0 && daysUntil <= 3) ? 'HIGH' : 'NORMAL',
      link: '/calendar',
    };
  });

  const dailySevaAlert: DynamicNotification = {
    id: 'seva_daily_alert',
    titleEn: 'Daily Seva Duty Roster Active',
    titleBn: 'আজকের সেবাক্রম ও দায়িত্ব সক্রিয়',
    descEn: 'Please check your seva assignment & reporting time in the Service Cycle.',
    descBn: 'সার্ভিস সাইকেলে আপনার আজকের সেবা ও দায়িত্ব দেখে নিন।',
    timeEn: 'Today 6:00 AM',
    timeBn: 'আজ সকাল ৬:০০',
    read: false,
    type: 'SEVA',
    priority: 'NORMAL',
    link: '/service-cycle'
  };

  return [...festivalNotifs, dailySevaAlert];
};

export const Navbar: React.FC = () => {
  const { user, logout, role } = useAuth();
  const { language, toggleLanguage } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [themeSettings, setThemeSettings] = useState<ThemeSettingsState>(() => getThemeSettings());

  useEffect(() => {
    const handleThemeUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<ThemeSettingsState>;
      if (customEvent.detail) {
        setThemeSettings(customEvent.detail);
      }
    };
    window.addEventListener(THEME_UPDATED_EVENT, handleThemeUpdate);
    return () => window.removeEventListener(THEME_UPDATED_EVENT, handleThemeUpdate);
  }, []);

  const fallbackDevoteeName = user?.user_metadata?.full_name || 
                              user?.email?.split('@')[0] || 
                              (language === 'bn' ? 'জ্ঞান জ্যোতি ত্রিপুরা' : 'Gian Juti Tripura');

  const [userProfile, setUserProfile] = useState<UserProfileState>(() => getUserProfile(fallbackDevoteeName));

  // Keep profile synchronized across app
  useEffect(() => {
    const handleProfileUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<UserProfileState>;
      if (customEvent.detail) {
        setUserProfile(customEvent.detail);
      }
    };
    window.addEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdate);
    return () => window.removeEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdate);
  }, []);
  
  const [readNotifIds, setReadNotifIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('advaita_read_notifs') || '[]');
    } catch {
      return [];
    }
  });

  const [storedNotices, setStoredNotices] = useState<ManagerAnnouncement[]>(() => getStoredNotices());
  const [hasPushPerm, setHasPushPerm] = useState<boolean>(() => isPushPermissionGranted());

  useEffect(() => {
    if (notifOpen) {
      setHasPushPerm(isPushPermissionGranted());
    }
  }, [notifOpen]);

  // Listen for real-time + cross-tab notice updates
  useEffect(() => {
    const updateNotices = () => {
      setStoredNotices(getStoredNotices());
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === NOTICES_STORAGE_KEY) {
        updateNotices();
      }
    };
    window.addEventListener(NOTICES_UPDATED_EVENT, updateNotices);
    window.addEventListener('storage', handleStorage);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel('advaita_voice_notices_channel');
        channel.onmessage = updateNotices;
      } catch {
        // Fallback handled via storage event
      }
    }

    return () => {
      window.removeEventListener(NOTICES_UPDATED_EVENT, updateNotices);
      window.removeEventListener('storage', handleStorage);
      if (channel) channel.close();
    };
  }, []);

  // Build combined live notifications (Posted notices at top, then dynamic upcoming festivals & seva)
  const upcomingFestivalNotifs = getUpcomingCalendarNotifications();
  const notifications: DynamicNotification[] = [
    // 1. All real manager posted notices from localStorage
    ...storedNotices.map(n => ({
      id: n.id,
      titleEn: n.titleEn,
      titleBn: n.titleBn,
      roleTitleEn: n.roleTitleEn,
      roleTitleBn: n.roleTitleBn,
      inchargeEn: n.inchargeNameEn,
      inchargeBn: n.inchargeNameBn,
      descEn: n.descEn,
      descBn: n.descBn,
      timeEn: n.date,
      timeBn: n.date,
      read: readNotifIds.includes(n.id),
      type: 'ANNOUNCEMENT' as const,
      priority: n.priority,
      link: '/announcements'
    })),
    // 2. Real dynamic upcoming festivals & seva alerts
    ...upcomingFestivalNotifs.map(f => ({
      ...f,
      read: readNotifIds.includes(f.id)
    }))
  ];

  const isDark = isDarkEffective(themeSettings.mode);

  const unreadCount = notifications.filter(n => !n.read).length;

  const markAllAsRead = () => {
    const allIds = notifications.map(n => n.id);
    setReadNotifIds(allIds);
    localStorage.setItem('advaita_read_notifs', JSON.stringify(allIds));
  };

  const handleNotificationClick = (n: DynamicNotification) => {
    if (!readNotifIds.includes(n.id)) {
      const updated = [...readNotifIds, n.id];
      setReadNotifIds(updated);
      localStorage.setItem('advaita_read_notifs', JSON.stringify(updated));
    }
    setNotifOpen(false);
    navigate(n.link);
  };

  const NAV_LINKS = [
    { to: '/', labelEn: 'Hub Home', labelBn: 'হাব হোম' },
    { to: '/syllabus', labelEn: 'Syllabus', labelBn: 'সিলেবাস' },
    { to: '/sadhana', labelEn: 'Sadhana', labelBn: 'সাধনাপত্র' },
    { to: '/service-cycle', labelEn: 'Service Cycle', labelBn: 'সেবাক্রম' },
    { to: '/management', labelEn: 'Advaita Org', labelBn: 'পরিচালনা' },
    { to: '/explore', labelEn: 'Explore', labelBn: 'এক্সপ্লোর' },
  ];

  const NavLink = ({ to, labelEn, labelBn }: { to: string, labelEn: string, labelBn: string }) => {
    const isActive = location.pathname === to;
    return (
      <Link 
        to={to} 
        onClick={() => setMobileMenuOpen(false)}
        style={{
          color: isActive ? 'var(--advaita-nav-active-text)' : undefined,
          backgroundColor: isActive ? 'var(--advaita-badge-bg)' : undefined,
          borderColor: isActive ? 'var(--advaita-nav-border)' : undefined,
          boxShadow: isActive ? '0 0 12px var(--advaita-glow)' : undefined
        }}
        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-300 ${
          isActive 
            ? 'shadow-xs border font-extrabold' 
            : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/60'
        }`}
      >
        {language === 'bn' ? labelBn : labelEn}
      </Link>
    );
  };

  return (
    <nav 
      style={{
        background: 'var(--advaita-nav-bg)',
        borderColor: 'var(--advaita-nav-border)',
        boxShadow: '0 4px 20px -2px var(--advaita-glow)'
      }}
      className="sticky top-0 z-50 backdrop-blur-2xl backdrop-saturate-150 border-b transition-all duration-500"
    >
      <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-1 sm:gap-2">
        
        {/* Brand Official VOICE Logo */}
        <Link to="/" className="flex items-center gap-1.5 sm:gap-2 min-w-0 group shrink-0">
          <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-0.5 sm:p-1 shadow-sm group-hover:scale-105 transition-all flex items-center justify-center overflow-hidden shrink-0">
            <img 
              src="/voice-logo-transparent.png" 
              className="w-full h-full object-contain dark:hidden" 
              alt="Advaita VOICE Official Logo" 
            />
            <img 
              src="/voice-logo-white.png" 
              className="w-full h-full object-contain hidden dark:block" 
              alt="Advaita VOICE Official Logo" 
            />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[10.5px] sm:text-sm md:text-base font-bold whitespace-nowrap tracking-wide leading-none flex items-center gap-1">
              <span className="brand-text-advaita text-slate-800 dark:text-slate-100">ADVAITA</span>
              <span className="theme-text-gradient font-black tracking-normal">VOICE</span>
            </span>
            <span className="hidden sm:block text-[9px] text-slate-500 dark:text-slate-400 font-medium tracking-widest uppercase mt-1 truncate">
              {language === 'bn' ? 'চট্টগ্রাম বিশ্ববিদ্যালয় শাখা' : 'Chittagong University'}
            </span>
          </div>
        </Link>
        
        {/* Nav Items & Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">

          
          {/* Main Desktop Links */}
          <div className="hidden lg:flex items-center gap-1 mr-2">
            {NAV_LINKS.map(link => (
              <NavLink key={link.to} {...link} />
            ))}
          </div>

          {/* Notification Button */}
          <div className="relative">
            <button 
              onClick={() => setNotifOpen(!notifOpen)}
              className="relative p-1.5 sm:p-2 rounded-xl bg-white/60 hover:bg-white/90 text-slate-700 hover:text-rose-600 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:text-amber-400 transition-all border border-slate-200/60 dark:border-slate-700/60 hover:border-[var(--advaita-primary)] backdrop-blur-md cursor-pointer shadow-2xs"
              title="Notifications"
            >
              <Bell size={15} />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-[9px] font-black text-white flex items-center justify-center animate-pulse shadow-xs">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Notification Modal / Centered Panel */}
            {notifOpen && createPortal(
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-3.5 sm:p-4 animate-fade-in">
                {/* Backdrop Overlay for Dismissal */}
                <div 
                  className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs transition-opacity" 
                  onClick={() => setNotifOpen(false)} 
                />

                {/* Compact Conventional Notifications Modal */}
                <div 
                  className="relative w-full max-w-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl z-10 overflow-hidden animate-scale-in max-h-[85vh] flex flex-col my-auto"
                  onClick={(e) => e.stopPropagation()}
                >
                  
                  {/* Header */}
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {language === 'bn' ? 'বিজ্ঞপ্তি' : 'Notifications'}
                      </h4>
                      {unreadCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-semibold leading-none">
                          {unreadCount}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {unreadCount > 0 && (
                        <button 
                          onClick={markAllAsRead} 
                          className="px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 cursor-pointer"
                        >
                          {language === 'bn' ? 'সব পঠিত' : 'Mark read'}
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setNotifOpen(false);
                          setSettingsOpen(true);
                        }}
                        title="Notification Settings"
                        className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
                      >
                        <Settings size={14} />
                      </button>
                      <button
                        onClick={() => setNotifOpen(false)}
                        title="Close"
                        className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                      >
                        <X size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Permission Bar (Shown only if device push isn't granted yet) */}
                  {!hasPushPerm && (
                    <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/20 flex items-center justify-between gap-2 shrink-0">
                      <span className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
                        {language === 'bn' ? 'ডিভাইস পুশ সতর্কতা চালু করুন' : 'Enable device push alerts'}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await requestPushPermission();
                          setHasPushPerm(ok);
                        }}
                        className="px-2.5 py-1 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[10.5px] font-semibold cursor-pointer shrink-0"
                      >
                        {language === 'bn' ? 'চালু করুন' : 'Allow'}
                      </button>
                    </div>
                  )}

                  {/* Notification Items List */}
                  <div className="p-3 space-y-2 overflow-y-auto flex-1 max-h-[60vh]">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        {language === 'bn' ? 'কোনো নতুন বিজ্ঞপ্তি নেই' : 'No new notifications'}
                      </div>
                    ) : (
                      notifications.map(n => (
                        <div 
                          key={n.id} 
                          onClick={() => handleNotificationClick(n)}
                          className={`p-3 rounded-lg border text-xs transition-colors cursor-pointer ${
                            n.read 
                              ? 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 opacity-80 hover:opacity-100' 
                              : 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 shadow-sm'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                              {n.type === 'ANNOUNCEMENT'
                                ? (language === 'bn' ? n.roleTitleBn : n.roleTitleEn)
                                : n.type === 'FESTIVAL' || n.type === 'EKADASHI'
                                  ? (language === 'bn' ? 'উৎসব' : 'Festival')
                                  : (language === 'bn' ? 'সেবা' : 'Seva')}
                              {n.inchargeBn ? ` • ${language === 'bn' ? n.inchargeBn : n.inchargeEn}` : ''}
                            </span>
                            {!n.read && <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />}
                          </div>

                          <h5 className="font-semibold text-xs text-slate-900 dark:text-white leading-snug">
                            {language === 'bn' ? n.titleBn : n.titleEn}
                          </h5>

                          <p className="text-slate-500 dark:text-slate-400 text-[11px] leading-snug mt-0.5 line-clamp-2">
                            {language === 'bn' ? n.descBn : n.descEn}
                          </p>

                          <div className="flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500 mt-2">
                            <span className="font-mono">{language === 'bn' ? n.timeBn : n.timeEn}</span>
                            <span className="text-emerald-700 dark:text-emerald-400 font-medium inline-flex items-center gap-0.5">
                              <span>{language === 'bn' ? 'দেখুন' : 'View'}</span>
                              <ArrowRight size={10} />
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Footer Links */}
                  <div className="px-4 py-2.5 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 grid grid-cols-2 gap-2 text-xs shrink-0">
                    <Link
                      to="/announcements"
                      onClick={() => setNotifOpen(false)}
                      className="py-1.5 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Megaphone size={12} />
                      <span>{language === 'bn' ? 'সকল নোটিশ' : 'All Notices'}</span>
                    </Link>
                    <Link
                      to="/calendar"
                      onClick={() => setNotifOpen(false)}
                      className="py-1.5 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Calendar size={12} />
                      <span>{language === 'bn' ? 'পঞ্জিকা' : 'Calendar'}</span>
                    </Link>
                  </div>

                </div>
              </div>,
              document.body
            )}
          </div>

          {/* Language Switch Flip Trigger (Flips between BN <-> EN one at a time) */}
          <button 
            onClick={toggleLanguage}
            className="flex items-center gap-1 px-1.5 py-1 sm:px-2.5 sm:py-1.5 rounded-xl bg-white/60 hover:bg-white/90 dark:bg-slate-800/60 dark:hover:bg-slate-800/90 backdrop-blur-md border border-slate-200/60 dark:border-slate-700/60 hover:border-[var(--advaita-primary)] font-bold text-slate-700 dark:text-slate-300 transition-all cursor-pointer active:scale-95 shrink-0 group select-none shadow-2xs"
            title={language === 'bn' ? 'Switch to English (EN)' : 'বাংলায় দেখুন (BN)'}
            aria-label="Flip Language"
          >
            <Globe size={12} style={{ color: 'var(--advaita-primary)' }} className="group-hover:rotate-45 transition-transform duration-300 shrink-0" />
            <span 
              key={language}
              style={{ 
                color: 'var(--advaita-primary)',
                textShadow: '0 0 8px var(--advaita-glow)'
              }}
              className="font-black text-[10px] sm:text-xs tracking-wider uppercase animate-lang-flip inline-block min-w-[16px] text-center"
            >
              {language === 'bn' ? 'BN' : 'EN'}
            </span>
          </button>

          {/* Theme & Visual Style Trigger */}
          <button 
            onClick={() => setThemeModalOpen(true)}
            className="flex items-center gap-1 p-1.5 sm:px-2 sm:py-1.5 rounded-xl bg-white/60 hover:bg-white/90 dark:bg-slate-800/60 dark:hover:bg-slate-800/90 backdrop-blur-md border border-slate-200/60 dark:border-slate-700/60 hover:border-[var(--advaita-primary)] text-slate-700 dark:text-slate-300 transition-all group cursor-pointer shrink-0 shadow-2xs"
            title={language === 'bn' ? 'থিম ও আলোকসজ্জা কাস্টমাইজ করুন' : 'Customize Theme & Effects'}
            aria-label="Customize Theme & Effects"
          >
            <Palette size={13} style={{ color: 'var(--advaita-primary)' }} className="group-hover:rotate-12 transition-transform shrink-0" />
            <span className="hidden sm:inline-flex items-center">
              {isDark ? (
                <Moon size={13} style={{ color: 'var(--advaita-accent)' }} />
              ) : (
                <Sun size={13} style={{ color: 'var(--advaita-accent)' }} />
              )}
            </span>
          </button>

          {/* User Profile Avatar Trigger (Always accessible on Mobile & Desktop) */}
          <button
            onClick={() => setProfileModalOpen(true)}
            style={{
              boxShadow: '0 0 0 2px var(--advaita-primary)'
            }}
            className="relative p-0.5 rounded-full hover:scale-105 active:scale-95 transition-all cursor-pointer group bg-slate-100 dark:bg-slate-800 shrink-0"
            title={language === 'bn' ? `${userProfile.displayName} (প্রোফাইল ও ফটো)` : `Profile: ${userProfile.displayName}`}
            aria-label="Devotee Profile"
          >
            <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-full overflow-hidden shadow-xs bg-slate-100 dark:bg-slate-800">
              <img 
                src={userProfile.avatarUrl} 
                alt={userProfile.displayName}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
              />
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 sm:w-2.5 sm:h-2.5 bg-emerald-500 border-2 border-white dark:border-slate-900 rounded-full" />
          </button>

          {/* User Auth Action Pill (Desktop) */}
          {user ? (
            <div className="hidden sm:flex items-center gap-1 shrink-0">
              <Link 
                to="/member" 
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs font-extrabold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition-colors"
              >
                <CheckCircle2 size={13} />
                <span>{role === 'ADMIN' ? 'Admin' : role === 'INTERNAL_MANAGER' ? 'Manager' : 'Devotee'}</span>
              </Link>

              <button 
                onClick={logout}
                className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 hover:bg-rose-500/20 dark:text-rose-400 transition-colors cursor-pointer"
                title="Logout"
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <Link 
              to="/login"
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 text-white text-xs font-black shadow-xs hover:opacity-95 transition-all shrink-0"
            >
              <User size={13} />
              <span>{language === 'bn' ? 'লগইন' : 'Login'}</span>
            </Link>
          )}

          {/* Mobile Menu Button (3-bar hamburger) */}
          <button 
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-1.5 rounded-xl bg-white/60 hover:bg-white/90 text-slate-600 hover:text-slate-900 dark:bg-slate-800/60 dark:text-slate-300 border border-slate-200/60 dark:border-slate-700/60 hover:border-[var(--advaita-primary)] backdrop-blur-md cursor-pointer shrink-0 transition-colors shadow-2xs"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div 
          style={{
            background: 'var(--advaita-nav-bg)',
            borderColor: 'var(--advaita-nav-border)'
          }}
          className="lg:hidden px-3 pt-2.5 pb-3.5 space-y-2.5 backdrop-blur-2xl backdrop-saturate-150 border-b shadow-lg animate-fade-in"
        >
          <div className="grid grid-cols-2 gap-1.5">
            {NAV_LINKS.map(link => {
              const isActive = location.pathname === link.to;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setMobileMenuOpen(false)}
                  style={
                    isActive
                      ? {
                          color: 'var(--advaita-nav-active-text)',
                          backgroundColor: 'var(--advaita-badge-bg)',
                          borderColor: 'var(--advaita-nav-border)',
                        }
                      : undefined
                  }
                  className={`px-3 py-2 rounded-lg text-xs font-semibold text-center whitespace-nowrap transition-colors border ${
                    isActive
                      ? 'font-bold shadow-sm'
                      : 'bg-white/70 dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                  }`}
                >
                  {language === 'bn' ? link.labelBn : link.labelEn}
                </Link>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between">
            {user ? (
              <div className="flex items-center justify-between w-full gap-2">
                <Link 
                  to={role === 'ADMIN' || role === 'INTERNAL_MANAGER' ? '/manager' : '/service-cycle'} 
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs font-semibold text-emerald-700 dark:text-emerald-300 truncate"
                >
                  <CheckCircle2 size={13} className="shrink-0" />
                  <span className="truncate">{user.email?.split('@')[0] || 'Devotee'} ({role})</span>
                </Link>
                <button 
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <LogOut size={13} />
                  <span>{language === 'bn' ? 'লগআউট' : 'Logout'}</span>
                </button>
              </div>
            ) : (
              <Link 
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold text-center hover:opacity-90 transition-opacity block"
              >
                {language === 'bn' ? 'লগইন করুন' : 'Login'}
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Notification Settings Modal */}
      <NotificationSettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Devotee Profile Modal */}
      <UserProfileModal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
      />

      {/* Theme Customizer Modal */}
      <ThemeCustomizerModal
        isOpen={themeModalOpen}
        onClose={() => setThemeModalOpen(false)}
      />
    </nav>
  );
};

export default Navbar;
