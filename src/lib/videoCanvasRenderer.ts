import { GeneratedVideoProject, VideoSceneSpec } from '../types';

export interface SceneTiming {
  scene: VideoSceneSpec;
  startSec: number;
  endSec: number;
}

export function computeSceneTimings(
  project: GeneratedVideoProject,
  totalAudioDurationSec?: number | null,
): { timings: SceneTiming[]; totalDurationSec: number } {
  const rawTotal = project.scenes.reduce((acc, s) => acc + Math.max(3, s.durationSeconds || 5), 0);
  const targetTotal =
    totalAudioDurationSec && totalAudioDurationSec > 2 ? totalAudioDurationSec : rawTotal;
  const scale = targetTotal / Math.max(rawTotal, 0.01);

  let cursor = 0;
  const timings = project.scenes.map((scene) => {
    const dur = Math.max(1.5, (scene.durationSeconds || 5) * scale);
    const item: SceneTiming = { scene, startSec: cursor, endSec: cursor + dur };
    cursor += dur;
    return item;
  });

  return { timings, totalDurationSec: cursor };
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = '';

  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      line = test;
    } else {
      if (line) lines.push(line);
      line = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

function drawMotif(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scene: VideoSceneSpec,
  t: number,
  localProgress: number,
): void {
  const cx = w * 0.5;
  const cy = h * 0.44;
  const minDim = Math.min(w, h);

  ctx.save();
  ctx.globalAlpha = 0.55;

  switch (scene.motif) {
    case 'waves': {
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        const amp = minDim * (0.045 + i * 0.016);
        const freq = 0.0045 + i * 0.0012;
        const baseY = cy + (i - 1.5) * (minDim * 0.075);
        for (let x = 0; x <= w; x += 18) {
          const y = baseY + Math.sin(x * freq + t * (1.2 + i * 0.25) + i) * amp;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = i % 2 === 0 ? scene.accentHex : scene.secondaryHex;
        ctx.lineWidth = Math.max(2, minDim * 0.006);
        ctx.stroke();
      }
      break;
    }
    case 'grid': {
      const horizonY = h * 0.54;
      ctx.strokeStyle = scene.accentHex;
      ctx.lineWidth = 2;
      const offset = (t * 0.7) % 1;
      for (let i = 0; i < 12; i++) {
        const p = (i + offset) / 12;
        const y = horizonY + Math.pow(p, 2.1) * (h - horizonY + 80);
        ctx.globalAlpha = 0.1 + p * 0.45;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (let j = -8; j <= 8; j++) {
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.moveTo(cx + j * (minDim * 0.04), horizonY);
        ctx.lineTo(cx + j * (w * 0.16), h + 40);
        ctx.stroke();
      }
      break;
    }
    case 'rings': {
      for (let i = 0; i < 6; i++) {
        const pulse = (t * 0.45 + i / 6) % 1;
        const radius = minDim * (0.06 + pulse * 0.44);
        ctx.globalAlpha = (1 - pulse) * 0.65;
        ctx.strokeStyle = i % 2 === 0 ? scene.accentHex : scene.secondaryHex;
        ctx.lineWidth = Math.max(2, minDim * 0.007 * (1 - pulse * 0.5));
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'horizon': {
      const sunRadius = minDim * 0.16;
      const sunY = h * 0.44 - localProgress * minDim * 0.03;
      const sunGrad = ctx.createRadialGradient(cx, sunY, sunRadius * 0.1, cx, sunY, sunRadius * 1.4);
      sunGrad.addColorStop(0, scene.accentHex);
      sunGrad.addColorStop(0.55, scene.secondaryHex);
      sunGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(cx, sunY, sunRadius * 1.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.35;
      ctx.fillStyle = scene.bgHex;
      for (let i = 0; i < 5; i++) {
        const stripeY = sunY + i * sunRadius * 0.22;
        ctx.fillRect(cx - sunRadius * 1.4, stripeY, sunRadius * 2.8, sunRadius * 0.065);
      }
      break;
    }
    case 'prism': {
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.25);
      for (let i = 0; i < 4; i++) {
        const side = minDim * (0.14 + i * 0.075);
        ctx.rotate(Math.PI / 10 + Math.sin(t * 0.6 + i) * 0.05);
        ctx.strokeStyle = i % 2 === 0 ? scene.accentHex : scene.secondaryHex;
        ctx.lineWidth = Math.max(2, minDim * 0.005);
        ctx.globalAlpha = 0.55 - i * 0.1;
        ctx.beginPath();
        for (let v = 0; v < 6; v++) {
          const ang = (Math.PI * 2 * v) / 6;
          const px = Math.cos(ang) * side;
          const py = Math.sin(ang) * side;
          if (v === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
      break;
    }
    case 'particles':
    default: {
      for (let i = 0; i < 42; i++) {
        const seed = i * 1.618;
        const x = ((Math.sin(seed * 3.1 + t * 0.18) * 0.5 + 0.5) * w);
        const y = ((Math.cos(seed * 2.7 + t * 0.14 + i * 0.1) * 0.5 + 0.5) * h);
        const r = Math.max(2, (Math.sin(t * 1.6 + seed) * 0.5 + 0.5) * minDim * 0.012);
        ctx.globalAlpha = 0.18 + (i % 5) * 0.08;
        ctx.fillStyle = i % 2 === 0 ? scene.accentHex : scene.secondaryHex;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
  }

  ctx.restore();
}

export function renderVideoFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  project: GeneratedVideoProject,
  timings: SceneTiming[],
  currentTimeSec: number,
  totalDurationSec: number,
): void {
  const safeTime = Math.max(0, Math.min(currentTimeSec, totalDurationSec));
  const activeTiming =
    timings.find((item) => safeTime >= item.startSec && safeTime < item.endSec) ||
    timings[timings.length - 1];

  const scene = activeTiming.scene;
  const sceneDur = Math.max(0.1, activeTiming.endSec - activeTiming.startSec);
  const localProgress = Math.max(0, Math.min(1, (safeTime - activeTiming.startSec) / sceneDur));

  // Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, w, h);
  bgGrad.addColorStop(0, scene.bgHex || '#0B1220');
  bgGrad.addColorStop(1, '#060A14');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Ambient glow orb
  const orb = ctx.createRadialGradient(
    w * (0.28 + localProgress * 0.44),
    h * 0.36,
    10,
    w * 0.5,
    h * 0.42,
    Math.max(w, h) * 0.58,
  );
  orb.addColorStop(0, `${scene.accentHex}38`);
  orb.addColorStop(0.5, `${scene.secondaryHex}18`);
  orb.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = orb;
  ctx.fillRect(0, 0, w, h);

  // Procedural motion visual motif
  drawMotif(ctx, w, h, scene, safeTime, localProgress);

  // Smooth fade in/out opacity for text
  const fadeIn = Math.min(1, localProgress / 0.14);
  const fadeOut = Math.min(1, (1 - localProgress) / 0.12);
  const textAlpha = Math.max(0, Math.min(fadeIn, fadeOut));
  const isVertical = h > w;

  // Top metadata bar
  ctx.save();
  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  ctx.font = `600 ${Math.round(Math.min(w, h) * 0.024)}px "DM Sans", sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText(
    `ESCENA ${scene.sceneNumber} / ${project.scenes.length}  ·  ${scene.title.toUpperCase()}`,
    w * 0.06,
    h * (isVertical ? 0.075 : 0.09),
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = scene.accentHex;
  ctx.fillText('API STUDIOS', w * 0.94, h * (isVertical ? 0.075 : 0.09));
  ctx.restore();

  // Main kinetic caption
  ctx.save();
  ctx.globalAlpha = textAlpha;
  const captionSize = Math.round(Math.min(w, h) * (isVertical ? 0.088 : 0.078));
  ctx.font = `700 ${captionSize}px "Bricolage Grotesque", "DM Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(2, 6, 23, 0.85)';
  ctx.shadowBlur = 24;

  const captionLines = wrapText(ctx, scene.caption || scene.title, w * 0.82, 3);
  const lineHeight = captionSize * 1.18;
  const captionCenterY = h * (isVertical ? 0.48 : 0.46) - ((captionLines.length - 1) * lineHeight) / 2;
  ctx.fillStyle = '#FFFFFF';
  captionLines.forEach((line, idx) => {
    const slideY = (1 - fadeIn) * 18;
    ctx.fillText(line, w / 2, captionCenterY + idx * lineHeight + slideY);
  });
  ctx.restore();

  // Bottom subtitle strip with exact narration
  ctx.save();
  ctx.globalAlpha = Math.max(0.25, textAlpha);
  const subSize = Math.round(Math.min(w, h) * (isVertical ? 0.036 : 0.032));
  ctx.font = `500 ${subSize}px "DM Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const subLines = wrapText(ctx, scene.narration, w * 0.84, 3);
  const subLineH = subSize * 1.38;
  const boxH = subLines.length * subLineH + subSize * 1.1;
  const boxW = Math.min(w * 0.9, Math.max(320, w * 0.86));
  const boxX = (w - boxW) / 2;
  const boxY = h - boxH - h * 0.085;

  ctx.fillStyle = 'rgba(11, 18, 32, 0.78)';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 16);
  ctx.fill();
  ctx.strokeStyle = `${scene.accentHex}55`;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#F1F5F9';
  subLines.forEach((line, idx) => {
    ctx.fillText(line, w / 2, boxY + subSize * 0.55 + subLineH * (idx + 0.5));
  });
  ctx.restore();

  // Overall progress bar along the bottom edge
  const barW = w * 0.88;
  const barX = w * 0.06;
  const barY = h * 0.945;
  ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.fillRect(barX, barY, barW, 5);
  ctx.fillStyle = scene.accentHex;
  ctx.fillRect(barX, barY, barW * (safeTime / Math.max(totalDurationSec, 0.01)), 5);
}

export async function recordProjectToWebm(
  project: GeneratedVideoProject,
  onProgress?: (pct: number) => void,
): Promise<{ blob: Blob; filename: string }> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Tu navegador no admite la exportación directa de video (.webm). Prueba Chrome o Edge.');
  }

  const isVertical = project.aspectRatio === '9:16';
  const width = isVertical ? 720 : 1280;
  const height = isVertical ? 1280 : 720;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el lienzo de video.');

  const canvasStream = canvas.captureStream(30);
  const combinedStream = new MediaStream(canvasStream.getVideoTracks());

  let audioCtx: AudioContext | null = null;
  let audioSource: AudioBufferSourceNode | null = null;
  let audioDurationSec: number | null = null;

  if (project.narratorAudioBase64) {
    try {
      const binaryStr = atob(project.narratorAudioBase64);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }
      audioCtx = new AudioContext();
      const decoded = await audioCtx.decodeAudioData(bytes.buffer.slice(0));
      audioDurationSec = decoded.duration;
      const dest = audioCtx.createMediaStreamDestination();
      audioSource = audioCtx.createBufferSource();
      audioSource.buffer = decoded;
      audioSource.connect(dest);
      dest.stream.getAudioTracks().forEach((track) => combinedStream.addTrack(track));
    } catch {
      // Proceed with visual-only export if audio decoding fails
      if (audioCtx) {
        await audioCtx.close().catch(() => {});
        audioCtx = null;
      }
    }
  }

  const { timings, totalDurationSec } = computeSceneTimings(project, audioDurationSec);

  const mimeCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const chosenMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
  const recorder = chosenMime
    ? new MediaRecorder(combinedStream, { mimeType: chosenMime, videoBitsPerSecond: 2_500_000 })
    : new MediaRecorder(combinedStream);

  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const stopPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: chosenMime || 'video/webm' }));
    };
    recorder.onerror = () => reject(new Error('Error al grabar el archivo de video.'));
  });

  recorder.start(250);
  if (audioSource && audioCtx) {
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    audioSource.start(0);
  }

  const startMs = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsedSec = (performance.now() - startMs) / 1000;
      renderVideoFrame(ctx, width, height, project, timings, elapsedSec, totalDurationSec);
      onProgress?.(Math.min(100, Math.round((elapsedSec / Math.max(totalDurationSec, 0.1)) * 100)));
      if (elapsedSec >= totalDurationSec) {
        resolve();
        return;
      }
      window.setTimeout(tick, 33);
    };
    tick();
  });

  if (audioSource) {
    try {
      audioSource.stop();
    } catch {
      // Already ended
    }
  }
  recorder.stop();
  const blob = await stopPromise;

  if (audioCtx) {
    await audioCtx.close().catch(() => {});
  }
  combinedStream.getTracks().forEach((t) => t.stop());

  const slug =
    project.title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'video-api-studios';

  return { blob, filename: `${slug}.webm` };
}
