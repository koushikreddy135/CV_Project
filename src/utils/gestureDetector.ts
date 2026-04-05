import type { NormalizedLandmark } from '@mediapipe/tasks-vision';

export type GestureState = 'DRAW' | 'MOVE' | 'ERASE' | 'PINCH' | 'DESELECT' | 'NONE';

export interface GestureResult {
  state: GestureState;
  x: number;
  y: number;
  distance?: number;
}

export const detectGesture = (landmarks: NormalizedLandmark[]): GestureResult => {
  if (!landmarks || landmarks.length !== 21) return { state: 'NONE', x: 0, y: 0 };

  const indexTip = landmarks[8];
  const middleTip = landmarks[12];
  const ringTip = landmarks[16];
  const pinkyTip = landmarks[20];

  const isIndexUp = indexTip.y < landmarks[6].y;
  const isMiddleUp = middleTip.y < landmarks[10].y;
  const isRingUp = ringTip.y < landmarks[14].y;
  const isPinkyUp = pinkyTip.y < landmarks[18].y;
  
  const fingersUpCount = [isIndexUp, isMiddleUp, isRingUp, isPinkyUp].filter(Boolean).length;

  // DESELECT: Closed fist (0 fingers up)
  if (fingersUpCount === 0) {
    return { state: 'DESELECT', x: 0, y: 0 };
  }

  // PINCH: Calculate distance between thumb tip and index tip. If extremely close, it's a click.
  const thumbTip = landmarks[4];
  const pinchDist = Math.sqrt((thumbTip.x - indexTip.x)**2 + (thumbTip.y - indexTip.y)**2);
  if (pinchDist < 0.05 && !isMiddleUp && !isRingUp && !isPinkyUp) {
    return {
      state: 'PINCH',
      x: (thumbTip.x + indexTip.x) / 2,
      y: (thumbTip.y + indexTip.y) / 2,
    };
  }

  // ERASE: 4 fingers up = open palm
  if (fingersUpCount >= 3 && isIndexUp && isMiddleUp) {
    return {
      state: 'ERASE',
      x: (indexTip.x + middleTip.x + ringTip.x + pinkyTip.x) / 4,
      y: (indexTip.y + middleTip.y + ringTip.y + pinkyTip.y) / 4,
    };
  }

  // MOVE: exactly 2 fingers up (index + middle)
  // Distance between Index and Middle generates the scaling factor parameter
  if (isIndexUp && isMiddleUp && !isRingUp && !isPinkyUp) {
    const moveDist = Math.sqrt((indexTip.x - middleTip.x)**2 + (indexTip.y - middleTip.y)**2);
    return {
      state: 'MOVE',
      x: (indexTip.x + middleTip.x) / 2,
      y: (indexTip.y + middleTip.y) / 2,
      distance: moveDist
    };
  }

  // DRAW: exactly 1 finger up (index)
  if (isIndexUp && !isMiddleUp && !isRingUp && !isPinkyUp) {
    return {
      state: 'DRAW',
      x: indexTip.x,
      y: indexTip.y,
    };
  }

  return { state: 'NONE', x: 0, y: 0 };
};
