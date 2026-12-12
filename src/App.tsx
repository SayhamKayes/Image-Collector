import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { UserProfile, MealKey, BDTInfo, MealPhoto } from './types';
import { fetchBDTInfo } from './services/api';
import {
  fetchCurrentUser,
  logoutAccount,
  updateAccountProfile,
  downloadExcelExport,
  wakeBackend
} from './services/auth';
import {
  listMealPhotos,
  uploadMealPhoto,
  updateMealPhoto,
  deleteMealPhoto,
  todayBDT
} from './services/photos';
import { AuthScreen } from './components/AuthScreen';
import { Header } from './components/Header';
import { MetricCards } from './components/MetricCards';
import { MealLogger } from './components/MealLogger';
import { FoodDiary } from './components/FoodDiary';
import { ProfileModal } from './components/ProfileModal';
import { MobileStickyNav, ActiveTab } from './components/MobileStickyNav';
import {
  CheckCircle2,
  AlertCircle,
  HeartPulse,
  FileSpreadsheet,
  LogOut,
  Loader2,
  User as UserIcon
} from 'lucide-react';

function mealFromHour(h: number): MealKey {
  if (h >= 5 && h < 12) return 'breakfast';
  if (h >= 12 && h < 16) return 'lunch';
  if (h >= 16 && h < 19) return 'snack';
  return 'dinner';
}

function localBDTInfo(): BDTInfo {
  const now = new Date();
  const bdt = new Date(now.getTime() + now.getTimezoneOffset() * 60000 + 3600000 * 6);
  const h = bdt.getHours();
  const meal = mealFromHour(h);
  const map: Record<MealKey, [string, string]> = {
    breakfast: ['Good Morning', 'Breakfast'],
    lunch: ['Good Afternoon', 'Lunch'],
    snack: ['Good Evening', 'Afternoon Snack'],
    dinner: ['Good Night', 'Dinner']
  };
  return {
    time_bdt: bdt.toLocaleTimeString('en-US'),
    date_bdt: bdt.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
    hour: h,
    minute: bdt.getMinutes(),
    second: bdt.getSeconds(),
    greeting: map[meal][0],
    current_meal: map[meal][1]
  };
}

type Toast = { msg: string; kind: 'ok' | 'error' };

export const App: React.FC = () => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);

  const [bdtInfo, setBdtInfo] = useState<BDTInfo>(localBDTInfo);
  const [activeMobileTab, setActiveMobileTab] = useState<ActiveTab>('logger');
  const [activeMeal, setActiveMeal] = useState<MealKey>(() => mealFromHour(localBDTInfo().hour));

  const [logDate, setLogDate] = useState<string>(todayBDT);
  const logDateRef = useRef(logDate);
  logDateRef.current = logDate;

  const [photos, setPhotos] = useState<MealPhoto[]>([]);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [busyIds, setBusyIds] = useState<Set<number>>(new Set());
  const [exportingExcel, setExportingExcel] = useState(false);

  const [isProfileOpen, setIsProfileOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<Toast | null>(null);

  const showToast = useCallback((msg: string, kind: Toast['kind'] = 'ok') => {
    setToast({ msg, kind });
    setTimeout(() => setToast((curr) => (curr?.msg === msg ? null : curr)), kind === 'error' ? 5000 : 2500);
  }, []);

  // Restore active session on app load (and wake Render free tier early)
  useEffect(() => {
    wakeBackend();
    let active = true;
    fetchCurrentUser()
      .then((u) => {
        if (active) setUser(u);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setAuthChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    fetchBDTInfo().then(setBdtInfo).catch(() => {});
    const timer = setInterval(() => fetchBDTInfo().then(setBdtInfo).catch(() => {}), 60000);
    return () => clearInterval(timer);
  }, []);

  // Load photos for the logged-in user and selected day
  useEffect(() => {
    if (!user) {
      setPhotos([]);
      return;
    }
    let active = true;
    setLoadingPhotos(true);
    listMealPhotos(logDate)
      .then((list) => active && setPhotos(list))
      .catch((err: Error) => active && showToast(err.message, 'error'))
      .finally(() => active && setLoadingPhotos(false));
    return () => {
      active = false;
    };
  }, [user?.id, logDate, showToast]);

  const setBusy = (id: number, on: boolean) =>
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const handleAuthenticated = (loggedInUser: UserProfile) => {
    setUser(loggedInUser);
    setActiveMobileTab('logger');
    showToast(`Welcome, ${loggedInUser.name}!`);
  };

  const handleLogout = async () => {
    await logoutAccount();
    setUser(null);
    setPhotos([]);
    setIsProfileOpen(false);
    showToast('Logged out');
  };

  const handleExportExcel = async () => {
    setExportingExcel(true);
    try {
      const filename = await downloadExcelExport();
      showToast(`Exported ${filename}`);
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setExportingExcel(false);
    }
  };

  const handleUpload = async (files: File[]) => {
    const meal = activeMeal;
    const date = logDate;
    setUploadingCount((c) => c + files.length);
    let ok = 0;
    for (const file of files) {
      try {
        const photo = await uploadMealPhoto(file, meal, date);
        if (logDateRef.current === date) {
          setPhotos((prev) => [...prev, photo]);
        }
        ok++;
      } catch (err) {
        showToast((err as Error).message, 'error');
      } finally {
        setUploadingCount((c) => c - 1);
      }
    }
    if (ok > 0) showToast(`Added ${ok} photo${ok > 1 ? 's' : ''} to ${meal === 'snack' ? 'Afternoon Snack' : meal}`);
  };

  const handleReplace = async (photo: MealPhoto, file: File) => {
    setBusy(photo.id, true);
    try {
      const updated = await updateMealPhoto(photo.id, { file });
      setPhotos((prev) => prev.map((p) => (p.id === photo.id ? updated : p)));
      showToast('Photo updated');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setBusy(photo.id, false);
    }
  };

  const handleMove = async (photo: MealPhoto, meal: MealKey) => {
    if (meal === photo.meal) return;
    setBusy(photo.id, true);
    try {
      const updated = await updateMealPhoto(photo.id, { meal });
      setPhotos((prev) => prev.map((p) => (p.id === photo.id ? updated : p)));
      showToast('Moved photo');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setBusy(photo.id, false);
    }
  };

  const handleDelete = async (photo: MealPhoto) => {
    if (!window.confirm('Remove this photo?')) return;
    setBusy(photo.id, true);
    try {
      await deleteMealPhoto(photo.id);
      setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
      showToast('Photo removed');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setBusy(photo.id, false);
    }
  };

  const handleAddToMeal = (meal: MealKey) => {
    setActiveMeal(meal);
    setActiveMobileTab('logger');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveProfile = async (updated: Partial<UserProfile>) => {
    if (!user) return;
    try {
      const saved = await updateAccountProfile({ ...user, ...updated });
      setUser(saved);
      setIsProfileOpen(false);
      showToast('Profile saved to database');
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-dvh bg-slate-50 flex flex-col items-center justify-center gap-2 text-slate-500 text-xs font-semibold">
        <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
        <span>Loading NutriSense...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className={`fixed top-3 left-3 right-3 sm:left-auto sm:right-4 z-50 flex items-center gap-2.5 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-xl ${
                toast.kind === 'error' ? 'bg-red-600' : 'bg-slate-900'
              }`}
            >
              {toast.kind === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span>{toast.msg}</span>
            </motion.div>
          )}
        </AnimatePresence>
        <AuthScreen onAuthenticated={handleAuthenticated} />
      </>
    );
  }

  const loggerProps = {
    activeMeal,
    onSelectMeal: setActiveMeal,
    logDate,
    maxDate: todayBDT(),
    onChangeDate: setLogDate,
    photos,
    loading: loadingPhotos,
    uploadingCount,
    busyIds,
    onUpload: handleUpload,
    onReplace: handleReplace,
    onDelete: handleDelete,
    onMove: handleMove
  };

  const diaryProps = {
    photos,
    logDate,
    loading: loadingPhotos,
    busyIds,
    onAddToMeal: handleAddToMeal,
    onReplace: handleReplace,
    onDelete: handleDelete,
    onMove: handleMove
  };

  const metrics = (
    <MetricCards user={user} totalCalories={0} totalProtein={0} totalCarbs={0} totalFat={0} />
  );

  return (
    <div className="min-h-dvh pb-24 md:h-dvh md:overflow-hidden md:pb-0 bg-slate-50 text-slate-900 flex flex-col">
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-3 left-3 right-3 sm:left-auto sm:right-4 z-50 flex items-center gap-2.5 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-xl ${
              toast.kind === 'error' ? 'bg-red-600' : 'bg-slate-900'
            }`}
          >
            {toast.kind === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>{toast.msg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 pt-3 pb-3 flex flex-col md:flex-1 md:min-h-0">
        {/* Top bar: brand + user controls + Excel export */}
        <header className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-slate-200 shrink-0 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <img src="/NutriSenseLogo.png" alt="NutriSense Logo" className="h-9 w-auto object-contain select-none" />
            <span className="font-extrabold text-lg text-slate-900 tracking-tight">NutriSense</span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            {user.is_admin && (
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={exportingExcel}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-lg text-xs font-bold shadow-xs transition cursor-pointer"
                title="Admin: Export all users & meals to Excel (.xlsx)"
              >
                {exportingExcel ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                )}
                <span>Export Excel</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsProfileOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-200 hover:border-blue-300 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer"
              title="Edit Profile & Metabolic Target"
            >
              <UserIcon className="w-3.5 h-3.5 text-blue-600" />
              <span className="max-w-[90px] sm:max-w-[140px] truncate font-bold">{user.name}</span>
              <span className="hidden md:inline-flex items-center gap-1 text-slate-500 border-l border-slate-200 pl-1.5 ml-0.5">
                <HeartPulse className="w-3.5 h-3.5 text-rose-500" />
                {Math.round(user.target_calories)} kcal
              </span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-red-50 hover:text-red-600 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 transition cursor-pointer"
              title="Log out / Switch User"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Desktop */}
        <div className="hidden md:block shrink-0">
          <Header
            user={user}
            greetingText={bdtInfo.greeting}
            mealWindow={bdtInfo.current_meal}
            onEditProfile={() => setIsProfileOpen(true)}
          />
          {metrics}
        </div>
        <main className="hidden md:grid grid-cols-12 gap-4 flex-1 min-h-0 items-stretch">
          <div className="col-span-7 h-full min-h-0">
            <MealLogger {...loggerProps} />
          </div>
          <div className="col-span-5 h-full min-h-0">
            <FoodDiary {...diaryProps} />
          </div>
        </main>

        {/* Mobile */}
        <div className="md:hidden space-y-3">
          {activeMobileTab === 'overview' && (
            <>
              <Header
                user={user}
                greetingText={bdtInfo.greeting}
                mealWindow={bdtInfo.current_meal}
                onEditProfile={() => setIsProfileOpen(true)}
                largeClockOnMobile
              />
              {metrics}
            </>
          )}
          {activeMobileTab === 'logger' && <MealLogger {...loggerProps} />}
          {activeMobileTab === 'diary' && <FoodDiary {...diaryProps} />}
        </div>
      </div>

      <MobileStickyNav activeTab={activeMobileTab} onChangeTab={setActiveMobileTab} loggedCount={photos.length} />

      <ProfileModal
        isOpen={isProfileOpen}
        isInitialOnboarding={false}
        onClose={() => setIsProfileOpen(false)}
        currentProfile={user}
        onSave={handleSaveProfile}
      />
    </div>
  );
};

export default App;
