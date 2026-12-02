import React, { useState, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { 
  getStoredNotices, deleteStoredNotice, clearAllStoredNotices,
  NOTICES_STORAGE_KEY, NOTICES_UPDATED_EVENT,
  type ManagerAnnouncement 
} from '../../utils/noticesStore';
import { PostNoticeModal } from '../../components/announcements/PostNoticeModal';
import { 
  Clock, Share2, 
  AlertTriangle, UserCheck, Plus, Trash2,
  Search, ShieldAlert
} from 'lucide-react';
import { toast } from 'react-hot-toast';

export const AnnouncementsPage: React.FC = () => {
  const { language } = useLanguage();
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [notices, setNotices] = useState<ManagerAnnouncement[]>([]);
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [activePostRole, setActivePostRole] = useState<string>('COORDINATOR');

  const loadNotices = () => {
    setNotices(getStoredNotices());
  };

  useEffect(() => {
    loadNotices();
    const handleStorage = (e: StorageEvent) => {
      if (e.key === NOTICES_STORAGE_KEY) loadNotices();
    };
    window.addEventListener(NOTICES_UPDATED_EVENT, loadNotices);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(NOTICES_UPDATED_EVENT, loadNotices);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const handleDelete = (id: string, title: string) => {
    if (window.confirm(language === 'bn' ? `আপনি কি "${title}" নোটিশটি মুছে ফেলতে চান?` : `Are you sure you want to delete "${title}"?`)) {
      deleteStoredNotice(id);
      loadNotices();
      toast.success(language === 'bn' ? 'নোটিশ মুছে ফেলা হয়েছে' : 'Notice deleted');
    }
  };

  const handleClearAll = () => {
    if (window.confirm(language === 'bn' ? 'আপনি কি সকল নোটিশ মুছে ফেলতে চান?' : 'Are you sure you want to clear all notices?')) {
      clearAllStoredNotices();
      loadNotices();
      toast.success(language === 'bn' ? 'সকল নোটিশ মুছে ফেলা হয়েছে' : 'All notices cleared');
    }
  };

  const filteredAnnouncements = notices.filter(item => {
    const matchesRole = selectedRoleFilter === 'ALL' || item.roleKey === selectedRoleFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch = item.titleEn.toLowerCase().includes(q) ||
      item.titleBn.toLowerCase().includes(q) ||
      item.descEn.toLowerCase().includes(q) ||
      item.descBn.toLowerCase().includes(q) ||
      item.inchargeNameEn.toLowerCase().includes(q) ||
      item.inchargeNameBn.toLowerCase().includes(q);
    return matchesRole && matchesSearch;
  });

  const handleShareAnnouncementWhatsApp = (item: ManagerAnnouncement) => {
    const msg = `*📢 আশ্রম নোটিশ — Advaita VOICE*
` +
      `📌 *ভূমিকা:* ${item.roleTitleBn} (${item.roleTitleEn})
` +
      `👤 *ইনচার্জ:* ${item.inchargeNameBn}
` +
      `🔖 *বিষয়:* ${item.titleBn}

` +
      `📝 ${item.descBn}

` +
      (item.actionRequiredBn ? `⚠️ *করণীয়:* ${item.actionRequiredBn}

` : '') +
      `অদ্বৈত ভয়েস, চট্টগ্রাম বিশ্ববিদ্যালয়। 🙏`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
    toast.success(language === 'bn' ? 'নোটিশ হোয়াটসঅ্যাপে শেয়ার করা হয়েছে' : 'Notice shared to WhatsApp');
  };

  const roles = [
    { key: 'ALL', labelEn: 'All Notices', labelBn: 'সকল নোটিশ' },
    { key: 'COORDINATOR', labelEn: 'Coordinator', labelBn: 'প্রধান সমন্বয়ক' },
    { key: 'STUDY_CARE', labelEn: 'Study Care', labelBn: 'স্টাডি কেয়ার' },
    { key: 'INTERNAL_MGR', labelEn: 'Internal Manager', labelBn: 'অভ্যন্তরীণ ব্যবস্থাপক' },
    { key: 'MORNING_PROG', labelEn: 'Morning Program', labelBn: 'মর্নিং প্রোগ্রাম' },
    { key: 'SECURITY_MGR', labelEn: 'Security Manager', labelBn: 'নিরাপত্তা ব্যবস্থাপক' },
    { key: 'KITCHEN_MGR', labelEn: 'Kitchen Incharge', labelBn: 'রান্না ও প্রসাদম' },
    { key: 'PREACHING', labelEn: 'Preaching', labelBn: 'প্রচার ও যুব উন্নয়ন' },
  ];

  return (
    <div className="min-h-screen bg-slate-50/50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 py-8 px-4 sm:px-6 lg:px-8 font-sans transition-colors duration-300">
      <div className="max-w-5xl mx-auto space-y-6">
        
        {/* Minimal Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {language === 'bn' ? 'আশ্রম নোটিশ বোর্ড' : 'Notice Board'}
              </h1>
              <span className="px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-700 dark:text-rose-300 text-[11px] font-semibold">
                {notices.length}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {language === 'bn'
                ? 'সমন্বয়ক, ব্যবস্থাপক ও ইনচার্জদের জরুরি নির্দেশনা ও বিজ্ঞপ্তি'
                : 'Official directives posted by coordinators & in-charges'}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {notices.length > 0 && (
              <button
                onClick={handleClearAll}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Trash2 size={13} />
                <span>{language === 'bn' ? 'সব মুছুন' : 'Clear All'}</span>
              </button>
            )}
            <button
              onClick={() => {
                setActivePostRole('COORDINATOR');
                setIsPostModalOpen(true);
              }}
              className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer"
            >
              <Plus size={14} />
              <span>{language === 'bn' ? 'নতুন নোটিশ' : 'Post Notice'}</span>
            </button>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="rounded-2xl p-4 sm:p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={language === 'bn' ? 'নোটিশ, ইনচার্জের নাম বা বিষয় দিয়ে খুঁজুন...' : 'Search notices by title, incharge name, role or keyword...'}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs font-bold">
            {roles.map(r => (
              <button
                key={r.key}
                onClick={() => setSelectedRoleFilter(r.key)}
                className={`px-3.5 py-2 rounded-xl border transition-all shrink-0 cursor-pointer ${
                  selectedRoleFilter === r.key
                    ? 'bg-rose-600 text-white border-rose-600 shadow-md scale-102'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                }`}
              >
                <span>{language === 'bn' ? r.labelBn : r.labelEn}</span>
              </button>
            ))}
          </div>

        </div>

        {/* Announcements List */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-slate-400">
              {filteredAnnouncements.length} {language === 'bn' ? 'টি নোটিশ পাওয়া গেছে' : 'Notices Available'}
            </span>
          </div>

          {filteredAnnouncements.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-800 space-y-3">
              <ShieldAlert size={36} className="mx-auto text-slate-400" />
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
                {language === 'bn' ? 'বর্তমানে কোনো নোটিশ নেই' : 'No active notices right now'}
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {language === 'bn' ? 'যেকোনো বিভাগীয় ইনচার্জ উপরের বোতামে ক্লিক করে নতুন নোটিশ পোস্ট করতে পারেন।' : 'Department managers can post a directive using the button below.'}
              </p>
              <button
                onClick={() => {
                  setActivePostRole('COORDINATOR');
                  setIsPostModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-black shadow-md hover:bg-rose-500 cursor-pointer"
              >
                <Plus size={14} />
                <span>{language === 'bn' ? '📢 প্রথম নোটিশ পোস্ট করুন' : '📢 Post First Notice'}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredAnnouncements.map((item) => (
                <div
                  key={item.id}
                  className="rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:shadow-lg hover:border-rose-500/50 transition-all flex flex-col justify-between space-y-4 group"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full font-mono ${
                        item.priority === 'HIGH' ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300' :
                        item.priority === 'MEDIUM' ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300' :
                        'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}>
                        {language === 'bn' ? item.roleTitleBn : item.roleTitleEn}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-slate-400 font-bold flex items-center gap-1">
                          <Clock size={12} />
                          <span>{item.date}</span>
                        </span>
                        <button
                          onClick={() => handleDelete(item.id, item.titleBn)}
                          title="Delete Notice"
                          className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    <h3 className="text-base font-black text-slate-900 dark:text-white leading-snug group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                      {language === 'bn' ? item.titleBn : item.titleEn}
                    </h3>

                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                      <UserCheck size={14} className="text-rose-500 shrink-0" />
                      <span>{language === 'bn' ? item.inchargeNameBn : item.inchargeNameEn}</span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
                      {language === 'bn' ? item.descBn : item.descEn}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                    {item.actionRequiredBn || item.actionRequiredEn ? (
                      <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-600 dark:text-amber-400 min-w-0">
                        <AlertTriangle size={13} className="shrink-0" />
                        <span className="truncate">{language === 'bn' ? item.actionRequiredBn : item.actionRequiredEn}</span>
                      </div>
                    ) : <div />}

                    <button
                      onClick={() => handleShareAnnouncementWhatsApp(item)}
                      className="p-2 rounded-xl bg-slate-100 hover:bg-emerald-500 hover:text-white dark:bg-slate-800 dark:hover:bg-emerald-600 text-slate-600 dark:text-slate-300 transition-all cursor-pointer shrink-0"
                      title="Share to WhatsApp"
                    >
                      <Share2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

      {/* Post Notice Modal */}
      <PostNoticeModal
        isOpen={isPostModalOpen}
        onClose={() => setIsPostModalOpen(false)}
        initialRoleKey={activePostRole}
        onNoticePosted={() => loadNotices()}
      />
    </div>
  );
};

export default AnnouncementsPage;
