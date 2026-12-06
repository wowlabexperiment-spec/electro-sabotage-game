import React from 'react';
import { Award, Download, RotateCcw, ShieldAlert, Trophy } from 'lucide-react';
import { getTechnicianRank } from '../game/engine';
import { RoomSnapshot, UNIFORM_COLORS } from '../game/types';

interface MissionReportModalProps {
  snapshot: RoomSnapshot;
  isHost: boolean;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}

export const MissionReportModal: React.FC<MissionReportModalProps> = ({
  snapshot,
  isHost,
  onPlayAgain,
  onBackToLobby,
}) => {
  const players = Object.values(snapshot.players).sort((a, b) => b.stats.score - a.stats.score);
  const saboteurs = players.filter((p) => p.role === 'SABOTEUR');
  const techWon = snapshot.winner === 'TECHNICIAN';

  const handleDownloadCsv = () => {
    const headers = [
      'Peringkat',
      'Nama_Siswa',
      'Peran',
      'Modul_Diperbaiki',
      'Kesalahan_Korsleting',
      'Tebak_Saboteur_Tepat',
      'Total_Skor',
      'Predikat_Teknisi',
    ];

    const rows = players.map((p, idx) => [
      idx + 1,
      `"${p.name.replace(/"/g, '""')}"`,
      p.role === 'SABOTEUR' ? 'Saboteur' : 'Teknisi',
      p.stats.repairs,
      p.stats.mistakes,
      p.stats.correctVotes,
      p.stats.score,
      `"${getTechnicianRank(p)}"`,
    ]);

    const csvContent =
      '\uFEFF' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const timestamp = new Date().toISOString().slice(0, 10);
    link.setAttribute('download', `Rekap_Nilai_ElectroSabotage_${snapshot.roomCode}_${timestamp}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 p-3 sm:p-6">
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto lab-scroll rounded-xl border border-slate-700 bg-[#0d1526] shadow-2xl">
        {/* Victory / Defeat Header */}
        <div
          className={`border-b px-6 py-5 ${
            techWon
              ? 'border-emerald-500/30 bg-emerald-950/35'
              : 'border-rose-500/30 bg-rose-950/35'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-xl border ${
                  techWon
                    ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-400'
                    : 'border-rose-500/50 bg-rose-500/20 text-rose-400'
                }`}
              >
                {techWon ? <Trophy className="h-6 w-6" /> : <ShieldAlert className="h-6 w-6" />}
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-100">
                  {techWon ? 'Tim Teknisi Menang!' : 'Saboteur Menang!'}
                </h2>
                <p className="text-sm text-slate-300 mt-0.5">{snapshot.winReason}</p>
              </div>
            </div>

            <div className="rounded-lg border border-slate-700/80 bg-slate-950/75 px-4 py-2 text-right">
              <div className="text-[11px] text-slate-400">Identitas Saboteur</div>
              <div className="text-sm font-bold text-rose-300">
                {saboteurs.map((s) => s.name).join(', ') || '-'}
              </div>
            </div>
          </div>
        </div>

        {/* Leaderboard Table */}
        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-slate-100 flex items-center gap-2">
              <Award className="h-4 w-4 text-amber-400" />
              Laporan Misi & Papan Rekap Skor Siswa
            </h3>
            <div className="text-xs text-slate-400 font-mono-tabular">
              Stabilitas Akhir: {Math.round(snapshot.stability)}% · Ruangan {snapshot.roomCode}
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#080d1a]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/70 text-xs text-slate-400">
                  <th className="py-3 px-4 font-semibold">#</th>
                  <th className="py-3 px-4 font-semibold">Nama Siswa</th>
                  <th className="py-3 px-4 font-semibold">Peran</th>
                  <th className="py-3 px-4 font-semibold text-right">Modul Diperbaiki</th>
                  <th className="py-3 px-4 font-semibold text-right">Korsleting</th>
                  <th className="py-3 px-4 font-semibold text-right">Total Skor</th>
                  <th className="py-3 px-4 font-semibold">Predikat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {players.map((p, idx) => {
                  const palette = UNIFORM_COLORS.find((c) => c.id === p.colorId) || UNIFORM_COLORS[0];
                  const rankTitle = getTechnicianRank(p);
                  return (
                    <tr key={p.id} className="hover:bg-slate-900/40">
                      <td className="py-3 px-4 font-mono-tabular text-slate-400">{idx + 1}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-3.5 w-3.5 rounded-sm shrink-0"
                            style={{ backgroundColor: palette.helmet }}
                          />
                          <span className="font-semibold text-slate-100">{p.name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-xs font-semibold ${
                            p.role === 'SABOTEUR' ? 'text-rose-400' : 'text-cyan-300'
                          }`}
                        >
                          {p.role === 'SABOTEUR' ? 'Saboteur' : 'Teknisi'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-emerald-300 font-semibold">
                        {p.stats.repairs}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-rose-300">
                        {p.stats.mistakes}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-amber-300 font-bold">
                        {p.stats.score}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-200 font-medium">
                        {rankTitle}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Actions Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={onBackToLobby}
              className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Kembali ke Lobi
            </button>

            <div className="flex flex-wrap items-center gap-3">
              {isHost && (
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-4 py-2.5 text-sm font-semibold text-cyan-200 hover:bg-cyan-500/25 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="h-4 w-4" />
                  <span>Unduh Rekap Nilai (.CSV)</span>
                </button>
              )}

              {isHost ? (
                <button
                  type="button"
                  onClick={onPlayAgain}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Main Lagi</span>
                </button>
              ) : (
                <div className="text-xs text-slate-400">
                  Menunggu Host memulai ronde baru...
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-slate-800/80 pt-3 text-center text-[11px] text-slate-400">
            Developer Game: <span className="font-semibold text-cyan-300">Irham Halik, S.Pd, M.Pd</span>
          </div>
        </div>
      </div>
    </div>
  );
};
