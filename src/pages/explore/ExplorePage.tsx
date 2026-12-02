import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Compass,
  Flame,
  GraduationCap,
  Landmark,
  MapPin,
  Phone,
  Tent,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { VOICE_HANDBOOK_DATA } from '../../data/voiceHandbookData';
import { triggerHaptic } from '../../utils/haptics';
import { Footer } from '../../components/layout/Footer';

type ExploreTab = 'darshan' | 'vision' | 'roadmap' | 'centres';
type DeityModalSelection = 'RADHA_MADHAV' | 'GAURA_NITAI' | 'BOTH' | null;

const GUARDIANS = [
  {
    id: 'sp_prabhupada',
    badge: '1. Founder-Acharya',
    nameEn: 'Srila Prabhupada',
    nameBn: 'শ্রীল প্রভুপাদ',
    roleEn: 'HDG A.C. Bhaktivedanta Swami',
    roleBn: 'HDG A.C. Bhaktivedanta Swami',
    image: '/assets/srila_prabhupada_white.png',
    alt: 'Srila Prabhupada',
  },
  {
    id: 'hh_jayapataka_swami',
    badge: '2. Guru Maharaja',
    nameEn: 'HH Jayapataka Swami',
    nameBn: 'জয়পতাকা স্বামী মহারাজ',
    roleEn: 'ISKCON GBC • Spiritual Master',
    roleBn: 'জিবিসি • আধ্যাত্মিক গুরুদেব',
    image: '/assets/hh_jayapataka_swami.jpg',
    alt: 'HH Jayapataka Swami Gurumaharaja',
  },
  {
    id: 'hh_bhakti_purusottama_swami',
    badge: '3. Spiritual Mentor',
    nameEn: 'HH Bhakti Purusottam Swami',
    nameBn: 'ভক্তিপুরুষোত্তম স্বামী',
    roleEn: 'ISKCON GBC • Mayapur Director',
    roleBn: 'জিবিসি • মায়াপুর ডিরেক্টর',
    image: '/assets/hh_bhaktipurusottam_swami.png',
    alt: 'HH Bhakti Purushottama Swami Maharaj',
  },
  {
    id: 'hg_radheshyam_prabhu',
    badge: '4. VOICE Architect',
    nameEn: 'HG Radheshyam Das',
    nameBn: 'রাধেশ্যাম দাস প্রভু',
    roleEn: 'IIT Bombay • VOICE Founder',
    roleBn: 'আইআইটি বোম্বে • ভয়েস প্রতিষ্ঠাতা',
    image: '/assets/hg_radheshyam_prabhu.png',
    alt: 'HG Radheshyam Das Prabhu',
  },
];

const ROADMAP_YEARS = [
  {
    id: 'year-1',
    headerEn: 'FIRST YEAR • Foundational Awakening',
    headerBn: 'প্রথম বর্ষ • ভিত্তি গঠন (FIRST YEAR)',
    dotColor: 'bg-amber-500',
    headerBadge:
      'from-amber-500/20 via-orange-500/20 to-amber-500/20 border-amber-500/40 text-amber-900 dark:text-amber-300',
    courseCard:
      'from-amber-500/12 via-amber-500/5 to-orange-500/12 dark:from-amber-950/40 dark:via-slate-900/80 dark:to-orange-950/30 border-amber-400/40 dark:border-amber-400/30 hover:border-amber-400/60',
    courseHeaderBorder: 'border-amber-400/30 dark:border-amber-400/20',
    courseTitleColor: 'text-amber-900 dark:text-amber-300',
    courseIconColor: 'text-amber-600 dark:text-amber-400',
    coursePill: 'bg-amber-500/20 text-amber-900 dark:text-amber-300 border-amber-400/30',
    courseItemHover: 'border-amber-400/25 hover:border-amber-400 hover:bg-amber-500/10 dark:hover:bg-amber-500/15',
    courseArrow: 'text-amber-700 dark:text-amber-400',
    courseIcon: BookOpen,
    courses: ['Discover Yourself (DYS)', 'Spiritual Scientist (SS)', 'Positive Thinker (PT)'],
    campCard:
      'from-orange-500/12 via-amber-500/5 to-rose-500/12 dark:from-orange-950/40 dark:via-slate-900/80 dark:to-rose-950/30 border-orange-400/40 dark:border-orange-400/30 hover:border-orange-400/60',
    campHeaderBorder: 'border-orange-400/30 dark:border-orange-400/20',
    campTitleColor: 'text-orange-900 dark:text-orange-300',
    campIconColor: 'text-orange-600 dark:text-orange-400',
    campDot: 'bg-orange-500',
    campPill: 'bg-orange-500/20 text-orange-900 dark:text-orange-300 border-orange-400/30',
    campItemHover: 'border-orange-400/25 hover:border-orange-400 hover:bg-orange-500/10 dark:hover:bg-orange-500/15',
    campArrow: 'text-orange-700 dark:text-orange-400',
    campIcon: Tent,
    camps: ['Sankalpa Camp', 'Sphurti Camp', 'Utsaha Camp', 'Utkarsha Camp'],
  },
  {
    id: 'year-2',
    headerEn: 'SECOND YEAR • Deepening Sadhana & Training',
    headerBn: 'দ্বিতীয় বর্ষ • সাধনা ও গভীরতা (SECOND YEAR)',
    dotColor: 'bg-emerald-500',
    headerBadge:
      'from-emerald-500/20 via-teal-500/20 to-emerald-500/20 border-emerald-500/40 text-emerald-900 dark:text-emerald-300',
    courseCard:
      'from-emerald-500/12 via-teal-500/5 to-emerald-500/12 dark:from-emerald-950/40 dark:via-slate-900/80 dark:to-teal-950/30 border-emerald-400/40 dark:border-emerald-400/30 hover:border-emerald-400/60',
    courseHeaderBorder: 'border-emerald-400/30 dark:border-emerald-400/20',
    courseTitleColor: 'text-emerald-900 dark:text-emerald-300',
    courseIconColor: 'text-emerald-600 dark:text-emerald-400',
    coursePill: 'bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 border-emerald-400/30',
    courseItemHover: 'border-emerald-400/25 hover:border-emerald-400 hover:bg-emerald-500/10 dark:hover:bg-emerald-500/15',
    courseArrow: 'text-emerald-700 dark:text-emerald-400',
    courseIcon: GraduationCap,
    courses: ['Self Manager (SM)', 'Hearing Srila Prabhupada-100 Lectures'],
    campCard:
      'from-teal-500/12 via-cyan-500/5 to-emerald-500/12 dark:from-teal-950/40 dark:via-slate-900/80 dark:to-cyan-950/30 border-teal-400/40 dark:border-teal-400/30 hover:border-teal-400/60',
    campHeaderBorder: 'border-teal-400/30 dark:border-teal-400/20',
    campTitleColor: 'text-teal-900 dark:text-teal-300',
    campIconColor: 'text-teal-600 dark:text-teal-400',
    campDot: 'bg-teal-500',
    campPill: 'bg-teal-500/20 text-teal-900 dark:text-teal-300 border-teal-400/30',
    campItemHover: 'border-teal-400/25 hover:border-teal-400 hover:bg-teal-500/10 dark:hover:bg-teal-500/15',
    campArrow: 'text-teal-700 dark:text-teal-400',
    campIcon: Compass,
    camps: [
      'SRCGD Camp',
      'Nistha Camp',
      'Follow up Training Workshop (FTW)',
      'Facilitator Empowerment Course (FEC)',
      'DYS Preachers Training',
    ],
  },
  {
    id: 'year-3',
    headerEn: 'THIRD YEAR • Leadership & Vaishnava Association',
    headerBn: 'তৃতীয় বর্ষ • নেতৃত্ব ও বৈষ্ণব আশ্রয় (THIRD YEAR)',
    dotColor: 'bg-blue-500',
    headerBadge:
      'from-blue-500/20 via-indigo-500/20 to-blue-500/20 border-blue-500/40 text-blue-900 dark:text-blue-300',
    courseCard:
      'from-blue-500/12 via-sky-500/5 to-indigo-500/12 dark:from-blue-950/40 dark:via-slate-900/80 dark:to-indigo-950/30 border-blue-400/40 dark:border-blue-400/30 hover:border-blue-400/60',
    courseHeaderBorder: 'border-blue-400/30 dark:border-blue-400/20',
    courseTitleColor: 'text-blue-900 dark:text-blue-300',
    courseIconColor: 'text-blue-600 dark:text-blue-400',
    coursePill: 'bg-blue-500/20 text-blue-900 dark:text-blue-300 border-blue-400/30',
    courseItemHover: 'border-blue-400/25 hover:border-blue-400 hover:bg-blue-500/10 dark:hover:bg-blue-500/15',
    courseArrow: 'text-blue-700 dark:text-blue-400',
    courseIcon: BookOpen,
    courses: ['Proactive Leader', 'Hearing Srila Prabhupada & Gurumaharaj 100 Lectures'],
    campCard:
      'from-indigo-500/12 via-violet-500/5 to-blue-500/12 dark:from-indigo-950/40 dark:via-slate-900/80 dark:to-violet-950/30 border-indigo-400/40 dark:border-indigo-400/30 hover:border-indigo-400/60',
    campHeaderBorder: 'border-indigo-400/30 dark:border-indigo-400/20',
    campTitleColor: 'text-indigo-900 dark:text-indigo-300',
    campIconColor: 'text-indigo-600 dark:text-indigo-400',
    campDot: 'bg-indigo-500',
    campPill: 'bg-indigo-500/20 text-indigo-900 dark:text-indigo-300 border-indigo-400/30',
    campItemHover: 'border-indigo-400/25 hover:border-indigo-400 hover:bg-indigo-500/10 dark:hover:bg-indigo-500/15',
    campArrow: 'text-indigo-700 dark:text-indigo-400',
    campIcon: Flame,
    camps: ['Ashraya Camp', 'Gauranga Sabha & Nityananda Sabha Camp'],
  },
  {
    id: 'year-4',
    headerEn: 'FOURTH YEAR • Surrender, Personality & Acharya Dedication',
    headerBn: 'চতুর্থ বর্ষ • পূর্ণ সমর্পণ ও আত্মউন্নয়ন (FOURTH YEAR)',
    dotColor: 'bg-purple-500',
    headerBadge:
      'from-purple-500/20 via-pink-500/20 to-rose-500/20 border-purple-500/40 text-purple-900 dark:text-purple-300',
    courseCard:
      'from-purple-500/12 via-fuchsia-500/5 to-pink-500/12 dark:from-purple-950/40 dark:via-slate-900/80 dark:to-fuchsia-950/30 border-purple-400/40 dark:border-purple-400/30 hover:border-purple-400/60',
    courseHeaderBorder: 'border-purple-400/30 dark:border-purple-400/20',
    courseTitleColor: 'text-purple-900 dark:text-purple-300',
    courseIconColor: 'text-purple-600 dark:text-purple-400',
    coursePill: 'bg-purple-500/20 text-purple-900 dark:text-purple-300 border-purple-400/30',
    courseItemHover: 'border-purple-400/25 hover:border-purple-400 hover:bg-purple-500/10 dark:hover:bg-purple-500/15',
    courseArrow: 'text-purple-700 dark:text-purple-400',
    courseIcon: GraduationCap,
    courses: [
      'Proactive Leader',
      'Personality Development Course',
      'Hearing Srila Prabhupada & Gurumaharaj 100 Lectures',
    ],
    campCard:
      'from-rose-500/12 via-pink-500/5 to-purple-500/12 dark:from-rose-950/40 dark:via-slate-900/80 dark:to-pink-950/30 border-rose-400/40 dark:border-rose-400/30 hover:border-rose-400/60',
    campHeaderBorder: 'border-rose-400/30 dark:border-rose-400/20',
    campTitleColor: 'text-rose-900 dark:text-rose-300',
    campIconColor: 'text-rose-600 dark:text-rose-400',
    campDot: 'bg-rose-500',
    campPill: 'bg-rose-500/20 text-rose-900 dark:text-rose-300 border-rose-400/30',
    campItemHover: 'border-rose-400/25 hover:border-rose-400 hover:bg-rose-500/10 dark:hover:bg-rose-500/15',
    campArrow: 'text-rose-700 dark:text-rose-400',
    campIcon: Tent,
    camps: ['Sharanagati Camp', 'Gauranga Sabha & Nityananda Sabha Camp'],
  },
];

const VALID_TABS: ExploreTab[] = ['darshan', 'vision', 'roadmap', 'centres'];

export const ExplorePage: React.FC = () => {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedDeityModal, setSelectedDeityModal] = useState<DeityModalSelection>(null);
  const [centreQuery, setCentreQuery] = useState('');

  const rawTab = searchParams.get('tab') as ExploreTab | null;
  const activeTab: ExploreTab = rawTab && VALID_TABS.includes(rawTab) ? rawTab : 'darshan';

  useEffect(() => {
    const deityParam = searchParams.get('deity');
    if (deityParam === 'radha_madhav') {
      setSelectedDeityModal('RADHA_MADHAV');
    } else if (deityParam === 'gaura_nitai') {
      setSelectedDeityModal('GAURA_NITAI');
    }
  }, [searchParams]);

  const setActiveTab = (tab: ExploreTab) => {
    triggerHaptic('selection');
    setSearchParams({ tab });
  };

  const tabs: Array<{ id: ExploreTab; labelEn: string; labelBn: string; icon: React.ReactNode }> = [
    {
      id: 'darshan',
      labelEn: 'Darshan & Lineage',
      labelBn: 'দর্শন ও পরম্পরা',
      icon: <BookOpen size={15} />,
    },
    {
      id: 'vision',
      labelEn: 'Pillars & Objectives',
      labelBn: 'স্তম্ভ ও উদ্দেশ্য',
      icon: <Flame size={15} />,
    },
    {
      id: 'roadmap',
      labelEn: '4-Year Roadmap & Matrix',
      labelBn: '৪-বর্ষীয় পাঠ্যক্রম',
      icon: <GraduationCap size={15} />,
    },
    {
      id: 'centres',
      labelEn: 'ISKCON Centres',
      labelBn: 'ইসকন কেন্দ্রসমূহ',
      icon: <Building2 size={15} />,
    },
  ];

  const filteredDivisions = useMemo(() => {
    const q = centreQuery.trim().toLowerCase();
    if (!q) return VOICE_HANDBOOK_DATA.iskconDivisions;

    return VOICE_HANDBOOK_DATA.iskconDivisions
      .map(div => ({
        ...div,
        centers: div.centers.filter(
          c =>
            c.name.toLowerCase().includes(q) ||
            c.address.toLowerCase().includes(q) ||
            c.phones.some(p => p.toLowerCase().includes(q)) ||
            div.divisionNameEn.toLowerCase().includes(q) ||
            div.divisionNameBn.toLowerCase().includes(q),
        ),
      }))
      .filter(div => div.centers.length > 0);
  }, [centreQuery]);

  return (
    <div className="min-h-screen bg-transparent text-slate-900 dark:text-slate-100 font-sans transition-colors duration-300 pb-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Page Header + Segmented Tabs */}
        <div
          style={{
            background: 'var(--advaita-hero-bg)',
            borderColor: 'var(--advaita-hero-border)',
            boxShadow: 'var(--advaita-hero-shadow)',
          }}
          className="rounded-3xl p-5 sm:p-7 border backdrop-blur-xl space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <span
                style={{
                  backgroundColor: 'var(--advaita-badge-bg)',
                  borderColor: 'var(--advaita-nav-border)',
                  color: 'var(--advaita-nav-active-text)',
                }}
                className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[10.5px] font-mono font-extrabold uppercase tracking-widest border"
              >
                <BookOpen size={12} />
                <span>{language === 'bn' ? 'ভয়েস হ্যান্ডবুক ও দর্শন' : 'VOICE Handbook & Darshan'}</span>
              </span>
              <h1
                style={{ color: 'var(--advaita-hero-text)' }}
                className="text-2xl sm:text-3xl font-black tracking-tight font-cinzel"
              >
                {language === 'bn' ? 'এক্সপ্লোর অদ্বৈত ভয়েস' : 'Explore Advaita VOICE'}
              </h1>
              <p style={{ color: 'var(--advaita-hero-text-muted)' }} className="text-xs sm:text-sm">
                {language === 'bn'
                  ? 'নিত্য বিগ্রহ দর্শন, আধ্যাত্মিক পরম্পরা, মৌলিক নীতিমালা, ৪-বর্ষীয় রোডম্যাপ ও কেন্দ্র ডিরেক্টরি।'
                  : 'Daily Deity Darshan, Spiritual Lineage, VOICE Pillars, 4-Year Roadmap & ISKCON Centres.'}
              </p>
            </div>
          </div>

          {/* Tab Bar */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {tabs.map(tab => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  style={
                    isActive
                      ? {
                          background: 'linear-gradient(135deg, var(--advaita-primary), var(--advaita-accent))',
                          boxShadow: '0 6px 20px -4px var(--advaita-glow)',
                        }
                      : undefined
                  }
                  className={`flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all cursor-pointer border ${
                    isActive
                      ? 'text-white border-transparent shadow-md'
                      : 'bg-white/75 dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-700/70 text-slate-700 dark:text-slate-300 hover:border-amber-400/60'
                  }`}
                >
                  {tab.icon}
                  <span className="truncate">{language === 'bn' ? tab.labelBn : tab.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ================= TAB 1: DARSHAN & LINEAGE ================= */}
        {activeTab === 'darshan' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Presiding Deities + Oasis Quote */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Presiding Deities Divine Darshan Card */}
              <div className="lg:col-span-6 flex flex-col">
                <div
                  style={{
                    background: 'var(--advaita-hero-bg)',
                    borderColor: 'var(--advaita-hero-border)',
                  }}
                  className="relative overflow-hidden rounded-3xl p-5 border backdrop-blur-xl space-y-4 shadow-xl h-full flex flex-col justify-between"
                >
                  <div
                    style={{ borderColor: 'var(--advaita-hero-card-border)' }}
                    className="flex items-center justify-between gap-2 border-b pb-3"
                  >
                    <div className="flex items-center gap-2">
                      <Landmark size={17} style={{ color: 'var(--advaita-primary)' }} />
                      <div>
                        <h2
                          style={{ color: 'var(--advaita-nav-active-text)' }}
                          className="text-sm sm:text-base font-black font-serif"
                        >
                          {language === 'bn'
                            ? 'শ্রীশ্রী রাধামাধব ও শ্রীশ্রী গৌর নিতাই নিত্য দর্শন'
                            : 'Presiding Deities Divine Darshan'}
                        </h2>
                        <p style={{ color: 'var(--advaita-hero-text-muted)' }} className="text-[10.5px] font-mono">
                          Radhamadhav Temple &amp; Gour Nitai Ashram, CU
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        triggerHaptic('selection');
                        setSelectedDeityModal('BOTH');
                      }}
                      style={{
                        backgroundColor: 'var(--advaita-badge-bg)',
                        color: 'var(--advaita-nav-active-text)',
                        borderColor: 'var(--advaita-nav-border)',
                      }}
                      className="text-[10px] font-bold px-2.5 py-1 rounded-full border cursor-pointer hover:scale-105 transition-transform"
                    >
                      {language === 'bn' ? 'দর্শন মন্ত্র' : 'Tap for Mantras'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-4 my-auto">
                    <div
                      onClick={() => {
                        triggerHaptic('selection');
                        setSelectedDeityModal('RADHA_MADHAV');
                      }}
                      className="group flex flex-col items-center cursor-pointer active:scale-95 transition-all"
                    >
                      <div
                        style={{
                          boxShadow: '0 0 25px var(--advaita-glow)',
                          background: 'linear-gradient(135deg, var(--advaita-primary), var(--advaita-accent))',
                        }}
                        className="relative w-full aspect-[3/4] rounded-2xl p-1 transition-all duration-300 group-hover:scale-105"
                      >
                        <div className="relative w-full h-full rounded-xl overflow-hidden bg-slate-950 ring-1 ring-white/40">
                          <img
                            src="/assets/sri_sri_radha_madhava.jpg"
                            alt="Sri Sri Radha Madhava"
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                      </div>
                      <div className="mt-2.5 text-center">
                        <h3 style={{ color: 'var(--advaita-nav-active-text)' }} className="text-xs sm:text-sm font-black font-serif">
                          {language === 'bn' ? 'শ্রীশ্রী রাধামাধব' : 'Sri Sri Radha Madhav'}
                        </h3>
                        <p style={{ color: 'var(--advaita-hero-text-muted)' }} className="text-[10px] font-serif italic">
                          {language === 'bn' ? 'নিত্য যুগলকিশোর' : 'Divine Couple'}
                        </p>
                      </div>
                    </div>

                    <div
                      onClick={() => {
                        triggerHaptic('selection');
                        setSelectedDeityModal('GAURA_NITAI');
                      }}
                      className="group flex flex-col items-center cursor-pointer active:scale-95 transition-all"
                    >
                      <div
                        style={{
                          boxShadow: '0 0 25px var(--advaita-glow)',
                          background: 'linear-gradient(135deg, var(--advaita-primary), var(--advaita-accent))',
                        }}
                        className="relative w-full aspect-[3/4] rounded-2xl p-1 transition-all duration-300 group-hover:scale-105"
                      >
                        <div className="relative w-full h-full rounded-xl overflow-hidden bg-slate-950 ring-1 ring-white/40">
                          <img
                            src="/assets/sri_sri_gaura_nitai.jpg"
                            alt="Sri Sri Gaura Nitai"
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                      </div>
                      <div className="mt-2.5 text-center">
                        <h3 style={{ color: 'var(--advaita-nav-active-text)' }} className="text-xs sm:text-sm font-black font-serif">
                          {language === 'bn' ? 'শ্রীশ্রী গৌর নিতাই' : 'Sri Sri Gaura Nitai'}
                        </h3>
                        <p style={{ color: 'var(--advaita-hero-text-muted)' }} className="text-[10px] font-serif italic">
                          {language === 'bn' ? 'পরম করুণ অবতারদ্বয়' : 'Merciful Lords'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div style={{ borderColor: 'var(--advaita-hero-card-border)' }} className="pt-2 text-center border-t">
                    <p
                      style={{ color: 'var(--advaita-nav-active-text)', textShadow: '0 0 12px var(--advaita-glow)' }}
                      className="text-[11px] sm:text-xs font-serif italic"
                    >
                      "হরে কৃষ্ণ হরে কৃষ্ণ কৃষ্ণ কৃষ্ণ হরে হরে • হরে রাম হরে রাম রাম রাম হরে হরে"
                    </p>
                  </div>
                </div>
              </div>

              {/* Srila Prabhupada Oasis Quote & Swami Blessings */}
              <div className="lg:col-span-6 flex flex-col gap-5 justify-between">
                <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg flex flex-col sm:flex-row items-center gap-4 flex-1">
                  <div className="relative shrink-0">
                    <div
                      style={{ borderColor: 'var(--advaita-primary)', boxShadow: '0 0 20px var(--advaita-glow)' }}
                      className="w-20 h-20 rounded-2xl overflow-hidden border-2 shadow-lg"
                    >
                      <img
                        src="/assets/srila_prabhupada.jpg"
                        alt="His Divine Grace A.C. Bhaktivedanta Swami Srila Prabhupada"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <div
                      style={{ background: 'linear-gradient(135deg, var(--advaita-primary), var(--advaita-accent))' }}
                      className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-md text-white text-[8.5px] font-black uppercase whitespace-nowrap shadow-sm"
                    >
                      Founder-Acharya
                    </div>
                  </div>
                  <div className="flex-1 space-y-2 text-center sm:text-left">
                    <div className="text-xs font-black tracking-wide uppercase font-serif text-amber-600 dark:text-amber-400">
                      {language === 'bn'
                        ? 'শ্রীল প্রভুপাদ বাণী ও আদর্শ'
                        : 'His Divine Grace A.C. Bhaktivedanta Swami Prabhupada'}
                    </div>
                    <p className="italic text-xs sm:text-sm leading-relaxed font-serif text-slate-700 dark:text-slate-200">
                      "{language === 'bn' ? VOICE_HANDBOOK_DATA.oasisQuoteBn : VOICE_HANDBOOK_DATA.oasisQuoteEn}"
                    </p>
                    <div className="text-center sm:text-right text-[11px] font-bold font-mono text-amber-600 dark:text-amber-400">
                      — {language === 'bn' ? VOICE_HANDBOOK_DATA.oasisSourceBn : VOICE_HANDBOOK_DATA.oasisSourceEn}
                    </div>
                  </div>
                </div>

                {/* Invocations & Blessings */}
                <div className="rounded-3xl p-5 sm:p-6 bg-gradient-to-r from-amber-500/10 via-amber-600/5 to-transparent border border-amber-500/30 space-y-2 shadow-sm">
                  <span className="text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 font-mono">
                    Invocations &amp; Blessings
                  </span>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 italic leading-relaxed font-serif">
                    "{language === 'bn' ? VOICE_HANDBOOK_DATA.swamiBlessingBn : VOICE_HANDBOOK_DATA.swamiBlessingEn}"
                  </p>
                  <p className="text-xs font-bold text-amber-700 dark:text-amber-400 font-mono">
                    — {language === 'bn' ? VOICE_HANDBOOK_DATA.swamiTitleBn : VOICE_HANDBOOK_DATA.swamiTitleEn}
                  </p>
                </div>
              </div>
            </div>

            {/* 4 Spiritual Guardians & Pillars */}
            <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 shadow-lg">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <Users size={16} className="text-amber-500" />
                  <h2 className="text-sm sm:text-base font-black tracking-wide uppercase font-serif text-slate-900 dark:text-white">
                    {language === 'bn'
                      ? 'আমাদের পরম আধ্যাত্মিক অভিভাবক ও পথপ্রদর্শক'
                      : 'Spiritual Guardians & Lineage of VOICE'}
                  </h2>
                </div>
                <Link
                  to="/profiles?tab=lineage"
                  onClick={() => triggerHaptic('selection')}
                  style={{ background: 'linear-gradient(135deg, var(--advaita-primary), var(--advaita-accent))' }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-white text-xs font-black uppercase tracking-wider shadow-md hover:scale-105 transition-transform"
                >
                  <span>{language === 'bn' ? 'বিস্তারিত জানুন' : 'Know More'}</span>
                  <ArrowRight size={13} />
                </Link>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {GUARDIANS.map(g => (
                  <button
                    key={g.id}
                    onClick={() => {
                      triggerHaptic('selection');
                      navigate(`/profiles?tab=lineage&person=${g.id}`);
                    }}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 hover:border-amber-400 shadow-xs hover:shadow-md flex flex-col items-center text-center space-y-2 group transition-all duration-200 cursor-pointer hover:-translate-y-1"
                  >
                    <div className="relative">
                      <div
                        style={{ borderColor: 'var(--advaita-primary)', boxShadow: '0 0 15px var(--advaita-glow)' }}
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 shadow-md group-hover:scale-105 transition-transform"
                      >
                        <img src={g.image} alt={g.alt} className="w-full h-full object-cover object-top" />
                      </div>
                      <span
                        style={{ background: 'linear-gradient(135deg, var(--advaita-primary), var(--advaita-accent))' }}
                        className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-white text-[8px] font-black uppercase whitespace-nowrap shadow-xs"
                      >
                        {g.badge}
                      </span>
                    </div>
                    <div className="w-full">
                      <h4 className="text-xs sm:text-sm font-black leading-tight font-serif mt-1 text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400">
                        {language === 'bn' ? g.nameBn : g.nameEn}
                      </h4>
                      <p className="text-[10px] font-medium truncate mt-0.5 text-slate-500 dark:text-slate-400">
                        {language === 'bn' ? g.roleBn : g.roleEn}
                      </p>
                      <span className="inline-block mt-1.5 text-[10px] font-bold text-amber-600 dark:text-amber-400 group-hover:underline">
                        {language === 'bn' ? 'বিস্তারিত জানুন →' : 'Know More →'}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 2: PILLARS & OBJECTIVES ================= */}
        {activeTab === 'vision' && (
          <div className="rounded-[32px] p-6 sm:p-8 lg:p-10 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xl space-y-8 relative overflow-hidden animate-in fade-in duration-200">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800/80">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-amber-500/10 to-indigo-500/10 text-amber-700 dark:text-amber-300 text-xs font-black uppercase tracking-wider border border-amber-400/20">
                  <Compass size={13} className="text-amber-500" />
                  <span>{language === 'bn' ? 'মৌলিক নীতিমালা ও লক্ষ্য' : 'Foundational Framework'}</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                  {language === 'bn'
                    ? 'ভয়েসের ৬টি স্তম্ভ ও ৮টি মূল উদ্দেশ্য'
                    : 'The 6 Pillars & 8 Core Objectives of VOICE'}
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-serif italic max-w-md">
                "
                {language === 'bn'
                  ? 'চরিত্র গঠন, আধ্যাত্মিক একাগ্রতা ও আত্মউন্নয়নের সার্বিক পরিকল্পনা।'
                  : 'A systematic spiritual framework for youth character, competence and love of God.'}
                "
              </p>
            </div>

            {/* 6 Pillars */}
            <div className="space-y-3">
              <span className="text-xs font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 font-mono">
                {language === 'bn' ? 'ভয়েসের ৬টি স্তম্ভ (The 6 Pillars):' : 'The 6 Core Pillars:'}
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                {VOICE_HANDBOOK_DATA.sixPillars.map((p, i) => {
                  const pillarThemes = [
                    { icon: Flame, color: 'text-amber-500 bg-amber-500/10 border-amber-500/20' },
                    { icon: Compass, color: 'text-rose-500 bg-rose-500/10 border-rose-500/20' },
                    { icon: Users, color: 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20' },
                    { icon: Zap, color: 'text-purple-500 bg-purple-500/10 border-purple-500/20' },
                    { icon: GraduationCap, color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20' },
                    { icon: BookOpen, color: 'text-cyan-500 bg-cyan-500/10 border-cyan-500/20' },
                  ];
                  const theme = pillarThemes[i % pillarThemes.length];
                  const Icon = theme.icon;

                  return (
                    <div
                      key={i}
                      className="group p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/50 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/70 hover:border-amber-400/40 shadow-xs hover:shadow-lg transition-all duration-200 hover:-translate-y-1 flex flex-col justify-between"
                    >
                      <div className="space-y-2.5">
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center border ${theme.color}`}>
                          <Icon size={16} />
                        </div>
                        <div>
                          <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-tight">
                            {language === 'bn' ? p.titleBn : p.titleEn}
                          </h4>
                          <p className="text-[10.5px] sm:text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                            {language === 'bn' ? p.descBn : p.descEn}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 8 Objectives */}
            <div className="space-y-3 pt-2">
              <span className="text-xs font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 font-mono">
                {language === 'bn' ? '৮টি মূল উদ্দেশ্য (8 Objectives):' : '8 Core Mission Objectives:'}
              </span>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
                {VOICE_HANDBOOK_DATA.objectives.map(obj => (
                  <div
                    key={obj.number}
                    className="group p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/60 hover:border-indigo-400/40 shadow-xs hover:shadow-lg transition-all duration-200 flex items-start gap-3.5"
                  >
                    <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-indigo-600 to-amber-600 text-white font-mono text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                      {obj.number.toString().padStart(2, '0')}
                    </span>
                    <div className="space-y-1 min-w-0 flex-1">
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-snug">
                        {language === 'bn' ? obj.titleBn : obj.titleEn}
                      </h4>
                      <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {language === 'bn' ? obj.descBn : obj.descEn}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 3: 4-YEAR ROADMAP & ADVANCEMENT MATRIX ================= */}
        {activeTab === 'roadmap' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* 4-Year Roadmap */}
            <div
              style={{
                background: 'var(--advaita-hero-bg)',
                borderColor: 'var(--advaita-hero-border)',
                boxShadow: 'var(--advaita-hero-shadow)',
              }}
              className="rounded-[32px] p-6 sm:p-8 lg:p-10 text-[var(--advaita-hero-text)] shadow-2xl space-y-7 border backdrop-blur-xl"
            >
              <div className="text-center space-y-2 max-w-2xl mx-auto">
                <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-500/15 via-rose-500/15 to-indigo-500/15 border border-amber-400/40 text-amber-900 dark:text-amber-300 text-xs font-mono font-black uppercase tracking-widest">
                  <GraduationCap size={13} className="text-amber-500" />
                  <span>VOICE Syllabus</span>
                </span>
                <h2 className="text-xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight font-cinzel">
                  {language === 'bn'
                    ? '৪-বর্ষীয় ভয়েস সিলেবাস ও কোর্স-ক্যাম্প কাঠামো'
                    : '4-Year VOICE Academic & Camp Progression Roadmap'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-amber-200/90 font-serif italic">
                  "Introducing Krishna Consciousness to youths by one time seminars on Art of Mind Control, Power of Habit, Stress Management etc."
                </p>
              </div>

              <div className="space-y-6">
                {ROADMAP_YEARS.map(yr => {
                  const CourseIcon = yr.courseIcon;
                  const CampIcon = yr.campIcon;
                  return (
                    <div key={yr.id} className="space-y-3">
                      <div className="text-center">
                        <span
                          className={`inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest font-mono px-4 py-1.5 rounded-full bg-gradient-to-r border shadow-xs ${yr.headerBadge}`}
                        >
                          <span className={`w-2 h-2 rounded-full ${yr.dotColor}`} />
                          <span>{language === 'bn' ? yr.headerBn : yr.headerEn}</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className={`p-5 rounded-2xl bg-gradient-to-br border shadow-md space-y-3 ${yr.courseCard}`}>
                          <div className={`flex items-center justify-between pb-2.5 border-b ${yr.courseHeaderBorder}`}>
                            <span className={`inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider font-mono ${yr.courseTitleColor}`}>
                              <CourseIcon size={14} className={yr.courseIconColor} />
                              <span>{language === 'bn' ? 'কোর্স (COURSES)' : 'COURSES'}</span>
                            </span>
                            <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border font-mono ${yr.coursePill}`}>
                              {yr.courses.length} Modules
                            </span>
                          </div>
                          <ul className="space-y-2 text-xs font-medium">
                            {yr.courses.map(course => (
                              <li
                                key={course}
                                onClick={() => navigate('/syllabus')}
                                className={`p-2.5 rounded-xl bg-white/80 dark:bg-white/5 border dark:border-white/10 transition-all flex items-center justify-between text-slate-800 dark:text-slate-100 cursor-pointer ${yr.courseItemHover}`}
                              >
                                <div className="flex items-center gap-2.5">
                                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${yr.dotColor}`} />
                                  <span className="font-bold">{course}</span>
                                </div>
                                <span className={`text-[10px] font-mono font-bold ${yr.courseArrow}`}>→</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className={`p-5 rounded-2xl bg-gradient-to-br border shadow-md space-y-3 ${yr.campCard}`}>
                          <div className={`flex items-center justify-between pb-2.5 border-b ${yr.campHeaderBorder}`}>
                            <span className={`inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider font-mono ${yr.campTitleColor}`}>
                              <CampIcon size={14} className={yr.campIconColor} />
                              <span>{language === 'bn' ? 'ক্যাম্প (CAMPS)' : 'CAMPS'}</span>
                            </span>
                            <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border font-mono ${yr.campPill}`}>
                              {yr.camps.length} Retreats
                            </span>
                          </div>
                          <ul className="space-y-2 text-xs font-medium">
                            {yr.camps.map(camp => (
                              <li
                                key={camp}
                                onClick={() => navigate('/camps')}
                                className={`p-2.5 rounded-xl bg-white/80 dark:bg-white/5 border dark:border-white/10 transition-all flex items-center justify-between text-slate-800 dark:text-slate-100 cursor-pointer ${yr.campItemHover}`}
                              >
                                <div className="flex items-center gap-2.5">
                                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${yr.campDot}`} />
                                  <span className="font-bold">{camp}</span>
                                </div>
                                <span className={`text-[10px] font-mono font-bold ${yr.campArrow}`}>→</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-3 border-t border-amber-500/20 dark:border-white/10">
                <button
                  onClick={() => {
                    triggerHaptic('selection');
                    navigate('/syllabus');
                  }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 text-white text-xs font-black uppercase tracking-wider shadow-md hover:shadow-lg cursor-pointer"
                >
                  <BookOpen size={14} />
                  <span>{language === 'bn' ? 'সম্পূর্ণ সিলেবাস দেখুন' : 'Explore Full Interactive Syllabus'}</span>
                  <ArrowRight size={13} />
                </button>
                <button
                  onClick={() => {
                    triggerHaptic('selection');
                    navigate('/camps');
                  }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-black uppercase tracking-wider shadow-md hover:shadow-lg cursor-pointer"
                >
                  <Tent size={14} />
                  <span>{language === 'bn' ? 'ক্যাম্প ডিরেক্টরি দেখুন' : 'Explore Camp Directory & Modules'}</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>

            {/* Devotee's Advancement Matrix */}
            <div className="rounded-[32px] p-6 sm:p-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-6">
              <div className="text-center space-y-1 max-w-2xl mx-auto">
                <span className="inline-block px-3.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 text-xs font-mono font-bold uppercase tracking-wider border border-rose-200 dark:border-rose-900">
                  Spiritual Evolution Matrix
                </span>
                <h3 className="text-xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                  {language === 'bn' ? 'ভক্তের উন্নতির পাঠ্যক্রম' : "Devotee's Advancement Curriculum Matrix"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {language === 'bn'
                    ? 'শুরু থেকে ৭+ বছর পর্যন্ত আধ্যাত্মিক শাস্ত্রজ্ঞান, আচার্য নিষ্ঠা, বৈষ্ণব সদাচার ও সেবার পর্যায়ক্রমিক সারণি'
                    : 'Chronological matrix from initiation to 7+ years of spiritual study, Acharya dedication and devotional service.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {VOICE_HANDBOOK_DATA.devoteeAdvancementMatrix.map((stage, idx) => (
                  <div
                    key={idx}
                    className={`rounded-2xl border-2 ${stage.borderColor} bg-gradient-to-b ${stage.color} overflow-hidden shadow-sm flex flex-col`}
                  >
                    <div className={`p-3 text-center font-black text-xs sm:text-sm tracking-wide shadow-xs ${stage.headerBg}`}>
                      {language === 'bn' ? stage.stageBn : stage.stageEn}
                    </div>
                    <div className="p-3 space-y-2">
                      {stage.items.map((item, iIdx) => (
                        <div
                          key={iIdx}
                          className="p-2.5 rounded-xl bg-white/90 dark:bg-slate-800/90 border border-slate-200/60 dark:border-slate-700/60 text-xs text-slate-800 dark:text-slate-200 font-semibold leading-snug flex items-start gap-2"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0 mt-1.5" />
                          <span>{language === 'bn' ? item.bn : item.en}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-3 flex-wrap text-xs font-mono font-black text-slate-700 dark:text-slate-300">
                <span className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  🎓 BHAKTISASTRI
                </span>
                <span className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  📜 TTC1
                </span>
                <span className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  📜 TTC2
                </span>
                <span className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  🏛️ BSTTC
                </span>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 4: ISKCON BANGLADESH CENTRES ================= */}
        {activeTab === 'centres' && (
          <div className="rounded-3xl p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-5 animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <Landmark size={20} className="text-indigo-600 dark:text-amber-400" />
                <div>
                  <h2 className="text-sm sm:text-lg font-black text-slate-900 dark:text-white">
                    {language === 'bn'
                      ? 'বাংলাদেশে ইসকন কেন্দ্রসমূহের তালিকা (ফোন ও ঠিকানা)'
                      : 'ISKCON Centres in Bangladesh Directory'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {language === 'bn'
                      ? 'বিভাগ অনুযায়ী ইসকন মন্দির ও কেন্দ্রের ঠিকানা ও যোগাযোগ'
                      : 'Addresses & contact numbers across divisions'}
                  </p>
                </div>
              </div>
              <input
                type="text"
                value={centreQuery}
                onChange={e => setCentreQuery(e.target.value)}
                placeholder={language === 'bn' ? 'শহর বা কেন্দ্র খুঁজুন...' : 'Filter city or centre...'}
                className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-amber-400 sm:w-64"
              />
            </div>

            <div className="space-y-5">
              {filteredDivisions.length === 0 ? (
                <p className="text-center text-xs text-slate-500 py-8">
                  {language === 'bn' ? 'কোনো কেন্দ্র পাওয়া যায়নি।' : 'No matching ISKCON centres found.'}
                </p>
              ) : (
                filteredDivisions.map((div, dIdx) => (
                  <div key={dIdx} className="space-y-2.5">
                    <h4 className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-amber-400 font-mono">
                      {language === 'bn' ? div.divisionNameBn : div.divisionNameEn}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      {div.centers.map((c, cIdx) => (
                        <div
                          key={cIdx}
                          className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5 hover:border-amber-400/40 transition-all"
                        >
                          <div className="font-bold text-slate-900 dark:text-white">{c.name}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                            <MapPin size={12} className="text-rose-500 shrink-0" />
                            <span>{c.address}</span>
                          </div>
                          <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 font-semibold">
                            <Phone size={11} />
                            <span>{c.phones.join(', ')}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* ================= PRESIDING DEITIES HIGH-RES DARSHAN MODAL ================= */}
      {selectedDeityModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md overflow-y-auto">
          <div className="relative w-full max-w-4xl rounded-[32px] bg-slate-950 border border-amber-500/50 shadow-2xl overflow-hidden my-8 text-white">
            <button
              onClick={() => setSelectedDeityModal(null)}
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center transition-all cursor-pointer z-20"
            >
              <X size={18} />
            </button>

            <div className="p-6 bg-gradient-to-r from-amber-950 via-slate-900 to-purple-950 border-b border-amber-500/30 text-center space-y-1">
              <span className="inline-block px-3 py-1 rounded-full bg-amber-500 text-slate-950 font-black text-xs font-mono uppercase tracking-wider">
                {language === 'bn' ? 'শ্রীবিগ্রহ নিত্য দর্শন' : 'Daily Deity Darshan'}
              </span>
              <h2 className="text-xl sm:text-2xl font-black font-serif text-amber-200">
                {selectedDeityModal === 'RADHA_MADHAV'
                  ? language === 'bn'
                    ? 'শ্রীশ্রী রাধামাধব জিউ'
                    : 'Sri Sri Radha Madhava'
                  : selectedDeityModal === 'GAURA_NITAI'
                    ? language === 'bn'
                      ? 'শ্রীশ্রী গৌর নিতাই জিউ'
                      : 'Sri Sri Gaura Nitai'
                    : language === 'bn'
                      ? 'শ্রীশ্রী রাধামাধব ও শ্রীশ্রী গৌর নিতাই জিউ'
                      : 'Sri Sri Radha Madhava & Sri Sri Gaura Nitai'}
              </h2>
              <p className="text-xs text-amber-300/80 font-mono">
                Radhamadhav Temple &amp; Gour Nitai Ashram • Advaita VOICE, CU
              </p>
            </div>

            <div className="p-6 max-h-[65vh] overflow-y-auto space-y-6">
              {(selectedDeityModal === 'RADHA_MADHAV' || selectedDeityModal === 'BOTH') && (
                <div className="space-y-4">
                  <div className="max-w-xl mx-auto rounded-3xl overflow-hidden border-2 border-amber-400/80 shadow-2xl bg-slate-900">
                    <img
                      src="/assets/sri_sri_radha_madhava.jpg"
                      alt="Sri Sri Radha Madhava"
                      className="w-full h-auto object-cover max-h-[420px] mx-auto"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-center space-y-1">
                      <span className="text-[10.5px] uppercase font-mono font-bold text-amber-400">
                        {language === 'bn' ? 'শ্রীকৃষ্ণ প্রণাম মন্ত্র' : 'Sri Krishna Pranama Mantra'}
                      </span>
                      <p className="text-xs sm:text-sm font-serif italic text-amber-200 leading-relaxed">
                        "হে কৃষ্ণ করুণাসিন্ধো দীনবন্ধো জগৎপতে ।<br />
                        গোপেশ গোপিকাকান্ত রাধাকান্ত নমোঽস্তু তে ॥"
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-center space-y-1">
                      <span className="text-[10.5px] uppercase font-mono font-bold text-amber-400">
                        {language === 'bn' ? 'শ্রীমতী রাধারাণী প্রণাম মন্ত্র' : 'Srimati Radharani Pranama Mantra'}
                      </span>
                      <p className="text-xs sm:text-sm font-serif italic text-amber-200 leading-relaxed">
                        "তপ্তকাঞ্চনগৌরাঙ্গি রাধে বৃন্দাবনেশ্বরী ।<br />
                        বৃষভানুসুতে দেবি প্রণমামি হরিপ্রিয়ে ॥"
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {(selectedDeityModal === 'GAURA_NITAI' || selectedDeityModal === 'BOTH') && (
                <div className="space-y-4">
                  <div className="max-w-xl mx-auto rounded-3xl overflow-hidden border-2 border-amber-400/80 shadow-2xl bg-slate-900">
                    <img
                      src="/assets/sri_sri_gaura_nitai.jpg"
                      alt="Sri Sri Gaura Nitai"
                      className="w-full h-auto object-cover max-h-[420px] mx-auto"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-4 rounded-2xl bg-orange-500/10 border border-orange-500/20 text-center space-y-1">
                      <span className="text-[10.5px] uppercase font-mono font-bold text-orange-400">
                        {language === 'bn' ? 'শ্রীগৌরাঙ্গ মহাপ্রভু প্রণাম মন্ত্র' : 'Sri Gauranga Mahaprabhu Pranama Mantra'}
                      </span>
                      <p className="text-xs sm:text-sm font-serif italic text-amber-200 leading-relaxed">
                        "নমো মহাবদান্যায় কৃষ্ণপ্রেমপ্রদায় তে ।<br />
                        কৃষ্ণায় কৃষ্ণচৈতন্যনাম্নে গৌরত্বিষে নমঃ ॥"
                      </p>
                    </div>
                    <div className="p-4 rounded-2xl bg-orange-500/10 border border-orange-500/20 text-center space-y-1">
                      <span className="text-[10.5px] uppercase font-mono font-bold text-orange-400">
                        {language === 'bn' ? 'শ্রীশ্রীনিত্যানন্দ প্রভু প্রণাম মন্ত্র' : 'Sri Nityananda Prabhu Pranama Mantra'}
                      </span>
                      <p className="text-xs sm:text-sm font-serif italic text-amber-200 leading-relaxed">
                        "নিত্যানন্দ নমস্তুভ্যং প্রেমানন্দ-প্রদায়িনে ।<br />
                        কলৌ কল্মষনাশায় জাহ্নবাপতয়ে নমঃ ॥"
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-indigo-500/15 border border-amber-400/30 text-center space-y-1.5">
                <span className="text-[10px] uppercase font-mono font-black text-amber-400 tracking-wider">
                  The Maha-Mantra for Kali-Yuga
                </span>
                <p className="text-sm sm:text-base font-black text-white font-serif leading-relaxed">
                  হরে কৃষ্ণ হরে কৃষ্ণ কৃষ্ণ কৃষ্ণ হরে হরে ।<br />
                  হরে রাম হরে রাম রাম রাম হরে হরে ॥
                </p>
              </div>
            </div>

            <div className="p-4 bg-black/70 border-t border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-400 font-mono">Advaita VOICE • Presiding Deities</span>
              <button
                onClick={() => setSelectedDeityModal(null)}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-black text-xs cursor-pointer"
              >
                {language === 'bn' ? 'জয় শ্রীল প্রভুপাদ (Close)' : 'Jay Srila Prabhupada'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
};

export default ExplorePage;
