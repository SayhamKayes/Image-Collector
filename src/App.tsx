import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { UserProfile, MealKey, BDTInfo, MealPhoto } from './types';
import { fetchBDTInfo, calculateProfile } from './services/api';
import {
  listMealPhotos,
  uploadMealPhoto,
  updateMealPhoto,
  deleteMealPhoto,
  todayBDT
} from './services/photos';
import { Header } from './components/Header';
import { MetricCards } from './components/MetricCards';
import { MealLogger } from './components/MealLogger';
import { FoodDiary } from './components/FoodDiary';
import { ProfileModal } from './components/ProfileModal';
import { MobileStickyNav, ActiveTab } from './components/MobileStickyNav';
import { CheckCircle2, AlertCircle, HeartPulse } from 'lucide-react';

const INITIAL_USER: UserProfile = {
  name: 'Kamal Hossain',
  age: 35,
  gender: 'Male',
  height_cm: 175,
  weight_kg: 75,
  activity_level: 'moderate',
  goal: 'maintain',
  bmi: 24.5,
  bmi_status: 'Normal weight',
  bmr: 1674,
  tdee: 2594,
  target_calories: 2594,
  target_protein_g: 143,
  target_carb_g: 324,
  target_fat_g: 81
};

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
  const [user, setUser] = useState<UserProfile>(() => {
    const saved = localStorage.getItem('nutrisense_user_v2');
    return saved ? JSON.parse(saved) : INITIAL_USER;
  });
  const [hasSavedProfile, setHasSavedProfile] = useState<boolean>(
    () => localStorage.getItem('nutrisense_profile_configured_v2') === '1'
  );

  const [bdtInfo, setBdtInfo] = useState<BDTInfo>(localBDTInfo);
  const [activeMobileTab, setActiveMobileTab] = useState<ActiveTab>('logger');
  const [activeMeal, setActiveMeal] = useState<MealKey>(() => mealFromHour(localBDTInfo().hour));

  const [logDate, setLogDate] = useState<string>(todayBDT);
  const [photos, setPhotos] = useState<MealPhoto[]>([]);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [busyIds, setBusyIds] = useState<Set<number>>(new Set());

  const [isProfileOpen, setIsProfileOpen] = useState<boolean>(() => !hasSavedProfile);
  const [isInitialPopup, setIsInitialPopup] = useState<boolean>(() => !hasSavedProfile);
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    localStorage.setItem('nutrisense_user_v2', JSON.stringify(user));
  }, [user]);

  useEffect(() => {
    fetchBDTInfo().then(setBdtInfo).catch(() => {});
    const timer = setInterval(() => fetchBDTInfo().then(setBdtInfo).catch(() => {}), 60000);
    return () => clearInterval(timer);
  }, []);

  const showToast = useCallback((msg: string, kind: Toast['kind'] = 'ok') => {
    setToast({ msg, kind });
    setTimeout(() => setToast((curr) => (curr?.msg === msg ? null : curr)), kind === 'error' ? 5000 : 2500);
  }, []);

  // Load photos for the selected day
  useEffect(() => {
    let active = true;
    setLoadingPhotos(true);
    listMealPhotos(logDate)
      .then((list) => active && setPhotos(list))
      .catch((err: Error) => active && showToast(err.message, 'error'))
      .finally(() => active && setLoadingPhotos(false));
    return () => {
      active = false;
    };
  }, [logDate, showToast]);

  const setBusy = (id: number, on: boolean) =>
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const handleUpload = async (files: File[]) => {
    const meal = activeMeal;
    const date = logDate;
    setUploadingCount((c) => c + files.length);
    let ok = 0;
    for (const file of files) {
      try {
        const photo = await uploadMealPhoto(file, meal, date, user.name);
        setPhotos((prev) => [...prev, photo]);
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
      setBusy(photo.id, false);
    }
  };

  const handleAddToMeal = (meal: MealKey) => {
    setActiveMeal(meal);
    setActiveMobileTab('logger');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveProfile = async (updated: Partial<UserProfile>) => {
    try {
      setUser(await calculateProfile({ ...user, ...updated }));
      showToast('Profile updated');
    } catch {
      setUser((prev) => ({ ...prev, ...updated }));
    }
    setHasSavedProfile(true);
    localStorage.setItem('nutrisense_profile_configured_v2', '1');
    setIsInitialPopup(false);
    setIsProfileOpen(false);
  };

  const openEditProfile = () => {
    setIsInitialPopup(false);
    setIsProfileOpen(true);
  };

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
        {/* Top bar: brand + metabolic target */}
        <header className="flex items-center justify-between gap-3 mb-2.5 pb-2 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <img src="/NutriSenseLogo.png" alt="NutriSense Logo" className="h-9 w-auto object-contain select-none" />
            <span className="font-extrabold text-lg text-slate-900 tracking-tight">NutriSense</span>
          </div>
          <button
            type="button"
            onClick={openEditProfile}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 cursor-pointer"
            title="Edit metabolic target"
          >
            <HeartPulse className="w-4 h-4 text-rose-500" />
            <span className="hidden sm:inline">Target:</span> {Math.round(user.target_calories)} kcal
          </button>
        </header>

        {/* Desktop */}
        <div className="hidden md:block shrink-0">
          <Header
            user={user}
            greetingText={bdtInfo.greeting}
            mealWindow={bdtInfo.current_meal}
            onEditProfile={openEditProfile}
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
                onEditProfile={openEditProfile}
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
        isInitialOnboarding={isInitialPopup || !hasSavedProfile}
        onClose={() => {
          setIsInitialPopup(false);
          setIsProfileOpen(false);
        }}
        currentProfile={user}
        onSave={handleSaveProfile}
      />
    </div>
  );
};

export default App;
