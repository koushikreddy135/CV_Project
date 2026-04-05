import { useRef, useEffect, useCallback } from 'react';

export type Position = { x: number; y: number };

export interface Stroke {
  id: string;
  type: 'FREEHAND' | 'CIRCLE' | 'RECTANGLE';
  color: string;
  size: number;
  points: Position[];
  isSelected?: boolean;
  scale?: number;
}

export const useCanvasDrawing = (color: string, size: number) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const contextRef = useRef<CanvasRenderingContext2D | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const dprRef = useRef<number>(1);
  
  const activeStrokeRef = useRef<Stroke | null>(null);
  const selectedStrokeIndexRef = useRef<number>(-1);
  const previousMovePosRef = useRef<Position | null>(null);

  // Pointer visualization
  const pointerPosRef = useRef<Position | null>(null);
  const pointerModeRef = useRef<'DRAW' | 'MOVE' | 'ERASE' | 'NONE'>('NONE');

  useEffect(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    
    dprRef.current = window.devicePixelRatio || 1;
    const dpr = dprRef.current;
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    contextRef.current = ctx;
    
    const handleResize = () => {
      if(!canvasRef.current || !contextRef.current) return;
      canvasRef.current.width = window.innerWidth * dpr;
      canvasRef.current.height = window.innerHeight * dpr;
      contextRef.current.scale(dpr, dpr);
      contextRef.current.lineCap = 'round';
      contextRef.current.lineJoin = 'round';
    };
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const distToSegment = (p: Position, v: Position, w: Position) => {
    const l2 = (w.x - v.x)**2 + (w.y - v.y)**2;
    if (l2 === 0) return Math.sqrt((p.x - v.x)**2 + (p.y - v.y)**2);
    let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
    t = Math.max(0, Math.min(1, t));
    const pointX = v.x + t * (w.x - v.x);
    const pointY = v.y + t * (w.y - v.y);
    return Math.sqrt((p.x - pointX)**2 + (p.y - pointY)**2);
  };

  const getStrokeDist = (pos: Position, stroke: Stroke) => {
    // 1. Account for Scale by transforming pos into the stroke's unscaled local coordinate system
    let minX=Infinity, maxX=-Infinity, minY=Infinity, maxY=-Infinity;
    stroke.points.forEach(p => {
      if(p.x<minX)minX=p.x; if(p.x>maxX)maxX=p.x;
      if(p.y<minY)minY=p.y; if(p.y>maxY)maxY=p.y;
    });
    let cx = (minX+maxX)/2;
    let cy = (minY+maxY)/2;
    if (stroke.type === 'CIRCLE' && stroke.points.length === 2) {
      cx = stroke.points[0].x;
      cy = stroke.points[0].y;
    }

    const scale = stroke.scale || 1;
    // Inverse scale the pointer position relative to centroid
    const localPos = {
       x: (pos.x - cx) / scale + cx,
       y: (pos.y - cy) / scale + cy
    };

    let localMinDist = Infinity;

    if (stroke.type === 'CIRCLE' && stroke.points.length === 2) {
      const [p1, p2] = stroke.points;
      const radius = Math.sqrt((p2.x - p1.x)**2 + (p2.y - p1.y)**2);
      const distToCenter = Math.sqrt((localPos.x - p1.x)**2 + (localPos.y - p1.y)**2);
      // Distance to perimeter
      localMinDist = Math.abs(distToCenter - radius);
    } 
    else if (stroke.type === 'RECTANGLE' && stroke.points.length === 2) {
      const [p1, p2] = stroke.points;
      const rx = Math.min(p1.x, p2.x);
      const ry = Math.min(p1.y, p2.y);
      const rw = Math.abs(p2.x - p1.x);
      const rh = Math.abs(p2.y - p1.y);
      
      // Distance to rectangular perimeter
      const dx = Math.max(rx - localPos.x, 0, localPos.x - (rx + rw));
      const dy = Math.max(ry - localPos.y, 0, localPos.y - (ry + rh));
      localMinDist = Math.sqrt(dx*dx + dy*dy);
      // If inside the rectangle, dx and dy are 0.
    } 
    else {
      // FREEHAND
      if (stroke.points.length === 1) {
        localMinDist = Math.sqrt((localPos.x - stroke.points[0].x)**2 + (localPos.y - stroke.points[0].y)**2);
      } else {
        for (let i = 0; i < stroke.points.length - 1; i++) {
          const d = distToSegment(localPos, stroke.points[i], stroke.points[i+1]);
          if (d < localMinDist) localMinDist = d;
        }
      }
    }

    return localMinDist * scale;
  };

  const initialMoveDistanceRef = useRef<number | null>(null);
  const initialStrokeScaleRef = useRef<number>(1);

  const handlePointer = useCallback((pos: Position, mode: 'DRAW' | 'MOVE' | 'ERASE' | 'NONE', shapeMode: 'FREEHAND' | 'CIRCLE' | 'RECTANGLE', distance?: number) => {
    pointerPosRef.current = pos;
    pointerModeRef.current = mode;

    if (mode === 'DRAW') {
      // Clear selection
      selectedStrokeIndexRef.current = -1;
      strokesRef.current.forEach(s => s.isSelected = false);
      previousMovePosRef.current = null;
      initialMoveDistanceRef.current = null;

      if (!activeStrokeRef.current) {
        activeStrokeRef.current = {
          id: Date.now().toString(),
          type: shapeMode,
          color,
          size,
          points: [pos],
          scale: 1,
        };
        strokesRef.current.push(activeStrokeRef.current);
      } else {
        if (shapeMode === 'FREEHAND') {
          const points = activeStrokeRef.current.points;
          const lastPoint = points[points.length - 1];
          // Smoothing: only add point if it moved at least 2 pixels
          if (Math.abs(lastPoint.x - pos.x) > 2 || Math.abs(lastPoint.y - pos.y) > 2) {
            activeStrokeRef.current.points.push(pos);
          }
        } else {
          // Keep only start and end points for shapes
          if (activeStrokeRef.current.points.length === 1) {
            activeStrokeRef.current.points.push(pos);
          } else {
            activeStrokeRef.current.points[1] = pos;
          }
        }
      }
    } 
    else if (mode === 'ERASE') {
      activeStrokeRef.current = null;
      selectedStrokeIndexRef.current = -1;
      strokesRef.current.forEach(s => s.isSelected = false);
      previousMovePosRef.current = null;
      initialMoveDistanceRef.current = null;

      const eraseRadius = size * 8; // Large radius for palm
      strokesRef.current = strokesRef.current.filter(stroke => {
        const d = getStrokeDist(pos, stroke);
        return d > eraseRadius; // remove if within radius
      });
    }
    else if (mode === 'MOVE') {
      activeStrokeRef.current = null;

      // Unselect all first unless we are actively dragging one
      if (selectedStrokeIndexRef.current === -1) {
        let closestIndex = -1;
        let minDist = Infinity;
        strokesRef.current.forEach((stroke, idx) => {
          const d = getStrokeDist(pos, stroke);
          if (d < minDist && d < 40) { // Selection threshold 40px
            minDist = d;
            closestIndex = idx;
          }
        });

        strokesRef.current.forEach(s => s.isSelected = false);
        if (closestIndex !== -1) {
          strokesRef.current[closestIndex].isSelected = true;
          selectedStrokeIndexRef.current = closestIndex;
          previousMovePosRef.current = pos;
          initialMoveDistanceRef.current = distance || null;
          initialStrokeScaleRef.current = strokesRef.current[closestIndex].scale || 1;
        }
      } else {
        // We are dragging
        const stroke = strokesRef.current[selectedStrokeIndexRef.current];
        if (previousMovePosRef.current) {
          const dx = pos.x - previousMovePosRef.current.x;
          const dy = pos.y - previousMovePosRef.current.y;
          if (stroke) {
             stroke.points.forEach(p => { p.x += dx; p.y += dy; });
             // Apply resizing if we have distance
             if (distance && initialMoveDistanceRef.current) {
                 const scaleRatio = distance / initialMoveDistanceRef.current;
                 stroke.scale = initialStrokeScaleRef.current * scaleRatio;
             }
          }
        }
        previousMovePosRef.current = pos;
      }
    }
  }, [color, size]);

  const stopPointer = useCallback(() => {
    activeStrokeRef.current = null;
    previousMovePosRef.current = null;
    pointerPosRef.current = null;
    pointerModeRef.current = 'NONE';
    // Do NOT clear selection here, to let user see selection after letting go.
  }, []);

  const render = useCallback(() => {
    if (!contextRef.current || !canvasRef.current) return;
    const ctx = contextRef.current;
    
    // Clear canvas
    ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);

    // Draw all strokes
    strokesRef.current.forEach(stroke => {
      if (stroke.points.length === 0) return;
      
      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Find centroid to scale accurately
      let minX=Infinity, maxX=-Infinity, minY=Infinity, maxY=-Infinity;
      stroke.points.forEach(p => {
        if(p.x<minX)minX=p.x; if(p.x>maxX)maxX=p.x;
        if(p.y<minY)minY=p.y; if(p.y>maxY)maxY=p.y;
      });
      let cx = (minX+maxX)/2;
      let cy = (minY+maxY)/2;
      
      if (stroke.type === 'CIRCLE' && stroke.points.length === 2) {
          cx = stroke.points[0].x;
          cy = stroke.points[0].y;
      }

      ctx.translate(cx, cy);
      const scale = stroke.scale || 1;
      ctx.scale(scale, scale);
      ctx.translate(-cx, -cy);

      if (stroke.type === 'FREEHAND' || !stroke.type) {
        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let i = 1; i < stroke.points.length; i++) {
          const xc = (stroke.points[i].x + stroke.points[i - 1].x) / 2;
          const yc = (stroke.points[i].y + stroke.points[i - 1].y) / 2;
          ctx.quadraticCurveTo(stroke.points[i - 1].x, stroke.points[i - 1].y, xc, yc);
        }
        ctx.lineTo(stroke.points[stroke.points.length - 1].x, stroke.points[stroke.points.length - 1].y);
      } else if (stroke.type === 'RECTANGLE' && stroke.points.length === 2) {
        const [p1, p2] = stroke.points;
        ctx.rect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
      } else if (stroke.type === 'CIRCLE' && stroke.points.length === 2) {
        const [p1, p2] = stroke.points;
        const radius = Math.sqrt((p2.x - p1.x)**2 + (p2.y - p1.y)**2);
        ctx.arc(p1.x, p1.y, radius, 0, 2 * Math.PI);
      }
      
      ctx.stroke();

      // Highlight if selected
      if (stroke.isSelected) {
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = stroke.size + 4;
        ctx.setLineDash([8, 8]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    });

    // The pointer cursor is now handled externally in Whiteboard.tsx
  }, [color, size]);

  const clearCanvas = useCallback(() => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    selectedStrokeIndexRef.current = -1;
  }, []);

  const saveCanvas = useCallback(() => {
    if (!canvasRef.current) return;
    
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = canvasRef.current.width;
    tempCanvas.height = canvasRef.current.height;
    const tempCtx = tempCanvas.getContext('2d');
    if(tempCtx) {
      tempCtx.fillStyle = document.documentElement.classList.contains('dark') ? '#0f172a' : '#f8fafc';
      tempCtx.fillRect(0,0, tempCanvas.width, tempCanvas.height);
      tempCtx.drawImage(canvasRef.current, 0, 0);
      
      const link = document.createElement('a');
      link.download = 'whiteboard.png';
      link.href = tempCanvas.toDataURL('image/png');
      link.click();
    }
  }, []);

  const deselectAll = useCallback(() => {
    selectedStrokeIndexRef.current = -1;
    strokesRef.current.forEach(s => s.isSelected = false);
    previousMovePosRef.current = null;
    initialMoveDistanceRef.current = null;
  }, []);

  return { canvasRef, handlePointer, stopPointer, render, clearCanvas, saveCanvas, deselectAll };
};
