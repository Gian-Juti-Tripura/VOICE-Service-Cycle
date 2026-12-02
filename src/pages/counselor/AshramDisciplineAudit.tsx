import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { 
  Calendar, Check, Copy, 
  ChevronLeft, ChevronRight, 
  Moon, Sun, X, Send, Share2,
  History, Award,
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
  const { language } = useLanguage();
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
  const [nightVoiceObserved, setNightVoiceObserved] = useState<string>('10:00 PM');
  const [nightLotusObserved, setNightLotusObserved] = useState<string>('11:00 PM');
  const [nightReportingTime, setNightReportingTime] = useState<string>(() => formatCurrentClockTime());
  const [morningVoiceObserved, setMorningVoiceObserved] = useState<string>('04:30 AM');
  const [morningLotusObserved, setMorningLotusObserved] = useState<string>('05:00 AM');
  const [morningReportingTime, setMorningReportingTime] = useState<string>(() => formatCurrentClockTime());
  const [copiedJustNow, setCopiedJustNow] = useState<boolean>(false);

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

  // Strict 2-rule strike evaluation (ONLY 2 rules trigger strikes: Late Bed, Late MP)
  const calculateDevoteeStrikes = (
    studentId: string, 
    records: Record<string, Record<string, DailyDisciplineEntry>>, 
    monthPrefix: string,
    manualDelta = 0
  ) => {
    let violationDays = 0;
    const recordedDatesInMonth = Object.keys(records).filter(d => 
      d.startsWith(monthPrefix) && records[d] && records[d][studentId]
    );

    recordedDatesInMonth.forEach(d => {
      const entry = records[d]?.[studentId];
      if (!entry || entry.isAbsent) return;
      if (!entry.sleptOnTime || !entry.morningProgramOnTime) {
        violationDays++;
      }
    });

    const totalStrikes = Math.max(0, violationDays + manualDelta);
    return {
      autoStrikes: violationDays,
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

      let newStatus: StudentDisciplineRecord['status'] = 'ACTIVE';
      // STOP AUTO PUSH: Devotee group is NEVER automatically changed to LOTUS upon reaching strikes.
      // Group changes are strictly manual decisions by Admin and Managers.
      const currentGroup: GroupType = targetStudent.group;

      if (newStrikes === 1 || newStrikes === 2) {
        newStatus = 'WARNED';
      } else if (newStrikes >= 3) {
        newStatus = newStrikes >= 5 ? 'DISMISSED' : 'DEMOTION_DUE';
      }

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

  // Strikes map for all students in current selected verdict month
  const devoteeStrikesMap = useMemo(() => {
    const recordedDatesInMonth = Object.keys(dailyRecords).filter(d => 
      d.startsWith(selectedVerdictMonth) && dailyRecords[d] && Object.keys(dailyRecords[d]).length > 0
    );
    const monthDates = recordedDatesInMonth.sort();
    const map: Record<string, { autoStrikes: number; strikes: number }> = {};

    students.forEach(student => {
      let violationDaysCount = 0;
      monthDates.forEach(d => {
        const entry = (dailyRecords[d] && dailyRecords[d][student.id]) || getEntry(student.id, d);
        if (!entry || entry.isAbsent) return;
        if (!entry.sleptOnTime || !entry.morningProgramOnTime) {
          violationDaysCount++;
        }
      });

      const autoStrikes = violationDaysCount;
      const manualDelta = student.manualStrikeDelta ?? 0;
      const strikes = Math.max(0, autoStrikes + manualDelta);

      map[student.id] = { autoStrikes, strikes };
    });

    return map;
  }, [dailyRecords, students, selectedVerdictMonth]);

  // Clean student name
  const cleanName = (n?: string | null) => (n || '').replace(/\s*\(Pranto C Das\)/gi, '').replace(/\s*\(Sangakara Das\)/gi, '').trim();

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
      const name = cleanName(s.name).endsWith('Prabhu') ? cleanName(s.name) : `${cleanName(s.name)} Prabhu`;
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
      const name = cleanName(s.name).endsWith('Prabhu') ? cleanName(s.name) : `${cleanName(s.name)} Prabhu`;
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
        const name = cleanName(s.name).endsWith('Prabhu') ? cleanName(s.name) : `${cleanName(s.name)} Prabhu`;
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
        const entry = (dailyRecords[date] && dailyRecords[date][student.id]) || getEntry(student.id, date);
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
      await saveBulkDailyDisciplineEntriesToCloud(entries, reporter);
      await saveDisciplineStudents(students);
      toast.success(isBn ? '✅ সকল রেকর্ড সফলভাবে ক্লাউডে সংরক্ষিত হয়েছে!' : 'All records saved to cloud!', { id: toastId });
      setLastCloudSyncTime(new Date());
    } catch (e) {
      toast.error(isBn ? 'সংরক্ষণ ব্যর্থ হয়েছে' : 'Save failed', { id: toastId });
    } finally {
      setIsCloudSyncing(false);
    }
  };

  const voiceStudents = students.filter(s => s.group === 'VOICE');
  const lotusStudents = students.filter(s => s.group === 'LOTUS');

  const metaDateLabel = `${selectedDate.getDate()} ${selectedDate.toLocaleString('en-US', { month: 'short' })}, ${selectedDate.getFullYear()}`;
  const metaDayLabel = selectedDate.toLocaleString('en-US', { weekday: 'long' });
  const activeRepTime = auditMode === 'NIGHT' ? nightReportingTime : morningReportingTime;

  const renderSangaDevoteeGroup = (
    groupTitle: string,
    list: StudentDisciplineRecord[],
    observedTime: string,
    obsKey: 'night_voice' | 'night_lotus' | 'morning_voice' | 'morning_lotus',
    curfewHint: string
  ) => (
    <section className="space-y-2.5">
      {/* Section Header styled faithfully after sanga.html (.section-header + .obs-touch-badge) */}
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b-2 border-[#25d366]">
        <div className="flex items-baseline gap-2 min-w-0">
          <h3 className="text-[15px] font-bold text-[#075e54] dark:text-[#25d366] tracking-tight truncate">
            {groupTitle}
          </h3>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
            {list.length} {isBn ? 'জন' : 'devotees'} • {curfewHint}
          </span>
        </div>

        <button
          type="button"
          onClick={() =>
            openSangaTimePicker(
              obsKey,
              isBn ? `${groupTitle} পর্যবেক্ষণ সময়` : `${groupTitle} Observed Time`,
              observedTime
            )
          }
          className="px-2.5 py-1 rounded-lg bg-[#e8f5e9] dark:bg-emerald-950/60 hover:bg-[#d7eedb] dark:hover:bg-emerald-900/60 border border-[#c8e6c9] dark:border-emerald-800/70 text-[#075e54] dark:text-[#25d366] text-xs font-semibold transition cursor-pointer shrink-0 flex items-center gap-1"
          title={isBn ? 'সময় পরিবর্তন করতে ট্যাপ করুন' : 'Tap to change observed time'}
        >
          <span>Observed:</span>
          <span className="font-bold">{observedTime}</span>
        </button>
      </div>

      {/* Compact sanga.html Devotee Cards */}
      <div className="space-y-2">
        {list.map((student, idx) => {
          const entry = getEntry(student.id);
          const strikes = devoteeStrikesMap[student.id]?.strikes ?? student.monthlyStrikes;
          const isNight = auditMode === 'NIGHT';
          const isOnTime = isNight ? (!entry.isAbsent && entry.sleptOnTime) : (!entry.isAbsent && entry.morningProgramOnTime);
          const isLate = !entry.isAbsent && (isNight ? !entry.sleptOnTime : !entry.morningProgramOnTime);
          const lateMinutes = isNight ? entry.bedLateMinutes : entry.mpLateMinutes;
          const lateReasons = isNight ? NIGHT_LATE_REASONS : MORNING_LATE_REASONS;

          return (
            <div
              key={student.id}
              className="rounded-[10px] border border-[#e0e0e0] dark:border-slate-700/80 bg-[#fafafa] dark:bg-slate-800/40 p-2.5 sm:p-3 transition-colors space-y-2"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                {/* Devotee Name & Subtle Meta */}
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-5 h-5 rounded-full bg-[#075e54]/10 dark:bg-[#25d366]/15 text-[#075e54] dark:text-[#25d366] font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[14px] sm:text-[15px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {student.name}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                          strikes === 0
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-[#075e54] dark:text-[#25d366]'
                            : strikes <= 2
                              ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                              : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {strikes} {isBn ? 'স্ট্রাইক' : strikes === 1 ? 'strike' : 'strikes'}
                      </span>
                      {canEditGroup && (
                        <select
                          value={student.group}
                          onChange={(e) => {
                            handleUpdateDevoteeGroup(student.id, e.target.value as GroupType);
                            triggerHaptic('medium');
                          }}
                          className="text-[10px] font-semibold px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 cursor-pointer focus:outline-none"
                          title="Change Group"
                        >
                          <option value="VOICE">VOICE</option>
                          <option value="LOTUS">LOTUS</option>
                        </select>
                      )}
                    </div>
                  </div>
                </div>

                {/* Sanga 3-State Highlighted Selector Slot (.wheel-slot-highlight vibe) */}
                <div className="grid grid-cols-3 bg-white dark:bg-slate-900 border border-[#d8dfe5] dark:border-slate-700 rounded-lg p-0.5 gap-0.5 shrink-0 w-full sm:w-auto sm:min-w-[235px]">
                  <button
                    type="button"
                    onClick={() => {
                      if (isNight) {
                        updateEntry(student.id, { sleptOnTime: true, isAbsent: false, bedLateMinutes: 0 });
                      } else {
                        updateEntry(student.id, { morningProgramOnTime: true, isAbsent: false, mpLateMinutes: 0 });
                      }
                      triggerHaptic('light');
                    }}
                    className={`px-2 py-1.5 rounded-[6px] text-[12px] transition text-center cursor-pointer truncate ${
                      isOnTime
                        ? 'bg-[#25d366]/15 dark:bg-[#25d366]/20 border border-[#25d366] text-[#075e54] dark:text-[#25d366] font-bold shadow-[inset_0_0_0_1px_rgba(37,211,102,0.18)]'
                        : 'border border-transparent text-slate-500 dark:text-slate-400 font-medium hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {isNight ? 'In bed' : (isBn ? 'অন-টাইম' : 'On Time')}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (isNight) {
                        updateEntry(student.id, { isAbsent: true, sleptOnTime: true, absenceReason: entry.absenceReason || 'Home Leave' });
                      } else {
                        updateEntry(student.id, { isAbsent: true, absenceReason: entry.absenceReason || 'Home Leave' });
                      }
                      triggerHaptic('light');
                    }}
                    className={`px-2 py-1.5 rounded-[6px] text-[12px] transition text-center cursor-pointer truncate ${
                      entry.isAbsent
                        ? 'bg-sky-500/15 border border-sky-500/70 text-sky-800 dark:text-sky-300 font-bold'
                        : 'border border-transparent text-slate-500 dark:text-slate-400 font-medium hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {isNight ? 'Absent' : (isBn ? 'ছুটি' : 'Absent')}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (isNight) {
                        updateEntry(student.id, { sleptOnTime: false, isAbsent: false, bedLateMinutes: entry.bedLateMinutes || 15, reason: entry.reason || NIGHT_LATE_REASONS[0] });
                      } else {
                        updateEntry(student.id, { morningProgramOnTime: false, isAbsent: false, mpLateMinutes: entry.mpLateMinutes || 15 });
                      }
                      triggerHaptic('warning');
                    }}
                    className={`px-2 py-1.5 rounded-[6px] text-[12px] transition text-center cursor-pointer truncate ${
                      isLate
                        ? 'bg-rose-500/12 border border-rose-500/70 text-rose-700 dark:text-rose-300 font-bold'
                        : 'border border-transparent text-slate-500 dark:text-slate-400 font-medium hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {isNight ? 'Not In bed' : (isBn ? 'দেরি' : 'Late')}
                    {isLate && lateMinutes ? (
                      <span className="ml-1 text-[10px] font-mono opacity-80">+{lateMinutes}m</span>
                    ) : null}
                  </button>
                </div>
              </div>

              {/* Clean Morning Sadhana Inline Checkboxes (matching sanga emerald palette) */}
              {!isNight && !entry.isAbsent && (
                <div className="pt-1.5 border-t border-slate-200/70 dark:border-slate-700/60 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider shrink-0 mr-0.5">
                    {isBn ? 'সাধনা:' : 'Sadhana:'}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      updateEntry(student.id, { mangalaratiAttended: !entry.mangalaratiAttended });
                      triggerHaptic('light');
                    }}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition flex items-center gap-1 shrink-0 cursor-pointer ${
                      entry.mangalaratiAttended
                        ? 'bg-[#25d366]/12 border-[#25d366]/50 text-[#075e54] dark:text-[#25d366]'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400 line-through'
                    }`}
                  >
                    <span>{isBn ? 'মঙ্গল আরতি' : 'Mangalarati'}</span>
                    {entry.mangalaratiAttended && <Check size={11} className="stroke-[2.5]" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      updateEntry(student.id, { morningClassAttended: !entry.morningClassAttended });
                      triggerHaptic('light');
                    }}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition flex items-center gap-1 shrink-0 cursor-pointer ${
                      entry.morningClassAttended
                        ? 'bg-[#25d366]/12 border-[#25d366]/50 text-[#075e54] dark:text-[#25d366]'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400 line-through'
                    }`}
                  >
                    <span>{isBn ? 'ভাগবত ক্লাস' : 'SB Class'}</span>
                    {entry.morningClassAttended && <Check size={11} className="stroke-[2.5]" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      updateEntry(student.id, { wokeUpOnTime: !entry.wokeUpOnTime });
                      triggerHaptic('light');
                    }}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition flex items-center gap-1 shrink-0 cursor-pointer ${
                      entry.wokeUpOnTime
                        ? 'bg-[#25d366]/12 border-[#25d366]/50 text-[#075e54] dark:text-[#25d366]'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400 line-through'
                    }`}
                  >
                    <span>{isBn ? 'জাগরণ ৪টা' : 'Wake 4 AM'}</span>
                    {entry.wokeUpOnTime && <Check size={11} className="stroke-[2.5]" />}
                  </button>
                </div>
              )}

              {/* Smooth Reason Box (.reason-box.open) when Late / Not In bed */}
              {isLate && (
                <div className="pt-2 border-t border-rose-200/70 dark:border-rose-900/40 flex flex-col sm:flex-row sm:items-center gap-1.5">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Clock size={12} className="text-rose-500 shrink-0" />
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
                      className="w-12 px-1.5 py-1 text-center font-semibold text-xs rounded-md bg-white dark:bg-slate-900 border border-[#cfd8dc] dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#075e54]"
                    />
                    <span className="text-[11px] text-slate-500">m</span>

                    <select
                      value={lateMinutes ?? ''}
                      onChange={(e) => {
                        const val = e.target.value ? parseInt(e.target.value, 10) : undefined;
                        updateEntry(student.id, isNight ? { bedLateMinutes: val } : { mpLateMinutes: val });
                        triggerHaptic('light');
                      }}
                      className="px-1.5 py-1 text-xs rounded-md bg-white dark:bg-slate-900 border border-[#cfd8dc] dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer focus:outline-none focus:border-[#075e54]"
                    >
                      <option value="">+min</option>
                      <option value="5">+5m</option>
                      <option value="10">+10m</option>
                      <option value="15">+15m</option>
                      <option value="20">+20m</option>
                      <option value="25">+25m</option>
                      <option value="30">+30m</option>
                      <option value="45">+45m</option>
                      <option value="60">+60m</option>
                      <option value="90">+90m</option>
                      <option value="120">+120m</option>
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
                    className="px-2 py-1 text-xs rounded-md bg-white dark:bg-slate-900 border border-[#cfd8dc] dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer focus:outline-none focus:border-[#075e54] sm:max-w-[165px]"
                  >
                    <option value="">{isBn ? 'কারণ বাছুন' : 'Reason...'}</option>
                    {lateReasons.map(r => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>

                  <input
                    type="text"
                    value={entry.reason || ''}
                    placeholder={isBn ? 'কারণ লিখুন...' : 'Reason for late / exception...'}
                    onChange={(e) => updateEntry(student.id, { reason: e.target.value })}
                    className="flex-1 px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-[#cfd8dc] dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#075e54]"
                  />
                </div>
              )}

              {/* Smooth Reason Box when Absent */}
              {entry.isAbsent && (
                <div className="pt-2 border-t border-sky-200/70 dark:border-sky-900/40 flex flex-col sm:flex-row sm:items-center gap-1.5">
                  <select
                    value={ABSENCE_REASONS_LIST.includes(entry.absenceReason || '') ? (entry.absenceReason || '') : ''}
                    onChange={(e) => {
                      if (e.target.value) {
                        updateEntry(student.id, { absenceReason: e.target.value });
                        triggerHaptic('light');
                      }
                    }}
                    className="px-2 py-1 text-xs rounded-md bg-white dark:bg-slate-900 border border-[#cfd8dc] dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer focus:outline-none focus:border-[#075e54] sm:max-w-[180px]"
                  >
                    <option value="">{isBn ? 'ছুটির কারণ বাছুন' : 'Leave Reason...'}</option>
                    {ABSENCE_REASONS_LIST.map(r => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={entry.absenceReason || ''}
                    placeholder={isBn ? 'অনুপস্থিতির কারণ (ঐচ্ছিক)...' : 'Reason for absence (optional)...'}
                    onChange={(e) => updateEntry(student.id, { absenceReason: e.target.value })}
                    className="flex-1 px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-[#cfd8dc] dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#075e54]"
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
    <div className={embedded ? 'w-full' : 'min-h-screen bg-[#eef2f5] dark:bg-slate-950 text-slate-900 dark:text-slate-100 py-4 sm:py-6 px-3 sm:px-5'}>
      <div className="max-w-[680px] mx-auto">

        {/* ===================== SANGA UNIFIED CONTAINER ===================== */}
        <div className="bg-white dark:bg-slate-900 rounded-[14px] border border-slate-200/90 dark:border-slate-800 shadow-[0_8px_24px_rgba(0,0,0,0.06)] p-4 sm:p-5 space-y-4">

          {/* Top Bar: Sanga Emerald Title + Utility Icons */}
          <div className="flex items-center justify-between gap-2 pb-1">
            <div className="flex items-center gap-2 min-w-0">
              {!embedded && (
                <Link
                  to="/"
                  className="p-1.5 rounded-lg bg-[#f4f6f8] dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#075e54] dark:text-[#25d366] transition shrink-0"
                  title="Back to Hub Home"
                >
                  <ChevronLeft size={16} />
                </Link>
              )}
              <h2 className="text-[18px] sm:text-[20px] font-bold text-[#075e54] dark:text-[#25d366] tracking-tight truncate">
                {auditMode === 'NIGHT'
                  ? (isBn ? 'নৈশ স্ট্যাটাস রিপোর্ট' : 'Night Status Report')
                  : (isBn ? 'মর্নিং প্রোগ্রাম রিপোর্ট' : 'Morning Program Report')}
              </h2>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsHistoryModalOpen(true)}
                className="px-2 py-1.5 rounded-lg bg-[#f4f6f8] hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                title={isBn ? 'অডিট হিস্ট্রি' : 'Audit History'}
              >
                <History size={13} className="text-[#075e54] dark:text-[#25d366]" />
                <span className="hidden sm:inline">{isBn ? 'হিস্ট্রি' : 'History'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsMonthlyModalOpen(true)}
                className="px-2 py-1.5 rounded-lg bg-[#e8f5e9] hover:bg-[#d7eedb] dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-[#075e54] dark:text-[#25d366] border border-[#c8e6c9] dark:border-emerald-800/60 text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
                title={isBn ? 'মাসিক রিপোর্ট শিট' : 'Monthly Report Sheet'}
              >
                <Award size={13} />
                <span className="hidden sm:inline">{isBn ? 'মাসিক শিট' : 'Sheet'}</span>
              </button>

              {user ? (
                <button
                  type="button"
                  onClick={() => setIsAuthModalOpen(true)}
                  className="px-2 py-1.5 rounded-lg bg-[#f4f6f8] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#075e54] dark:text-[#25d366] text-xs font-semibold flex items-center gap-1 transition cursor-pointer max-w-[110px] truncate"
                  title={currentUserEmail || 'Logged In'}
                >
                  <UserCheck size={13} className="shrink-0" />
                  <span className="truncate">{effectiveAuditorRole === 'ADMIN' ? 'Admin' : (currentUserEmail ? currentUserEmail.split('@')[0] : 'Incharge')}</span>
                </button>
              ) : (
                <Link
                  to="/login"
                  className="px-2.5 py-1.5 rounded-lg bg-[#075e54] hover:bg-[#054a42] text-white text-xs font-semibold flex items-center gap-1 transition cursor-pointer shrink-0"
                >
                  <Key size={12} />
                  <span>{isBn ? 'লগইন' : 'Login'}</span>
                </Link>
              )}

              <span
                title={lastCloudSyncTime ? `Synced: ${lastCloudSyncTime.toLocaleTimeString()}` : 'Supabase Cloud Connected'}
                className="w-2 h-2 rounded-full bg-[#25d366] shrink-0"
              />
            </div>
          </div>

          {/* Unified Sanga Segmented Switcher: Morning Report & Night Report */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#f4f6f8] dark:bg-slate-800/90 rounded-[10px] border border-[#e0e6eb] dark:border-slate-700">
            <button
              type="button"
              onClick={() => {
                setAuditMode('MORNING');
                triggerHaptic('light');
              }}
              className={`py-2 px-3 rounded-[8px] font-bold text-xs sm:text-[13px] transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                auditMode === 'MORNING'
                  ? 'bg-[#075e54] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#075e54] dark:hover:text-slate-200'
              }`}
            >
              <Sun size={14} className={auditMode === 'MORNING' ? 'text-[#25d366]' : 'text-slate-400'} />
              <span className="truncate">{isBn ? 'সকালের প্রোগ্রাম' : 'Morning Report'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAuditMode('NIGHT');
                triggerHaptic('light');
              }}
              className={`py-2 px-3 rounded-[8px] font-bold text-xs sm:text-[13px] transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                auditMode === 'NIGHT'
                  ? 'bg-[#075e54] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#075e54] dark:hover:text-slate-200'
              }`}
            >
              <Moon size={14} className={auditMode === 'NIGHT' ? 'text-[#25d366]' : 'text-slate-400'} />
              <span className="truncate">{isBn ? 'রাতের রিপোর্ট' : 'Night Report'}</span>
            </button>
          </div>

          {/* Meta Panel (sanga.html .meta-panel: Auto Date & Time switch + Single-Line Meta) */}
          <div className="bg-[#f9fafb] dark:bg-slate-800/50 border border-[#e0e0e0] dark:border-slate-700/80 rounded-[10px] px-3.5 py-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#eeeeee] dark:border-slate-700/70">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {isBn ? 'অটো তারিখ ও সময়' : 'Auto Date & Time'}
                </span>
                <div className="flex items-center gap-0.5 ml-1">
                  <button
                    type="button"
                    onClick={() => changeDate(-1)}
                    className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 transition cursor-pointer"
                    title="Previous Day"
                  >
                    <ChevronLeft size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => changeDate(1)}
                    className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 transition cursor-pointer"
                    title="Next Day"
                  >
                    <ChevronRight size={13} />
                  </button>
                  {!isToday && (
                    <button
                      type="button"
                      onClick={() => setSelectedDate(new Date())}
                      className="ml-1 px-1.5 py-0.5 rounded bg-[#075e54] text-white text-[10px] font-bold cursor-pointer"
                    >
                      Today
                    </button>
                  )}
                </div>
              </div>

              {/* iOS-style switch track from sanga.html */}
              <button
                type="button"
                role="switch"
                aria-checked={isAutoDateTime}
                onClick={toggleAutoDateTime}
                className={`relative w-[42px] h-[24px] rounded-full transition-colors cursor-pointer shrink-0 ${
                  isAutoDateTime ? 'bg-[#25d366]' : 'bg-[#cccccc] dark:bg-slate-600'
                }`}
                title="Toggle Auto Date & Time"
              >
                <span
                  className={`absolute top-[3px] left-[3px] w-[18px] h-[18px] rounded-full bg-white shadow-xs transition-transform ${
                    isAutoDateTime ? 'translate-x-[18px]' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Single-line meta row: Date | Day | Time */}
            <div className="flex items-center justify-between gap-2 text-[12px] sm:text-[13px] overflow-x-auto no-scrollbar whitespace-nowrap">
              <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                <Calendar size={12} className="text-[#075e54] dark:text-[#25d366] shrink-0" />
                <span className="text-slate-500 dark:text-slate-400">Date:</span>
                <span className="font-bold text-[#075e54] dark:text-[#25d366] underline decoration-dotted underline-offset-2">
                  {metaDateLabel}
                </span>
                <input
                  type="date"
                  value={dateIso}
                  onChange={(e) => e.target.value && setSelectedDate(parseIsoDate(e.target.value))}
                  className="sr-only"
                />
              </label>

              <span className="text-slate-300 dark:text-slate-600">|</span>

              <div className="inline-flex items-center gap-1">
                <span className="text-slate-500 dark:text-slate-400">Day:</span>
                <span className="font-bold text-[#075e54] dark:text-[#25d366]">{metaDayLabel}</span>
              </div>

              <span className="text-slate-300 dark:text-slate-600">|</span>

              <button
                type="button"
                onClick={() =>
                  openSangaTimePicker(
                    auditMode === 'NIGHT' ? 'night_rep' : 'morning_rep',
                    isBn ? 'রিপোর্টিং সময়' : 'Reporting Time',
                    activeRepTime
                  )
                }
                className="inline-flex items-center gap-1 cursor-pointer hover:opacity-80"
                title="Tap to change reporting time"
              >
                <span className="text-slate-500 dark:text-slate-400">Time:</span>
                <span className="font-bold text-[#075e54] dark:text-[#25d366] underline decoration-dotted underline-offset-2">
                  {activeRepTime}
                </span>
              </button>
            </div>
          </div>

          {/* ===================== VOICE & LOTUS GROUPS (UNIFIED FOR NIGHT & MORNING) ===================== */}
          <div className="space-y-5 pt-1">
            {auditMode === 'NIGHT' ? (
              <>
                {renderSangaDevoteeGroup(
                  'Voice Devotees',
                  voiceStudents,
                  nightVoiceObserved,
                  'night_voice',
                  isBn ? 'শয়ন ১০:০০ PM' : 'Curfew 10:00 PM'
                )}
                {renderSangaDevoteeGroup(
                  'Lotus Devotees',
                  lotusStudents,
                  nightLotusObserved,
                  'night_lotus',
                  isBn ? 'শয়ন ১১:০০ PM' : 'Curfew 11:00 PM'
                )}
              </>
            ) : (
              <>
                {renderSangaDevoteeGroup(
                  'Voice Devotees',
                  voiceStudents,
                  morningVoiceObserved,
                  'morning_voice',
                  isBn ? 'MP ≤ ৪:৩০ AM' : 'MP ≤ 04:30 AM'
                )}
                {renderSangaDevoteeGroup(
                  'Lotus Devotees',
                  lotusStudents,
                  morningLotusObserved,
                  'morning_lotus',
                  isBn ? 'MP ≤ ৫:০০ AM' : 'MP ≤ 05:00 AM'
                )}
              </>
            )}
          </div>

          {/* ===================== SUBMIT + SKETCH ACTION BAR + SHEET BUTTON (sanga.html) ===================== */}
          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={isCloudSyncing}
              className="w-full py-3 rounded-[10px] bg-slate-800 hover:bg-slate-900 dark:bg-[#075e54] dark:hover:bg-[#054a42] text-white font-bold text-[15px] transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw size={15} className={isCloudSyncing ? 'animate-spin' : ''} />
              <span>{isBn ? 'রিপোর্ট সংরক্ষণ করুন (Submit)' : 'Submit & Sync Report'}</span>
            </button>

            {/* 4-button Sketch Action Bar styled after sanga.html (.sketch-action-bar) */}
            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={handleSendWhatsApp}
                className="flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-[10px] border-[1.5px] border-[#075e54] dark:border-[#25d366]/70 bg-white dark:bg-slate-900 hover:bg-[#e8f5e9] dark:hover:bg-emerald-950/50 text-[#075e54] dark:text-[#25d366] text-[12px] font-bold transition cursor-pointer"
              >
                <Send size={16} />
                <span>WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={handleShareNative}
                className="flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-[10px] border-[1.5px] border-[#075e54] dark:border-[#25d366]/70 bg-white dark:bg-slate-900 hover:bg-[#e8f5e9] dark:hover:bg-emerald-950/50 text-[#075e54] dark:text-[#25d366] text-[12px] font-bold transition cursor-pointer"
              >
                <Share2 size={16} />
                <span>Share</span>
              </button>

              <button
                type="button"
                onClick={handleCopyReport}
                className="flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-[10px] border-[1.5px] border-[#075e54] dark:border-[#25d366]/70 bg-white dark:bg-slate-900 hover:bg-[#e8f5e9] dark:hover:bg-emerald-950/50 text-[#075e54] dark:text-[#25d366] text-[12px] font-bold transition cursor-pointer"
              >
                {copiedJustNow ? <Check size={16} /> : <Copy size={16} />}
                <span>{copiedJustNow ? 'Copied' : 'Copy'}</span>
              </button>

              <button
                type="button"
                onClick={handlePreviewReport}
                className="flex flex-col items-center justify-center gap-1 py-2.5 px-1 rounded-[10px] border-[1.5px] border-[#075e54] dark:border-[#25d366]/70 bg-white dark:bg-slate-900 hover:bg-[#e8f5e9] dark:hover:bg-emerald-950/50 text-[#075e54] dark:text-[#25d366] text-[12px] font-bold transition cursor-pointer"
              >
                <Eye size={16} />
                <span>Preview</span>
              </button>
            </div>

            {/* Bottom Sheet Toggle (.btn-sheet-toggle-bottom from sanga.html) */}
            <button
              type="button"
              onClick={() => setIsMonthlyModalOpen(true)}
              className="w-full py-2.5 rounded-[10px] border-2 border-[#075e54] dark:border-[#25d366]/75 bg-white dark:bg-slate-900 hover:bg-[#075e54]/5 text-[#075e54] dark:text-[#25d366] font-bold text-sm transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Award size={16} />
              <span>{isBn ? 'মাসিক রিপোর্ট শিট দেখুন' : 'View Monthly Report Sheet'}</span>
            </button>
          </div>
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
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {/* Voice Devotees */}
                        <tr className="bg-amber-50/50 dark:bg-amber-950/20 font-bold text-amber-700 dark:text-amber-300">
                          <td colSpan={35} className="p-1.5 px-3 uppercase tracking-wider text-[10px]">
                            • Voice Devotees
                          </td>
                        </tr>
                        {voiceStudents.map(student => {
                          let totalBed = 0;
                          let totalOut = 0;
                          let totalAbs = 0;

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
                            </tr>
                          );
                        })}

                        {/* Lotus Devotees */}
                        <tr className="bg-indigo-50/50 dark:bg-indigo-950/20 font-bold text-indigo-700 dark:text-indigo-300">
                          <td colSpan={35} className="p-1.5 px-3 uppercase tracking-wider text-[10px]">
                            • Lotus Devotees
                          </td>
                        </tr>
                        {lotusStudents.map(student => {
                          let totalBed = 0;
                          let totalOut = 0;
                          let totalAbs = 0;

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
                            </tr>
                          );
                        })}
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
