import {
  GAME_CONSTANTS,
  PropKind,
  RoadsideProp,
  TrackSegment,
} from './types';

const BILLBOARD_KINDS: PropKind[] = [
  'billboard_apex',
  'billboard_turbo',
  'billboard_tires',
  'billboard_fuel',
  'billboard_pole',
];

function easeIn(a: number, b: number, p: number): number {
  return a + (b - a) * Math.pow(p, 2);
}

function easeInOut(a: number, b: number, p: number): number {
  return a + (b - a) * (-Math.cos(p * Math.PI) / 2 + 0.5);
}

/**
 * Procedural infinite track generator with rolling hills, valleys, occasional
 * blind crests, gentle/sharp bends, billboards, chevrons, and ~90s TIME GATES.
 */
export class InfiniteTrackGenerator {
  private segments: TrackSegment[] = [];
  private baseIndex = 0;
  private nextIndex = 0;
  private currentY = 0;
  private nextGateNumber = 1;
  private nextGateSegment: number = GAME_CONSTANTS.GATE_SEGMENT_INTERVAL;
  private lastCurveDirection = 1;
  private lastHillDirection = 1;
  private sectionCounter = 0;
  private billboardCursor = 0;
  private seed = 1982;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.segments = [];
    this.baseIndex = 0;
    this.nextIndex = 0;
    this.currentY = 0;
    this.nextGateNumber = 1;
    this.nextGateSegment = GAME_CONSTANTS.GATE_SEGMENT_INTERVAL;
    this.lastCurveDirection = 1;
    this.lastHillDirection = 1;
    this.sectionCounter = 0;
    this.billboardCursor = 0;
    this.seed = (Date.now() ^ 0x5f3759df) >>> 0;

    // Flat opening starting grid so START gantry stands cleanly on level ground
    this.addStraight(48, 0, true);
    this.ensureGeneratedAhead(0);
  }

  private nextRand(): number {
    let t = (this.seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  private randRange(min: number, max: number): number {
    return min + this.nextRand() * (max - min);
  }

  private randInt(min: number, max: number): number {
    return Math.floor(this.randRange(min, max + 1));
  }

  private nextBillboardKind(): PropKind {
    const kind = BILLBOARD_KINDS[this.billboardCursor % BILLBOARD_KINDS.length];
    this.billboardCursor++;
    return kind;
  }

  /**
   * Pick a bounded elevation delta that keeps overall height drifting smoothly near 0.
   */
  private chooseHillDelta(minMag: number, maxMag: number): number {
    const mag = this.randRange(minMag, maxMag);
    if (this.currentY > 2200) {
      this.lastHillDirection = -1;
    } else if (this.currentY < -2200) {
      this.lastHillDirection = 1;
    } else if (this.nextRand() < 0.72) {
      this.lastHillDirection *= -1;
    }
    return this.lastHillDirection * mag;
  }

  private pushSegment(
    curve: number,
    y: number,
    props: RoadsideProp[] = []
  ): TrackSegment {
    const idx = this.nextIndex++;
    this.currentY = y;
    const seg: TrackSegment = {
      index: idx,
      curve,
      y,
      props,
    };

    if (idx === GAME_CONSTANTS.START_GANTRY_SEGMENT) {
      seg.gate = { kind: 'START', gateNumber: 0 };
    }

    this.segments.push(seg);
    return seg;
  }

  private addStraight(
    length: number,
    yDelta = 0,
    isOpening = false
  ): void {
    const startY = this.currentY;
    const endY = startY + yDelta;

    for (let i = 0; i < length; i++) {
      const p = (i + 1) / length;
      const segY = yDelta === 0 ? startY : easeInOut(startY, endY, p);
      const props: RoadsideProp[] = [];

      if (isOpening) {
        if (i === 26) {
          props.push({ kind: 'billboard_apex', offset: -1.48 });
          props.push({ kind: 'billboard_turbo', offset: 1.48 });
        } else if (i === 42) {
          props.push({ kind: 'billboard_pole', offset: 1.52 });
        }
      } else if (i > 6 && i < length - 6 && i % 24 === 0) {
        const side = (this.billboardCursor % 2 === 0 ? 1 : -1) * 1.5;
        props.push({ kind: this.nextBillboardKind(), offset: side });
      }
      this.pushSegment(0, segY, props);
    }
  }

  /**
   * Add a rolling hill + drop crest (up then down) optionally paired with gentle curvature.
   */
  private addBlindCrestSection(
    climbLen: number,
    dropLen: number,
    peakHeight: number,
    dropDelta: number,
    gentleCurve = 0
  ): void {
    const startY = this.currentY;
    const peakY = startY + peakHeight;
    const endY = peakY - dropDelta;
    const total = climbLen + dropLen;

    for (let i = 0; i < total; i++) {
      let segY: number;
      if (i < climbLen) {
        segY = easeInOut(startY, peakY, (i + 1) / climbLen);
      } else {
        segY = easeInOut(peakY, endY, (i - climbLen + 1) / dropLen);
      }

      // Smooth gentle curve across the roller if provided
      let c = 0;
      if (gentleCurve !== 0) {
        const frac = i / total;
        if (frac < 0.25) {
          c = easeIn(0, gentleCurve, frac / 0.25);
        } else if (frac > 0.75) {
          c = easeInOut(gentleCurve, 0, (frac - 0.75) / 0.25);
        } else {
          c = gentleCurve;
        }
      }

      const props: RoadsideProp[] = [];
      // Place retro billboard just past the crest so it peeks dramatically over the summit!
      if (i === climbLen + 6) {
        props.push({ kind: this.nextBillboardKind(), offset: -1.5 });
        props.push({ kind: this.nextBillboardKind(), offset: 1.5 });
      }

      this.pushSegment(c, segY, props);
    }
  }

  private addCurve(
    enter: number,
    hold: number,
    leave: number,
    curve: number,
    yDelta = 0
  ): void {
    const absCurve = Math.abs(curve);
    const isSharp = absCurve >= 4.8;
    const outerSign = curve > 0 ? -1 : 1;
    const chevronKind: PropKind = curve > 0 ? 'chevron_right' : 'chevron_left';

    const startY = this.currentY;
    const endY = startY + yDelta;
    const preLen = isSharp ? 14 : 0;
    const totalLen = preLen + enter + hold + leave;
    let step = 0;

    // Pre-corner braking zone chevrons before sharp bends
    if (isSharp) {
      for (let pre = 0; pre < preLen; pre++) {
        step++;
        const segY =
          yDelta === 0 ? startY : easeInOut(startY, endY, step / totalLen);
        const props: RoadsideProp[] = [];
        if (pre % 5 === 0) {
          props.push({ kind: chevronKind, offset: outerSign * 1.32 });
        }
        this.pushSegment(0, segY, props);
      }
    }

    for (let i = 0; i < enter; i++) {
      step++;
      const segY =
        yDelta === 0 ? startY : easeInOut(startY, endY, step / totalLen);
      const c = easeIn(0, curve, i / enter);
      const props: RoadsideProp[] = [];
      if (isSharp && i % 5 === 0) {
        props.push({ kind: chevronKind, offset: outerSign * 1.32 });
      }
      this.pushSegment(c, segY, props);
    }

    for (let i = 0; i < hold; i++) {
      step++;
      const segY =
        yDelta === 0 ? startY : easeInOut(startY, endY, step / totalLen);
      const props: RoadsideProp[] = [];
      if (isSharp && i % 6 === 0) {
        props.push({ kind: chevronKind, offset: outerSign * 1.32 });
      } else if (!isSharp && i === Math.floor(hold / 2)) {
        props.push({ kind: this.nextBillboardKind(), offset: outerSign * 1.52 });
      }
      this.pushSegment(curve, segY, props);
    }

    for (let i = 0; i < leave; i++) {
      step++;
      const segY =
        yDelta === 0 ? startY : easeInOut(startY, endY, step / totalLen);
      const c = easeInOut(curve, 0, i / leave);
      const props: RoadsideProp[] = [];
      if (isSharp && i < leave * 0.5 && i % 7 === 0) {
        props.push({ kind: chevronKind, offset: outerSign * 1.32 });
      }
      this.pushSegment(c, segY, props);
    }
  }

  private addGateStraight(): void {
    // Keep Time Gate terrace completely level for crisp landmark framing
    const gateNum = this.nextGateNumber++;
    const approach = 24;
    const exit = 28;
    const total = approach + exit;
    const terraceY = this.currentY;

    for (let i = 0; i < total; i++) {
      const props: RoadsideProp[] = [];
      if (i === 4) {
        props.push({ kind: 'billboard_apex', offset: -1.52 });
        props.push({ kind: 'billboard_turbo', offset: 1.52 });
      }
      const seg = this.pushSegment(0, terraceY, props);
      if (i === approach) {
        seg.gate = { kind: 'TIME_GATE', gateNumber: gateNum };
      }
    }

    this.nextGateSegment =
      this.nextIndex - exit + GAME_CONSTANTS.GATE_SEGMENT_INTERVAL;
  }

  /**
   * Ensure segments exist far ahead of the camera and prune far-behind history.
   */
  public ensureGeneratedAhead(cameraSegmentIndex: number): void {
    const bufferAhead = GAME_CONSTANTS.DRAW_DISTANCE + 240;

    while (this.nextIndex < cameraSegmentIndex + bufferAhead) {
      const distToGate = this.nextGateSegment - this.nextIndex;

      if (distToGate <= 32) {
        if (distToGate > 24) {
          this.addStraight(distToGate - 24, 0);
        }
        this.addGateStraight();
        continue;
      }

      // Smoothly level elevation entering the Time Gate approach with distance signs
      if (distToGate <= 165) {
        const approachLen = Math.max(12, distToGate - 24);
        const startIdx = this.nextIndex;
        const startY = this.currentY;
        // Gently ease back toward 0 over the first half of the gate approach so the gantry sits flat
        const settleLen = Math.min(48, Math.floor(approachLen * 0.6));

        for (let i = 0; i < approachLen; i++) {
          const remaining = this.nextGateSegment - (startIdx + i);
          const segY =
            i < settleLen
              ? easeInOut(startY, 0, (i + 1) / settleLen)
              : 0;
          const props: RoadsideProp[] = [];
          if (remaining === 150) {
            props.push({ kind: 'distance_500', offset: 1.4 });
            props.push({ kind: 'distance_500', offset: -1.4 });
          } else if (remaining === 85) {
            props.push({ kind: 'distance_250', offset: 1.4 });
            props.push({ kind: 'distance_250', offset: -1.4 });
          } else if (remaining === 38) {
            props.push({ kind: 'distance_100', offset: 1.4 });
            props.push({ kind: 'distance_100', offset: -1.4 });
          }
          this.pushSegment(0, segY, props);
        }
        continue;
      }

      this.appendNextProceduralSection();
    }

    const pruneThreshold = cameraSegmentIndex - 80;
    if (pruneThreshold > this.baseIndex + 80) {
      const removeCount = pruneThreshold - this.baseIndex;
      this.segments.splice(0, removeCount);
      this.baseIndex += removeCount;
    }
  }

  private appendNextProceduralSection(): void {
    this.sectionCounter++;
    const difficulty = Math.min(1, (this.nextGateNumber - 1) * 0.14);

    if (this.nextRand() < 0.78) {
      this.lastCurveDirection *= -1;
    }
    const dir = this.lastCurveDirection;

    // Opening sequence showcases rolling hills immediately, then a blind crest and sharp bend
    if (this.sectionCounter === 1) {
      // Gentle right sweeper climbing a smooth rolling hill
      this.addCurve(18, 46, 18, 1.9, 1500);
      this.addStraight(28, -900);
      return;
    }
    if (this.sectionCounter === 2) {
      // Iconic early blind crest roller into a medium left bend
      this.addBlindCrestSection(30, 32, 2350, 2500, -1.6);
      this.addCurve(16, 40, 16, -3.3, 950);
      this.addStraight(24, -400);
      return;
    }
    if (this.sectionCounter === 3) {
      // Sharp corner requiring lift/brake on a slight downhill grade
      this.addCurve(18, 42, 18, 5.8, -1100);
      this.addStraight(34, 800);
      return;
    }

    const roll = this.nextRand();

    if (roll < 0.2) {
      // Gentle sweeper with moderate rolling hill/dip
      const curve = dir * this.randRange(1.5, 2.45);
      const yDelta = this.chooseHillDelta(1100, 1900);
      this.addCurve(
        this.randInt(16, 24),
        this.randInt(44, 70),
        this.randInt(16, 24),
        curve,
        yDelta
      );
      this.addStraight(
        this.randInt(24, 46),
        -yDelta * this.randRange(0.45, 0.85)
      );
    } else if (roll < 0.4) {
      // Rolling blind crest (moderate-to-steep summit drop, occasionally curved)
      const peak = this.randRange(2150, 2850);
      const drop = this.randRange(2200, 2950);
      const gentleCurve =
        this.nextRand() < 0.55 ? dir * this.randRange(1.2, 2.2) : 0;
      this.addBlindCrestSection(
        this.randInt(28, 36),
        this.randInt(30, 38),
        peak,
        drop,
        gentleCurve
      );
      this.addStraight(this.randInt(20, 38), this.chooseHillDelta(400, 900));
    } else if (roll < 0.6) {
      // Medium sweeping bend over undulating terrain
      const curve = dir * this.randRange(3.2, 4.3);
      const yDelta = this.chooseHillDelta(1000, 1800);
      this.addCurve(
        this.randInt(16, 22),
        this.randInt(38, 58),
        this.randInt(16, 22),
        curve,
        yDelta
      );
      this.addStraight(this.randInt(24, 48), this.chooseHillDelta(600, 1300));
    } else if (roll < 0.74) {
      // Undulating S-Bend chicane (up on first bend, dip on second)
      const c1 = dir * this.randRange(2.8, 4.0 + difficulty * 0.6);
      const c2 = -dir * this.randRange(3.0, 4.4 + difficulty * 0.7);
      const y1 = this.chooseHillDelta(1100, 1750);
      this.addCurve(14, this.randInt(28, 40), 12, c1, y1);
      this.addStraight(this.randInt(12, 20), 0);
      this.addCurve(12, this.randInt(30, 44), 16, c2, -y1 * 0.9);
      this.addStraight(this.randInt(26, 46), 0);
      this.lastCurveDirection = -dir;
    } else if (roll < 0.93) {
      // Sharp corner / hairpin requiring lifting or braking, with gentle elevation change
      const sharpMag = this.randRange(5.6, 6.7 + difficulty * 0.6);
      const hillDelta = this.chooseHillDelta(700, 1450);
      this.addStraight(this.randInt(14, 22), 0);
      this.addCurve(
        this.randInt(16, 22),
        this.randInt(34, 52),
        this.randInt(16, 22),
        dir * sharpMag,
        hillDelta
      );
      this.addStraight(
        this.randInt(32, 54),
        -hillDelta * this.randRange(0.4, 0.8)
      );
    } else {
      // Fast double-roller straightaway (classic OutRun-style rhythm bumps)
      const h1 = this.randRange(1400, 2000);
      this.addBlindCrestSection(24, 24, h1, h1 * 1.05, 0);
      this.addStraight(this.randInt(26, 44), this.chooseHillDelta(500, 1000));
    }
  }

  public getSegment(globalIndex: number): TrackSegment {
    if (globalIndex >= this.nextIndex) {
      this.ensureGeneratedAhead(globalIndex);
    }
    const localIdx = globalIndex - this.baseIndex;
    if (localIdx < 0) {
      return this.segments[0];
    }
    if (localIdx >= this.segments.length) {
      return this.segments[this.segments.length - 1];
    }
    return this.segments[localIdx];
  }

  public getNextGateSegmentIndex(): number {
    return this.nextGateSegment;
  }

  public findUpcomingGateSegmentAfter(segmentIndex: number): number {
    const startLocal = Math.max(0, segmentIndex - this.baseIndex);
    for (let i = startLocal; i < this.segments.length; i++) {
      const seg = this.segments[i];
      if (seg.gate && seg.gate.kind === 'TIME_GATE' && seg.index > segmentIndex) {
        return seg.index;
      }
    }
    return this.nextGateSegment;
  }
}
