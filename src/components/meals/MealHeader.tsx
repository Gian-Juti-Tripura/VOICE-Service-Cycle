import React, { useMemo, useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { 
  LayoutDashboard, Utensils, 
  ShoppingCart, CreditCard, FileSpreadsheet, 
  ChefHat, Sun, Moon, Calendar
} from 'lucide-react';
import { 
  getMembersForMonth,
  getStoredMealOverrides,
  MEAL_MEMBERS_UPDATED_EVENT,
  MEAL_DATA_UPDATED_EVENT
} from '../../data/mealStore';
import { fetchMealCloudState } from '../../services/mealSyncService';
import { getTodayInDhaka } from '../../lib/mealReportingEngine';

interface MealHeaderProps {
  selectedMonth?: string;
  onMonthChange?: (month: string) => void;
}

export const MealHeader: React.FC<MealHeaderProps> = ({ selectedMonth, onMonthChange }) => {
  const { language } = useLanguage();
  const location = useLocation();
  const today = getTodayInDhaka();
  const [todayMembers, setTodayMembers] = useState(() => getMembersForMonth(today.monthKey));
  const [allOverrides, setAllOverrides] = useState(() => getStoredMealOverrides());

  useEffect(() => {
    const syncMembers = () => setTodayMembers(getMembersForMonth(today.monthKey));
    const syncData = () => {
      setTodayMembers(getMembersForMonth(today.monthKey));
      setAllOverrides(getStoredMealOverrides());
    };
    window.addEventListener(MEAL_MEMBERS_UPDATED_EVENT, syncMembers);
    window.addEventListener(MEAL_DATA_UPDATED_EVENT, syncData);
    window.addEventListener('storage', syncData);
    void fetchMealCloudState(today.monthKey);
    return () => {
      window.removeEventListener(MEAL_MEMBERS_UPDATED_EVENT, syncMembers);
      window.removeEventListener(MEAL_DATA_UPDATED_EVENT, syncData);
      window.removeEventListener('storage', syncData);
    };
  }, [today.monthKey]);

  // Calculate live cook headcount for today
  const { lunchCount, dinnerCount, totalActive } = useMemo(() => {
    const todayOverrides = new Map<string, { lunch: boolean; dinner: boolean }>();
    allOverrides
      .filter(o => o.date === today.dateStr)
      .forEach(o => todayOverrides.set(o.memberId, { lunch: o.lunch, dinner: o.dinner }));

    let lunch = 0;
    let dinner = 0;

    todayMembers.forEach(m => {
      const o = todayOverrides.get(m.id);
      if (o ? o.lunch : true) lunch++;
      if (o ? o.dinner : true) dinner++;
    });

    return { lunchCount: lunch, dinnerCount: dinner, totalActive: todayMembers.length };
  }, [today.dateStr, todayMembers, allOverrides]);

  const navItems = [
    { path: '/meals', labelEn: 'Dashboard', labelBn: 'ড্যাশবোর্ড', icon: LayoutDashboard },
    { path: '/meals/attendance', labelEn: 'Daily Toggles', labelBn: 'দৈনিক উপস্থিতি', icon: Utensils },
    { path: '/meals/bazar', labelEn: 'Bazar Tracker', labelBn: 'বাজার খরচ', icon: ShoppingCart },
    { path: '/meals/payments', labelEn: 'Payments', labelBn: 'জমা ও ডিপোজিট', icon: CreditCard },
    { path: '/meals/reports', labelEn: 'Monthly Sheet', labelBn: 'মাসিক বিল শিট', icon: FileSpreadsheet },
  ];

  return (
    <div className="space-y-4">
      {/* Minimal Page Header + Live Headcount + Month Picker */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/80 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {language === 'bn' ? 'প্রসাদ ও মিল ব্যবস্থাপনা' : 'Prasad & Meal Management'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {language === 'bn' ? 'ডাইনিং হেডকাউন্ট, বাজার খরচ ও মাসিক হিসাব' : 'Dining headcounts, bazar ledger & monthly billing'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Live Cook's Headcount */}
          <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-amber-500/10 dark:bg-amber-950/40 border border-amber-400/30 text-amber-900 dark:text-amber-200 text-xs font-medium">
            <ChefHat size={14} className="text-amber-700 dark:text-amber-400 shrink-0" />
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
              <Sun size={12} />
              <span>Lunch: {lunchCount}/{totalActive}</span>
            </span>
            <span className="text-slate-400">•</span>
            <span className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-400 font-semibold">
              <Moon size={12} />
              <span>Dinner: {dinnerCount}/{totalActive}</span>
            </span>
          </div>

          {selectedMonth && onMonthChange && (
            <div className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <Calendar size={14} className="text-slate-400 shrink-0" />
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => onMonthChange(e.target.value)}
                className="bg-transparent text-slate-800 dark:text-slate-100 font-mono font-semibold text-xs border-none focus:ring-0 cursor-pointer"
              />
            </div>
          )}
        </div>
      </div>

      {/* Sub Navigation Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto p-1 bg-slate-100/90 dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          const Icon = item.icon;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all shrink-0 ${
                isActive
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-white/60 dark:hover:bg-slate-800/50'
              }`}
            >
              <Icon size={14} className={isActive ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400'} />
              <span>{language === 'bn' ? item.labelBn : item.labelEn}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
};
