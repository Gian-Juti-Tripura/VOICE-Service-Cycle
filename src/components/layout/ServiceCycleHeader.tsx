import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Calendar, Users, Briefcase, Shield, UserCheck, ShieldAlert } from 'lucide-react';

export const ServiceCycleHeader: React.FC<{ title?: string; subtitle?: string }> = ({ 
  title, 
  subtitle 
}) => {
  const { role } = useAuth();
  const { language } = useLanguage();
  const location = useLocation();

  const isAdmin = role === 'ADMIN';

  const NAV_ITEMS = [
    {
      to: '/service-cycle',
      labelEn: 'My Duties',
      labelBn: 'আমার সেবা',
      icon: UserCheck,
      show: true,
    },
    {
      to: '/manager',
      labelEn: 'Daily Roster',
      labelBn: 'দৈনিক রোস্টার',
      icon: Calendar,
      show: true,
    },
    {
      to: '/manager/emergency',
      labelEn: 'Emergency Chart (≤6)',
      labelBn: 'জরুরী চার্ট (≤৬)',
      icon: ShieldAlert,
      show: true,
      isEmergency: true,
    },
    {
      to: '/manager/members',
      labelEn: 'Devotees',
      labelBn: 'ভক্তবৃন্দ',
      icon: Users,
      show: true,
    },
    {
      to: '/manager/services',
      labelEn: 'Services',
      labelBn: 'সেবাসমূহ',
      icon: Briefcase,
      show: true,
    },
    {
      to: '/manager/settings',
      labelEn: 'Admin Settings',
      labelBn: 'অ্যাডমিন সেটিংস',
      icon: Shield,
      show: isAdmin,
    },
  ];

  return (
    <div className="space-y-3.5 mb-5">
      {/* Clean Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {title || (language === 'bn' ? 'সেবাক্রম পোর্টাল' : 'Seva Cycle')}
          </h1>
          {subtitle && (
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-200/80 dark:border-slate-700 w-fit">
          {role === 'ADMIN' ? 'Admin' : role === 'INTERNAL_MANAGER' ? 'Manager' : 'Seva'}
        </span>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto p-1 bg-slate-100/90 dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800">
        {NAV_ITEMS.filter(item => item.show).map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.to || 
            (item.to === '/manager/members' && (location.pathname.startsWith('/manager/members') || location.pathname.startsWith('/members'))) ||
            (item.to === '/manager/services' && (location.pathname.startsWith('/manager/services') || location.pathname.startsWith('/services')));

          return (
            <Link
              key={item.to}
              to={item.to}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all duration-150 shrink-0 ${
                isActive
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : item.isEmergency
                  ? 'text-amber-700 dark:text-amber-300 hover:bg-amber-500/10'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-white/60 dark:hover:bg-slate-800/50'
              }`}
            >
              <Icon size={14} className={isActive ? 'text-amber-600 dark:text-amber-400' : 'opacity-70'} />
              <span>{language === 'bn' ? item.labelBn : item.labelEn}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
};

export default ServiceCycleHeader;
