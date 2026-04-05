import { useEffect, useRef, useState, useCallback } from 'react';
import type { FC } from 'react';
import { useHandTracking } from '../hooks/useHandTracking';
import { detectRPSGesture } from '../utils/rpsDetector';
import type { RPSMove } from '../utils/rpsDetector';
import { ArrowLeft, Trophy } from 'lucide-react';

interface Props {
  onBack: () => void;
}

export const RPSGame: FC<Props> = ({ onBack }) => {
  const { videoRef, handLandmarker, isReady, startWebcam, stopWebcam } = useHandTracking();
  const requestRef = useRef<number>(0);

  const [p1Score, setP1Score] = useState(0);
  const [p2Score, setP2Score] = useState(0);
  const [p1Move, setP1Move] = useState<RPSMove>('NONE');
  const [p2Move, setP2Move] = useState<RPSMove>('NONE');
  const [gameStatus, setGameStatus] = useState<string>('Waiting for players...');
  const [matchWinner, setMatchWinner] = useState<string | null>(null);

  const lockTimerRef = useRef<number>(0);
  const p1History = useRef<RPSMove>('NONE');
  const p2History = useRef<RPSMove>('NONE');
  const [lockProgress, setLockProgress] = useState(0);
  const isEvaluatingRef = useRef(false);
  const lastFrameTimeRef = useRef<number>(0);

  useEffect(() => {
    startWebcam();
    return () => {
      stopWebcam();
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [startWebcam, stopWebcam]);

  const evaluateWinner = useCallback((m1: RPSMove, m2: RPSMove) => {
    if (m1 === m2) return 'TIE';
    if (m1 === 'ROCK' && m2 === 'SCISSORS') return 'P1';
    if (m1 === 'PAPER' && m2 === 'ROCK') return 'P1';
    if (m1 === 'SCISSORS' && m2 === 'PAPER') return 'P1';
    return 'P2';
  }, []);

  const processFrame = useCallback(() => {
    if (!videoRef.current || !handLandmarker) return;

    if (videoRef.current.readyState >= 2 && !isEvaluatingRef.current && !matchWinner) {
      const startTimeMs = performance.now();
      const delta = lastFrameTimeRef.current > 0 ? startTimeMs - lastFrameTimeRef.current : 16;
      lastFrameTimeRef.current = startTimeMs;
      
      const results = handLandmarker.detectForVideo(videoRef.current, startTimeMs);

      if (results.landmarks && results.landmarks.length === 2) {
        const h0 = results.landmarks[0];
        const h1 = results.landmarks[1];
        
        const h0x = h0.reduce((sum, p) => sum + p.x, 0) / 21;
        const h1x = h1.reduce((sum, p) => sum + p.x, 0) / 21;

        const p1Landmarks = h0x > h1x ? h0 : h1;
        const p2Landmarks = h0x > h1x ? h1 : h0;

        const m1 = detectRPSGesture(p1Landmarks);
        const m2 = detectRPSGesture(p2Landmarks);

        setP1Move(m1);
        setP2Move(m2);

        if (m1 !== 'NONE' && m2 !== 'NONE') {
          if (m1 === p1History.current && m2 === p2History.current) {
            lockTimerRef.current += delta;
            setLockProgress(Math.min(100, (lockTimerRef.current / 300) * 100));

            if (lockTimerRef.current >= 300) {
              isEvaluatingRef.current = true;
              const winner = evaluateWinner(m1, m2);
              
              if (winner === 'TIE') {
                setGameStatus('TIE!');
              } else if (winner === 'P1') {
                setGameStatus('PLAYER 1 WINS ROUND');
                setP1Score(s => s + 1);
              } else {
                setGameStatus('PLAYER 2 WINS ROUND');
                setP2Score(s => s + 1);
              }

              setTimeout(() => {
                isEvaluatingRef.current = false;
                lockTimerRef.current = 0;
                setLockProgress(0);
                p1History.current = 'NONE';
                p2History.current = 'NONE';
              }, 2000);
            } else {
              setGameStatus('HOLD...');
            }
          } else {
            lockTimerRef.current = 0;
            setLockProgress(0);
            p1History.current = m1;
            p2History.current = m2;
            setGameStatus('Hold your moves');
          }
        } else {
          lockTimerRef.current = 0;
          setLockProgress(0);
          setGameStatus('Ready?');
        }
      } else {
         setP1Move('NONE');
         setP2Move('NONE');
         lockTimerRef.current = 0;
         setLockProgress(0);
         setGameStatus('Waiting for 2 hands...');
      }
    }

    requestRef.current = requestAnimationFrame(processFrame);
  }, [handLandmarker, matchWinner, evaluateWinner]);

  useEffect(() => {
    if (isReady) {
      requestRef.current = requestAnimationFrame(processFrame);
    }
  }, [isReady, processFrame]);

  useEffect(() => {
    if (p1Score >= 3) setMatchWinner('Player 1');
    if (p2Score >= 3) setMatchWinner('Player 2');
  }, [p1Score, p2Score]);

  const resetMatch = () => {
    setP1Score(0);
    setP2Score(0);
    setMatchWinner(null);
    setGameStatus('Waiting for 2 hands...');
  };

  const moveEmojis: Record<RPSMove, string> = {
    ROCK: '✊', PAPER: '✋', SCISSORS: '✌️', NONE: '?'
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-900 text-slate-100 flex flex-col items-center">
      <div className="absolute top-4 left-4 z-50">
        <button onClick={onBack} className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-rose-600 rounded-full transition-colors text-sm font-bold tracking-wide shadow-lg">
          <ArrowLeft size={16} /> HUB
        </button>
      </div>

      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="absolute inset-0 w-full h-full object-cover scale-x-[-1]"
      />

      {matchWinner ? (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-slate-900/90 backdrop-blur-md">
          <Trophy size={100} className="text-amber-400 animate-bounce mb-8" />
          <h1 className="text-7xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-amber-200 to-amber-500 mb-4 tracking-tighter">
            {matchWinner} WINS!
          </h1>
          <button onClick={resetMatch} className="mt-8 px-8 py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-full font-bold text-xl tracking-wide transition-all shadow-xl hover:scale-110">
            PLAY AGAIN
          </button>
        </div>
      ) : (
        <div className="absolute inset-x-0 bottom-12 z-40 flex flex-col items-center gap-8">
          
          <div className="bg-slate-800/80 backdrop-blur-md border border-slate-700 rounded-full px-12 py-4 shadow-xl text-center">
             <h2 className="text-3xl font-black uppercase tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-white to-slate-400">
               {gameStatus}
             </h2>
             <div className="h-2 w-full bg-slate-900 rounded-full mt-3 overflow-hidden">
                <div className="h-full bg-blue-500 transition-all duration-75" style={{ width: `${lockProgress}%` }} />
             </div>
          </div>

          <div className="flex items-end justify-center w-full max-w-6xl gap-12 px-8">
            <div className="flex-1 bg-gradient-to-t from-blue-900/80 to-transparent p-8 rounded-3xl border border-blue-500/30 flex flex-col items-center">
              <span className="text-8xl mb-4 transform scale-x-[-1]">{moveEmojis[p1Move]}</span>
              <h3 className="text-2xl font-bold text-blue-200">PLAYER 1</h3>
              <p className="text-6xl font-black mt-2">{p1Score}</p>
            </div>
            
            <div className="flex-1 bg-gradient-to-t from-rose-900/80 to-transparent p-8 rounded-3xl border border-rose-500/30 flex flex-col items-center">
              <span className="text-8xl mb-4">{moveEmojis[p2Move]}</span>
              <h3 className="text-2xl font-bold text-rose-200">PLAYER 2</h3>
              <p className="text-6xl font-black mt-2">{p2Score}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
