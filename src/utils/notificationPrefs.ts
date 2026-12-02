export interface NotificationSettingsState {
  dailySeva: boolean;
  tomorrowSeva: boolean;
  ekadashi: boolean;
  announcements: boolean;
  sadhanaAudit: boolean;
  sound: boolean;
  vibrate: boolean;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettingsState = {
  dailySeva: true,
  tomorrowSeva: true,
  ekadashi: true,
  announcements: true,
  sadhanaAudit: true,
  sound: true,
  vibrate: true,
};

export const NOTIFICATION_SETTINGS_STORAGE_KEY = 'advaita_voice_notification_settings_v1';
export const NOTIFICATION_SETTINGS_UPDATED_EVENT = 'advaita_notification_settings_updated';

export const getNotificationSettings = (): NotificationSettingsState => {
  try {
    const saved = localStorage.getItem(NOTIFICATION_SETTINGS_STORAGE_KEY);
    if (!saved) return { ...DEFAULT_NOTIFICATION_SETTINGS };
    return { ...DEFAULT_NOTIFICATION_SETTINGS, ...JSON.parse(saved) };
  } catch {
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }
};

export const saveNotificationSettings = (settings: NotificationSettingsState): void => {
  try {
    localStorage.setItem(NOTIFICATION_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    window.dispatchEvent(
      new CustomEvent<NotificationSettingsState>(NOTIFICATION_SETTINGS_UPDATED_EVENT, {
        detail: settings,
      }),
    );
  } catch {
    // Ignore quota errors
  }
};

/**
 * Format Date in local calendar time as YYYY-MM-DD (never UTC-shifted).
 */
export const formatLocalYMD = (date: Date = new Date()): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

/**
 * Compute integer calendar day difference: targetYmd - baseDate (0 = today, 1 = tomorrow).
 */
export const diffDaysLocal = (targetYmd: string, baseDate: Date = new Date()): number => {
  const [y, m, d] = targetYmd.split('-').map(Number);
  if (!y || !m || !d) return NaN;
  const targetMidnight = new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
  const baseMidnight = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate(),
    0,
    0,
    0,
    0,
  ).getTime();
  return Math.round((targetMidnight - baseMidnight) / 86_400_000);
};
