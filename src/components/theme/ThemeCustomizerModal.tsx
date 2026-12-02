import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Laptop, Moon, RotateCcw, Sun, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import {
  getThemeSettings,
  saveThemeSettings,
  THEME_PALETTES,
  THEME_UPDATED_EVENT,
  type ThemeMode,
  type ThemePaletteId,
  type ThemeSettingsState,
} from '../../utils/themeSettings';
import { triggerHaptic } from '../../utils/haptics';

interface ThemeCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORT_PALETTE_NAMES: Record<ThemePaletteId, { en: string; bn: string }> = {
  emerald: { en: 'Emerald', bn: 'এমেরাল্ড' },
  saffron: { en: 'Saffron', bn: 'জাফরান' },
  lotus: { en: 'Lotus', bn: 'পদ্ম' },
  ocean: { en: 'Ocean', bn: 'নীল' },
  royal: { en: 'Royal', bn: 'বেগুনি' },
  sunrise: { en: 'Sunrise', bn: 'সোনালি' },
};

export const ThemeCustomizerModal: React.FC<ThemeCustomizerModalProps> = ({ isOpen, onClose }) => {
  const { language } = useLanguage();
  const isBn = language === 'bn';
  const [settings, setSettings] = useState<ThemeSettingsState>(() => getThemeSettings());

  useEffect(() => {
    if (isOpen) {
      setSettings(getThemeSettings());
    }
  }, [isOpen]);

  useEffect(() => {
    const handleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<ThemeSettingsState>;
      if (customEvent.detail) {
        setSettings(customEvent.detail);
      }
    };
    window.addEventListener(THEME_UPDATED_EVENT, handleUpdate);
    return () => window.removeEventListener(THEME_UPDATED_EVENT, handleUpdate);
  }, []);

  if (!isOpen) return null;

  const updateSetting = (patch: Partial<ThemeSettingsState>) => {
    triggerHaptic();
    const updated = saveThemeSettings(patch);
    setSettings(updated);
  };

  const handleReset = () => {
    updateSetting({
      mode: 'light',
      palette: 'emerald',
      flowerShower: false,
      lightingEffects: true,
      backgroundAtmosphere: true,
    });
  };

  const modes: Array<{ id: ThemeMode; labelEn: string; labelBn: string; icon: React.ReactNode }> = [
    { id: 'light', labelEn: 'Light', labelBn: 'হালকা', icon: <Sun size={14} /> },
    { id: 'dark', labelEn: 'Dark', labelBn: 'ডার্ক', icon: <Moon size={14} /> },
    { id: 'system', labelEn: 'System', labelBn: 'সিস্টেম', icon: <Laptop size={14} /> },
  ];

  const toggles: Array<{
    key: 'flowerShower' | 'lightingEffects' | 'backgroundAtmosphere';
    labelEn: string;
    labelBn: string;
    value: boolean;
  }> = [
    {
      key: 'lightingEffects',
      labelEn: 'Ambient lighting',
      labelBn: 'আলোকসজ্জা ইফেক্ট',
      value: settings.lightingEffects,
    },
    {
      key: 'backgroundAtmosphere',
      labelEn: 'Background artwork',
      labelBn: 'ব্যাকগ্রাউন্ড আবহ',
      value: settings.backgroundAtmosphere,
    },
    {
      key: 'flowerShower',
      labelEn: 'Flower shower',
      labelBn: 'পুষ্পবৃষ্টি ইফেক্ট',
      value: settings.flowerShower,
    },
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden my-auto flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            {isBn ? 'থিম সেটিংস' : 'Appearance'}
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-4 overflow-y-auto">
          {/* Mode */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isBn ? 'মোড' : 'Mode'}
            </span>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70">
              {modes.map(m => {
                const active = settings.mode === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => updateSetting({ mode: m.id })}
                    className={`py-1.5 px-2 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {m.icon}
                    <span>{isBn ? m.labelBn : m.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color Palette */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isBn ? 'কালার থিম' : 'Color'}
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {THEME_PALETTES.map(palette => {
                const isSelected = settings.palette === palette.id;
                const label = SHORT_PALETTE_NAMES[palette.id];
                return (
                  <button
                    key={palette.id}
                    onClick={() => updateSetting({ palette: palette.id })}
                    className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-xs transition-all cursor-pointer ${
                      isSelected
                        ? 'border-slate-900 dark:border-slate-200 bg-slate-50 dark:bg-slate-800 font-semibold text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: palette.primaryHex }}
                      />
                      <span className="truncate text-[11.5px]">{isBn ? label.bn : label.en}</span>
                    </span>
                    {isSelected && <Check size={12} className="shrink-0 text-slate-900 dark:text-white" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Effects */}
          <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isBn ? 'ভিজ্যুয়াল ইফেক্ট' : 'Effects'}
            </span>
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {toggles.map(item => (
                <div key={item.key} className="flex items-center justify-between py-2">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                    {isBn ? item.labelBn : item.labelEn}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateSetting({ [item.key]: !item.value })}
                    role="switch"
                    aria-checked={item.value}
                    className={`w-9 h-5 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                      item.value ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
                        item.value ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-between shrink-0">
          <button
            onClick={handleReset}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
          >
            <RotateCcw size={12} />
            <span>{isBn ? 'রিসেট' : 'Reset'}</span>
          </button>

          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold text-xs hover:opacity-90 transition-opacity cursor-pointer"
          >
            {isBn ? 'সম্পন্ন' : 'Done'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
