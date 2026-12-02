import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, Copy, HeartPulse, Mail, MapPin, Phone } from 'lucide-react';
import toast from 'react-hot-toast';
import { useLanguage } from '../../context/LanguageContext';
import { VOICE_HANDBOOK_DATA } from '../../data/voiceHandbookData';

export interface VaishnavaQuote {
  id: string;
  quoteEn: string;
  quoteBn: string;
  authorEn: string;
  authorBn: string;
  sourceEn?: string;
  sourceBn?: string;
}

const VAISHNAVA_QUOTES: VaishnavaQuote[] = [
  {
    id: 'q1',
    quoteEn:
      '“Advancement happens not merely by our own sadhana, but when Guru and Vaishnavas are pleased seeing our sincere sadhana.”',
    quoteBn:
      '“আমাদের সাধনা দিয়ে আমাদের উন্নতি হয় না, যখন সেই সাধনা দেখে গুরু-বৈষ্ণব সন্তুষ্ট হন তখনই আমাদের উন্নতি হয়।”',
    authorEn: 'HH Jayapataka Swami',
    authorBn: 'শ্রীল জয়পতাকা স্বামী',
    sourceEn: 'Nectar of Sadhana',
    sourceBn: 'সাধনামৃত',
  },
  {
    id: 'q2',
    quoteEn: '“Books are the basis, Preaching is the essence, Utility is the principle, and Purity is the force.”',
    quoteBn: '“গ্রন্থসমূহ হলো ভিত্তি, প্রচার হলো সারবস্তু, উপযোগিতাই মূলনীতি এবং শুদ্ধতাই হলো পরম শক্তি।”',
    authorEn: 'Srila Prabhupada',
    authorBn: 'শ্রীল অভয়চরণারবিন্দ ভক্তিবেদান্ত স্বামী প্রভুপাদ',
    sourceEn: 'Foundational Principles of ISKCON',
    sourceBn: 'ইসকনের মূল চার স্তম্ভ',
  },
  {
    id: 'q3',
    quoteEn:
      '“One should chant the holy name of the Lord in a humble state of mind, thinking oneself lower than the straw in the street; one should be more tolerant than a tree, devoid of all sense of false prestige, and should be ready to offer all respect to others.”',
    quoteBn: '“তৃণাদপি সুনীচেন তরোরিব সহিষ্ণুনা। অমানিনা মানদেন কীর্তনীয়ঃ সদা হরিঃ॥”',
    authorEn: 'Sri Chaitanya Mahaprabhu',
    authorBn: 'শ্রীচৈতন্য মহাপ্রভু',
    sourceEn: 'Sri Shikshashtakam (Verse 3)',
    sourceBn: 'শ্রীশিক্ষাষ্টকম্ (৩য় শ্লোক)',
  },
  {
    id: 'q4',
    quoteEn:
      '“Chant 16 rounds attentively every day, follow the four regulative principles strictly, and your life is guaranteed to become sublime.”',
    quoteBn:
      '“প্রতিদিন মনোযোগ দিয়ে ১৬ মালা জপ করুন, চারটি বিধিনিষেধ নিষ্ঠার সাথে পালন করুন এবং আপনার জীবন পূর্ণরূপে সার্থক হবে।”',
    authorEn: 'Srila Prabhupada',
    authorBn: 'শ্রীল প্রভুপাদ',
    sourceEn: 'Letter to Devotees (1972)',
    sourceBn: 'ভক্তদের উদ্দেশ্যে নির্দেশ',
  },
  {
    id: 'q5',
    quoteEn:
      '“To serve the mission of Srila Prabhupada together in harmony, with love and trust, is the highest satisfaction of the spiritual master.”',
    quoteBn:
      '“প্রেম ও বিশ্বাসের সাথে ঐক্যবদ্ধভাবে শ্রীল প্রভুপাদের মিশন সেবা করাই গুরুদেব ও কৃষ্ণের সর্বোচ্চ সন্তুষ্টি।”',
    authorEn: 'HH Bhakti Charu Swami',
    authorBn: 'শ্রীল ভক্তিচারু স্বামী',
    sourceEn: 'Unity in Diversity',
    sourceBn: 'সেবা ও সহযোগিতা',
  },
  {
    id: 'q6',
    quoteEn:
      '“True humility means not thinking less of yourself, but thinking of yourself less, and keeping Krishna in the center.”',
    quoteBn:
      '“প্রকৃত বিনম্রতা মানে নিজেকে ছোট ভাবা নয়, বরং নিজের অহংকারকে দূরে রেখে কৃষ্ণকে জীবনের কেন্দ্রে রাখা।”',
    authorEn: 'HH Radhanath Swami',
    authorBn: 'শ্রীল রাধানাথ স্বামী',
    sourceEn: 'The Journey Home',
    sourceBn: 'ভক্তির অমীয় বাণী',
  },
  {
    id: 'q7',
    quoteEn:
      "“The highest seva is to dedicate one's intellect, energy, and youth in spreading the message of Sri Chaitanya Mahaprabhu.”",
    quoteBn:
      '“শ্রীচৈতন্য মহাপ্রভুর বাণী প্রচারের কাজে নিজের মেধা, যৌবন ও কর্মশক্তি উৎসর্গ করাই মানবজীবনের পরম সৌভাগ্য।”',
    authorEn: 'Srila Bhaktisiddhanta Sarasvati Thakura',
    authorBn: 'শ্রীল ভক্তিসিদ্ধান্ত সরস্বতী ঠাকুর প্রভুপাদ',
    sourceEn: 'Upadeshavali',
    sourceBn: 'উপদেশাবলী',
  },
];

export const Footer: React.FC = () => {
  const { language } = useLanguage();
  const [currentQuoteIndex, setCurrentQuoteIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const isBn = language === 'bn';

  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setCurrentQuoteIndex(prev => (prev + 1) % VAISHNAVA_QUOTES.length);
    }, 10000);
    return () => clearInterval(timer);
  }, [isPaused]);

  const handleNext = () => {
    setCurrentQuoteIndex(prev => (prev + 1) % VAISHNAVA_QUOTES.length);
  };

  const handlePrev = () => {
    setCurrentQuoteIndex(prev => (prev - 1 + VAISHNAVA_QUOTES.length) % VAISHNAVA_QUOTES.length);
  };

  const currentQuote = VAISHNAVA_QUOTES[currentQuoteIndex];

  const handleCopyQuote = () => {
    const textToCopy = `${isBn ? currentQuote.quoteBn : currentQuote.quoteEn}\n— ${
      isBn ? currentQuote.authorBn : currentQuote.authorEn
    }`;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    toast.success(isBn ? 'বাণী কপি করা হয়েছে!' : 'Quote copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <footer className="mt-10 border-t border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-950/90 backdrop-blur-md transition-colors duration-300 font-sans">
      {/* 1. Clean Quote Strip */}
      <div
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        className="border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/50 py-3.5 px-4 sm:px-6"
      >
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-4">
          <button
            onClick={handlePrev}
            className="hidden sm:flex p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
            title="Previous Quote"
            aria-label="Previous Quote"
          >
            <ChevronLeft size={15} />
          </button>

          <div className="text-center space-y-1 flex-1 min-w-0">
            <p className="text-xs sm:text-sm font-serif italic text-slate-800 dark:text-slate-200 leading-relaxed max-w-3xl mx-auto">
              {isBn ? currentQuote.quoteBn : currentQuote.quoteEn}
            </p>
            <div className="flex items-center justify-center gap-1.5 flex-wrap text-[11px]">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                — {isBn ? currentQuote.authorBn : currentQuote.authorEn}
              </span>
              {currentQuote.sourceEn && (
                <span className="text-slate-400 dark:text-slate-500">
                  ({isBn ? currentQuote.sourceBn : currentQuote.sourceEn})
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handlePrev}
              className="flex sm:hidden p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
              title="Previous Quote"
              aria-label="Previous Quote"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              onClick={handleCopyQuote}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition-colors cursor-pointer"
              title="Copy Quote"
            >
              {copied ? <Check size={12} className="text-emerald-600 dark:text-emerald-400" /> : <Copy size={12} />}
              <span>{copied ? (isBn ? 'কপি হয়েছে' : 'Copied') : isBn ? 'কপি' : 'Copy'}</span>
            </button>
            <button
              onClick={handleNext}
              className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
              title="Next Quote"
              aria-label="Next Quote"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* 2. Minimal Dedication & Contacts */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-[68px] md:pb-5 space-y-4">
        {/* Respectful Pranama & Dedication */}
        <div className="rounded-xl p-3.5 sm:p-4 bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row items-center gap-4 sm:gap-5 text-center sm:text-left">
          <div className="w-full sm:w-72 md:w-80 shrink-0 rounded-xl p-1.5 bg-gradient-to-br from-amber-300/75 via-amber-50 to-amber-400/70 dark:from-amber-500/40 dark:via-slate-800 dark:to-amber-600/40 border border-amber-400/60 dark:border-amber-500/40 shadow-md">
            <div className="rounded-lg overflow-hidden aspect-[16/10] bg-amber-50 dark:bg-slate-900">
              <img
                src="/assets/prabhupada_morning_walk.jpg"
                alt="His Divine Grace A. C. Bhaktivedanta Swami Prabhupada"
                loading="lazy"
                className="w-full h-full object-cover object-top block"
              />
            </div>
          </div>
          <div className="space-y-1.5 flex-1 min-w-0">
            <p className="font-serif italic text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {isBn ? (
                <>
                  “নম ওঁ বিষ্ণুপাদায় কৃষ্ণপ্রেষ্ঠায় ভূতলে। শ্রীমতে ভক্তিবেদান্ত স্বামিন্নিতি নামিনে॥<br />
                  নমস্তে সারস্বতে দেবে গৌরবাণীপ্রচারিণে। নির্বিশেষশূন্যবাদীপাশ্চাত্যদেশতারিণে॥”
                </>
              ) : (
                <>
                  “nama oṁ viṣṇu-pādāya kṛṣṇa-preṣṭhāya bhū-tale, śrīmate bhaktivedānta-svāminn iti nāmine<br />
                  namas te sārasvate deve gaura-vāṇī-pracāriṇe, nirviśeṣa-śūnyavādī-pāścātya-deśa-tāriṇe”
                </>
              )}
            </p>
            <p className="text-[11.5px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100">
              {isBn
                ? 'ইসকন প্রতিষ্ঠাতা-আচার্য শ্রীল এ. সি. ভক্তিবেদান্ত স্বামী প্রভুপাদের শ্রীচরণকমলে সশ্রদ্ধ নিবেদন'
                : 'Dedicated to His Divine Grace A. C. Bhaktivedanta Swami Prabhupada, Founder-Ācārya of ISKCON'}
            </p>
          </div>
        </div>

        {/* Clean Two-Part Info Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 pt-1 text-xs">
          <div className="space-y-0.5">
            <div className="font-bold text-slate-900 dark:text-white tracking-tight">
              ADVAITA VOICE • University of Chittagong
            </div>
            <div className="flex items-start gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <MapPin size={12} className="shrink-0 mt-0.5" />
              <span>Radhamadhav Mandir &amp; Gour Nitai Ashram, CU • ISKCON Nandankanan</span>
            </div>
          </div>

          <div className="space-y-2 md:text-right">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {isBn ? 'তত্ত্বাবধায়ক:' : 'Caretaker:'}{' '}
              <strong className="text-slate-800 dark:text-slate-200">HG Rasvihari Das</strong>
            </div>
            <div className="grid grid-cols-3 gap-1.5 sm:flex sm:items-center sm:justify-end">
              <a
                href="tel:01845812889"
                className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700 transition-colors whitespace-nowrap"
              >
                <Phone size={11} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>01845-812889</span>
              </a>
              <a
                href="mailto:Pandit.Gadadhar.JPS@pamho.net"
                className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700 transition-colors whitespace-nowrap"
              >
                <Mail size={11} className="text-sky-600 dark:text-sky-400 shrink-0" />
                <span>Email Desk</span>
              </a>
              <Link
                to="/profiles"
                className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700 transition-colors whitespace-nowrap"
              >
                <HeartPulse size={11} className="text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{isBn ? 'ব্লাড ডিরেক্টরি' : 'Blood Registry'}</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom Line */}
        <div className="pt-3.5 border-t border-slate-200/70 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-1.5 text-center sm:text-left text-[10.5px] text-slate-400 dark:text-slate-500">
          <span>© 2026 Advaita VOICE Digital Hub</span>
          <span className="font-serif italic text-slate-500 dark:text-slate-400">
            Hare Krishna Hare Krishna Krishna Krishna Hare Hare • Hare Rama Hare Rama Rama Rama Hare Hare
          </span>
        </div>

        {/* Closing Vrindavan Banner */}
        <div className="pt-1 space-y-3">
          <div className="w-full rounded-2xl p-1.5 bg-gradient-to-r from-amber-300/75 via-amber-50 to-amber-400/75 dark:from-amber-500/40 dark:via-slate-800 dark:to-amber-600/40 border border-amber-400/60 dark:border-amber-500/40 shadow-md">
            <div className="rounded-xl overflow-hidden h-36 sm:h-52 md:h-60 bg-amber-50 dark:bg-slate-900">
              <img
                src="/assets/krishna_balarama_vrindavan.jpg"
                alt="Sri Sri Krishna Balarama in Vrindavan"
                loading="lazy"
                className="w-full h-full object-cover object-center block"
              />
            </div>
          </div>

          {/* VOICE Oasis Quote */}
          <div className="rounded-xl px-4 py-3.5 sm:px-6 sm:py-4 bg-gradient-to-br from-amber-50/75 via-white to-amber-100/50 dark:from-amber-950/20 dark:via-slate-900/75 dark:to-amber-900/20 border border-amber-300/60 dark:border-amber-500/30 ring-1 ring-inset ring-white/80 dark:ring-white/5 text-center space-y-1.5 shadow-sm">
            <p className="font-motto-italic text-sm sm:text-base md:text-[17px] font-semibold text-slate-800 dark:text-slate-100 leading-relaxed max-w-4xl mx-auto">
              “{isBn ? VOICE_HANDBOOK_DATA.oasisQuoteBn : VOICE_HANDBOOK_DATA.oasisQuoteEn}”
            </p>
            <p className="font-full-form text-[10px] sm:text-[11px] uppercase tracking-[0.12em] text-amber-800/90 dark:text-amber-300/90">
              — {isBn ? VOICE_HANDBOOK_DATA.oasisSourceBn : VOICE_HANDBOOK_DATA.oasisSourceEn}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
