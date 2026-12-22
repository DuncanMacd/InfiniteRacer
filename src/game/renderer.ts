import {
  drawGantry,
  drawPlayerCar,
  drawRoadsideProp,
  drawTrafficCar,
} from './sprites';
import { InfiniteTrackGenerator } from './trackGenerator';
import { GAME_CONSTANTS, RenderState, TrackEntity } from './types';

interface ProjectedSegment {
  segmentIndex: number;
  x1: number;
  y1: number;
  w1: number;
  x2: number;
  y2: number;
  w2: number;
  clipY: number;
  stripeParity: boolean;
  isGateLine: boolean;
  isFarHorizon: boolean;
}

interface ProjectedSpriteSeg {
  segmentIndex: number;
  x2: number;
  y2: number;
  w2: number;
  clipY: number;
}

interface ProjectedTrafficDraw {
  segmentIndex: number;
  x: number;
  y: number;
  w: number;
  colorIndex: number;
  clipY: number;
}

/**
 * Pixel-crisp Pole Position pseudo-3D canvas renderer.
 * Renders cobalt sky, parallax clouds & dual-layer mountain range with vertical pitch shift,
 * undulating perspective road with blind crests & red-white kerbs, depth-sorted props, and HUD.
 */
export class RetroRoadRenderer {
  private projectedPool: ProjectedSegment[] = [];
  private spritePool: ProjectedSpriteSeg[] = [];

  constructor() {
    for (let i = 0; i < GAME_CONSTANTS.DRAW_DISTANCE; i++) {
      this.projectedPool.push({
        segmentIndex: 0,
        x1: 0,
        y1: 0,
        w1: 0,
        x2: 0,
        y2: 0,
        w2: 0,
        clipY: 0,
        stripeParity: false,
        isGateLine: false,
        isFarHorizon: false,
      });
      this.spritePool.push({
        segmentIndex: 0,
        x2: 0,
        y2: 0,
        w2: 0,
        clipY: 0,
      });
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    track: InfiniteTrackGenerator,
    state: RenderState
  ): void {
    const W = GAME_CONSTANTS.CANVAS_WIDTH;
    const H = GAME_CONSTANTS.CANVAS_HEIGHT;
    // Shift horizon vertically with smoothed track slope pitch (keeping top HUD safely in cobalt sky)
    const effectiveHorizonY = Math.max(
      124,
      Math.min(168, Math.round(GAME_CONSTANTS.HORIZON_Y + state.horizonPitchOffset))
    );

    ctx.imageSmoothingEnabled = false;

    const hasShake = state.screenShakeX !== 0 || state.screenShakeY !== 0;
    if (hasShake) {
      ctx.fillStyle = '#246BFF';
      ctx.fillRect(0, 0, W, effectiveHorizonY);
      ctx.fillStyle = '#359E00';
      ctx.fillRect(0, effectiveHorizonY, W, H - effectiveHorizonY);
      ctx.save();
      ctx.translate(state.screenShakeX, state.screenShakeY);
    }

    // 1. Cobalt Sky & Clouds (Layer 1 — clouds shift smoothly with vertical pitch)
    this.drawSkyAndClouds(
      ctx,
      W,
      effectiveHorizonY,
      state.skyOffset,
      state.horizonPitchOffset
    );

    // 2. Dual-Layer Parallax Mountain Horizon (Layer 2 — shifts vertically & horizontally)
    this.drawMountainHorizon(
      ctx,
      W,
      effectiveHorizonY,
      state.mountainFarOffset,
      state.mountainNearOffset
    );

    // Base grass fill below horizon so zero gaps ever appear
    ctx.fillStyle = '#359E00';
    ctx.fillRect(0, effectiveHorizonY, W, H - effectiveHorizonY);

    // 3. Pseudo-3D Undulating Perspective Road Segments (Layer 3)
    const {
      SEGMENT_LENGTH,
      ROAD_WIDTH,
      CAMERA_HEIGHT,
      CAMERA_DEPTH,
      DRAW_DISTANCE,
      RUMBLE_LENGTH,
    } = GAME_CONSTANTS;

    const baseSegIndex = Math.floor(state.position / SEGMENT_LENGTH);
    const basePercent = (state.position % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    const baseSegment = track.getSegment(baseSegIndex);
    const prevBaseY =
      baseSegIndex > 0 ? track.getSegment(baseSegIndex - 1).y : 0;

    // Smooth camera world height gliding over rolling hills
    const cameraGroundY = prevBaseY + (baseSegment.y - prevBaseY) * basePercent;
    const cameraWorldY = cameraGroundY + CAMERA_HEIGHT;

    // Index active traffic cars by their road segment for O(1) depth-sorted projection
    const trafficBySegment = new Map<number, TrackEntity[]>();
    for (let i = 0; i < state.entities.length; i++) {
      const entity = state.entities[i];
      const entitySeg = Math.floor(entity.z / SEGMENT_LENGTH);
      if (entitySeg >= baseSegIndex && entitySeg < baseSegIndex + DRAW_DISTANCE) {
        const list = trafficBySegment.get(entitySeg);
        if (list) {
          list.push(entity);
        } else {
          trafficBySegment.set(entitySeg, [entity]);
        }
      }
    }

    const projectedTraffic: ProjectedTrafficDraw[] = [];

    let maxY: number = H;
    let x = 0;
    let dx = -(baseSegment.curve * basePercent);

    let drawnCount = 0;
    let spriteCount = 0;
    let prevSegY = prevBaseY;

    for (let n = 0; n < DRAW_DISTANCE; n++) {
      const segIdx = baseSegIndex + n;
      const segment = track.getSegment(segIdx);
      const segY1 = prevSegY;
      const segY2 = segment.y;
      prevSegY = segY2;

      const rawCamZ1 = (n - basePercent) * SEGMENT_LENGTH;
      const rawCamZ2 = (n + 1 - basePercent) * SEGMENT_LENGTH;

      const camX1 = state.playerX * ROAD_WIDTH - x;
      const camX2 = state.playerX * ROAD_WIDTH - (x + dx);

      x += dx;
      dx += segment.curve;

      if (rawCamZ2 <= 40) {
        continue;
      }

      const camZ1 = Math.max(40, rawCamZ1);
      const camZ2 = rawCamZ2;

      const scale1 = CAMERA_DEPTH / camZ1;
      const scale2 = CAMERA_DEPTH / camZ2;

      const camY1 = segY1 - cameraWorldY;
      const camY2 = segY2 - cameraWorldY;

      let screenX1 = W / 2 - scale1 * camX1 * (W / 2);
      let screenY1 = effectiveHorizonY - scale1 * camY1 * (H / 2);
      let screenW1 = scale1 * ROAD_WIDTH * (W / 2);

      const screenX2 = W / 2 - scale2 * camX2 * (W / 2);
      const screenY2 = effectiveHorizonY - scale2 * camY2 * (H / 2);
      const screenW2 = scale2 * ROAD_WIDTH * (W / 2);

      // Project any traffic cars currently inside this segment with exact sub-segment interpolation
      const segCars = trafficBySegment.get(segIdx);
      if (segCars) {
        for (let c = 0; c < segCars.length; c++) {
          const car = segCars[c];
          const carCamZ = car.z - state.position;
          if (carCamZ <= 120) continue;
          const subT = Math.max(
            0,
            Math.min(1, (car.z - segIdx * SEGMENT_LENGTH) / SEGMENT_LENGTH)
          );
          const carScale = CAMERA_DEPTH / carCamZ;
          const carCamX = camX1 + (camX2 - camX1) * subT;
          const carCamY = camY1 + (camY2 - camY1) * subT;
          const carRoadW = carScale * ROAD_WIDTH * (W / 2);
          const carCenterX = W / 2 - carScale * carCamX * (W / 2);
          const carScreenY = effectiveHorizonY - carScale * carCamY * (H / 2);
          const carScreenX = carCenterX + car.offset * carRoadW;

          if (carScreenY < H + 85 && carRoadW >= 7) {
            projectedTraffic.push({
              segmentIndex: segIdx,
              x: carScreenX,
              y: carScreenY,
              w: carRoadW,
              colorIndex: car.colorIndex,
              clipY: maxY,
            });
          }
        }
      }

      // Record billboards & gantries even when their road base dips behind a crest so tops peek over!
      if (
        (segment.gate || segment.props.length > 0) &&
        screenY2 < H + 110 &&
        screenW2 >= 6
      ) {
        const sp = this.spritePool[spriteCount++];
        sp.segmentIndex = segIdx;
        sp.x2 = screenX2;
        sp.y2 = screenY2;
        sp.w2 = screenW2;
        sp.clipY = maxY;
      }

      // Occluded behind a foreground hill crest or below viewport
      if (screenY2 >= maxY || screenY2 >= screenY1) {
        continue;
      }

      // Linearly clip bottom edge cleanly onto the crest / viewport ceiling maxY
      if (screenY1 > maxY) {
        const t = (maxY - screenY2) / (screenY1 - screenY2);
        screenX1 = screenX2 + (screenX1 - screenX2) * t;
        screenW1 = screenW2 + (screenW1 - screenW2) * t;
        screenY1 = maxY;
      }

      const clampedY1 = maxY;
      const clampedY2 = Math.max(48, Math.round(screenY2));

      if (clampedY1 <= clampedY2) {
        continue;
      }

      const proj = this.projectedPool[drawnCount++];
      proj.segmentIndex = segIdx;
      proj.x1 = screenX1;
      proj.y1 = clampedY1;
      proj.w1 = screenW1;
      proj.x2 = screenX2;
      proj.y2 = clampedY2;
      proj.w2 = screenW2;
      proj.clipY = maxY;
      proj.stripeParity = Math.floor(segIdx / RUMBLE_LENGTH) % 2 === 0;
      proj.isGateLine = Boolean(segment.gate);
      // Stabilize only distant sub-pixel segments so close-up tall hill crests stay razor-crisp!
      proj.isFarHorizon = n > 85 || (n > 55 && clampedY1 - clampedY2 <= 1);

      maxY = clampedY2;
    }

    // Pass 3A: Draw grass bands cleanly across full width (including hill crests rising above horizon!)
    for (let i = 0; i < drawnCount; i++) {
      const p = this.projectedPool[i];
      ctx.fillStyle = p.isFarHorizon
        ? '#359E00'
        : p.stripeParity
        ? '#39A800'
        : '#319400';
      ctx.fillRect(0, p.y2, W, p.y1 - p.y2);
    }

    // Pass 3B: Connect distant level road smoothly to horizon when visible below horizon line
    if (drawnCount > 0) {
      const far = this.projectedPool[drawnCount - 1];
      if (far.y2 > effectiveHorizonY && far.y2 - effectiveHorizonY < 14) {
        this.drawRoadSurface(
          ctx,
          far.x2,
          far.y2,
          far.w2,
          far.x2,
          effectiveHorizonY,
          Math.max(1.5, far.w2 * 0.45),
          false,
          false,
          true
        );
      }
    }

    // Pass 3C: Draw road surface, kerbs, edge lines & centerline ON TOP of grass (back-to-front)
    for (let i = drawnCount - 1; i >= 0; i--) {
      const p = this.projectedPool[i];
      this.drawRoadSurface(
        ctx,
        p.x1,
        p.y1,
        p.w1,
        p.x2,
        p.y2,
        p.w2,
        p.stripeParity,
        p.isGateLine,
        p.isFarHorizon
      );
    }

    // 4. Depth-Sorted Props, Gantries & Traffic Cars (strict back-to-front painter's order, crest-clipped)
    let propIdx = spriteCount - 1;
    let carIdx = projectedTraffic.length - 1;

    while (propIdx >= 0 || carIdx >= 0) {
      const propSeg = propIdx >= 0 ? this.spritePool[propIdx].segmentIndex : -1;
      const carSeg = carIdx >= 0 ? projectedTraffic[carIdx].segmentIndex : -1;

      if (propSeg >= carSeg) {
        const sp = this.spritePool[propIdx--];
        const seg = track.getSegment(sp.segmentIndex);

        for (let p = 0; p < seg.props.length; p++) {
          const prop = seg.props[p];
          const spriteX = sp.x2 + prop.offset * sp.w2;
          drawRoadsideProp(ctx, prop.kind, spriteX, sp.y2, sp.w2, sp.clipY);
        }

        if (seg.gate) {
          drawGantry(
            ctx,
            sp.x2,
            sp.y2,
            sp.w2,
            seg.gate,
            state.countdownStep,
            sp.clipY
          );
        }
      } else {
        const tc = projectedTraffic[carIdx--];
        drawTrafficCar(ctx, tc.x, tc.y, tc.w, tc.colorIndex, tc.clipY);
      }
    }

    // 5. Off-Track Dust & Cornering Tire Wisps
    for (let i = 0; i < state.dustParticles.length; i++) {
      const p = state.dustParticles[i];
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // 6. Player GT Sportscar Sprite (blinks briefly after track restart; engulfed by fireball during crash)
    const showCarDuringCrash =
      state.crashTimer <= 0 || state.crashTimer < 0.85;
    const hideForRespawnBlink =
      state.respawnBlinkTimer > 0 &&
      Math.floor(state.respawnBlinkTimer * 12) % 2 === 0;

    if (showCarDuringCrash && !hideForRespawnBlink) {
      drawPlayerCar(
        ctx,
        W / 2,
        H - 12 + state.rumbleOffsetY,
        state.steerVisual,
        state.wheelPhase,
        state.isBraking,
        state.isOffTrack,
        state.carSlope
      );
    }

    // Retro pixel fireball burst on billboard crash
    if (state.crashTimer > 0.35) {
      this.drawCrashExplosion(ctx, W / 2, H - 34, state.crashTimer);
    }

    if (hasShake) {
      ctx.restore();
    }

    // 7. Classic Pole Position Top Arcade HUD & In-World Callouts (always steady above shake)
    this.drawArcadeHud(ctx, W, state);
  }

  private drawCrashExplosion(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    crashTimer: number
  ): void {
    // Progress 0 (moment of impact) -> 1 (dissipated)
    const progress = Math.max(0, Math.min(1, (1.65 - crashTimer) / 1.3));
    const radius = Math.round(18 + Math.sin(progress * Math.PI) * 38);
    const flicker = Math.floor(crashTimer * 18) % 2;

    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy));

    // Outer crimson smoke/fire blocks
    ctx.fillStyle = flicker === 0 ? '#DC2626' : '#B91C1C';
    ctx.fillRect(-radius, -Math.round(radius * 0.65), radius * 2, Math.round(radius * 1.15));
    ctx.fillRect(-Math.round(radius * 0.72), -radius, Math.round(radius * 1.44), Math.round(radius * 1.55));

    // Mid bright orange flame core
    const mid = Math.round(radius * 0.7);
    ctx.fillStyle = flicker === 0 ? '#FF6A00' : '#F97316';
    ctx.fillRect(-mid, -Math.round(mid * 0.7), mid * 2, Math.round(mid * 1.2));
    ctx.fillRect(-Math.round(mid * 0.65), -mid, Math.round(mid * 1.3), Math.round(mid * 1.45));

    // Hot yellow-white center flash
    if (progress < 0.75) {
      const inner = Math.round(radius * 0.38);
      ctx.fillStyle = flicker === 0 ? '#FFE600' : '#FFFFFF';
      ctx.fillRect(-inner, -Math.round(inner * 0.75), inner * 2, Math.round(inner * 1.3));
    }

    ctx.restore();
  }

  private drawSkyAndClouds(
    ctx: CanvasRenderingContext2D,
    W: number,
    horizonY: number,
    skyOffset: number,
    horizonPitchOffset: number
  ): void {
    // Upper cobalt arcade blue (HUD zone + sky)
    ctx.fillStyle = '#246BFF';
    ctx.fillRect(0, 0, W, Math.max(48, horizonY - 26));

    // Mid-lower sky band right above mountains
    ctx.fillStyle = '#3A7DFF';
    ctx.fillRect(0, horizonY - 26, W, 16);
    ctx.fillStyle = '#5392FF';
    ctx.fillRect(0, horizonY - 10, W, 10);

    // Wrapping pixel clouds (period = 960px) shifting softly with vertical pitch
    const offset = ((skyOffset % 960) + 960) % 960;
    const cloudPitchY = Math.round(horizonPitchOffset * 0.55);
    const clouds: Array<[number, number, number]> = [
      [70, 76, 1.0],
      [285, 106, 0.72],
      [430, 70, 0.88],
      [620, 96, 1.05],
      [815, 78, 0.78],
    ];

    for (const [baseX, cy, scale] of clouds) {
      let sx = baseX - offset;
      if (sx < -100) sx += 960;
      if (sx > W + 100) sx -= 960;
      const pitchedY = Math.max(58, cy + cloudPitchY);
      if (sx > -90 && sx < W + 90 && pitchedY < horizonY - 12) {
        this.drawPixelCloud(ctx, Math.round(sx), pitchedY, scale);
      }
    }
  }

  private drawPixelCloud(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number
  ): void {
    const s = Math.max(2, Math.round(4 * scale));
    // Soft underside shadow
    ctx.fillStyle = '#CFE2FF';
    ctx.fillRect(x - 5 * s, y + s, 12 * s, s);
    ctx.fillRect(x - 3 * s, y + 2 * s, 8 * s, Math.max(1, Math.round(s * 0.6)));

    // Crisp white pixel puff silhouette
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x - 6 * s, y, 13 * s, s);
    ctx.fillRect(x - 4 * s, y - s, 9 * s, s);
    ctx.fillRect(x - 2 * s, y - 2 * s, 5 * s, s);
    ctx.fillRect(x + 4 * s, y - s, 2 * s, s);
    ctx.fillRect(x - 7 * s, y - Math.round(s * 0.4), 2 * s, Math.round(s * 0.7));
  }

  private drawMountainHorizon(
    ctx: CanvasRenderingContext2D,
    W: number,
    horizonY: number,
    farOffset: number,
    nearOffset: number
  ): void {
    // Far jagged blue-gray mountain range (period 960px, wraps cleanly)
    const farNorm = ((farOffset % 960) + 960) % 960;
    const farPeaks: Array<[number, number]> = [
      [0, 14],
      [35, 22],
      [68, 13],
      [110, 26],
      [155, 16],
      [200, 20],
      [250, 12],
      [305, 25],
      [350, 15],
      [405, 28],
      [455, 17],
      [510, 22],
      [560, 13],
      [615, 24],
      [665, 16],
      [720, 27],
      [775, 14],
      [830, 21],
      [890, 15],
      [960, 14],
    ];

    for (let tile = -1; tile <= 1; tile++) {
      const startX = tile * 960 - farNorm;
      if (startX > W || startX + 960 < 0) continue;

      ctx.fillStyle = '#4B6B88';
      ctx.beginPath();
      ctx.moveTo(startX, horizonY);
      for (const [px, ph] of farPeaks) {
        ctx.lineTo(startX + px, horizonY - ph);
      }
      ctx.lineTo(startX + 960, horizonY);
      ctx.closePath();
      ctx.fill();

      // Pixel ridge shading band
      ctx.fillStyle = '#3B5670';
      ctx.fillRect(startX, horizonY - 9, 960, 9);
    }

    // Near warm brown Pole Position foothills (period 960px, faster parallax!)
    const nearNorm = ((nearOffset % 960) + 960) % 960;
    const nearHills: Array<[number, number]> = [
      [0, 8],
      [48, 14],
      [95, 7],
      [148, 16],
      [210, 9],
      [270, 13],
      [325, 6],
      [390, 17],
      [452, 10],
      [510, 14],
      [575, 8],
      [635, 16],
      [705, 9],
      [768, 15],
      [835, 7],
      [902, 13],
      [960, 8],
    ];

    for (let tile = -1; tile <= 1; tile++) {
      const startX = tile * 960 - nearNorm;
      if (startX > W || startX + 960 < 0) continue;

      ctx.fillStyle = '#7D5118';
      ctx.beginPath();
      ctx.moveTo(startX, horizonY);
      for (const [px, ph] of nearHills) {
        ctx.lineTo(startX + px, horizonY - ph);
      }
      ctx.lineTo(startX + 960, horizonY);
      ctx.closePath();
      ctx.fill();

      // Sunlit ochre crest line + earthy base strip
      ctx.fillStyle = '#996622';
      for (let i = 0; i < nearHills.length - 1; i++) {
        const [x1, h1] = nearHills[i];
        const [x2, h2] = nearHills[i + 1];
        if (h2 > h1) {
          ctx.fillRect(
            Math.round(startX + (x1 + x2) * 0.5 - 6),
            horizonY - Math.round((h1 + h2) * 0.5),
            12,
            2
          );
        }
      }
      ctx.fillStyle = '#5C3B0E';
      ctx.fillRect(startX, horizonY - 3, 960, 3);
    }
  }

  private drawRoadSurface(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    w1: number,
    x2: number,
    y2: number,
    w2: number,
    stripeParity: boolean,
    isGateLine: boolean,
    isFarHorizon: boolean
  ): void {
    // Extend bottom edge by 0.6px when drawing back-to-front so adjacent polygons seal 100% airtight (zero green seams!)
    const yBottom = y1 + 0.6;

    // 1. Iconic Red-and-White striped kerbs marking both track edges
    const kerbW1 = Math.max(2, w1 * 0.14);
    const kerbW2 = Math.max(1, w2 * 0.14);
    ctx.fillStyle = isFarHorizon
      ? '#D95B5B'
      : stripeParity
      ? '#E11D1D'
      : '#FFFFFF';
    // Left kerb
    this.fillQuad(
      ctx,
      x1 - w1 - kerbW1,
      yBottom,
      x1 - w1 + 0.5,
      yBottom,
      x2 - w2 + 0.5,
      y2,
      x2 - w2 - kerbW2,
      y2
    );
    // Right kerb
    this.fillQuad(
      ctx,
      x1 + w1 - 0.5,
      yBottom,
      x1 + w1 + kerbW1,
      yBottom,
      x2 + w2 + kerbW2,
      y2,
      x2 + w2 - 0.5,
      y2
    );

    // 2. Charcoal Asphalt surface
    ctx.fillStyle = isFarHorizon
      ? '#484848'
      : stripeParity
      ? '#4B4B4B'
      : '#454545';
    this.fillQuad(
      ctx,
      x1 - w1,
      yBottom,
      x1 + w1,
      yBottom,
      x2 + w2,
      y2,
      x2 - w2,
      y2
    );

    // 3. Outer crisp white edge line & Pole Position yellow inner verge lines
    const edgeW1 = Math.max(1, w1 * 0.025);
    const edgeW2 = Math.max(0.8, w2 * 0.025);
    ctx.fillStyle = '#F3F4F6';
    this.fillQuad(
      ctx,
      x1 - w1,
      yBottom,
      x1 - w1 + edgeW1,
      yBottom,
      x2 - w2 + edgeW2,
      y2,
      x2 - w2,
      y2
    );
    this.fillQuad(
      ctx,
      x1 + w1 - edgeW1,
      yBottom,
      x1 + w1,
      yBottom,
      x2 + w2,
      y2,
      x2 + w2 - edgeW2,
      y2
    );

    const yellowInset1 = w1 * 0.055;
    const yellowInset2 = w2 * 0.055;
    const yellowW1 = Math.max(1, w1 * 0.022);
    const yellowW2 = Math.max(0.8, w2 * 0.022);
    ctx.fillStyle = '#FACC15';
    this.fillQuad(
      ctx,
      x1 - w1 + yellowInset1,
      yBottom,
      x1 - w1 + yellowInset1 + yellowW1,
      yBottom,
      x2 - w2 + yellowInset2 + yellowW2,
      y2,
      x2 - w2 + yellowInset2,
      y2
    );
    this.fillQuad(
      ctx,
      x1 + w1 - yellowInset1 - yellowW1,
      yBottom,
      x1 + w1 - yellowInset1,
      yBottom,
      x2 + w2 - yellowInset2,
      y2,
      x2 + w2 - yellowInset2 - yellowW2,
      y2
    );

    // 4. Dashed white centerline (suppressed in far sub-pixel horizon to prevent flicker)
    if (stripeParity && !isFarHorizon) {
      const dashW1 = Math.max(1, w1 * 0.028);
      const dashW2 = Math.max(0.8, w2 * 0.028);
      ctx.fillStyle = '#FFFFFF';
      this.fillQuad(
        ctx,
        x1 - dashW1,
        yBottom,
        x1 + dashW1,
        yBottom,
        x2 + dashW2,
        y2,
        x2 - dashW2,
        y2
      );
    }

    // 5. Red-and-white checkered transverse timing strip on START / TIME GATE segments
    if (isGateLine && y1 > y2) {
      const tiles = 14;
      for (let t = 0; t < tiles; t++) {
        const fA = -1 + (2 * t) / tiles;
        const fB = -1 + (2 * (t + 1)) / tiles;
        ctx.fillStyle = t % 2 === 0 ? '#E11D1D' : '#FFFFFF';
        this.fillQuad(
          ctx,
          x1 + w1 * fA,
          yBottom,
          x1 + w1 * fB,
          yBottom,
          x2 + w2 * fB,
          y2,
          x2 + w2 * fA,
          y2
        );
      }
    }
  }

  private fillQuad(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    x3: number,
    y3: number,
    x4: number,
    y4: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);
    ctx.closePath();
    ctx.fill();
  }

  private drawArcadeHud(
    ctx: CanvasRenderingContext2D,
    W: number,
    state: RenderState
  ): void {
    ctx.save();
    ctx.textBaseline = 'top';

    const drawHudText = (
      text: string,
      x: number,
      y: number,
      color: string,
      align: CanvasTextAlign,
      size = 11
    ) => {
      ctx.font = `700 ${size}px "Press Start 2P", monospace`;
      ctx.textAlign = align;
      // Crisp 1px arcade drop shadow for guaranteed contrast against bright sky/clouds
      ctx.fillStyle = '#0D266B';
      ctx.fillText(text, x + 1, y + 1);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    };

    // Row 1: TOP (pink) | TIME (yellow) | GATE / LAP (bright green)
    drawHudText('TOP', 14, 12, '#FF8A9B', 'left', 10);
    drawHudText(String(state.topScore).padStart(6, ' '), 150, 12, '#FF8A9B', 'right', 10);

    drawHudText('TIME', W / 2, 12, '#FFE600', 'center', 10);

    const mins = Math.floor(state.elapsedSeconds / 60);
    const secs = Math.floor(state.elapsedSeconds % 60);
    const lapText = `${mins}"${String(secs).padStart(2, '0')}`;
    drawHudText(`G${state.gateNumber}`, W - 134, 12, '#6BFF4E', 'left', 10);
    drawHudText(lapText, W - 14, 12, '#6BFF4E', 'right', 10);

    // Row 2: SCORE (white) | Countdown seconds (yellow / urgent red) | SPEED mph (white)
    drawHudText('SCORE', 14, 30, '#FFFFFF', 'left', 10);
    drawHudText(String(state.score).padStart(6, ' '), 150, 30, '#FFFFFF', 'right', 10);

    const timeSec = Math.ceil(state.timeRemaining);
    const isLowTime =
      state.gameState === 'PLAYING' && timeSec <= 10 && timeSec > 0;
    const flashRed = isLowTime && Math.floor(state.elapsedSeconds * 6) % 2 === 0;
    drawHudText(
      String(timeSec).padStart(2, '0'),
      W / 2,
      29,
      flashRed ? '#FF3B3B' : '#FFE600',
      'center',
      13
    );

    const speedMph = Math.round(
      (state.speed / state.maxSpeed) * GAME_CONSTANTS.DISPLAY_MAX_MPH
    );
    drawHudText('SPEED', W - 150, 30, '#FFFFFF', 'left', 10);
    drawHudText(`${speedMph}mph`, W - 14, 30, '#FFFFFF', 'right', 10);

    // Row 3 (left): Live overtake counter cleanly aligned under SCORE
    drawHudText('PASS', 14, 46, '#7DD3FC', 'left', 8);
    drawHudText(String(state.overtakes).padStart(3, ' '), 150, 46, '#7DD3FC', 'right', 8);

    // Subtle Gate Approaching cue when within 500m of the next Time Gate
    if (
      state.gameState === 'PLAYING' &&
      state.distanceToNextGateMeters <= 520 &&
      state.distanceToNextGateMeters > 20 &&
      !state.gateBannerText
    ) {
      drawHudText(
        `TIME GATE ${state.gateNumber} · ${state.distanceToNextGateMeters}M`,
        W / 2,
        52,
        '#6BFF4E',
        'center',
        8
      );
    }

    // Upcoming sharp curve directional cue (steady, crisp sign with animated arrow count—no harsh flicker)
    if (state.gameState === 'PLAYING' && state.upcomingCurve && !state.gateBannerText) {
      const phase = Math.floor(state.elapsedSeconds * 5) % 3;
      const arrows = phase === 0 ? '<' : phase === 1 ? '<<' : '<<<';
      const rightArrows = phase === 0 ? '>' : phase === 1 ? '>>' : '>>>';
      const cue =
        state.upcomingCurve === 'LEFT'
          ? `${arrows} SHARP LEFT`
          : `SHARP RIGHT ${rightArrows}`;
      drawHudText(cue, W / 2, 66, '#FFE600', 'center', 9);
    }

    // Off-track feedback cue (explicit text + icon-free crisp arcade notice)
    if (state.gameState === 'PLAYING' && state.isOffTrack && state.speed > 500) {
      drawHudText('OFF TRACK', W / 2, 244, '#FFE600', 'center', 8);
    }

    // Celebratory GO! or TIME EXTENDED gate banner
    if (state.gateBannerText && state.gateBannerAlpha > 0) {
      ctx.globalAlpha = state.gateBannerAlpha;
      const boxW = 320;
      const boxH = state.gateBannerSubtext ? 44 : 28;
      const boxX = Math.round((W - boxW) / 2);
      const boxY = 64;

      ctx.fillStyle = 'rgba(15, 17, 23, 0.82)';
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.strokeStyle = '#FFE600';
      ctx.lineWidth = 2;
      ctx.strokeRect(boxX + 1, boxY + 1, boxW - 2, boxH - 2);

      drawHudText(state.gateBannerText, W / 2, boxY + 9, '#FFE600', 'center', 11);
      if (state.gateBannerSubtext) {
        drawHudText(
          state.gateBannerSubtext,
          W / 2,
          boxY + 26,
          '#6BFF4E',
          'center',
          7
        );
      }
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }
}
