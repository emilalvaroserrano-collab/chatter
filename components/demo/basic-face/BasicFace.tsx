/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { RefObject, useEffect, useState, useRef } from 'react';

import { renderBasicFace, MusicalNote } from './basic-face-render';

import useFace from '../../../hooks/demo/use-face';
import useHover from '../../../hooks/demo/use-hover';
import useTilt from '../../../hooks/demo/use-tilt';
import { useLiveAPIContext } from '../../../contexts/LiveAPIContext';
import { useSinging } from '@/lib/state';

// Minimum volume level that indicates audio output is occurring
const AUDIO_OUTPUT_DETECTION_THRESHOLD = 0.05;

// Amount of delay between end of audio output and setting talking state to false
const TALKING_STATE_COOLDOWN_MS = 2000;

const NOTE_SYMBOLS = ['♪', '♫', '♬', '♩', '𝅘𝅥𝅯', '♭', '♯'];
const NOTE_COLORS = ['#ff4081', '#00e5ff', '#ffeb3b', '#76ff03', '#e040fb', '#ff9100', '#ffffff'];

const WINTER_SYMBOLS = ['❄', '❅', '❆', '⛄', '✨', '♪', '♫'];
const WINTER_COLORS = ['#ffffff', '#a1e4f2', '#e0f7fa', '#80d8ff', '#b3e5fc', '#ffffff'];

type BasicFaceProps = {
  /** The canvas element on which to render the face. */
  canvasRef: RefObject<HTMLCanvasElement | null>;
  /** The radius of the face. */
  radius?: number;
  /** The color of the face. */
  color?: string;
};

export default function BasicFace({
  canvasRef,
  radius = 250,
  color,
}: BasicFaceProps) {
  const timeoutRef = useRef<NodeJS.Timeout>(null);
  const notesRef = useRef<MusicalNote[]>([]);
  const animFrameRef = useRef<number>(-1);

  // Audio output volume
  const { volume } = useLiveAPIContext();
  const { isSinging, songTheme } = useSinging();

  const isWinter = songTheme === 'winter';

  // Talking state
  const [isTalking, setIsTalking] = useState(false);

  const [scale, setScale] = useState(0.1);

  // Face state
  const { eyeScale, mouthScale } = useFace();
  const hoverPosition = useHover();
  const tiltAngle = useTilt({
    maxAngle: isSinging ? 8 : 5,
    speed: isSinging ? 0.12 : 0.075,
    isActive: isTalking || isSinging,
  });

  useEffect(() => {
    function calculateScale() {
      setScale(Math.min(window.innerWidth, window.innerHeight) / 1000);
    }
    window.addEventListener('resize', calculateScale);
    calculateScale();
    return () => window.removeEventListener('resize', calculateScale);
  }, []);

  // Detect whether the agent is talking based on audio output volume
  useEffect(() => {
    if (volume > AUDIO_OUTPUT_DETECTION_THRESHOLD) {
      setIsTalking(true);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(
        () => setIsTalking(false),
        TALKING_STATE_COOLDOWN_MS
      );
    }
  }, [volume]);

  // Musical note / snowflake particles animation loop
  useEffect(() => {
    let lastSpawn = 0;

    const updateNotes = (now: number) => {
      const canvas = canvasRef.current;
      const width = canvas ? canvas.width : 500;
      const height = canvas ? canvas.height : 500;

      // Spawn new notes if agent is singing or actively speaking with good volume
      const shouldSpawn = isSinging || (isTalking && volume > 0.08);
      const spawnInterval = isSinging ? 130 : 260;

      const activeSymbols = isWinter ? WINTER_SYMBOLS : NOTE_SYMBOLS;
      const activeColors = isWinter ? WINTER_COLORS : NOTE_COLORS;

      if (shouldSpawn && now - lastSpawn > spawnInterval && notesRef.current.length < 28) {
        lastSpawn = now;
        // Spawn around face edge
        const angle = Math.random() * Math.PI * 2;
        const dist = (width / 2) * (0.8 + Math.random() * 0.35);
        const spawnX = width / 2 + Math.cos(angle) * dist;
        const spawnY = height / 2 + Math.sin(angle) * dist;

        notesRef.current.push({
          x: spawnX,
          y: spawnY,
          char: activeSymbols[Math.floor(Math.random() * activeSymbols.length)],
          size: Math.floor(16 + Math.random() * 20 * scale * 2),
          speedY: isWinter ? 0.8 + Math.random() * 1.8 : 1.2 + Math.random() * 2.2,
          driftX: isWinter ? (Math.random() - 0.5) * 2.2 : (Math.random() - 0.5) * 1.5,
          opacity: 1,
          color: activeColors[Math.floor(Math.random() * activeColors.length)],
        });
      }

      // Update positions
      notesRef.current = notesRef.current
        .map(note => ({
          ...note,
          y: note.y - note.speedY,
          x: note.x + note.driftX,
          opacity: note.opacity - (isWinter ? 0.012 : 0.016),
        }))
        .filter(note => note.opacity > 0 && note.y > -20);

      // Re-render face with updated notes
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        renderBasicFace({
          ctx,
          mouthScale,
          eyeScale,
          color,
          isSinging,
          isWinter,
          notes: notesRef.current,
          volume,
        });
      }

      animFrameRef.current = requestAnimationFrame(updateNotes);
    };

    animFrameRef.current = requestAnimationFrame(updateNotes);
    return () => {
      cancelAnimationFrame(animFrameRef.current);
    };
  }, [canvasRef, isSinging, isTalking, volume, mouthScale, eyeScale, color, scale, isWinter]);

  return (
    <div className="face-wrapper">
      <canvas
        className="basic-face"
        ref={canvasRef}
        width={radius * 2 * scale}
        height={radius * 2 * scale}
        style={{
          display: 'block',
          borderRadius: '50%',
          transform: `translateY(${hoverPosition}px) rotate(${tiltAngle}deg)`,
        }}
      />
    </div>
  );
}

