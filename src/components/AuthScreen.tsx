import React, { useState } from 'react';
import { UserProfile } from '../types';
import { loginAccount, registerAccount } from '../services/auth';
import { LogIn, UserPlus, Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react';

interface AuthScreenProps {
  onAuthenticated: (user: UserProfile) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Registration profile fields
  const [name, setName] = useState('');
  const [age, setAge] = useState('25');
  const [gender, setGender] = useState('Male');
  const [heightCm, setHeightCm] = useState('170');
  const [weightKg, setWeightKg] = useState('68');
  const [activityLevel, setActivityLevel] = useState('moderate');
  const [goal, setGoal] = useState('maintain');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const user = await loginAccount(username.trim(), password);
        onAuthenticated(user);
      } else {
        const user = await registerAccount({
          username: username.trim().toLowerCase(),
          password,
          name: name.trim(),
          age: Math.max(12, Math.min(100, Number(age) || 25)),
          gender,
          height_cm: Math.max(100, Math.min(250, Number(heightCm) || 170)),
          weight_kg: Math.max(30, Math.min(250, Number(weightKg) || 68)),
          activity_level: activityLevel,
          goal
        });
        onAuthenticated(user);
      }
    } catch (err) {
      setError((err as Error).message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-slate-50 flex flex-col items-center justify-center px-3 py-6">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        {/* Brand Header */}
        <div className="px-5 pt-6 pb-4 text-center border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center justify-center gap-2 mb-1">
            <img
              src="/NutriSenseLogo.png"
              alt="NutriSense Logo"
              className="h-10 w-auto object-contain select-none"
            />
            <span className="font-extrabold text-xl text-slate-900 tracking-tight">NutriSense</span>
          </div>
          <p className="text-xs text-slate-500 font-medium">
            Sign in to your personal profile to record your daily meals
          </p>
        </div>

        {/* Mode Switch Tabs */}
        <div className="p-4 pb-0">
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-blue-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LogIn className="w-4 h-4" /> Log In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-blue-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserPlus className="w-4 h-4" /> Create Profile
            </button>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-3 text-xs">
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="font-bold text-slate-700 block mb-1">
                Full Name (used for your Profile &amp; Excel Sheet)
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Kamal or Karim"
                className="w-full text-sm font-semibold border border-slate-300 rounded-xl px-3 py-2.5 text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-username" className="font-bold text-slate-700 block mb-1">
              Username
            </label>
            <input
              id="auth-username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. kamal"
              className="w-full text-sm font-semibold border border-slate-300 rounded-xl px-3 py-2.5 text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="font-bold text-slate-700 block mb-1">
              Password
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'At least 4 characters' : 'Enter password'}
                className="w-full text-sm font-semibold border border-slate-300 rounded-xl px-3 py-2.5 pr-10 text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {mode === 'register' && (
            <div className="pt-2 border-t border-slate-100 space-y-2.5">
              <p className="text-[0.7rem] font-bold uppercase tracking-wider text-slate-400">
                Profile Details
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="reg-age" className="font-bold text-slate-700 block mb-1">
                    Age (Years)
                  </label>
                  <input
                    id="reg-age"
                    type="number"
                    min={12}
                    max={100}
                    required
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full text-sm font-semibold border border-slate-300 rounded-xl px-3 py-2 text-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="reg-gender" className="font-bold text-slate-700 block mb-1">
                    Gender
                  </label>
                  <select
                    id="reg-gender"
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full text-sm font-semibold border border-slate-300 rounded-xl px-3 py-2 text-slate-800 bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="reg-height" className="font-bold text-slate-700 block mb-1">
                    Height (cm)
                  </label>
                  <input
                    id="reg-height"
                    type="number"
                    step="0.5"
                    min={100}
                    max={250}
                    required
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    className="w-full text-sm font-semibold border border-slate-300 rounded-xl px-3 py-2 text-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="reg-weight" className="font-bold text-slate-700 block mb-1">
                    Weight (kg)
                  </label>
                  <input
                    id="reg-weight"
                    type="number"
                    step="0.5"
                    min={30}
                    max={250}
                    required
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    className="w-full text-sm font-semibold border border-slate-300 rounded-xl px-3 py-2 text-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="reg-activity" className="font-bold text-slate-700 block mb-1">
                    Activity Level
                  </label>
                  <select
                    id="reg-activity"
                    value={activityLevel}
                    onChange={(e) => setActivityLevel(e.target.value)}
                    className="w-full text-xs font-semibold border border-slate-300 rounded-xl px-2.5 py-2.5 text-slate-800 bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  >
                    <option value="sedentary">Sedentary</option>
                    <option value="light">Lightly active</option>
                    <option value="moderate">Moderately active</option>
                    <option value="active">Very active</option>
                    <option value="very_active">Extra active</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="reg-goal" className="font-bold text-slate-700 block mb-1">
                    Goal
                  </label>
                  <select
                    id="reg-goal"
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                    className="w-full text-xs font-semibold border border-slate-300 rounded-xl px-2.5 py-2.5 text-slate-800 bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  >
                    <option value="weight_loss">Weight Loss</option>
                    <option value="maintain">Maintain</option>
                    <option value="muscle_gain">Muscle Gain</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold py-3 rounded-xl text-sm shadow-xs transition cursor-pointer mt-2"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : mode === 'login' ? (
              <LogIn className="w-4 h-4" />
            ) : (
              <UserPlus className="w-4 h-4" />
            )}
            <span>
              {submitting
                ? mode === 'login'
                  ? 'Logging in...'
                  : 'Creating profile...'
                : mode === 'login'
                ? 'Log In'
                : 'Create Profile & Continue'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};

