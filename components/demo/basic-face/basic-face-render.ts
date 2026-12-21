/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
export type MusicalNote = {
  x: number;
  y: number;
  char: string;
  size: number;
  speedY: number;
  driftX: number;
  opacity: number;
  color: string;
};

type BasicFaceProps = {
  ctx: CanvasRenderingContext2D;
  mouthScale: number;
  eyeScale: number;
  color?: string;
  isSinging?: boolean;
  isWinter?: boolean;
  notes?: MusicalNote[];
  volume?: number;
};

const eye = (
  ctx: CanvasRenderingContext2D,
  pos: [number, number],
  radius: number,
  scaleY: number
) => {
  ctx.save();
  ctx.translate(pos[0], pos[1]);
  ctx.scale(1, scaleY);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.restore();
  ctx.fill();
};

export function renderBasicFace(props: BasicFaceProps) {
  const {
    ctx,
    eyeScale: eyesOpenness,
    mouthScale: mouthOpenness,
    color,
    isSinging,
    isWinter,
    notes = [],
    volume = 0,
  } = props;
  const { width, height } = ctx.canvas;

  // Clear the canvas
  ctx.clearRect(0, 0, width, height);

  // Render background floating musical notes / snowflakes
  notes.forEach(note => {
    ctx.save();
    ctx.font = `bold ${note.size}px 'Space Mono', sans-serif`;
    ctx.fillStyle = note.color;
    ctx.globalAlpha = note.opacity;
    ctx.shadowColor = isWinter ? '#80d8ff' : note.color;
    ctx.shadowBlur = isWinter ? 12 : 8;
    ctx.fillText(note.char, note.x, note.y);
    ctx.restore();
  });

  // Musical / Winter halo pulse ring
  if (volume > 0.05 || isSinging) {
    ctx.save();
    const haloRadius = width / 2 - 12 + Math.min(24, volume * 40);
    const grad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      width / 2 - 25,
      width / 2,
      height / 2,
      haloRadius
    );
    if (isWinter) {
      grad.addColorStop(0, '#80d8ff');
      grad.addColorStop(0.4, 'rgba(161, 228, 242, 0.7)');
      grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.5)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    } else {
      grad.addColorStop(0, color || '#4285f4');
      grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.4)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, haloRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Draw the background face circle
  ctx.save();
  ctx.fillStyle = color || 'white';
  ctx.beginPath();
  ctx.arc(width / 2, height / 2, width / 2 - 20, 0, Math.PI * 2);
  ctx.fill();

  // Subtle inner face highlight
  const innerShine = ctx.createLinearGradient(
    width / 2,
    20,
    width / 2,
    height - 20
  );
  innerShine.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
  innerShine.addColorStop(0.6, 'rgba(255, 255, 255, 0)');
  innerShine.addColorStop(1, 'rgba(0, 0, 0, 0.15)');
  ctx.fillStyle = innerShine;
  ctx.beginPath();
  ctx.arc(width / 2, height / 2, width / 2 - 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const eyesCenter = [width / 2, height / 2.425];
  const eyesOffset = width / 15;
  const eyeRadius = width / 30;
  const eyesPosition: Array<[number, number]> = [
    [eyesCenter[0] - eyesOffset, eyesCenter[1]],
    [eyesCenter[0] + eyesOffset, eyesCenter[1]],
  ];

  // Draw the eyes (joyful arched squint when singing happily)
  ctx.fillStyle = 'black';
  if (isSinging && volume > 0.08) {
    // Happy musical singing eye crescents
    ctx.lineWidth = width / 60;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'black';
    eyesPosition.forEach(pos => {
      ctx.beginPath();
      ctx.arc(pos[0], pos[1], eyeRadius * 1.1, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    });
  } else {
    eye(ctx, eyesPosition[0], eyeRadius, eyesOpenness + 0.1);
    eye(ctx, eyesPosition[1], eyeRadius, eyesOpenness + 0.1);
  }

  const mouthCenter = [width / 2, (height / 2.875) * 1.55];
  const effectiveMouth = isSinging
    ? Math.max(mouthOpenness * 1.4, 0.18)
    : mouthOpenness;
  const mouthExtent = [width / 10, (height / 5) * effectiveMouth + 10];

  // Draw the mouth
  ctx.save();
  ctx.translate(mouthCenter[0], mouthCenter[1]);

  if (isSinging && volume > 0.05) {
    // Open singing 'O' / 'A' mouth with tongue accent
    const openFactor = Math.min(1.6, effectiveMouth * 1.5 + 0.5);
    ctx.scale(1, openFactor);
    ctx.fillStyle = '#1c1b22';
    ctx.beginPath();
    ctx.ellipse(0, 0, mouthExtent[0] * 0.9, mouthExtent[1] * 1.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Red/pink tongue inside singing mouth
    ctx.fillStyle = '#ff5b79';
    ctx.beginPath();
    ctx.ellipse(0, mouthExtent[1] * 0.65, mouthExtent[0] * 0.55, mouthExtent[1] * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.scale(1, mouthOpenness + height * 0.002);
    ctx.fillStyle = 'black';
    ctx.beginPath();
    ctx.ellipse(0, 0, mouthExtent[0], mouthExtent[1], 0, 0, Math.PI, false);
    ctx.ellipse(0, 0, mouthExtent[0], mouthExtent[1] * 0.45, 0, 0, Math.PI, true);
    ctx.fill();
  }
  ctx.restore();
}
