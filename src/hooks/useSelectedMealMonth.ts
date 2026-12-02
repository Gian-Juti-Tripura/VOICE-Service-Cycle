import { useState, useCallback, useMemo } from 'react';
import {
  getStoredSelectedMealMonth,
  saveStoredSelectedMealMonth,
} from '../data/mealStore';
import { getTodayInDhaka } from '../lib/mealReportingEngine';

const MONTH_KEY_RE = /^\d{4}-\d{2}$/;

/**
 * Shared selected month state across all Meal Management tabs
 * (Dashboard, Daily Toggles, Bazar Tracker, Payments, Monthly Sheet).
 */
export function useSelectedMealMonth() {
  const today = useMemo(() => getTodayInDhaka(), []);
  const [selectedMonth, setSelectedMonthState] = useState<string>(() =>
    getStoredSelectedMealMonth(today.monthKey)
  );

  const setSelectedMonth = useCallback((nextMonth: string) => {
    if (!MONTH_KEY_RE.test(nextMonth)) return;
    saveStoredSelectedMealMonth(nextMonth);
    setSelectedMonthState(nextMonth);
  }, []);

  return { selectedMonth, setSelectedMonth, today };
}
