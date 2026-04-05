import type { NormalizedLandmark } from '@mediapipe/tasks-vision';

export type RPSMove = 'ROCK' | 'PAPER' | 'SCISSORS' | 'NONE';

export const detectRPSGesture = (landmarks: NormalizedLandmark[]): RPSMove => {
  if (!landmarks || landmarks.length !== 21) return 'NONE';

  const indexTip = landmarks[8];
  const middleTip = landmarks[12];
  const ringTip = landmarks[16];
  const pinkyTip = landmarks[20];

  const isIndexUp = indexTip.y < landmarks[6].y;
  const isMiddleUp = middleTip.y < landmarks[10].y;
  const isRingUp = ringTip.y < landmarks[14].y;
  const isPinkyUp = pinkyTip.y < landmarks[18].y;
  
  const fingersUpCount = [isIndexUp, isMiddleUp, isRingUp, isPinkyUp].filter(Boolean).length;

  // Paper: open palm
  if (fingersUpCount >= 3) return 'PAPER';
  
  // Rock: closed fist
  if (fingersUpCount === 0) return 'ROCK';
  
  // Scissors: Index and middle extended
  if (isIndexUp && isMiddleUp && !isRingUp && !isPinkyUp) return 'SCISSORS';

  return 'NONE';
};
