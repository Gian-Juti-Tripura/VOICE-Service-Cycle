import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { CALENDAR_2026_DATA, type VaishnavaEvent } from '../data/calendar2026Data';
import { supabase } from '../supabase/supabaseClient';
import { calculateDailyAssignments } from '../utils/cycleEngine';
import { localDb } from '../utils/localDb';
import {
  addStoredNotice,
  getStoredNotices,
  upsertExternalNotice,
  type ManagerAnnouncement,
} from '../utils/noticesStore';
import {
  diffDaysLocal,
  formatLocalYMD,
  getNotificationSettings,
} from '../utils/notificationPrefs';
import { getUserProfile } from '../utils/userProfile';

export type NotificationCategory =
  | 'ANNOUNCEMENT'
  | 'FESTIVAL'
  | 'EKADASHI'
  | 'SEVA'
  | 'TOMORROW_SEVA'
  | 'SADHANA';

export interface LiveNotificationDetail {
  title: string;
  body: string;
  url: string;
  tag: string;
  category?: NotificationCategory;
}

export const LIVE_NOTIFICATION_EVENT = 'advaita_live_notification';

const getAppLanguage = (): 'bn' | 'en' => {
  try {
    return localStorage.getItem('voice_lang') === 'bn' ? 'bn' : 'en';
  } catch {
    return 'en';
  }
};

/**
 * Synthesize a clean, pleasant sacred chime using Web Audio API (Zero external MP3 dependencies).
 */
export const playDevotionalChime = (): void => {
  if (typeof window === 'undefined') return;
  const settings = getNotificationSettings();
  if (!settings.sound) return;

  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(880, now);
    gain1.gain.setValueAtTime(0.16, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.75);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1320, now + 0.14);
    gain2.gain.setValueAtTime(0.2, now + 0.14);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.14);
    osc2.stop(now + 1.1);

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1500);
  } catch {
    // Autoplay policies before first user gesture are handled silently
  }
};

export interface PushNotificationPayload {
  title: string;
  body: string;
  icon?: string;
  url?: string;
  tag?: string;
  category?: NotificationCategory;
  interactivePermission?: boolean;
  bypassCategoryCheck?: boolean;
  showInAppBanner?: boolean;
}

const isCategoryEnabled = (category?: NotificationCategory): boolean => {
  if (!category) return true;
  const settings = getNotificationSettings();
  switch (category) {
    case 'ANNOUNCEMENT':
      return settings.announcements;
    case 'FESTIVAL':
    case 'EKADASHI':
      return settings.ekadashi;
    case 'SEVA':
      return settings.dailySeva;
    case 'TOMORROW_SEVA':
      return settings.tomorrowSeva;
    case 'SADHANA':
      return settings.sadhanaAudit;
    default:
      return true;
  }
};

/**
 * Normalize HashRouter URL for both in-app navigation and OS service worker click handling.
 */
const normalizeRoute = (url = '/'): string => {
  if (!url) return '/';
  const cleaned = url.replace(/^\/#/, '');
  return cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
};

/**
 * Dispatch real app notifications:
 * 1) In-app interactive alert banner (always visible while app is open)
 * 2) Native Capacitor local notification (Android / iOS APK)
 * 3) Web / PWA OS system notification (ServiceWorkerRegistration.showNotification or Notification API)
 */
export const dispatchSystemPushNotification = async (payload: PushNotificationPayload): Promise<void> => {
  const {
    title,
    body,
    icon = '/logo.png',
    url = '/',
    tag = 'voice-hub-notif',
    category,
    interactivePermission = false,
    bypassCategoryCheck = false,
    showInAppBanner = true,
  } = payload;

  if (!bypassCategoryCheck && !isCategoryEnabled(category)) {
    return;
  }

  const route = normalizeRoute(url);
  const hashUrl = `/#${route}`;
  const settings = getNotificationSettings();

  // 1. Auditory chime (respecting settings.sound)
  playDevotionalChime();

  // 2. Live in-app clickable banner toast while app is open
  if (showInAppBanner && typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<LiveNotificationDetail>(LIVE_NOTIFICATION_EVENT, {
        detail: { title, body, url: route, tag, category },
      }),
    );
  }

  // 3. Native Capacitor Android/iOS push
  if (Capacitor.isNativePlatform()) {
    try {
      let perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted' && interactivePermission) {
        perm = await LocalNotifications.requestPermissions();
      }
      if (perm.display === 'granted') {
        await LocalNotifications.schedule({
          notifications: [
            {
              id: Math.floor(Date.now() / 1000) % 1_000_000,
              title,
              body,
              schedule: { at: new Date(Date.now() + 200) },
              smallIcon: 'ic_stat_onesignal_default',
              sound: settings.sound ? 'default' : undefined,
              extra: { url: route },
            },
          ],
        });
        return;
      }
    } catch (e) {
      console.error('Capacitor local notification error:', e);
    }
  }

  // 4. Web / PWA System Notification (Desktop & Mobile Browser lock-screen / tray banner)
  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      let perm = Notification.permission;
      // Only prompt browser permission dialog during explicit user actions (e.g. "Enable" / "Send test alert")
      if (perm === 'default' && interactivePermission) {
        perm = await Notification.requestPermission();
      }

      if (perm !== 'granted') return;

      let reg: ServiceWorkerRegistration | undefined;
      if ('serviceWorker' in navigator) {
        try {
          reg = await navigator.serviceWorker.getRegistration();
          if (!reg) {
            reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
          }
          if (reg && !reg.active) {
            await navigator.serviceWorker.ready;
          }
        } catch {
          // Fall back to direct Notification constructor below
        }
      }

      if (reg && 'showNotification' in reg) {
        try {
          await reg.showNotification(title, {
            body,
            icon,
            badge: '/logo.png',
            tag,
            renotify: true,
            vibrate: settings.vibrate ? [180, 90, 180] : undefined,
            data: { url: hashUrl },
          } as NotificationOptions);
          return;
        } catch {
          // Fallback to window.Notification if SW showNotification isn't ready in dev mode
        }
      }

      const notif = new Notification(title, {
        body,
        icon,
        tag,
      });
      notif.onclick = () => {
        window.focus();
        window.location.hash = `#${route}`;
        notif.close();
      };
    } catch (e) {
      console.warn('Web notification dispatch skipped:', e);
    }
  }
};

// Track recent self-published notices by both ID and content fingerprint to avoid realtime self-echo
const recentSelfIds = new Set<string>();
const recentSelfSignatures = new Set<string>();
const makeSignature = (titleEn?: string, titleBn?: string) =>
  `${(titleEn || '').trim().toLowerCase()}|${(titleBn || '').trim().toLowerCase()}`;

const SEEN_REMOTE_KEY = 'advaita_seen_remote_notices_v1';

const getSeenRemoteIds = (): Set<string> => {
  try {
    const raw = localStorage.getItem(SEEN_REMOTE_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
};

const saveSeenRemoteIds = (ids: Set<string>): void => {
  try {
    localStorage.setItem(SEEN_REMOTE_KEY, JSON.stringify(Array.from(ids).slice(-200)));
  } catch {
    // Ignore storage quota errors
  }
};

const mapSupabaseAnnouncement = (row: {
  id: string;
  title_en: string;
  title_bn: string;
  desc_en: string;
  desc_bn: string;
  type?: string;
  is_pinned?: boolean;
  created_at?: string;
}): ManagerAnnouncement => {
  const dateObj = row.created_at ? new Date(row.created_at) : new Date();
  return {
    id: String(row.id),
    roleKey: 'COORDINATOR',
    roleTitleEn: row.type === 'STUDY' ? 'Study Care' : row.type === 'SEVA' ? 'Seva Desk' : 'Ashram Notice',
    roleTitleBn: row.type === 'STUDY' ? 'স্টাডি কেয়ার' : row.type === 'SEVA' ? 'সেবা ডেস্ক' : 'আশ্রম নোটিশ',
    inchargeNameEn: 'VOICE Administration',
    inchargeNameBn: 'ভয়েস প্রশাসন',
    priority: row.is_pinned ? 'HIGH' : 'NORMAL',
    titleEn: row.title_en,
    titleBn: row.title_bn || row.title_en,
    descEn: row.desc_en,
    descBn: row.desc_bn || row.desc_en,
    date: dateObj.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
  };
};

/**
 * Hydrate missed announcements from Supabase and alert on newly published remote notices.
 */
export const syncAnnouncementsFromSupabase = async (): Promise<void> => {
  if (typeof window === 'undefined') return;

  try {
    const { data, error } = await supabase
      .from('announcements')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20);

    if (error || !data || data.length === 0) return;

    const isFirstBootstrap = !localStorage.getItem(SEEN_REMOTE_KEY);
    const seenIds = getSeenRemoteIds();
    const isBn = getAppLanguage() === 'bn';
    const existingLocalIds = new Set(getStoredNotices().map(n => n.id));
    const cutoffMs = Date.now() - 72 * 3600 * 1000;

    let newestUnseen: ManagerAnnouncement | null = null;

    for (const row of data) {
      const id = String(row.id);
      const mapped = mapSupabaseAnnouncement(row);
      const sig = makeSignature(row.title_en, row.title_bn);
      const isFresh = row.created_at ? new Date(row.created_at).getTime() >= cutoffMs : false;

      if (recentSelfIds.has(id) || recentSelfSignatures.has(sig)) {
        seenIds.add(id);
        continue;
      }

      if (!existingLocalIds.has(id)) {
        upsertExternalNotice(mapped);
      }

      if (!seenIds.has(id)) {
        seenIds.add(id);
        if (!isFirstBootstrap && isFresh && !newestUnseen) {
          newestUnseen = mapped;
        }
      }
    }

    saveSeenRemoteIds(seenIds);

    if (newestUnseen) {
      await dispatchSystemPushNotification({
        title: isBn ? newestUnseen.titleBn : newestUnseen.titleEn,
        body: isBn ? newestUnseen.descBn : newestUnseen.descEn,
        url: '/announcements',
        tag: `voice-announcement-${newestUnseen.id}`,
        category: 'ANNOUNCEMENT',
      });
    }
  } catch {
    // Offline fallback retained cleanly
  }
};

let realtimeChannelSubscribed = false;

/**
 * Subscribe to Supabase Realtime INSERTs on `announcements` and persist + notify immediately.
 */
export const initRealtimeAnnouncementListener = (): (() => void) | undefined => {
  if (realtimeChannelSubscribed || typeof window === 'undefined') return undefined;
  realtimeChannelSubscribed = true;

  try {
    const channel = supabase
      .channel('public:announcements_realtime_broadcast')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'announcements' },
        async payload => {
          const row = payload.new as {
            id?: string;
            title_en?: string;
            title_bn?: string;
            desc_en?: string;
            desc_bn?: string;
            type?: string;
            is_pinned?: boolean;
            created_at?: string;
          } | null;
          if (!row?.id || !row.title_en) return;

          const rowId = String(row.id);
          const sig = makeSignature(row.title_en, row.title_bn);
          if (recentSelfIds.has(rowId) || recentSelfSignatures.has(sig)) {
            const seenIds = getSeenRemoteIds();
            seenIds.add(rowId);
            saveSeenRemoteIds(seenIds);
            return;
          }

          const mapped = mapSupabaseAnnouncement({
            id: rowId,
            title_en: row.title_en,
            title_bn: row.title_bn || row.title_en,
            desc_en: row.desc_en || '',
            desc_bn: row.desc_bn || row.desc_en || '',
            type: row.type,
            is_pinned: row.is_pinned,
            created_at: row.created_at,
          });

          const inserted = upsertExternalNotice(mapped);
          const seenIds = getSeenRemoteIds();
          seenIds.add(rowId);
          saveSeenRemoteIds(seenIds);

          if (!inserted) return;

          const isBn = getAppLanguage() === 'bn';
          await dispatchSystemPushNotification({
            title: isBn ? mapped.titleBn : mapped.titleEn,
            body: isBn ? mapped.descBn : mapped.descEn,
            url: '/announcements',
            tag: `voice-announcement-${rowId}`,
            category: 'ANNOUNCEMENT',
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      realtimeChannelSubscribed = false;
    };
  } catch (e) {
    console.warn('Realtime announcement listener setup error:', e);
    realtimeChannelSubscribed = false;
    return undefined;
  }
};

/**
 * Publish an announcement locally + broadcast to Supabase Realtime so all devotees receive a real notification.
 */
export const broadcastAnnouncement = async (
  noticeData: Omit<ManagerAnnouncement, 'id' | 'date'>,
): Promise<ManagerAnnouncement> => {
  const sig = makeSignature(noticeData.titleEn, noticeData.titleBn);
  recentSelfSignatures.add(sig);

  const stored = addStoredNotice(noticeData);
  recentSelfIds.add(stored.id);

  const isBn = getAppLanguage() === 'bn';
  await dispatchSystemPushNotification({
    title: isBn ? noticeData.titleBn || noticeData.titleEn : noticeData.titleEn || noticeData.titleBn,
    body: isBn ? noticeData.descBn || noticeData.descEn : noticeData.descEn || noticeData.descBn,
    url: '/announcements',
    tag: `voice-announcement-${stored.id}`,
    category: 'ANNOUNCEMENT',
  });

  try {
    const descEnFull =
      noticeData.descEn + (noticeData.actionRequiredEn ? ` • Action: ${noticeData.actionRequiredEn}` : '');
    const descBnFull =
      noticeData.descBn + (noticeData.actionRequiredBn ? ` • নির্দেশ: ${noticeData.actionRequiredBn}` : '');

    const { data, error } = await supabase
      .from('announcements')
      .insert({
        title_en: noticeData.titleEn,
        title_bn: noticeData.titleBn,
        desc_en: descEnFull,
        desc_bn: descBnFull,
        type: 'ANNOUNCEMENT',
        is_pinned: noticeData.priority === 'HIGH',
      })
      .select()
      .single();

    if (!error && data?.id) {
      const remoteId = String(data.id);
      recentSelfIds.add(remoteId);
      const seenIds = getSeenRemoteIds();
      seenIds.add(remoteId);
      saveSeenRemoteIds(seenIds);
    }
  } catch (e) {
    console.warn('Failed to publish announcement to Supabase (local stored):', e);
  }

  return stored;
};

const ALERTED_FESTIVALS_KEY = 'advaita_alerted_festivals_v2';

const getAlertedFestivalKeys = (): Set<string> => {
  try {
    const raw = localStorage.getItem(ALERTED_FESTIVALS_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
};

const markFestivalAlerted = (key: string): void => {
  try {
    const set = getAlertedFestivalKeys();
    set.add(key);
    localStorage.setItem(ALERTED_FESTIVALS_KEY, JSON.stringify(Array.from(set).slice(-120)));
  } catch {
    // Ignore storage quota errors
  }
};

const formatFestivalNotification = (event: VaishnavaEvent, daysUntil: number, isBn: boolean) => {
  const isEkadashi = event.type === 'EKADASHI';
  let prefixEn = 'Approaching';
  let prefixBn = 'আসন্ন';

  if (daysUntil === 0) {
    prefixEn = isEkadashi ? 'Today Ekadashi' : 'Today Festival';
    prefixBn = isEkadashi ? 'আজ শুভ একাদশী' : 'আজ মহোৎসব';
  } else if (daysUntil === 1) {
    prefixEn = isEkadashi ? 'Tomorrow Ekadashi' : 'Tomorrow Festival';
    prefixBn = isEkadashi ? 'আগামীকাল একাদশী' : 'আগামীকাল মহোৎসব';
  } else {
    prefixEn = `In ${daysUntil} days`;
    prefixBn = `${daysUntil} দিন পর`;
  }

  const title = isBn ? `${prefixBn}: ${event.nameBn}` : `${prefixEn}: ${event.nameEn}`;
  const paranaLine = isBn
    ? event.paranaBn
      ? ` • পারণ: ${event.paranaBn}`
      : ''
    : event.paranaEn
      ? ` • Parana: ${event.paranaEn}`
      : '';
  const body = (isBn ? event.fastingBn : event.fastingEn) + paranaLine;

  return { title, body };
};

/**
 * Automatically check approaching festivals & Ekadashi (Today, Tomorrow, and within 3 days).
 */
export const checkAndAlertNextDayFestivals = async (): Promise<void> => {
  if (!getNotificationSettings().ekadashi) return;

  const now = new Date();
  const isBn = getAppLanguage() === 'bn';
  const alertedKeys = getAlertedFestivalKeys();

  const approaching = CALENDAR_2026_DATA.map(ev => ({
    event: ev,
    daysUntil: diffDaysLocal(ev.date, now),
  }))
    .filter(item => item.daysUntil >= 0 && item.daysUntil <= 3)
    .sort((a, b) => a.daysUntil - b.daysUntil);

  for (const { event, daysUntil } of approaching) {
    const phase = daysUntil === 0 ? 'd0' : daysUntil === 1 ? 'd1' : 'd3';
    const key = `${event.id}_${phase}`;
    if (alertedKeys.has(key)) continue;

    const { title, body } = formatFestivalNotification(event, daysUntil, isBn);
    await dispatchSystemPushNotification({
      title,
      body,
      url: '/calendar',
      tag: `voice-festival-${event.id}-${phase}`,
      category: event.type === 'EKADASHI' ? 'EKADASHI' : 'FESTIVAL',
    });

    markFestivalAlerted(key);
    // Notify the nearest urgent festival first per check pass so user isn't bombarded all at once
    break;
  }
};

const SEVA_TODAY_KEY = 'advaita_last_seva_duty_alert_date';
const SEVA_TOMORROW_KEY = 'advaita_last_tomorrow_seva_alert_date';
const SADHANA_FRIDAY_KEY = 'advaita_last_sadhana_audit_alert_date';

/**
 * Resolve devotee member record cleanly from auth user ID or local profile name.
 */
const resolveActiveMember = async (userId?: string, profileName?: string) => {
  const allMembers = await localDb.getMembers();
  if (userId) {
    const byId = allMembers.find(m => m.userId === userId || m.id === userId);
    if (byId) return { allMembers, myMember: byId };
  }

  const candidateName = (profileName || getUserProfile('').displayName || '').trim().toLowerCase();
  if (candidateName) {
    const byName = allMembers.find(m => m.fullName.trim().toLowerCase() === candidateName);
    if (byName) return { allMembers, myMember: byName };
  }

  return { allMembers, myMember: undefined };
};

/**
 * Check & alert Daily Seva Duty (morning+), Tomorrow's Seva Preview (7 PM+), and Friday Sadhana Audit (7 PM+).
 */
export const checkAndAlertDailySeva = async (userId?: string, profileName?: string): Promise<void> => {
  const settings = getNotificationSettings();
  const isBn = getAppLanguage() === 'bn';
  const now = new Date();
  const todayStr = formatLocalYMD(now);
  const hour = now.getHours();

  try {
    const { allMembers, myMember } = await resolveActiveMember(userId, profileName);
    const allServices = await localDb.getServices();

    // 1. Today's Seva Duty alert (fires once per local day)
    if (settings.dailySeva && localStorage.getItem(SEVA_TODAY_KEY) !== todayStr && myMember) {
      const overrides = await localDb.getOverridesByDateRange([todayStr]);
      const dayOverrides = overrides.filter(o => o.dateStr === todayStr || o.dateStr === 'CONTINUOUS');
      const assignments = calculateDailyAssignments(now, allMembers, allServices, dayOverrides);
      const myAssignments = assignments.filter(a => a.member.id === myMember.id && !a.isAbsent);

      if (myAssignments.length > 0) {
        const names = myAssignments
          .map(a => {
            const base = isBn ? a.service.nameBn : a.service.nameEn;
            return a.isReplacementFor
              ? `${base} (${isBn ? 'বিকল্প:' : 'For'} ${a.isReplacementFor.fullName})`
              : base;
          })
          .join(', ');
        const timing = myAssignments[0]?.service.timing || (isBn ? 'নির্ধারিত সময়' : 'Scheduled hours');

        await dispatchSystemPushNotification({
          title: isBn ? `আজকের সেবা • ${myMember.fullName}` : `Today's Seva • ${myMember.fullName}`,
          body: isBn ? `${names} (${timing})` : `${names} (${timing})`,
          url: '/service-cycle',
          tag: `voice-seva-today-${todayStr}`,
          category: 'SEVA',
        });

        localStorage.setItem(SEVA_TODAY_KEY, todayStr);
      }
    }

    // 2. Tomorrow's Seva Advance Preview (fires from 7:00 PM onward, once for tomorrow)
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = formatLocalYMD(tomorrow);

    if (
      settings.tomorrowSeva &&
      hour >= 19 &&
      localStorage.getItem(SEVA_TOMORROW_KEY) !== tomorrowStr &&
      myMember
    ) {
      const tomorrowMidnight = new Date(
        tomorrow.getFullYear(),
        tomorrow.getMonth(),
        tomorrow.getDate(),
        0,
        0,
        0,
        0,
      );
      const overrides = await localDb.getOverridesByDateRange([tomorrowStr]);
      const dayOverrides = overrides.filter(o => o.dateStr === tomorrowStr || o.dateStr === 'CONTINUOUS');
      const assignments = calculateDailyAssignments(tomorrowMidnight, allMembers, allServices, dayOverrides);
      const myTomorrow = assignments.filter(a => a.member.id === myMember.id && !a.isAbsent);

      if (myTomorrow.length > 0) {
        const names = myTomorrow.map(a => (isBn ? a.service.nameBn : a.service.nameEn)).join(', ');
        await dispatchSystemPushNotification({
          title: isBn ? 'আগামীকালের সেবা প্রস্তুতি' : "Tomorrow's Seva Preview",
          body: isBn
            ? `আগামীকাল আপনার সেবা: ${names}`
            : `Tomorrow your assigned seva: ${names}`,
          url: '/service-cycle',
          tag: `voice-seva-tomorrow-${tomorrowStr}`,
          category: 'TOMORROW_SEVA',
        });

        localStorage.setItem(SEVA_TOMORROW_KEY, tomorrowStr);
      }
    }

    // 3. Weekly Friday Evening Sadhana Audit Reminder (Friday, 7:00 PM+)
    if (
      settings.sadhanaAudit &&
      now.getDay() === 5 &&
      hour >= 19 &&
      localStorage.getItem(SADHANA_FRIDAY_KEY) !== todayStr
    ) {
      await dispatchSystemPushNotification({
        title: isBn ? 'সাপ্তাহিক সাধনা অডিট রিমাইন্ডার' : 'Weekly Sadhana Report Reminder',
        body: isBn
          ? 'আজকের সাপ্তাহিক জপ ও সাধনা রিপোর্ট জমা দিতে ভুলবেন না।'
          : 'Please submit your weekly Japa & Sadhana card before night.',
        url: '/sadhana',
        tag: `voice-sadhana-${todayStr}`,
        category: 'SADHANA',
      });

      localStorage.setItem(SADHANA_FRIDAY_KEY, todayStr);
    }
  } catch (e) {
    console.warn('Error checking scheduled seva/sadhana alerts:', e);
  }
};

/**
 * Start background notification polling + visibility focus sync for Web/PWA & Desktop sessions.
 */
export const initNotificationScheduler = (userId?: string, profileName?: string): (() => void) => {
  const runScheduledChecks = () => {
    void checkAndAlertNextDayFestivals();
    void checkAndAlertDailySeva(userId, profileName);
  };

  // Run slightly delayed after mount so Toaster & UI listeners are ready
  const startupTimer = window.setTimeout(() => {
    void syncAnnouncementsFromSupabase();
    runScheduledChecks();
  }, 1200);

  // Check service/festival schedules every 60 seconds while app stays open
  const checkInterval = window.setInterval(runScheduledChecks, 60_000);
  // Sync remote announcements every 2 minutes
  const syncInterval = window.setInterval(() => {
    void syncAnnouncementsFromSupabase();
  }, 120_000);

  const handleVisibility = () => {
    if (document.visibilityState === 'visible') {
      void syncAnnouncementsFromSupabase();
      runScheduledChecks();
    }
  };

  document.addEventListener('visibilitychange', handleVisibility);

  return () => {
    window.clearTimeout(startupTimer);
    window.clearInterval(checkInterval);
    window.clearInterval(syncInterval);
    document.removeEventListener('visibilitychange', handleVisibility);
  };
};
