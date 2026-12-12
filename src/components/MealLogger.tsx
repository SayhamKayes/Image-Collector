import React, { useRef, useState } from 'react';
import { MealKey, MealPhoto } from '../types';
import { PhotoCard, MEAL_LABELS, MEAL_ORDER } from './PhotoCard';
import { Camera, ImagePlus, Loader2, CalendarDays, UploadCloud } from 'lucide-react';

interface MealLoggerProps {
  activeMeal: MealKey;
  onSelectMeal: (meal: MealKey) => void;
  logDate: string;
  maxDate: string;
  onChangeDate: (date: string) => void;
  photos: MealPhoto[];
  loading: boolean;
  uploadingCount: number;
  busyIds: Set<number>;
  onUpload: (files: File[]) => void;
  onReplace: (photo: MealPhoto, file: File) => void;
  onDelete: (photo: MealPhoto) => void;
  onMove: (photo: MealPhoto, meal: MealKey) => void;
}

export const MealLogger: React.FC<MealLoggerProps> = ({
  activeMeal,
  onSelectMeal,
  logDate,
  maxDate,
  onChangeDate,
  photos,
  loading,
  uploadingCount,
  busyIds,
  onUpload,
  onReplace,
  onDelete,
  onMove
}) => {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const mealPhotos = photos.filter((p) => p.meal === activeMeal);

  const handleFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const files = Array.from(list).filter((f) => f.type.startsWith('image/') || f.type === '');
    if (files.length) onUpload(files);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 shadow-xs md:h-full md:min-h-0 flex flex-col md:overflow-y-auto custom-scrollbar">
      {/* Title + Date */}
      <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 tracking-tight">Add Your Food</h3>
          <p className="text-xs text-slate-500 font-medium">Snap or upload a photo of what you ate.</p>
        </div>
        <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5">
          <CalendarDays className="w-4 h-4 text-slate-400" />
          <input
            type="date"
            value={logDate}
            max={maxDate}
            onChange={(e) => e.target.value && onChangeDate(e.target.value)}
            className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
            aria-label="Log date"
          />
        </label>
      </div>

      {/* Meal Tabs - all always unlocked */}
      <div className="grid grid-cols-4 gap-1.5 mb-3 shrink-0" role="tablist" aria-label="Meal">
        {MEAL_ORDER.map((key) => {
          const isActive = activeMeal === key;
          const count = photos.filter((p) => p.meal === key).length;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectMeal(key)}
              className={`relative flex flex-col items-center justify-center px-1 py-2.5 rounded-xl text-[0.7rem] sm:text-xs font-bold transition-all cursor-pointer leading-tight text-center ${
                isActive ? 'bg-blue-600 text-white shadow-xs' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              <span>{key === 'snack' ? 'Afternoon' : MEAL_LABELS[key]}</span>
              {count > 0 && (
                <span
                  className={`mt-0.5 text-[0.62rem] font-extrabold px-1.5 rounded-full ${
                    isActive ? 'bg-white/25 text-white' : 'bg-blue-100 text-blue-700'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Upload Zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files); }}
        className={`rounded-2xl border-2 border-dashed p-4 mb-3 shrink-0 transition-colors ${
          dragOver ? 'border-blue-500 bg-blue-50' : 'border-slate-300 bg-slate-50/60'
        }`}
      >
        <div className="flex flex-col items-center text-center mb-3">
          {uploadingCount > 0 ? (
            <Loader2 className="w-8 h-8 text-blue-600 animate-spin mb-1" />
          ) : (
            <UploadCloud className="w-8 h-8 text-blue-500 mb-1" />
          )}
          <p className="text-sm font-bold text-slate-800">
            {uploadingCount > 0
              ? `Uploading ${uploadingCount} photo${uploadingCount > 1 ? 's' : ''}...`
              : `Add photo to ${MEAL_LABELS[activeMeal]}`}
          </p>
          <p className="text-[0.7rem] text-slate-500 hidden md:block">or drag &amp; drop images here</p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white font-bold py-3.5 rounded-xl text-sm shadow-xs transition cursor-pointer"
          >
            <Camera className="w-5 h-5" /> Camera
          </button>
          <button
            type="button"
            onClick={() => galleryRef.current?.click()}
            className="flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-900 active:scale-[0.98] text-white font-bold py-3.5 rounded-xl text-sm shadow-xs transition cursor-pointer"
          >
            <ImagePlus className="w-5 h-5" /> Gallery
          </button>
        </div>

        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => { handleFiles(e.target.files); e.target.value = ''; }}
        />
        <input
          ref={galleryRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => { handleFiles(e.target.files); e.target.value = ''; }}
        />
      </div>

      {/* Photos for the active meal */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
          {MEAL_LABELS[activeMeal]} photos
        </span>
        <span className="text-xs text-slate-400 font-semibold">{mealPhotos.length}</span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-6 text-xs text-slate-400 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading photos...
        </div>
      ) : mealPhotos.length === 0 ? (
        <div className="text-center py-5 px-4 text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
          No photos for {MEAL_LABELS[activeMeal]} yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {mealPhotos.map((p) => (
            <PhotoCard
              key={p.id}
              photo={p}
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
};
