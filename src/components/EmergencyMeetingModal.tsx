import React, { useEffect, useRef, useState } from 'react';
import { AlertOctagon, Check, Send, SkipForward, Users } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  EmergencyMeetingState,
  PlayerState,
  UNIFORM_COLORS,
} from '../game/types';

interface EmergencyMeetingModalProps {
  meeting: EmergencyMeetingState;
  players: Record<string, PlayerState>;
  localPlayerId: string;
  onVote: (targetId: string) => void;
  onSendChat: (text: string) => void;
}

export const EmergencyMeetingModal: React.FC<EmergencyMeetingModalProps> = ({
  meeting,
  players,
  localPlayerId,
  onVote,
  onSendChat,
}) => {
  const [chatText, setChatText] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const localPlayer = players[localPlayerId];
  const myVote = meeting.votes[localPlayerId];
  const canAct = Boolean(localPlayer && !localPlayer.ejected && !localPlayer.kidnapped && !meeting.resolved);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [meeting.chat.length]);

  const allPlayers = Object.values(players);

  // Count votes per candidate
  const voteMap: Record<string, string[]> = {};
  Object.entries(meeting.votes).forEach(([voterId, targetId]) => {
    if (!voteMap[targetId]) voteMap[targetId] = [];
    voteMap[targetId].push(voterId);
  });

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim() || !canAct) return;
    soundEngine.playClick(640);
    onSendChat(chatText);
    setChatText('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 sm:p-6">
      <div className="flex w-full max-w-4xl max-h-[92vh] flex-col overflow-hidden rounded-xl border border-rose-500/50 bg-[#0d1526] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-rose-950/35 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-500/20 border border-rose-500/50 text-rose-400">
              <AlertOctagon className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-100">
                Rapat Darurat — Emergency Shutdown
              </h2>
              <p className="text-xs text-slate-300">
                Dipanggil oleh <span className="font-semibold text-rose-300">{meeting.callerName}</span> · Diskusikan & keluarkan Saboteur
              </p>
            </div>
          </div>
          <div className="rounded-lg border border-rose-500/40 bg-slate-950/80 px-4 py-1.5 text-center">
            <div className="text-[10px] text-slate-400">
              {meeting.resolved ? 'Melanjutkan dalam' : 'Waktu Voting'}
            </div>
            <div className="font-mono-tabular text-xl font-bold text-rose-400">
              {Math.max(0, Math.ceil(meeting.timeRemaining))}d
            </div>
          </div>
        </div>

        {/* Result Verdict Banner */}
        {meeting.resolved && meeting.resultText && (
          <div className="border-b border-amber-500/30 bg-amber-500/15 px-5 py-3 text-center text-sm font-semibold text-amber-200">
            {meeting.resultText}
          </div>
        )}

        {/* Main Split: Suspects Grid + Chat */}
        <div className="grid flex-1 grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Suspect Voting Panel */}
          <div className="lg:col-span-7 overflow-y-auto lab-scroll p-4 sm:p-5 border-b lg:border-b-0 lg:border-r border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="flex items-center gap-1.5 font-medium text-slate-300">
                <Users className="h-3.5 w-3.5 text-cyan-400" />
                Daftar Siswa Teknisi
              </span>
              <span>
                {Object.keys(meeting.votes).length} / {allPlayers.filter((p) => !p.ejected && !p.kidnapped).length} suara masuk
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {allPlayers.map((p) => {
                const palette = UNIFORM_COLORS.find((c) => c.id === p.colorId) || UNIFORM_COLORS[0];
                const isSelected = myVote === p.id;
                const votesForThis = voteMap[p.id] || [];
                const showVotes = Boolean(myVote) || meeting.resolved;

                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={!canAct || p.ejected || p.kidnapped || Boolean(myVote)}
                    onClick={() => {
                      soundEngine.playClick(680);
                      onVote(p.id);
                    }}
                    className={`flex flex-col justify-between rounded-lg border p-3 text-left transition-colors ${
                      p.ejected
                        ? 'border-slate-800 bg-slate-900/40 opacity-50'
                        : p.kidnapped
                        ? 'border-fuchsia-500/40 bg-purple-950/40 opacity-75'
                        : isSelected
                        ? 'border-rose-400 bg-rose-500/20'
                        : 'border-slate-700 bg-slate-900/80 hover:border-slate-500 hover:bg-slate-800/80 disabled:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-5 w-5 rounded-md border border-slate-950 shrink-0"
                          style={{ backgroundColor: palette.helmet }}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-100 truncate">
                            {p.name} {p.id === localPlayerId && '(Anda)'}
                          </div>
                          <div className={`text-[11px] ${p.kidnapped && !p.ejected ? 'text-fuchsia-300 font-medium' : 'text-slate-400'}`}>
                            {p.ejected ? 'Dikeluarkan' : p.kidnapped ? 'Diculik (Terkunci)' : p.isBot ? 'Bot Lab' : 'Siswa Aktif'}
                          </div>
                        </div>
                      </div>

                      {isSelected && <Check className="h-4 w-4 text-rose-400 shrink-0" />}
                    </div>

                    {showVotes && votesForThis.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1 pt-2 border-t border-slate-800">
                        {votesForThis.map((vid) => {
                          const vp = players[vid];
                          const vColor = UNIFORM_COLORS.find((c) => c.id === vp?.colorId)?.helmet || '#94a3b8';
                          return (
                            <span
                              key={vid}
                              title={vp?.name}
                              className="h-3 w-3 rounded-full border border-slate-950"
                              style={{ backgroundColor: vColor }}
                            />
                          );
                        })}
                        <span className="ml-1 font-mono-tabular text-[11px] text-slate-300">
                          {votesForThis.length} suara
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Skip Vote Button */}
            <div className="pt-2 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={!canAct || Boolean(myVote)}
                onClick={() => {
                  soundEngine.playClick(500);
                  onVote('SKIP');
                }}
                className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-semibold transition-colors ${
                  myVote === 'SKIP'
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-50'
                }`}
              >
                <SkipForward className="h-4 w-4" />
                <span>Lewati (Skip Vote)</span>
              </button>

              {(myVote || meeting.resolved) && (voteMap['SKIP']?.length || 0) > 0 && (
                <span className="font-mono-tabular text-xs text-slate-400">
                  Skip: {voteMap['SKIP'].length} suara
                </span>
              )}
            </div>
          </div>

          {/* Real-time Discussion Chat */}
          <div className="lg:col-span-5 flex flex-col bg-[#080d1a] min-h-[240px] max-h-[380px] lg:max-h-none">
            <div className="border-b border-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-300">
              Kanal Diskusi Tim
            </div>
            <div className="flex-1 overflow-y-auto lab-scroll p-3.5 space-y-2.5">
              {meeting.chat.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-lg px-3 py-2 text-xs ${
                    m.isSystem
                      ? 'border border-rose-500/30 bg-rose-950/30 text-rose-200'
                      : 'bg-slate-900/90 border border-slate-800 text-slate-200'
                  }`}
                >
                  <div className="font-semibold text-[11px] text-cyan-300 mb-0.5">
                    {m.senderName}
                  </div>
                  <div className="leading-relaxed">{m.text}</div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            <form
              onSubmit={handleChatSubmit}
              className="flex items-center gap-2 border-t border-slate-800 p-3"
            >
              <input
                type="text"
                value={chatText}
                disabled={!canAct}
                onChange={(e) => setChatText(e.target.value)}
                placeholder={
                  localPlayer?.ejected
                    ? 'Anda telah dikeluarkan...'
                    : localPlayer?.kidnapped
                    ? 'Anda diculik — terkunci hingga sabotase selesai...'
                    : 'Ketik bukti atau kecurigaan...'
                }
                className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!canAct || !chatText.trim()}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-40 transition-colors"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
