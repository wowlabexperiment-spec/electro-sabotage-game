import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  Cpu,
  Flame,
  HelpCircle,
  RotateCw,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  RESISTOR_COLORS,
  evalLogicCircuit,
  formatResistance,
} from '../game/questions';
import {
  CapacitorQuestion,
  GateType,
  LogicQuestion,
  McuPinQuestion,
  MeterMode,
  ModuleQuestion,
  OhmQuestion,
  OscilloscopeQuestion,
  PcbSlot,
  PcbSolderQuestion,
  PolarityQuestion,
  ResistorQuestion,
  StationState,
} from '../game/types';

interface ModulePuzzleModalProps {
  station: StationState;
  question: ModuleQuestion;
  onSubmit: (success: boolean) => void;
  onClose: () => void;
}

export const ModulePuzzleModal: React.FC<ModulePuzzleModalProps> = ({
  station,
  question,
  onSubmit,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-3 sm:p-6">
      <div className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto lab-scroll rounded-xl border border-slate-700 bg-[#0d1526] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-400">
              <Wrench className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-slate-100 truncate">
                {station.code}: {station.title}
              </h2>
              <p className="text-xs text-slate-400">
                Perbaikan modul · +100 Poin jika benar · -20 Poin jika korsleting
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              soundEngine.playClick(420);
              onClose();
            }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
            title="Tutup Panel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5">
          {question.type === '1' && (
            <ResistorWorkbench question={question} onSubmit={onSubmit} />
          )}
          {question.type === '2' && (
            <CapacitorWorkbench question={question} onSubmit={onSubmit} />
          )}
          {question.type === '3' && (
            <LogicWorkbench question={question} onSubmit={onSubmit} />
          )}
          {question.type === '4' && (
            <McuPinWorkbench question={question} onSubmit={onSubmit} />
          )}
          {question.type === '5' && (
            <PolarityWorkbench question={question} onSubmit={onSubmit} />
          )}
          {question.type === '6' && (
            <PcbSolderWorkbench question={question} onSubmit={onSubmit} />
          )}
          {question.type === '7' && (
            <OscilloscopeWorkbench question={question} onSubmit={onSubmit} />
          )}
          {question.type === '8' && (
            <OhmWorkbench question={question} onSubmit={onSubmit} />
          )}
        </div>
      </div>
    </div>
  );
};

/* ==========================================================================
   MODUL A: KALIBRASI RESISTOR 4 GELANG
   ========================================================================== */
const ResistorWorkbench: React.FC<{
  question: ResistorQuestion;
  onSubmit: (ok: boolean) => void;
}> = ({ question, onSubmit }) => {
  const [b1, setB1] = useState<number>(1);
  const [b2, setB2] = useState<number>(0);
  const [mult, setMult] = useState<number>(0);
  const [showGuide, setShowGuide] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [locked, setLocked] = useState(false);

  const selectedOhms = (b1 * 10 + b2) * Math.pow(10, mult);

  const handleVerify = () => {
    if (locked) return;
    setLocked(true);
    const isCorrect =
      b1 === question.band1Digit &&
      b2 === question.band2Digit &&
      mult === question.multiplierExp;

    if (isCorrect) {
      soundEngine.playRepairSuccess();
      setFeedback({
        ok: true,
        msg: `Tepat! Kombinasi warna menghasilkan ${question.targetLabel}. Modul kembali normal.`,
      });
      setTimeout(() => onSubmit(true), 950);
    } else {
      soundEngine.playSpark();
      setFeedback({
        ok: false,
        msg: `Korsleting! Nilai yang Anda pasang adalah ${formatResistance(selectedOhms)} ±5%, sedangkan targetnya ${question.targetLabel}.`,
      });
      setTimeout(() => onSubmit(false), 1450);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/70 px-4 py-3">
        <div>
          <span className="text-xs text-slate-400">Target Nilai Hambatan:</span>
          <div className="font-mono-tabular text-2xl font-bold text-amber-400">
            {question.targetLabel}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
        >
          <HelpCircle className="h-3.5 w-3.5 text-cyan-400" />
          {showGuide ? 'Tutup Panduan IEC' : 'Panduan Warna IEC'}
        </button>
      </div>

      {showGuide && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs">
          {RESISTOR_COLORS.map((c) => (
            <div key={c.value} className="flex items-center gap-2">
              <span
                className="h-3.5 w-3.5 rounded-sm border border-slate-600 shrink-0"
                style={{ backgroundColor: c.hex }}
              />
              <span className="text-slate-300 truncate">
                {c.value} {c.name} ({c.multiplierLabel})
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Dynamic SVG Axial Resistor */}
      <div className="flex items-center justify-center rounded-lg border border-slate-800 bg-[#080d1a] py-6 px-4">
        <svg viewBox="0 0 420 110" className="w-full max-w-md h-auto">
          {/* Metallic Leads */}
          <line x1="20" y1="55" x2="400" y2="55" stroke="#94a3b8" strokeWidth="7" strokeLinecap="round" />
          {/* Ceramic Body */}
          <path
            d="M 95 26 C 95 20, 120 20, 130 26 L 290 26 C 300 20, 325 20, 325 26 L 325 84 C 325 90, 300 90, 290 84 L 130 84 C 120 90, 95 90, 95 84 Z"
            fill="#d6b88d"
            stroke="#9c7c52"
            strokeWidth="2.5"
          />
          {/* Subtle top highlight */}
          <rect x="115" y="30" width="190" height="6" rx="3" fill="rgba(255,255,255,0.22)" />

          {/* Band 1 */}
          <rect x="128" y="23" width="18" height="64" fill={RESISTOR_COLORS[b1].hex} stroke="#1e293b" strokeWidth="1" />
          {/* Band 2 */}
          <rect x="166" y="26" width="18" height="58" fill={RESISTOR_COLORS[b2].hex} stroke="#1e293b" strokeWidth="1" />
          {/* Band 3 (Multiplier) */}
          <rect x="204" y="26" width="18" height="58" fill={RESISTOR_COLORS[mult].hex} stroke="#1e293b" strokeWidth="1" />
          {/* Band 4 (Gold Tolerance ±5%) */}
          <rect x="274" y="23" width="16" height="64" fill="#d4af37" stroke="#78350f" strokeWidth="1" />

          <text x="137" y="104" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="JetBrains Mono">G1</text>
          <text x="175" y="104" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="JetBrains Mono">G2</text>
          <text x="213" y="104" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="JetBrains Mono">Pengali</text>
          <text x="282" y="104" textAnchor="middle" fill="#fbbf24" fontSize="10" fontFamily="JetBrains Mono">±5%</text>
        </svg>
      </div>

      {/* Band Selectors */}
      <div className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Gelang 1 (Puluhan): <span className="text-amber-300 font-semibold">{RESISTOR_COLORS[b1].name} ({b1})</span>
          </label>
          <div className="grid grid-cols-5 sm:grid-cols-9 gap-1.5">
            {RESISTOR_COLORS.slice(1).map((c) => (
              <button
                key={`b1-${c.value}`}
                type="button"
                disabled={locked}
                onClick={() => {
                  soundEngine.playClick(540);
                  setB1(c.value);
                }}
                style={{ backgroundColor: c.hex }}
                className={`h-9 rounded-md border text-xs font-mono-tabular font-bold transition-transform active:scale-95 ${
                  c.textDark ? 'text-slate-900' : 'text-white'
                } ${b1 === c.value ? 'ring-2 ring-amber-400 border-white scale-105' : 'border-slate-700 opacity-85 hover:opacity-100'}`}
              >
                {c.value}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Gelang 2 (Satuan): <span className="text-amber-300 font-semibold">{RESISTOR_COLORS[b2].name} ({b2})</span>
          </label>
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
            {RESISTOR_COLORS.map((c) => (
              <button
                key={`b2-${c.value}`}
                type="button"
                disabled={locked}
                onClick={() => {
                  soundEngine.playClick(580);
                  setB2(c.value);
                }}
                style={{ backgroundColor: c.hex }}
                className={`h-9 rounded-md border text-xs font-mono-tabular font-bold transition-transform active:scale-95 ${
                  c.textDark ? 'text-slate-900' : 'text-white'
                } ${b2 === c.value ? 'ring-2 ring-amber-400 border-white scale-105' : 'border-slate-700 opacity-85 hover:opacity-100'}`}
              >
                {c.value}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Gelang 3 (Pengali): <span className="text-amber-300 font-semibold">{RESISTOR_COLORS[mult].name} ({RESISTOR_COLORS[mult].multiplierLabel})</span>
          </label>
          <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
            {RESISTOR_COLORS.slice(0, 7).map((c) => (
              <button
                key={`mult-${c.value}`}
                type="button"
                disabled={locked}
                onClick={() => {
                  soundEngine.playClick(620);
                  setMult(c.value);
                }}
                style={{ backgroundColor: c.hex }}
                className={`h-9 rounded-md border px-1 text-[11px] font-mono-tabular font-bold transition-transform active:scale-95 whitespace-nowrap ${
                  c.textDark ? 'text-slate-900' : 'text-white'
                } ${mult === c.value ? 'ring-2 ring-amber-400 border-white scale-105' : 'border-slate-700 opacity-85 hover:opacity-100'}`}
              >
                {c.multiplierLabel}
              </button>
            ))}
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-lg border p-3 text-sm ${
            feedback.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {feedback.ok ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" /> : <Zap className="h-5 w-5 shrink-0 text-rose-400" />}
          <span>{feedback.msg}</span>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          disabled={locked}
          onClick={handleVerify}
          className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
        >
          Pasang Resistor
        </button>
      </div>
    </div>
  );
};

/* ==========================================================================
   MODUL B: GERBANG LOGIKA DIGITAL
   ========================================================================== */
const GateSvgSymbol: React.FC<{ gate: GateType; x: number; y: number }> = ({ gate, x, y }) => {
  return (
    <g transform={`translate(${x}, ${y})`}>
      {gate === 'AND' && (
        <path
          d="M 0 0 L 28 0 A 22 22 0 0 1 28 44 L 0 44 Z"
          fill="#1e293b"
          stroke="#38bdf8"
          strokeWidth="2.2"
        />
      )}
      {gate === 'NAND' && (
        <>
          <path
            d="M 0 0 L 24 0 A 22 22 0 0 1 24 44 L 0 44 Z"
            fill="#1e293b"
            stroke="#fbbf24"
            strokeWidth="2.2"
          />
          <circle cx="50" cy="22" r="4.5" fill="#0f172a" stroke="#fbbf24" strokeWidth="2.2" />
        </>
      )}
      {gate === 'OR' && (
        <path
          d="M 0 0 Q 12 22 0 44 L 22 44 Q 44 44 52 22 Q 44 0 22 0 Z"
          fill="#1e293b"
          stroke="#34d399"
          strokeWidth="2.2"
        />
      )}
      {gate === 'XOR' && (
        <>
          <path d="M -6 0 Q 6 22 -6 44" fill="none" stroke="#c084fc" strokeWidth="2.2" />
          <path
            d="M 2 0 Q 14 22 2 44 L 22 44 Q 44 44 52 22 Q 44 0 22 0 Z"
            fill="#1e293b"
            stroke="#c084fc"
            strokeWidth="2.2"
          />
        </>
      )}
      <text
        x="24"
        y="25"
        textAnchor="middle"
        fill="#f8fafc"
        fontSize="10"
        fontWeight="bold"
        fontFamily="JetBrains Mono"
      >
        {gate}
      </text>
    </g>
  );
};

const LogicWorkbench: React.FC<{
  question: LogicQuestion;
  onSubmit: (ok: boolean) => void;
}> = ({ question, onSubmit }) => {
  const [inputs, setInputs] = useState<[0 | 1, 0 | 1, 0 | 1]>(question.initialInputs);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [locked, setLocked] = useState(false);

  const { g1, g2, out } = evalLogicCircuit(
    question.gate1,
    question.gate2,
    question.gateOut,
    inputs
  );

  const toggleInput = (idx: 0 | 1 | 2) => {
    if (locked) return;
    soundEngine.playClick(inputs[idx] === 0 ? 720 : 520);
    const next: [0 | 1, 0 | 1, 0 | 1] = [...inputs] as [0 | 1, 0 | 1, 0 | 1];
    next[idx] = next[idx] === 1 ? 0 : 1;
    setInputs(next);
  };

  const handleVerify = () => {
    if (locked) return;
    setLocked(true);
    if (out === 1) {
      soundEngine.playRepairSuccess();
      setFeedback({
        ok: true,
        msg: 'Sinyal keluaran bernilai HIGH (1)! Lampu indikator menyala dan rangkaian logika pulih.',
      });
      setTimeout(() => onSubmit(true), 950);
    } else {
      soundEngine.playSpark();
      setFeedback({
        ok: false,
        msg: `Output masih bernilai LOW (0)! (${question.gateOut}(${g1}, ${g2}) = 0). Periksa tabel kebenaran tiap gerbang.`,
      });
      setTimeout(() => onSubmit(false), 1450);
    }
  };

  const wireColor = (val: 0 | 1) => (val === 1 ? '#10b981' : '#475569');

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-800 bg-slate-900/70 px-4 py-3 text-sm text-slate-300">
        <span className="font-semibold text-cyan-300">Misi:</span> Ubah sakelar input{' '}
        <span className="font-mono-tabular font-bold text-slate-100">A, B, C</span> hingga LED Output menyala (
        <span className="font-mono-tabular font-bold text-emerald-400">HIGH = 1</span>).
      </div>

      {/* Live Digital Logic Schematic */}
      <div className="rounded-lg border border-slate-800 bg-[#080d1a] p-3">
        <svg viewBox="0 0 460 190" className="w-full h-auto">
          {/* Input A to Gate 1 */}
          <path d="M 62 36 L 145 36" stroke={wireColor(inputs[0])} strokeWidth="3" fill="none" />
          {/* Input B split to Gate 1 and Gate 2 */}
          <path d="M 62 95 L 110 95 L 110 60 L 145 60" stroke={wireColor(inputs[1])} strokeWidth="3" fill="none" />
          <path d="M 110 95 L 110 128 L 145 128" stroke={wireColor(inputs[1])} strokeWidth="3" fill="none" />
          <circle cx="110" cy="95" r="4" fill={wireColor(inputs[1])} />
          {/* Input C to Gate 2 */}
          <path d="M 62 152 L 145 152" stroke={wireColor(inputs[2])} strokeWidth="3" fill="none" />

          {/* Gate 1 output to GateOut */}
          <path d="M 199 48 L 245 48 L 245 83 L 280 83" stroke={wireColor(g1)} strokeWidth="3" fill="none" />
          {/* Gate 2 output to GateOut */}
          <path d="M 199 140 L 245 140 L 245 107 L 280 107" stroke={wireColor(g2)} strokeWidth="3" fill="none" />

          {/* GateOut to Output LED */}
          <path d="M 334 95 L 392 95" stroke={wireColor(out)} strokeWidth="3.5" fill="none" />

          {/* Clickable Input Switches inside SVG */}
          {([0, 1, 2] as const).map((idx) => {
            const sy = idx === 0 ? 36 : idx === 1 ? 95 : 152;
            const label = idx === 0 ? 'A' : idx === 1 ? 'B' : 'C';
            const active = inputs[idx] === 1;
            return (
              <g
                key={label}
                onClick={() => toggleInput(idx)}
                className="cursor-pointer"
              >
                <rect
                  x="14"
                  y={sy - 16}
                  width="48"
                  height="32"
                  rx="6"
                  fill={active ? '#065f46' : '#1e293b'}
                  stroke={active ? '#10b981' : '#64748b'}
                  strokeWidth="2"
                />
                <text
                  x="38"
                  y={sy + 4}
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize="12"
                  fontWeight="bold"
                  fontFamily="JetBrains Mono"
                >
                  {label}:{inputs[idx]}
                </text>
              </g>
            );
          })}

          {/* Gates */}
          <GateSvgSymbol gate={question.gate1} x={145} y={26} />
          <GateSvgSymbol gate={question.gate2} x={145} y={118} />
          <GateSvgSymbol gate={question.gateOut} x={280} y={73} />

          {/* Intermediate logic probes */}
          <text x="225" y="40" fill={wireColor(g1)} fontSize="11" fontWeight="bold" fontFamily="JetBrains Mono">
            {g1}
          </text>
          <text x="225" y="156" fill={wireColor(g2)} fontSize="11" fontWeight="bold" fontFamily="JetBrains Mono">
            {g2}
          </text>

          {/* Output LED */}
          <g transform="translate(414, 95)">
            <circle
              r="20"
              fill={out === 1 ? '#10b981' : '#1e293b'}
              stroke={out === 1 ? '#a7f3d0' : '#475569'}
              strokeWidth="3"
            />
            {out === 1 && (
              <circle r="27" fill="none" stroke="rgba(16,185,129,0.4)" strokeWidth="4" />
            )}
            <text
              y="4"
              textAnchor="middle"
              fill={out === 1 ? '#022c22' : '#94a3b8'}
              fontSize="12"
              fontWeight="bold"
              fontFamily="JetBrains Mono"
            >
              {out}
            </text>
            <text
              y="34"
              textAnchor="middle"
              fill="#cbd5e1"
              fontSize="10"
              fontFamily="JetBrains Mono"
            >
              OUT
            </text>
          </g>
        </svg>
      </div>

      {/* Large Touch-Friendly Switch Buttons */}
      <div className="grid grid-cols-3 gap-3">
        {(['A', 'B', 'C'] as const).map((lbl, idx) => {
          const i = idx as 0 | 1 | 2;
          const on = inputs[i] === 1;
          return (
            <button
              key={lbl}
              type="button"
              disabled={locked}
              onClick={() => toggleInput(i)}
              className={`flex items-center justify-between rounded-lg border px-4 py-3 font-mono-tabular text-sm font-bold transition-colors ${
                on
                  ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                  : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span>Sakelar {lbl}</span>
              <span>{on ? '1 (HIGH)' : '0 (LOW)'}</span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-lg border p-3 text-sm ${
            feedback.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {feedback.ok ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" /> : <Zap className="h-5 w-5 shrink-0 text-rose-400" />}
          <span>{feedback.msg}</span>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-slate-400">{question.hint}</span>
        <button
          type="button"
          disabled={locked}
          onClick={handleVerify}
          className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
        >
          Uji Gerbang Logika
        </button>
      </div>
    </div>
  );
};

/* ==========================================================================
   MODUL C: POLARITAS DIODA & ELCO
   ========================================================================== */
const PolarityWorkbench: React.FC<{
  question: PolarityQuestion;
  onSubmit: (ok: boolean) => void;
}> = ({ question, onSubmit }) => {
  const [diodeDir, setDiodeDir] = useState<0 | 1>(question.initialDiodeDir);
  const [elcoDir, setElcoDir] = useState<0 | 1>(question.initialElcoDir);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [sparking, setSparking] = useState(false);
  const [locked, setLocked] = useState(false);

  const handleTestCircuit = () => {
    if (locked) return;
    setLocked(true);

    const diodeOk = diodeDir === question.correctDiodeDir;
    const elcoOk = elcoDir === question.correctElcoDir;

    if (diodeOk && elcoOk) {
      soundEngine.playRepairSuccess();
      setFeedback({
        ok: true,
        msg: 'Polaritas Dioda dan Elco tepat! Arus DC mengalir aman dan tegangan tersaring stabil.',
      });
      setTimeout(() => onSubmit(true), 1000);
    } else {
      soundEngine.playSpark();
      setSparking(true);
      const reasons: string[] = [];
      if (!diodeOk) reasons.push(question.diodeExplanation);
      if (!elcoOk) reasons.push(question.elcoExplanation);
      setFeedback({
        ok: false,
        msg: reasons.join(' '),
      });
      setTimeout(() => onSubmit(false), 1850);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-800 bg-slate-900/70 px-4 py-3">
        <div className="text-sm font-semibold text-amber-300">{question.scenarioTitle}</div>
        <p className="text-xs text-slate-300 mt-1 leading-relaxed">{question.description}</p>
      </div>

      {/* Interactive Circuit Schematic */}
      <div className="relative rounded-lg border border-slate-800 bg-[#080d1a] p-4">
        <svg viewBox="0 0 460 205" className="w-full h-auto">
          {/* Top & Bottom Power Rails */}
          <path d="M 70 48 L 155 48" stroke={question.sourceTopPositive ? '#ef4444' : '#64748b'} strokeWidth="3.5" fill="none" />
          <path d="M 245 48 L 395 48" stroke={question.sourceTopPositive ? '#ef4444' : '#64748b'} strokeWidth="3.5" fill="none" />
          <path d="M 70 162 L 395 162" stroke={!question.sourceTopPositive ? '#ef4444' : '#64748b'} strokeWidth="3.5" fill="none" />

          {/* DC Source Left */}
          <line x1="70" y1="48" x2="70" y2="85" stroke="#94a3b8" strokeWidth="3" />
          <line x1="70" y1="125" x2="70" y2="162" stroke="#94a3b8" strokeWidth="3" />
          <circle cx="70" cy="105" r="24" fill="#1e293b" stroke="#94a3b8" strokeWidth="2.5" />
          <text x="70" y="109" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="bold" fontFamily="JetBrains Mono">
            12V DC
          </text>
          {/* Polarity Labels on Source */}
          <text
            x="40"
            y="54"
            fill={question.sourceTopPositive ? '#f87171' : '#94a3b8'}
            fontSize="16"
            fontWeight="bold"
            fontFamily="JetBrains Mono"
          >
            {question.sourceTopPositive ? '+' : '−'}
          </text>
          <text
            x="40"
            y="167"
            fill={!question.sourceTopPositive ? '#f87171' : '#94a3b8'}
            fontSize="16"
            fontWeight="bold"
            fontFamily="JetBrains Mono"
          >
            {!question.sourceTopPositive ? '+' : '−'}
          </text>

          {/* Load Resistor Right */}
          <line x1="395" y1="48" x2="395" y2="75" stroke="#94a3b8" strokeWidth="3" />
          <line x1="395" y1="135" x2="395" y2="162" stroke="#94a3b8" strokeWidth="3" />
          <rect x="381" y="75" width="28" height="60" rx="4" fill="#1e293b" stroke="#38bdf8" strokeWidth="2" />
          <text x="395" y="109" textAnchor="middle" fill="#38bdf8" fontSize="10" fontWeight="bold" fontFamily="JetBrains Mono">
            BEBAN
          </text>

          {/* Clickable Diode 1N4007 (Top Rail) */}
          <g
            transform="translate(200, 48)"
            onClick={() => {
              if (locked) return;
              soundEngine.playClick(640);
              setDiodeDir((d) => (d === 0 ? 1 : 0));
            }}
            className="cursor-pointer"
          >
            <rect x="-46" y="-26" width="92" height="52" rx="8" fill="rgba(30,41,59,0.85)" stroke="#fbbf24" strokeWidth="1.5" strokeDasharray="4 3" />
            <g transform={diodeDir === 1 ? 'scale(-1, 1)' : ''}>
              {/* Diode epoxy body */}
              <rect x="-26" y="-12" width="52" height="24" rx="3" fill="#0f172a" stroke="#64748b" strokeWidth="1.5" />
              {/* Silver Cathode Band on Right */}
              <rect x="13" y="-11" width="9" height="22" fill="#e2e8f0" />
              {/* Schematic triangle + bar */}
              <polygon points="-14,-8 6,0 -14,8" fill="#fbbf24" />
              <line x1="7" y1="-8" x2="7" y2="8" stroke="#fbbf24" strokeWidth="2.5" />
            </g>
            <text y="38" textAnchor="middle" fill="#fde68a" fontSize="10" fontFamily="JetBrains Mono">
              {diodeDir === 0 ? 'DIODA (A → K)' : 'DIODA (K ← A)'}
            </text>
          </g>

          {/* Clickable Electrolytic Capacitor (Vertical across rails) */}
          <line x1="295" y1="48" x2="295" y2="70" stroke="#94a3b8" strokeWidth="3" />
          <line x1="295" y1="140" x2="295" y2="162" stroke="#94a3b8" strokeWidth="3" />
          <g
            transform="translate(295, 105)"
            onClick={() => {
              if (locked) return;
              soundEngine.playClick(590);
              setElcoDir((e) => (e === 0 ? 1 : 0));
            }}
            className="cursor-pointer"
          >
            <rect x="-42" y="-36" width="84" height="72" rx="8" fill="rgba(30,41,59,0.85)" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="4 3" />
            {/* Elco cylinder */}
            <rect x="-20" y="-26" width="40" height="52" rx="6" fill="#0369a1" stroke="#7dd3fc" strokeWidth="1.8" />
            {/* Negative white stripe at top or bottom */}
            {elcoDir === 0 ? (
              <>
                <rect x="-20" y="10" width="40" height="16" rx="3" fill="#e2e8f0" />
                <text x="0" y="-8" textAnchor="middle" fill="#fecaca" fontSize="16" fontWeight="bold" fontFamily="JetBrains Mono">+</text>
                <text x="0" y="22" textAnchor="middle" fill="#0f172a" fontSize="14" fontWeight="bold" fontFamily="JetBrains Mono">−</text>
              </>
            ) : (
              <>
                <rect x="-20" y="-26" width="40" height="16" rx="3" fill="#e2e8f0" />
                <text x="0" y="-13" textAnchor="middle" fill="#0f172a" fontSize="14" fontWeight="bold" fontFamily="JetBrains Mono">−</text>
                <text x="0" y="17" textAnchor="middle" fill="#fecaca" fontSize="16" fontWeight="bold" fontFamily="JetBrains Mono">+</text>
              </>
            )}
            <text x="58" y="4" textAnchor="middle" fill="#bae6fd" fontSize="10" fontFamily="JetBrains Mono">
              ELCO
            </text>
          </g>

          {/* Short-circuit spark overlay */}
          {sparking && (
            <g>
              <circle cx="295" cy="105" r="36" fill="rgba(239,68,68,0.28)" />
              <path d="M 275 85 L 292 102 L 282 110 L 315 128" stroke="#fde047" strokeWidth="3.5" fill="none" />
              <path d="M 190 36 L 204 48 L 194 56 L 214 66" stroke="#f87171" strokeWidth="3" fill="none" />
            </g>
          )}
        </svg>
      </div>

      {/* Explicit Clickable Rotate Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          disabled={locked}
          onClick={() => {
            soundEngine.playClick(640);
            setDiodeDir((d) => (d === 0 ? 1 : 0));
          }}
          className="flex items-center justify-between rounded-lg border border-amber-500/40 bg-slate-900 px-4 py-3 text-sm font-medium text-slate-100 hover:bg-slate-800 transition-colors"
        >
          <span>Putar Dioda: {diodeDir === 0 ? 'Anoda → Katoda' : 'Katoda ← Anoda'}</span>
          <RotateCw className="h-4 w-4 text-amber-400 shrink-0" />
        </button>

        <button
          type="button"
          disabled={locked}
          onClick={() => {
            soundEngine.playClick(590);
            setElcoDir((e) => (e === 0 ? 1 : 0));
          }}
          className="flex items-center justify-between rounded-lg border border-cyan-500/40 bg-slate-900 px-4 py-3 text-sm font-medium text-slate-100 hover:bg-slate-800 transition-colors"
        >
          <span>Putar Elco: {elcoDir === 0 ? '+ Atas / − Bawah' : '− Atas / + Bawah'}</span>
          <RotateCw className="h-4 w-4 text-cyan-400 shrink-0" />
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-lg border p-3 text-sm ${
            feedback.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {feedback.ok ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" /> : <AlertTriangle className="h-5 w-5 shrink-0 text-rose-400" />}
          <span>{feedback.msg}</span>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          disabled={locked}
          onClick={handleTestCircuit}
          className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
        >
          Uji Rangkaian
        </button>
      </div>
    </div>
  );
};

/* ==========================================================================
   MODUL D: MULTIMETER & HUKUM OHM
   ========================================================================== */
const MODES: { id: MeterMode; label: string; angle: number }[] = [
  { id: 'OFF', label: 'OFF', angle: -55 },
  { id: 'DC_V', label: 'DC V (Voltmeter)', angle: -18 },
  { id: 'DC_A', label: 'DC A (Amperemeter)', angle: 20 },
  { id: 'OHM', label: 'Ω (Ohmmeter)', angle: 58 },
];

const OhmWorkbench: React.FC<{
  question: OhmQuestion;
  onSubmit: (ok: boolean) => void;
}> = ({ question, onSubmit }) => {
  const [meterMode, setMeterMode] = useState<MeterMode>('OFF');
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [locked, setLocked] = useState(false);

  const activeAngle = MODES.find((m) => m.id === meterMode)?.angle ?? -55;

  const handleVerify = () => {
    if (locked || !selectedOpt) return;
    setLocked(true);

    const modeOk = meterMode === question.requiredMode;
    const valOk = selectedOpt === question.correctOption;

    if (modeOk && valOk) {
      soundEngine.playRepairSuccess();
      setFeedback({
        ok: true,
        msg: `Pengukuran tepat! ${question.explanation}`,
      });
      setTimeout(() => onSubmit(true), 1000);
    } else {
      soundEngine.playSpark();
      const errMsg = !modeOk
        ? `Selektor multimeter salah posisi! ${question.explanation}`
        : `Perhitungan kurang tepat. ${question.explanation}`;
      setFeedback({ ok: false, msg: errMsg });
      setTimeout(() => onSubmit(false), 1850);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-800 bg-slate-900/70 px-4 py-3 text-sm text-slate-200 leading-relaxed">
        {question.promptText}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        {/* Circuit Card */}
        <div className="flex flex-col justify-between rounded-lg border border-slate-800 bg-[#080d1a] p-4">
          <div className="text-xs font-medium text-slate-400 mb-2">Skematik Uji Beban DC</div>
          <svg viewBox="0 0 260 155" className="w-full h-auto">
            <rect x="24" y="25" width="212" height="105" rx="8" fill="none" stroke="#475569" strokeWidth="2.5" />
            {/* Voltage Source Left */}
            <circle cx="24" cy="78" r="20" fill="#1e293b" stroke="#f59e0b" strokeWidth="2.2" />
            <text x="24" y="82" textAnchor="middle" fill="#fbbf24" fontSize="11" fontWeight="bold" fontFamily="JetBrains Mono">
              {question.voltage}V
            </text>
            {/* Load Resistor Right */}
            <rect x="223" y="48" width="26" height="60" rx="4" fill="#1e293b" stroke="#38bdf8" strokeWidth="2.2" />
            <text x="236" y="82" textAnchor="middle" fill="#7dd3fc" fontSize="10" fontWeight="bold" fontFamily="JetBrains Mono">
              {question.resistance}Ω
            </text>
            {/* Probe Box Top */}
            <rect x="92" y="10" width="76" height="30" rx="6" fill="#0f172a" stroke="#10b981" strokeWidth="2" />
            <text x="130" y="29" textAnchor="middle" fill="#34d399" fontSize="11" fontWeight="bold" fontFamily="JetBrains Mono">
              {question.targetMetric === 'CURRENT' ? 'SERI (A)' : 'PARALEL (V)'}
            </text>
            <text x="130" y="148" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="JetBrains Mono">
              Hukum Ohm: I = V / R
            </text>
          </svg>
        </div>

        {/* Virtual Multimeter */}
        <div className="flex flex-col justify-between rounded-lg border border-slate-800 bg-[#080d1a] p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-400">Multimeter Digital</span>
            <span className="font-mono-tabular text-xs font-bold text-amber-400">
              MODE: {meterMode}
            </span>
          </div>

          <div className="flex items-center gap-4">
            {/* Multimeter Body SVG */}
            <svg viewBox="0 0 130 165" className="w-28 shrink-0 h-auto">
              <rect x="6" y="4" width="118" height="157" rx="12" fill="#ca8a04" stroke="#713f12" strokeWidth="2" />
              <rect x="14" y="12" width="102" height="141" rx="8" fill="#1e293b" />
              {/* LCD Screen */}
              <rect x="22" y="20" width="86" height="34" rx="4" fill="#a3b18a" stroke="#334155" strokeWidth="1.5" />
              <text x="65" y="42" textAnchor="middle" fill="#1b2618" fontSize="13" fontWeight="bold" fontFamily="JetBrains Mono">
                {meterMode === 'OFF' ? '----' : meterMode === 'DC_A' ? '0.00 A' : meterMode === 'DC_V' ? '0.0 V' : '0.0 Ω'}
              </text>
              {/* Rotary Dial */}
              <circle cx="65" cy="102" r="32" fill="#0f172a" stroke="#475569" strokeWidth="2" />
              <g transform={`translate(65, 102) rotate(${activeAngle})`}>
                <rect x="-4" y="-26" width="8" height="52" rx="3" fill="#334155" stroke="#94a3b8" strokeWidth="1.2" />
                <polygon points="0,-25 -4,-15 4,-15" fill="#f59e0b" />
              </g>
            </svg>

            {/* Mode Selector Buttons */}
            <div className="flex-1 grid grid-cols-1 gap-1.5">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={locked}
                  onClick={() => {
                    soundEngine.playClick(600);
                    setMeterMode(m.id);
                  }}
                  className={`px-3 py-2 rounded-md border text-left text-xs font-mono-tabular font-semibold transition-colors ${
                    meterMode === m.id
                      ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Answer Options */}
      <div>
        <div className="text-xs font-medium text-slate-300 mb-2">
          Pilih Hasil Pengukuran yang Benar:
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {question.options.map((opt) => (
            <button
              key={opt}
              type="button"
              disabled={locked}
              onClick={() => {
                soundEngine.playClick(660);
                setSelectedOpt(opt);
              }}
              className={`rounded-lg border px-4 py-3 font-mono-tabular text-sm font-bold transition-colors ${
                selectedOpt === opt
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-lg border p-3 text-sm ${
            feedback.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {feedback.ok ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" /> : <Zap className="h-5 w-5 shrink-0 text-rose-400" />}
          <span>{feedback.msg}</span>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          disabled={locked || !selectedOpt}
          onClick={handleVerify}
          className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
        >
          Verifikasi Pengukuran
        </button>
      </div>
    </div>
  );
};

/* ==========================================================================
   MODUL 2: BANK KAPASITOR & BATERAI (SERI / PARALEL)
   ========================================================================== */
const CapacitorWorkbench: React.FC<{
  question: CapacitorQuestion;
  onSubmit: (ok: boolean) => void;
}> = ({ question, onSubmit }) => {
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [locked, setLocked] = useState(false);

  const handleVerify = () => {
    if (locked || !selectedOpt) return;
    setLocked(true);
    if (selectedOpt === question.correctOption) {
      soundEngine.playRepairSuccess();
      setFeedback({
        ok: true,
        msg: `Benar! ${question.explanation}`,
      });
      setTimeout(() => onSubmit(true), 1050);
    } else {
      soundEngine.playSpark();
      setFeedback({
        ok: false,
        msg: `Kurang tepat! ${question.explanation}`,
      });
      setTimeout(() => onSubmit(false), 1750);
    }
  };

  const count = question.values.length;

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-900/70 px-4 py-3 text-sm text-slate-200 leading-relaxed">
        <BatteryCharging className="h-5 w-5 text-cyan-400 shrink-0 mt-0.5" />
        <div>
          <div className="text-xs font-semibold text-cyan-300 mb-0.5">
            Topologi {question.topology === 'SERIES' ? 'Rangkaian SERI' : 'Rangkaian PARALEL'} ·{' '}
            {question.kind === 'CAPACITOR' ? 'Bank Kapasitor' : 'Bank Baterai'}
          </div>
          <p>{question.promptText}</p>
        </div>
      </div>

      {/* Schematic Visualization */}
      <div className="rounded-lg border border-slate-800 bg-[#080d1a] p-4">
        <svg viewBox="0 0 460 155" className="w-full h-auto">
          {question.topology === 'SERIES' ? (
            <>
              <line x1="25" y1="78" x2="435" y2="78" stroke="#38bdf8" strokeWidth="3" />
              <circle cx="25" cy="78" r="5" fill="#10b981" />
              <circle cx="435" cy="78" r="5" fill="#f59e0b" />
              <text x="25" y="102" textAnchor="middle" fill="#34d399" fontSize="10" fontFamily="JetBrains Mono">+</text>
              <text x="435" y="102" textAnchor="middle" fill="#fbbf24" fontSize="10" fontFamily="JetBrains Mono">−</text>
              {question.values.map((val, idx) => {
                const cx = 100 + idx * (260 / Math.max(1, count - 1 || 1));
                const xPos = count === 2 ? (idx === 0 ? 155 : 305) : cx;
                return (
                  <g key={idx} transform={`translate(${xPos}, 78)`}>
                    <rect x="-32" y="-24" width="64" height="48" rx="6" fill="#0f172a" stroke="#0284c7" strokeWidth="2" />
                    {question.kind === 'CAPACITOR' ? (
                      <>
                        <line x1="-6" y1="-14" x2="-6" y2="14" stroke="#e2e8f0" strokeWidth="3" />
                        <line x1="6" y1="-14" x2="6" y2="14" stroke="#e2e8f0" strokeWidth="3" />
                      </>
                    ) : (
                      <>
                        <line x1="-6" y1="-15" x2="-6" y2="15" stroke="#fbbf24" strokeWidth="3" />
                        <line x1="6" y1="-8" x2="6" y2="8" stroke="#94a3b8" strokeWidth="4" />
                      </>
                    )}
                    <text y="38" textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="bold" fontFamily="JetBrains Mono">
                      {val} {question.unit}
                    </text>
                  </g>
                );
              })}
            </>
          ) : (
            <>
              <line x1="55" y1="26" x2="55" y2="128" stroke="#38bdf8" strokeWidth="3" />
              <line x1="405" y1="26" x2="405" y2="128" stroke="#38bdf8" strokeWidth="3" />
              <circle cx="55" cy="77" r="5" fill="#10b981" />
              <circle cx="405" cy="77" r="5" fill="#f59e0b" />
              {question.values.map((val, idx) => {
                const yPos = count === 2 ? (idx === 0 ? 46 : 108) : 26 + idx * 51;
                return (
                  <g key={idx}>
                    <line x1="55" y1={yPos} x2="405" y2={yPos} stroke="#38bdf8" strokeWidth="2.5" />
                    <g transform={`translate(230, ${yPos})`}>
                      <rect x="-44" y="-17" width="88" height="34" rx="6" fill="#0f172a" stroke="#0284c7" strokeWidth="2" />
                      <text y="4" textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="bold" fontFamily="JetBrains Mono">
                        {question.kind === 'CAPACITOR' ? `C${idx + 1}` : `B${idx + 1}`}: {val} {question.unit}
                      </text>
                    </g>
                  </g>
                );
              })}
            </>
          )}
        </svg>
      </div>

      {/* Options */}
      <div>
        <div className="text-xs font-medium text-slate-300 mb-2">
          Pilih Nilai Total Rangkaian:
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {question.options.map((opt) => (
            <button
              key={opt}
              type="button"
              disabled={locked}
              onClick={() => {
                soundEngine.playClick(640);
                setSelectedOpt(opt);
              }}
              className={`rounded-lg border px-4 py-3 font-mono-tabular text-sm font-bold transition-colors ${
                selectedOpt === opt
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-lg border p-3 text-sm ${
            feedback.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {feedback.ok ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" /> : <Zap className="h-5 w-5 shrink-0 text-rose-400" />}
          <span>{feedback.msg}</span>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          disabled={locked || !selectedOpt}
          onClick={handleVerify}
          className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
        >
          Aktifkan Bank Daya
        </button>
      </div>
    </div>
  );
};

/* ==========================================================================
   MODUL 4: MIKROKONTROLER & PIN I/O
   ========================================================================== */
const McuPinWorkbench: React.FC<{
  question: McuPinQuestion;
  onSubmit: (ok: boolean) => void;
}> = ({ question, onSubmit }) => {
  const [pinStates, setPinStates] = useState<Record<string, 0 | 1>>(() => {
    const init: Record<string, 0 | 1> = {};
    question.pins.forEach((p) => {
      init[p.pin] = p.required === 1 ? 0 : 1; // Start scrambled so student sets pins intentionally
    });
    return init;
  });
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [locked, setLocked] = useState(false);

  const togglePin = (pin: string) => {
    if (locked) return;
    setPinStates((prev) => {
      const next = prev[pin] === 1 ? 0 : 1;
      soundEngine.playClick(next === 1 ? 720 : 520);
      return { ...prev, [pin]: next };
    });
  };

  const handleUpload = () => {
    if (locked) return;
    setLocked(true);
    const allMatch = question.pins.every((p) => pinStates[p.pin] === p.required);
    if (allMatch) {
      soundEngine.playRepairSuccess();
      setFeedback({
        ok: true,
        msg: `Firmware sinkron! ${question.explanation}`,
      });
      setTimeout(() => onSubmit(true), 1050);
    } else {
      soundEngine.playSpark();
      setFeedback({
        ok: false,
        msg: `Konfigurasi pin MCU salah! ${question.explanation}`,
      });
      setTimeout(() => onSubmit(false), 1850);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-900/70 px-4 py-3">
        <Cpu className="h-5 w-5 text-cyan-400 shrink-0 mt-0.5" />
        <div>
          <div className="text-sm font-semibold text-amber-300">{question.scenarioTitle}</div>
          <p className="text-xs text-slate-300 mt-1 leading-relaxed">{question.instruction}</p>
        </div>
      </div>

      {/* Interactive MCU Pin Board */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-[#080d1a] p-4">
        {question.pins.map((p) => {
          const val = pinStates[p.pin] ?? 0;
          const isHigh = val === 1;
          return (
            <button
              key={p.pin}
              type="button"
              disabled={locked}
              onClick={() => togglePin(p.pin)}
              className={`flex items-center justify-between gap-3 rounded-lg border p-3 text-left transition-all ${
                isHigh
                  ? 'border-emerald-500/70 bg-emerald-950/40 text-emerald-200'
                  : 'border-slate-700 bg-slate-900/90 text-slate-300 hover:border-slate-500'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular text-xs font-bold px-2 py-0.5 rounded bg-slate-800 text-cyan-300 border border-slate-700">
                    {p.pin}
                  </span>
                  <span className="text-[11px] font-mono text-amber-300">
                    Aktif-{p.activeType}
                  </span>
                </div>
                <div className="text-xs text-slate-300 mt-1.5 truncate">{p.label}</div>
              </div>
              <div
                className={`shrink-0 rounded-md px-2.5 py-1.5 font-mono-tabular text-xs font-bold border ${
                  isHigh
                    ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                    : 'border-slate-600 bg-slate-800 text-slate-300'
                }`}
              >
                {isHigh ? 'HIGH (1)' : 'LOW (0)'}
              </div>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-lg border p-3 text-sm ${
            feedback.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {feedback.ok ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" /> : <Zap className="h-5 w-5 shrink-0 text-rose-400" />}
          <span>{feedback.msg}</span>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          disabled={locked}
          onClick={handleUpload}
          className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
        >
          Upload & Jalankan Pin I/O
        </button>
      </div>
    </div>
  );
};

/* ==========================================================================
   MODUL 6: PERAKITAN PCB & SOLDERING
   ========================================================================== */
type PcbPart = PcbSlot['expectedComponent'];

const PART_LABELS: Record<PcbPart, { short: string; name: string; color: string }> = {
  RESISTOR: { short: 'R', name: 'Resistor Axial', color: '#f59e0b' },
  DIODE: { short: 'D', name: 'Dioda 1N4007', color: '#38bdf8' },
  CAPACITOR: { short: 'C', name: 'Elco Kapasitor', color: '#a855f7' },
  IC_TIMER: { short: 'U', name: 'IC Timer 8-Pin', color: '#10b981' },
};

const PcbSolderWorkbench: React.FC<{
  question: PcbSolderQuestion;
  onSubmit: (ok: boolean) => void;
}> = ({ question, onSubmit }) => {
  const [selectedPart, setSelectedPart] = useState<PcbPart>('RESISTOR');
  const [placed, setPlaced] = useState<Record<string, PcbPart | null>>({});
  const [soldered, setSoldered] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [locked, setLocked] = useState(false);

  const handleSlotClick = (slotId: string) => {
    if (locked) return;
    const current = placed[slotId];
    if (!current || current !== selectedPart) {
      soundEngine.playClick(580);
      setPlaced((prev) => ({ ...prev, [slotId]: selectedPart }));
      setSoldered((prev) => ({ ...prev, [slotId]: false }));
    } else {
      soundEngine.playClick(760);
      setSoldered((prev) => ({ ...prev, [slotId]: !prev[slotId] }));
    }
  };

  const allReady = question.slots.every((s) => placed[s.slotId] && soldered[s.slotId]);

  const handleVerify = () => {
    if (locked || !allReady) return;
    setLocked(true);
    const allCorrect = question.slots.every(
      (s) => placed[s.slotId] === s.expectedComponent && soldered[s.slotId]
    );
    if (allCorrect) {
      soundEngine.playRepairSuccess();
      setFeedback({
        ok: true,
        msg: `Solderan rapi dan seluruh komponen sesuai silkscreen! ${question.explanation}`,
      });
      setTimeout(() => onSubmit(true), 1050);
    } else {
      soundEngine.playSpark();
      setFeedback({
        ok: false,
        msg: `Komponen tertukar pada footprint PCB! ${question.explanation}`,
      });
      setTimeout(() => onSubmit(false), 1850);
    }
  };

  const availableParts: PcbPart[] = ['RESISTOR', 'DIODE', 'CAPACITOR', 'IC_TIMER'];

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-800 bg-slate-900/70 px-4 py-3">
        <div className="text-sm font-semibold text-emerald-300">{question.boardTitle}</div>
        <p className="text-xs text-slate-300 mt-1 leading-relaxed">
          {question.instruction} (Klik komponen di baki → klik slot PCB untuk memasang → klik lagi slot untuk menyolder).
        </p>
      </div>

      {/* Component Tray */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {availableParts.map((part) => {
          const info = PART_LABELS[part];
          const active = selectedPart === part;
          return (
            <button
              key={part}
              type="button"
              disabled={locked}
              onClick={() => {
                soundEngine.playClick(620);
                setSelectedPart(part);
              }}
              className={`rounded-lg border px-3 py-2 text-left transition-all ${
                active
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100 ring-1 ring-cyan-400'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <div className="font-mono-tabular text-xs font-bold" style={{ color: info.color }}>
                [{info.short}]
              </div>
              <div className="text-xs font-medium truncate">{info.name}</div>
            </button>
          );
        })}
      </div>

      {/* Green PCB Board SVG */}
      <div className="rounded-lg border border-emerald-700/60 bg-[#062e1f] p-4 shadow-inner">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {question.slots.map((slot) => {
            const p = placed[slot.slotId];
            const isSoldered = Boolean(soldered[slot.slotId]);
            const info = p ? PART_LABELS[p] : null;
            return (
              <button
                key={slot.slotId}
                type="button"
                disabled={locked}
                onClick={() => handleSlotClick(slot.slotId)}
                className={`relative flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-4 transition-all ${
                  isSoldered
                    ? 'border-emerald-300 bg-emerald-900/50'
                    : p
                    ? 'border-amber-400 bg-emerald-950/70'
                    : 'border-emerald-400/50 bg-emerald-950/40 hover:border-cyan-300'
                }`}
              >
                <div className="text-[11px] font-mono-tabular font-bold text-emerald-100">
                  {slot.silkscreen}
                </div>
                <div className="flex items-center gap-4 my-1">
                  <span
                    className={`h-3.5 w-3.5 rounded-full border ${
                      isSoldered
                        ? 'bg-slate-200 border-white shadow-[0_0_8px_#e2e8f0]'
                        : 'bg-amber-500/30 border-amber-400'
                    }`}
                  />
                  <div className="min-w-[80px] rounded bg-slate-950/80 px-2.5 py-1 text-center font-mono-tabular text-xs font-bold text-slate-100 border border-slate-700">
                    {info ? info.name : 'Slot Kosong'}
                  </div>
                  <span
                    className={`h-3.5 w-3.5 rounded-full border ${
                      isSoldered
                        ? 'bg-slate-200 border-white shadow-[0_0_8px_#e2e8f0]'
                        : 'bg-amber-500/30 border-amber-400'
                    }`}
                  />
                </div>
                <div className="flex items-center gap-1 text-[10px] font-mono text-emerald-200">
                  <Flame className="h-3 w-3 text-amber-400" />
                  <span>
                    {!p
                      ? 'Klik untuk pasang'
                      : !isSoldered
                      ? 'Klik lagi untuk solder'
                      : 'Tersolder Rapi'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-lg border p-3 text-sm ${
            feedback.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {feedback.ok ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" /> : <Zap className="h-5 w-5 shrink-0 text-rose-400" />}
          <span>{feedback.msg}</span>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          disabled={locked || !allReady}
          onClick={handleVerify}
          className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
        >
          Uji PCB Hasil Solder
        </button>
      </div>
    </div>
  );
};

/* ==========================================================================
   MODUL 7: OSILOSKOP & GELOMBANG SINYAL AC
   ========================================================================== */
const OscilloscopeWorkbench: React.FC<{
  question: OscilloscopeQuestion;
  onSubmit: (ok: boolean) => void;
}> = ({ question, onSubmit }) => {
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [locked, setLocked] = useState(false);

  // Build accurate SVG sine wave path on 10x8 graticule (400x240)
  const w = 400;
  const h = 240;
  const divX = w / 10; // 10 horizontal divisions (40px per div)
  const divY = h / 8; // 8 vertical divisions (30px per div)
  const totalMs = 10 * question.msPerDiv;
  const periodMs = 1000 / question.freqHz;
  const ampPx = (question.vPeak / question.voltPerDiv) * divY;

  const points: string[] = [];
  for (let px = 0; px <= w; px += 2) {
    const tMs = (px / w) * totalMs;
    const angle = (2 * Math.PI * tMs) / periodMs;
    const py = h / 2 - Math.sin(angle) * ampPx;
    points.push(`${px === 0 ? 'M' : 'L'} ${px} ${py.toFixed(1)}`);
  }
  const wavePath = points.join(' ');

  const handleVerify = () => {
    if (locked || !selectedOpt) return;
    setLocked(true);
    if (selectedOpt === question.correctOption) {
      soundEngine.playRepairSuccess();
      setFeedback({
        ok: true,
        msg: `Pembacaan osiloskop akurat! ${question.explanation}`,
      });
      setTimeout(() => onSubmit(true), 1050);
    } else {
      soundEngine.playSpark();
      setFeedback({
        ok: false,
        msg: `Pembacaan kurang tepat! ${question.explanation}`,
      });
      setTimeout(() => onSubmit(false), 1850);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-900/70 px-4 py-3 text-sm text-slate-200 leading-relaxed">
        <Activity className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
        <p>{question.promptText}</p>
      </div>

      {/* CRT Oscilloscope Graticule */}
      <div className="rounded-lg border border-slate-700 bg-[#041410] p-3">
        <div className="flex items-center justify-between text-[11px] font-mono-tabular text-emerald-300 mb-2 px-1">
          <span>CH1: {question.voltPerDiv} V/div</span>
          <span>TIMEBASE: {question.msPerDiv} ms/div</span>
        </div>
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto rounded border border-emerald-900/80 bg-[#020d0a]">
          {/* Vertical Grid Lines (10 divs) */}
          {Array.from({ length: 11 }).map((_, i) => (
            <line
              key={`vx-${i}`}
              x1={i * divX}
              y1={0}
              x2={i * divX}
              y2={h}
              stroke={i === 5 ? '#10b981' : '#064e3b'}
              strokeWidth={i === 5 ? 1.4 : 1}
              strokeDasharray={i === 5 ? 'none' : '2 2'}
            />
          ))}
          {/* Horizontal Grid Lines (8 divs) */}
          {Array.from({ length: 9 }).map((_, i) => (
            <line
              key={`hy-${i}`}
              x1={0}
              y1={i * divY}
              x2={w}
              y2={i * divY}
              stroke={i === 4 ? '#10b981' : '#064e3b'}
              strokeWidth={i === 4 ? 1.4 : 1}
              strokeDasharray={i === 4 ? 'none' : '2 2'}
            />
          ))}
          {/* Glow & Sharp Sine Wave */}
          <path d={wavePath} fill="none" stroke="rgba(52,211,153,0.35)" strokeWidth="6" />
          <path d={wavePath} fill="none" stroke="#34d399" strokeWidth="2.4" />
        </svg>
      </div>

      {/* Options */}
      <div>
        <div className="text-xs font-medium text-slate-300 mb-2">
          Pilih Hasil Pengukuran Gelombang AC:
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {question.options.map((opt) => (
            <button
              key={opt}
              type="button"
              disabled={locked}
              onClick={() => {
                soundEngine.playClick(660);
                setSelectedOpt(opt);
              }}
              className={`rounded-lg border px-4 py-3 font-mono-tabular text-sm font-bold transition-colors ${
                selectedOpt === opt
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                  : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-lg border p-3 text-sm ${
            feedback.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {feedback.ok ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" /> : <Zap className="h-5 w-5 shrink-0 text-rose-400" />}
          <span>{feedback.msg}</span>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          disabled={locked || !selectedOpt}
          onClick={handleVerify}
          className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
        >
          Kalibrasi Sinyal AC
        </button>
      </div>
    </div>
  );
};
