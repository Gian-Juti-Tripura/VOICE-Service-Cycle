import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Camera, Check, LogOut, Pencil, RefreshCw, Upload, User, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import {
  compressImageFile,
  DEFAULT_AVATAR_URI,
  FLOWER_PRESETS,
  getUserProfile,
  PROFILE_UPDATED_EVENT,
  saveUserProfile,
  type FlowerPreset,
  type UserProfileState,
} from '../../utils/userProfile';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({ isOpen, onClose }) => {
  const { language } = useLanguage();
  const { user, logout, role } = useAuth();
  const navigate = useNavigate();

  const isBn = language === 'bn';

  const fallbackName =
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    (isBn ? 'জ্ঞান জ্যোতি ত্রিপুরা' : 'Gian Juti Tripura');

  const [profile, setProfile] = useState<UserProfileState>(() => getUserProfile(fallbackName));
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(profile.displayName);
  const [isCompressing, setIsCompressing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      const current = getUserProfile(fallbackName);
      setProfile(current);
      setNameInput(current.displayName);
      setStatusMessage(null);
      setIsEditingName(false);
    }
  }, [isOpen, fallbackName]);

  useEffect(() => {
    const handleProfileUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<UserProfileState>;
      if (customEvent.detail) {
        setProfile(customEvent.detail);
      }
    };
    window.addEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdate);
    return () => window.removeEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdate);
  }, []);

  if (!isOpen) return null;

  const showStatus = (text: string, type: 'success' | 'error' = 'success') => {
    setStatusMessage({ text, type });
    setTimeout(() => {
      setStatusMessage(null);
    }, 3000);
  };

  const handleSaveName = () => {
    const trimmed = nameInput.trim();
    if (!trimmed) {
      showStatus(isBn ? 'নাম খালি রাখা যাবে না।' : 'Name cannot be empty.', 'error');
      return;
    }

    const updated = saveUserProfile({ displayName: trimmed });
    setProfile(updated);
    setIsEditingName(false);
    showStatus(isBn ? 'নাম হালনাগাদ হয়েছে।' : 'Name updated.');
  };

  const handleSelectPreset = (preset: FlowerPreset) => {
    const updated = saveUserProfile({
      avatarUrl: preset.dataUri,
      presetId: preset.id,
    });
    setProfile(updated);
    showStatus(isBn ? `${preset.nameBn} নির্বাচিত হয়েছে।` : `${preset.nameEn} selected.`);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showStatus(isBn ? 'একটি সঠিক ছবি ফাইল নির্বাচন করুন।' : 'Please select an image file.', 'error');
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      showStatus(isBn ? 'ছবি ১৫ মেগাবাইটের কম হতে হবে।' : 'Image must be under 15MB.', 'error');
      return;
    }

    setIsCompressing(true);
    try {
      const compressedDataUrl = await compressImageFile(file, 256, 0.88);
      const updated = saveUserProfile({
        avatarUrl: compressedDataUrl,
        presetId: 'custom_upload',
      });
      setProfile(updated);
      showStatus(isBn ? 'ছবি আপলোড হয়েছে।' : 'Photo updated.');
    } catch (err) {
      console.error('Photo upload error:', err);
      showStatus(isBn ? 'ছবি আপলোড ব্যর্থ হয়েছে।' : 'Failed to upload image.', 'error');
    } finally {
      setIsCompressing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleLogout = () => {
    logout();
    onClose();
    navigate('/login');
  };

  const roleLabel =
    role === 'ADMIN'
      ? isBn
        ? 'অ্যাডমিন'
        : 'Ashram Admin'
      : role === 'INTERNAL_MANAGER'
        ? isBn
          ? 'ম্যানেজার'
          : 'Internal Manager'
        : isBn
          ? 'ভক্ত সদস্য'
          : 'Devotee Member';

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden my-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Conventional Modal Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200/80 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            {isBn ? 'প্রোফাইল' : 'Profile'}
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close Profile"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Compact User Identity Row */}
          <div className="flex items-center gap-3.5">
            <div className="relative shrink-0">
              <div className="w-14 h-14 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                <img
                  src={profile.avatarUrl || DEFAULT_AVATAR_URI}
                  alt={profile.displayName}
                  className="w-full h-full object-cover"
                />
              </div>
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isCompressing}
                className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-2 border-white dark:border-slate-900 flex items-center justify-center hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
                title={isBn ? 'ছবি আপলোড' : 'Upload photo'}
                aria-label="Upload photo"
              >
                {isCompressing ? <RefreshCw size={11} className="animate-spin" /> : <Camera size={11} />}
              </button>
            </div>

            <div className="flex-1 min-w-0">
              {isEditingName ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={nameInput}
                    onChange={e => setNameInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') handleSaveName();
                      if (e.key === 'Escape') setIsEditingName(false);
                    }}
                    maxLength={40}
                    className="w-full px-2.5 py-1 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    autoFocus
                  />
                  <button
                    onClick={handleSaveName}
                    className="p-1.5 rounded-md bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer shrink-0"
                    title={isBn ? 'সংরক্ষণ' : 'Save'}
                  >
                    <Check size={13} />
                  </button>
                  <button
                    onClick={() => {
                      setNameInput(profile.displayName);
                      setIsEditingName(false);
                    }}
                    className="p-1.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer shrink-0"
                    title={isBn ? 'বাতিল' : 'Cancel'}
                  >
                    <X size={13} />
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {profile.displayName}
                    </h3>
                    <button
                      onClick={() => setIsEditingName(true)}
                      className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                      title={isBn ? 'নাম পরিবর্তন' : 'Edit name'}
                      aria-label="Edit name"
                    >
                      <Pencil size={12} />
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {roleLabel}
                    {user?.email ? ` • ${user.email}` : ''}
                  </p>
                </>
              )}
            </div>
          </div>

          {statusMessage && (
            <div
              className={`px-3 py-2 rounded-lg text-[11px] font-medium flex items-center gap-1.5 ${
                statusMessage.type === 'error'
                  ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                  : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
              }`}
            >
              {statusMessage.type === 'error' ? <AlertCircle size={13} /> : <Check size={13} />}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {/* Compact Avatar Picker */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isBn ? 'অবতার' : 'Avatar'}
              </span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isCompressing}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer disabled:opacity-50"
              >
                <Upload size={11} />
                <span>{isCompressing ? (isBn ? 'আপলোড হচ্ছে...' : 'Uploading...') : isBn ? 'ছবি আপলোড' : 'Upload photo'}</span>
              </button>
            </div>

            <div className="grid grid-cols-6 gap-2">
              {FLOWER_PRESETS.map(preset => {
                const isSelected = profile.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    title={isBn ? preset.nameBn : preset.nameEn}
                    aria-label={isBn ? preset.nameBn : preset.nameEn}
                    className={`relative aspect-square rounded-full p-0.5 border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-emerald-600 dark:border-emerald-400 ring-2 ring-emerald-500/30 scale-105'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500'
                    }`}
                  >
                    <img
                      src={preset.dataUri}
                      alt={preset.nameEn}
                      className="w-full h-full object-cover rounded-full"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Conventional Account Action */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            {user ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    onClose();
                    navigate('/member');
                  }}
                  className="py-2 px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  {isBn ? 'আমার ড্যাশবোর্ড' : 'Dashboard'}
                </button>
                <button
                  onClick={handleLogout}
                  className="py-2 px-3 rounded-lg bg-rose-500/10 hover:bg-rose-500/15 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <LogOut size={13} />
                  <span>{isBn ? 'লগআউট' : 'Sign out'}</span>
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  onClose();
                  navigate('/login');
                }}
                className="w-full py-2 rounded-lg bg-slate-900 dark:bg-slate-100 hover:opacity-90 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-opacity cursor-pointer"
              >
                <User size={13} />
                <span>{isBn ? 'লগইন করুন' : 'Sign in'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
