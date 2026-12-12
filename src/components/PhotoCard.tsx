import React, { useRef } from 'react';
import { MealKey, MealPhoto } from '../types';
import { Trash2, RefreshCw, Loader2 } from 'lucide-react';

export const MEAL_LABELS: Record<MealKey, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  snack: 'Afternoon Snack',
  dinner: 'Dinner'
};

export const MEAL_ORDER: MealKey[] = ['breakfast', 'lunch', 'snack', 'dinner'];

interface PhotoCardProps {
  photo: MealPhoto;
  busy?: boolean;
  compact?: boolean;
  onReplace: (photo: MealPhoto, file: File) => void;
  onDelete: (photo: MealPhoto) => void;
  onMove: (photo: MealPhoto, meal: MealKey) => void;
}

export const PhotoCard: React.FC<PhotoCardProps> = ({ photo, busy, compact, onReplace, onDelete, onMove }) => {
  const replaceRef = useRef<HTMLInputElement>(null);
  const time = photo.created_at
    ? new Date(photo.created_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    : '';

  return (
    <div className="relative bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs flex flex-col">
      <a href={photo.image_url} target="_blank" rel="noopener noreferrer" className="block bg-slate-100">
        <img
          src={photo.image_url}
          alt={`${MEAL_LABELS[photo.meal]} photo`}
          loading="lazy"
          className={`w-full object-cover ${compact ? 'aspect-square' : 'aspect-[4/3]'}`}
        />
      </a>

      {busy && (
        <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
          <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
        </div>
      )}

      <div className="p-2 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-1">
          <select
            value={photo.meal}
            disabled={busy}
            onChange={(e) => onMove(photo, e.target.value as MealKey)}
            aria-label="Move photo to another meal"
            className="min-w-0 flex-1 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-1.5 py-1.5 text-slate-700 cursor-pointer"
          >
            {MEAL_ORDER.map((m) => (
              <option key={m} value={m}>{MEAL_LABELS[m]}</option>
            ))}
          </select>
          {time && !compact && <span className="text-[0.65rem] text-slate-400 shrink-0">{time}</span>}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => replaceRef.current?.click()}
            className="flex items-center justify-center gap-1 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Change
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onDelete(photo)}
            className="flex items-center justify-center gap-1 py-2 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" /> Remove
          </button>
        </div>
        <input
          ref={replaceRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onReplace(photo, f);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
};

