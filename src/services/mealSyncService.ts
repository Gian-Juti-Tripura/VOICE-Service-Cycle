import { supabase } from '../supabase/supabaseClient';
import {
  STORAGE_MEAL_OVERRIDES,
  STORAGE_MEAL_BAZAR,
  STORAGE_MEAL_PAYMENTS,
  getStoredMealMembers,
  saveStoredMealMembers,
  getStoredMonthRosters,
  saveStoredMonthRosters,
  getStoredMealOverrides,
  saveStoredMealOverrides,
  getStoredBazar,
  saveStoredBazar,
  getStoredPayments,
  saveStoredPayments,
  getStoredMonthManagers,
  saveStoredMonthManagers,
  getStoredMonthLocks,
  saveStoredMonthLocks,
  getStoredMonthlyMealOverrides,
  saveStoredMonthlyMealOverrides,
  getStoredMonthlyPrevBalanceOverrides,
  saveStoredMonthlyPrevBalanceOverrides,
  getStoredMonthlyDepositOverrides,
  saveStoredMonthlyDepositOverrides,
  MEAL_MEMBERS_UPDATED_EVENT,
  MEAL_DATA_UPDATED_EVENT,
} from '../data/mealStore';
import {
  type MealMember,
  type MealOverride,
  type BazarEntry,
  type BazarCategory,
  type Payment,
  type PaymentMethod,
} from '../types/mealTypes';

export const ALL_MEAL_SYNC_TABLES = [
  'meal_members',
  'meal_month_rosters',
  'meal_month_settings',
  'meal_overrides',
  'bazar_entries',
  'meal_payments',
];

export interface MealCloudState {
  cloudSynced: boolean;
  members: MealMember[];
  rosters: Record<string, string[]>;
  overrides: MealOverride[];
  bazar: BazarEntry[];
  payments: Payment[];
  monthManagers: Record<string, string>;
  monthLocks: Record<string, boolean>;
  monthlyMealOverrides: Record<string, number>;
  monthlyPrevBalanceOverrides: Record<string, number>;
  monthlyDepositOverrides: Record<string, number>;
}

function mapRowToMealMember(row: Record<string, unknown>): MealMember {
  return {
    id: String(row.id),
    name: String(row.name || ''),
    phone: row.phone ? String(row.phone) : undefined,
    cycleOrder: typeof row.cycle_order === 'number' ? row.cycle_order : Number(row.cycle_order || 0),
    openingBalance: typeof row.opening_balance === 'number' ? row.opening_balance : Number(row.opening_balance || 0),
    status: row.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    joinDate: row.join_date ? String(row.join_date) : '2026-01-01',
    leaveDate: row.leave_date ? String(row.leave_date) : undefined,
    notes: row.notes ? String(row.notes) : undefined,
  };
}

function mapMealMemberToRow(m: MealMember) {
  return {
    id: m.id,
    name: m.name,
    phone: m.phone || null,
    cycle_order: m.cycleOrder ?? 0,
    opening_balance: m.openingBalance ?? 0,
    status: m.status,
    join_date: m.joinDate || '2026-01-01',
    leave_date: m.leaveDate || null,
    notes: m.notes || null,
    updated_at: new Date().toISOString(),
  };
}

function mapRowToMealOverride(row: Record<string, unknown>): MealOverride {
  return {
    id: String(row.id),
    memberId: String(row.member_id),
    date: String(row.date_str).slice(0, 10),
    breakfast: Boolean(row.breakfast),
    lunch: Boolean(row.lunch),
    dinner: Boolean(row.dinner),
    isGuest: Boolean(row.is_guest),
    guestCount: typeof row.guest_count === 'number' ? row.guest_count : Number(row.guest_count || 0),
    isEkadashiFasting: Boolean(row.is_ekadashi_fasting),
    notes: row.notes ? String(row.notes) : undefined,
  };
}

function mapMealOverrideToRow(o: MealOverride) {
  return {
    id: o.id,
    member_id: o.memberId,
    date_str: o.date,
    breakfast: Boolean(o.breakfast),
    lunch: Boolean(o.lunch),
    dinner: Boolean(o.dinner),
    is_guest: Boolean(o.isGuest),
    guest_count: o.guestCount ?? 0,
    is_ekadashi_fasting: Boolean(o.isEkadashiFasting),
    notes: o.notes || null,
  };
}

function mapRowToBazarEntry(row: Record<string, unknown>): BazarEntry {
  const dateStr = String(row.date_str).slice(0, 10);
  return {
    id: String(row.id),
    date: dateStr,
    month: row.month_str ? String(row.month_str) : dateStr.slice(0, 7),
    buyer: String(row.buyer_name || ''),
    category: (String(row.category || 'OTHER') as BazarCategory),
    items: String(row.items_detail || ''),
    amount: typeof row.amount === 'number' ? row.amount : Number(row.amount || 0),
    receiptImage: row.receipt_image_url ? String(row.receipt_image_url) : undefined,
    notes: row.notes ? String(row.notes) : undefined,
    createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
  };
}

function mapBazarEntryToRow(b: BazarEntry) {
  return {
    id: b.id,
    date_str: b.date,
    month_str: b.month || b.date.slice(0, 7),
    buyer_name: b.buyer,
    buyer_member_id: null,
    category: b.category,
    items_detail: b.items,
    amount: Number(b.amount) || 0,
    receipt_image_url: b.receiptImage || null,
    notes: b.notes || null,
    created_at: b.createdAt || new Date().toISOString(),
  };
}

function mapRowToPayment(row: Record<string, unknown>): Payment {
  const dateStr = String(row.date_str).slice(0, 10);
  return {
    id: String(row.id),
    memberId: String(row.member_id),
    amount: typeof row.amount === 'number' ? row.amount : Number(row.amount || 0),
    date: dateStr,
    month: row.month_str ? String(row.month_str) : dateStr.slice(0, 7),
    method: (String(row.payment_method || 'CASH') as PaymentMethod),
    trxId: row.trx_id ? String(row.trx_id) : undefined,
    note: row.note ? String(row.note) : undefined,
    receivedBy: row.received_by ? String(row.received_by) : undefined,
    createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
  };
}

function mapPaymentToRow(p: Payment) {
  return {
    id: p.id,
    member_id: p.memberId,
    amount: Number(p.amount) || 0,
    date_str: p.date,
    month_str: p.month || p.date.slice(0, 7),
    payment_method: p.method || 'CASH',
    trx_id: p.trxId || null,
    note: p.note || null,
    received_by: p.receivedBy || null,
    created_at: p.createdAt || new Date().toISOString(),
  };
}

function filterMonthOverrides(overrides: Record<string, number>, monthKey: string): Record<string, number> {
  const suffix = `_${monthKey}`;
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(overrides)) {
    if (k.endsWith(suffix)) {
      out[k] = v;
    }
  }
  return out;
}

export function getLocalMealState(defaultMonthKey?: string): MealCloudState {
  return {
    cloudSynced: false,
    members: getStoredMealMembers(),
    rosters: getStoredMonthRosters(),
    overrides: getStoredMealOverrides(),
    bazar: getStoredBazar(),
    payments: getStoredPayments(),
    monthManagers: getStoredMonthManagers(defaultMonthKey),
    monthLocks: getStoredMonthLocks(),
    monthlyMealOverrides: getStoredMonthlyMealOverrides(),
    monthlyPrevBalanceOverrides: getStoredMonthlyPrevBalanceOverrides(),
    monthlyDepositOverrides: getStoredMonthlyDepositOverrides(),
  };
}

const STORAGE_MEAL_CLOUD_INITIALIZED = 'advaita_meal_cloud_synced_v1';

let inFlightMealFetch: Promise<MealCloudState> | null = null;

/**
 * Hydrates all meal management state (members, monthly rosters, ledger settings,
 * daily meal overrides, bazar entries, and payment deposits) from Supabase.
 * Falls back gracefully to localStorage if offline or if tables are not yet migrated.
 */
export async function fetchMealCloudState(defaultMonthKey?: string): Promise<MealCloudState> {
  if (inFlightMealFetch) {
    return inFlightMealFetch;
  }

  inFlightMealFetch = (async () => {
    const local = getLocalMealState(defaultMonthKey);

    try {
      const [membersRes, rostersRes, settingsRes, overridesRes, bazarRes, paymentsRes] = await Promise.all([
        supabase.from('meal_members').select('*').order('cycle_order', { ascending: true }),
        supabase.from('meal_month_rosters').select('*'),
        supabase.from('meal_month_settings').select('*'),
        supabase.from('meal_overrides').select('*').order('date_str', { ascending: true }),
        supabase.from('bazar_entries').select('*').order('date_str', { ascending: false }),
        supabase.from('meal_payments').select('*').order('date_str', { ascending: false }),
      ]);

      const firstError =
        membersRes.error ||
        rostersRes.error ||
        settingsRes.error ||
        overridesRes.error ||
        bazarRes.error ||
        paymentsRes.error;

      if (firstError) {
        console.warn('Supabase meal sync unavailable (using local cache):', firstError.message);
        return local;
      }

      const hasBrowserStorage = typeof window !== 'undefined' && typeof localStorage !== 'undefined';
      const alreadySyncedBefore = hasBrowserStorage && localStorage.getItem(STORAGE_MEAL_CLOUD_INITIALIZED) === '1';

      let membersChanged = false;
      let dataChanged = false;

      // 1. Meal Members
      let members: MealMember[] = (membersRes.data || []).map(mapRowToMealMember);
      if (members.length === 0 && !alreadySyncedBefore && local.members.length > 0) {
        const { error: seedErr } = await supabase
          .from('meal_members')
          .upsert(local.members.map(mapMealMemberToRow));
        if (!seedErr) {
          members = local.members;
        }
      } else if (JSON.stringify(local.members) !== JSON.stringify(members)) {
        saveStoredMealMembers(members);
        membersChanged = true;
      }

      // 2. Monthly Rosters
      let rosters: Record<string, string[]> = {};
      if (rostersRes.data && rostersRes.data.length > 0) {
        for (const row of rostersRes.data) {
          if (row.month_key && Array.isArray(row.member_ids)) {
            rosters[String(row.month_key)] = row.member_ids.map(String);
          }
        }
        if (JSON.stringify(local.rosters) !== JSON.stringify(rosters)) {
          saveStoredMonthRosters(rosters);
          membersChanged = true;
        }
      } else if (!alreadySyncedBefore && Object.keys(local.rosters).length > 0) {
        rosters = local.rosters;
        await syncAllMonthRostersToCloud(rosters);
      } else {
        if (Object.keys(local.rosters).length > 0) {
          saveStoredMonthRosters({});
          membersChanged = true;
        }
        rosters = {};
      }

      // 3. Monthly Settings (Manager, Lock, Inline Overrides)
      const monthManagers: Record<string, string> = { ...local.monthManagers };
      const monthLocks: Record<string, boolean> = { ...local.monthLocks };
      const monthlyMealOverrides: Record<string, number> = { ...local.monthlyMealOverrides };
      const monthlyPrevBalanceOverrides: Record<string, number> = { ...local.monthlyPrevBalanceOverrides };
      const monthlyDepositOverrides: Record<string, number> = { ...local.monthlyDepositOverrides };

      if (settingsRes.data && settingsRes.data.length > 0) {
        for (const row of settingsRes.data) {
          const mk = String(row.month_key);
          if (row.manager_name) monthManagers[mk] = String(row.manager_name);
          if (typeof row.is_locked === 'boolean') monthLocks[mk] = row.is_locked;
          if (row.meal_overrides && typeof row.meal_overrides === 'object') {
            Object.assign(monthlyMealOverrides, row.meal_overrides);
          }
          if (row.prev_balance_overrides && typeof row.prev_balance_overrides === 'object') {
            Object.assign(monthlyPrevBalanceOverrides, row.prev_balance_overrides);
          }
          if (row.deposit_overrides && typeof row.deposit_overrides === 'object') {
            Object.assign(monthlyDepositOverrides, row.deposit_overrides);
          }
        }
        const settingsChanged =
          JSON.stringify(local.monthManagers) !== JSON.stringify(monthManagers) ||
          JSON.stringify(local.monthLocks) !== JSON.stringify(monthLocks) ||
          JSON.stringify(local.monthlyMealOverrides) !== JSON.stringify(monthlyMealOverrides) ||
          JSON.stringify(local.monthlyPrevBalanceOverrides) !== JSON.stringify(monthlyPrevBalanceOverrides) ||
          JSON.stringify(local.monthlyDepositOverrides) !== JSON.stringify(monthlyDepositOverrides);
        saveStoredMonthManagers(monthManagers);
        saveStoredMonthLocks(monthLocks);
        saveStoredMonthlyMealOverrides(monthlyMealOverrides);
        saveStoredMonthlyPrevBalanceOverrides(monthlyPrevBalanceOverrides);
        saveStoredMonthlyDepositOverrides(monthlyDepositOverrides);
        if (settingsChanged) {
          dataChanged = true;
        }
      }

      // 4. Daily Meal Overrides
      let overrides: MealOverride[] = (overridesRes.data || []).map(mapRowToMealOverride);
      const hasLocalOverrides = hasBrowserStorage && localStorage.getItem(STORAGE_MEAL_OVERRIDES) !== null;
      if (overrides.length === 0 && !alreadySyncedBefore && hasLocalOverrides && local.overrides.length > 0) {
        const { error: seedErr } = await supabase
          .from('meal_overrides')
          .upsert(local.overrides.map(mapMealOverrideToRow));
        if (!seedErr) {
          overrides = local.overrides;
        }
      } else if (JSON.stringify(local.overrides) !== JSON.stringify(overrides)) {
        saveStoredMealOverrides(overrides);
        dataChanged = true;
      }

      // 5. Bazar Entries
      let bazar: BazarEntry[] = (bazarRes.data || []).map(mapRowToBazarEntry);
      const hasLocalBazar = hasBrowserStorage && localStorage.getItem(STORAGE_MEAL_BAZAR) !== null;
      if (bazar.length === 0 && !alreadySyncedBefore && hasLocalBazar && local.bazar.length > 0) {
        const { error: seedErr } = await supabase
          .from('bazar_entries')
          .upsert(local.bazar.map(mapBazarEntryToRow));
        if (!seedErr) {
          bazar = local.bazar;
        }
      } else if (bazar.length > 0 || hasLocalBazar || alreadySyncedBefore) {
        if (JSON.stringify(local.bazar) !== JSON.stringify(bazar)) {
          saveStoredBazar(bazar);
          dataChanged = true;
        }
      } else {
        // Cloud is empty and user has no saved local bazar yet -> sync clean empty list
        saveStoredBazar([]);
        bazar = [];
      }

      // 6. Meal Payments
      let payments: Payment[] = (paymentsRes.data || []).map(mapRowToPayment);
      const hasLocalPayments = hasBrowserStorage && localStorage.getItem(STORAGE_MEAL_PAYMENTS) !== null;
      if (payments.length === 0 && !alreadySyncedBefore && hasLocalPayments && local.payments.length > 0) {
        const { error: seedErr } = await supabase
          .from('meal_payments')
          .upsert(local.payments.map(mapPaymentToRow));
        if (!seedErr) {
          payments = local.payments;
        }
      } else if (payments.length > 0 || hasLocalPayments || alreadySyncedBefore) {
        if (JSON.stringify(local.payments) !== JSON.stringify(payments)) {
          saveStoredPayments(payments);
          dataChanged = true;
        }
      } else {
        saveStoredPayments([]);
        payments = [];
      }

      if (hasBrowserStorage) {
        localStorage.setItem(STORAGE_MEAL_CLOUD_INITIALIZED, '1');
      }

      if (typeof window !== 'undefined') {
        if (membersChanged) {
          window.dispatchEvent(new Event(MEAL_MEMBERS_UPDATED_EVENT));
        }
        if (dataChanged || membersChanged) {
          window.dispatchEvent(new Event(MEAL_DATA_UPDATED_EVENT));
        }
      }

      return {
        cloudSynced: true,
        members,
        rosters,
        overrides,
        bazar,
        payments,
        monthManagers,
        monthLocks,
        monthlyMealOverrides,
        monthlyPrevBalanceOverrides,
        monthlyDepositOverrides,
      };
    } catch (err) {
      console.warn('Supabase meal sync error (using local cache):', err);
      return local;
    } finally {
      inFlightMealFetch = null;
    }
  })();

  return inFlightMealFetch;
}

export async function syncUpsertMealMemberToCloud(member: MealMember): Promise<boolean> {
  try {
    const { error } = await supabase.from('meal_members').upsert(mapMealMemberToRow(member));
    if (error) {
      console.warn('Failed to upsert meal member to Supabase:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Network error upserting meal member:', err);
    return false;
  }
}

export async function syncDeleteMealMemberFromCloud(memberId: string): Promise<boolean> {
  try {
    const { error } = await supabase.from('meal_members').delete().eq('id', memberId);
    if (error) {
      console.warn('Failed to delete meal member from Supabase:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Network error deleting meal member:', err);
    return false;
  }
}

export async function syncMonthRosterToCloud(monthKey: string, memberIds: string[]): Promise<boolean> {
  try {
    const { error } = await supabase.from('meal_month_rosters').upsert({
      month_key: monthKey,
      member_ids: memberIds,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      console.warn('Failed to sync month roster to Supabase:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Network error syncing month roster:', err);
    return false;
  }
}

export async function syncAllMonthRostersToCloud(rosters: Record<string, string[]>): Promise<boolean> {
  const entries = Object.entries(rosters);
  if (entries.length === 0) return true;
  try {
    const rows = entries.map(([monthKey, memberIds]) => ({
      month_key: monthKey,
      member_ids: memberIds,
      updated_at: new Date().toISOString(),
    }));
    const { error } = await supabase.from('meal_month_rosters').upsert(rows);
    if (error) {
      console.warn('Failed to sync month rosters to Supabase:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Network error syncing month rosters:', err);
    return false;
  }
}

export async function syncMonthSettingsToCloud(
  monthKey: string,
  payload: {
    managerName?: string;
    isLocked?: boolean;
    monthlyMealOverrides: Record<string, number>;
    monthlyPrevBalanceOverrides: Record<string, number>;
    monthlyDepositOverrides: Record<string, number>;
  }
): Promise<boolean> {
  try {
    const { error } = await supabase.from('meal_month_settings').upsert({
      month_key: monthKey,
      manager_name: payload.managerName || null,
      is_locked: Boolean(payload.isLocked),
      meal_overrides: filterMonthOverrides(payload.monthlyMealOverrides, monthKey),
      prev_balance_overrides: filterMonthOverrides(payload.monthlyPrevBalanceOverrides, monthKey),
      deposit_overrides: filterMonthOverrides(payload.monthlyDepositOverrides, monthKey),
      updated_at: new Date().toISOString(),
    });
    if (error) {
      console.warn('Failed to sync month settings to Supabase:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Network error syncing month settings:', err);
    return false;
  }
}

export async function syncUpsertMealOverrideToCloud(override: MealOverride): Promise<boolean> {
  try {
    const { error } = await supabase.from('meal_overrides').upsert(mapMealOverrideToRow(override));
    if (error) {
      console.warn('Failed to sync meal override to Supabase:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Network error syncing meal override:', err);
    return false;
  }
}

export async function syncUpsertMealOverridesToCloud(overrides: MealOverride[]): Promise<boolean> {
  if (overrides.length === 0) return true;
  try {
    const { error } = await supabase
      .from('meal_overrides')
      .upsert(overrides.map(mapMealOverrideToRow));
    if (error) {
      console.warn('Failed to sync bulk meal overrides to Supabase:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Network error syncing bulk meal overrides:', err);
    return false;
  }
}

export async function syncUpsertBazarEntryToCloud(entry: BazarEntry): Promise<boolean> {
  try {
    const { error } = await supabase.from('bazar_entries').upsert(mapBazarEntryToRow(entry));
    if (error) {
      console.warn('Failed to sync bazar entry to Supabase:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Network error syncing bazar entry:', err);
    return false;
  }
}

export async function syncDeleteBazarEntryFromCloud(id: string): Promise<boolean> {
  try {
    const { error } = await supabase.from('bazar_entries').delete().eq('id', id);
    if (error) {
      console.warn('Failed to delete bazar entry from Supabase:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Network error deleting bazar entry:', err);
    return false;
  }
}

export async function syncUpsertPaymentToCloud(payment: Payment): Promise<boolean> {
  try {
    const { error } = await supabase.from('meal_payments').upsert(mapPaymentToRow(payment));
    if (error) {
      console.warn('Failed to sync payment to Supabase:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Network error syncing payment:', err);
    return false;
  }
}

export async function syncDeletePaymentFromCloud(id: string): Promise<boolean> {
  try {
    const { error } = await supabase.from('meal_payments').delete().eq('id', id);
    if (error) {
      console.warn('Failed to delete payment from Supabase:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Network error deleting payment:', err);
    return false;
  }
}
