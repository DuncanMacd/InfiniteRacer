import { PropKind, TrackGate } from './types';

/**
 * Draw a sleek rear-view 1980s retro arcade GT sportscar coupe (with roof, tinted rear glass,
 * flared fenders, rear spoiler, glowing brake lights, and quad exhausts) centered at (cx, bottomY).
 */
export function drawPlayerCar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  steerVisual: number,
  wheelPhase: number,
  isBraking: boolean,
  isOffTrack: boolean,
  carSlope = 0
): void {
  const bodyLean = Math.round(steerVisual * 3);
  const roofLean = Math.round(steerVisual * 6);
  const slopeShift = Math.max(-2, Math.min(2, Math.round(carSlope * 2.2)));
  const treadShift = Math.floor(wheelPhase) % 2;

  ctx.save();
  ctx.translate(Math.round(cx), Math.round(bottomY));

  // 1. Ground contact shadow
  ctx.fillStyle = isOffTrack ? 'rgba(15, 45, 5, 0.6)' : 'rgba(10, 12, 16, 0.62)';
  ctx.fillRect(-52 + bodyLean, -4, 104, 7);

  // 2. Tucked-in wide rear GT tires (enclosed under wheel arches, lower half visible)
  const leftTireX = -46 + Math.round(bodyLean * 0.7);
  const rightTireX = 28 + Math.round(bodyLean * 0.7);
  drawSportscarTire(ctx, leftTireX, -15, 18, 15, treadShift);
  drawSportscarTire(ctx, rightTireX, -15, 18, 15, treadShift);

  // Subtle front-wheel peek on the inside edge when steering sharply
  if (Math.abs(steerVisual) > 0.35) {
    const peekX = steerVisual > 0 ? 37 + bodyLean : -46 + bodyLean;
    ctx.fillStyle = '#101216';
    ctx.fillRect(peekX, -11, 9, 8);
  }

  // 3. Lower matte rear diffuser & quad chrome exhaust tips
  ctx.fillStyle = '#111827';
  ctx.fillRect(-44 + bodyLean, -13, 88, 9);
  ctx.fillStyle = '#1F2937';
  ctx.fillRect(-38 + bodyLean, -11, 76, 5);

  // Quad exhaust pipes (2 left, 2 right)
  const exhaustXs = [-32, -24, 18, 26];
  for (const ex of exhaustXs) {
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(ex + bodyLean, -10, 6, 4);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(ex + 1 + bodyLean, -9, 4, 2);
  }

  // 4. Sculpted GT Sportscar Roof & Enclosed Cabin (tapered greenhouse)
  const cabinTopY = -48 - slopeShift;

  // Side mirrors peeking cleanly from door shoulders
  ctx.fillStyle = '#B91C1C';
  ctx.fillRect(-38 + roofLean, cabinTopY + 13, 7, 4);
  ctx.fillRect(31 + roofLean, cabinTopY + 13, 7, 4);
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(-37 + roofLean, cabinTopY + 13, 5, 2);
  ctx.fillRect(32 + roofLean, cabinTopY + 13, 5, 2);

  // Outer roof & C-pillar silhouette (Rosso Corsa arcade red)
  ctx.fillStyle = '#991B1B';
  ctx.fillRect(-24 + roofLean, cabinTopY, 48, 4);
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(-26 + roofLean, cabinTopY + 2, 52, 6);
  ctx.fillRect(-30 + roofLean, cabinTopY + 7, 60, 7);
  ctx.fillRect(-35 + roofLean, cabinTopY + 13, 70, 7);

  // Crisp roof sun highlight
  ctx.fillStyle = '#F87171';
  ctx.fillRect(-21 + roofLean, cabinTopY + 1, 42, 2);
  ctx.fillStyle = '#FCA5A5';
  ctx.fillRect(-15 + roofLean, cabinTopY + 1, 30, 1);

  // Wide tinted panoramic rear glass window
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(-22 + roofLean, cabinTopY + 5, 44, 12);
  ctx.fillRect(-26 + roofLean, cabinTopY + 9, 52, 8);

  // Subtle retro glass sheen & diagonal sky reflection streaks
  ctx.fillStyle = '#1E3A5F';
  ctx.fillRect(-20 + roofLean, cabinTopY + 6, 40, 10);
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(-16 + roofLean, cabinTopY + 7, 6, 8);
  ctx.fillRect(-7 + roofLean, cabinTopY + 7, 3, 8);
  ctx.fillStyle = '#BAE6FD';
  ctx.fillRect(-15 + roofLean, cabinTopY + 7, 2, 5);

  // Rear window center high-mount third brake light strip
  ctx.fillStyle = isBraking ? '#FF2A2A' : '#450A0A';
  ctx.fillRect(-8 + roofLean, cabinTopY + 15, 16, 2);
  if (isBraking) {
    ctx.fillStyle = '#FFE4E6';
    ctx.fillRect(-5 + roofLean, cabinTopY + 15, 10, 1);
  }

  // 5. Wide Muscular Rear Fenders & Main GT Bodywork
  const deckY = -30 - Math.round(slopeShift * 0.5);
  ctx.fillStyle = '#B91C1C';
  ctx.fillRect(-46 + bodyLean, deckY + 2, 92, 17);
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(-48 + bodyLean, deckY + 5, 96, 13);
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(-44 + bodyLean, deckY + 1, 88, 6);

  // Bright shoulder crease highlight across wide rear haunches
  ctx.fillStyle = '#FCA5A5';
  ctx.fillRect(-42 + bodyLean, deckY + 2, 84, 2);

  // Subtle side-flank shading when turning to sell 3D coupe volume
  if (steerVisual < -0.25) {
    ctx.fillStyle = '#991B1B';
    ctx.fillRect(42 + bodyLean, deckY + 4, 6, 14);
  } else if (steerVisual > 0.25) {
    ctx.fillStyle = '#991B1B';
    ctx.fillRect(-48 + bodyLean, deckY + 4, 6, 14);
  }

  // 6. Low-Profile GT Rear Wing Spoiler on Twin Struts
  ctx.fillStyle = '#7F1D1D';
  ctx.fillRect(-30 + bodyLean, deckY - 3, 4, 5);
  ctx.fillRect(26 + bodyLean, deckY - 3, 4, 5);
  ctx.fillStyle = '#B91C1C';
  ctx.fillRect(-43 + bodyLean, deckY - 6, 86, 4);
  ctx.fillStyle = '#EF4444';
  ctx.fillRect(-42 + bodyLean, deckY - 6, 84, 2);
  ctx.fillStyle = '#FCA5A5';
  ctx.fillRect(-39 + bodyLean, deckY - 6, 78, 1);

  // 7. Full-Width 1980s Matte-Black Rear Taillight Fascia & Bumper
  const tailY = deckY + 7;
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(-45 + bodyLean, tailY, 90, 9);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(-43 + bodyLean, tailY + 1, 86, 7);

  // Horizontal louver lines across center fascia
  ctx.fillStyle = '#0B1120';
  ctx.fillRect(-16 + bodyLean, tailY + 2, 32, 1);
  ctx.fillRect(-16 + bodyLean, tailY + 4, 32, 1);
  ctx.fillRect(-16 + bodyLean, tailY + 6, 32, 1);

  // Iconic dual taillights (left & right) + amber outer indicator tips
  const lampColor = isBraking ? '#FF1E1E' : '#B91C1C';
  const lampCore = isBraking ? '#FFE4E6' : '#EF4444';

  // Left taillight cluster
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-42 + bodyLean, tailY + 2, 4, 5);
  ctx.fillStyle = lampColor;
  ctx.fillRect(-37 + bodyLean, tailY + 2, 18, 5);
  ctx.fillStyle = lampCore;
  ctx.fillRect(-35 + bodyLean, tailY + 3, 6, 3);
  ctx.fillRect(-27 + bodyLean, tailY + 3, 6, 3);

  // Right taillight cluster
  ctx.fillStyle = lampColor;
  ctx.fillRect(19 + bodyLean, tailY + 2, 18, 5);
  ctx.fillStyle = lampCore;
  ctx.fillRect(21 + bodyLean, tailY + 3, 6, 3);
  ctx.fillRect(29 + bodyLean, tailY + 3, 6, 3);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(38 + bodyLean, tailY + 2, 4, 5);

  // Center rear license plate (crisp white plate with blue left bar)
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(-10 + bodyLean, tailY + 2, 20, 6);
  ctx.fillStyle = '#2563EB';
  ctx.fillRect(-10 + bodyLean, tailY + 2, 3, 6);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(-5 + bodyLean, tailY + 4, 12, 2);

  // Sculpted lower rear bumper lip
  ctx.fillStyle = '#B91C1C';
  ctx.fillRect(-46 + bodyLean, tailY + 9, 92, 3);
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(-44 + bodyLean, tailY + 9, 88, 2);

  ctx.restore();
}

function drawSportscarTire(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  treadShift: number
): void {
  // Tire carcass tucked cleanly under rear fenders
  ctx.fillStyle = '#0B0C10';
  ctx.fillRect(x, y, w, h - 1);
  ctx.fillRect(x + 1, y, w - 2, h);

  // Dark rubber center & animated horizontal tread ribs
  ctx.fillStyle = '#23262F';
  ctx.fillRect(x + 3, y + 1, w - 6, h - 2);

  ctx.fillStyle = '#101218';
  for (let row = treadShift * 3; row < h - 2; row += 5) {
    ctx.fillRect(x + 2, y + 1 + row, w - 4, 2);
  }

  // Subtle sidewall sheen
  ctx.fillStyle = '#3F4756';
  ctx.fillRect(x + 2, y + 1, 1, h - 2);
  ctx.fillRect(x + w - 3, y + 1, 1, h - 2);
}

interface TrafficPalette {
  dark: string;
  main: string;
  light: string;
  highlight: string;
}

const TRAFFIC_PALETTES: TrafficPalette[] = [
  // 0: Cobalt Blue
  { dark: '#1D4ED8', main: '#2563EB', light: '#3B82F6', highlight: '#93C5FD' },
  // 1: Canary Yellow
  { dark: '#A16207', main: '#EAB308', light: '#FACC15', highlight: '#FEF08A' },
  // 2: Emerald Green
  { dark: '#047857', main: '#059669', light: '#10B981', highlight: '#6EE7B7' },
  // 3: Pearl White
  { dark: '#64748B', main: '#CBD5E1', light: '#F8FAFC', highlight: '#FFFFFF' },
  // 4: Electric Purple
  { dark: '#5B21B6', main: '#7C3AED', light: '#8B5CF6', highlight: '#DDD6FE' },
  // 5: Tangerine Orange
  { dark: '#C2410C', main: '#EA580C', light: '#F97316', highlight: '#FED7AA' },
];

/**
 * Draw a perspective-scaled retro GT sportscar traffic vehicle in varied bright arcade colors.
 * Matches the player's roofed GT silhouette while clipped cleanly behind foreground hill crests.
 */
export function drawTrafficCar(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  roadHalfW: number,
  colorIndex: number,
  clipY: number
): void {
  if (roadHalfW < 7) return;
  const scale = roadHalfW / 235;
  if (scale < 0.035) return;

  const pal = TRAFFIC_PALETTES[Math.abs(colorIndex) % TRAFFIC_PALETTES.length];

  ctx.save();
  if (clipY < ctx.canvas.height) {
    ctx.beginPath();
    ctx.rect(0, 0, ctx.canvas.width, clipY);
    ctx.clip();
  }

  ctx.translate(Math.round(screenX), Math.round(screenY));
  ctx.scale(scale, scale);

  // Ground contact shadow
  ctx.fillStyle = 'rgba(10, 12, 16, 0.55)';
  ctx.fillRect(-50, -4, 100, 7);

  // Tucked-in rear tires
  ctx.fillStyle = '#0B0C10';
  ctx.fillRect(-45, -14, 17, 14);
  ctx.fillRect(28, -14, 17, 14);
  ctx.fillStyle = '#272A33';
  ctx.fillRect(-42, -12, 11, 10);
  ctx.fillRect(31, -12, 11, 10);

  // Lower matte diffuser & dual exhausts
  ctx.fillStyle = '#111827';
  ctx.fillRect(-43, -12, 86, 8);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(-29, -9, 6, 3);
  ctx.fillRect(23, -9, 6, 3);

  // Sculpted GT roof & enclosed greenhouse
  ctx.fillStyle = pal.dark;
  ctx.fillRect(-24, -47, 48, 4);
  ctx.fillStyle = pal.main;
  ctx.fillRect(-26, -45, 52, 6);
  ctx.fillRect(-30, -40, 60, 7);
  ctx.fillRect(-35, -34, 70, 7);

  // Roof highlight
  ctx.fillStyle = pal.highlight;
  ctx.fillRect(-20, -46, 40, 2);

  // Side mirrors
  ctx.fillStyle = pal.dark;
  ctx.fillRect(-38, -34, 6, 4);
  ctx.fillRect(32, -34, 6, 4);

  // Tinted rear glass window with crisp sky reflection
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(-22, -42, 44, 12);
  ctx.fillRect(-26, -38, 52, 8);
  ctx.fillStyle = '#1E3A5F';
  ctx.fillRect(-20, -41, 40, 10);
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(-15, -40, 6, 8);
  ctx.fillRect(-6, -40, 3, 8);

  // Wide rear fenders & main GT bodywork
  ctx.fillStyle = pal.dark;
  ctx.fillRect(-46, -28, 92, 17);
  ctx.fillStyle = pal.main;
  ctx.fillRect(-48, -25, 96, 13);
  ctx.fillStyle = pal.light;
  ctx.fillRect(-44, -29, 88, 6);
  ctx.fillStyle = pal.highlight;
  ctx.fillRect(-42, -28, 84, 2);

  // Rear deck spoiler
  ctx.fillStyle = pal.dark;
  ctx.fillRect(-29, -32, 4, 5);
  ctx.fillRect(25, -32, 4, 5);
  ctx.fillRect(-42, -35, 84, 4);
  ctx.fillStyle = pal.light;
  ctx.fillRect(-41, -35, 82, 2);

  // Full-width matte-black rear taillight fascia
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(-45, -23, 90, 9);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(-43, -22, 86, 7);

  // Crisp glowing taillights & outer amber turn lenses
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-42, -21, 4, 5);
  ctx.fillRect(38, -21, 4, 5);
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(-37, -21, 18, 5);
  ctx.fillRect(19, -21, 18, 5);
  ctx.fillStyle = '#FF4D4D';
  ctx.fillRect(-35, -20, 14, 3);
  ctx.fillRect(21, -20, 14, 3);

  // White rear license plate
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(-9, -21, 18, 6);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(-5, -19, 10, 2);

  ctx.restore();
}

/**
 * Draw the iconic Pole Position cyan-truss red-and-yellow checkered START / TIME GATE gantry.
 */
export function drawGantry(
  ctx: CanvasRenderingContext2D,
  roadCenterX: number,
  roadY: number,
  roadHalfW: number,
  gate: TrackGate,
  countdownStep: number,
  clipY: number
): void {
  if (roadHalfW < 10) return;

  const postW = Math.max(4, Math.round(roadHalfW * 0.13));
  const leftPostX = Math.round(roadCenterX - roadHalfW * 1.18 - postW);
  const rightPostX = Math.round(roadCenterX + roadHalfW * 1.18);
  const spanW = rightPostX - leftPostX + postW;
  const gantryH = Math.round(roadHalfW * 0.88);
  const topY = Math.round(roadY - gantryH);
  const beamH = Math.max(8, Math.round(gantryH * 0.25));

  ctx.save();
  if (clipY < ctx.canvas.height) {
    ctx.beginPath();
    ctx.rect(0, 0, ctx.canvas.width, clipY);
    ctx.clip();
  }

  // Draw left and right cyan lattice truss towers
  drawCyanTrussColumn(ctx, leftPostX, topY, postW, gantryH);
  drawCyanTrussColumn(ctx, rightPostX, topY, postW, gantryH);

  // Red horizontal truss frame
  const beamX = leftPostX + postW;
  const innerSpanW = rightPostX - beamX;

  ctx.fillStyle = '#DC2626';
  ctx.fillRect(beamX, topY, innerSpanW, beamH);
  ctx.fillStyle = '#991B1B';
  ctx.fillRect(beamX, topY + 2, innerSpanW, Math.max(2, beamH - 4));

  // Decorative diagonal X struts near outer ends of the red beam
  const endTrussW = Math.max(4, Math.round(innerSpanW * 0.1));
  ctx.strokeStyle = '#EF4444';
  ctx.lineWidth = Math.max(1, Math.round(postW * 0.22));
  ctx.beginPath();
  // Left X
  ctx.moveTo(beamX, topY);
  ctx.lineTo(beamX + endTrussW, topY + beamH);
  ctx.moveTo(beamX + endTrussW, topY);
  ctx.lineTo(beamX, topY + beamH);
  // Right X
  ctx.moveTo(beamX + innerSpanW - endTrussW, topY);
  ctx.lineTo(beamX + innerSpanW, topY + beamH);
  ctx.moveTo(beamX + innerSpanW, topY);
  ctx.lineTo(beamX + innerSpanW - endTrussW, topY + beamH);
  ctx.stroke();

  // Checkered black & white blocks flanking the yellow signboard
  const checkW = Math.max(4, Math.round(innerSpanW * 0.1));
  drawCheckeredPanel(ctx, beamX + endTrussW, topY, checkW, beamH);
  drawCheckeredPanel(
    ctx,
    beamX + innerSpanW - endTrussW - checkW,
    topY,
    checkW,
    beamH
  );

  // Center yellow signboard
  const signX = beamX + endTrussW + checkW;
  const signW = innerSpanW - (endTrussW + checkW) * 2;
  if (signW > 8) {
    ctx.fillStyle = '#FFE600';
    ctx.fillRect(signX, topY + 1, signW, beamH - 2);
    ctx.strokeStyle = '#B91C1C';
    ctx.lineWidth = Math.max(1, Math.round(beamH * 0.08));
    ctx.strokeRect(signX + 0.5, topY + 1.5, signW - 1, beamH - 3);

    // Bold arcade lettering inside banner
    const fontSize = Math.max(6, Math.floor(beamH * 0.62));
    if (fontSize >= 7) {
      const label =
        gate.kind === 'START' ? 'START' : `GATE ${gate.gateNumber}`;
      ctx.font = `700 ${fontSize}px "Press Start 2P", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#DC2626';
      ctx.fillText(label, signX + signW / 2, topY + beamH / 2 + 1, signW - 6);
    }
  }

  // Hanging 4-lamp starting light box on the START gantry (matches screenshot!)
  if (gate.kind === 'START' && innerSpanW > 36) {
    const boxW = Math.round(innerSpanW * 0.25);
    const boxH = Math.max(6, Math.round(beamH * 0.62));
    const boxX = Math.round(beamX + innerSpanW * 0.12);
    const boxY = topY + beamH + 1;

    // Cyan metal bezel
    ctx.fillStyle = '#00D4FF';
    ctx.fillRect(boxX - 2, boxY - 1, boxW + 4, boxH + 3);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(boxX, boxY + 1, boxW, boxH - 1);

    const lampRadius = Math.max(1.5, boxH * 0.31);
    const stepX = boxW / 4;
    for (let i = 0; i < 4; i++) {
      const lx = boxX + stepX * (i + 0.5);
      const ly = boxY + boxH * 0.52;
      const isGreenLamp = i === 3;

      let fill = isGreenLamp ? '#14532D' : '#5C1111';
      if (countdownStep === 0 && isGreenLamp) {
        // On TITLE_MENU preview show classic ready green glow
        fill = '#22C55E';
      } else if (countdownStep >= 4 && isGreenLamp) {
        fill = '#39FF14';
      } else if (!isGreenLamp && countdownStep >= i + 1 && countdownStep < 4) {
        fill = '#FF2A2A';
      } else if (!isGreenLamp && countdownStep >= 4) {
        fill = '#7F1D1D';
      }

      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(lx, ly, lampRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (gate.kind === 'TIME_GATE' && spanW > 48) {
    // Small hanging beacon lights on TIME GATE gantries
    const lightY = topY + beamH + 2;
    const lampR = Math.max(2, Math.round(beamH * 0.18));
    ctx.fillStyle = '#39FF14';
    ctx.fillRect(Math.round(signX + signW * 0.25) - lampR, lightY, lampR * 2, lampR * 2);
    ctx.fillRect(Math.round(signX + signW * 0.75) - lampR, lightY, lampR * 2, lampR * 2);
  }

  ctx.restore();
}

function drawCyanTrussColumn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  // Deep navy interior shadow
  ctx.fillStyle = '#0B3558';
  ctx.fillRect(x, y, w, h);

  // Bright cyan side rails
  const railW = Math.max(1, Math.round(w * 0.22));
  ctx.fillStyle = '#00E5FF';
  ctx.fillRect(x, y, railW, h);
  ctx.fillRect(x + w - railW, y, railW, h);

  // Horizontal & diagonal cyan lattice rungs
  const rungSpacing = Math.max(5, Math.round(w * 0.9));
  ctx.fillStyle = '#00D4FF';
  for (let ry = y; ry < y + h; ry += rungSpacing) {
    ctx.fillRect(x, ry, w, Math.max(1, Math.round(railW * 0.8)));
    if (ry + rungSpacing <= y + h) {
      ctx.beginPath();
      ctx.strokeStyle = '#00D4FF';
      ctx.lineWidth = Math.max(1, Math.round(railW * 0.65));
      ctx.moveTo(x + railW, ry);
      ctx.lineTo(x + w - railW, ry + rungSpacing);
      ctx.stroke();
    }
  }
}

function drawCheckeredPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const cols = 4;
  const rows = 4;
  const cellW = w / cols;
  const cellH = h / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#FFFFFF' : '#111111';
      ctx.fillRect(
        Math.floor(x + c * cellW),
        Math.floor(y + r * cellH),
        Math.ceil(cellW),
        Math.ceil(cellH)
      );
    }
  }
}

/**
 * Draw retro roadside billboards, curve warning chevrons, and gate distance markers.
 */
export function drawRoadsideProp(
  ctx: CanvasRenderingContext2D,
  kind: PropKind,
  screenX: number,
  screenY: number,
  roadHalfW: number,
  clipY: number
): void {
  if (roadHalfW < 6) return;

  ctx.save();
  if (clipY < ctx.canvas.height) {
    ctx.beginPath();
    ctx.rect(0, 0, ctx.canvas.width, clipY);
    ctx.clip();
  }

  if (kind === 'chevron_left' || kind === 'chevron_right') {
    const boardW = Math.max(6, Math.round(roadHalfW * 0.24));
    const boardH = Math.max(6, Math.round(boardW * 0.92));
    const postH = Math.max(3, Math.round(boardH * 0.55));
    const leftX = Math.round(screenX - boardW / 2);
    const topY = Math.round(screenY - boardH - postH);

    // Steel support post
    ctx.fillStyle = '#334155';
    ctx.fillRect(Math.round(screenX - Math.max(1, boardW * 0.09)), topY + boardH, Math.max(2, Math.round(boardW * 0.18)), postH);

    // Yellow sign board with dark outline
    ctx.fillStyle = '#111827';
    ctx.fillRect(leftX - 1, topY - 1, boardW + 2, boardH + 2);
    ctx.fillStyle = '#FFE600';
    ctx.fillRect(leftX, topY, boardW, boardH);

    // Bold black chevron arrow
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = Math.max(2, Math.round(boardW * 0.18));
    ctx.lineCap = 'square';
    ctx.beginPath();
    if (kind === 'chevron_right') {
      ctx.moveTo(leftX + boardW * 0.3, topY + boardH * 0.2);
      ctx.lineTo(leftX + boardW * 0.72, topY + boardH * 0.5);
      ctx.lineTo(leftX + boardW * 0.3, topY + boardH * 0.8);
    } else {
      ctx.moveTo(leftX + boardW * 0.7, topY + boardH * 0.2);
      ctx.lineTo(leftX + boardW * 0.28, topY + boardH * 0.5);
      ctx.lineTo(leftX + boardW * 0.7, topY + boardH * 0.8);
    }
    ctx.stroke();

    ctx.restore();
    return;
  }

  if (
    kind === 'distance_500' ||
    kind === 'distance_250' ||
    kind === 'distance_100'
  ) {
    const boardW = Math.max(10, Math.round(roadHalfW * 0.36));
    const boardH = Math.max(6, Math.round(boardW * 0.48));
    const postH = Math.max(4, Math.round(boardH * 0.85));
    const leftX = Math.round(screenX - boardW / 2);
    const topY = Math.round(screenY - boardH - postH);

    // Two posts
    const postW = Math.max(1, Math.round(boardW * 0.08));
    ctx.fillStyle = '#475569';
    ctx.fillRect(leftX + Math.round(boardW * 0.16), topY + boardH, postW, postH);
    ctx.fillRect(leftX + Math.round(boardW * 0.76), topY + boardH, postW, postH);

    // Red-framed white distance sign
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(leftX, topY, boardW, boardH);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(leftX + 2, topY + 2, Math.max(2, boardW - 4), Math.max(2, boardH - 4));

    const label =
      kind === 'distance_500' ? '500M' : kind === 'distance_250' ? '250M' : '100M';
    const fontSize = Math.floor(boardH * 0.52);
    if (fontSize >= 6) {
      ctx.font = `700 ${fontSize}px "Press Start 2P", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#DC2626';
      ctx.fillText(label, screenX, topY + boardH / 2 + 1, boardW - 4);
    }

    ctx.restore();
    return;
  }

  // Classic retro racing billboards
  const boardW = Math.max(14, Math.round(roadHalfW * 0.62));
  const boardH = Math.max(8, Math.round(boardW * 0.44));
  const postH = Math.max(4, Math.round(boardH * 0.42));
  const leftX = Math.round(screenX - boardW / 2);
  const topY = Math.round(screenY - boardH - postH);

  // Dual steel support legs
  const legW = Math.max(2, Math.round(boardW * 0.06));
  ctx.fillStyle = '#334155';
  ctx.fillRect(leftX + Math.round(boardW * 0.14), topY + boardH, legW, postH);
  ctx.fillRect(leftX + Math.round(boardW * 0.8), topY + boardH, legW, postH);

  // Palette per billboard style
  const theme = getBillboardTheme(kind);

  // Outer frame
  ctx.fillStyle = theme.border;
  ctx.fillRect(leftX, topY, boardW, boardH);

  // Inner background
  const pad = Math.max(1, Math.round(boardH * 0.1));
  ctx.fillStyle = theme.bg;
  ctx.fillRect(leftX + pad, topY + pad, boardW - pad * 2, boardH - pad * 2);

  // Retro racing accent stripe
  ctx.fillStyle = theme.stripe;
  ctx.fillRect(
    leftX + pad,
    topY + boardH - pad - Math.max(2, Math.round(boardH * 0.18)),
    boardW - pad * 2,
    Math.max(2, Math.round(boardH * 0.18))
  );

  // Billboard lettering
  const fontSize = Math.floor(boardH * 0.42);
  if (fontSize >= 6) {
    ctx.font = `700 ${fontSize}px "Press Start 2P", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.text;
    ctx.fillText(
      theme.label,
      screenX,
      topY + boardH * 0.44,
      boardW - pad * 3
    );
  }

  ctx.restore();
}

function getBillboardTheme(kind: PropKind): {
  bg: string;
  border: string;
  stripe: string;
  text: string;
  label: string;
} {
  switch (kind) {
    case 'billboard_turbo':
      return {
        bg: '#FFFFFF',
        border: '#DC2626',
        stripe: '#FFE600',
        text: '#DC2626',
        label: 'TURBO',
      };
    case 'billboard_tires':
      return {
        bg: '#18181B',
        border: '#F97316',
        stripe: '#F97316',
        text: '#FFFFFF',
        label: 'SLICK',
      };
    case 'billboard_fuel':
      return {
        bg: '#065F46',
        border: '#FFFFFF',
        stripe: '#FFE600',
        text: '#FFFFFF',
        label: 'OCTANE',
      };
    case 'billboard_pole':
      return {
        bg: '#0EA5E9',
        border: '#FFFFFF',
        stripe: '#E11D1D',
        text: '#FFE600',
        label: 'RACER',
      };
    case 'billboard_apex':
    default:
      return {
        bg: '#1D4ED8',
        border: '#FFE600',
        stripe: '#FFE600',
        text: '#FFFFFF',
        label: 'GRAND PRIX',
      };
  }
}
