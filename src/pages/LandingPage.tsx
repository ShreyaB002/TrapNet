import {
  ArrowRight,
  Box,
  Building2,
  Cpu,
  Eye,
  Landmark,
  Lock,
  Radio,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { useState } from 'react';
import { DeceptionScene3D } from '../components/DeceptionScene3D.tsx';
import { TrapNetLogo } from '../components/TrapNetBrand.tsx';

interface LandingPageProps {
  onLaunchConsole: () => void;
  onOpenDecoyPortal: () => void;
}

export function LandingPage({ onLaunchConsole, onOpenDecoyPortal }: LandingPageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [show3DModel, setShow3DModel] = useState(false);

  return (
    <div className="min-h-screen bg-[#F7F6F1] text-[#17213D]">
      {/* Floating Navigation Bar — Clean 3-Zone Top Bar Contract */}
      <div className="sticky top-0 z-40 px-4 sm:px-8 pt-4">
        <header className="max-w-[1260px] mx-auto bg-white/95 backdrop-blur-md border border-[#E3E0D6] rounded-2xl shadow-[0_10px_30px_rgba(23,33,61,0.06)] px-6 py-3.5 flex items-center justify-between gap-8">
          <a href="#home" className="whitespace-nowrap shrink-0">
            <TrapNetLogo size="sm" compact />
          </a>

          <nav className="hidden md:flex items-center gap-8 text-[15px] font-medium text-[#475066]">
            <a
              href="#home"
              className="hover:text-[#4338CA] transition-colors whitespace-nowrap shrink-0"
            >
              Home
            </a>
            <a
              href="#how-it-works"
              className="hover:text-[#4338CA] transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#technology"
              className="hover:text-[#4338CA] transition-colors whitespace-nowrap shrink-0"
            >
              Technology
            </a>
            <a
              href="#use-cases"
              className="hover:text-[#4338CA] transition-colors whitespace-nowrap shrink-0"
            >
              Use Cases
            </a>
          </nav>

          <button
            type="button"
            onClick={onLaunchConsole}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#4338CA] to-[#7357ED] hover:opacity-95 rounded-xl transition-opacity whitespace-nowrap shrink-0 cursor-pointer shadow-[0_6px_16px_rgba(67,56,202,0.22)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA]"
          >
            Launch Console
          </button>
        </header>
      </div>

      {/* Hero Section */}
      <section
        id="home"
        className="relative overflow-hidden"
        style={{
          background:
            'radial-gradient(circle at 82% 24%, rgba(22, 184, 212, 0.14), transparent 46%), radial-gradient(circle at 18% 18%, rgba(115, 87, 237, 0.14), transparent 48%), #F7F6F1',
        }}
      >
        <div className="max-w-[1260px] mx-auto px-6 sm:px-8 pt-14 pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-6 animate-view-enter">
              <p className="text-[15px] font-bold text-[#4338CA]">
                Deception-Driven Threat Detection Platform
              </p>
              <h1 className="font-display text-[38px] sm:text-[48px] leading-[1.09] font-extrabold tracking-tight text-[#17213D] [text-wrap:balance]">
                Don&apos;t Just Detect Threats. Understand Their Behaviour.
              </h1>
              <p className="text-[17px] leading-[1.65] text-[#475066] max-w-xl">
                Turning suspicious digital interactions into actionable security intelligence. TrapNet deploys isolated decoys to capture attacker behaviour, correlate sessions, and produce transparent risk scores.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-2 px-6 py-3.5 text-[15px] font-semibold text-white bg-gradient-to-r from-[#4338CA] to-[#7357ED] hover:opacity-95 rounded-xl transition-opacity whitespace-nowrap shrink-0 shadow-[0_10px_24px_rgba(67,56,202,0.24)]"
                >
                  <span>Explore TrapNet</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={onLaunchConsole}
                  className="inline-flex items-center gap-2 px-6 py-3.5 text-[15px] font-semibold text-[#17213D] bg-white hover:bg-[#EDF5FF] border border-[#D8D4C8] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Launch SOC Console
                </button>
              </div>
              <p className="text-[13px] text-[#6C7489] pt-1">
                Works alongside firewalls, SIEM, and EDR to illuminate behaviour inside air-gapped decoys.
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="bg-white border border-[#DCD4FF] rounded-3xl p-4 shadow-[0_20px_50px_rgba(23,33,61,0.09)]">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/hero_deception_architecture_1796136651070.jpg"
                    alt="Isometric architecture showing protected real infrastructure separated from isolated decoy server rooms feeding a central SOC console"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full aspect-[16/9] object-cover rounded-2xl bg-[#EDF5FF]"
                  />
                ) : (
                  <div className="w-full aspect-[16/9] rounded-2xl bg-gradient-to-br from-[#F0EDFF] to-[#EDF5FF] flex flex-col items-center justify-center p-8 text-center">
                    <ShieldCheck className="w-12 h-12 text-[#4338CA] mb-3" />
                    <p className="font-display text-lg font-bold text-[#17213D]">
                      Isolated Deception Architecture
                    </p>
                    <p className="text-sm text-[#475066] max-w-sm mt-1">
                      Controlled decoys capture suspicious sessions without exposing real production data.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* The Physical Analogy & Core Philosophy */}
      <section className="bg-gradient-to-b from-[#F0EDFF]/75 to-[#EDF5FF]/70 border-y border-[#E3E0D6] py-20">
        <div className="max-w-[1260px] mx-auto px-6 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-5">
              <p className="text-sm font-bold text-[#4338CA]">
                Why Deception Complements Perimeter Security
              </p>
              <h2 className="font-display text-[30px] sm:text-[36px] leading-[1.18] font-bold text-[#17213D] [text-wrap:balance]">
                See What Traditional Security Systems Might Miss.
              </h2>
              <blockquote className="bg-white border border-[#DCD4FF] rounded-3xl p-7 text-[16px] leading-[1.75] text-[#17213D] shadow-[0_8px_24px_rgba(23,33,61,0.04)]">
                &ldquo;Imagine a building with real rooms protected by guards and CCTV. Now imagine creating a monitored fake room that attracts suspicious visitors. The room contains no real confidential information, but every interaction is recorded. TrapNet applies this concept to digital systems.&rdquo;
              </blockquote>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="trapnet-card rounded-2xl p-6">
                <h3 className="font-display text-[19px] font-bold text-[#17213D]">
                  Real Production Systems
                </h3>
                <p className="text-[15px] text-[#475066] mt-2 leading-relaxed">
                  Protected by firewalls, IDS/IPS, EDR, and SIEM. Alerts are often fragmented across endpoints and logs, making attacker sequences difficult to reconstruct.
                </p>
              </div>
              <div className="bg-gradient-to-br from-[#4338CA] to-[#7357ED] text-white rounded-2xl p-6 shadow-[0_12px_30px_rgba(67,56,202,0.22)]">
                <h3 className="font-display text-[19px] font-bold">
                  TrapNet Controlled Decoy Layer
                </h3>
                <p className="text-[15px] text-[#F0EDFF] mt-2 leading-relaxed">
                  Isolated SSH, Telnet, Web Portal, and SCADA decoys contain zero confidential data—every probe is correlated into an explainable session timeline.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works — 4 Connected Steps */}
      <section id="how-it-works" className="max-w-[1260px] mx-auto px-6 sm:px-8 py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-sm font-bold text-[#4338CA]">How It Works</p>
          <h2 className="font-display text-[30px] sm:text-[36px] font-bold text-[#17213D] mt-2 [text-wrap:balance]">
            From Raw Decoy Telemetry to Explainable Intelligence
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              step: '01',
              title: 'Deploy Decoys',
              desc: 'Create isolated SSH, Telnet, Web, and SCADA decoy services.',
              tint: 'bg-[#F0EDFF] text-[#4338CA]',
            },
            {
              step: '02',
              title: 'Capture Activity',
              desc: 'Record suspicious interactions and full command telemetry.',
              tint: 'bg-[#EDF5FF] text-[#16B8D4]',
            },
            {
              step: '03',
              title: 'Analyse Behaviour',
              desc: 'Correlate sessions and calculate transparent 5-factor risk scores.',
              tint: 'bg-[#CFF2DF]/70 text-[#1D6B4A]',
            },
            {
              step: '04',
              title: 'Investigate Threats',
              desc: 'Present prioritised timelines and MITRE evidence to analysts.',
              tint: 'bg-[#FFB66D]/35 text-[#9A4B0E]',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="trapnet-card trapnet-card-interactive rounded-2xl p-6 flex flex-col justify-between"
            >
              <div>
                <div
                  className={`inline-flex items-center justify-center w-11 h-11 rounded-xl font-mono text-sm font-bold ${item.tint}`}
                >
                  {item.step}
                </div>
                <h3 className="font-display text-[20px] font-bold text-[#17213D] mt-5">
                  {item.step} – {item.title}
                </h3>
                <p className="text-[15px] text-[#475066] mt-2 leading-relaxed">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Technology & Sensors */}
      <section
        id="technology"
        className="bg-gradient-to-b from-[#EDF5FF]/65 to-[#F0EDFF]/65 border-y border-[#E3E0D6] py-20"
      >
        <div className="max-w-[1260px] mx-auto px-6 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="text-sm font-bold text-[#4338CA]">Technology Stack</p>
              <h2 className="font-display text-[30px] sm:text-[36px] font-bold text-[#17213D] mt-2">
                Containerized Sensors &amp; Transparent Analysis
              </h2>
              <p className="text-[16px] text-[#475066] mt-2">
                Every risk score is calculated deterministically across five documented factors—never an opaque black box.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setShow3DModel((v) => !v)}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#17213D] bg-white hover:bg-[#F0EDFF] border border-[#D8D4C8] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Box className="w-4 h-4 text-[#4338CA]" aria-hidden="true" />
                <span>{show3DModel ? 'Hide 3D Architecture' : 'Explore 3D Decoy Model'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenDecoyPortal}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#4338CA] bg-white hover:bg-[#EDF5FF] border border-[#DCD4FF] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Eye className="w-4 h-4 text-[#16B8D4]" aria-hidden="true" />
                <span>Test Live Fake Web Portal</span>
              </button>
            </div>
          </div>

          {show3DModel && (
            <div className="mb-10">
              <DeceptionScene3D heightClass="h-[460px] sm:h-[510px]" />
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="trapnet-card trapnet-card-interactive rounded-2xl p-7">
              <div className="w-11 h-11 rounded-xl bg-[#F0EDFF] text-[#4338CA] flex items-center justify-center">
                <Lock className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-[20px] font-bold text-[#17213D] mt-4">
                Cowrie SSH &amp; Telnet
              </h3>
              <p className="text-[15px] text-[#475066] mt-2 leading-relaxed">
                Captures brute-force authentication attempts, interactive shell commands, and external payload fetch attempts in an air-gapped filesystem.
              </p>
            </div>

            <div className="trapnet-card trapnet-card-interactive rounded-2xl p-7">
              <div className="w-11 h-11 rounded-xl bg-[#EDF5FF] text-[#16B8D4] flex items-center justify-center">
                <Eye className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-[20px] font-bold text-[#17213D] mt-4">
                Fake Enterprise Web Portal
              </h3>
              <p className="text-[15px] text-[#475066] mt-2 leading-relaxed">
                Simulates an internal corporate gateway to observe credential spraying, SQL injection probes, and path traversal attempts in real time.
              </p>
            </div>

            <div className="trapnet-card trapnet-card-interactive rounded-2xl p-7">
              <div className="w-11 h-11 rounded-xl bg-[#CFF2DF]/70 text-[#1D6B4A] flex items-center justify-center">
                <Cpu className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-[20px] font-bold text-[#17213D] mt-4">
                Custom SCADA/API Decoy
              </h3>
              <p className="text-[15px] text-[#475066] mt-2 leading-relaxed">
                Monitors unauthorized industrial register reads and actuator command payloads without connecting to any real physical machinery.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Use Cases */}
      <section id="use-cases" className="max-w-[1260px] mx-auto px-6 sm:px-8 py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-sm font-bold text-[#4338CA]">Industry Use Cases</p>
          <h2 className="font-display text-[30px] sm:text-[36px] font-bold text-[#17213D] mt-2">
            Built for High-Consequence Environments
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            {
              icon: Landmark,
              title: 'Banking and Financial Services',
              desc: 'Deploy deceptive internal treasury portals and SSH bastions to detect lateral credential reuse before core payment networks are reached.',
              tint: 'bg-[#F0EDFF] text-[#4338CA]',
            },
            {
              icon: Building2,
              title: 'Government and Public Infrastructure',
              desc: 'Place monitored decoys inside segmented administrative networks to observe reconnaissance behaviour with clear evidence trails.',
              tint: 'bg-[#EDF5FF] text-[#16B8D4]',
            },
            {
              icon: Stethoscope,
              title: 'Healthcare',
              desc: 'Protect electronic health record environments by placing zero-data decoy endpoints that alert analysts to unauthorized network scanning.',
              tint: 'bg-[#CFF2DF]/75 text-[#1D6B4A]',
            },
            {
              icon: Radio,
              title: 'Telecom and Energy',
              desc: 'Use isolated SCADA/Modbus and Telnet decoys to capture industrial protocol probing without risking live operational equipment.',
              tint: 'bg-[#FFB66D]/35 text-[#9A4B0E]',
            },
          ].map((u) => {
            const Icon = u.icon;
            return (
              <div
                key={u.title}
                className="trapnet-card trapnet-card-interactive rounded-2xl p-7 flex items-start gap-5"
              >
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${u.tint}`}
                >
                  <Icon className="w-6 h-6" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-[20px] font-bold text-[#17213D]">{u.title}</h3>
                  <p className="text-[15px] text-[#475066] mt-2 leading-relaxed">{u.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Final CTA */}
      <section className="max-w-[1260px] mx-auto px-6 sm:px-8 pb-20">
        <div
          className="text-white rounded-3xl p-10 sm:p-14 flex flex-col md:flex-row items-start md:items-center justify-between gap-8 shadow-[0_24px_60px_rgba(23,33,61,0.18)]"
          style={{
            background: 'linear-gradient(135deg, #17213D 0%, #312E81 58%, #4338CA 100%)',
          }}
        >
          <div className="max-w-xl">
            <h2 className="font-display text-[28px] sm:text-[36px] font-bold leading-tight [text-wrap:balance]">
              Make Every Suspicious Interaction Count.
            </h2>
            <p className="text-[16px] text-[#DCE6FF] mt-3 leading-relaxed">
              Launch the TrapNet SOC Console to inspect live deception sensors, interact with the 3D threat globe, and review explainable session investigations.
            </p>
          </div>
          <button
            type="button"
            onClick={onLaunchConsole}
            className="inline-flex items-center gap-2 px-7 py-4 text-[15px] font-bold text-[#17213D] bg-white hover:bg-[#EDF5FF] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-md"
          >
            <span>Launch TrapNet Console</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E3E0D6] py-8 px-6 sm:px-8 bg-white">
        <div className="max-w-[1260px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#6C7489]">
          <TrapNetLogo
            size="sm"
            showSubtitle
            subtitleText="Deception-Driven Threat Detection Platform"
          />
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={onOpenDecoyPortal}
              className="hover:text-[#4338CA] font-medium transition-colors cursor-pointer"
            >
              Fake Web Portal Sensor
            </button>
            <button
              type="button"
              onClick={onLaunchConsole}
              className="hover:text-[#4338CA] font-medium transition-colors cursor-pointer"
            >
              SOC Console
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
