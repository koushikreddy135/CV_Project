import { useEffect, useRef, useState, useCallback } from 'react';
import type { FC } from 'react';
import { useHandTracking } from '../hooks/useHandTracking';
import { useCanvasDrawing } from '../hooks/useCanvasDrawing';
import { detectGesture } from '../utils/gestureDetector';
import type { GestureState } from '../utils/gestureDetector';
import { TopBar } from './TopBar';
import type { ShapeMode } from './TopBar';

export const Whiteboard: FC<{ onBack: () => void }> = ({ onBack }) => {
  const { videoRef, handLandmarker, isReady, startWebcam, stopWebcam } = useHandTracking();
  const [size, setSize] = useState(5);
  const [mode, setMode] = useState<GestureState>('NONE');
  const [shapeMode, setShapeMode] = useState<ShapeMode>('FREEHAND');
  const [showWebcam, setShowWebcam] = useState(true);
  const [canvasColor, setCanvasColor] = useState('#3b82f6');
  
  const { canvasRef, handlePointer, stopPointer, render, clearCanvas, saveCanvas, deselectAll } = useCanvasDrawing(canvasColor, size);
  
  const requestRef = useRef<number>(0);
  const pinchActiveRef = useRef<boolean>(false);
  const lastHandPosRef = useRef<{x: number, y: number} | null>(null);
  const noneFrameCountRef = useRef<number>(0);
  const trackingCanvasRef = useRef<HTMLCanvasElement>(null);
  const lastModeRef = useRef<GestureState>('NONE');

  useEffect(() => {
    startWebcam();
    
    const handleResize = () => {
      if (trackingCanvasRef.current) {
        trackingCanvasRef.current.width = window.innerWidth * window.devicePixelRatio;
        trackingCanvasRef.current.height = window.innerHeight * window.devicePixelRatio;
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    return () => {
       stopWebcam();
       window.removeEventListener('resize', handleResize);
       if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [startWebcam, stopWebcam]);

  const processFrame = useCallback(() => {
    if (!videoRef.current || !handLandmarker) return;

    if (videoRef.current.readyState >= 2) {
      let startTimeMs = performance.now();
      const results = handLandmarker.detectForVideo(videoRef.current, startTimeMs);

      if (results.landmarks && results.landmarks.length > 0) {
        // Find the hand closest to the last known position to prevent hand swapping jitter
        let bestHand = results.landmarks[0];
        if (results.landmarks.length > 1 && lastHandPosRef.current) {
           const dist0 = Math.abs(results.landmarks[0][0].x - lastHandPosRef.current.x);
           const dist1 = Math.abs(results.landmarks[1][0].x - lastHandPosRef.current.x);
           if (dist1 < dist0) {
              bestHand = results.landmarks[1];
           }
        }
        lastHandPosRef.current = { x: bestHand[0].x, y: bestHand[0].y };

        const landmarks = bestHand;
        const gestureInfo = detectGesture(landmarks);
        
        // Use normalized coordinates from the gesture detector to get mapped pixel positions
        const actionX = (1 - gestureInfo.x) * window.innerWidth;
        const actionY = gestureInfo.y * window.innerHeight;

        const rawState = gestureInfo.state;
        const debouncedState = (noneFrameCountRef.current > 0 && noneFrameCountRef.current < 6) ? lastModeRef.current : rawState;

        if (debouncedState !== lastModeRef.current) {
          lastModeRef.current = debouncedState;
          setMode(debouncedState);
        }

        let strokesModified = false;

        if (rawState === 'DRAW' || rawState === 'ERASE' || rawState === 'MOVE') {
          pinchActiveRef.current = false;
          noneFrameCountRef.current = 0;
          // Note: we'll update useCanvasDrawing immediately after this to accept shapeMode and distance
          handlePointer({ x: actionX, y: actionY }, rawState as 'DRAW' | 'MOVE' | 'ERASE', shapeMode, gestureInfo.distance);
          strokesModified = true;
        } else if (gestureInfo.state === 'PINCH') {
          noneFrameCountRef.current = 0;
          if (!pinchActiveRef.current) {
            pinchActiveRef.current = true;
            // Generate synthetic click
             const el = document.elementFromPoint(actionX, actionY);
            if (el && el instanceof HTMLElement) {
              el.click();
            }
          }
          strokesModified = true;
          stopPointer(); // No drawing logic while pinching UI
        } else if (gestureInfo.state === 'DESELECT') {
          pinchActiveRef.current = false;
          noneFrameCountRef.current = 0;
          deselectAll();
          stopPointer();
          strokesModified = true;
        } else {
          pinchActiveRef.current = false;
          noneFrameCountRef.current++;
          if (noneFrameCountRef.current === 6) { // Exactly 6 to run once
            stopPointer();
            strokesModified = true;
          }
        }

        if (strokesModified) render();

        // Overlay hand landmarks directly on the tracking canvas so user can see them
        if (trackingCanvasRef.current) {
          const ctx = trackingCanvasRef.current.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, trackingCanvasRef.current.width, trackingCanvasRef.current.height);
            ctx.fillStyle = '#f59e0b'; // Amber 500 for joints
            ctx.strokeStyle = '#fbfbfb'; // White skeletal lines
            ctx.lineWidth = 4 * window.devicePixelRatio;

            // Draw skeletal connections
            const connections = [
              [0,1],[1,2],[2,3],[3,4],
              [0,5],[5,6],[6,7],[7,8],
              [9,10],[10,11],[11,12],
              [13,14],[14,15],[15,16],
              [17,18],[18,19],[19,20],
              [5,9],[9,13],[13,17],[0,17]
            ];
            
            ctx.beginPath();
            connections.forEach(([i, j]) => {
                const px1 = (1 - landmarks[i].x) * trackingCanvasRef.current!.width;
                const py1 = landmarks[i].y * trackingCanvasRef.current!.height;
                const px2 = (1 - landmarks[j].x) * trackingCanvasRef.current!.width;
                const py2 = landmarks[j].y * trackingCanvasRef.current!.height;
                ctx.moveTo(px1, py1);
                ctx.lineTo(px2, py2);
            });
            ctx.stroke();

            // Draw joints
            landmarks.forEach((p) => {
                const px = (1 - p.x) * trackingCanvasRef.current!.width;
                const py = p.y * trackingCanvasRef.current!.height;
                ctx.beginPath();
                ctx.arc(px, py, 5 * window.devicePixelRatio, 0, 2 * Math.PI);
                ctx.fill();
            });

            // Draw pointer cursor manually here to completely detach 60fps tracking from Drawing Canvas
            ctx.beginPath();
            if (gestureInfo.state === 'ERASE') {
              ctx.arc(actionX * window.devicePixelRatio, actionY * window.devicePixelRatio, size * 8 * window.devicePixelRatio, 0, Math.PI * 2);
              ctx.fillStyle = 'rgba(244, 63, 94, 0.2)';
              ctx.fill();
              ctx.strokeStyle = '#f43f5e';
              ctx.stroke();
            } else if (gestureInfo.state === 'MOVE') {
              ctx.arc(actionX * window.devicePixelRatio, actionY * window.devicePixelRatio, 20 * window.devicePixelRatio, 0, Math.PI * 2);
              ctx.strokeStyle = '#10b981';
              ctx.setLineDash([5, 5]);
              ctx.stroke();
              ctx.setLineDash([]);
            } else if (gestureInfo.state === 'DRAW') {
              ctx.arc(actionX * window.devicePixelRatio, actionY * window.devicePixelRatio, (size / 2 + 2) * window.devicePixelRatio, 0, Math.PI * 2);
              ctx.fillStyle = canvasColor;
              ctx.fill();
            }
          }
        }

      } else {
        setMode('NONE');
        stopPointer();
        render(); // Render scene with no active interaction points
      }
    }

    requestRef.current = requestAnimationFrame(processFrame);
  }, [handLandmarker, handlePointer, stopPointer, render, canvasRef, shapeMode, deselectAll]);

  useEffect(() => {
    if (isReady) {
      requestRef.current = requestAnimationFrame(processFrame);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isReady, processFrame]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-50 dark:bg-slate-950 transition-colors duration-300">
      <TopBar
        color={canvasColor}
        setColor={setCanvasColor}
        size={size}
        setSize={setSize}
        mode={mode}
        shapeMode={shapeMode}
        setShapeMode={setShapeMode}
        onClear={clearCanvas}
        onSave={saveCanvas}
        showWebcam={showWebcam}
        setShowWebcam={setShowWebcam}
        onBack={onBack}
      />
      
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={`absolute inset-0 w-full h-full object-cover -scale-x-100 transition-opacity duration-500 z-0 ${showWebcam ? 'opacity-30 dark:opacity-20' : 'opacity-0'}`}
      />
      
      {/* Drawing canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full z-10 pointer-events-none"
      />
      
      {/* Loading state overlay */}
      {!isReady && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-board-light dark:bg-board-dark">
          <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-500 rounded-full animate-spin mb-4" />
          <h2 className="text-xl font-medium text-slate-700 dark:text-slate-300 animate-pulse">Loading AI Models...</h2>
        </div>
      )}
    </div>
  );
};
