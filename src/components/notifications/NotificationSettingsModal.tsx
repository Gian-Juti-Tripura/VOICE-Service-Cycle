import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useLanguage } from '../../context/LanguageContext';
import { dispatchSystemPushNotification } from '../../services/unifiedNotificationService';
import { isPushPermissionGranted, requestPushPermission } from '../../utils/onesignal';
import {
  getNotificationSettings,
  saveNotificationSettings,
  type NotificationSettingsState,
} from '../../utils/notificationPrefs';

export type { NotificationSettingsState };

export const NotificationSettingsModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => {
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const [settings, setSettings] = useState<NotificationSettingsState>(() => getNotificationSettings());
  const [hasPermission, setHasPermission] = useState<boolean>(() => isPushPermissionGranted());
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    saveNotificationSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (isOpen) {
      setSettings(getNotificationSettings());
      setHasPermission(isPushPermissionGranted());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleKey = (key: keyof NotificationSettingsState) => {
    setSettings(prev => ({ ...prev, [key]: !prev[key] }));
    toast.success(isBn ? 'সংরক্ষিত হয়েছে' : 'Saved');
  };

  const handleEnablePermissions = async () => {
    const granted = await requestPushPermission();
    setHasPermission(granted);
    if (granted) {
      toast.success(isBn ? 'পুশ নোটিফিকেশন সক্রিয় হয়েছে' : 'Push notifications enabled');
    } else {
      toast.error(isBn ? 'ব্রাউজার সেটিংস থেকে অনুমতি দিন' : 'Please allow notifications in browser settings');
    }
  };

  const handleTestNotice = async () => {
    setTesting(true);
    await dispatchSystemPushNotification({
      title: isBn ? 'নতুন নোটিশ • সমন্বয়ক' : 'New Notice • Coordinator',
      body: isBn
        ? 'আজ সন্ধ্যায় মন্দির প্রাঙ্গণে সান্ধ্য সংকীর্তন অনুষ্ঠিত হবে।'
        : 'Evening Kirtan and meeting will be held at 8:30 PM.',
      url: '/announcements',
      tag: `test-announcement-${Date.now()}`,
      interactivePermission: true,
      bypassCategoryCheck: true,
    });
    setHasPermission(isPushPermissionGranted());
    setTesting(false);
  };

  const rows: Array<{
    key: keyof NotificationSettingsState;
    labelEn: string;
    labelBn: string;
    descEn: string;
    descBn: string;
  }> = [
    {
      key: 'dailySeva',
      labelEn: 'Daily seva duty (Morning)',
      labelBn: 'দৈনিক সেবা দায়িত্ব (প্রাতঃকাল)',
      descEn: "Today's seva assignment reminder",
      descBn: 'আজকের সেবা রিমাইন্ডার',
    },
    {
      key: 'tomorrowSeva',
      labelEn: "Tomorrow's preview (7:00 PM+)",
      labelBn: 'আগামীকালের সেবা (সন্ধ্যা ৭:০০+)',
      descEn: 'Advance reminder for next day',
      descBn: 'পরদিনের সেবা প্রস্তুতি',
    },
    {
      key: 'ekadashi',
      labelEn: 'Ekadashi & approaching festivals',
      labelBn: 'একাদশী ও আসন্ন উৎসব',
      descEn: 'Alerts 3 days ahead, eve, and day-of',
      descBn: '৩ দিন আগে, আগের দিন ও উৎসবের দিনে',
    },
    {
      key: 'announcements',
      labelEn: 'Incharge notices',
      labelBn: 'ইনচার্জ নোটিশ',
      descEn: 'Alerts when new notices are posted',
      descBn: 'নতুন নোটিশ প্রকাশের সাথে সাথে',
    },
    {
      key: 'sadhanaAudit',
      labelEn: 'Sadhana audit (Fri evening)',
      labelBn: 'সাধনা অডিট (শুক্রবার সন্ধ্যা)',
      descEn: 'Weekly submission reminder',
      descBn: 'সাপ্তাহিক জমা রিমাইন্ডার',
    },
    {
      key: 'sound',
      labelEn: 'Notification bell sound',
      labelBn: 'নোটিফিকেশন ধ্বনি',
      descEn: 'Play chime when alert arrives',
      descBn: 'বিজ্ঞপ্তি এলে মৃদু ঘণ্টা ধ্বনি',
    },
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {isBn ? 'নোটিফিকেশন সেটিংস' : 'Notifications'}
          </h3>
          <button
            onClick={onClose}
            className="p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto flex-1">
          {/* Permission Banner */}
          {!hasPermission ? (
            <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300">
                <AlertCircle size={14} className="shrink-0" />
                <span className="text-[11px] font-medium">
                  {isBn ? 'ডিভাইস পুশ অনুমতি প্রয়োজন' : 'Device push permission required'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleEnablePermissions}
                className="px-2.5 py-1 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[11px] font-semibold cursor-pointer shrink-0"
              >
                {isBn ? 'অনুমতি দিন' : 'Enable'}
              </button>
            </div>
          ) : (
            <div className="px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-2 text-emerald-700 dark:text-emerald-300 text-[11px] font-medium">
              <CheckCircle2 size={14} className="shrink-0" />
              <span>{isBn ? 'ডিভাইস ও ইন-অ্যাপ পুশ সক্রিয়' : 'Device & in-app push active'}</span>
            </div>
          )}

          {/* Settings Toggles */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {rows.map(row => {
              const enabled = settings[row.key];
              return (
                <div key={row.key} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <h4 className="text-xs font-medium text-slate-900 dark:text-white truncate">
                      {isBn ? row.labelBn : row.labelEn}
                    </h4>
                    <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                      {isBn ? row.descBn : row.descEn}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleKey(row.key)}
                    role="switch"
                    aria-checked={enabled}
                    className={`w-9 h-5 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                      enabled ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
                        enabled ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={handleTestNotice}
            disabled={testing}
            className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer disabled:opacity-50"
          >
            {testing ? (isBn ? 'পাঠানো হচ্ছে...' : 'Sending...') : isBn ? 'টেস্ট অ্যালার্ট পাঠান' : 'Send test alert'}
          </button>

          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
          >
            {isBn ? 'সম্পন্ন' : 'Done'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default NotificationSettingsModal;
