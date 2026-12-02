export type HubCardAccent =
  | 'amber'
  | 'indigo'
  | 'orange'
  | 'rose'
  | 'sky'
  | 'purple'
  | 'emerald'
  | 'blue'
  | 'teal';

export interface HubModuleCard {
  id: string;
  route: string;
  titleEn: string;
  titleBn: string;
  subtitleEn: string;
  subtitleBn: string;
  iconSrc: string;
  accent: HubCardAccent;
}

export interface HubModuleSection {
  id: string;
  titleEn: string;
  titleBn: string;
  cards: HubModuleCard[];
}

export const HUB_MODULE_SECTIONS: HubModuleSection[] = [
  {
    id: 'daily',
    titleEn: 'Daily Ashram Operations',
    titleBn: 'দৈনিক আশ্রম সেবা',
    cards: [
      {
        id: 'meals',
        route: '/meals',
        titleEn: 'Prasad & Meal',
        titleBn: 'মিল ও প্রসাদ',
        subtitleEn: 'Counts & Ledger',
        subtitleBn: 'হিসাব ও বাজার',
        iconSrc: '/assets/icons/meals.png',
        accent: 'amber',
      },
      {
        id: 'sadhana',
        route: '/sadhana',
        titleEn: 'Sadhana',
        titleBn: 'সাধনাপত্র',
        subtitleEn: 'Japa & Reports',
        subtitleBn: 'জপ ও রিপোর্ট',
        iconSrc: '/assets/icons/sadhana.png',
        accent: 'indigo',
      },
      {
        id: 'service-cycle',
        route: '/service-cycle',
        titleEn: 'Seva Cycle',
        titleBn: 'সেবাক্রম',
        subtitleEn: 'Duty Roster',
        subtitleBn: 'দৈনিক রোটেশন',
        iconSrc: '/assets/icons/service-cycle.png',
        accent: 'orange',
      },
      {
        id: 'discipline-audit',
        route: '/discipline-audit',
        titleEn: 'Discipline',
        titleBn: 'শৃঙ্খলা',
        subtitleEn: 'Morning Audit',
        subtitleBn: 'প্রাতঃ অডিট',
        iconSrc: '/assets/icons/discipline-audit.png',
        accent: 'rose',
      },
      {
        id: 'profiles',
        route: '/profiles',
        titleEn: 'Profiles',
        titleBn: 'প্রোফাইল',
        subtitleEn: 'Devotee Directory',
        subtitleBn: 'ভক্ত ডিরেক্টরি',
        iconSrc: '/assets/icons/profiles.png',
        accent: 'sky',
      },
      {
        id: 'counselor',
        route: '/counselor',
        titleEn: 'Counselor',
        titleBn: 'কাউন্সেলর',
        subtitleEn: 'Student Care',
        subtitleBn: 'মেন্টরশিপ',
        iconSrc: '/assets/icons/counselor.png',
        accent: 'purple',
      },
    ],
  },
  {
    id: 'academy',
    titleEn: 'Academy & Resources',
    titleBn: 'একাডেমি ও গ্রন্থাগার',
    cards: [
      {
        id: 'courses',
        route: '/courses',
        titleEn: 'Courses',
        titleBn: 'কোর্সসমূহ',
        subtitleEn: '6 Programs',
        subtitleBn: '৬টি প্রোগ্রাম',
        iconSrc: '/assets/icons/courses.png',
        accent: 'purple',
      },
      {
        id: 'syllabus',
        route: '/syllabus',
        titleEn: 'Syllabus',
        titleBn: 'সিলেবাস',
        subtitleEn: '854 Topics',
        subtitleBn: '৮৫৪ টপিক',
        iconSrc: '/assets/icons/syllabus.png',
        accent: 'indigo',
      },
      {
        id: 'camps',
        route: '/camps',
        titleEn: 'Camps',
        titleBn: 'ক্যাম্প',
        subtitleEn: '13 Retreats',
        subtitleBn: '১৩টি ক্যাম্প',
        iconSrc: '/assets/icons/camps.png',
        accent: 'amber',
      },
      {
        id: 'lectures-library',
        route: '/lectures-library',
        titleEn: 'Audio & Video',
        titleBn: 'অডিও-ভিডিও',
        subtitleEn: 'Lectures',
        subtitleBn: 'লেকচার বাণী',
        iconSrc: '/assets/icons/lectures-library.png',
        accent: 'rose',
      },
      {
        id: 'sebananda-library',
        route: '/library',
        titleEn: 'Library',
        titleBn: 'গ্রন্থাগার',
        subtitleEn: 'E-Books & PDFs',
        subtitleBn: 'গ্রন্থ ও পিডিএফ',
        iconSrc: '/assets/icons/sebananda-library.png',
        accent: 'emerald',
      },
      {
        id: 'preaching',
        route: '/preaching',
        titleEn: 'Preaching',
        titleBn: 'প্রচারক',
        subtitleEn: 'Campus Q&A',
        subtitleBn: 'প্রচার প্রশ্নোত্তর',
        iconSrc: '/assets/icons/preaching.png',
        accent: 'orange',
      },
    ],
  },
  {
    id: 'governance',
    titleEn: 'Governance & Community',
    titleBn: 'পরিচালনা ও পঞ্জিকা',
    cards: [
      {
        id: 'management',
        route: '/management',
        titleEn: 'Advaita Org',
        titleBn: 'পরিচালনা',
        subtitleEn: '18 Departments',
        subtitleBn: '১৮টি বিভাগ',
        iconSrc: '/assets/icons/management.png',
        accent: 'teal',
      },
      {
        id: 'calendar',
        route: '/calendar',
        titleEn: 'Calendar',
        titleBn: 'পঞ্জিকা',
        subtitleEn: 'Ekadashi & Feasts',
        subtitleBn: 'তিথি ও উৎসব',
        iconSrc: '/assets/icons/calendar.png',
        accent: 'rose',
      },
      {
        id: 'announcements',
        route: '/announcements',
        titleEn: 'Notices',
        titleBn: 'নোটিশ',
        subtitleEn: 'Directives',
        subtitleBn: 'জরুরি নির্দেশনা',
        iconSrc: '/assets/icons/announcements.png',
        accent: 'blue',
      },
    ],
  },
];
