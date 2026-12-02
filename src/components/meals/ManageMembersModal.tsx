import React, { useState } from 'react';
import {
  Users, UserPlus, UserMinus, Trash2, Edit3, Check, X,
  ArrowUp, ArrowDown, RotateCcw, Phone, Lock
} from 'lucide-react';
import { type MealMember } from '../../types/mealTypes';
import { getPreviousMonthKey } from '../../data/mealStore';
import { useLanguage } from '../../context/LanguageContext';
import toast from 'react-hot-toast';

interface ManageMembersModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedMonth: string;
  isLocked: boolean;
  allMembers: MealMember[];
  monthMembers: MealMember[];
  onAddNewMember: (payload: { name: string; phone?: string; openingBalance: number }) => void;
  onAddExistingToMonth: (memberId: string) => void;
  onRemoveFromMonth: (memberId: string) => void;
  onUpdateMember: (memberId: string, updates: { name: string; phone?: string }) => void;
  onDeleteMemberPermanently: (memberId: string) => void;
  onMoveMember: (memberId: string, direction: 'up' | 'down') => void;
  onCopyFromPreviousMonth: () => void;
}

export const ManageMembersModal: React.FC<ManageMembersModalProps> = ({
  isOpen,
  onClose,
  selectedMonth,
  isLocked,
  allMembers,
  monthMembers,
  onAddNewMember,
  onAddExistingToMonth,
  onRemoveFromMonth,
  onUpdateMember,
  onDeleteMemberPermanently,
  onMoveMember,
  onCopyFromPreviousMonth,
}) => {
  const { language } = useLanguage();

  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newOpeningBalance, setNewOpeningBalance] = useState('0');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');

  if (!isOpen) return null;

  const monthMemberIdSet = new Set(monthMembers.map((m) => m.id));
  const availableMembers = allMembers.filter((m) => !monthMemberIdSet.has(m.id));
  const prevMonthKey = getPreviousMonthKey(selectedMonth);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;

    const trimmedName = newName.trim();
    if (!trimmedName) {
      toast.error(language === 'bn' ? 'সদস্যের নাম লিখুন' : 'Please enter member name');
      return;
    }

    const duplicateInMonth = monthMembers.some(
      (m) => m.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicateInMonth) {
      toast.error(
        language === 'bn'
          ? `${trimmedName} ইতিমধ্যেই ${selectedMonth} মাসে যুক্ত আছেন`
          : `${trimmedName} is already in ${selectedMonth}`
      );
      return;
    }

    const existingOutsideMonth = availableMembers.find(
      (m) => m.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (existingOutsideMonth) {
      onAddExistingToMonth(existingOutsideMonth.id);
      setNewName('');
      setNewPhone('');
      setNewOpeningBalance('0');
      return;
    }

    const parsedBalance = parseFloat(newOpeningBalance);
    onAddNewMember({
      name: trimmedName,
      phone: newPhone.trim() || undefined,
      openingBalance: Number.isFinite(parsedBalance) ? parsedBalance : 0,
    });

    setNewName('');
    setNewPhone('');
    setNewOpeningBalance('0');
  };

  const startEditing = (member: MealMember) => {
    setEditingId(member.id);
    setEditName(member.name);
    setEditPhone(member.phone || '');
  };

  const saveEditing = (memberId: string) => {
    const trimmed = editName.trim();
    if (!trimmed) {
      toast.error(language === 'bn' ? 'নাম খালি রাখা যাবে না' : 'Name cannot be empty');
      return;
    }
    onUpdateMember(memberId, {
      name: trimmed,
      phone: editPhone.trim() || undefined,
    });
    setEditingId(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-800 animate-scale-in">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div>
            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Users size={18} className="text-amber-500" />
              <span>
                {language === 'bn' ? 'মাসিক সদস্য ব্যবস্থাপনা' : 'Manage Monthly Members'}
              </span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                {selectedMonth}
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-1">
              {language === 'bn'
                ? `এই মাসে (${selectedMonth}) মোট ${monthMembers.length} জন সদস্য সক্রিয় আছেন। পরিবর্তন করলে পরবর্তী নতুন মাসগুলোতেও এটি স্বয়ংক্রিয়ভাবে চালু থাকবে।`
                : `${monthMembers.length} active member${monthMembers.length === 1 ? '' : 's'} in ${selectedMonth}. Changes carry forward to new months without altering past months.`}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto pr-1 py-4 space-y-5 flex-1">
          {isLocked && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 flex items-center gap-2.5 text-xs font-bold text-rose-600 dark:text-rose-400">
              <Lock size={15} className="shrink-0" />
              <span>
                {language === 'bn'
                  ? `${selectedMonth} মাসটি লক করা আছে। সদস্য যোগ বা বাতিল করতে প্রথমে মাসটি আনলক করুন।`
                  : `Month ${selectedMonth} is locked. Unlock the month first to add or remove members.`}
              </span>
            </div>
          )}

          {/* Add New Member Form */}
          {!isLocked && (
            <form
              onSubmit={handleAddSubmit}
              className="p-4 rounded-2xl bg-amber-500/5 dark:bg-amber-950/20 border border-amber-400/30 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                  <UserPlus size={14} />
                  <span>
                    {language === 'bn'
                      ? `${selectedMonth} মাসে নতুন সদস্য যুক্ত করুন`
                      : `Add New Member to ${selectedMonth}`}
                  </span>
                </h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-5">
                  <label className="block text-[10.5px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    {language === 'bn' ? 'সদস্যের নাম *' : 'Member Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. RAHUL P."
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[10.5px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    {language === 'bn' ? 'ফোন / হোয়াটসঅ্যাপ' : 'Phone (Optional)'}
                  </label>
                  <input
                    type="text"
                    placeholder="+880 17..."
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[10.5px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    {language === 'bn' ? 'পূর্বের ব্যালেন্স (৳)' : 'Last Bal (৳)'}
                  </label>
                  <input
                    type="number"
                    step="1"
                    placeholder="0"
                    value={newOpeningBalance}
                    onChange={(e) => setNewOpeningBalance(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-xs transition-all cursor-pointer"
                >
                  <UserPlus size={14} />
                  <span>
                    {language === 'bn'
                      ? `${selectedMonth} মাসে যুক্ত করুন`
                      : `Add to ${selectedMonth}`}
                  </span>
                </button>
              </div>
            </form>
          )}

          {/* Current Month Active Roster */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-400 font-mono">
                {language === 'bn'
                  ? `${selectedMonth} মাসের তালিকা (${monthMembers.length})`
                  : `Roster for ${selectedMonth} (${monthMembers.length})`}
              </h4>

              {!isLocked && (
                <button
                  type="button"
                  onClick={onCopyFromPreviousMonth}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-bold transition-colors cursor-pointer"
                  title={`Sync member list from ${prevMonthKey}`}
                >
                  <RotateCcw size={12} />
                  <span>
                    {language === 'bn'
                      ? `${prevMonthKey} থেকে কপি করুন`
                      : `Copy from ${prevMonthKey}`}
                  </span>
                </button>
              )}
            </div>

            {monthMembers.length === 0 ? (
              <div className="p-6 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-400">
                {language === 'bn'
                  ? `${selectedMonth} মাসে কোনো সদস্য নেই। উপরের ফর্ম থেকে যুক্ত করুন।`
                  : `No members in ${selectedMonth} yet. Add a member above or re-add from below.`}
              </div>
            ) : (
              <div className="space-y-2">
                {monthMembers.map((member, idx) => {
                  const isEditing = editingId === member.id;
                  return (
                    <div
                      key={member.id}
                      className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      {isEditing ? (
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="rounded-lg border border-amber-400 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-slate-900 dark:text-white focus:outline-hidden"
                            placeholder="Member name"
                          />
                          <input
                            type="text"
                            value={editPhone}
                            onChange={(e) => setEditPhone(e.target.value)}
                            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white focus:outline-hidden"
                            placeholder="Phone (optional)"
                          />
                        </div>
                      ) : (
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-6 h-6 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-black font-mono flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="font-black text-xs sm:text-sm text-slate-900 dark:text-white truncate">
                              {member.name}
                            </div>
                            {member.phone && (
                              <div className="text-[10.5px] font-mono text-slate-400 flex items-center gap-1">
                                <Phone size={10} />
                                <span>{member.phone}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {!isLocked && (
                        <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                onClick={() => saveEditing(member.id)}
                                className="p-1.5 rounded-lg bg-emerald-500 text-white hover:bg-emerald-600 transition-colors cursor-pointer"
                                title="Save"
                              >
                                <Check size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-300 transition-colors cursor-pointer"
                                title="Cancel"
                              >
                                <X size={13} />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => onMoveMember(member.id, 'up')}
                                disabled={idx === 0}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 disabled:opacity-30 cursor-pointer disabled:cursor-default"
                                title="Move Up"
                              >
                                <ArrowUp size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => onMoveMember(member.id, 'down')}
                                disabled={idx === monthMembers.length - 1}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 disabled:opacity-30 cursor-pointer disabled:cursor-default"
                                title="Move Down"
                              >
                                <ArrowDown size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => startEditing(member)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                                title="Edit Name / Phone"
                              >
                                <Edit3 size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => onRemoveFromMonth(member.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                title={`Remove ${member.name} from ${selectedMonth}`}
                              >
                                <UserMinus size={13} />
                                <span className="hidden sm:inline">
                                  {language === 'bn' ? 'বাদ দিন' : 'Remove'}
                                </span>
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Available / Previously Removed Members */}
          {availableMembers.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 font-mono">
                {language === 'bn'
                  ? `অন্যান্য / পূর্বের সদস্য (${availableMembers.length})`
                  : `Other / Past Members (${availableMembers.length})`}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {availableMembers.map((member) => (
                  <div
                    key={member.id}
                    className="p-2.5 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/50 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-xs text-slate-700 dark:text-slate-200 truncate">
                        {member.name}
                      </div>
                      {member.phone && (
                        <div className="text-[10px] font-mono text-slate-400 truncate">
                          {member.phone}
                        </div>
                      )}
                    </div>

                    {!isLocked && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onAddExistingToMonth(member.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold transition-colors cursor-pointer"
                          title={`Add ${member.name} to ${selectedMonth}`}
                        >
                          <UserPlus size={12} />
                          <span>{language === 'bn' ? 'যুক্ত' : 'Add'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                language === 'bn'
                                  ? `${member.name}-কে সব মাস থেকে স্থায়ীভাবে মুছে ফেলতে চান?`
                                  : `Permanently delete ${member.name} from all records?`
                              )
                            ) {
                              onDeleteMemberPermanently(member.id);
                            }
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                          title="Delete Permanently"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-black hover:opacity-90 transition-opacity cursor-pointer"
          >
            {language === 'bn' ? 'সম্পন্ন' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ManageMembersModal;
