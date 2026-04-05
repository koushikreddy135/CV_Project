import React from 'react';
import { Pencil, Move, Eraser, Trash2, Camera, Download, Moon, Sun, Circle, Square } from 'lucide-react';
import type { GestureState } from '../utils/gestureDetector';

export type ShapeMode = 'FREEHAND' | 'CIRCLE' | 'RECTANGLE';

interface TopBarProps {
  color: string;
  setColor: (color: string) => void;
  size: number;
  setSize: (size: number) => void;
  mode: GestureState;
  shapeMode: ShapeMode;
  setShapeMode: (s: ShapeMode) => void;
  onClear: () => void;
  onSave: () => void;
  showWebcam: boolean;
  setShowWebcam: (show: boolean) => void;
  onBack: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  color, setColor, size, setSize, mode, shapeMode, setShapeMode, onClear, onSave, showWebcam, setShowWebcam, onBack
}) => {
  const colors = ['#f43f5e', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#0f172a', '#ffffff'];

  const toggleTheme = () => {
    document.documentElement.classList.toggle('dark');
  };

  return (
    <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 flex items-center justify-between px-6 py-3 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-full shadow-lg gap-6 transition-colors duration-300">
      
      {/* Back button */}
      <button onClick={onBack} className="p-2 text-slate-500 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/30 rounded-full transition-colors" title="Hub">
         <span className="font-bold text-sm px-1">HUB</span>
      </button>

      <div className="w-px h-8 bg-slate-200 dark:bg-slate-700" />
      
      {/* Modes indicator */}
      <div className="flex items-center gap-2">
        <div className={`p-2 rounded-full transition-all ${mode === 'DRAW' ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-blue-400 scale-110' : 'text-slate-500'}`}>
          <Pencil size={20} />
        </div>
        <div className={`p-2 rounded-full transition-all ${mode === 'MOVE' ? 'bg-green-100 text-green-600 dark:bg-green-900/50 dark:text-green-400 scale-110' : 'text-slate-500'}`}>
          <Move size={20} />
        </div>
        <div className={`p-2 rounded-full transition-all ${mode === 'ERASE' ? 'bg-rose-100 text-rose-600 dark:bg-rose-900/50 dark:text-rose-400 scale-110' : 'text-slate-500'}`}>
          <Eraser size={20} />
        </div>
        <div className={`p-2 rounded-full transition-all ${mode === 'PINCH' ? 'bg-amber-100 text-amber-600 dark:bg-amber-900/50 dark:text-amber-400 scale-110' : 'text-slate-500'}`}>
          <div className="text-xs font-bold px-1">PINCH</div>
        </div>
      </div>

      <div className="w-px h-8 bg-slate-200 dark:bg-slate-700" />

      {/* Tools */}
      <div className="flex items-center gap-3">
        {colors.map((c) => (
          <button
            key={c}
            onClick={() => setColor(c)}
            className={`cursor-pointer color-btn w-8 h-8 rounded-full border-2 transition-transform hover:scale-110 ${color === c ? 'border-slate-400 scale-110 shadow-md' : 'border-slate-200 dark:border-slate-700'}`}
            style={{ backgroundColor: c }}
          />
        ))}
        
        <input
          type="range"
          min="2"
          max="30"
          value={size}
          onChange={(e) => setSize(parseInt(e.target.value))}
          className="size-btn w-24 ml-2 accent-blue-500 cursor-pointer"
        />
      </div>

      <div className="w-px h-8 bg-slate-200 dark:bg-slate-700" />

      {/* Shape Toggles */}
      <div className="flex items-center gap-2">
        <button onClick={() => setShapeMode('FREEHAND')} className={`shape-btn p-2 rounded-full transition-all ${shapeMode === 'FREEHAND' ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-blue-400 scale-110' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`} title="Freehand">
          <Pencil size={20} />
        </button>
        <button onClick={() => setShapeMode('CIRCLE')} className={`shape-btn p-2 rounded-full transition-all ${shapeMode === 'CIRCLE' ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-blue-400 scale-110' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`} title="Circle">
          <Circle size={20} />
        </button>
        <button onClick={() => setShapeMode('RECTANGLE')} className={`shape-btn p-2 rounded-full transition-all ${shapeMode === 'RECTANGLE' ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-blue-400 scale-110' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`} title="Rectangle">
          <Square size={20} />
        </button>
      </div>

      <div className="w-px h-8 bg-slate-200 dark:bg-slate-700" />

      {/* Actions */}
      <div className="flex items-center gap-2">
        <button onClick={onClear} className="clear-btn p-2 text-slate-500 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/30 rounded-full transition-colors" title="Clear Canvas">
          <Trash2 size={20} />
        </button>
        <button onClick={onSave} className="save-btn p-2 text-slate-500 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-full transition-colors" title="Save Image">
          <Download size={20} />
        </button>
        <button onClick={() => setShowWebcam(!showWebcam)} className={`webcam-btn p-2 rounded-full transition-colors ${showWebcam ? 'text-blue-500 bg-blue-50 dark:bg-blue-900/30' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`} title="Toggle Webcam">
          <Camera size={20} />
        </button>
        <button onClick={toggleTheme} className="theme-btn p-2 text-slate-500 hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-slate-800 rounded-full transition-colors" title="Toggle Theme">
          <Sun size={20} className="hidden dark:block" />
          <Moon size={20} className="block dark:hidden" />
        </button>
      </div>

    </div>
  );
};
