import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { 
  Calendar, Check, Copy, 
  ChevronLeft, ChevronRight, 
  Moon, Sun, X, Send, Share2,
  History, Award, Globe, Pencil,
  Download, Shield, Eye, ExternalLink, Key, UserCheck,
  RefreshCw, Clock
} from 'lucide-react';
import { supabase } from '../../supabase/supabaseClient';
import { 
  type GroupType, 
  type DisciplineAuditorRole,
  type StudentDisciplineRecord, 
  type DailyDisciplineEntry, 
  createDefaultDailyRecordsForDate
} from '../../data/groupDisciplineData';
import {
  type DisciplineAuditorAssignment,
  getAuditorAssignments,
  getCachedAuditorAssignments,
  getAuditorRoleForEmail,
  isMasterAdmin
} from '../../services/disciplineAuditorService';
import {
  getCachedDisciplineStudents,
  getCachedDailyRecords,
  fetchDisciplineStudents,
  fetchDailyDisciplineLogs,
  saveDailyDisciplineEntryToCloud,
  saveBulkDailyDisciplineEntriesToCloud,
  saveDisciplineStudents,
  updateStudentStrikesInCloud,
  updateStudentNameInCloud,
  autoMigrateLocalDataToSupabase
} from '../../services/disciplineStorageService';
import { shareToWhatsAppOrSystem } from '../../utils/shareUtils';
import { exportTableToPdf } from '../../lib/exportTablePdf';
import { triggerHaptic } from '../../utils/haptics';
import { ErrorBoundary } from '../../components/common/ErrorBoundary';
import toast from 'react-hot-toast';

const STORAGE_STUDENTS_KEY = 'advaita_discipline_students_v6';
const STORAGE_DAILY_KEY = 'advaita_discipline_daily_v6';

export const MORNING_LATE_REASONS = [
  'ঘুম ভাঙতে দেরি / ক্লান্তি',
  'শারীরিক অসুস্থতা / অস্বস্তি',
  'রাতে দেরিতে ঘুমানো / পড়া',
  'স্নানে বা প্রস্তুতিতে বিলম্ব',
  'মন্দির / আশ্রমের সেবা',
  'পরীক্ষার বিশেষ প্রস্তুতি',
  'বিশ্ববিদ্যালয় ক্লাস / ল্যাব',
  'ব্যক্তিগত জরুরি কারণ',
  'অন্যান্য'
];

export const NIGHT_LATE_REASONS = [
  'পরীক্ষার বিশেষ প্রস্তুতি',
  'মন্দির সেবা / বিশেষ দায়িত্ব',
  'দেরিতে ঘুম / ক্লান্তি',
  'অধ্যয়ন / গ্রুপ স্টাডি',
  'শারীরিক অসুস্থতা / বিশ্রাম',
  'ব্যক্তিগত জরুরি কারণ',
  'অন্যান্য'
];

export const ABSENCE_REASONS_LIST = [
  'গ্রামের বাড়ি / পারিবারিক ছুটি',
  'শারীরিক অসুস্থতা / চিকিৎসা',
  'বিশ্ববিদ্যালয় পরীক্ষা / একাডেমিক',
  'মন্দির বা বিশেষ প্রচার সেবা',
  'ব্যক্তিগত জরুরি ছুটি',
  'অন্যান্য'
];

interface MonthlyDevoteeStats {
  student: StudentDisciplineRecord;
  totalDaysEvaluated: number;
  presentDays: number;
  absentDays: number;
  bedOnTimeDays: number;
  wakeOnTimeDays: number;
  mpOnTimeDays: number;
  mangalaratiDays: number;
  classDays: number;
  bedSuccessRate: number;
  mpSuccessRate: number;
  mangalaratiRate: number;
  classRate: number;
  overallSuccessRate: number;
  totalStrikes: number;
  verdictType: 'VOICE_SUCCESS' | 'VOICE_WARNING' | 'VOICE_DEMOTION' | 'LOTUS_SUCCESS' | 'LOTUS_ACTIVE';
  verdictLabelEn: string;
  verdictLabelBn: string;
}

const formatCurrentClockTime = (): string => {
  const now = new Date();
  const hours = now.getHours() % 12 || 12;
  const minutes = now.getMinutes();
  const minStr = minutes < 10 ? '0' + minutes : String(minutes);
  const ampm = now.getHours() >= 12 ? 'PM' : 'AM';
  return `${String(hours).padStart(2, '0')}:${minStr} ${ampm}`;
};

export const AshramDisciplineAudit: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { language, toggleLanguage } = useLanguage();
  const { user, role: authRole, logout } = useAuth();
  const isBn = language === 'bn';

  // Smart initial mode based on current time:
  // After 7:00 PM or before 4:00 AM -> Default to NIGHT, otherwise MORNING
  const [auditMode, setAuditMode] = useState<'MORNING' | 'NIGHT'>(() => {
    const hr = new Date().getHours();
    return (hr >= 19 || hr < 4) ? 'NIGHT' : 'MORNING';
  });

  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [students, setStudents] = useState<StudentDisciplineRecord[]>(() => getCachedDisciplineStudents());
  const [dailyRecords, setDailyRecords] = useState<Record<string, Record<string, DailyDisciplineEntry>>>(() => getCachedDailyRecords());
  const [assignments, setAssignments] = useState<DisciplineAuditorAssignment[]>(() => getCachedAuditorAssignments());
  const [isCloudSyncing, setIsCloudSyncing] = useState<boolean>(false);
  const [lastCloudSyncTime, setLastCloudSyncTime] = useState<Date | null>(null);

  // Modals
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState<boolean>(false);
  const [isMonthlyModalOpen, setIsMonthlyModalOpen] = useState<boolean>(false);
  const [monthlyModalTab, setMonthlyModalTab] = useState<'MATRIX' | 'VERDICT'>('MATRIX');
  const [selectedVerdictMonth, setSelectedVerdictMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [previewReport, setPreviewReport] = useState<{ title: string; content: string } | null>(null);

  // Sanga Auto Date/Time mode + customizable observation & reporting times (Morning & Night)
  const [isAutoDateTime, setIsAutoDateTime] = useState<boolean>(true);
  const [nightVoiceObserved, setNightVoiceObserved] = useState<string>('10:10 PM');
  const [nightLotusObserved, setNightLotusObserved] = useState<string>('10:58 PM');
  const [nightReportingTime, setNightReportingTime] = useState<string>(() => formatCurrentClockTime());
  const [morningVoiceObserved, setMorningVoiceObserved] = useState<string>('04:30 AM');
  const [morningLotusObserved, setMorningLotusObserved] = useState<string>('05:00 AM');
  const [morningReportingTime, setMorningReportingTime] = useState<string>(() => formatCurrentClockTime());
  const [copiedJustNow, setCopiedJustNow] = useState<boolean>(false);
  const [activeStatusStudentId, setActiveStatusStudentId] = useState<string | null>(null);
  const [manageGroupTarget, setManageGroupTarget] = useState<GroupType | null>(null);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editingNameDraft, setEditingNameDraft] = useState<string>('');

  // Clean Sanga Time Picker modal state (replaces window.prompt)
  const [timePickerTarget, setTimePickerTarget] = useState<{
    key: 'night_rep' | 'night_voice' | 'night_lotus' | 'morning_rep' | 'morning_voice' | 'morning_lotus';
    label: string;
    hour: string;
    minute: string;
    ampm: 'AM' | 'PM';
  } | null>(null);

  const openSangaTimePicker = (
    key: 'night_rep' | 'night_voice' | 'night_lotus' | 'morning_rep' | 'morning_voice' | 'morning_lotus',
    label: string,
    currentValue: string,
  ) => {
    const match = currentValue.match(/(\d+):(\d+)\s*(AM|PM)/i);
    const hour = match ? match[1].padStart(2, '0') : '10';
    const minute = match ? match[2].padStart(2, '0') : '00';
    const ampm = match && match[3].toUpperCase() === 'AM' ? 'AM' : 'PM';
    setTimePickerTarget({ key, label, hour, minute, ampm });
  };

  const applySangaTimePicker = () => {
    if (!timePickerTarget) return;
    const formatted = `${timePickerTarget.hour}:${timePickerTarget.minute} ${timePickerTarget.ampm}`;
    if (timePickerTarget.key === 'night_rep') setNightReportingTime(formatted);
    else if (timePickerTarget.key === 'night_voice') setNightVoiceObserved(formatted);
    else if (timePickerTarget.key === 'night_lotus') setNightLotusObserved(formatted);
    else if (timePickerTarget.key === 'morning_rep') setMorningReportingTime(formatted);
    else if (timePickerTarget.key === 'morning_voice') setMorningVoiceObserved(formatted);
    else if (timePickerTarget.key === 'morning_lotus') setMorningLotusObserved(formatted);
    setTimePickerTarget(null);
  };

  const toggleAutoDateTime = () => {
    const next = !isAutoDateTime;
    setIsAutoDateTime(next);
    if (next) {
      const now = new Date();
      setSelectedDate(now);
      const clock = formatCurrentClockTime();
      setNightReportingTime(clock);
      setMorningReportingTime(clock);
    }
    triggerHaptic('selection');
  };

  const currentUserEmail = user?.email?.toLowerCase().trim();
  const isMaster = isMasterAdmin(currentUserEmail);
  const assignedRoleForUser = getAuditorRoleForEmail(currentUserEmail, assignments);
  const isUserAdmin = isMaster || authRole === 'ADMIN' || assignedRoleForUser === 'ADMIN';

  const effectiveAuditorRole: DisciplineAuditorRole = useMemo(() => {
    if (!user) return 'VIEWER';
    if (isUserAdmin) return 'ADMIN';
    if (assignedRoleForUser && assignedRoleForUser !== 'VIEWER') return assignedRoleForUser;
    return 'VIEWER';
  }, [user, isUserAdmin, assignedRoleForUser]);

  // Admin and Managers have rights to manually edit devotee groups (VOICE ⇄ LOTUS)
  const canEditGroup = useMemo(() => {
    if (isUserAdmin) return true;
    if (authRole === 'INTERNAL_MANAGER') return true;
    if (effectiveAuditorRole === 'ADMIN' || effectiveAuditorRole === 'INTERNAL_MANAGER') return true;
    return false;
  }, [isUserAdmin, authRole, effectiveAuditorRole]);

  // Background Cloud Sync & Realtime Listener
  useEffect(() => {
    let isMounted = true;
    setIsCloudSyncing(true);

    Promise.all([
      getAuditorAssignments(),
      autoMigrateLocalDataToSupabase(),
      fetchDisciplineStudents(),
      fetchDailyDisciplineLogs()
    ]).then(([liveAssignments, _, cloudStudents, cloudDaily]) => {
      if (!isMounted) return;
      if (liveAssignments && liveAssignments.length > 0) setAssignments(liveAssignments);
      if (cloudStudents && cloudStudents.length > 0) setStudents(cloudStudents);
      if (cloudDaily && Object.keys(cloudDaily).length > 0) setDailyRecords(cloudDaily);
      setLastCloudSyncTime(new Date());
      setIsCloudSyncing(false);
    }).catch(err => {
      console.warn('Initial cloud discipline sync warning:', err);
      if (isMounted) setIsCloudSyncing(false);
    });

    const channel = supabase
      .channel('public:daily_discipline_sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_discipline_logs' }, () => {
        fetchDailyDisciplineLogs().then(data => {
          if (isMounted && data) {
            setDailyRecords(data);
            setLastCloudSyncTime(new Date());
          }
        });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'discipline_students' }, () => {
        fetchDisciplineStudents().then(data => {
          if (isMounted && data) {
            setStudents(data);
            setLastCloudSyncTime(new Date());
          }
        });
      })
      .subscribe();

    return () => {
      isMounted = false;
      supabase.removeChannel(channel);
    };
  }, []);

  // Save to LocalStorage safely
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_STUDENTS_KEY, JSON.stringify(students));
    } catch (e) {
      console.warn('LocalStorage save failed for students:', e);
    }
  }, [students]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DAILY_KEY, JSON.stringify(dailyRecords));
    } catch (e) {
      console.warn('LocalStorage save failed for dailyRecords:', e);
    }
  }, [dailyRecords]);

  // Safe formatting helpers
  const formatToLocalIso = (d: Date): string => {
    try {
      if (!d || isNaN(d.getTime())) d = new Date();
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    } catch {
      return '2026-09-01';
    }
  };

  const dateIso = formatToLocalIso(selectedDate);
  const todayIso = formatToLocalIso(new Date());
  const isToday = dateIso === todayIso;

  useEffect(() => {
    const viewedMonth = dateIso.slice(0, 7);
    setSelectedVerdictMonth(viewedMonth);
  }, [dateIso]);

  const parseIsoDate = (iso: string): Date => {
    try {
      if (!iso || typeof iso !== 'string') return new Date();
      const cleanIso = iso.split('T')[0].trim();
      const parts = cleanIso.split('-').map(Number);
      if (parts.length >= 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
        return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
      }
      const fallbackDate = new Date(iso);
      if (!isNaN(fallbackDate.getTime())) return fallbackDate;
      return new Date();
    } catch {
      return new Date();
    }
  };

  const safeFormatDate = (
    dateInput: Date | string | number | undefined | null,
    options: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' },
    fallback = ''
  ): string => {
    if (!dateInput) return fallback;
    try {
      let d: Date;
      if (typeof dateInput === 'string') {
        d = parseIsoDate(dateInput);
      } else if (dateInput instanceof Date) {
        d = dateInput;
      } else {
        d = new Date(dateInput);
      }
      if (isNaN(d.getTime())) return fallback || String(dateInput);
      try {
        return d.toLocaleDateString(isBn ? 'bn-BD' : 'en-GB', options);
      } catch {
        try {
          return d.toLocaleDateString('en-GB', options);
        } catch {
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        }
      }
    } catch {
      return fallback || String(dateInput);
    }
  };

  const formatReasonText = (reason?: string, bn = isBn) => {
    if (!reason) return bn ? 'ছুটি / অনুপস্থিত' : 'On Leave';
    if (bn) {
      const match = reason.match(/\((.*?)\)/);
      if (match && match[1]) return match[1].trim();
      return reason.replace('Out of town / Home Leave', 'গ্রামের বাড়ি / ছুটি');
    } else {
      const parts = reason.split('(');
      let text = parts[0].trim() || reason;
      if (text === 'Out of town / Home Leave') return 'Home Leave';
      if (text === 'Health / Hospital / Sickness') return 'Health / Sickness';
      if (text === 'University Exam / Academic') return 'Exam / Academic';
      return text;
    }
  };

  const changeDate = (days: number) => {
    const newDate = new Date(selectedDate);
    newDate.setDate(selectedDate.getDate() + days);
    setSelectedDate(newDate);
    triggerHaptic('light');
  };

  const getEntry = (studentId: string, customDateIso = dateIso): DailyDisciplineEntry => {
    const dayData = dailyRecords[customDateIso];
    if (dayData && dayData[studentId]) {
      return dayData[studentId];
    }
    const defaultDay = createDefaultDailyRecordsForDate(customDateIso);
    return defaultDay[studentId] || {
      studentId,
      dateStr: customDateIso,
      isAbsent: false,
      absenceReason: '',
      sleptOnTime: true,
      bedLateMinutes: 0,
      wokeUpOnTime: true,
      morningProgramOnTime: true,
      mpLateMinutes: 0,
      mangalaratiAttended: true,
      mangalaratiReason: '',
      morningClassAttended: true,
      morningClassReason: '',
      reason: '',
      isEmergency: false,
    };
  };

  // Uncapped 2-rule strike evaluation: every Late Bed (+1) and every Late MP (+1) keeps counting continuously
  const countEntryStrikes = (entry?: DailyDisciplineEntry): number => {
    if (!entry || entry.isAbsent) return 0;
    return (!entry.sleptOnTime ? 1 : 0) + (!entry.morningProgramOnTime ? 1 : 0);
  };

  const resolveStrikeStatus = (strikes: number): StudentDisciplineRecord['status'] => {
    if (strikes === 0) return 'ACTIVE';
    if (strikes <= 2) return 'WARNED';
    return strikes >= 5 ? 'DISMISSED' : 'DEMOTION_DUE';
  };

  const calculateDevoteeStrikes = (
    studentId: string,
    records: Record<string, Record<string, DailyDisciplineEntry>>,
    monthPrefix: string,
    manualDelta = 0
  ) => {
    let autoStrikes = 0;
    const recordedDatesInMonth = Object.keys(records).filter(d =>
      d.startsWith(monthPrefix) && records[d] && records[d][studentId]
    );

    recordedDatesInMonth.forEach(d => {
      autoStrikes += countEntryStrikes(records[d]?.[studentId]);
    });

    const totalStrikes = Math.max(0, autoStrikes + manualDelta);
    return {
      autoStrikes,
      strikes: totalStrikes
    };
  };

  // Instant update with 2-way Supabase and LocalStorage sync
  const updateEntry = (studentId: string, updates: Partial<DailyDisciplineEntry>, customDateIso = dateIso) => {
    const current = getEntry(studentId, customDateIso);
    const updated: DailyDisciplineEntry = { ...current, ...updates };

    const nextDailyRecords = {
      ...dailyRecords,
      [customDateIso]: {
        ...(dailyRecords[customDateIso] || {}),
        [studentId]: updated
      }
    };
    setDailyRecords(nextDailyRecords);
    try {
      localStorage.setItem(STORAGE_DAILY_KEY, JSON.stringify(nextDailyRecords));
    } catch (e) {
      console.warn('LocalStorage save failed for daily logs:', e);
    }

    const reporter = currentUserEmail || (effectiveAuditorRole === 'ADMIN' ? 'Admin' : 'Incharge');
    saveDailyDisciplineEntryToCloud(updated, reporter).catch(err => {
      console.warn('Cloud sync error for entry update:', err);
    });

    const monthPrefix = customDateIso.slice(0, 7);
    const targetStudent = students.find(s => s.id === studentId);
    if (targetStudent) {
      const { strikes: newStrikes } = calculateDevoteeStrikes(
        studentId, 
        nextDailyRecords, 
        monthPrefix, 
        targetStudent.manualStrikeDelta ?? 0
      );

      // STOP AUTO PUSH: Devotee group is NEVER automatically changed to LOTUS upon reaching strikes.
      // Group changes are strictly manual decisions by Admin and Managers.
      const currentGroup: GroupType = targetStudent.group;
      const newStatus = resolveStrikeStatus(newStrikes);

      if (targetStudent.monthlyStrikes !== newStrikes || targetStudent.status !== newStatus) {
        const updatedStudents = students.map(s => 
          s.id === studentId 
            ? { ...s, monthlyStrikes: newStrikes, status: newStatus } 
            : s
        );
        setStudents(updatedStudents);
        try {
          localStorage.setItem(STORAGE_STUDENTS_KEY, JSON.stringify(updatedStudents));
        } catch (e) {
          console.warn('LocalStorage save failed for students:', e);
        }

        updateStudentStrikesInCloud(studentId, newStrikes, newStatus, currentGroup).catch(err => {
          console.warn('Failed to update student strikes in Supabase:', err);
        });
      }
    }
  };

  // Manual Devotee Group Switcher (Exclusively for Admin & Managers)
  const handleUpdateDevoteeGroup = async (studentId: string, newGroup: GroupType) => {
    if (!canEditGroup) {
      toast.error('শুধুমাত্র অ্যাডমিন এবং ম্যানেজার গ্রুপ পরিবর্তন করতে পারবেন');
      return;
    }

    const targetStudent = students.find(s => s.id === studentId);
    if (!targetStudent) return;
    if (targetStudent.group === newGroup) return;

    const updatedStudents = students.map(s => 
      s.id === studentId ? { ...s, group: newGroup } : s
    );
    setStudents(updatedStudents);

    try {
      localStorage.setItem(STORAGE_STUDENTS_KEY, JSON.stringify(updatedStudents));
    } catch (e) {
      console.warn('LocalStorage save failed for student group update:', e);
    }

    try {
      await updateStudentStrikesInCloud(studentId, targetStudent.monthlyStrikes, targetStudent.status, newGroup);
      toast.success(`${cleanName(targetStudent.name)} এর গ্রুপ ${newGroup}-এ পরিবর্তন করা হয়েছে`);
    } catch (err) {
      console.warn('Supabase group update error:', err);
      toast.success(`${cleanName(targetStudent.name)} এর গ্রুপ ${newGroup}-এ পরিবর্তন করা হয়েছে (Local)`);
    }
  };

  // Edit devotee display name (short names -> full Prabhu names) & sync to Supabase
  const handleUpdateDevoteeName = async (studentId: string, nextName: string) => {
    const cleaned = cleanName(nextName);
    if (!cleaned) {
      toast.error(isBn ? 'নাম খালি রাখা যাবে না' : 'Name cannot be empty');
      return;
    }

    const updatedStudents = students.map(s =>
      s.id === studentId ? { ...s, name: cleaned } : s
    );
    setStudents(updatedStudents);
    setEditingStudentId(null);
    setEditingNameDraft('');

    try {
      localStorage.setItem(STORAGE_STUDENTS_KEY, JSON.stringify(updatedStudents));
    } catch (e) {
      console.warn('LocalStorage save failed for student name update:', e);
    }

    const synced = await updateStudentNameInCloud(studentId, cleaned);
    triggerHaptic('success');
    toast.success(
      synced
        ? (isBn ? `নাম "${cleaned}" আপডেট হয়েছে` : `Name updated to "${cleaned}"`)
        : (isBn ? `নাম "${cleaned}" সেভ হয়েছে (Local)` : `Name saved as "${cleaned}" (Local)`)
    );
  };

  // Uncapped strikes map for all students in current selected verdict month (never stops at 3)
  const devoteeStrikesMap = useMemo(() => {
    const recordedDatesInMonth = Object.keys(dailyRecords).filter(d =>
      d.startsWith(selectedVerdictMonth) && dailyRecords[d] && Object.keys(dailyRecords[d]).length > 0
    );
    const monthDates = recordedDatesInMonth.sort();
    const map: Record<string, { autoStrikes: number; strikes: number }> = {};

    students.forEach(student => {
      let autoStrikes = 0;
      monthDates.forEach(d => {
        const entry = (dailyRecords[d] && dailyRecords[d][student.id]) || createDefaultDailyRecordsForDate(d)[student.id];
        autoStrikes += countEntryStrikes(entry);
      });

      const manualDelta = student.manualStrikeDelta ?? 0;
      const strikes = Math.max(0, autoStrikes + manualDelta);

      map[student.id] = { autoStrikes, strikes };
    });

    return map;
  }, [dailyRecords, students, selectedVerdictMonth]);

  // Clean student name
  const cleanName = (n?: string | null) => (n || '').replace(/\s*\(Pranto C Das\)/gi, '').replace(/\s*\(Sangakara Das\)/gi, '').trim();

  // Format devotee name cleanly for WhatsApp/Text reports (strip trailing "P." so "Prabhu" is never repeated)
  const formatReportDevoteeName = (rawName?: string | null): string => {
    const base = cleanName(rawName)
      .replace(/\s+Prabhu\.?$/i, '')
      .replace(/\s+P\.?$/i, '')
      .trim();
    return base ? `${base} Prabhu` : 'Devotee Prabhu';
  };

  // Full Month Dates for Matrix
  const recordedDates = useMemo(() => {
    const dates = new Set<string>();
    Object.keys(dailyRecords).forEach(d => {
      if (d && typeof d === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d)) {
        dates.add(d.split('T')[0]);
      }
    });

    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth() + 1;
    const curDay = now.getDate();
    for (let day = 1; day <= curDay; day++) {
      const dStr = `${curYear}-${String(curMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      dates.add(dStr);
    }
    if (dateIso && /^\d{4}-\d{2}-\d{2}/.test(dateIso)) dates.add(dateIso);
    return Array.from(dates).sort().reverse();
  }, [dailyRecords, dateIso]);

  // Sanga's Authentic Night Status WhatsApp Report Generator (from sanga.html)
  const generateSangaNightReport = (): string => {
    const d = selectedDate;
    const day = d.getDate();
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const monthName = months[d.getMonth()];
    const year = d.getFullYear();
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dayName = dayNames[d.getDay()];

    const vObs = nightVoiceObserved || '10:00 PM';
    const lObs = nightLotusObserved || '11:00 PM';
    const repTime = nightReportingTime || '10:00 PM';

    let text = `*Night Status Report*\n\n`;
    text += `Date: ${day} ${monthName}, ${year} ( ${dayName} )\n`;
    text += `Reporting Time: ${repTime}.\n\n`;

    const voiceList = students.filter(s => s.group === 'VOICE');
    const lotusList = students.filter(s => s.group === 'LOTUS');

    text += `*𝒱𝑜𝒾𝒸𝑒 𝒟𝑒𝓋𝑜𝓉𝑒𝑒𝓈* (Observed at ${vObs}).\n\n`;
    voiceList.forEach(s => {
      const entry = getEntry(s.id);
      const name = formatReportDevoteeName(s.name);
      if (entry.isAbsent) {
        const reason = entry.absenceReason ? ` (${formatReasonText(entry.absenceReason, isBn)})` : '';
        text += `*•${name}:*  Absent ${reason}.\n`;
      } else if (!entry.sleptOnTime) {
        const reason = entry.reason ? `(${formatReasonText(entry.reason, isBn)})` : (entry.bedLateMinutes ? `(${entry.bedLateMinutes}m late)` : '(Late Bed)');
        text += `*•${name}:* Not In bed.${reason}\n`;
      } else {
        text += `*•${name}:* In bed.\n`;
      }
    });

    text += `\n*𝐿𝑜𝓉𝓊𝓈 𝒟𝑒𝓋𝑜𝓉𝑒𝑒𝓈* (Observed at ${lObs})\n\n`;
    lotusList.forEach(s => {
      const entry = getEntry(s.id);
      const name = formatReportDevoteeName(s.name);
      if (entry.isAbsent) {
        const reason = entry.absenceReason ? ` (${formatReasonText(entry.absenceReason, isBn)})` : '';
        text += `*•${name}:*  Absent ${reason}.\n`;
      } else if (!entry.sleptOnTime) {
        const reason = entry.reason ? `(${formatReasonText(entry.reason, isBn)})` : (entry.bedLateMinutes ? `(${entry.bedLateMinutes}m late)` : '(Late Bed)');
        text += `*•${name}:* Not In bed.${reason}\n`;
      } else {
        text += `*•${name}:* In bed.\n`;
      }
    });

    return text;
  };

  // Morning Program WhatsApp Report Generator (styled in Sanga's concise format)
  const generateMorningProgramReport = (): string => {
    const voiceStudents = students.filter(s => s.group === 'VOICE');
    const lotusStudents = students.filter(s => s.group === 'LOTUS');

    const d = selectedDate;
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dateLine = `${d.getDate()} ${months[d.getMonth()]}, ${d.getFullYear()} ( ${dayNames[d.getDay()]} )`;
    const repTime = morningReportingTime || formatCurrentClockTime();
    const vObs = morningVoiceObserved || '04:30 AM';
    const lObs = morningLotusObserved || '05:00 AM';

    const formatMorningList = (list: StudentDisciplineRecord[]) => {
      let block = '';
      list.forEach(s => {
        const entry = getEntry(s.id);
        const name = formatReportDevoteeName(s.name);
        if (entry.isAbsent) {
          const reason = entry.absenceReason ? ` (${formatReasonText(entry.absenceReason, isBn)})` : '';
          block += `*•${name}:* Absent${reason}.\n`;
        } else if (entry.morningProgramOnTime) {
          const notes: string[] = [];
          if (!entry.mangalaratiAttended) notes.push('No MA');
          if (!entry.morningClassAttended) notes.push('No Class');
          const suffix = notes.length > 0 ? ` (${notes.join(', ')})` : '';
          block += `*•${name}:* On Time${suffix}.\n`;
        } else {
          const late = entry.mpLateMinutes ? `${entry.mpLateMinutes}m late` : 'Late';
          const r = entry.reason ? ` — ${formatReasonText(entry.reason, isBn)}` : '';
          block += `*•${name}:* Late (${late}${r}).\n`;
        }
      });
      return block;
    };

    const totalOnTime = students.filter(s => {
      const e = getEntry(s.id);
      return !e.isAbsent && e.morningProgramOnTime;
    }).length;

    let report = `*Morning Program Report*\n\n`;
    report += `Date: ${dateLine}\n`;
    report += `Reporting Time: ${repTime}.\n`;
    report += `On Time: ${totalOnTime}/${students.length}\n\n`;
    report += `*𝒱𝑜𝒾𝒸𝑒 𝒟𝑒𝓋𝑜𝓉𝑒𝑒𝓈* (Observed at ${vObs})\n\n`;
    report += formatMorningList(voiceStudents);
    report += `\n*𝐿𝑜𝓉𝓊𝓈 𝒟𝑒𝓋𝑜𝓉𝑒𝑒𝓈* (Observed at ${lObs})\n\n`;
    report += formatMorningList(lotusStudents);
    return report;
  };

  // Monthly Analytics & Verdict Report
  const monthlyStats = useMemo(() => {
    const recordedDatesInMonth = Object.keys(dailyRecords).filter(d => 
      d.startsWith(selectedVerdictMonth) && dailyRecords[d] && Object.keys(dailyRecords[d]).length > 0
    );
    const monthDates = recordedDatesInMonth.sort();

    return students.map(student => {
      let presentDays = 0;
      let absentDays = 0;
      let bedOnTimeDays = 0;
      let mpOnTimeDays = 0;
      let mangalaratiDays = 0;
      let classDays = 0;

      monthDates.forEach(date => {
        const entry = (dailyRecords[date] && dailyRecords[date][student.id]) || createDefaultDailyRecordsForDate(date)[student.id];
        if (!entry) return;
        if (entry.isAbsent) {
          absentDays++;
        } else {
          presentDays++;
          if (entry.sleptOnTime) bedOnTimeDays++;
          if (entry.morningProgramOnTime) mpOnTimeDays++;
          if (entry.mangalaratiAttended) mangalaratiDays++;
          if (entry.morningClassAttended) classDays++;
        }
      });

      const totalDaysEvaluated = presentDays + absentDays;
      const divisor = presentDays > 0 ? presentDays : 1;

      const bedSuccessRate = presentDays > 0 ? Math.round((bedOnTimeDays / divisor) * 100) : 100;
      const mpSuccessRate = presentDays > 0 ? Math.round((mpOnTimeDays / divisor) * 100) : 100;
      const overallSuccessRate = presentDays > 0 
        ? Math.round(((bedOnTimeDays + mpOnTimeDays + mangalaratiDays + classDays) / (divisor * 4)) * 100)
        : 100;

      const strikes = devoteeStrikesMap[student.id]?.strikes ?? student.monthlyStrikes;

      let verdictType: MonthlyDevoteeStats['verdictType'] = 'VOICE_SUCCESS';
      let verdictLabelEn = 'VOICE SUCCESS (Exemplary Sadhaka)';
      let verdictLabelBn = 'ভয়েস সাকসেস (অনুকরণীয় সাধক)';

      if (student.group === 'VOICE') {
        if (strikes >= 3 || overallSuccessRate < 75) {
          verdictType = 'VOICE_DEMOTION';
          verdictLabelEn = 'DEMOTION TO LOTUS (Failed Criteria)';
          verdictLabelBn = 'লোটাসে অবনমন (ভয়েস মানদণ্ডে অনুত্তীর্ণ)';
        } else if (strikes === 2 || overallSuccessRate < 90) {
          verdictType = 'VOICE_WARNING';
          verdictLabelEn = 'VOICE WARNING (Under Review)';
          verdictLabelBn = 'ভয়েস সতর্কতা (পর্যবেক্ষণে)';
        }
      } else {
        if (overallSuccessRate >= 90 && strikes <= 1) {
          verdictType = 'LOTUS_SUCCESS';
          verdictLabelEn = 'LOTUS SUCCESS (Promotion Eligible)';
          verdictLabelBn = 'লোটাস সাকসেস (ভয়েসে পদোন্নতির যোগ্য)';
        } else {
          verdictType = 'LOTUS_ACTIVE';
          verdictLabelEn = 'LOTUS ACTIVE (Continue Improvement)';
          verdictLabelBn = 'লোটাস সক্রিয় (উন্নতি চলমান)';
        }
      }

      return {
        student,
        totalDaysEvaluated,
        presentDays,
        absentDays,
        bedOnTimeDays,
        wakeOnTimeDays: presentDays,
        mpOnTimeDays,
        mangalaratiDays,
        classDays,
        bedSuccessRate,
        mpSuccessRate,
        mangalaratiRate: 100,
        classRate: 100,
        overallSuccessRate,
        totalStrikes: strikes,
        verdictType,
        verdictLabelEn,
        verdictLabelBn
      };
    });
  }, [dailyRecords, students, selectedVerdictMonth, devoteeStrikesMap]);

  const generateMonthlyVerdictReport = (): string => {
    const voiceStats = monthlyStats.filter(s => s.student.group === 'VOICE');
    const lotusStats = monthlyStats.filter(s => s.student.group === 'LOTUS');

    const [year, month] = (selectedVerdictMonth || '').split('-');
    const monthDate = (!year || !month) ? new Date() : new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
    const monthFormatted = safeFormatDate(monthDate, { month: 'long', year: 'numeric' });

    let report = `📊 *ADVAITA VOICE — MONTHLY DISCIPLINE & SADHANA VERDICT* 📊\n`;
    report += `📅 *Evaluation Month:* ${monthFormatted}\n`;
    report += `🏛️ *Ashram:* Advaita VOICE (Chittagong University)\n`;
    report += `───────────────────────────\n`;

    report += `🌟 *1. VOICE GROUP EVALUATION (${voiceStats.length} Devotees)*\n\n`;
    voiceStats.forEach((st, i) => {
      report += `${i + 1}. *${st.student.name}*\n`;
      report += `   • Success Rate: *${st.overallSuccessRate}%* (Present: ${st.presentDays}/${st.totalDaysEvaluated} days)\n`;
      report += `   • Bed: ${st.bedSuccessRate}% | MP: ${st.mpSuccessRate}%\n`;
      report += `   • Strikes: ${st.totalStrikes} strike${st.totalStrikes !== 1 ? 's' : ''}\n`;
      report += `   • Verdict: *${st.verdictLabelEn}*\n\n`;
    });

    report += `───────────────────────────\n`;
    report += `🪷 *2. LOTUS GROUP EVALUATION (${lotusStats.length} Devotees)*\n\n`;
    lotusStats.forEach((st, i) => {
      report += `${i + 1}. *${st.student.name}*\n`;
      report += `   • Success Rate: *${st.overallSuccessRate}%* (Present: ${st.presentDays}/${st.totalDaysEvaluated} days)\n`;
      report += `   • Bed: ${st.bedSuccessRate}% | MP: ${st.mpSuccessRate}%\n`;
      report += `   • Strikes: ${st.totalStrikes} strike${st.totalStrikes !== 1 ? 's' : ''}\n`;
      report += `   • Verdict: *${st.verdictLabelEn}*\n\n`;
    });

    report += `───────────────────────────\n`;
    report += `🙏 *Approved by:* Counselor & Management Board (Advaita VOICE)\n`;
    return report;
  };

  // Actions
  const getActiveReportText = () =>
    auditMode === 'NIGHT' ? generateSangaNightReport() : generateMorningProgramReport();

  const handleSendWhatsApp = () => {
    shareToWhatsAppOrSystem({ text: getActiveReportText() });
  };

  const handleShareNative = async () => {
    const text = getActiveReportText();
    const title = auditMode === 'NIGHT' ? 'Night Status Report' : 'Morning Program Report';
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text });
        return;
      } catch {
        // Fallback to system/WhatsApp share helper
      }
    }
    shareToWhatsAppOrSystem({ title, text });
  };

  const handleCopyReport = () => {
    const text = getActiveReportText();
    navigator.clipboard.writeText(text).then(() => {
      setCopiedJustNow(true);
      setTimeout(() => setCopiedJustNow(false), 1600);
      toast.success(isBn ? 'রিপোর্ট কপি হয়েছে!' : 'Report copied to clipboard!');
      triggerHaptic('success');
    });
  };

  const handlePreviewReport = () => {
    const title = auditMode === 'NIGHT' 
      ? (isBn ? 'নৈশ স্ট্যাটাস রিপোর্ট প্রিভিউ' : 'Night Status Report Preview')
      : (isBn ? 'মর্নিং প্রোগ্রাম রিপোর্ট প্রিভিউ' : 'Morning Program Report Preview');
    const content = auditMode === 'NIGHT' ? generateSangaNightReport() : generateMorningProgramReport();
    setPreviewReport({ title, content });
  };

  const handleSaveAll = async () => {
    setIsCloudSyncing(true);
    const toastId = toast.loading(isBn ? 'ক্লাউডে সংরক্ষণ করা হচ্ছে...' : 'Saving to cloud...');
    try {
      const reporter = currentUserEmail || 'Incharge';
      const entries: DailyDisciplineEntry[] = students.map(s => getEntry(s.id));
      const syncedStudents = students.map(s => {
        const { strikes } = calculateDevoteeStrikes(s.id, dailyRecords, selectedVerdictMonth, s.manualStrikeDelta ?? 0);
        return {
          ...s,
          monthlyStrikes: strikes,
          status: resolveStrikeStatus(strikes)
        };
      });
      setStudents(syncedStudents);
      await saveBulkDailyDisciplineEntriesToCloud(entries, reporter);
      await saveDisciplineStudents(syncedStudents);
      toast.success(isBn ? '✅ সকল রেকর্ড সফলভাবে ক্লাউডে সংরক্ষিত হয়েছে!' : 'All records saved to cloud!', { id: toastId });
      setLastCloudSyncTime(new Date());
    } catch {
      toast.error(isBn ? 'সংরক্ষণ ব্যর্থ হয়েছে' : 'Save failed', { id: toastId });
    } finally {
      setIsCloudSyncing(false);
    }
  };

  const voiceStudents = students.filter(s => s.group === 'VOICE');
  const lotusStudents = students.filter(s => s.group === 'LOTUS');

  const metaDateLabel = `${selectedDate.getDate()} ${selectedDate.toLocaleString('en-US', { month: 'long' })}, ${selectedDate.getFullYear()}`;
  const metaDayLabel = selectedDate.toLocaleString(isBn ? 'bn-BD' : 'en-US', { weekday: 'long' });
  const activeRepTime = auditMode === 'NIGHT' ? nightReportingTime : morningReportingTime;

  const renderSangaDevoteeGroup = (
    groupTitle: string,
    groupKey: GroupType,
    list: StudentDisciplineRecord[],
    observedTime: string,
    obsKey: 'night_voice' | 'night_lotus' | 'morning_voice' | 'morning_lotus'
  ) => (
    <section>
      {/* Exact sanga.html .section-header */}
      <div className="flex items-center justify-between gap-1.5 mt-3.5 mb-2 pb-[5px] border-b-2 border-[#25d366]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-bold text-[14px] text-[#075e54] dark:text-[#25d366] truncate">
            {groupTitle}
          </span>
          <button
            type="button"
            onClick={() => {
              setManageGroupTarget(groupKey);
              triggerHaptic('light');
            }}
            className="bg-[#f8fafc] dark:bg-slate-800 text-[#334155] dark:text-slate-200 border border-[#cbd5e1] dark:border-slate-700 rounded-[6px] text-[11px] font-semibold px-2 py-[2px] cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition shrink-0"
          >
            {isBn ? 'পরিচালনা' : 'Manage'}
          </button>
        </div>

        <div className="flex items-center gap-1.5 text-[11.5px] text-[#64748b] dark:text-slate-400 shrink-0">
          <span>Observed:</span>
          <button
            type="button"
            onClick={() =>
              openSangaTimePicker(
                obsKey,
                isBn ? `${groupTitle} পর্যবেক্ষণ সময়` : `${groupTitle} Observed Time`,
                observedTime
              )
            }
            className="bg-white dark:bg-slate-900 border border-[#cbd5e1] dark:border-slate-700 rounded-[6px] px-2 py-[3px] text-[12px] font-semibold text-[#0f172a] dark:text-slate-100 cursor-pointer shadow-[0_1px_3px_rgba(0,0,0,0.05)] hover:border-[#25d366] transition"
            title={isBn ? 'সময় পরিবর্তন করতে ট্যাপ করুন' : 'Tap to change observed time'}
          >
            {observedTime}
          </button>
        </div>
      </div>

      {/* Exact sanga.html .devotee-card list */}
      <div>
        {list.map((student) => {
          const entry = getEntry(student.id);
          const strikes = devoteeStrikesMap[student.id]?.strikes ?? student.monthlyStrikes;
          const isNight = auditMode === 'NIGHT';
          const isOnTime = isNight ? (!entry.isAbsent && entry.sleptOnTime) : (!entry.isAbsent && entry.morningProgramOnTime);
          const isLate = !entry.isAbsent && (isNight ? !entry.sleptOnTime : !entry.morningProgramOnTime);
          const lateMinutes = isNight ? entry.bedLateMinutes : entry.mpLateMinutes;
          const lateReasons = isNight ? NIGHT_LATE_REASONS : MORNING_LATE_REASONS;

          const statusLabel = entry.isAbsent
            ? (isBn && !isNight ? 'ছুটি.' : 'Absent.')
            : isOnTime
              ? (isNight ? 'In bed.' : (isBn ? 'অন-টাইম.' : 'On Time.'))
              : (isNight ? 'Not In bed.' : (isBn ? 'দেরি.' : 'Late.'));

          const slotStyle = entry.isAbsent
            ? 'bg-sky-500/12 border-sky-500 text-sky-900 dark:text-sky-300'
            : isOnTime
              ? 'bg-[#25d366]/12 border-[#25d366] text-[#0f172a] dark:text-[#25d366]'
              : 'bg-rose-500/12 border-rose-500 text-rose-800 dark:text-rose-300';

          return (
            <div
              key={student.id}
              className="bg-white dark:bg-slate-900 border border-[#e2e8f0] dark:border-slate-700/80 rounded-[8px] px-2.5 py-[4px] mb-[5px]"
            >
              <div className="flex items-center justify-between gap-2 min-h-[36px]">
                {/* Left: bullet + devotee name + uncapped strike pill */}
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  <span className="text-[13px] font-semibold text-[#1e293b] dark:text-slate-100 truncate">
                    • {cleanName(student.name)}
                  </span>
                  {strikes > 0 && (
                    <span
                      title={`${strikes} strikes this month`}
                      className={`text-[10px] font-bold px-1.5 py-[1px] rounded-full shrink-0 ${
                        strikes <= 2
                          ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
                          : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
                      }`}
                    >
                      {strikes}
                    </span>
                  )}
                </div>

                {/* Right: exact sanga.html 120px status slot pill */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveStatusStudentId(student.id);
                    triggerHaptic('light');
                  }}
                  className={`w-[120px] h-[28px] rounded-[6px] border-[1.5px] flex items-center justify-center gap-1 text-[11.5px] font-bold cursor-pointer shrink-0 transition hover:brightness-95 ${slotStyle}`}
                  title={isBn ? 'স্ট্যাটাস ও বিস্তারিত পরিবর্তন করুন' : 'Tap to update status & details'}
                >
                  <span className="truncate">{statusLabel}</span>
                  {isLate && lateMinutes ? (
                    <span className="text-[10px] font-mono opacity-80">+{lateMinutes}m</span>
                  ) : null}
                </button>
              </div>

              {/* Subtle Morning Sadhana tag strip ONLY if any check was toggled off (keeps On-Time rows 36px clean) */}
              {!isNight && !entry.isAbsent && (!entry.mangalaratiAttended || !entry.morningClassAttended || !entry.wokeUpOnTime) && (
                <div className="pb-1 pt-0.5 flex items-center gap-1.5 flex-wrap text-[10px] text-slate-500">
                  {!entry.mangalaratiAttended && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                      {isBn ? 'মঙ্গল আরতি নেই' : 'No Mangalarati'}
                    </span>
                  )}
                  {!entry.morningClassAttended && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                      {isBn ? 'ভাগবত ক্লাস নেই' : 'No SB Class'}
                    </span>
                  )}
                  {!entry.wokeUpOnTime && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                      {isBn ? '৪টায় জাগরণ হয়নি' : 'Late Wake'}
                    </span>
                  )}
                </div>
              )}

              {/* Smooth sanga.html .reason-box when Late / Not In bed */}
              {isLate && (
                <div className="mt-1 pt-1.5 pb-1 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-1.5">
                  <div className="flex items-center gap-1 shrink-0">
                    <Clock size={11} className="text-rose-500 shrink-0" />
                    <input
                      type="number"
                      min="1"
                      max="360"
                      value={lateMinutes ?? ''}
                      placeholder="15"
                      onChange={(e) => {
                        const raw = e.target.value;
                        const val = raw === '' ? undefined : parseInt(raw, 10);
                        const cleaned = isNaN(val as number) ? undefined : val;
                        updateEntry(student.id, isNight ? { bedLateMinutes: cleaned } : { mpLateMinutes: cleaned });
                      }}
                      className="w-11 px-1 py-0.5 text-center font-semibold text-[11px] rounded bg-[#f8fafc] dark:bg-slate-800 border border-[#cbd5e1] dark:border-slate-700 text-[#0f172a] dark:text-slate-100 focus:outline-none focus:border-[#075e54]"
                    />
                    <select
                      value={lateMinutes ?? ''}
                      onChange={(e) => {
                        const val = e.target.value ? parseInt(e.target.value, 10) : undefined;
                        updateEntry(student.id, isNight ? { bedLateMinutes: val } : { mpLateMinutes: val });
                        triggerHaptic('light');
                      }}
                      className="px-1.5 py-0.5 text-[11px] rounded bg-[#f8fafc] dark:bg-slate-800 border border-[#cbd5e1] dark:border-slate-700 text-[#334155] dark:text-slate-200 cursor-pointer focus:outline-none"
                    >
                      <option value="">+m</option>
                      {[5, 10, 15, 20, 25, 30, 45, 60, 90, 120].map(m => (
                        <option key={m} value={m}>+{m}m</option>
                      ))}
                    </select>
                  </div>

                  <select
                    value={lateReasons.includes(entry.reason || '') ? (entry.reason || '') : ''}
                    onChange={(e) => {
                      if (e.target.value) {
                        updateEntry(student.id, { reason: e.target.value });
                        triggerHaptic('light');
                      }
                    }}
                    className="px-2 py-0.5 text-[11px] rounded bg-[#f8fafc] dark:bg-slate-800 border border-[#cbd5e1] dark:border-slate-700 text-[#334155] dark:text-slate-200 cursor-pointer focus:outline-none sm:max-w-[140px]"
                  >
                    <option value="">{isBn ? 'কারণ বাছুন' : 'Reason...'}</option>
                    {lateReasons.map(r => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>

                  <input
                    type="text"
                    value={entry.reason || ''}
                    placeholder={isBn ? 'কারণ লিখুন...' : 'Reason...'}
                    onChange={(e) => updateEntry(student.id, { reason: e.target.value })}
                    className="flex-1 px-2 py-0.5 rounded bg-[#f8fafc] dark:bg-slate-800 border border-[#cbd5e1] dark:border-slate-700 text-[11.5px] text-[#0f172a] dark:text-slate-100 focus:outline-none focus:border-[#075e54]"
                  />
                </div>
              )}

              {/* Smooth sanga.html .reason-box when Absent */}
              {entry.isAbsent && (
                <div className="mt-1 pt-1.5 pb-1 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-1.5">
                  <select
                    value={ABSENCE_REASONS_LIST.includes(entry.absenceReason || '') ? (entry.absenceReason || '') : ''}
                    onChange={(e) => {
                      if (e.target.value) {
                        updateEntry(student.id, { absenceReason: e.target.value });
                        triggerHaptic('light');
                      }
                    }}
                    className="px-2 py-0.5 text-[11px] rounded bg-[#f8fafc] dark:bg-slate-800 border border-[#cbd5e1] dark:border-slate-700 text-[#334155] dark:text-slate-200 cursor-pointer focus:outline-none sm:max-w-[165px]"
                  >
                    <option value="">{isBn ? 'ছুটির কারণ বাছুন' : 'Leave Reason...'}</option>
                    {ABSENCE_REASONS_LIST.map(r => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={entry.absenceReason || ''}
                    placeholder={isBn ? 'অনুপস্থিতির কারণ...' : 'Reason for absence...'}
                    onChange={(e) => updateEntry(student.id, { absenceReason: e.target.value })}
                    className="flex-1 px-2 py-0.5 rounded bg-[#f8fafc] dark:bg-slate-800 border border-[#cbd5e1] dark:border-slate-700 text-[11.5px] text-[#0f172a] dark:text-slate-100 focus:outline-none focus:border-[#075e54]"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );

  return (
    <div className={embedded ? 'w-full' : 'min-h-screen bg-[#f0f2f5] dark:bg-slate-950 text-[#1e293b] dark:text-slate-100 py-3 px-2.5 sm:px-4'}>
      <div className="max-w-[580px] mx-auto">

        {/* ===================== EXACT SANGA.HTML .app-container ===================== */}
        <div className="bg-white dark:bg-slate-900 rounded-[12px] shadow-[0_4px_18px_rgba(0,0,0,0.06)] border border-slate-200/70 dark:border-slate-800 p-[14px]">

          {/* .app-header */}
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-1.5 min-w-0">
              {!embedded && (
                <Link
                  to="/"
                  className="p-1 rounded-md bg-[#f8fafc] dark:bg-slate-800 border border-[#cbd5e1] dark:border-slate-700 text-[#075e54] dark:text-[#25d366] hover:bg-slate-100 transition shrink-0"
                  title="Back to Hub Home"
                >
                  <ChevronLeft size={15} />
                </Link>
              )}
              <h2 className="text-[18px] font-bold text-[#075e54] dark:text-[#25d366] tracking-tight truncate">
                {auditMode === 'NIGHT' ? 'Night Status Report' : 'Morning Program Report'}
              </h2>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handlePreviewReport}
                className="p-1.5 rounded-full bg-[#f8fafc] dark:bg-slate-800 border border-[#cbd5e1] dark:border-slate-700 text-[#334155] dark:text-slate-300 hover:border-[#25d366] transition cursor-pointer"
                title={isBn ? 'রিপোর্ট প্রিভিউ' : 'Preview Report'}
              >
                <Eye size={12} />
              </button>

              <button
                type="button"
                onClick={() => setIsHistoryModalOpen(true)}
                className="p-1.5 rounded-full bg-[#f8fafc] dark:bg-slate-800 border border-[#cbd5e1] dark:border-slate-700 text-[#334155] dark:text-slate-300 hover:border-[#25d366] transition cursor-pointer"
                title={isBn ? 'অডিট হিস্ট্রি' : 'Audit History'}
              >
                <History size={12} />
              </button>

              {user ? (
                <button
                  type="button"
                  onClick={() => setIsAuthModalOpen(true)}
                  className="p-1.5 rounded-full bg-[#f8fafc] dark:bg-slate-800 border border-[#cbd5e1] dark:border-slate-700 text-[#075e54] dark:text-[#25d366] transition cursor-pointer"
                  title={currentUserEmail || 'Logged In'}
                >
                  <UserCheck size={12} />
                </button>
              ) : (
                <Link
                  to="/login"
                  className="p-1.5 rounded-full bg-[#f8fafc] dark:bg-slate-800 border border-[#cbd5e1] dark:border-slate-700 text-[#075e54] dark:text-[#25d366] transition"
                  title={isBn ? 'লগইন' : 'Login'}
                >
                  <Key size={12} />
                </Link>
              )}

              <button
                type="button"
                onClick={() => {
                  toggleLanguage();
                  triggerHaptic('light');
                }}
                className="bg-[#f8fafc] dark:bg-slate-800 border border-[#cbd5e1] dark:border-slate-700 rounded-[20px] px-2.5 py-[3px] text-[11.5px] font-bold text-[#0f172a] dark:text-slate-100 cursor-pointer flex items-center gap-1 hover:border-[#25d366] transition"
                title="Switch Language"
              >
                <Globe size={11} className="text-[#075e54] dark:text-[#25d366]" />
                <span>{isBn ? 'English' : 'বাংলা'}</span>
              </button>
            </div>
          </div>

          {/* Compact Morning / Night Report Mode Selector */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#f8fafc] dark:bg-slate-800/80 rounded-[8px] border border-[#cbd5e1] dark:border-slate-700 mb-3">
            <button
              type="button"
              onClick={() => {
                setAuditMode('MORNING');
                triggerHaptic('light');
              }}
              className={`py-1.5 px-2.5 rounded-[6px] font-bold text-[12px] transition flex items-center justify-center gap-1.5 cursor-pointer ${
                auditMode === 'MORNING'
                  ? 'bg-[#075e54] text-white'
                  : 'text-[#475569] dark:text-slate-400 hover:text-[#075e54] dark:hover:text-slate-200'
              }`}
            >
              <Sun size={13} className={auditMode === 'MORNING' ? 'text-[#25d366]' : 'text-slate-400'} />
              <span className="truncate">{isBn ? 'সকালের প্রোগ্রাম' : 'Morning Report'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAuditMode('NIGHT');
                triggerHaptic('light');
              }}
              className={`py-1.5 px-2.5 rounded-[6px] font-bold text-[12px] transition flex items-center justify-center gap-1.5 cursor-pointer ${
                auditMode === 'NIGHT'
                  ? 'bg-[#075e54] text-white'
                  : 'text-[#475569] dark:text-slate-400 hover:text-[#075e54] dark:hover:text-slate-200'
              }`}
            >
              <Moon size={13} className={auditMode === 'NIGHT' ? 'text-[#25d366]' : 'text-slate-400'} />
              <span className="truncate">{isBn ? 'নৈশ রিপোর্ট' : 'Night Report'}</span>
            </button>
          </div>

          {/* Exact sanga.html .meta-panel */}
          <div className="bg-[#f8fafc] dark:bg-slate-800/60 border border-[#cbd5e1] dark:border-slate-700 rounded-[8px] px-3 py-2 mb-3.5">
            <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold text-[#475569] dark:text-slate-300 mb-1.5 pb-1 border-b border-dashed border-[#cbd5e1] dark:border-slate-700">
              <div className="flex items-center gap-1.5">
                <span>{isBn ? 'অটো তারিখ ও সময় মোড' : 'Auto Date & Time Mode'}</span>
                {!isAutoDateTime && (
                  <span className="inline-flex items-center gap-0.5 ml-1">
                    <button
                      type="button"
                      onClick={() => changeDate(-1)}
                      className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 cursor-pointer"
                      title="Previous Day"
                    >
                      <ChevronLeft size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => changeDate(1)}
                      className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 cursor-pointer"
                      title="Next Day"
                    >
                      <ChevronRight size={12} />
                    </button>
                  </span>
                )}
                {!isToday && (
                  <button
                    type="button"
                    onClick={() => setSelectedDate(new Date())}
                    className="px-1.5 py-[1px] rounded bg-[#075e54] text-white text-[10px] font-bold cursor-pointer"
                  >
                    Today
                  </button>
                )}
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={isAutoDateTime}
                onClick={toggleAutoDateTime}
                className="flex items-center gap-1.5 cursor-pointer shrink-0"
                title="Toggle Auto Date & Time"
              >
                <span>{isAutoDateTime ? (isBn ? 'চালু (Auto)' : 'Auto') : (isBn ? 'বন্ধ (Manual)' : 'Manual')}</span>
                <div
                  className={`w-[32px] h-[17px] rounded-[10px] relative transition-colors ${
                    isAutoDateTime ? 'bg-[#25d366]' : 'bg-[#cbd5e1] dark:bg-slate-600'
                  }`}
                >
                  <div
                    className={`w-[13px] h-[13px] rounded-full bg-white absolute top-[2px] left-[2px] transition-transform ${
                      isAutoDateTime ? 'translate-x-[15px]' : 'translate-x-0'
                    }`}
                  />
                </div>
              </button>
            </div>

            <div className="flex items-center justify-around gap-1.5 text-[12px] text-[#334155] dark:text-slate-300 overflow-x-auto no-scrollbar whitespace-nowrap">
              <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                <Calendar size={11} className="text-[#075e54] dark:text-[#25d366] shrink-0" />
                <span>{isBn ? 'তারিখ:' : 'Date:'}</span>
                <span className="font-bold text-[#0f172a] dark:text-slate-100 px-1.5 py-[2px] rounded-[5px] bg-white dark:bg-slate-900 border border-[#cbd5e1] dark:border-slate-700 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
                  {metaDateLabel}
                </span>
                <input
                  type="date"
                  value={dateIso}
                  onChange={(e) => e.target.value && setSelectedDate(parseIsoDate(e.target.value))}
                  className="sr-only"
                />
              </label>

              <span className="text-[#cbd5e1] dark:text-slate-600 font-bold">|</span>

              <div className="inline-flex items-center gap-1">
                <span>{isBn ? 'বার:' : 'Day:'}</span>
                <span className="font-bold text-[#0f172a] dark:text-slate-100 px-1.5 py-[2px] rounded-[5px] bg-white dark:bg-slate-900 border border-transparent">
                  {metaDayLabel}
                </span>
              </div>

              <span className="text-[#cbd5e1] dark:text-slate-600 font-bold">|</span>

              <button
                type="button"
                onClick={() =>
                  openSangaTimePicker(
                    auditMode === 'NIGHT' ? 'night_rep' : 'morning_rep',
                    isBn ? 'রিপোর্টিং সময়' : 'Reporting Time',
                    activeRepTime
                  )
                }
                className="inline-flex items-center gap-1 cursor-pointer"
                title={isBn ? 'রিপোর্টিং সময় পরিবর্তন করুন' : 'Change Reporting Time'}
              >
                <span>{isBn ? 'সময়:' : 'Time:'}</span>
                <span className="font-bold text-[#0f172a] dark:text-slate-100 px-1.5 py-[2px] rounded-[5px] bg-white dark:bg-slate-900 border border-[#cbd5e1] dark:border-slate-700 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
                  {activeRepTime}
                </span>
              </button>
            </div>
          </div>

          {/* ===================== VOICE & LOTUS GROUPS (SANGA.HTML LAYOUT FOR BOTH NIGHT & MORNING) ===================== */}
          <div>
            {auditMode === 'NIGHT' ? (
              <>
                {renderSangaDevoteeGroup('Voice Devotees', 'VOICE', voiceStudents, nightVoiceObserved, 'night_voice')}
                {renderSangaDevoteeGroup('Lotus Devotees', 'LOTUS', lotusStudents, nightLotusObserved, 'night_lotus')}
              </>
            ) : (
              <>
                {renderSangaDevoteeGroup('Voice Devotees', 'VOICE', voiceStudents, morningVoiceObserved, 'morning_voice')}
                {renderSangaDevoteeGroup('Lotus Devotees', 'LOTUS', lotusStudents, morningLotusObserved, 'morning_lotus')}
              </>
            )}
          </div>

          {/* ===================== EXACT SANGA.HTML BOTTOM STACK ===================== */}
          <button
            type="button"
            onClick={handleSaveAll}
            disabled={isCloudSyncing}
            className="w-full mt-3.5 bg-[#0f172a] hover:bg-[#1e293b] active:bg-[#334155] dark:bg-[#075e54] dark:hover:bg-[#054a42] text-white rounded-[8px] py-[10px] text-[13.5px] font-bold flex items-center justify-center gap-2 cursor-pointer transition disabled:opacity-60"
          >
            {isCloudSyncing && <RefreshCw size={14} className="animate-spin" />}
            <span>Submit</span>
          </button>

          {/* Exact sanga.html asymmetric 3-button .sketch-action-bar [3fr WhatsApp | 1fr Share | 1fr Copy] */}
          <div className="flex items-center gap-[8px] mt-[10px]">
            <button
              type="button"
              onClick={handleSendWhatsApp}
              title="WhatsApp"
              className="flex-[3] h-[38px] bg-white dark:bg-slate-900 border-[1.5px] border-[#94a3b8] dark:border-slate-600 rounded-[8px] flex items-center justify-center text-[#1e293b] dark:text-slate-100 hover:bg-[#f1f5f9] dark:hover:bg-slate-800 active:scale-[0.98] transition cursor-pointer"
            >
              <svg className="w-[19px] h-[19px] stroke-[#334155] dark:stroke-slate-200 fill-none" viewBox="0 0 24 24" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                <path d="M9.5 9a.5.5 0 0 0-.5.5v.5c0 2.5 2 4.5 4.5 4.5h.5a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5l-1-.2a.5.5 0 0 0-.5.2l-.3.4a3.6 3.6 0 0 1-1.6-1.6l.4-.3a.5.5 0 0 0 .2-.5l-.2-1a.5.5 0 0 0-.5-.5z" strokeWidth={1.5} />
              </svg>
            </button>

            <button
              type="button"
              onClick={handleShareNative}
              title="Share"
              className="flex-1 h-[38px] bg-white dark:bg-slate-900 border-[1.5px] border-[#94a3b8] dark:border-slate-600 rounded-[8px] flex items-center justify-center text-[#334155] dark:text-slate-200 hover:bg-[#f1f5f9] dark:hover:bg-slate-800 active:scale-[0.98] transition cursor-pointer"
            >
              <Share2 size={18} strokeWidth={1.8} />
            </button>

            <button
              type="button"
              onClick={handleCopyReport}
              title="Copy"
              className="flex-1 h-[38px] bg-white dark:bg-slate-900 border-[1.5px] border-[#94a3b8] dark:border-slate-600 rounded-[8px] flex items-center justify-center text-[#334155] dark:text-slate-200 hover:bg-[#f1f5f9] dark:hover:bg-slate-800 active:scale-[0.98] transition cursor-pointer"
            >
              {copiedJustNow ? <Check size={18} className="text-[#075e54] dark:text-[#25d366]" strokeWidth={2.2} /> : <Copy size={18} strokeWidth={1.8} />}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsMonthlyModalOpen(true)}
            className="w-full mt-[12px] bg-white dark:bg-slate-900 border-[1.5px] border-[#94a3b8] dark:border-slate-600 rounded-[8px] py-[10px] text-[12.5px] font-bold text-[#1e293b] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <span>{isBn ? 'মাসিক রিপোর্ট শিট দেখুন' : 'View Monthly Report Sheet'}</span>
            {lastCloudSyncTime && <span className="w-1.5 h-1.5 rounded-full bg-[#25d366]" title={`Synced ${lastCloudSyncTime.toLocaleTimeString()}`} />}
          </button>
        </div>

        {/* ===================== MODAL 1: SANGA MATRIX & MONTHLY VERDICT MODAL ===================== */}
        {isMonthlyModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto animate-fade-in">
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-5xl w-full p-4 sm:p-6 shadow-2xl max-h-[92vh] flex flex-col gap-4">
              
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <Award size={20} />
                  </div>
                  <div>
                    <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white">
                      মাসিক উপস্থিতি ও শৃঙ্খলা প্রতিবেদন
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Sanga's Night Matrix & Monthly Discipline Verdict
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Month Picker */}
                  <input
                    type="month"
                    value={selectedVerdictMonth}
                    onChange={(e) => e.target.value && setSelectedVerdictMonth(e.target.value)}
                    className="px-2.5 py-1 text-xs rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-bold"
                  />

                  <button
                    type="button"
                    onClick={() => setIsMonthlyModalOpen(false)}
                    className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 transition cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Tabs: Matrix Spreadsheet vs Verdict Summary */}
              <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                <button
                  type="button"
                  onClick={() => setMonthlyModalTab('MATRIX')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    monthlyModalTab === 'MATRIX'
                      ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                      : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  📊 Sanga's Matrix Spreadsheet
                </button>

                <button
                  type="button"
                  onClick={() => setMonthlyModalTab('VERDICT')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    monthlyModalTab === 'VERDICT'
                      ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                      : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  🏆 Sadhana & Strike Verdict
                </button>
              </div>

              {/* Tab 1: Sanga's Matrix Spreadsheet (from sanga.html) */}
              {monthlyModalTab === 'MATRIX' && (
                <div className="flex-1 overflow-auto space-y-3" id="sanga-matrix-container">
                  <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-2xl">
                    <table className="w-full text-[11px] text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-300">
                          <th className="p-2.5 font-black sticky left-0 bg-slate-100 dark:bg-slate-800 z-10 border-b border-slate-200 dark:border-slate-700 min-w-[140px]">
                            Devotee Name
                          </th>
                          {Array.from({ length: 31 }, (_, i) => i + 1).map(day => (
                            <th key={day} className="p-1 text-center font-bold border-b border-slate-200 dark:border-slate-700 min-w-[28px]">
                              {day}
                            </th>
                          ))}
                          <th className="p-2 text-center font-black bg-emerald-100/60 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-b border-slate-200 dark:border-slate-700 min-w-[50px]">
                            Bed
                          </th>
                          <th className="p-2 text-center font-black bg-rose-100/60 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border-b border-slate-200 dark:border-slate-700 min-w-[50px]">
                            Out
                          </th>
                          <th className="p-2 text-center font-black bg-sky-100/60 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border-b border-slate-200 dark:border-slate-700 min-w-[50px]">
                            Abs
                          </th>
                          <th className="p-2 text-center font-black bg-amber-100/60 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-b border-slate-200 dark:border-slate-700 min-w-[58px]">
                            Strikes
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {([
                          {
                            label: '• Voice Devotees',
                            headerClass: 'bg-amber-50/50 dark:bg-amber-950/20 font-bold text-amber-700 dark:text-amber-300',
                            list: voiceStudents,
                          },
                          {
                            label: '• Lotus Devotees',
                            headerClass: 'bg-indigo-50/50 dark:bg-indigo-950/20 font-bold text-indigo-700 dark:text-indigo-300',
                            list: lotusStudents,
                          },
                        ] as const).map(section => (
                          <React.Fragment key={section.label}>
                            <tr className={section.headerClass}>
                              <td colSpan={36} className="p-1.5 px-3 uppercase tracking-wider text-[10px]">
                                {section.label}
                              </td>
                            </tr>
                            {section.list.map(student => {
                              let totalBed = 0;
                              let totalOut = 0;
                              let totalAbs = 0;
                              const studentStrikes = devoteeStrikesMap[student.id]?.strikes ?? student.monthlyStrikes;

                              return (
                                <tr key={student.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                  <td className="p-2 font-bold sticky left-0 bg-white dark:bg-slate-900 z-10 truncate max-w-[150px]">
                                    {cleanName(student.name)}
                                  </td>
                                  {Array.from({ length: 31 }, (_, i) => i + 1).map(day => {
                                    const dayStr = `${selectedVerdictMonth}-${String(day).padStart(2, '0')}`;
                                    const entry = dailyRecords[dayStr]?.[student.id];

                                    if (!entry) {
                                      return (
                                        <td key={day} className="p-1 text-center text-slate-300 dark:text-slate-700">
                                          -
                                        </td>
                                      );
                                    }

                                    if (entry.isAbsent) {
                                      totalAbs++;
                                      return (
                                        <td key={day} className="p-1 text-center text-sky-600 font-bold" title={entry.absenceReason || 'Absent'}>
                                          A
                                        </td>
                                      );
                                    }

                                    if (!entry.sleptOnTime) {
                                      totalOut++;
                                      return (
                                        <td key={day} className="p-1 text-center text-rose-600 font-black bg-rose-50 dark:bg-rose-950/30" title={entry.reason || 'Late Bed'}>
                                          ✕
                                        </td>
                                      );
                                    }

                                    totalBed++;
                                    return (
                                      <td key={day} className="p-1 text-center text-emerald-600 font-bold">
                                        ✓
                                      </td>
                                    );
                                  })}
                                  <td className="p-2 text-center font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50/30 dark:bg-emerald-950/20">
                                    {totalBed}
                                  </td>
                                  <td className="p-2 text-center font-bold text-rose-700 dark:text-rose-300 bg-rose-50/30 dark:bg-rose-950/20">
                                    {totalOut}
                                  </td>
                                  <td className="p-2 text-center font-bold text-sky-700 dark:text-sky-300 bg-sky-50/30 dark:bg-sky-950/20">
                                    {totalAbs}
                                  </td>
                                  <td className={`p-2 text-center font-black ${
                                    studentStrikes === 0
                                      ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50/20 dark:bg-emerald-950/10'
                                      : studentStrikes <= 2
                                        ? 'text-amber-700 dark:text-amber-300 bg-amber-50/40 dark:bg-amber-950/20'
                                        : 'text-rose-700 dark:text-rose-300 bg-rose-50/40 dark:bg-rose-950/20'
                                  }`}>
                                    {studentStrikes}
                                  </td>
                                </tr>
                              );
                            })}
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2">
                    <p className="text-[11px] text-slate-400">
                      চিহ্ন পরিচিতি: ✓ = In bed (উপস্থিত) • ✕ = Not In bed (দেরি) • A = Absent (ছুটি)
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        exportTableToPdf({
                          elementId: 'sanga-matrix-container',
                          filename: `Sanga-Night-Matrix-${selectedVerdictMonth}.pdf`,
                          title: 'Advaita VOICE Night Status Matrix',
                          subtitle: `Month: ${selectedVerdictMonth}`
                        }).then(() => toast.success('PDF Exported!')).catch(() => toast.error('PDF Export failed'));
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download size={13} />
                      <span>Export PDF</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Tab 2: Monthly Verdict & Evaluation */}
              {monthlyModalTab === 'VERDICT' && (
                <div className="flex-1 overflow-auto space-y-3">
                  <div className="space-y-2">
                    {monthlyStats.map((st, i) => (
                      <div
                        key={st.student.id}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 flex-wrap"
                      >
                        <div>
                          <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                            {i + 1}. {st.student.name}
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            সাফল্য: <strong>{st.overallSuccessRate}%</strong> (উপস্থিত: {st.presentDays}/{st.totalDaysEvaluated}) • শয়ন: {st.bedSuccessRate}% • এমপি: {st.mpSuccessRate}%
                          </p>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          {canEditGroup ? (
                            <select
                              value={st.student.group}
                              onChange={(e) => {
                                handleUpdateDevoteeGroup(st.student.id, e.target.value as GroupType);
                                triggerHaptic('medium');
                              }}
                              className={`text-[10px] font-black px-2 py-1 rounded-lg border cursor-pointer focus:outline-none transition ${
                                st.student.group === 'VOICE'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                                  : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700'
                              }`}
                              title="গ্রুপ পরিবর্তন করুন (Admin / Manager Only)"
                            >
                              <option value="VOICE">VOICE ▾</option>
                              <option value="LOTUS">LOTUS ▾</option>
                            </select>
                          ) : (
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                              st.student.group === 'VOICE'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300'
                            }`}>
                              {st.student.group}
                            </span>
                          )}

                          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                            st.totalStrikes === 0
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                              : st.totalStrikes <= 2
                                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                                : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 animate-pulse'
                          }`}>
                            ⚡ {st.totalStrikes} Strikes
                          </span>
                          <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200">
                            {st.verdictLabelBn}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const r = generateMonthlyVerdictReport();
                        navigator.clipboard.writeText(r);
                        toast.success('মাসিক মূল্যায়ন কপি হয়েছে!');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy size={13} />
                      <span>কপি মাসিক রিপোর্ট</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ===================== MODAL 2: AUDIT HISTORY QUICK JUMP ===================== */}
        {isHistoryModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 animate-fade-in">
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-4 sm:p-5 shadow-2xl space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <div className="flex items-center gap-2">
                  <History size={16} className="text-amber-500" />
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    অডিট হিস্ট্রি লগ (Audit History)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsHistoryModalOpen(false)}
                  className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="max-h-[60vh] overflow-y-auto space-y-1.5 pr-1">
                {recordedDates.map(date => {
                  const isCurrent = date === dateIso;
                  const formattedDate = safeFormatDate(date, { weekday: 'short', day: 'numeric', month: 'short' });
                  
                  let dayPresent = 0;
                  let dayAbsent = 0;
                  students.forEach(s => {
                    const entry = getEntry(s.id, date);
                    if (entry.isAbsent) dayAbsent++;
                    else dayPresent++;
                  });

                  return (
                    <button
                      key={date}
                      type="button"
                      onClick={() => {
                        setSelectedDate(parseIsoDate(date));
                        setIsHistoryModalOpen(false);
                        triggerHaptic('light');
                      }}
                      className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between transition cursor-pointer ${
                        isCurrent
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-900 dark:text-amber-200 font-bold'
                          : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/60 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs">{date}</span>
                        <span className="text-[11px] text-slate-400">({formattedDate})</span>
                      </div>
                      <div className="text-[11px] font-bold">
                        <span className="text-emerald-600">{dayPresent} উপস্থিত</span>
                        {dayAbsent > 0 && <span className="text-sky-600 ml-1.5">• {dayAbsent} ছুটি</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ===================== MODAL 3: PREVIEW REPORT ===================== */}
        {previewReport && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 animate-fade-in">
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-lg w-full p-4 sm:p-5 shadow-2xl space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  {previewReport.title}
                </h3>
                <button
                  type="button"
                  onClick={() => setPreviewReport(null)}
                  className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-slate-950 text-slate-200 font-mono text-[11px] whitespace-pre-wrap max-h-[60vh] overflow-y-auto leading-relaxed border border-slate-800">
                {previewReport.content}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    shareToWhatsAppOrSystem({ text: previewReport.content });
                    setPreviewReport(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Send size={13} />
                  <span>WhatsApp-এ পাঠান</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(previewReport.content);
                    toast.success('কপি হয়েছে!');
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy size={13} />
                  <span>কপি</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===================== MODAL 4: AUTH & INCHARGE INFO ===================== */}
        {isAuthModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 animate-fade-in">
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-sm w-full p-4 sm:p-5 shadow-2xl space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Shield size={16} className="text-amber-500" />
                  <span>ইনচার্জ ও লগইন প্রোফাইল</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setIsAuthModalOpen(false)}
                  className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-1.5 text-xs">
                <p className="text-slate-500">লগইনকৃত ইমেইল:</p>
                <p className="font-mono font-bold text-slate-800 dark:text-slate-200 break-all">{currentUserEmail || 'None'}</p>
                <p className="text-slate-500 pt-1">অ্যাক্সেস রোল:</p>
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold text-[11px]">
                  {effectiveAuditorRole}
                </span>
              </div>

              {isUserAdmin && (
                <Link
                  to="/discipline-audit/roles"
                  className="w-full py-2 px-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-bold flex items-center justify-center gap-1.5 transition"
                >
                  <span>ইনচার্জ ব্যবস্থাপনা (Manage Incharges)</span>
                  <ExternalLink size={12} />
                </Link>
              )}

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setIsAuthModalOpen(false);
                    toast.success('লগআউট সফল হয়েছে');
                  }}
                  className="flex-1 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
                >
                  লগআউট (Logout)
                </button>
                <button
                  type="button"
                  onClick={() => setIsAuthModalOpen(false)}
                  className="flex-1 py-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-xs font-bold transition cursor-pointer"
                >
                  বন্ধ করুন
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===================== MODAL 5: SANGA TIME PICKER MODAL ===================== */}
        {timePickerTarget && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-white dark:bg-slate-900 rounded-[14px] border border-slate-200 dark:border-slate-700 w-full max-w-[320px] p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                <h3 className="text-[15px] font-bold text-[#075e54] dark:text-[#25d366]">
                  {timePickerTarget.label}
                </h3>
                <button
                  type="button"
                  onClick={() => setTimePickerTarget(null)}
                  className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="flex items-center justify-center gap-2 py-2 bg-[#f9fafb] dark:bg-slate-800/70 rounded-xl border border-slate-200 dark:border-slate-700 px-3">
                <select
                  value={timePickerTarget.hour}
                  onChange={(e) => setTimePickerTarget({ ...timePickerTarget, hour: e.target.value })}
                  className="px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-[#cfd8dc] dark:border-slate-700 text-base font-bold text-[#075e54] dark:text-[#25d366] focus:outline-none focus:border-[#25d366] cursor-pointer"
                >
                  {['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map(h => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
                <span className="font-bold text-slate-400">:</span>
                <select
                  value={timePickerTarget.minute}
                  onChange={(e) => setTimePickerTarget({ ...timePickerTarget, minute: e.target.value })}
                  className="px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-[#cfd8dc] dark:border-slate-700 text-base font-bold text-[#075e54] dark:text-[#25d366] focus:outline-none focus:border-[#25d366] cursor-pointer"
                >
                  {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')).map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
                <div className="flex rounded-lg border border-[#cfd8dc] dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900 ml-1">
                  {(['AM', 'PM'] as const).map(ap => (
                    <button
                      key={ap}
                      type="button"
                      onClick={() => setTimePickerTarget({ ...timePickerTarget, ampm: ap })}
                      className={`px-2.5 py-1.5 text-xs font-bold cursor-pointer transition ${
                        timePickerTarget.ampm === ap
                          ? 'bg-[#075e54] text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {ap}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTimePickerTarget(null)}
                  className="flex-1 py-2 rounded-[8px] bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={applySangaTimePicker}
                  className="flex-1 py-2 rounded-[8px] bg-[#075e54] hover:bg-[#054a42] text-white text-xs font-bold transition cursor-pointer"
                >
                  {isBn ? 'নির্বাচন করুন' : 'Done'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===================== MODAL 6: SANGA STATUS & DETAILS PICKER MODAL ===================== */}
        {activeStatusStudentId && (() => {
          const targetStudent = students.find(s => s.id === activeStatusStudentId);
          if (!targetStudent) return null;
          const entry = getEntry(targetStudent.id);
          const strikes = devoteeStrikesMap[targetStudent.id]?.strikes ?? targetStudent.monthlyStrikes;
          const isNight = auditMode === 'NIGHT';
          const isOnTime = isNight ? (!entry.isAbsent && entry.sleptOnTime) : (!entry.isAbsent && entry.morningProgramOnTime);
          const isEditingThisName = editingStudentId === targetStudent.id;

          return (
            <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
              <div className="bg-white dark:bg-slate-900 rounded-[12px] border border-slate-200 dark:border-slate-700 w-full max-w-[330px] p-4 shadow-2xl space-y-3">
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                  <div className="min-w-0 flex-1">
                    {isEditingThisName ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={editingNameDraft}
                          autoFocus
                          onChange={(e) => setEditingNameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleUpdateDevoteeName(targetStudent.id, editingNameDraft);
                            if (e.key === 'Escape') {
                              setEditingStudentId(null);
                              setEditingNameDraft('');
                            }
                          }}
                          className="w-full px-2 py-1 text-[13px] font-semibold rounded-[6px] bg-[#f8fafc] dark:bg-slate-800 border border-[#25d366] text-[#0f172a] dark:text-slate-100 focus:outline-none"
                          placeholder="Full Devotee Name..."
                        />
                        <button
                          type="button"
                          onClick={() => handleUpdateDevoteeName(targetStudent.id, editingNameDraft)}
                          className="p-1.5 rounded-[6px] bg-[#075e54] text-white cursor-pointer shrink-0"
                          title={isBn ? 'সংরক্ষণ' : 'Save'}
                        >
                          <Check size={12} />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <h3 className="text-[14px] font-bold text-[#075e54] dark:text-[#25d366] truncate">
                          {cleanName(targetStudent.name)}
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingStudentId(targetStudent.id);
                            setEditingNameDraft(cleanName(targetStudent.name));
                          }}
                          className="p-1 rounded text-slate-400 hover:text-[#075e54] dark:hover:text-[#25d366] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                          title={isBn ? 'নাম পরিবর্তন করুন' : 'Edit name'}
                        >
                          <Pencil size={12} />
                        </button>
                      </div>
                    )}
                    <p className="text-[11px] text-[#64748b] mt-0.5">
                      {targetStudent.group} • {strikes} {isBn ? 'স্ট্রাইক' : strikes === 1 ? 'strike' : 'strikes'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveStatusStudentId(null);
                      setEditingStudentId(null);
                    }}
                    className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  >
                    <X size={15} />
                  </button>
                </div>

                {/* Sanga 3-option highlight stack */}
                <div className="space-y-1.5 bg-[#f8fafc] dark:bg-slate-800/70 p-2 rounded-[8px] border border-[#cbd5e1] dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => {
                      updateEntry(
                        targetStudent.id,
                        isNight ? { sleptOnTime: true, isAbsent: false, bedLateMinutes: 0 } : { morningProgramOnTime: true, isAbsent: false, mpLateMinutes: 0 }
                      );
                      triggerHaptic('light');
                      if (isNight) setActiveStatusStudentId(null);
                    }}
                    className={`w-full py-2 rounded-[6px] text-[12.5px] font-bold border-[1.5px] transition cursor-pointer ${
                      isOnTime
                        ? 'bg-[#25d366]/15 border-[#25d366] text-[#075e54] dark:text-[#25d366]'
                        : 'bg-white dark:bg-slate-900 border-transparent text-[#64748b] hover:text-[#0f172a]'
                    }`}
                  >
                    {isNight ? 'In bed.' : (isBn ? 'অন-টাইম.' : 'On Time.')}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      updateEntry(
                        targetStudent.id,
                        isNight
                          ? { isAbsent: true, sleptOnTime: true, absenceReason: entry.absenceReason || 'Home Leave' }
                          : { isAbsent: true, absenceReason: entry.absenceReason || 'Home Leave' }
                      );
                      triggerHaptic('light');
                    }}
                    className={`w-full py-2 rounded-[6px] text-[12.5px] font-bold border-[1.5px] transition cursor-pointer ${
                      entry.isAbsent
                        ? 'bg-sky-500/15 border-sky-500 text-sky-900 dark:text-sky-300'
                        : 'bg-white dark:bg-slate-900 border-transparent text-[#64748b] hover:text-[#0f172a]'
                    }`}
                  >
                    {isNight ? 'Absent.' : (isBn ? 'ছুটি.' : 'Absent.')}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      updateEntry(
                        targetStudent.id,
                        isNight
                          ? { sleptOnTime: false, isAbsent: false, bedLateMinutes: entry.bedLateMinutes || 15, reason: entry.reason || NIGHT_LATE_REASONS[0] }
                          : { morningProgramOnTime: false, isAbsent: false, mpLateMinutes: entry.mpLateMinutes || 15 }
                      );
                      triggerHaptic('warning');
                    }}
                    className={`w-full py-2 rounded-[6px] text-[12.5px] font-bold border-[1.5px] transition cursor-pointer ${
                      !entry.isAbsent && !isOnTime
                        ? 'bg-rose-500/12 border-rose-500 text-rose-700 dark:text-rose-300'
                        : 'bg-white dark:bg-slate-900 border-transparent text-[#64748b] hover:text-[#0f172a]'
                    }`}
                  >
                    {isNight ? 'Not In bed.' : (isBn ? 'দেরি.' : 'Late.')}
                  </button>
                </div>

                {/* Morning Sadhana toggles when Morning Mode */}
                {!isNight && !entry.isAbsent && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] font-semibold text-[#64748b]">{isBn ? 'সকালের সাধনা' : 'Morning Sadhana'}</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateEntry(targetStudent.id, { mangalaratiAttended: !entry.mangalaratiAttended })}
                        className={`py-1.5 px-1 rounded-[6px] text-[11px] font-bold border transition cursor-pointer ${
                          entry.mangalaratiAttended
                            ? 'bg-[#25d366]/15 border-[#25d366] text-[#075e54] dark:text-[#25d366]'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 line-through'
                        }`}
                      >
                        {isBn ? 'মঙ্গল আরতি' : 'Mangalarati'}
                      </button>

                      <button
                        type="button"
                        onClick={() => updateEntry(targetStudent.id, { morningClassAttended: !entry.morningClassAttended })}
                        className={`py-1.5 px-1 rounded-[6px] text-[11px] font-bold border transition cursor-pointer ${
                          entry.morningClassAttended
                            ? 'bg-[#25d366]/15 border-[#25d366] text-[#075e54] dark:text-[#25d366]'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 line-through'
                        }`}
                      >
                        {isBn ? 'ভাগবত ক্লাস' : 'SB Class'}
                      </button>

                      <button
                        type="button"
                        onClick={() => updateEntry(targetStudent.id, { wokeUpOnTime: !entry.wokeUpOnTime })}
                        className={`py-1.5 px-1 rounded-[6px] text-[11px] font-bold border transition cursor-pointer ${
                          entry.wokeUpOnTime
                            ? 'bg-[#25d366]/15 border-[#25d366] text-[#075e54] dark:text-[#25d366]'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 line-through'
                        }`}
                      >
                        {isBn ? 'জাগরণ ৪টা' : 'Wake 4 AM'}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setActiveStatusStudentId(null)}
                  className="w-full py-2 rounded-[8px] bg-[#075e54] hover:bg-[#054a42] text-white text-xs font-bold transition cursor-pointer"
                >
                  {isBn ? 'সম্পন্ন' : 'OK'}
                </button>
              </div>
            </div>
          );
        })()}

        {/* ===================== MODAL 7: GROUP & MEMBER MANAGEMENT (পরিচালনা) ===================== */}
        {manageGroupTarget && (
          <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-white dark:bg-slate-900 rounded-[12px] border border-slate-200 dark:border-slate-700 w-full max-w-[380px] p-4 shadow-2xl space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <h3 className="text-[14px] font-bold text-[#075e54] dark:text-[#25d366]">
                  {manageGroupTarget} Devotees • {isBn ? 'পরিচালনা' : 'Manage'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setManageGroupTarget(null);
                    setEditingStudentId(null);
                  }}
                  className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="max-h-[55vh] overflow-y-auto space-y-1.5 pr-0.5">
                {students.filter(s => s.group === manageGroupTarget).map(s => {
                  const stStrikes = devoteeStrikesMap[s.id]?.strikes ?? s.monthlyStrikes;
                  const isEditing = editingStudentId === s.id;
                  return (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[7px] bg-[#f8fafc] dark:bg-slate-800/70 border border-[#e2e8f0] dark:border-slate-700"
                    >
                      {isEditing ? (
                        <div className="flex items-center gap-1 flex-1 min-w-0">
                          <input
                            type="text"
                            value={editingNameDraft}
                            autoFocus
                            onChange={(e) => setEditingNameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleUpdateDevoteeName(s.id, editingNameDraft);
                              if (e.key === 'Escape') {
                                setEditingStudentId(null);
                                setEditingNameDraft('');
                              }
                            }}
                            className="flex-1 min-w-0 px-2 py-1 text-[12px] font-semibold rounded bg-white dark:bg-slate-900 border border-[#25d366] text-[#0f172a] dark:text-slate-100 focus:outline-none"
                            placeholder="Devotee Name..."
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateDevoteeName(s.id, editingNameDraft)}
                            className="p-1.5 rounded bg-[#075e54] text-white cursor-pointer shrink-0"
                            title={isBn ? 'সংরক্ষণ' : 'Save'}
                          >
                            <Check size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStudentId(null);
                              setEditingNameDraft('');
                            }}
                            className="p-1.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
                            title={isBn ? 'বাতিল' : 'Cancel'}
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="min-w-0 flex-1">
                            <p className="text-[12.5px] font-semibold text-[#1e293b] dark:text-slate-100 truncate">
                              {cleanName(s.name)}
                            </p>
                            <p className="text-[10.5px] text-[#64748b]">
                              {stStrikes} {isBn ? 'স্ট্রাইক' : stStrikes === 1 ? 'strike' : 'strikes'}
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingStudentId(s.id);
                                setEditingNameDraft(cleanName(s.name));
                              }}
                              className="p-1.5 rounded bg-white dark:bg-slate-900 border border-[#cbd5e1] dark:border-slate-700 text-slate-500 hover:text-[#075e54] dark:hover:text-[#25d366] hover:border-[#25d366] cursor-pointer"
                              title={isBn ? 'নাম পরিবর্তন করুন' : 'Edit name'}
                            >
                              <Pencil size={11} />
                            </button>

                            {canEditGroup && (
                              <button
                                type="button"
                                onClick={() => handleUpdateDevoteeGroup(s.id, s.group === 'VOICE' ? 'LOTUS' : 'VOICE')}
                                className="px-2 py-1 rounded text-[11px] font-bold bg-white dark:bg-slate-900 border border-[#cbd5e1] dark:border-slate-700 text-[#075e54] dark:text-[#25d366] hover:border-[#25d366] cursor-pointer"
                              >
                                → {s.group === 'VOICE' ? 'LOTUS' : 'VOICE'}
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  setManageGroupTarget(null);
                  setEditingStudentId(null);
                }}
                className="w-full py-2 rounded-[8px] bg-[#e2e8f0] dark:bg-slate-800 text-[#334155] dark:text-slate-200 text-xs font-bold cursor-pointer"
              >
                {isBn ? 'বন্ধ করুন (Close)' : 'Close'}
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

const SafeAshramDisciplineAudit: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  return (
    <ErrorBoundary fallbackTitle="শৃঙ্খলা অডিট পেইজ লোড করতে সাময়িক সমস্যা হয়েছে">
      <AshramDisciplineAudit embedded={embedded} />
    </ErrorBoundary>
  );
};

export default SafeAshramDisciplineAudit;
