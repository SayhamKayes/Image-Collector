import React from 'react';
import { MealKey, MealPhoto } from '../types';
import { PhotoCard, MEAL_LABELS, MEAL_ORDER } from './PhotoCard';
import { Plus, Loader2 } from 'lucide-react';

interface FoodDiaryProps {
  photos: MealPhoto[];
  logDate: string;
  loading: boolean;
  busyIds: Set<number>;
  onAddToMeal: (meal: MealKey) => void;
  onReplace: (photo: MealPhoto, file: File) => void;
  onDelete: (photo: MealPhoto) => void;
  onMove: (photo: MealPhoto, meal: MealKey) => void;
}

export const FoodDiary: React.FC<FoodDiaryProps> = ({
  photos,
  logDate,
  loading,
  busyIds,
  onAddToMeal,
  onReplace,
  onDelete,
  onMove
}) => {
  const prettyDate = new Date(`${logDate}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 shadow-xs md:h-full md:min-h-0 flex flex-col">
      <div className="flex items-center justify-between flex-wrap gap-2 pb-2.5 border-b border-slate-100 shrink-0">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 tracking-tight">Daily Food Diary</h3>
          <p className="text-xs text-slate-500 font-medium">{prettyDate} • {photos.length} photo{photos.length === 1 ? '' : 's'}</p>
        </div>
        {loading && <Loader2 className="w-4 h-4 text-slate-400 animate-spin" />}
      </div>

      <div className="md:flex-1 md:min-h-0 md:overflow-y-auto custom-scrollbar py-3 pr-1 space-y-3">
        {MEAL_ORDER.map((meal) => {
          const items = photos.filter((p) => p.meal === meal);
          return (
            <div key={meal} className="border border-slate-100 rounded-xl p-2.5 bg-slate-50/60">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                  {MEAL_LABELS[meal]} <span className="text-slate-400 font-medium normal-case">({items.length})</span>
                </span>
                <button
                  type="button"
                  onClick={() => onAddToMeal(meal)}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
              {items.length === 0 ? (
                <p className="text-[0.7rem] text-slate-400 py-1">Nothing logged.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {items.map((p) => (
                    <PhotoCard
                      key={p.id}
                      photo={p}
                      compact
                      busy={busyIds.has(p.id)}
                      onReplace={onReplace}
                      onDelete={onDelete}
                      onMove={onMove}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
