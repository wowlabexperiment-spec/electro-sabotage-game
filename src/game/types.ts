export type Role = 'TECHNICIAN' | 'SABOTEUR';

export type StationId = '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8';

export type GamePhase =
  | 'LOBBY'
  | 'WAITING_ROOM'
  | 'PLAYING'
  | 'EMERGENCY_MEETING'
  | 'GAME_OVER';

export interface UniformColor {
  id: 'blue' | 'red' | 'green' | 'yellow' | 'purple';
  label: string;
  suit: string;
  helmet: string;
  visor: string;
}

// 5 colors matching the vertical palette swatches on lobby.jpg
export const UNIFORM_COLORS: UniformColor[] = [
  { id: 'blue', label: 'Biru', suit: '#2563eb', helmet: '#3b82f6', visor: '#dbeafe' },
  { id: 'red', label: 'Merah', suit: '#dc2626', helmet: '#ef4444', visor: '#fee2e2' },
  { id: 'green', label: 'Hijau', suit: '#16a34a', helmet: '#22c55e', visor: '#dcfce7' },
  { id: 'yellow', label: 'Kuning', suit: '#ca8a04', helmet: '#eab308', visor: '#fef9c3' },
  { id: 'purple', label: 'Ungu', suit: '#7c3aed', helmet: '#a855f7', visor: '#f3e8ff' },
];

export interface PlayerStats {
  repairs: number;
  mistakes: number;
  correctVotes: number;
  sabotages: number;
  score: number;
}

export interface PlayerState {
  id: string;
  name: string;
  colorId: string;
  visorOn: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  frame: 0 | 1 | 2 | 3; // 0: idle, 1: step L, 2: step R, 3: repairing
  flipX: boolean;
  walkPhase: number;
  role: Role;
  ejected: boolean;
  kidnapped: boolean;
  isBot: boolean;
  isHost: boolean;
  isRepairing: boolean;
  repairingStationId: StationId | null;
  stats: PlayerStats;
}

export interface StationState {
  id: StationId;
  code: string;
  title: string;
  shortLabel: string;
  x: number;
  y: number;
  width: number;
  height: number;
  damaged: boolean;
  activeRepairerId: string | null;
  damagedAt: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColorId: string;
  text: string;
  timestamp: number;
  isSystem?: boolean;
}

export interface EmergencyMeetingState {
  callerId: string;
  callerName: string;
  timeRemaining: number; // 45s
  votes: Record<string, string>; // voterId -> targetId | 'SKIP'
  chat: ChatMessage[];
  resolved: boolean;
  resultText: string | null;
}

export interface RoomSnapshot {
  roomCode: string;
  phase: GamePhase;
  mode: 'MULTIPLAYER' | 'SOLO';
  players: Record<string, PlayerState>;
  stations: Record<StationId, StationState>;
  stability: number; // 0 to 100, starts at 50
  timeRemaining: number; // seconds, starts at 240 (4 minutes)
  isBlackout: boolean; // automatic blackout whenever any station is sabotaged
  sabotageCooldown: number; // 15s cooldown
  kidnapCooldown: number; // 18s cooldown
  emergencyCooldown: number;
  meeting: EmergencyMeetingState | null;
  winner: Role | null;
  winReason: string | null;
  lastEventBanner: { id: number; text: string; tone: 'danger' | 'success' | 'info' } | null;
}

// Network Protocol Messages
export type ClientToHostMessage =
  | { type: 'JOIN_REQUEST'; playerId: string; name: string; colorId: string; visorOn: boolean }
  | {
      type: 'MOVE_INPUT';
      playerId: string;
      x: number;
      y: number;
      vx: number;
      vy: number;
      facing: number;
      frame: 0 | 1 | 2 | 3;
      flipX: boolean;
      walkPhase: number;
    }
  | { type: 'SET_REPAIRING'; playerId: string; stationId: StationId | null }
  | { type: 'SUBMIT_REPAIR'; playerId: string; stationId: StationId; success: boolean }
  | { type: 'SABOTAGE_ACTION'; playerId: string; stationId: StationId }
  | { type: 'KIDNAP_ACTION'; playerId: string; targetId: string }
  | { type: 'CALL_EMERGENCY'; playerId: string }
  | { type: 'MEETING_CHAT'; playerId: string; text: string }
  | { type: 'MEETING_VOTE'; playerId: string; targetId: string };

export type HostToClientMessage =
  | { type: 'JOIN_ACCEPTED'; snapshot: RoomSnapshot }
  | { type: 'JOIN_REJECTED'; reason: string }
  | { type: 'STATE_SYNC'; snapshot: RoomSnapshot };

// 8 Dynamic Module Question Schemas
export interface ResistorQuestion {
  type: '1';
  targetOhms: number;
  targetLabel: string;
  band1Digit: number;
  band2Digit: number;
  multiplierExp: number;
}

export interface CapacitorQuestion {
  type: '2';
  kind: 'CAPACITOR' | 'BATTERY';
  topology: 'SERIES' | 'PARALLEL';
  values: number[];
  unit: 'µF' | 'V';
  promptText: string;
  correctOption: string;
  options: string[];
  explanation: string;
}

export type GateType = 'AND' | 'OR' | 'NAND' | 'XOR';

export interface LogicQuestion {
  type: '3';
  gate1: GateType;
  gate2: GateType;
  gateOut: GateType;
  initialInputs: [0 | 1, 0 | 1, 0 | 1];
  targetOutput: 1;
  hint: string;
}

export interface McuPinQuestion {
  type: '4';
  scenarioTitle: string;
  instruction: string;
  pins: {
    pin: string;
    label: string;
    activeType: 'HIGH' | 'LOW';
    required: 0 | 1;
  }[];
  explanation: string;
}

export interface PolarityQuestion {
  type: '5';
  scenarioTitle: string;
  description: string;
  sourceTopPositive: boolean;
  correctDiodeDir: 0 | 1;
  correctElcoDir: 0 | 1;
  initialDiodeDir: 0 | 1;
  initialElcoDir: 0 | 1;
  diodeExplanation: string;
  elcoExplanation: string;
}

export interface PcbSlot {
  slotId: string;
  silkscreen: string;
  expectedComponent: 'RESISTOR' | 'DIODE' | 'CAPACITOR' | 'IC_TIMER';
}

export interface PcbSolderQuestion {
  type: '6';
  boardTitle: string;
  instruction: string;
  slots: PcbSlot[];
  explanation: string;
}

export interface OscilloscopeQuestion {
  type: '7';
  vPeak: number; // V
  freqHz: number; // Hz
  voltPerDiv: number; // V/div
  msPerDiv: number; // ms/div
  promptText: string;
  correctOption: string;
  options: string[];
  explanation: string;
}

export type MeterMode = 'OFF' | 'DC_V' | 'DC_A' | 'OHM';

export interface OhmQuestion {
  type: '8';
  voltage: number;
  resistance: number;
  targetMetric: 'CURRENT' | 'VOLTAGE' | 'RESISTANCE';
  requiredMode: MeterMode;
  promptText: string;
  correctOption: string;
  options: string[];
  explanation: string;
}

export type ModuleQuestion =
  | ResistorQuestion
  | CapacitorQuestion
  | LogicQuestion
  | McuPinQuestion
  | PolarityQuestion
  | PcbSolderQuestion
  | OscilloscopeQuestion
  | OhmQuestion;
