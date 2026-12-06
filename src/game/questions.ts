import {
  CapacitorQuestion,
  GateType,
  LogicQuestion,
  McuPinQuestion,
  ModuleQuestion,
  OhmQuestion,
  OscilloscopeQuestion,
  PcbSolderQuestion,
  PolarityQuestion,
  ResistorQuestion,
  StationId,
} from './types';

// IEC 60062 Color Band Definitions
export interface ResistorColorInfo {
  value: number;
  name: string;
  hex: string;
  textDark?: boolean;
  multiplierLabel: string;
}

export const RESISTOR_COLORS: ResistorColorInfo[] = [
  { value: 0, name: 'Hitam', hex: '#18181b', multiplierLabel: '×1 Ω' },
  { value: 1, name: 'Cokelat', hex: '#78350f', multiplierLabel: '×10 Ω' },
  { value: 2, name: 'Merah', hex: '#dc2626', multiplierLabel: '×100 Ω' },
  { value: 3, name: 'Oranye', hex: '#f97316', multiplierLabel: '×1 kΩ' },
  { value: 4, name: 'Kuning', hex: '#eab308', textDark: true, multiplierLabel: '×10 kΩ' },
  { value: 5, name: 'Hijau', hex: '#16a34a', multiplierLabel: '×100 kΩ' },
  { value: 6, name: 'Biru', hex: '#2563eb', multiplierLabel: '×1 MΩ' },
  { value: 7, name: 'Ungu', hex: '#7c3aed', multiplierLabel: '×10 MΩ' },
  { value: 8, name: 'Abu-abu', hex: '#64748b', multiplierLabel: '-' },
  { value: 9, name: 'Putih', hex: '#f8fafc', textDark: true, multiplierLabel: '-' },
];

export function formatResistance(ohms: number): string {
  if (ohms >= 1000000) {
    const m = ohms / 1000000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)} MΩ`;
  }
  if (ohms >= 1000) {
    const k = ohms / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)} kΩ`;
  }
  return `${ohms} Ω`;
}

const E12_BASES: [number, number][] = [
  [1, 0],
  [1, 2],
  [1, 5],
  [1, 8],
  [2, 2],
  [2, 7],
  [3, 3],
  [3, 9],
  [4, 7],
  [5, 6],
  [6, 8],
  [8, 2],
];

// MODUL 1: Kalibrasi Resistor 4 Gelang
export function generateResistorQuestion(): ResistorQuestion {
  const exp = 1 + Math.floor(Math.random() * 4);
  const validBases =
    exp === 4 ? E12_BASES.filter(([d1, d2]) => d1 * 10 + d2 <= 47) : E12_BASES;
  const [band1Digit, band2Digit] = validBases[Math.floor(Math.random() * validBases.length)];
  const targetOhms = (band1Digit * 10 + band2Digit) * Math.pow(10, exp);
  return {
    type: '1',
    targetOhms,
    targetLabel: `${formatResistance(targetOhms)} ±5%`,
    band1Digit,
    band2Digit,
    multiplierExp: exp,
  };
}

// MODUL 2: Bank Kapasitor & Baterai (Seri / Paralel)
export function generateCapacitorQuestion(): CapacitorQuestion {
  const isCapacitor = Math.random() > 0.35;
  const topology: 'SERIES' | 'PARALLEL' = Math.random() > 0.5 ? 'PARALLEL' : 'SERIES';

  if (isCapacitor) {
    const presets =
      topology === 'PARALLEL'
        ? [
            [10, 22, 47],
            [22, 22, 100],
            [47, 47, 10],
            [100, 100, 220],
            [10, 33, 47],
          ]
        : [
            [20, 20],
            [40, 40],
            [100, 100],
            [30, 60],
            [60, 60, 60],
          ];
    const values = presets[Math.floor(Math.random() * presets.length)];
    const total =
      topology === 'PARALLEL'
        ? values.reduce((a, b) => a + b, 0)
        : Math.round(1 / values.reduce((a, b) => a + 1 / b, 0));

    const correctOption = `${total} µF`;
    const distractors = new Set<number>([total]);
    const cands = [
      values.reduce((a, b) => a + b, 0),
      Math.round(total * 2),
      Math.max(5, Math.round(total / 2)),
      total + 15,
      Math.round(1 / values.reduce((a, b) => a + 1 / b, 0)),
    ];
    for (const c of cands) {
      if (distractors.size < 4 && c > 0 && c !== total) distractors.add(c);
    }
    while (distractors.size < 4) {
      distractors.add(10 + Math.floor(Math.random() * 15) * 10);
    }

    return {
      type: '2',
      kind: 'CAPACITOR',
      topology,
      values,
      unit: 'µF',
      promptText:
        topology === 'PARALLEL'
          ? `Rangkai ${values.length} kapasitor (${values.join(' µF, ')} µF) secara PARALEL untuk menaikkan kapasitas filter reaktor, lalu pilih nilai C_total.`
          : `Rangkai ${values.length} kapasitor (${values.join(' µF, ')} µF) secara SERI agar tahan tegangan tinggi, lalu pilih nilai C_total.`,
      correctOption,
      options: Array.from(distractors)
        .map((n) => `${n} µF`)
        .sort(() => Math.random() - 0.5),
      explanation:
        topology === 'PARALLEL'
          ? `Kapasitor Paralel dijumlahkan langsung: C_total = ${values.join(' + ')} = ${total} µF.`
          : `Kapasitor Seri menggunakan kebalikan: 1/C_total = ${values.map((v) => `1/${v}`).join(' + ')} → C_total = ${total} µF.`,
    };
  }

  // Battery Bank
  const cellVolt = [6, 12, 24][Math.floor(Math.random() * 3)];
  const count = [2, 3][Math.floor(Math.random() * 2)];
  const values = Array.from({ length: count }, () => cellVolt);
  const totalV = topology === 'SERIES' ? cellVolt * count : cellVolt;
  const correctOption = `${totalV} V DC`;
  const opts = new Set<number>([totalV, cellVolt, cellVolt * count, cellVolt * (count + 1), Math.max(3, cellVolt / 2)]);
  while (opts.size < 4) opts.add(12 + Math.floor(Math.random() * 4) * 6);

  return {
    type: '2',
    kind: 'BATTERY',
    topology,
    values,
    unit: 'V',
    promptText:
      topology === 'SERIES'
        ? `Hubungkan ${count} baterai cadangan ${cellVolt}V secara SERI untuk menaikkan tegangan suplai reaktor, lalu pilih tegangan total (V_total).`
        : `Hubungkan ${count} baterai cadangan ${cellVolt}V secara PARALEL untuk memperbesar kapasitas arus (Ah) dengan tegangan tetap, lalu pilih V_total.`,
    correctOption,
    options: Array.from(opts)
      .slice(0, 4)
      .map((v) => `${v} V DC`)
      .sort(() => Math.random() - 0.5),
    explanation:
      topology === 'SERIES'
        ? `Baterai dirangkai SERI menjumlahkan tegangan: ${count} × ${cellVolt}V = ${totalV} V DC.`
        : `Baterai dirangkai PARALEL mempertahankan tegangan tetap (${cellVolt} V DC) namun kapasitas arus (Ah) bertambah.`,
  };
}

// MODUL 3: Gerbang Logika Digital
export function evalGate(gate: GateType, a: 0 | 1, b: 0 | 1): 0 | 1 {
  switch (gate) {
    case 'AND':
      return a === 1 && b === 1 ? 1 : 0;
    case 'OR':
      return a === 1 || b === 1 ? 1 : 0;
    case 'NAND':
      return !(a === 1 && b === 1) ? 1 : 0;
    case 'XOR':
      return a !== b ? 1 : 0;
  }
}

export function evalLogicCircuit(
  gate1: GateType,
  gate2: GateType,
  gateOut: GateType,
  inputs: [0 | 1, 0 | 1, 0 | 1]
): { g1: 0 | 1; g2: 0 | 1; out: 0 | 1 } {
  const g1 = evalGate(gate1, inputs[0], inputs[1]);
  const g2 = evalGate(gate2, inputs[1], inputs[2]);
  const out = evalGate(gateOut, g1, g2);
  return { g1, g2, out };
}

export function generateLogicQuestion(): LogicQuestion {
  const gates: GateType[] = ['AND', 'OR', 'NAND', 'XOR'];
  for (let attempt = 0; attempt < 50; attempt++) {
    const gate1 = gates[Math.floor(Math.random() * gates.length)];
    const gate2 = gates[Math.floor(Math.random() * gates.length)];
    const gateOut = gates[Math.floor(Math.random() * gates.length)];

    const zeroStates: [0 | 1, 0 | 1, 0 | 1][] = [];
    const oneStates: [0 | 1, 0 | 1, 0 | 1][] = [];

    for (let i = 0; i < 8; i++) {
      const inp: [0 | 1, 0 | 1, 0 | 1] = [
        ((i >> 2) & 1) as 0 | 1,
        ((i >> 1) & 1) as 0 | 1,
        (i & 1) as 0 | 1,
      ];
      const res = evalLogicCircuit(gate1, gate2, gateOut, inp);
      if (res.out === 0) zeroStates.push(inp);
      else oneStates.push(inp);
    }

    if (zeroStates.length > 0 && oneStates.length > 0) {
      const initialInputs = zeroStates[Math.floor(Math.random() * zeroStates.length)];
      return {
        type: '3',
        gate1,
        gate2,
        gateOut,
        initialInputs,
        targetOutput: 1,
        hint: `Gerbang akhir adalah ${gateOut}. Atur sakelar A, B, C agar keluaran bernilai HIGH (1).`,
      };
    }
  }

  return {
    type: '3',
    gate1: 'XOR',
    gate2: 'AND',
    gateOut: 'OR',
    initialInputs: [0, 0, 0],
    targetOutput: 1,
    hint: 'Gerbang akhir adalah OR. Buat salah satu keluaran tingkat pertama bernilai 1.',
  };
}

// MODUL 4: Mikrokontroler & Pin I/O
export function generateMcuQuestion(): McuPinQuestion {
  const scenarios: McuPinQuestion[] = [
    {
      type: '4',
      scenarioTitle: 'Kontrol Relay Pendingin & Buzzer Aktif-LOW',
      instruction:
        'Aktifkan Kipas Pendingin (D2: Aktif-HIGH), aktifkan Modul Relay (D3: Aktif-LOW), matikan Alarm Buzzer (D4: Aktif-HIGH), dan aktifkan Pompa (D5: Aktif-HIGH).',
      pins: [
        { pin: 'D2', label: 'Kipas Pendingin (Aktif-HIGH)', activeType: 'HIGH', required: 1 },
        { pin: 'D3', label: 'Relay Pompa Utama (Aktif-LOW)', activeType: 'LOW', required: 0 },
        { pin: 'D4', label: 'Buzzer Alarm [HARUS MATI] (Aktif-HIGH)', activeType: 'HIGH', required: 0 },
        { pin: 'D5', label: 'Katup Coolant (Aktif-HIGH)', activeType: 'HIGH', required: 1 },
      ],
      explanation:
        'Pin Aktif-HIGH aktif pada logika 1 (5V), sedangkan modul Relay Aktif-LOW aktif saat diberi logika 0 (GND).',
    },
    {
      type: '4',
      scenarioTitle: 'Pemetaan LED Common-Anode & PWM Enable',
      instruction:
        'Nyalakan LED Hijau Common-Anode (D2: menyala saat LOW), matikan LED Merah Common-Cathode (D3: menyala saat HIGH), aktifkan Enable Driver (D4: Aktif-HIGH), dan tahan Reset (D5: Aktif-LOW, jangan di-reset).',
      pins: [
        { pin: 'D2', label: 'LED Hijau (Common-Anode)', activeType: 'LOW', required: 0 },
        { pin: 'D3', label: 'LED Merah [MATIKAN] (Common-Cathode)', activeType: 'HIGH', required: 0 },
        { pin: 'D4', label: 'Driver EN (Aktif-HIGH)', activeType: 'HIGH', required: 1 },
        { pin: 'D5', label: 'Pin /RESET [JANGAN RESET] (Aktif-LOW)', activeType: 'LOW', required: 1 },
      ],
      explanation:
        'LED Common-Anode menyala saat katoda diberi LOW (0). Pin /RESET Aktif-LOW harus diberi HIGH (1) agar MCU tidak me-restart.',
    },
    {
      type: '4',
      scenarioTitle: 'Konfigurasi Mode Multiplexer 4-Bit',
      instruction:
        'Set bit alamat biner 1010 (MSB ke LSB pada D2..D5) untuk memilih saluran sensor suhu inti reaktor.',
      pins: [
        { pin: 'D2', label: 'ADDR Bit-3 (MSB = 1)', activeType: 'HIGH', required: 1 },
        { pin: 'D3', label: 'ADDR Bit-2 (= 0)', activeType: 'HIGH', required: 0 },
        { pin: 'D4', label: 'ADDR Bit-1 (= 1)', activeType: 'HIGH', required: 1 },
        { pin: 'D5', label: 'ADDR Bit-0 (LSB = 0)', activeType: 'HIGH', required: 0 },
      ],
      explanation:
        'Kode biner 1010 (desimal 10) diterjemahkan langsung ke pin D2=HIGH, D3=LOW, D4=HIGH, D5=LOW.',
    },
  ];
  return scenarios[Math.floor(Math.random() * scenarios.length)];
}

// MODUL 5: Penyearah & Polaritas Dioda/Elco
export function generatePolarityQuestion(): PolarityQuestion {
  const sourceTopPositive = Math.random() > 0.4;
  const correctDiodeDir: 0 | 1 = sourceTopPositive ? 0 : 1;
  const correctElcoDir: 0 | 1 = sourceTopPositive ? 0 : 1;

  let initialDiodeDir: 0 | 1 = Math.random() > 0.5 ? 0 : 1;
  let initialElcoDir: 0 | 1 = Math.random() > 0.5 ? 0 : 1;
  if (initialDiodeDir === correctDiodeDir && initialElcoDir === correctElcoDir) {
    if (Math.random() > 0.5) initialDiodeDir = correctDiodeDir === 0 ? 1 : 0;
    else initialElcoDir = correctElcoDir === 0 ? 1 : 0;
  }

  return {
    type: '5',
    scenarioTitle: sourceTopPositive
      ? 'Proteksi Polaritas & Filter DC (+ Atas)'
      : 'Rangkaian Polaritas Terbalik (+ Bawah)',
    description: sourceTopPositive
      ? 'Sumber DC memiliki terminal (+) di rel atas. Pastikan Dioda forward-bias dari (+) menuju beban dan kutub (+) Elco di rel atas.'
      : 'Sumber DC terpasang dengan kutub (+) di rel bawah dan (−) di rel atas. Sesuaikan arah Dioda dan pastikan kutub (+) Elco menghadap rel bawah.',
    sourceTopPositive,
    correctDiodeDir,
    correctElcoDir,
    initialDiodeDir,
    initialElcoDir,
    diodeExplanation: sourceTopPositive
      ? 'Dioda reverse-bias! Pita perak (Katoda) harus menghadap ke kanan agar arus dari rel (+) atas mengalir ke beban.'
      : 'Dioda memblokir jalur balik! Anoda harus menghadap kanan agar arus bersirkulasi dari rel (+) bawah.',
    elcoExplanation: sourceTopPositive
      ? 'Polaritas Elco terbalik! Kaki (+) Elco wajib terhubung ke rel (+) atas.'
      : 'Polaritas Elco terbalik! Pada rangkaian ini rel (+) di bawah, sehingga (+) Elco wajib menghadap ke bawah.',
  };
}

// MODUL 6: Perakitan PCB & Soldering
export function generatePcbQuestion(): PcbSolderQuestion {
  const layouts: PcbSolderQuestion[] = [
    {
      type: '6',
      boardTitle: 'PCB Regulator Daya 5V Linear',
      instruction:
        'Pasang ketiga komponen ke footprint silkscreen PCB yang tepat (R1 = Resistor, D1 = Dioda Proteksi, C1 = Kapasitor Filter), lalu lakukan penyolderan.',
      slots: [
        { slotId: 'S1', silkscreen: 'R1 (1kΩ)', expectedComponent: 'RESISTOR' },
        { slotId: 'S2', silkscreen: 'D1 (1N4007)', expectedComponent: 'DIODE' },
        { slotId: 'S3', silkscreen: 'C1 (100µF)', expectedComponent: 'CAPACITOR' },
      ],
      explanation:
        'Urutan silkscreen PCB: R (Resistor), D (Dioda), dan C (Kapasitor) harus sesuai footprint agar jalur tembaga tidak korsleting.',
    },
    {
      type: '6',
      boardTitle: 'PCB Pembangkit Pulsa Timer NE555',
      instruction:
        'Lengkapi papan PCB osilator: pasang IC Timer (U1), Resistor Pull-Up (R2), dan Kapasitor Pewaktu (C2), lalu solder seluruh kaki komponen.',
      slots: [
        { slotId: 'S1', silkscreen: 'U1 (NE555)', expectedComponent: 'IC_TIMER' },
        { slotId: 'S2', silkscreen: 'R2 (10kΩ)', expectedComponent: 'RESISTOR' },
        { slotId: 'S3', silkscreen: 'C2 (10µF)', expectedComponent: 'CAPACITOR' },
      ],
      explanation:
        'Label silkscreen U menandakan IC (Integrated Circuit), R untuk Resistor, dan C untuk Kapasitor.',
    },
  ];
  return layouts[Math.floor(Math.random() * layouts.length)];
}

// MODUL 7: Osiloskop & Gelombang Sinyal AC
export function generateOscilloscopeQuestion(): OscilloscopeQuestion {
  const presets = [
    { vPeak: 10, voltPerDiv: 5, freqHz: 50, msPerDiv: 5 }, // 2 div high, 4 div period (20ms => 50Hz)
    { vPeak: 6, voltPerDiv: 2, freqHz: 100, msPerDiv: 2.5 }, // 3 div high, 4 div period (10ms => 100Hz)
    { vPeak: 12, voltPerDiv: 4, freqHz: 250, msPerDiv: 1 }, // 3 div high, 4 div period (4ms => 250Hz)
    { vPeak: 4, voltPerDiv: 2, freqHz: 500, msPerDiv: 0.5 }, // 2 div high, 4 div period (2ms => 500Hz)
    { vPeak: 15, voltPerDiv: 5, freqHz: 200, msPerDiv: 1.25 }, // 3 div high, 4 div period (5ms => 200Hz)
  ];
  const p = presets[Math.floor(Math.random() * presets.length)];
  const correctOption = `Vpeak = ${p.vPeak} V · f = ${p.freqHz} Hz`;

  const distractors = new Set<string>([correctOption]);
  const cands = [
    `Vpeak = ${p.vPeak * 2} V · f = ${p.freqHz} Hz`,
    `Vpeak = ${p.vPeak} V · f = ${p.freqHz * 2} Hz`,
    `Vpeak = ${Math.max(2, p.vPeak / 2)} V · f = ${Math.round(p.freqHz / 2)} Hz`,
    `Vpeak = ${p.voltPerDiv} V · f = ${p.freqHz} Hz`,
  ];
  for (const c of cands) {
    if (distractors.size < 4) distractors.add(c);
  }

  const periodMs = 1000 / p.freqHz;
  const vDivs = p.vPeak / p.voltPerDiv;
  const tDivs = periodMs / p.msPerDiv;

  return {
    type: '7',
    vPeak: p.vPeak,
    freqHz: p.freqHz,
    voltPerDiv: p.voltPerDiv,
    msPerDiv: p.msPerDiv,
    promptText: `Amati layar Osiloskop (skala ${p.voltPerDiv} V/div vertikal, ${p.msPerDiv} ms/div horizontal). Tentukan Tegangan Puncak (Vpeak) dan Frekuensi (f = 1/T) gelombang sinusoidal tersebut.`,
    correctOption,
    options: Array.from(distractors).sort(() => Math.random() - 0.5),
    explanation: `Tinggi puncak = ${vDivs} kotak × ${p.voltPerDiv} V/div = ${p.vPeak} V. Satu periode penuh = ${tDivs} kotak × ${p.msPerDiv} ms/div = ${periodMs} ms (${periodMs / 1000} s), sehingga f = 1/T = ${p.freqHz} Hz.`,
  };
}

// MODUL 8: Multimeter & Hukum Ohm
const OHM_PRESETS = [
  { v: 5, r: 100, iMa: 50 },
  { v: 5, r: 250, iMa: 20 },
  { v: 9, r: 180, iMa: 50 },
  { v: 9, r: 450, iMa: 20 },
  { v: 12, r: 60, iMa: 200 },
  { v: 12, r: 120, iMa: 100 },
  { v: 12, r: 240, iMa: 50 },
  { v: 24, r: 120, iMa: 200 },
  { v: 24, r: 240, iMa: 100 },
  { v: 24, r: 480, iMa: 50 },
];

export function generateOhmQuestion(): OhmQuestion {
  const preset = OHM_PRESETS[Math.floor(Math.random() * OHM_PRESETS.length)];
  const askVoltage = Math.random() < 0.25;
  const formatMa = (ma: number) =>
    ma >= 1000 ? `${ma / 1000} A` : `${ma} mA (${(ma / 1000).toFixed(2)} A)`;

  if (!askVoltage) {
    const correctOption = formatMa(preset.iMa);
    const distractorVals = new Set<number>([preset.iMa]);
    const candidates = [
      preset.iMa * 2,
      Math.max(5, Math.round(preset.iMa / 2)),
      preset.iMa + 25,
      Math.round((preset.r / preset.v) * 10),
    ];
    for (const c of candidates) {
      if (distractorVals.size < 4 && c > 0 && c !== preset.iMa) distractorVals.add(c);
    }
    while (distractorVals.size < 4) {
      distractorVals.add(10 + Math.floor(Math.random() * 20) * 10);
    }

    return {
      type: '8',
      voltage: preset.v,
      resistance: preset.r,
      targetMetric: 'CURRENT',
      requiredMode: 'DC_A',
      promptText: `Sumber DC ${preset.v}V dihubungkan seri dengan beban resistor ${preset.r} Ω. Putar selektor multimeter untuk mengukur ARUS (I), lalu pilih hasil Hukum Ohm yang benar.`,
      correctOption,
      options: Array.from(distractorVals)
        .map(formatMa)
        .sort(() => Math.random() - 0.5),
      explanation: `Gunakan mode Amperemeter (DC A) secara seri. I = V / R = ${preset.v}V / ${preset.r}Ω = ${preset.iMa} mA.`,
    };
  }

  const correctOption = `${preset.v}.0 V DC`;
  const altVoltages = [5, 9, 12, 24, 15, 3.3].filter((v) => v !== preset.v).slice(0, 3);
  return {
    type: '8',
    voltage: preset.v,
    resistance: preset.r,
    targetMetric: 'VOLTAGE',
    requiredMode: 'DC_V',
    promptText: `Probe multimeter dihubungkan paralel pada beban resistor ${preset.r} Ω yang tersambung ke sumber ${preset.v}V DC. Putar selektor untuk mengukur TEGANGAN (V) dan pilih pembacaan yang benar.`,
    correctOption,
    options: [correctOption, ...altVoltages.map((v) => `${v}.0 V DC`)].sort(
      () => Math.random() - 0.5
    ),
    explanation: `Gunakan mode Voltmeter (DC V) secara paralel pada beban. Tegangan terukur sebesar ${preset.v}.0 V DC.`,
  };
}

export function generateQuestionForStation(stationId: StationId): ModuleQuestion {
  switch (stationId) {
    case '1':
      return generateResistorQuestion();
    case '2':
      return generateCapacitorQuestion();
    case '3':
      return generateLogicQuestion();
    case '4':
      return generateMcuQuestion();
    case '5':
      return generatePolarityQuestion();
    case '6':
      return generatePcbQuestion();
    case '7':
      return generateOscilloscopeQuestion();
    case '8':
      return generateOhmQuestion();
  }
}
