import React, { useState } from 'react';
import {
  BookOpen,
  Cpu,
  ExternalLink,
  Gamepad2,
  GraduationCap,
  MapPin,
  Target,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { soundEngine, unlockAudio } from '../audio/soundEngine';

interface PropertiModalProps {
  onClose: () => void;
}

type PropertiTab = 'CP' | 'TP' | 'GUIDE' | 'DEVELOPER';

const DEVELOPER_PHOTO_URL =
  'https://raw.githubusercontent.com/wowlabexperiment-spec/electro-sabotage-assets/main/pengembang.png';

export const PropertiModal: React.FC<PropertiModalProps> = ({ onClose }) => {
  const [activeTab, setActiveTab] = useState<PropertiTab>('CP');
  const [photoError, setPhotoError] = useState(false);

  const tabs: { id: PropertiTab; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    {
      id: 'CP',
      label: 'Capaian Pembelajaran (CP)',
      shortLabel: 'Capaian (CP)',
      icon: <GraduationCap className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'TP',
      label: 'Tujuan Pembelajaran (TP)',
      shortLabel: 'Tujuan (TP)',
      icon: <Target className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'GUIDE',
      label: 'Cara Bermain',
      shortLabel: 'Cara Bermain',
      icon: <Gamepad2 className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'DEVELOPER',
      label: 'Pengembang Game',
      shortLabel: 'Pengembang',
      icon: <User className="h-4 w-4 shrink-0" />,
    },
  ];

  const handleClose = () => {
    unlockAudio();
    soundEngine.playClick(540);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-2.5 sm:p-5 backdrop-blur-sm">
      <div className="flex flex-col w-full max-w-4xl max-h-[92dvh] rounded-xl border-2 border-cyan-500 bg-slate-900/95 shadow-[0_0_40px_rgba(6,182,212,0.22)] overflow-hidden text-slate-100">
        {/* Console Header */}
        <div className="flex items-center justify-between gap-3 border-b border-cyan-500/40 bg-slate-950/80 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-400/50 bg-cyan-500/15 text-cyan-300 shrink-0">
              <BookOpen className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-bold tracking-wider text-cyan-300 truncate">
                PROPERTI &amp; INFORMASI KURIKULUM
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Electro-Sabotage: Crisis in the Reactor · Teknik Elektronika SMK
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="flex items-center gap-1.5 rounded-lg border border-rose-500/60 bg-rose-950/75 hover:bg-rose-900 px-2.5 py-1.5 text-xs font-semibold text-rose-100 transition-colors shrink-0"
            aria-label="Tutup dan kembali ke Lobby"
          >
            <X className="h-4 w-4" />
            <span className="hidden sm:inline">Kembali ke Lobby</span>
          </button>
        </div>

        {/* Body: Left Nav Tabs (Top on mobile) + Right Content */}
        <div className="flex flex-1 min-h-0 flex-col md:flex-row">
          {/* Navigation Tabs */}
          <nav
            aria-label="Navigasi Properti"
            className="flex md:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto border-b md:border-b-0 md:border-r border-cyan-500/30 bg-slate-950/55 p-2.5 sm:p-3 md:w-64 shrink-0"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    unlockAudio();
                    soundEngine.playClick(640);
                    setActiveTab(tab.id);
                  }}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs sm:text-sm font-semibold transition-all whitespace-nowrap md:whitespace-normal shrink-0 ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.2)]'
                      : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <span className={active ? 'text-cyan-300' : 'text-slate-400'}>{tab.icon}</span>
                  <span className="md:hidden">{tab.shortLabel}</span>
                  <span className="hidden md:inline">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Tab Content Area */}
          <div className="flex-1 overflow-y-auto lab-scroll p-4 sm:p-6 space-y-4">
            {activeTab === 'CP' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-cyan-500/40 bg-slate-950/70 p-4">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-400 mb-1">
                    Kurikulum Merdeka · SMK Teknik Elektronika
                  </div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-white">
                    Mata Pelajaran Dasar-Dasar Teknik Elektronika (SMK Fase E &amp; F)
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                    Game edukasi ini dirancang selaras dengan elemen Capaian Pembelajaran (CP) terbaru pada program keahlian Teknik Elektronika agar siswa berlatih analisis teknis secara kolaboratif dalam skenario simulasi reaktor laboratorium.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-lg border border-slate-700/80 bg-slate-800/45 p-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 text-cyan-300 font-semibold text-xs sm:text-sm">
                      <Wrench className="h-4 w-4 shrink-0" />
                      <span>Alat Ukur Listrik &amp; Elektronika</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Penerapan alat ukur listrik dan elektronika seperti multimeter serta pembacaan sinyal gelombang AC pada osiloskop secara akurat dan aman.
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-700/80 bg-slate-800/45 p-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-300 font-semibold text-xs sm:text-sm">
                      <Cpu className="h-4 w-4 shrink-0" />
                      <span>Komponen Pasif &amp; Aktif</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Identifikasi, pembacaan nilai, penentuan polaritas, dan pengujian komponen pasif (resistor, kapasitor) maupun aktif (dioda penyearah).
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-700/80 bg-slate-800/45 p-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 text-amber-300 font-semibold text-xs sm:text-sm">
                      <BookOpen className="h-4 w-4 shrink-0" />
                      <span>Perakitan Rangkaian (PCB)</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Perencanaan tata letak komponen, pembacaan jalur tembaga, serta teknik perakitan dan penyolderan rangkaian elektronika pada PCB.
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-700/80 bg-slate-800/45 p-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 text-fuchsia-300 font-semibold text-xs sm:text-sm">
                      <Target className="h-4 w-4 shrink-0" />
                      <span>Kendali Digital &amp; Mikrokontroler</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Analisis gerbang logika digital serta pemetaan pin I/O dan logika HIGH/LOW pada pemrograman sistem kendali berbasis mikrokontroler.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'TP' && (
              <div className="space-y-3.5">
                <div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-cyan-300">
                    Tujuan Pembelajaran (TP) · Pemetaan 8 Ruang Laboratorium
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                    Setiap modul di 8 ruangan laboratorium mewakili kompetensi teknis yang harus dikuasai siswa.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="rounded-xl border border-cyan-500/35 bg-slate-950/65 p-3.5">
                    <div className="text-xs font-bold text-cyan-300 mb-1">
                      Ruang 1 &amp; 2 — Komponen Pasif
                    </div>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      Siswa mampu membaca kode warna resistor 4 gelang dan menghitung nilai rangkaian kapasitor secara tepat.
                    </p>
                  </div>

                  <div className="rounded-xl border border-emerald-500/35 bg-slate-950/65 p-3.5">
                    <div className="text-xs font-bold text-emerald-300 mb-1">
                      Ruang 3 &amp; 4 — Elektronika Digital
                    </div>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      Siswa mampu menganalisis tabel kebenaran gerbang logika (<code className="text-emerald-300 font-mono">AND</code>, <code className="text-emerald-300 font-mono">OR</code>, <code className="text-emerald-300 font-mono">NAND</code>, <code className="text-emerald-300 font-mono">XOR</code>) dan pemetaan pin I/O mikrokontroler.
                    </p>
                  </div>

                  <div className="rounded-xl border border-amber-500/35 bg-slate-950/65 p-3.5">
                    <div className="text-xs font-bold text-amber-300 mb-1">
                      Ruang 5 &amp; 6 — Rangkaian &amp; PCB
                    </div>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      Siswa mampu menentukan polaritas komponen aktif/pasif (dioda &amp; elco) dan tata letak komponen pada PCB.
                    </p>
                  </div>

                  <div className="rounded-xl border border-sky-500/35 bg-slate-950/65 p-3.5">
                    <div className="text-xs font-bold text-sky-300 mb-1">
                      Ruang 7 &amp; 8 — Alat Ukur
                    </div>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      Siswa mampu membaca gelombang sinyal pada osiloskop serta mengukur arus/tegangan menggunakan multimeter berdasarkan Hukum Ohm.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'GUIDE' && (
              <div className="space-y-3.5">
                <div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-cyan-300">
                    Cara Bermain · Panduan Siswa &amp; Guru
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                    Ikuti langkah-langkah berikut untuk melaksanakan sesi praktikum multiplayer maupun latihan solo.
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="rounded-xl border border-slate-700/90 bg-slate-950/65 p-4 space-y-1.5">
                    <h4 className="text-xs sm:text-sm font-bold text-cyan-300">
                      1. Persiapan Lobby
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      Isi Nama &amp; No. Absen siswa, pilih warna seragam Mini Teknisi, lalu pilih <strong>Buat Room (Host)</strong> untuk guru/ketua kelompok, <strong>Gabung Room (Join)</strong> dengan 4 kode huruf untuk anggota kelas, atau <strong>Uji Coba Solo</strong> untuk berlatih bersama 4 bot AI.
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-700/90 bg-slate-950/65 p-4 space-y-1.5">
                    <h4 className="text-xs sm:text-sm font-bold text-emerald-300">
                      2. Peran Pemain
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      <strong>Teknisi</strong> bertugas berkeliling 8 ruangan memperbaiki modul yang rusak (mendekat lalu tekan <strong>[E]</strong> atau tombol <strong>Perbaiki</strong>) hingga <em>Stability Bar</em> mencapai 100%. <strong>Saboteur</strong> bertugas menyabotase modul secara diam-diam (<strong>[Q]</strong>) tanpa ketahuan serta dapat menculik teknisi (<strong>[F]</strong>) saat sabotase aktif.
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-700/90 bg-slate-950/65 p-4 space-y-1.5">
                    <h4 className="text-xs sm:text-sm font-bold text-amber-300">
                      3. Rapat Darurat &amp; Evaluasi
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      Tekan konsol tengah <strong>Emergency Shutdown</strong> untuk diskusi dan voting jika mencurigai Saboteur. Di akhir permainan, guru dapat menekan tombol <strong>&ldquo;Unduh Rekap Nilai (.CSV)&rdquo;</strong> untuk penilaian kelas.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'DEVELOPER' && (
              <div className="space-y-4">
                <div className="rounded-2xl border-2 border-amber-400/75 bg-gradient-to-br from-slate-950 via-slate-900 to-cyan-950/40 p-4 sm:p-6 shadow-[0_0_25px_rgba(251,191,36,0.18)]">
                  <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
                    {/* Profile Photo */}
                    <div className="shrink-0">
                      {!photoError ? (
                        <img
                          src={DEVELOPER_PHOTO_URL}
                          alt="Irham Halik, S.Pd., M.Pd."
                          onError={() => setPhotoError(true)}
                          className="w-32 h-40 object-cover object-top rounded-xl border-2 border-amber-400 shadow-lg bg-slate-800"
                        />
                      ) : (
                        <div className="flex w-32 h-40 items-center justify-center rounded-xl border-2 border-amber-400 bg-slate-800 text-amber-300 shadow-lg">
                          <User className="h-14 w-14" />
                        </div>
                      )}
                    </div>

                    {/* Developer Details */}
                    <div className="flex-1 text-center sm:text-left space-y-2.5">
                      <div>
                        <span className="inline-block rounded-md border border-amber-400/50 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300 mb-1.5">
                          Pengembang Game Edukasi
                        </span>
                        <h3 className="font-display text-lg sm:text-xl font-bold text-white">
                          Irham Halik, S.Pd., M.Pd.
                        </h3>
                        <p className="text-xs sm:text-sm font-medium text-cyan-300">
                          Guru &amp; Pengembang Media Pembelajaran
                        </p>
                      </div>

                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-1.5 text-xs text-slate-200">
                        <MapPin className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                        <span>
                          <strong>SMKN 2 Barru</strong> (Kab. Barru, Sulawesi Selatan)
                        </span>
                      </div>

                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        Berkomitmen mengembangkan media pembelajaran digital yang inovatif, interaktif, dan kolaboratif untuk memajukan pendidikan kejuruan (SMK) di bidang Teknik Elektronika.
                      </p>

                      <div className="pt-1">
                        <a
                          href="https://irhamhalik.com"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-lg border border-cyan-400/70 bg-cyan-500/15 hover:bg-cyan-500/25 px-3.5 py-2 text-xs sm:text-sm font-semibold text-cyan-200 transition-colors"
                        >
                          <span>Portofolio: https://irhamhalik.com</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Console Footer */}
        <div className="flex items-center justify-end border-t border-slate-800 bg-slate-950/80 px-4 py-2.5 sm:px-5">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg border border-cyan-400/70 bg-cyan-500/20 hover:bg-cyan-500/30 px-4 py-1.5 text-xs sm:text-sm font-semibold text-cyan-200 transition-colors"
          >
            Kembali ke Lobby
          </button>
        </div>
      </div>
    </div>
  );
};
