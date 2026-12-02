import { supabase } from '../supabase/supabaseClient';
import type { Member, ServiceDefinition, AssignmentOverride } from '../types';

export interface SadhanaLogRecord {
  id?: string;
  userId?: string;
  memberId?: string;
  logDate: string;
  scaleId: number;
  bodyScore: number;
  bodyAvg: number;
  soulScore: number;
  soulAvg: number;
  sevaScore: number;
  othersScore: number;
  grandTotal: number;
  percentage: number;
  toBedTime?: string;
  wakeUpTime?: string;
  daySleepMin?: number;
  japaFinishTime?: string;
  spBookReadingMin?: number;
  lectureHearingMin?: number;
  studyAcademicMin?: number;
  cleaningDone?: boolean;
  followUpCount?: number;
  btgCount?: number;
  notes?: string;
  counselorFeedback?: string;
  isVerified?: boolean;
}

export interface DepartmentTaskRecord {
  id: string;
  departmentId: string;
  title: string;
  description?: string;
  inchargeName: string;
  isDone: boolean;
  dueDate?: string;
}

export interface AnnouncementRecord {
  id: string;
  titleEn: string;
  titleBn: string;
  descEn: string;
  descBn: string;
  type: 'SEVA' | 'EKADASHI' | 'STUDY' | 'ANNOUNCEMENT';
  isPinned: boolean;
  createdAt: string;
}

export interface EmergencyRosterConfigRecord {
  dateStr: string;
  presentMemberIds: string[];
  activeServiceIds: string[];
  customAssignments: Record<string, string>;
}

export const CANONICAL_MEMBERS_LIST: Member[] = [
  { id: 'member_0', fullName: 'UTPOL P.', cycleOrder: 0, isActive: true, phone: '01790839891', dob: '2001-09-18', createdAt: '2026-08-01T00:00:00Z', updatedAt: '2026-08-01T00:00:00Z' },
  { id: 'member_1', fullName: 'CHAITANYA P.', cycleOrder: 1, isActive: true, phone: '01331982443', dob: '2003-11-02', createdAt: '2026-08-01T00:00:00Z', updatedAt: '2026-08-01T00:00:00Z' },
  { id: 'member_2', fullName: 'GIAN P.', cycleOrder: 2, isActive: true, phone: '01571328549', dob: '2002-11-25', createdAt: '2026-08-01T00:00:00Z', updatedAt: '2026-08-01T00:00:00Z' },
  { id: 'member_3', fullName: 'PRANTO P.', cycleOrder: 3, isActive: true, phone: '01609302008', dob: '2003-02-14', createdAt: '2026-08-01T00:00:00Z', updatedAt: '2026-08-01T00:00:00Z' },
  { id: 'member_4', fullName: 'SANGA P.', cycleOrder: 4, isActive: true, phone: '01722711849', dob: '2001-12-05', createdAt: '2026-08-01T00:00:00Z', updatedAt: '2026-08-01T00:00:00Z' },
  { id: 'member_5', fullName: 'DIPEN P.', cycleOrder: 5, isActive: true, phone: '01320903062', dob: '2002-07-08', createdAt: '2026-08-01T00:00:00Z', updatedAt: '2026-08-01T00:00:00Z' },
  { id: 'member_6', fullName: 'ANKON P.', cycleOrder: 6, isActive: true, phone: '01933503979', dob: '2002-01-20', createdAt: '2026-08-01T00:00:00Z', updatedAt: '2026-08-01T00:00:00Z' },
  { id: 'member_7', fullName: 'ANTOR P.', cycleOrder: 7, isActive: true, phone: '01704370139', dob: '2003-04-15', createdAt: '2026-08-01T00:00:00Z', updatedAt: '2026-08-01T00:00:00Z' },
  { id: 'member_8', fullName: 'ROTON P.', cycleOrder: 8, isActive: true, phone: '01750504601', dob: '2002-10-10', createdAt: '2026-08-01T00:00:00Z', updatedAt: '2026-08-01T00:00:00Z' },
  { id: 'member_9', fullName: 'JOY S. P.', cycleOrder: 9, isActive: true, phone: '01734550288', dob: '2002-08-28', createdAt: '2026-08-01T00:00:00Z', updatedAt: '2026-08-01T00:00:00Z' },
  { id: 'member_10', fullName: 'JOYKANT P.', cycleOrder: 10, isActive: true, phone: '01754034183', dob: '2002-06-18', createdAt: '2026-08-01T00:00:00Z', updatedAt: '2026-08-01T00:00:00Z' },
  { id: 'member_11', fullName: 'BAPPI C. P.', cycleOrder: 11, isActive: true, phone: '01331982443', dob: '2003-11-02', createdAt: '2026-08-01T00:00:00Z', updatedAt: '2026-08-01T00:00:00Z' }
];

export const CANONICAL_SERVICES_LIST: ServiceDefinition[] = [
  { id: '1', nameEn: 'Offering Arati & Sringer', nameBn: 'আরতি এবং শৃঙ্গার নিবেদন', descEn: 'Offering Arati & Sringer', descBn: 'আরতি এবং শৃঙ্গার নিবেদন', timing: '6:00 AM', isActive: true },
  { id: '2', nameEn: 'Offering Bhogo (+ 5th Absent)', nameBn: 'ভোগ নিবেদন (+ সেবা ৫ অনুপস্থিত)', descEn: 'Offering Bhogo (Fallback for Service 5)', descBn: 'ভোগ নিবেদন (সেবা ৫ এর অবর্তমানে)', timing: 'Complete before 8 AM', isActive: true },
  { id: '3', nameEn: 'Cleaning utensils at night + Mangal Arati Kirton + Room', nameBn: 'রাতে বাসন মাজা + মঙ্গল আরতি কীর্তন + রুম পরিষ্কার', descEn: 'Cleaning utensils at night + Mangal Arati Kirton + Room cleaning', descBn: 'রাতে বাসন মাজা + মঙ্গল আরতি কীর্তন + রুম পরিষ্কার', timing: 'Night', isActive: true },
  { id: '4', nameEn: 'Preparing veg at night for morning+throwing away vegetables peels.(+ 2nd Absent)', nameBn: 'আগামী সকালের জন্য রাতে সবজি প্রস্তুত করা (+ সেবা ২ অনুপস্থিত)', descEn: 'Preparing vegetables at night for next morning (Fallback for Service 2)', descBn: 'আগামী সকালের জন্য রাতে সবজি প্রস্তুত করা (সেবা ২ এর অবর্তমানে)', timing: 'Night', isActive: true },
  { id: '5', nameEn: 'Cleaning utensils + Prasad hall + Breakfast', nameBn: 'বাসন মাজা + প্রসাদ হল পরিষ্কার + প্রাতরাশ', descEn: 'Cleaning utensils + Prasad hall cleaning + Breakfast service', descBn: 'বাসন মাজা + প্রসাদ হল পরিষ্কার + প্রাতরাশ সেবা', timing: 'Before 8:00 AM', isActive: true },
  { id: '6', nameEn: 'Making veg at night for morning + Washing vegetables (+ 3rd Absent)', nameBn: 'আগামী সকালের জন্য রাতে সবজি কাটা + ধোয়া (+ সেবা ৩ অনুপস্থিত)', descEn: 'Making vegetables at night for next morning + Washing veg (Fallback for Service 3)', descBn: 'আগামী সকালের জন্য রাতে সবজি কাটা + সবজি ধোয়া (সেবা ৩ এর অবর্তমানে)', timing: 'Night', isActive: true },
  { id: '7', nameEn: 'Lunch service + Gather utensils', nameBn: 'দুপুরের প্রসাদ সেবা + বাসন সংগ্রহ', descEn: 'Lunch service + Gather utensils', descBn: 'দুপুরের প্রসাদ সেবা + বাসন সংগ্রহ', timing: '8:00 AM - 2:00 PM', isActive: true },
  { id: '8', nameEn: 'Veranda cleaning + Deities room (+ 6th Absent)', nameBn: 'বারান্দা পরিষ্কার + ঠাকুর ঘর পরিষ্কার (+ সেবা ৬ অনুপস্থিত)', descEn: 'Veranda cleaning + Deities room cleaning (Fallback for Service 6)', descBn: 'বারান্দা পরিষ্কার + ঠাকুর ঘর পরিষ্কার (সেবা ৬ এর অবর্তমানে)', timing: 'Before 10:00 AM', isActive: true },
  { id: '9', nameEn: 'Cooking in the morning', nameBn: 'সকালে রান্না করা', descEn: 'Cooking in the morning', descBn: 'সকালে রান্না করা', timing: '5:30 AM - 8:30 AM', isActive: true },
  { id: '10', nameEn: 'Dinner service + Prasad hall + Utensils (+ 1st Absent)', nameBn: 'রাতের প্রসাদ সেবা + প্রসাদ হল + বাসন মাজা (+ সেবা ১ অনুপস্থিত)', descEn: 'Dinner service + Prasad hall cleaning + Utensils cleaning (Fallback for 1st Absent)', descBn: 'রাতের প্রসাদ সেবা + প্রসাদ হল পরিষ্কার + বাসন মাজা (১ম অনুপস্থিত ব্যক্তির জন্য)', timing: 'Night', isActive: true },
  { id: '11', nameEn: 'Making veg for night + Wash (+ 4th Absent)', nameBn: 'রাতের জন্য সবজি কাটা + ধোয়া (+ সেবা ৪ অনুপস্থিত)', descEn: 'Making vegetables for night + Wash (Fallback for Service 4)', descBn: 'রাতের জন্য সবজি কাটা + ধোয়া (সেবা ৪ এর অবর্তমানে)', timing: 'Evening', isActive: true },
  { id: '12', nameEn: 'Cooking at night + Shayan + Nrisimha Arati Kirton', nameBn: 'রাতে রান্না করা + শয়ন + নৃসিংহ আরতি কীর্তন', descEn: 'Cooking at night + Shayan + Nrisimha Arati Kirton', descBn: 'রাতে রান্না করা + শয়ন + নৃসিংহ আরতি কীর্তন', timing: 'Enter Before 7:00 PM', isActive: true }
];

const STORAGE_SERVICE_DIFFICULTY = 'voice_service_difficulty_v1';

interface ServiceDifficultyCacheEntry {
  difficulty?: ServiceDefinition['difficulty'];
  weight?: number;
}

function getLocalServiceDifficultyMap(): Record<string, ServiceDifficultyCacheEntry> {
  try {
    const raw = localStorage.getItem(STORAGE_SERVICE_DIFFICULTY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveLocalServiceDifficultyEntry(
  serviceId: string,
  entry: ServiceDifficultyCacheEntry | null
): void {
  try {
    const map = getLocalServiceDifficultyMap();
    if (!entry || (!entry.difficulty && entry.weight == null)) {
      delete map[serviceId];
    } else {
      map[serviceId] = entry;
    }
    localStorage.setItem(STORAGE_SERVICE_DIFFICULTY, JSON.stringify(map));
  } catch {
    // Ignore storage quota/availability errors
  }
}

function isNonCycleMemberRow(m: any): boolean {
  const nameLower = String(m.full_name || '').toLowerCase();
  return (
    m.id === 'dev_caretaker' ||
    m.id === 'alumni_akash' ||
    (typeof m.cycle_order === 'number' && m.cycle_order < 0) ||
    nameLower.includes('rasvihari') ||
    nameLower.includes('akash paul')
  );
}

function isMissingColumnSchemaError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const msg = String(err.message || '').toLowerCase();
  return (
    err.code === 'PGRST204' ||
    err.code === '42703' ||
    msg.includes('schema cache') ||
    msg.includes('column')
  );
}

export const localDb = {
  // Members
  getMembers: async (): Promise<Member[]> => {
    try {
      const { data, error } = await supabase
        .from('members')
        .select('*')
        .order('cycle_order', { ascending: true });

      if (error) throw new Error(error.message);

      if (!data || data.length === 0) {
        localStorage.setItem('voice_cached_members_v4', JSON.stringify(CANONICAL_MEMBERS_LIST));
        return CANONICAL_MEMBERS_LIST;
      }

      const cycleMembers: Member[] = [];
      data.forEach((m: any) => {
        if (isNonCycleMemberRow(m)) return;

        cycleMembers.push({
          id: String(m.id),
          fullName: String(m.full_name || ''),
          phone: m.phone || '',
          dob: m.dob || '',
          userId: m.user_id || undefined,
          isActive: m.is_active !== false,
          cycleOrder: typeof m.cycle_order === 'number' ? m.cycle_order : cycleMembers.length,
          createdAt: m.created_at || new Date().toISOString(),
          updatedAt: m.updated_at || new Date().toISOString()
        });
      });

      cycleMembers.sort((a, b) => a.cycleOrder - b.cycleOrder);
      localStorage.setItem('voice_cached_members_v4', JSON.stringify(cycleMembers));
      return cycleMembers;
    } catch {
      const cached = localStorage.getItem('voice_cached_members_v4');
      return cached ? JSON.parse(cached) : CANONICAL_MEMBERS_LIST;
    }
  },

  saveMembers: async (members: Member[]): Promise<void> => {
    const records = members.map(m => ({
      id: m.id,
      full_name: m.fullName,
      phone: m.phone || null,
      dob: m.dob || null,
      user_id: m.userId || null,
      is_active: m.isActive !== false,
      cycle_order: m.cycleOrder,
      created_at: m.createdAt,
      updated_at: m.updatedAt
    }));

    if (records.length > 0) {
      const { error } = await supabase.from('members').upsert(records);
      if (error) throw new Error(error.message);
    }
    localStorage.setItem('voice_cached_members_v4', JSON.stringify(members));
  },

  getMember: async (id: string): Promise<Member | null> => {
    try {
      const { data, error } = await supabase
        .from('members')
        .select('*')
        .eq('id', id)
        .single();

      if (error || !data) return null;

      return {
        id: data.id,
        fullName: data.full_name,
        phone: data.phone || '',
        dob: data.dob || '',
        userId: data.user_id || undefined,
        isActive: data.is_active !== false,
        cycleOrder: typeof data.cycle_order === 'number' ? data.cycle_order : 0,
        createdAt: data.created_at,
        updatedAt: data.updated_at
      };
    } catch {
      const members = await localDb.getMembers();
      return members.find(m => m.id === id) || null;
    }
  },

  saveMember: async (member: Member): Promise<void> => {
    const { error } = await supabase.from('members').upsert({
      id: member.id,
      full_name: member.fullName,
      phone: member.phone || null,
      dob: member.dob || null,
      user_id: member.userId || null,
      is_active: member.isActive !== false,
      cycle_order: member.cycleOrder,
      created_at: member.createdAt,
      updated_at: member.updatedAt
    });
    if (error) throw new Error(error.message);

    try {
      const cachedRaw = localStorage.getItem('voice_cached_members_v4');
      if (cachedRaw) {
        const cached: Member[] = JSON.parse(cachedRaw);
        const idx = cached.findIndex(m => m.id === member.id);
        if (idx >= 0) cached[idx] = member;
        else cached.push(member);
        cached.sort((a, b) => a.cycleOrder - b.cycleOrder);
        localStorage.setItem('voice_cached_members_v4', JSON.stringify(cached));
      }
    } catch {
      // ignore cache sync error
    }
  },

  // Services
  getServices: async (): Promise<ServiceDefinition[]> => {
    try {
      const { data, error } = await supabase
        .from('services')
        .select('*');

      if (error) throw new Error(error.message);

      if (!data || data.length === 0) {
        localStorage.setItem('voice_cached_services_v4', JSON.stringify(CANONICAL_SERVICES_LIST));
        return CANONICAL_SERVICES_LIST;
      }

      const localMeta = getLocalServiceDifficultyMap();
      const services: ServiceDefinition[] = data.map((s: any) => {
        const meta = localMeta[String(s.id)];
        return {
          id: String(s.id),
          nameBn: s.name_bn || '',
          nameEn: s.name_en || '',
          descBn: s.desc_bn || '',
          descEn: s.desc_en || '',
          timing: s.timing || '',
          isActive: s.is_active !== false,
          difficulty: s.difficulty || meta?.difficulty || undefined,
          weight: s.weight != null ? Number(s.weight) : meta?.weight
        };
      });

      services.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
      localStorage.setItem('voice_cached_services_v4', JSON.stringify(services));
      return services;
    } catch {
      const cached = localStorage.getItem('voice_cached_services_v4');
      return cached ? JSON.parse(cached) : CANONICAL_SERVICES_LIST;
    }
  },

  saveServices: async (services: ServiceDefinition[]): Promise<void> => {
    const baseRecords = services.map(s => ({
      id: s.id,
      name_bn: s.nameBn,
      name_en: s.nameEn,
      desc_bn: s.descBn,
      desc_en: s.descEn,
      timing: s.timing,
      is_active: s.isActive !== false
    }));

    const { error } = await supabase.from('services').upsert(baseRecords);
    if (error) throw new Error(error.message);

    services.forEach(s => {
      if (s.difficulty || s.weight != null) {
        saveLocalServiceDifficultyEntry(s.id, { difficulty: s.difficulty, weight: s.weight });
      }
    });
    localStorage.setItem('voice_cached_services_v4', JSON.stringify(services));
  },

  getService: async (id: string): Promise<ServiceDefinition | null> => {
    const services = await localDb.getServices();
    return services.find(s => s.id === id) || null;
  },

  saveService: async (service: ServiceDefinition): Promise<void> => {
    saveLocalServiceDifficultyEntry(service.id, {
      difficulty: service.difficulty,
      weight: service.weight
    });

    const corePayload = {
      id: service.id,
      name_bn: service.nameBn,
      name_en: service.nameEn,
      desc_bn: service.descBn,
      desc_en: service.descEn,
      timing: service.timing,
      is_active: service.isActive !== false
    };

    const fullPayload = {
      ...corePayload,
      difficulty: service.difficulty || null,
      weight: service.weight != null ? service.weight : null
    };

    let { error } = await supabase.from('services').upsert(fullPayload);
    if (isMissingColumnSchemaError(error)) {
      const retry = await supabase.from('services').upsert(corePayload);
      error = retry.error;
    }
    if (error) throw new Error(error.message);

    try {
      const cachedRaw = localStorage.getItem('voice_cached_services_v4');
      if (cachedRaw) {
        const cached: ServiceDefinition[] = JSON.parse(cachedRaw);
        const idx = cached.findIndex(s => s.id === service.id);
        if (idx >= 0) cached[idx] = service;
        else cached.push(service);
        cached.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
        localStorage.setItem('voice_cached_services_v4', JSON.stringify(cached));
      }
    } catch {
      // ignore cache sync error
    }
  },

  deleteService: async (id: string): Promise<void> => {
    const { error: overrideErr } = await supabase
      .from('assignment_overrides')
      .delete()
      .eq('service_id', id);
    if (overrideErr) throw new Error(overrideErr.message);

    const { error: serviceErr } = await supabase
      .from('services')
      .delete()
      .eq('id', id);
    if (serviceErr) throw new Error(serviceErr.message);

    saveLocalServiceDifficultyEntry(id, null);
    try {
      const cachedRaw = localStorage.getItem('voice_cached_services_v4');
      if (cachedRaw) {
        const cached: ServiceDefinition[] = JSON.parse(cachedRaw);
        localStorage.setItem(
          'voice_cached_services_v4',
          JSON.stringify(cached.filter(s => s.id !== id))
        );
      }
    } catch {
      // ignore cache sync error
    }
  },

  deleteMember: async (id: string): Promise<void> => {
    const { error: err1 } = await supabase
      .from('assignment_overrides')
      .delete()
      .eq('member_id', id);
    if (err1) throw new Error(err1.message);

    const { error: err2 } = await supabase
      .from('assignment_overrides')
      .delete()
      .eq('replacement_member_id', id);
    if (err2) throw new Error(err2.message);

    const { error: memberErr } = await supabase
      .from('members')
      .delete()
      .eq('id', id);
    if (memberErr) throw new Error(memberErr.message);

    const remaining = (await localDb.getMembers()).filter(m => m.id !== id);
    for (let i = 0; i < remaining.length; i++) {
      remaining[i].cycleOrder = i;
      remaining[i].updatedAt = new Date().toISOString();
    }

    if (remaining.length > 0) {
      await localDb.saveMembers(remaining);
    } else {
      localStorage.setItem('voice_cached_members_v4', '[]');
    }
  },

  // Overrides
  getOverridesByDate: async (dateStr: string): Promise<AssignmentOverride[]> => {
    try {
      const { data, error } = await supabase
        .from('assignment_overrides')
        .select('*')
        .in('date_str', [dateStr, 'CONTINUOUS']);
        
      if (error) throw new Error(error.message);
      
      return data.map((o: any) => ({
        id: o.id,
        dateStr: o.date_str,
        memberId: o.member_id,
        serviceId: o.service_id,
        status: o.status,
        absenceReason: o.absence_reason,
        replacementMemberId: o.replacement_member_id,
        managerId: o.manager_id,
        timestamp: o.timestamp
      }));
    } catch {
      return [];
    }
  },
  
  getOverridesByDateRange: async (dateStrs: string[]): Promise<AssignmentOverride[]> => {
    try {
      const { data, error } = await supabase
        .from('assignment_overrides')
        .select('*')
        .in('date_str', [...dateStrs, 'CONTINUOUS']);
        
      if (error) throw new Error(error.message);
      
      return data.map((o: any) => ({
        id: o.id,
        dateStr: o.date_str,
        memberId: o.member_id,
        serviceId: o.service_id,
        status: o.status,
        absenceReason: o.absence_reason,
        replacementMemberId: o.replacement_member_id,
        managerId: o.manager_id,
        timestamp: o.timestamp
      }));
    } catch {
      return [];
    }
  },
  
  saveOverride: async (override: AssignmentOverride): Promise<void> => {
    const { error } = await supabase.from('assignment_overrides').upsert({
      id: override.id,
      date_str: override.dateStr,
      member_id: override.memberId,
      service_id: override.serviceId,
      status: override.status,
      absence_reason: override.absenceReason,
      replacement_member_id: override.replacementMemberId,
      manager_id: override.managerId,
      timestamp: override.timestamp
    });
    if (error) throw new Error(error.message);
  },

  deleteOverride: async (id: string): Promise<void> => {
    const { error } = await supabase.from('assignment_overrides').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  // Emergency Roster Per-Date Config
  getEmergencyRosterConfig: async (dateStr: string): Promise<EmergencyRosterConfigRecord | null> => {
    const storageKey = `advaita_emergency_roster_${dateStr}`;
    let localConfig: EmergencyRosterConfigRecord | null = null;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        localConfig = {
          dateStr,
          presentMemberIds: Array.isArray(parsed.presentMemberIds) ? parsed.presentMemberIds.map(String) : [],
          activeServiceIds: Array.isArray(parsed.activeServiceIds) ? parsed.activeServiceIds.map(String) : [],
          customAssignments: parsed.customAssignments && typeof parsed.customAssignments === 'object'
            ? parsed.customAssignments
            : {},
        };
      }
    } catch {
      localConfig = null;
    }

    try {
      const { data, error } = await supabase
        .from('emergency_roster_configs')
        .select('*')
        .eq('date_str', dateStr)
        .maybeSingle();

      if (error) throw new Error(error.message);

      if (data) {
        const cloudConfig: EmergencyRosterConfigRecord = {
          dateStr: String(data.date_str || dateStr),
          presentMemberIds: Array.isArray(data.present_member_ids) ? data.present_member_ids.map(String) : [],
          activeServiceIds: Array.isArray(data.active_service_ids) ? data.active_service_ids.map(String) : [],
          customAssignments: data.custom_assignments && typeof data.custom_assignments === 'object'
            ? data.custom_assignments
            : {},
        };
        localStorage.setItem(storageKey, JSON.stringify(cloudConfig));
        return cloudConfig;
      }

      // First-time seed if user already customized this date locally before cloud migration
      if (localConfig) {
        void supabase.from('emergency_roster_configs').upsert({
          date_str: dateStr,
          present_member_ids: localConfig.presentMemberIds,
          active_service_ids: localConfig.activeServiceIds,
          custom_assignments: localConfig.customAssignments,
          updated_at: new Date().toISOString(),
        });
      }
      return localConfig;
    } catch (err) {
      console.warn('Supabase emergency roster sync unavailable (using local cache):', err);
      return localConfig;
    }
  },

  saveEmergencyRosterConfig: async (config: EmergencyRosterConfigRecord): Promise<void> => {
    const storageKey = `advaita_emergency_roster_${config.dateStr}`;
    try {
      localStorage.setItem(storageKey, JSON.stringify(config));
    } catch {
      // ignore storage quota errors
    }

    try {
      const { error } = await supabase.from('emergency_roster_configs').upsert({
        date_str: config.dateStr,
        present_member_ids: config.presentMemberIds,
        active_service_ids: config.activeServiceIds,
        custom_assignments: config.customAssignments,
        updated_at: new Date().toISOString(),
      });
      if (error) {
        console.warn('Failed to sync emergency roster config to Supabase:', error.message);
      }
    } catch (err) {
      console.warn('Network error syncing emergency roster config:', err);
    }
  },

  // Sadhana Logs
  saveSadhanaLog: async (log: SadhanaLogRecord): Promise<void> => {
    localStorage.setItem(`voice_sadhana_${log.logDate}`, JSON.stringify(log));
    try {
      await supabase.from('sadhana_logs').upsert({
        log_date: log.logDate,
        scale_id: log.scaleId,
        body_score: log.bodyScore,
        body_avg: log.bodyAvg,
        soul_score: log.soulScore,
        soul_avg: log.soulAvg,
        seva_score: log.sevaScore,
        others_score: log.othersScore,
        grand_total: log.grandTotal,
        percentage: log.percentage,
        to_bed_time: log.toBedTime,
        wake_up_time: log.wakeUpTime,
        day_sleep_min: log.daySleepMin,
        japa_finish_time: log.japaFinishTime,
        study_academic_min: log.studyAcademicMin,
        notes: log.notes
      });
    } catch (e) {
      console.warn("Supabase offline, saved to local cache", e);
    }
  },

  // Department Tasks
  getDepartmentTasks: async (departmentId: string): Promise<DepartmentTaskRecord[]> => {
    try {
      const { data, error } = await supabase
        .from('department_tasks')
        .select('*')
        .eq('department_id', departmentId)
        .order('created_at', { ascending: true });

      if (error || !data) throw new Error();
      return data.map((t: any) => ({
        id: t.id,
        departmentId: t.department_id,
        title: t.title,
        description: t.description,
        inchargeName: t.incharge_name,
        isDone: t.is_done,
        dueDate: t.due_date
      }));
    } catch {
      const saved = localStorage.getItem(`voice_tasks_${departmentId}`);
      return saved ? JSON.parse(saved) : [];
    }
  },

  saveDepartmentTask: async (task: DepartmentTaskRecord): Promise<void> => {
    try {
      await supabase.from('department_tasks').upsert({
        id: task.id,
        department_id: task.departmentId,
        title: task.title,
        description: task.description,
        incharge_name: task.inchargeName,
        is_done: task.isDone
      });
    } catch {
      // local fallback handled
    }
  },

  // Announcements
  getAnnouncements: async (): Promise<AnnouncementRecord[]> => {
    try {
      const { data, error } = await supabase
        .from('announcements')
        .select('*')
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false });

      if (error || !data) throw new Error();
      return data.map((a: any) => ({
        id: a.id,
        titleEn: a.title_en,
        titleBn: a.title_bn,
        descEn: a.desc_en,
        descBn: a.desc_bn,
        type: a.type,
        isPinned: a.is_pinned,
        createdAt: a.created_at
      }));
    } catch {
      return [];
    }
  }
};
