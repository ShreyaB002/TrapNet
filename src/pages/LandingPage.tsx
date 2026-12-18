import {
  ArrowRight,
  Box,
  Building2,
  Cpu,
  ExternalLink,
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
  onOpenTrap: (trapId: string) => void;
}

export function LandingPage({ onLaunchConsole, onOpenTrap }: LandingPageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [show3DModel, setShow3DModel] = useState(false);

  return (
    <div className="min-h-screen bg-[#F4EFE6] text-[#1F2430]">
      {/* Floating Navigation Bar — Clean 3-Zone Top Bar Contract */}
      <div className="sticky top-0 z-40 px-4 sm:px-8 pt-4">
        <header className="max-w-[1260px] mx-auto bg-[#FAF7F0]/95 backdrop-blur-md border border-[#DED6C6] rounded-2xl shadow-[0_10px_30px_rgba(31,36,48,0.06)] px-6 py-3.5 flex items-center justify-between gap-8">
          <a href="#home" className="whitespace-nowrap shrink-0">
            <TrapNetLogo size="sm" compact />
          </a>

          <nav className="hidden md:flex items-center gap-8 text-[15px] font-medium text-[#4F5666]">
            <a
              href="#home"
              className="hover:text-[#3E46B3] transition-colors whitespace-nowrap shrink-0"
            >
              Home
            </a>
            <a
              href="#how-it-works"
              className="hover:text-[#3E46B3] transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#technology"
              className="hover:text-[#3E46B3] transition-colors whitespace-nowrap shrink-0"
            >
              Technology
            </a>
            <a
              href="#use-cases"
              className="hover:text-[#3E46B3] transition-colors whitespace-nowrap shrink-0"
            >
              Use Cases
            </a>
          </nav>

          <button
            type="button"
            onClick={onLaunchConsole}
            className="px-5 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-gradient-to-r from-[#3E46B3] to-[#5A54CC] hover:opacity-95 rounded-xl transition-opacity whitespace-nowrap shrink-0 cursor-pointer shadow-[0_6px_16px_rgba(62,70,179,0.2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E46B3]"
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
            'radial-gradient(circle at 82% 24%, rgba(27, 127, 136, 0.11), transparent 46%), radial-gradient(circle at 18% 18%, rgba(90, 84, 204, 0.10), transparent 48%), #F4EFE6',
        }}
      >
        <div className="max-w-[1260px] mx-auto px-6 sm:px-8 pt-14 pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-6 animate-view-enter">
              <p className="text-[15px] font-bold text-[#3E46B3]">
                Deception-Driven Threat Detection Platform
              </p>
              <h1 className="font-display text-[38px] sm:text-[48px] leading-[1.09] font-extrabold tracking-tight text-[#1F2430] [text-wrap:balance]">
                Don&apos;t Just Detect Threats. Understand Their Behaviour.
              </h1>
              <p className="text-[17px] leading-[1.65] text-[#4F5666] max-w-xl">
                Turning suspicious digital interactions into actionable security intelligence. TrapNet deploys isolated decoys with dedicated endpoints to capture real-time attacker behaviour, correlate sessions, and calculate explainable risk scores.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-2 px-6 py-3.5 text-[15px] font-semibold text-[#FAF7F0] bg-gradient-to-r from-[#3E46B3] to-[#5A54CC] hover:opacity-95 rounded-xl transition-opacity whitespace-nowrap shrink-0 shadow-[0_10px_24px_rgba(62,70,179,0.2)]"
                >
                  <span>Explore TrapNet</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={onLaunchConsole}
                  className="inline-flex items-center gap-2 px-6 py-3.5 text-[15px] font-semibold text-[#1F2430] bg-[#FAF7F0] hover:bg-[#EFE9DD] border border-[#D8D0BE] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Launch SOC Console
                </button>
              </div>
              <p className="text-[13px] text-[#767D8D] pt-1">
                Works alongside firewalls, SIEM, and EDR to illuminate behaviour inside air-gapped decoys.
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="bg-[#FAF7F0] border border-[#D4CEF0] rounded-3xl p-4 shadow-[0_20px_50px_rgba(31,36,48,0.08)]">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/hero_deception_architecture_1796136651070.jpg"
                    alt="Isometric architecture showing protected real infrastructure separated from isolated decoy server rooms feeding a central SOC console"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full aspect-[16/9] object-cover rounded-2xl bg-[#EFE9DD]"
                  />
                ) : (
                  <div className="w-full aspect-[16/9] rounded-2xl bg-gradient-to-br from-[#ECEAF7] to-[#E7F1F6] flex flex-col items-center justify-center p-8 text-center">
                    <ShieldCheck className="w-12 h-12 text-[#3E46B3] mb-3" />
                    <p className="font-display text-lg font-bold text-[#1F2430]">
                      Isolated Deception Architecture
                    </p>
                    <p className="text-sm text-[#4F5666] max-w-sm mt-1">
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
      <section className="bg-gradient-to-b from-[#ECEAF7]/75 to-[#E7F1F6]/70 border-y border-[#DED6C6] py-20">
        <div className="max-w-[1260px] mx-auto px-6 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-5">
              <p className="text-sm font-bold text-[#3E46B3]">
                Why Deception Complements Perimeter Security
              </p>
              <h2 className="font-display text-[30px] sm:text-[36px] leading-[1.18] font-bold text-[#1F2430] [text-wrap:balance]">
                See What Traditional Security Systems Might Miss.
              </h2>
              <blockquote className="bg-[#FAF7F0] border border-[#D4CEF0] rounded-3xl p-7 text-[16px] leading-[1.75] text-[#1F2430] shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
                &ldquo;Imagine a building with real rooms protected by guards and CCTV. Now imagine creating a monitored fake room that attracts suspicious visitors. The room contains no real confidential information, but every interaction is recorded. TrapNet applies this concept to digital systems.&rdquo;
              </blockquote>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="trapnet-card rounded-2xl p-6">
                <h3 className="font-display text-[19px] font-bold text-[#1F2430]">
                  Real Production Systems
                </h3>
                <p className="text-[15px] text-[#4F5666] mt-2 leading-relaxed">
                  Protected by firewalls, IDS/IPS, EDR, and SIEM. Alerts are often fragmented across endpoints and logs, making attacker sequences difficult to reconstruct.
                </p>
              </div>
              <div className="bg-gradient-to-br from-[#3E46B3] to-[#5A54CC] text-[#FAF7F0] rounded-2xl p-6 shadow-[0_12px_30px_rgba(62,70,179,0.2)]">
                <h3 className="font-display text-[19px] font-bold">
                  TrapNet Controlled Decoy Layer
                </h3>
                <p className="text-[15px] text-[#ECEAF7] mt-2 leading-relaxed">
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
          <p className="text-sm font-bold text-[#3E46B3]">How It Works</p>
          <h2 className="font-display text-[30px] sm:text-[36px] font-bold text-[#1F2430] mt-2 [text-wrap:balance]">
            From Raw Decoy Telemetry to Explainable Intelligence
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              step: '01',
              title: 'Deploy Decoys',
              desc: 'Create isolated SSH, Telnet, Web, and SCADA decoy services with dedicated links.',
              tint: 'bg-[#ECEAF7] text-[#3E46B3]',
            },
            {
              step: '02',
              title: 'Capture Activity',
              desc: 'Record suspicious interactions and full command telemetry in real time.',
              tint: 'bg-[#E7F1F6] text-[#1B7F88]',
            },
            {
              step: '03',
              title: 'Analyse Behaviour',
              desc: 'Correlate sessions and calculate transparent 5-factor risk scores.',
              tint: 'bg-[#E6F2EC] text-[#1E6B4B]',
            },
            {
              step: '04',
              title: 'Investigate Threats',
              desc: 'Present prioritised timelines and MITRE evidence to analysts.',
              tint: 'bg-[#FBF1E1] text-[#9A5517]',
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
                <h3 className="font-display text-[20px] font-bold text-[#1F2430] mt-5">
                  {item.step} – {item.title}
                </h3>
                <p className="text-[15px] text-[#4F5666] mt-2 leading-relaxed">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Technology & Sensors */}
      <section
        id="technology"
        className="bg-gradient-to-b from-[#E7F1F6]/65 to-[#ECEAF7]/65 border-y border-[#DED6C6] py-20"
      >
        <div className="max-w-[1260px] mx-auto px-6 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="text-sm font-bold text-[#3E46B3]">Technology Stack &amp; Live Traps</p>
              <h2 className="font-display text-[30px] sm:text-[36px] font-bold text-[#1F2430] mt-2">
                Containerized Sensors &amp; Interactive Trap Endpoints
              </h2>
              <p className="text-[16px] text-[#4F5666] mt-2">
                Every risk score is calculated deterministically across five documented factors—open any trap endpoint below to test real-time capture directly.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setShow3DModel((v) => !v)}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#1F2430] bg-[#FAF7F0] hover:bg-[#EFE9DD] border border-[#D8D0BE] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Box className="w-4 h-4 text-[#3E46B3]" aria-hidden="true" />
                <span>{show3DModel ? 'Hide 3D Architecture' : 'Explore 3D Decoy Model'}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenTrap('hp-web-portal')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#3E46B3] bg-[#FAF7F0] hover:bg-[#ECEAF7] border border-[#D4CEF0] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Eye className="w-4 h-4 text-[#1B7F88]" aria-hidden="true" />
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
            <div className="trapnet-card trapnet-card-interactive rounded-2xl p-7 flex flex-col justify-between gap-5">
              <div>
                <div className="w-11 h-11 rounded-xl bg-[#ECEAF7] text-[#3E46B3] flex items-center justify-center">
                  <Lock className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="font-display text-[20px] font-bold text-[#1F2430] mt-4">
                  Cowrie SSH &amp; Telnet
                </h3>
                <p className="text-[15px] text-[#4F5666] mt-2 leading-relaxed">
                  Captures brute-force authentication attempts, interactive shell commands, and external payload fetch attempts in an air-gapped filesystem.
                </p>
              </div>
              <a
                href="/trap/hp-cowrie-ssh"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3E46B3] hover:underline"
              >
                <span>Open SSH Trap (/trap/hp-cowrie-ssh)</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>

            <div className="trapnet-card trapnet-card-interactive rounded-2xl p-7 flex flex-col justify-between gap-5">
              <div>
                <div className="w-11 h-11 rounded-xl bg-[#E7F1F6] text-[#1B7F88] flex items-center justify-center">
                  <Eye className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="font-display text-[20px] font-bold text-[#1F2430] mt-4">
                  Fake Enterprise Web Portal
                </h3>
                <p className="text-[15px] text-[#4F5666] mt-2 leading-relaxed">
                  Simulates an internal corporate gateway to observe credential spraying, SQL injection probes, and path traversal attempts in real time.
                </p>
              </div>
              <a
                href="/trap/hp-web-portal"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1B7F88] hover:underline"
              >
                <span>Open Web Trap (/trap/hp-web-portal)</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>

            <div className="trapnet-card trapnet-card-interactive rounded-2xl p-7 flex flex-col justify-between gap-5">
              <div>
                <div className="w-11 h-11 rounded-xl bg-[#E6F2EC] text-[#1E6B4B] flex items-center justify-center">
                  <Cpu className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="font-display text-[20px] font-bold text-[#1F2430] mt-4">
                  Custom SCADA/API Decoy
                </h3>
                <p className="text-[15px] text-[#4F5666] mt-2 leading-relaxed">
                  Monitors unauthorized industrial register reads and actuator command payloads without connecting to any real physical machinery.
                </p>
              </div>
              <a
                href="/trap/hp-scada-api"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E6B4B] hover:underline"
              >
                <span>Open SCADA Trap (/trap/hp-scada-api)</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Use Cases */}
      <section id="use-cases" className="max-w-[1260px] mx-auto px-6 sm:px-8 py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-sm font-bold text-[#3E46B3]">Industry Use Cases</p>
          <h2 className="font-display text-[30px] sm:text-[36px] font-bold text-[#1F2430] mt-2">
            Built for High-Consequence Environments
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            {
              icon: Landmark,
              title: 'Banking and Financial Services',
              desc: 'Deploy deceptive internal treasury portals and SSH bastions to detect lateral credential reuse before core payment networks are reached.',
              tint: 'bg-[#ECEAF7] text-[#3E46B3]',
            },
            {
              icon: Building2,
              title: 'Government and Public Infrastructure',
              desc: 'Place monitored decoys inside segmented administrative networks to observe reconnaissance behaviour with clear evidence trails.',
              tint: 'bg-[#E7F1F6] text-[#1B7F88]',
            },
            {
              icon: Stethoscope,
              title: 'Healthcare',
              desc: 'Protect electronic health record environments by placing zero-data decoy endpoints that alert analysts to unauthorized network scanning.',
              tint: 'bg-[#E6F2EC] text-[#1E6B4B]',
            },
            {
              icon: Radio,
              title: 'Telecom and Energy',
              desc: 'Use isolated SCADA/Modbus and Telnet decoys to capture industrial protocol probing without risking live operational equipment.',
              tint: 'bg-[#FBF1E1] text-[#9A5517]',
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
                  <h3 className="font-display text-[20px] font-bold text-[#1F2430]">{u.title}</h3>
                  <p className="text-[15px] text-[#4F5666] mt-2 leading-relaxed">{u.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Final CTA */}
      <section className="max-w-[1260px] mx-auto px-6 sm:px-8 pb-20">
        <div
          className="text-[#FAF7F0] rounded-3xl p-10 sm:p-14 flex flex-col md:flex-row items-start md:items-center justify-between gap-8 shadow-[0_24px_60px_rgba(31,36,48,0.16)]"
          style={{
            background: 'linear-gradient(135deg, #232938 0%, #2F366A 58%, #3E46B3 100%)',
          }}
        >
          <div className="max-w-xl">
            <h2 className="font-display text-[28px] sm:text-[36px] font-bold leading-tight [text-wrap:balance]">
              Make Every Suspicious Interaction Count.
            </h2>
            <p className="text-[16px] text-[#DDE3F5] mt-3 leading-relaxed">
              Launch the TrapNet SOC Console to inspect live deception sensors, interact with the 3D threat globe, and review explainable session investigations.
            </p>
          </div>
          <button
            type="button"
            onClick={onLaunchConsole}
            className="inline-flex items-center gap-2 px-7 py-4 text-[15px] font-bold text-[#1F2430] bg-[#FAF7F0] hover:bg-[#EFE9DD] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-md"
          >
            <span>Launch TrapNet Console</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#DED6C6] py-8 px-6 sm:px-8 bg-[#FAF7F0]">
        <div className="max-w-[1260px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#767D8D]">
          <TrapNetLogo
            size="sm"
            showSubtitle
            subtitleText="Deception-Driven Threat Detection Platform"
          />
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => onOpenTrap('hp-web-portal')}
              className="hover:text-[#3E46B3] font-medium transition-colors cursor-pointer"
            >
              Fake Web Portal Sensor
            </button>
            <button
              type="button"
              onClick={onLaunchConsole}
              className="hover:text-[#3E46B3] font-medium transition-colors cursor-pointer"
            >
              SOC Console
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
