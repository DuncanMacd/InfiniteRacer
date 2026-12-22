export type GameState =
  | 'TITLE_MENU'
  | 'COUNTDOWN'
  | 'PLAYING'
  | 'PAUSED'
  | 'GAME_OVER';

export interface InputState {
  left: boolean;
  right: boolean;
  accelerate: boolean;
  brake: boolean;
}

export type PropKind =
  | 'billboard_apex'
  | 'billboard_turbo'
  | 'billboard_tires'
  | 'billboard_fuel'
  | 'billboard_pole'
  | 'chevron_left'
  | 'chevron_right'
  | 'distance_500'
  | 'distance_250'
  | 'distance_100';

export interface RoadsideProp {
  kind: PropKind;
  /** Lateral offset in road half-widths (-1 is left edge, +1 is right edge) */
  offset: number;
}

export type GateKind = 'START' | 'TIME_GATE';

export interface TrackGate {
  kind: GateKind;
  gateNumber: number;
}

/**
 * Extensible dynamic on-track entity slot (ready for future AI opponent cars).
 */
export interface TrackEntity {
  id: string;
  kind: 'traffic_car';
  z: number;
  /** Lateral lane offset in road half-widths (-0.58 left, 0 center, +0.58 right) */
  offset: number;
  speed: number;
  colorIndex: number;
  /** Tracks whether player has already overtaken this car (+1 on pass, -1 if re-passed) */
  passedByPlayer: boolean;
}

export interface TrackSegment {
  index: number;
  curve: number;
  /** Continuous world elevation at the far edge of this segment */
  y: number;
  props: RoadsideProp[];
  gate?: TrackGate;
}

export interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface HudSnapshot {
  gameState: GameState;
  score: number;
  topScore: number;
  bestGates: number;
  overtakes: number;
  bestOvertakes: number;
  timeRemaining: number;
  elapsedSeconds: number;
  speedMph: number;
  gateNumber: number;
  distanceMiles: number;
  distanceToNextGateMeters: number;
  isOffTrack: boolean;
  isNewRecord: boolean;
  countdownStep: number; // 0=none, 1=red1, 2=red2, 3=red3, 4=green(GO)
  gateBannerText: string | null;
  gateBannerSubtext: string | null;
  gateBannerAlpha: number;
  upcomingCurve: 'LEFT' | 'RIGHT' | null;
}

export interface EngineTelemetry {
  speedRatio: number;
  isOffTrack: boolean;
  screechIntensity: number;
  isBraking: boolean;
  isAccelerating: boolean;
  isActiveAudio: boolean;
}

export interface RenderState {
  gameState: GameState;
  position: number;
  playerX: number;
  speed: number;
  maxSpeed: number;
  steerVisual: number; // -1..+1 smooth visual steer lean
  wheelPhase: number;
  isBraking: boolean;
  isOffTrack: boolean;
  rumbleOffsetY: number;
  skyOffset: number;
  mountainFarOffset: number;
  mountainNearOffset: number;
  /** Vertical horizon shift in pixels driven by smoothed track slope pitch */
  horizonPitchOffset: number;
  /** Smoothed road slope at the car (-1 downhill .. +1 uphill) */
  carSlope: number;
  countdownStep: number;
  score: number;
  topScore: number;
  overtakes: number;
  timeRemaining: number;
  elapsedSeconds: number;
  gateNumber: number;
  distanceToNextGateMeters: number;
  gateBannerText: string | null;
  gateBannerSubtext: string | null;
  gateBannerAlpha: number;
  upcomingCurve: 'LEFT' | 'RIGHT' | null;
  crashTimer: number;
  respawnBlinkTimer: number;
  screenShakeX: number;
  screenShakeY: number;
  dustParticles: DustParticle[];
  entities: TrackEntity[];
}

export const GAME_CONSTANTS = {
  CANVAS_WIDTH: 480,
  CANVAS_HEIGHT: 320,
  HORIZON_Y: 146,
  SEGMENT_LENGTH: 200,
  ROAD_WIDTH: 2000,
  RUMBLE_LENGTH: 3,
  CAMERA_HEIGHT: 1050,
  CAMERA_DEPTH: 0.84,
  DRAW_DISTANCE: 220,

  /** Max physics speed (units/sec) mapped to 200 mph */
  MAX_SPEED: 12000,
  DISPLAY_MAX_MPH: 200,

  /**
   * 3,550 segments = 710,000 units.
   * Calibrated for ~80-90s Time Gate intervals when lifting/braking through sharp bends.
   */
  GATE_SEGMENT_INTERVAL: 3550,
  START_GANTRY_SEGMENT: 13,
  INITIAL_TIME_SECONDS: 90,

  /** Physics tuning */
  ACCEL_BASE: 5300,
  BRAKE_DECEL: 11500,
  COAST_DECEL: 2650,
  OFF_ROAD_DECEL: 6800,
  OFF_ROAD_LIMIT_RATIO: 0.35,
  STEER_SPEED: 2.15,
  CENTRIFUGAL_FORCE: 0.64,
  MAX_PLAYER_X: 2.15,

  /** Hill elevation & slope physics */
  SLOPE_GRAVITY: 2900,
  SLOPE_MAX_SPEED_DELTA: 0.08,
  HORIZON_PITCH_MAX_PX: 18,
  CRASH_PENALTY_SECONDS: 10,

  /** Traffic speed range: 125 mph to 172 mph (reasonable vs. 200 mph player top speed) */
  TRAFFIC_MIN_SPEED: 7500,
  TRAFFIC_MAX_SPEED: 10320,

  /** Storage keys */
  STORAGE_TOP_SCORE: 'apex_position_top_score_v1',
  STORAGE_BEST_GATES: 'apex_position_best_gates_v1',
  STORAGE_BEST_OVERTAKES: 'apex_position_best_overtakes_v1',
  DEFAULT_TOP_SCORE: 12000,
} as const;
