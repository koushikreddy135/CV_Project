import type { FC } from 'react';
import { Palette, Gamepad2, Settings } from 'lucide-react';

interface Props {
  onNavigate: (page: 'WHITEBOARD' | 'RPS') => void;
}

export const LandingPage: FC<Props> = ({ onNavigate }) => {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center p-8 transition-colors duration-300">
      
      <div className="absolute top-6 right-6">
        <button 
          onClick={() => document.documentElement.classList.toggle('dark')}
          className="p-3 text-slate-500 hover:text-slate-900 dark:hover:text-amber-500 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-full transition-all"
        >
          <Settings size={24} />
        </button>
      </div>

      <div className="max-w-4xl w-full text-center mb-16 space-y-4">
        <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight">
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-rose-500">Computer vision?</span>
        </h1>
        <p className="text-xl text-slate-600 dark:text-slate-400">
          Just to have fun
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-8 max-w-4xl w-full">
        <button 
          onClick={() => onNavigate('WHITEBOARD')}
          className="group relative h-80 rounded-3xl p-8 bg-white dark:bg-slate-900 shadow-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-500 transition-all duration-500 flex flex-col justify-end text-left overflow-hidden hover:scale-105"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-blue-100/50 to-transparent dark:from-blue-900/20 dark:to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
          <Palette size={48} className="absolute top-8 left-8 text-blue-500" />
          <div className="relative z-10">
            <h2 className="text-3xl font-bold mb-2">AI Whiteboard</h2>
            <p className="text-slate-500 dark:text-slate-400">
              Draw, erase, and transform things using hand gestures. 
            </p>
          </div>
        </button>

        <button 
          onClick={() => onNavigate('RPS')}
          className="group relative h-80 rounded-3xl p-8 bg-white dark:bg-slate-900 shadow-xl border border-slate-200 dark:border-slate-800 hover:border-rose-500 dark:hover:border-rose-500 transition-all duration-500 flex flex-col justify-end text-left overflow-hidden hover:scale-105"
        >
          <div className="absolute inset-0 bg-gradient-to-bl from-rose-100/50 to-transparent dark:from-rose-900/20 dark:to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
          <Gamepad2 size={48} className="absolute top-8 right-8 text-rose-500" />
          <div className="relative z-10">
            <h2 className="text-3xl font-bold mb-2">Rock Paper Scissors</h2>
            <p className="text-slate-500 dark:text-slate-400">
              Classic Rock Paper Scissors
            </p>
          </div>
        </button>
      </div>

    </div>
  );
};
