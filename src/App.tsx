import { HashRouter as Router, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { useEffect, useState, Suspense, lazy, type ReactNode } from 'react';
import { Bell } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import Navbar from './components/layout/Navbar';
import FloatingActionBar from './components/layout/FloatingActionBar';
import { BottomNavBar } from './components/layout/BottomNavBar';
import { FallingFlowers } from './components/effects/FallingFlowers';
import { InstallPromptBanner } from './components/pwa/InstallPromptBanner';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import toast, { Toaster } from 'react-hot-toast';
import { initializeOneSignal } from './utils/onesignal';
import { scheduleDailyNotifications } from './utils/notificationScheduler';
import {
  initNotificationScheduler,
  initRealtimeAnnouncementListener,
  LIVE_NOTIFICATION_EVENT,
  type LiveNotificationDetail,
} from './services/unifiedNotificationService';
import { getThemeSettings, applyThemeToDOM, THEME_UPDATED_EVENT, isDarkEffective, type ThemeSettingsState } from './utils/themeSettings';

// Lazy Loaded Modules (Instant First Paint & Ultra-Small Initial Bundle)
const HubHome = lazy(() => import('./pages/HubHome'));
const ExplorePage = lazy(() => import('./pages/explore/ExplorePage'));
const SyllabusExplorer = lazy(() => import('./pages/syllabus/SyllabusExplorer'));
const SadhanaTracker = lazy(() => import('./pages/sadhana/SadhanaTracker'));
const AdvaitaOrgPage = lazy(() => import('./pages/management/AdvaitaOrgPage'));
const PreachersToolkit = lazy(() => import('./pages/preaching/PreachersToolkit'));
const VaishnavaCalendarPage = lazy(() => import('./pages/calendar/VaishnavaCalendarPage'));
const CoursesPage = lazy(() => import('./pages/camps/CoursesPage'));
const CampsPage = lazy(() => import('./pages/camps/CampsPage'));
const SebanandaLibrary = lazy(() => import('./pages/library/SebanandaLibrary'));
const UnifiedLectureLibrary = lazy(() => import('./pages/resources/UnifiedLectureLibrary'));
const AnnouncementsPage = lazy(() => import('./pages/announcements/AnnouncementsPage'));
const CounselorDesk = lazy(() => import('./pages/counselor/CounselorDesk'));
const AshramDisciplineAudit = lazy(() => import('./pages/counselor/AshramDisciplineAudit'));
const DisciplineAuditorRolesManager = lazy(() => import('./pages/counselor/DisciplineAuditorRolesManager'));
const MealDashboard = lazy(() => import('./pages/meals/MealDashboard'));
const MealAttendancePage = lazy(() => import('./pages/meals/MealAttendancePage'));
const BazarTrackerPage = lazy(() => import('./pages/meals/BazarTrackerPage'));
const MealPaymentsPage = lazy(() => import('./pages/meals/MealPaymentsPage'));
const MealReportsPage = lazy(() => import('./pages/meals/MealReportsPage'));
const DevoteeProfilesPage = lazy(() => import('./pages/profiles/DevoteeProfilesPage'));
const Login = lazy(() => import('./pages/auth/Login'));
const ManagerDashboard = lazy(() => import('./pages/manager/ManagerDashboard'));
const MembersList = lazy(() => import('./pages/manager/MembersList'));
const MemberEdit = lazy(() => import('./pages/manager/MemberEdit'));
const ServicesList = lazy(() => import('./pages/manager/ServicesList'));
const ServiceEdit = lazy(() => import('./pages/manager/ServiceEdit'));
const SettingsDashboard = lazy(() => import('./pages/manager/SettingsDashboard'));
const EmergencyRosterPage = lazy(() => import('./pages/manager/EmergencyRosterPage'));
const MemberDashboard = lazy(() => import('./pages/member/MemberDashboard'));

const LoadingFallback = () => (
  <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3.5 p-6 select-none">
    <div className="relative flex items-center justify-center w-16 h-16">
      {/* Radiant golden ambient glow */}
      <div className="absolute inset-0 rounded-full bg-amber-500/20 blur-lg animate-pulse pointer-events-none" />
      {/* Subtle outer rotating dashed golden ring */}
      <div className="absolute inset-0 rounded-full border border-dashed border-amber-400/40 animate-[spin_12s_linear_infinite]" />
      {/* Central Golden Logo */}
      <img
        src="/logo.png"
        alt="Advaita VOICE"
        className="w-12 h-12 rounded-full object-cover shadow-md ring-1 ring-amber-400/30"
      />
    </div>

    <div className="flex flex-col items-center gap-1 text-center">
      <span className="text-xs font-serif font-extrabold tracking-[0.18em] uppercase bg-gradient-to-r from-amber-200 via-amber-400 to-amber-300 bg-clip-text text-transparent">
        Advaita VOICE
      </span>
      <span className="text-[11px] font-medium text-slate-400 dark:text-slate-400">
        মডিউল লোড হচ্ছে...
      </span>
    </div>

    {/* Subtle Shimmer line */}
    <div className="w-24 h-1 bg-white/10 dark:bg-white/15 rounded-full overflow-hidden">
      <div className="w-full h-full bg-gradient-to-r from-transparent via-amber-400 to-transparent animate-[pulse_1.5s_infinite]" />
    </div>
  </div>
);

// Protected Route Component
const ProtectedRoute = ({ 
  children, 
  allowedRole,
  allowedRoles
}: { 
  children: ReactNode;
  allowedRole?: 'INTERNAL_MANAGER' | 'MEMBER' | 'ADMIN';
  allowedRoles?: Array<'INTERNAL_MANAGER' | 'MEMBER' | 'ADMIN'>;
}) => {
  const { user, role, loading } = useAuth();

  if (loading) {
    return <LoadingFallback />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const rolesToCheck = allowedRoles || (allowedRole ? [allowedRole] : undefined);

  if (rolesToCheck && !rolesToCheck.includes(role as any)) {
    if (role === 'ADMIN' && rolesToCheck.includes('INTERNAL_MANAGER')) {
      return <>{children}</>;
    }
    
    if (role === 'MEMBER') {
      return <Navigate to="/member" replace />;
    }
    if (role === 'INTERNAL_MANAGER' || role === 'ADMIN') {
      return <Navigate to="/manager" replace />;
    }
  }

  return <>{children}</>;
};

const AppContent = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [themeSettings, setThemeSettings] = useState<ThemeSettingsState>(() => getThemeSettings());

  useEffect(() => {
    applyThemeToDOM(themeSettings);
  }, []);

  useEffect(() => {
    const handleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<ThemeSettingsState>;
      if (customEvent.detail) {
        setThemeSettings(customEvent.detail);
      }
    };
    window.addEventListener(THEME_UPDATED_EVENT, handleUpdate);
    return () => window.removeEventListener(THEME_UPDATED_EVENT, handleUpdate);
  }, []);

  // Live in-app clickable notification banner listener (works even before OS push permission is granted)
  useEffect(() => {
    const handleLiveNotif = (e: Event) => {
      const detail = (e as CustomEvent<LiveNotificationDetail>).detail;
      if (!detail) return;

      toast.custom(
        t => (
          <div
            onClick={() => {
              toast.dismiss(t.id);
              navigate(detail.url || '/');
            }}
            className={`max-w-sm w-full bg-white dark:bg-slate-900 border border-emerald-500/40 dark:border-emerald-400/30 shadow-xl rounded-xl p-3 flex items-start gap-2.5 cursor-pointer transition-all ${
              t.visible ? 'animate-fade-in' : 'opacity-0'
            }`}
          >
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 mt-0.5">
              <Bell size={15} />
            </div>
            <div className="flex-1 min-w-0 text-left">
              <p className="text-xs font-semibold text-slate-900 dark:text-white leading-snug line-clamp-1">
                {detail.title}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug mt-0.5 line-clamp-2">
                {detail.body}
              </p>
            </div>
            <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0 self-center">
              Open
            </span>
          </div>
        ),
        { id: detail.tag, duration: 6000, position: 'top-right' },
      );
    };

    window.addEventListener(LIVE_NOTIFICATION_EVENT, handleLiveNotif);
    return () => window.removeEventListener(LIVE_NOTIFICATION_EVENT, handleLiveNotif);
  }, [navigate]);

  // Realtime Cloud Announcement Push Listener (Listens for broadcasts from managers/admins)
  useEffect(() => {
    const unsubscribe = initRealtimeAnnouncementListener();
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  // Scheduled automated checks: Daily Seva, Tomorrow Seva, Approaching Festivals, Sadhana & Remote Notices
  useEffect(() => {
    if (user?.id) {
      scheduleDailyNotifications(user.id);
    }
    const stopScheduler = initNotificationScheduler(user?.id, user?.user_metadata?.full_name);
    return () => stopScheduler();
  }, [user]);

  return (
    <div className="flex flex-col min-h-screen relative">
      {/* Divine Sri Krishna & Vrindavan Peacock Background Atmosphere */}
      {themeSettings.backgroundAtmosphere && (
        <div 
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none"
        >
          <img 
            src="/krishna_vrindavan_bg.jpg" 
            alt="Sri Krishna Background" 
            className="w-full h-full object-cover object-center opacity-30 dark:opacity-45 transition-opacity duration-700 fixed inset-0"
          />
          {/* Pristine & Vibrant Lighting Atmosphere: Dynamic Theme Aura in Light & Dark Modes */}
          <div 
            style={{
              backgroundColor: isDarkEffective(themeSettings.mode) ? 'rgba(3, 7, 18, 0.84)' : 'rgba(255, 255, 255, 0.88)',
              backgroundImage: isDarkEffective(themeSettings.mode)
                ? `radial-gradient(circle at 50% 0%, var(--advaita-glow) 0%, transparent 65%)`
                : `radial-gradient(circle at 50% 0%, var(--advaita-glow) 0%, transparent 70%), linear-gradient(to bottom, var(--advaita-nav-bg), rgba(255,255,255,0.92))`
            }}
            className="fixed inset-0 pointer-events-none transition-all duration-700" 
          />
        </div>
      )}

      <FallingFlowers />
      <Navbar />
      <FloatingActionBar />
      <BottomNavBar />
      <InstallPromptBanner />
      <main className="flex-1 pb-28 sm:pb-20 relative z-10">
        <Toaster 
          position="bottom-center" 
          containerStyle={{
            bottom: 88,
            zIndex: 99999,
          }}
          toastOptions={{
            duration: 3500,
            style: {
              background: 'rgba(15, 23, 42, 0.95)',
              color: '#ffffff',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              borderRadius: '20px',
              padding: '12px 20px',
              fontSize: '13px',
              fontWeight: 700,
              boxShadow: '0 20px 30px -10px rgba(0, 0, 0, 0.5)',
              backdropFilter: 'blur(12px)',
            },
            success: {
              iconTheme: {
                primary: '#10b981',
                secondary: '#ffffff',
              },
            },
            error: {
              iconTheme: {
                primary: '#f43f5e',
                secondary: '#ffffff',
              },
            },
          }}
        />
        <ErrorBoundary>
          <Suspense fallback={<LoadingFallback />}>
            <Routes>
              {/* Public Hub Landing Cards (Open to all visitors & members) */}
              <Route path="/" element={<HubHome />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/syllabus" element={<SyllabusExplorer />} />
              <Route path="/management" element={<AdvaitaOrgPage />} />
              <Route path="/preaching" element={<PreachersToolkit />} />
              <Route path="/calendar" element={<VaishnavaCalendarPage />} />
              <Route path="/courses" element={<CoursesPage />} />
              <Route path="/camps" element={<CampsPage />} />
                          <Route path="/library" element={<SebanandaLibrary />} />
              <Route path="/lectures-library" element={<UnifiedLectureLibrary />} />
              <Route path="/announcements" element={<AnnouncementsPage />} />
              <Route path="/profiles" element={<DevoteeProfilesPage />} />
              
              {/* Auth */}
              <Route path="/login" element={<Login />} />
              <Route path="/reset-password" element={<Login defaultMode="RESET" />} />
              
              {/* Sadhana Module */}
              <Route path="/sadhana" element={<SadhanaTracker />} />
                          <Route path="/counselor" element={<CounselorDesk />} />
                          <Route path="/discipline-audit" element={<AshramDisciplineAudit />} />
              <Route path="/discipline-audit/roles" element={<DisciplineAuditorRolesManager />} />
              
              {/* Prasad & Meal Management Routes */}
              <Route path="/meals" element={<MealDashboard />} />
              <Route path="/meals/attendance" element={<MealAttendancePage />} />
              <Route path="/meals/bazar" element={<BazarTrackerPage />} />
              <Route path="/meals/payments" element={<MealPaymentsPage />} />
              <Route path="/meals/reports" element={<MealReportsPage />} />

              {/* Service Cycle Seva Roster */}
              <Route 
                path="/service-cycle" 
                element={
                  <ProtectedRoute allowedRoles={['INTERNAL_MANAGER', 'MEMBER', 'ADMIN']}>
                    <MemberDashboard />
                  </ProtectedRoute>
                } 
              />

              {/* Member Personal Dashboard */}
              <Route 
                path="/member" 
                element={
                  <ProtectedRoute allowedRoles={['MEMBER', 'INTERNAL_MANAGER', 'ADMIN']}>
                    <MemberDashboard />
                  </ProtectedRoute>
                } 
              />

              {/* Manager & Devotee Seva Routes */}
              <Route 
                path="/manager" 
                element={
                  <ProtectedRoute allowedRoles={['INTERNAL_MANAGER', 'ADMIN', 'MEMBER']}>
                    <ManagerDashboard />
                  </ProtectedRoute>
                } 
              />
              <Route 
                path="/manager/emergency" 
                element={
                  <ProtectedRoute allowedRoles={['INTERNAL_MANAGER', 'ADMIN', 'MEMBER']}>
                    <EmergencyRosterPage />
                  </ProtectedRoute>
                } 
              />
              <Route 
                path="/emergency-roster" 
                element={<Navigate to="/manager/emergency" replace />} 
              />
              <Route path="/members" element={<ProtectedRoute allowedRoles={['MEMBER', 'INTERNAL_MANAGER', 'ADMIN']}><MembersList /></ProtectedRoute>} />
              <Route path="/manager/members" element={<ProtectedRoute allowedRoles={['MEMBER', 'INTERNAL_MANAGER', 'ADMIN']}><MembersList /></ProtectedRoute>} />
              <Route path="/manager/members/:id" element={<ProtectedRoute allowedRoles={['INTERNAL_MANAGER', 'ADMIN']}><MemberEdit /></ProtectedRoute>} />
              <Route path="/services" element={<ProtectedRoute allowedRoles={['MEMBER', 'INTERNAL_MANAGER', 'ADMIN']}><ServicesList /></ProtectedRoute>} />
              <Route path="/manager/services" element={<ProtectedRoute allowedRoles={['MEMBER', 'INTERNAL_MANAGER', 'ADMIN']}><ServicesList /></ProtectedRoute>} />
              <Route path="/manager/services/:id" element={<ProtectedRoute allowedRoles={['INTERNAL_MANAGER', 'ADMIN']}><ServiceEdit /></ProtectedRoute>} />
              <Route path="/manager/settings" element={<ProtectedRoute allowedRole="ADMIN"><SettingsDashboard /></ProtectedRoute>} />

              {/* Catch-all redirect to Hub */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>
    </div>
  );
};

function App() {
  useEffect(() => {
    setTimeout(() => {
      initializeOneSignal();
    }, 500);
  }, []);

  return (
    <AuthProvider>
      <LanguageProvider>
        <Router>
          <AppContent />
        </Router>
      </LanguageProvider>
    </AuthProvider>
  );
}

export default App;
