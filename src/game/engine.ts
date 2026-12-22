import { InfiniteTrackGenerator } from './trackGenerator';
import {
  DustParticle,
  EngineTelemetry,
  GAME_CONSTANTS,
  GameState,
  HudSnapshot,
  InputState,
  RenderState,
  TrackEntity,
} from './types';

export interface EngineCallbacks {
  onHudChange: (hud: HudSnapshot) => void;
  onCountdownBeep: (step: number) => void;
  onGatePassed: (gateNumber: number, bonusSeconds: number) => void;
  onLowTimeTick: (secondsLeft: number) => void;
  onOvertake: (gained: boolean) => void;
  onCrash: () => void;
  onGameOver: () => void;
}

function loadStoredInt(key: string, fallback: number): number {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function saveStoredInt(key: string, value: number): void {
  try {
    window.localStorage.setItem(key, String(Math.floor(value)));
  } catch {
    // Ignore storage quota or privacy-mode failures
  }
}

export class RacingEngine {
  public readonly track = new InfiniteTrackGenerator();

  private gameState: GameState = 'TITLE_MENU';
  private position = 0;
  private playerX = 0;
  private speed = 0;
  private steerVisual = 0;
  private wheelPhase = 0;
  private rumbleOffsetY = 0;

  // Parallax horizon layers & vertical slope pitch
  private skyOffset = 0;
  private mountainFarOffset = 0;
  private mountainNearOffset = 0;
  private horizonPitchOffset = 0;
  private carSlope = 0;

  // Scoring, timer, gates & overtakes
  private score = 0;
  private topScore: number;
  private bestGates: number;
  private overtakes = 0;
  private bestOvertakes: number;
  private isNewRecord = false;
  private timeRemaining: number = GAME_CONSTANTS.INITIAL_TIME_SECONDS;
  private elapsedSeconds = 0;
  private gateNumber = 1;
  private lastClearedGateSegment = 0;
  private lastLowTimeBeepSec = -1;

  // Countdown state
  private countdownTimer = 0;
  private countdownStep = 0;

  // Gate / crash notification banner
  private gateBannerText: string | null = null;
  private gateBannerSubtext: string | null = null;
  private gateBannerTimer = 0;

  // Crash & track restart state
  private crashTimer = 0;
  private respawnBlinkTimer = 0;
  private lastCrashSegmentIndex = -1;
  private screenShakeX = 0;
  private screenShakeY = 0;

  // Traffic coordinator state
  private nextTrafficSpawnZ = GAME_CONSTANTS.SEGMENT_LENGTH * 90;
  private nextEntityCounter = 1;

  // Visual particles & active traffic cars
  private dustParticles: DustParticle[] = [];
  private entities: TrackEntity[] = [];

  // Telemetry snapshot for audio engine
  private lastTelemetry: EngineTelemetry = {
    speedRatio: 0,
    isOffTrack: false,
    screechIntensity: 0,
    isBraking: false,
    isAccelerating: false,
    isActiveAudio: false,
  };

  private hudSyncAccumulator = 0;
  private callbacks: EngineCallbacks;

  constructor(callbacks: EngineCallbacks) {
    this.callbacks = callbacks;
    this.topScore = Math.max(
      GAME_CONSTANTS.DEFAULT_TOP_SCORE,
      loadStoredInt(
        GAME_CONSTANTS.STORAGE_TOP_SCORE,
        GAME_CONSTANTS.DEFAULT_TOP_SCORE
      )
    );
    this.bestGates = loadStoredInt(GAME_CONSTANTS.STORAGE_BEST_GATES, 0);
    this.bestOvertakes = loadStoredInt(GAME_CONSTANTS.STORAGE_BEST_OVERTAKES, 0);
    this.resetToTitle();
  }

  public getGameState(): GameState {
    return this.gameState;
  }

  public getTelemetry(): EngineTelemetry {
    return this.lastTelemetry;
  }

  public resetToTitle(): void {
    this.track.reset();
    this.gameState = 'TITLE_MENU';
    this.position = 0;
    this.playerX = 0;
    this.speed = 0;
    this.steerVisual = 0;
    this.wheelPhase = 0;
    this.rumbleOffsetY = 0;
    this.skyOffset = 0;
    this.mountainFarOffset = 0;
    this.mountainNearOffset = 0;
    this.horizonPitchOffset = 0;
    this.carSlope = 0;
    this.score = 0;
    this.overtakes = 0;
    this.isNewRecord = false;
    this.timeRemaining = GAME_CONSTANTS.INITIAL_TIME_SECONDS;
    this.elapsedSeconds = 0;
    this.gateNumber = 1;
    this.lastClearedGateSegment = 0;
    this.lastLowTimeBeepSec = -1;
    this.countdownTimer = 0;
    this.countdownStep = 0;
    this.gateBannerText = null;
    this.gateBannerSubtext = null;
    this.gateBannerTimer = 0;
    this.crashTimer = 0;
    this.respawnBlinkTimer = 0;
    this.lastCrashSegmentIndex = -1;
    this.screenShakeX = 0;
    this.screenShakeY = 0;
    this.nextTrafficSpawnZ = GAME_CONSTANTS.SEGMENT_LENGTH * 90;
    this.nextEntityCounter = 1;
    this.dustParticles = [];
    this.entities = [];
    this.emitHud();
  }

  public startRace(): void {
    this.track.reset();
    this.gameState = 'COUNTDOWN';
    this.position = 0;
    this.playerX = 0;
    this.speed = 0;
    this.steerVisual = 0;
    this.wheelPhase = 0;
    this.rumbleOffsetY = 0;
    this.skyOffset = 0;
    this.mountainFarOffset = 0;
    this.mountainNearOffset = 0;
    this.horizonPitchOffset = 0;
    this.carSlope = 0;
    this.score = 0;
    this.overtakes = 0;
    this.isNewRecord = false;
    this.timeRemaining = GAME_CONSTANTS.INITIAL_TIME_SECONDS;
    this.elapsedSeconds = 0;
    this.gateNumber = 1;
    this.lastClearedGateSegment = 0;
    this.lastLowTimeBeepSec = -1;
    this.countdownTimer = 0;
    this.countdownStep = 1;
    this.gateBannerText = null;
    this.gateBannerSubtext = null;
    this.gateBannerTimer = 0;
    this.crashTimer = 0;
    this.respawnBlinkTimer = 0;
    this.lastCrashSegmentIndex = -1;
    this.screenShakeX = 0;
    this.screenShakeY = 0;
    this.nextTrafficSpawnZ = GAME_CONSTANTS.SEGMENT_LENGTH * 90;
    this.nextEntityCounter = 1;
    this.dustParticles = [];
    this.entities = [];
    this.callbacks.onCountdownBeep(1);
    this.emitHud();
  }

  public togglePause(): void {
    if (this.gameState === 'PLAYING') {
      this.gameState = 'PAUSED';
      this.lastTelemetry = {
        ...this.lastTelemetry,
        isActiveAudio: false,
        screechIntensity: 0,
      };
      this.emitHud();
    } else if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      this.emitHud();
    }
  }

  public step(dt: number, input: InputState): void {
    const clampedDt = Math.min(dt, 0.05);

    if (this.gameState === 'PAUSED') {
      return;
    }

    if (this.gameState === 'TITLE_MENU') {
      // Gentle living clouds on title grid while car waits in front of START gantry
      this.skyOffset = (this.skyOffset + clampedDt * 8) % 960;
      this.lastTelemetry = {
        speedRatio: 0,
        isOffTrack: false,
        screechIntensity: 0,
        isBraking: false,
        isAccelerating: false,
        isActiveAudio: false,
      };
      return;
    }

    if (this.gameState === 'COUNTDOWN') {
      this.skyOffset = (this.skyOffset + clampedDt * 8) % 960;
      this.countdownTimer += clampedDt;
      // 0.0s = Red 1, 0.75s = Red 2, 1.5s = Red 3, 2.25s = GREEN (GO!)
      const nextStep =
        this.countdownTimer >= 2.25
          ? 4
          : this.countdownTimer >= 1.5
          ? 3
          : this.countdownTimer >= 0.75
          ? 2
          : 1;

      if (nextStep !== this.countdownStep) {
        this.countdownStep = nextStep;
        this.callbacks.onCountdownBeep(nextStep);
        if (nextStep === 4) {
          this.gameState = 'PLAYING';
          this.gateBannerText = 'GO!';
          this.gateBannerSubtext = 'REACH TIME GATE 1';
          this.gateBannerTimer = 1.6;
        }
        this.emitHud();
      }

      // Allow subtle engine revving feel if player holds gas during countdown
      this.lastTelemetry = {
        speedRatio: input.accelerate ? 0.24 : 0.06,
        isOffTrack: false,
        screechIntensity: 0,
        isBraking: false,
        isAccelerating: input.accelerate,
        isActiveAudio: true,
      };
      return;
    }

    if (this.gameState === 'GAME_OVER') {
      // Smooth coast-down after time expires
      this.speed = Math.max(0, this.speed - GAME_CONSTANTS.BRAKE_DECEL * 0.45 * clampedDt);
      this.advanceWorld(clampedDt, { left: false, right: false, accelerate: false, brake: true }, false);
      this.lastTelemetry = {
        speedRatio: this.speed / GAME_CONSTANTS.MAX_SPEED,
        isOffTrack: Math.abs(this.playerX) > 1.02,
        screechIntensity: 0,
        isBraking: false,
        isAccelerating: false,
        isActiveAudio: this.speed > 200,
      };
      return;
    }

    // Active PLAYING state — handle crash animation & track restart before resuming driving
    if (this.crashTimer > 0) {
      this.crashTimer = Math.max(0, this.crashTimer - clampedDt);
      this.updateParticles(clampedDt);
      // Traffic continues cruising while crashed so cars behind can naturally re-pass the player
      this.updateTraffic(clampedDt, false);

      // Decay crisp integer screen shake over the first 0.55s of impact
      const shakePower = Math.max(0, (this.crashTimer - 1.05) / 0.6);
      this.screenShakeX =
        shakePower > 0 ? Math.round((Math.random() * 2 - 1) * 7 * shakePower) : 0;
      this.screenShakeY =
        shakePower > 0 ? Math.round((Math.random() * 2 - 1) * 5 * shakePower) : 0;

      this.lastTelemetry = {
        speedRatio: 0,
        isOffTrack: false,
        screechIntensity: 0,
        isBraking: false,
        isAccelerating: false,
        isActiveAudio: false,
      };

      if (this.crashTimer === 0) {
        this.screenShakeX = 0;
        this.screenShakeY = 0;
        if (this.timeRemaining <= 0) {
          this.gameState = 'GAME_OVER';
          this.persistRecords();
          this.callbacks.onGameOver();
          this.emitHud();
          return;
        }
        // Restart cleanly centered on the asphalt with a safe clear zone around the car
        this.playerX = 0;
        this.speed = 0;
        this.steerVisual = 0;
        this.rumbleOffsetY = 0;
        this.position += GAME_CONSTANTS.SEGMENT_LENGTH * 3;
        this.clearTrafficAroundRespawn(this.position + 870);
        this.respawnBlinkTimer = 1.25;
        this.gateBannerText = null;
        this.gateBannerSubtext = null;
        this.gateBannerTimer = 0;
        this.emitHud();
      }
      return;
    }

    if (this.respawnBlinkTimer > 0) {
      this.respawnBlinkTimer = Math.max(0, this.respawnBlinkTimer - clampedDt);
    }

    this.elapsedSeconds += clampedDt;
    this.timeRemaining = Math.max(0, this.timeRemaining - clampedDt);

    // Low-time urgency ticks in the final 10 seconds
    if (this.timeRemaining > 0 && this.timeRemaining <= 10) {
      const wholeSec = Math.ceil(this.timeRemaining);
      if (wholeSec !== this.lastLowTimeBeepSec) {
        this.lastLowTimeBeepSec = wholeSec;
        this.callbacks.onLowTimeTick(wholeSec);
      }
    } else {
      this.lastLowTimeBeepSec = -1;
    }

    this.advanceWorld(clampedDt, input, true);

    if (this.crashTimer <= 0 && this.timeRemaining <= 0) {
      this.gameState = 'GAME_OVER';
      this.persistRecords();
      this.callbacks.onGameOver();
      this.emitHud();
      return;
    }

    this.hudSyncAccumulator += clampedDt;
    if (this.hudSyncAccumulator >= 0.06) {
      this.hudSyncAccumulator = 0;
      this.emitHud();
    }
  }

  private advanceWorld(dt: number, input: InputState, allowScoring: boolean): void {
    const {
      MAX_SPEED,
      ACCEL_BASE,
      BRAKE_DECEL,
      COAST_DECEL,
      OFF_ROAD_DECEL,
      OFF_ROAD_LIMIT_RATIO,
      STEER_SPEED,
      CENTRIFUGAL_FORCE,
      MAX_PLAYER_X,
      SEGMENT_LENGTH,
    } = GAME_CONSTANTS;

    const PLAYER_Z_OFFSET = 870;
    const prevPlayerSegIdx = Math.floor((this.position + PLAYER_Z_OFFSET) / SEGMENT_LENGTH);
    const currentSegment = this.track.getSegment(prevPlayerSegIdx);
    const isOffTrack = Math.abs(this.playerX) > 1.02;

    // Sample smooth local road gradient around the car (-0.5 downhill .. +0.5 uphill)
    const segBehind = this.track.getSegment(Math.max(0, prevPlayerSegIdx - 2));
    const segAhead = this.track.getSegment(prevPlayerSegIdx + 3);
    const rawSlope = (segAhead.y - segBehind.y) / (5 * SEGMENT_LENGTH);
    const clampedSlope = Math.max(-0.5, Math.min(0.5, rawSlope));

    // Smooth vertical camera pitch (+pitch on climbs lowers horizon to open sky; -pitch on drops raises vista)
    const targetPitch = Math.max(
      -GAME_CONSTANTS.HORIZON_PITCH_MAX_PX,
      Math.min(GAME_CONSTANTS.HORIZON_PITCH_MAX_PX, clampedSlope * 38)
    );
    const pitchLerp = Math.min(1, dt * 5.2);
    this.horizonPitchOffset += (targetPitch - this.horizonPitchOffset) * pitchLerp;
    this.carSlope += (clampedSlope * 2 - this.carSlope) * Math.min(1, dt * 8);

    // 1. Longitudinal acceleration / braking / subtle uphill drag & downhill boost
    const effectiveMaxSpeed =
      MAX_SPEED * (1 - clampedSlope * GAME_CONSTANTS.SLOPE_MAX_SPEED_DELTA * 2);

    if (input.accelerate && !input.brake) {
      const speedFraction = Math.min(1.12, this.speed / MAX_SPEED);
      const accelCurve = Math.max(0.18, 1.25 - 0.72 * speedFraction);
      this.speed += ACCEL_BASE * accelCurve * dt;
    } else if (input.brake) {
      this.speed -= BRAKE_DECEL * dt;
    } else {
      this.speed -= COAST_DECEL * dt;
    }

    // Apply subtle gravity along slope when rolling (slight slowdown uphill, subtle boost downhill)
    if (this.speed > 120 || clampedSlope < -0.02) {
      this.speed -= clampedSlope * GAME_CONSTANTS.SLOPE_GRAVITY * dt;
    }

    // Smoothly relax speed toward effectiveMaxSpeed so downhill boosts ease naturally on level ground
    if (this.speed > effectiveMaxSpeed) {
      this.speed = Math.max(
        effectiveMaxSpeed,
        this.speed - 2400 * dt
      );
    }

    // Grass heavily slows the car down (confirmed preference: slowdown, not crash)
    if (isOffTrack) {
      const offRoadCap = MAX_SPEED * OFF_ROAD_LIMIT_RATIO;
      if (this.speed > offRoadCap) {
        this.speed = Math.max(offRoadCap, this.speed - OFF_ROAD_DECEL * dt);
      }
    }

    const hardMaxSpeed = MAX_SPEED * (1 + GAME_CONSTANTS.SLOPE_MAX_SPEED_DELTA);
    this.speed = Math.max(0, Math.min(hardMaxSpeed, this.speed));
    const speedRatio = Math.min(1.08, this.speed / MAX_SPEED);

    // 2. Steering & centrifugal cornering drift
    const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    // Smooth steering visual lean
    const steerLerp = Math.min(1, dt * 14);
    this.steerVisual += (steerInput - this.steerVisual) * steerLerp;

    if (this.speed > 60) {
      const steeringAuthority = Math.min(1, speedRatio * 2.2) * (isOffTrack ? 0.72 : 1.0);
      this.playerX += steerInput * STEER_SPEED * steeringAuthority * dt;
      // Centrifugal pull pushes car outward on curves proportional to speed^2
      this.playerX -=
        dt * speedRatio * speedRatio * currentSegment.curve * CENTRIFUGAL_FORCE;
    }

    this.playerX = Math.max(-MAX_PLAYER_X, Math.min(MAX_PLAYER_X, this.playerX));

    // 3. Advance forward along infinite road
    const deltaZ = this.speed * dt;
    this.position += deltaZ;
    const cameraSegIdx = Math.floor(this.position / SEGMENT_LENGTH);
    const newPlayerSegIdx = Math.floor((this.position + PLAYER_Z_OFFSET) / SEGMENT_LENGTH);
    this.track.ensureGeneratedAhead(cameraSegIdx);

    // Wheel spin & off-track grass rumble (rock-steady on smooth asphalt)
    this.wheelPhase += speedRatio * dt * 26;
    if (isOffTrack && speedRatio > 0.08) {
      this.rumbleOffsetY = Math.sin(this.wheelPhase * 2.5) * 1.8;
      this.spawnDust(dt, speedRatio, true);
    } else {
      this.rumbleOffsetY = 0;
    }

    // 4. Parallax background shift matching curves & forward movement
    const curveShift = currentSegment.curve * speedRatio * dt;
    this.skyOffset = (this.skyOffset + 6 * dt + curveShift * 26) % 960;
    this.mountainFarOffset = (this.mountainFarOffset + curveShift * 72) % 960;
    this.mountainNearOffset = (this.mountainNearOffset + curveShift * 148) % 960;

    // 5. Tire screech intensity on fast bends and sharp turns
    const absCurve = Math.abs(currentSegment.curve);
    let screechIntensity = 0;
    if (!isOffTrack && speedRatio > 0.52 && absCurve > 2.2) {
      screechIntensity = Math.min(
        1,
        ((absCurve - 2.0) / 3.0) * ((speedRatio - 0.48) / 0.52)
      );
      if (screechIntensity > 0.32) {
        this.spawnDust(dt, speedRatio, false);
      }
    }

    // 6. Update particles & celebration banner
    this.updateParticles(dt);
    if (this.gateBannerTimer > 0) {
      this.gateBannerTimer = Math.max(0, this.gateBannerTimer - dt);
      if (this.gateBannerTimer === 0) {
        this.gateBannerText = null;
        this.gateBannerSubtext = null;
      }
    }

    // 7. Score accumulation & Time Gate detection
    if (allowScoring) {
      // Score rises faster at higher speed on-track (classic Pole Position style)
      const onTrackMultiplier = isOffTrack ? 0.3 : 1.0;
      this.score += deltaZ * 0.016 * onTrackMultiplier * (0.5 + speedRatio);

      if (Math.floor(this.score) > this.topScore) {
        this.topScore = Math.floor(this.score);
        this.isNewRecord = true;
      }

      // Check every segment crossed by the car for a TIME_GATE or BILLBOARD collision
      for (let segIdx = prevPlayerSegIdx + 1; segIdx <= newPlayerSegIdx; segIdx++) {
        const seg = this.track.getSegment(segIdx);
        if (
          seg.gate &&
          seg.gate.kind === 'TIME_GATE' &&
          seg.index > this.lastClearedGateSegment
        ) {
          this.handleTimeGateCrossed(seg.index, seg.gate.gateNumber);
        }

        // Crash if the sportscar hits any roadside billboard
        if (
          this.respawnBlinkTimer <= 0 &&
          seg.index !== this.lastCrashSegmentIndex &&
          this.speed > 200
        ) {
          for (let p = 0; p < seg.props.length; p++) {
            const prop = seg.props[p];
            if (
              prop.kind.startsWith('billboard_') &&
              Math.abs(this.playerX - prop.offset) < 0.44
            ) {
              this.lastCrashSegmentIndex = seg.index;
              this.triggerCrash('CRASH!  -10s');
              return;
            }
          }
        }
      }
    }

    // 8. Update cruising traffic cars, overtakes (+1/-1), and car-to-car collisions
    const hitTraffic = this.updateTraffic(dt, allowScoring);
    if (hitTraffic) {
      return;
    }

    this.lastTelemetry = {
      speedRatio,
      isOffTrack,
      screechIntensity,
      isBraking: input.brake && this.speed > 120,
      isAccelerating: input.accelerate,
      isActiveAudio: true,
    };
  }

  /**
   * Spawn and advance cruising traffic cars whose frequency scales with gateNumber.
   * Returns true if the player collided with a traffic car this frame.
   */
  private updateTraffic(dt: number, allowCollision: boolean): boolean {
    const {
      SEGMENT_LENGTH,
      DRAW_DISTANCE,
      TRAFFIC_MIN_SPEED,
      TRAFFIC_MAX_SPEED,
    } = GAME_CONSTANTS;
    const PLAYER_Z_OFFSET = 870;
    const playerWorldZ = this.position + PLAYER_Z_OFFSET;

    // 1. Spawn new traffic ahead scaled directly by gateNumber (1x, 2x, 3x, ... up to 5x)
    const gateMultiplier = Math.min(5, Math.max(1, this.gateNumber));
    const maxActiveCars = Math.min(18, 3 * gateMultiplier + 1);
    const baseIntervalSegments = Math.max(38, Math.round(185 / gateMultiplier));
    const horizonSpawnLimit = playerWorldZ + (DRAW_DISTANCE - 8) * SEGMENT_LENGTH;

    if (this.nextTrafficSpawnZ < playerWorldZ + 95 * SEGMENT_LENGTH) {
      this.nextTrafficSpawnZ = playerWorldZ + 95 * SEGMENT_LENGTH;
    }

    const LANES = [-0.58, 0, 0.58];
    let spawnSafetyCounter = 0;

    while (
      this.nextTrafficSpawnZ <= horizonSpawnLimit &&
      this.entities.length < maxActiveCars &&
      spawnSafetyCounter < 4
    ) {
      spawnSafetyCounter++;
      const spawnZ = this.nextTrafficSpawnZ;

      // Choose a valid lane that preserves same-lane spacing and never forms an impassable 3-wide wall
      const candidateLanes = LANES.filter((lane) => {
        let otherOccupiedNear = 0;
        for (let i = 0; i < this.entities.length; i++) {
          const other = this.entities[i];
          const dz = Math.abs(other.z - spawnZ);
          if (Math.abs(other.offset - lane) < 0.2) {
            if (dz < 24 * SEGMENT_LENGTH) return false;
          } else if (dz < 14 * SEGMENT_LENGTH) {
            otherOccupiedNear++;
          }
        }
        // Keep at least one lane open across any longitudinal slice
        return otherOccupiedNear < 2;
      });

      if (candidateLanes.length > 0) {
        const chosenLane =
          candidateLanes[Math.floor(Math.random() * candidateLanes.length)];
        const speed =
          TRAFFIC_MIN_SPEED +
          Math.random() * (TRAFFIC_MAX_SPEED - TRAFFIC_MIN_SPEED);

        this.entities.push({
          id: `car_${this.nextEntityCounter}`,
          kind: 'traffic_car',
          z: spawnZ,
          offset: chosenLane,
          speed,
          colorIndex: (this.nextEntityCounter - 1) % 6,
          passedByPlayer: false,
        });
        this.nextEntityCounter++;
      }

      const jitter = 0.78 + Math.random() * 0.44;
      this.nextTrafficSpawnZ = spawnZ + baseIntervalSegments * jitter * SEGMENT_LENGTH;
    }

    // 2. Advance traffic steadily in lane, prevent same-lane clipping, track overtakes & collisions
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const car = this.entities[i];

      // Prevent trailing cars in the same lane from clipping through a slower car ahead
      let effectiveSpeed = car.speed;
      for (let j = 0; j < this.entities.length; j++) {
        if (i === j) continue;
        const other = this.entities[j];
        if (Math.abs(other.offset - car.offset) < 0.2) {
          const gap = other.z - car.z;
          if (gap > 0 && gap < 16 * SEGMENT_LENGTH) {
            effectiveSpeed = Math.min(effectiveSpeed, other.speed);
          }
        }
      }

      car.z += effectiveSpeed * dt;

      // Prune cars far behind (long enough for re-passes if player slows/crashes) or far ahead
      if (
        car.z < playerWorldZ - 140 * SEGMENT_LENGTH ||
        car.z > playerWorldZ + (DRAW_DISTANCE + 90) * SEGMENT_LENGTH
      ) {
        this.entities.splice(i, 1);
        continue;
      }

      // Check car-to-car collision during active driving
      if (
        allowCollision &&
        this.crashTimer <= 0 &&
        this.respawnBlinkTimer <= 0 &&
        Math.abs(car.z - playerWorldZ) < 220 &&
        Math.abs(car.offset - this.playerX) < 0.36
      ) {
        // Remove the struck car cleanly so it cannot re-trigger during explosion
        this.entities.splice(i, 1);
        this.triggerCrash('CRASH!  -10s');
        return true;
      }

      // Track overtakes (+1 when player passes car, -1 when traffic car overtakes player)
      if (!car.passedByPlayer && playerWorldZ > car.z + 100) {
        car.passedByPlayer = true;
        this.overtakes += 1;
        if (this.overtakes > this.bestOvertakes) {
          this.bestOvertakes = this.overtakes;
        }
        this.callbacks.onOvertake(true);
        this.emitHud();
      } else if (car.passedByPlayer && car.z > playerWorldZ + 100) {
        car.passedByPlayer = false;
        this.overtakes = Math.max(0, this.overtakes - 1);
        this.callbacks.onOvertake(false);
        this.emitHud();
      }
    }

    return false;
  }

  private clearTrafficAroundRespawn(respawnWorldZ: number): void {
    for (let i = this.entities.length - 1; i >= 0; i--) {
      const car = this.entities[i];
      const dz = car.z - respawnWorldZ;
      // Clear any car right on top of or immediately ahead of the center respawn lane
      if (dz > -1000 && dz < 3800 && Math.abs(car.offset) < 0.45) {
        this.entities.splice(i, 1);
      }
    }
  }

  private triggerCrash(headline: string): void {
    this.speed = 0;
    this.rumbleOffsetY = 0;
    this.crashTimer = 1.65;

    const penalty = GAME_CONSTANTS.CRASH_PENALTY_SECONDS;
    this.timeRemaining = Math.max(0, this.timeRemaining - penalty);

    this.gateBannerText = headline;
    this.gateBannerSubtext =
      this.timeRemaining > 0 ? 'RESTARTING ON TRACK...' : 'OUT OF TIME!';
    this.gateBannerTimer = 1.65;

    // Burst retro fireball & debris sparks around the car
    const baseCarX = GAME_CONSTANTS.CANVAS_WIDTH / 2;
    const baseCarY = GAME_CONSTANTS.CANVAS_HEIGHT - 34;
    const crashColors = ['#FFE600', '#FF6A00', '#E11D1D', '#FFFFFF', '#334155'];
    for (let i = 0; i < 36; i++) {
      const angle = (Math.PI * 2 * i) / 36 + (Math.random() - 0.5) * 0.35;
      const spd = 45 + Math.random() * 145;
      this.dustParticles.push({
        x: baseCarX + (Math.random() - 0.5) * 34,
        y: baseCarY + (Math.random() - 0.5) * 18,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 45,
        size: 3 + Math.floor(Math.random() * 5),
        color: crashColors[i % crashColors.length],
        life: 0,
        maxLife: 0.45 + Math.random() * 0.55,
      });
    }

    this.lastTelemetry = {
      speedRatio: 0,
      isOffTrack: false,
      screechIntensity: 0,
      isBraking: false,
      isAccelerating: false,
      isActiveAudio: false,
    };

    this.callbacks.onCrash();
    this.emitHud();
  }

  private handleTimeGateCrossed(segmentIndex: number, clearedGateNum: number): void {
    this.lastClearedGateSegment = segmentIndex;
    this.gateNumber = clearedGateNum + 1;

    // Bonus time starts at +80s and tightens very gradually down to +68s for thrilling infinite runs
    const bonusSeconds = Math.max(68, 82 - clearedGateNum * 2);
    this.timeRemaining = Math.min(120, this.timeRemaining + bonusSeconds);

    const gatePoints = 5000 + clearedGateNum * 1000;
    this.score += gatePoints;

    if (Math.floor(this.score) > this.topScore) {
      this.topScore = Math.floor(this.score);
      this.isNewRecord = true;
    }
    if (clearedGateNum > this.bestGates) {
      this.bestGates = clearedGateNum;
    }
    this.persistRecords();

    this.gateBannerText = `TIME EXTENDED +${bonusSeconds}s`;
    this.gateBannerSubtext = `GATE ${clearedGateNum} CLEARED  +${gatePoints} PTS`;
    this.gateBannerTimer = 2.8;

    this.callbacks.onGatePassed(clearedGateNum, bonusSeconds);
    this.emitHud();
  }

  private persistRecords(): void {
    saveStoredInt(GAME_CONSTANTS.STORAGE_TOP_SCORE, this.topScore);
    saveStoredInt(GAME_CONSTANTS.STORAGE_BEST_GATES, this.bestGates);
    saveStoredInt(GAME_CONSTANTS.STORAGE_BEST_OVERTAKES, this.bestOvertakes);
  }

  private spawnDust(dt: number, speedRatio: number, isGrass: boolean): void {
    if (Math.random() > dt * 42 * speedRatio) return;
    const baseCarX = GAME_CONSTANTS.CANVAS_WIDTH / 2;
    const baseCarY = GAME_CONSTANTS.CANVAS_HEIGHT - 22;
    const tireSide = Math.random() < 0.5 ? -22 : 22;

    this.dustParticles.push({
      x: baseCarX + tireSide + (Math.random() - 0.5) * 8,
      y: baseCarY + (Math.random() - 0.5) * 4,
      vx: (Math.random() - 0.5) * 55 - this.steerVisual * 25,
      vy: -20 - Math.random() * 45,
      size: isGrass ? 3 + Math.floor(Math.random() * 3) : 2 + Math.floor(Math.random() * 2),
      color: isGrass
        ? Math.random() < 0.55
          ? '#65D61B'
          : '#A36B2C'
        : '#E5E7EB',
      life: 0,
      maxLife: isGrass ? 0.34 : 0.22,
    });
  }

  private updateParticles(dt: number): void {
    for (let i = this.dustParticles.length - 1; i >= 0; i--) {
      const p = this.dustParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.dustParticles.splice(i, 1);
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 90 * dt;
      }
    }
  }

  private getUpcomingSharpCurve(): 'LEFT' | 'RIGHT' | null {
    const baseSeg = Math.floor((this.position + 870) / GAME_CONSTANTS.SEGMENT_LENGTH);
    for (let offset = 6; offset <= 56; offset += 4) {
      const seg = this.track.getSegment(baseSeg + offset);
      if (seg.curve >= 4.8) return 'RIGHT';
      if (seg.curve <= -4.8) return 'LEFT';
    }
    return null;
  }

  public getDistanceToNextGateMeters(): number {
    const currentSeg = Math.floor(this.position / GAME_CONSTANTS.SEGMENT_LENGTH);
    const gateSeg = this.track.findUpcomingGateSegmentAfter(currentSeg);
    const remainingSegments = Math.max(0, gateSeg - currentSeg);
    // ~1.05 meters per visual road segment gives crisp arcade distance readout
    return Math.round(remainingSegments * 1.05);
  }

  public getHudSnapshot(): HudSnapshot {
    const speedMph = Math.round(
      (this.speed / GAME_CONSTANTS.MAX_SPEED) * GAME_CONSTANTS.DISPLAY_MAX_MPH
    );
    const distanceMiles = Number(
      (this.position / (GAME_CONSTANTS.SEGMENT_LENGTH * 1450)).toFixed(2)
    );
    const alpha =
      this.gateBannerTimer > 0
        ? Math.min(1, this.gateBannerTimer * 2.2)
        : 0;

    return {
      gameState: this.gameState,
      score: Math.floor(this.score),
      topScore: this.topScore,
      bestGates: this.bestGates,
      overtakes: this.overtakes,
      bestOvertakes: this.bestOvertakes,
      timeRemaining: this.timeRemaining,
      elapsedSeconds: this.elapsedSeconds,
      speedMph,
      gateNumber: this.gateNumber,
      distanceMiles,
      distanceToNextGateMeters: this.getDistanceToNextGateMeters(),
      isOffTrack: Math.abs(this.playerX) > 1.02,
      isNewRecord: this.isNewRecord,
      countdownStep: this.countdownStep,
      gateBannerText: this.gateBannerText,
      gateBannerSubtext: this.gateBannerSubtext,
      gateBannerAlpha: alpha,
      upcomingCurve: this.gameState === 'PLAYING' ? this.getUpcomingSharpCurve() : null,
    };
  }

  public getRenderState(): RenderState {
    const alpha =
      this.gateBannerTimer > 0
        ? Math.min(1, this.gateBannerTimer * 2.2)
        : 0;

    return {
      gameState: this.gameState,
      position: this.position,
      playerX: this.playerX,
      speed: this.speed,
      maxSpeed: GAME_CONSTANTS.MAX_SPEED,
      steerVisual: this.steerVisual,
      wheelPhase: this.wheelPhase,
      isBraking: this.lastTelemetry.isBraking,
      isOffTrack: Math.abs(this.playerX) > 1.02,
      rumbleOffsetY: this.rumbleOffsetY,
      skyOffset: this.skyOffset,
      mountainFarOffset: this.mountainFarOffset,
      mountainNearOffset: this.mountainNearOffset,
      horizonPitchOffset: this.horizonPitchOffset,
      carSlope: this.carSlope,
      countdownStep: this.countdownStep,
      score: Math.floor(this.score),
      topScore: this.topScore,
      overtakes: this.overtakes,
      timeRemaining: this.timeRemaining,
      elapsedSeconds: this.elapsedSeconds,
      gateNumber: this.gateNumber,
      distanceToNextGateMeters: this.getDistanceToNextGateMeters(),
      gateBannerText: this.gateBannerText,
      gateBannerSubtext: this.gateBannerSubtext,
      gateBannerAlpha: alpha,
      upcomingCurve: this.gameState === 'PLAYING' ? this.getUpcomingSharpCurve() : null,
      crashTimer: this.crashTimer,
      respawnBlinkTimer: this.respawnBlinkTimer,
      screenShakeX: this.screenShakeX,
      screenShakeY: this.screenShakeY,
      dustParticles: this.dustParticles,
      entities: this.entities,
    };
  }

  private emitHud(): void {
    this.callbacks.onHudChange(this.getHudSnapshot());
  }
}
