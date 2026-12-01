import { ArrowRight, Box, Building2, Cpu, Eye, Landmark, Lock, Radio, ShieldCheck, Stethoscope } from 'lucide-react';
import { useState } from 'react';
import { DeceptionScene3D } from '../components/DeceptionScene3D.tsx';

interface LandingPageProps {
  onLaunchConsole: () => void;
  onOpenDecoyPortal: () => void;
}

export function LandingPage({ onLaunchConsole, onOpenDecoyPortal }: LandingPageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [show3DModel, setShow3DModel] = useState(false);

  return (
    <div className="min-h-screen bg-[#F8F7F2] text-[#20243A]">
      {/* Floating White Navigation Bar — Clean 3-Zone Top Bar Contract */}
      <div className="sticky top-0 z-40 px-4 sm:px-8 pt-4">
        <header className="max-w-[1220px] mx-auto bg-white/95 backdrop-blur-md border border-[#E7E4DA] rounded-2xl shadow-[0_8px_30px_rgba(32,36,58,0.05)] px-6 py-3.5 flex items-center justify-between gap-8">
          <a
            href="#home"
            className="font-display text-xl font-bold tracking-tight text-[#20243A] whitespace-nowrap shrink-0"
          >
            TrapNet
          </a>

          <nav className="hidden md:flex items-center gap-7 text-[15px] font-medium text-[#555B6C]">
            <a
              href="#home"
              className="hover:text-[#4135C8] transition-colors whitespace-nowrap shrink-0"
            >
              Home
            </a>
            <a
              href="#how-it-works"
              className="hover:text-[#4135C8] transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#technology"
              className="hover:text-[#4135C8] transition-colors whitespace-nowrap shrink-0"
            >
              Technology
            </a>
            <a
              href="#use-cases"
              className="hover:text-[#4135C8] transition-colors whitespace-nowrap shrink-0"
            >
              Use Cases
            </a>
          </nav>

          <button
            type="button"
            onClick={onLaunchConsole}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#4135C8] hover:bg-[#5849D6] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4135C8]"
          >
            Launch Console
          </button>
        </header>
      </div>

      {/* Hero Section */}
      <section id="home" className="max-w-[1220px] mx-auto px-6 sm:px-8 pt-14 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-sm font-semibold text-[#4135C8]">
              Deception-Driven Threat Detection Platform
            </p>
            <h1 className="font-display text-[36px] sm:text-[46px] leading-[1.12] font-bold tracking-tight text-[#20243A] [text-wrap:balance]">
              See What Traditional Security Systems Might Miss.
            </h1>
            <p className="text-[17px] leading-[1.65] text-[#555B6C] max-w-xl">
              TrapNet uses controlled digital decoys to capture suspicious interactions, understand attacker behaviour and turn raw activity into actionable security intelligence.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 px-6 py-3.5 text-[15px] font-semibold text-white bg-[#4135C8] hover:bg-[#5849D6] rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <span>Explore TrapNet</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={onLaunchConsole}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-[15px] font-semibold text-[#20243A] bg-white hover:bg-[#F5F3EC] border border-[#DCD8CC] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Launch SOC Console
              </button>
            </div>
            <p className="text-xs text-[#858A98] pt-2">
              Works alongside firewalls, SIEM, and EDR to surface behaviour inside isolated decoys.
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="bg-white border border-[#E7E4DA] rounded-3xl p-4 shadow-[0_14px_40px_rgba(32,36,58,0.06)]">
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/hero_deception_architecture_1796136651070.jpg"
                  alt="Isometric architecture showing protected real infrastructure separated from isolated decoy server rooms feeding a central SOC console"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full aspect-[16/9] object-cover rounded-2xl bg-[#F5F3EC]"
                />
              ) : (
                <div className="w-full aspect-[16/9] rounded-2xl bg-[#F5F3EC] flex flex-col items-center justify-center p-8 text-center">
                  <ShieldCheck className="w-12 h-12 text-[#4135C8] mb-3" />
                  <p className="font-display text-lg font-semibold text-[#20243A]">
                    Isolated Deception Architecture
                  </p>
                  <p className="text-sm text-[#555B6C] max-w-sm mt-1">
                    Controlled decoys capture suspicious sessions without exposing real production data.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* The Physical Analogy & Core Philosophy */}
      <section className="bg-[#F5F3EC] border-y border-[#E7E4DA] py-20">
        <div className="max-w-[1220px] mx-auto px-6 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-5">
              <p className="text-sm font-semibold text-[#4135C8]">
                Why Deception Complements Perimeter Security
              </p>
              <h2 className="font-display text-[28px] sm:text-[34px] leading-[1.2] font-bold text-[#20243A] [text-wrap:balance]">
                Don&apos;t Just Detect Threats. Understand Their Behaviour.
              </h2>
              <p className="text-[16px] leading-[1.7] text-[#555B6C]">
                Deception-driven intelligence for smarter cybersecurity.
              </p>
              <blockquote className="bg-white border border-[#E7E4DA] rounded-2xl p-6 text-[16px] leading-[1.7] text-[#20243A]">
                &ldquo;Imagine a building with real rooms protected by guards and CCTV. Now imagine creating a monitored fake room that attracts suspicious visitors. The room contains no real confidential information, but every interaction is recorded. TrapNet applies this concept to digital systems.&rdquo;
              </blockquote>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white border border-[#E7E4DA] rounded-2xl p-6">
                <h3 className="font-display text-lg font-semibold text-[#20243A]">
                  Real Production Systems
                </h3>
                <p className="text-[15px] text-[#555B6C] mt-1.5 leading-relaxed">
                  Protected by firewalls, IDS/IPS, EDR, and SIEM. Alerts are often fragmented across endpoints and logs.
                </p>
              </div>
              <div className="bg-[#EEEAFE]/70 border border-[#D8D1FA] rounded-2xl p-6">
                <h3 className="font-display text-lg font-semibold text-[#4135C8]">
                  TrapNet Controlled Decoy Layer
                </h3>
                <p className="text-[15px] text-[#20243A] mt-1.5 leading-relaxed">
                  Isolated SSH, Telnet, Web Portal, and SCADA decoys contain zero confidential data—every probe is correlated into an explainable session timeline.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works — 4 Connected Steps */}
      <section id="how-it-works" className="max-w-[1220px] mx-auto px-6 sm:px-8 py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-sm font-semibold text-[#4135C8]">How It Works</p>
          <h2 className="font-display text-[30px] sm:text-[36px] font-bold text-[#20243A] mt-2 [text-wrap:balance]">
            From Raw Decoy Telemetry to Explainable Intelligence
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              step: '01',
              title: 'Deploy Decoys',
              desc: 'Create isolated SSH, Telnet and web decoy services.',
              tint: 'bg-[#EEEAFE]',
              accent: 'text-[#4135C8]',
            },
            {
              step: '02',
              title: 'Capture Activity',
              desc: 'Record suspicious interactions and telemetry.',
              tint: 'bg-[#DDF4F5]',
              accent: 'text-[#20243A]',
            },
            {
              step: '03',
              title: 'Analyse Behaviour',
              desc: 'Correlate sessions and calculate explainable risk scores.',
              tint: 'bg-[#DDF2E5]',
              accent: 'text-[#20243A]',
            },
            {
              step: '04',
              title: 'Investigate Threats',
              desc: 'Display prioritised findings to security analysts.',
              tint: 'bg-[#F8E8DF]',
              accent: 'text-[#20243A]',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="bg-white border border-[#E7E4DA] rounded-2xl p-6 flex flex-col justify-between hover:border-[#4135C8]/40 transition-colors"
            >
              <div>
                <div
                  className={`inline-flex items-center justify-center w-10 h-10 rounded-xl font-mono text-sm font-semibold ${item.tint} ${item.accent}`}
                >
                  {item.step}
                </div>
                <h3 className="font-display text-[19px] font-semibold text-[#20243A] mt-5">
                  {item.step} – {item.title}
                </h3>
                <p className="text-[15px] text-[#555B6C] mt-2 leading-relaxed">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Technology & Sensors */}
      <section id="technology" className="bg-[#F5F3EC] border-y border-[#E7E4DA] py-20">
        <div className="max-w-[1220px] mx-auto px-6 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#4135C8]">Technology Stack</p>
              <h2 className="font-display text-[30px] sm:text-[36px] font-bold text-[#20243A] mt-2">
                Containerized Sensors &amp; Transparent Analysis
              </h2>
              <p className="text-[16px] text-[#555B6C] mt-2">
                Every risk score is calculated deterministically across five documented factors—never an opaque black box.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setShow3DModel((v) => !v)}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#20243A] bg-white hover:bg-[#EEEAFE] border border-[#DCD8CC] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Box className="w-4 h-4 text-[#4135C8]" aria-hidden="true" />
                <span>{show3DModel ? 'Hide 3D Architecture' : 'Explore 3D Decoy Model'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenDecoyPortal}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#4135C8] bg-white hover:bg-[#EEEAFE] border border-[#D8D1FA] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Eye className="w-4 h-4" aria-hidden="true" />
                <span>Test Live Fake Web Portal</span>
              </button>
            </div>
          </div>

          {show3DModel && (
            <div className="mb-10">
              <DeceptionScene3D heightClass="h-[440px] sm:h-[490px]" />
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white border border-[#E7E4DA] rounded-2xl p-6">
              <Lock className="w-6 h-6 text-[#4135C8]" aria-hidden="true" />
              <h3 className="font-display text-[19px] font-semibold text-[#20243A] mt-4">
                Cowrie SSH &amp; Telnet
              </h3>
              <p className="text-[15px] text-[#555B6C] mt-2 leading-relaxed">
                Captures brute-force authentication attempts, interactive shell commands, and external file download URLs in an air-gapped filesystem.
              </p>
            </div>

            <div className="bg-white border border-[#E7E4DA] rounded-2xl p-6">
              <Eye className="w-6 h-6 text-[#4135C8]" aria-hidden="true" />
              <h3 className="font-display text-[19px] font-semibold text-[#20243A] mt-4">
                Fake Enterprise Web Portal
              </h3>
              <p className="text-[15px] text-[#555B6C] mt-2 leading-relaxed">
                Simulates an internal corporate gateway to observe credential spraying, SQL injection probes, and path traversal attempts in real time.
              </p>
            </div>

            <div className="bg-white border border-[#E7E4DA] rounded-2xl p-6">
              <Cpu className="w-6 h-6 text-[#4135C8]" aria-hidden="true" />
              <h3 className="font-display text-[19px] font-semibold text-[#20243A] mt-4">
                Custom SCADA/API Decoy
              </h3>
              <p className="text-[15px] text-[#555B6C] mt-2 leading-relaxed">
                Monitors unauthorized industrial register reads and actuator command payloads without connecting to any real physical machinery.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Use Cases */}
      <section id="use-cases" className="max-w-[1220px] mx-auto px-6 sm:px-8 py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-sm font-semibold text-[#4135C8]">Industry Use Cases</p>
          <h2 className="font-display text-[30px] sm:text-[36px] font-bold text-[#20243A] mt-2">
            Built for High-Consequence Environments
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            {
              icon: Landmark,
              title: 'Banking and Financial Services',
              desc: 'Deploy deceptive internal treasury portals and SSH bastions to detect lateral credential reuse before core payment networks are reached.',
            },
            {
              icon: Building2,
              title: 'Government and Public Infrastructure',
              desc: 'Place monitored decoys inside segmented administrative networks to observe reconnaissance behaviour with clear evidence trails.',
            },
            {
              icon: Stethoscope,
              title: 'Healthcare',
              desc: 'Protect electronic health record environments by placing zero-data decoy endpoints that alert analysts to unauthorized network scanning.',
            },
            {
              icon: Radio,
              title: 'Telecom and Energy',
              desc: 'Use isolated SCADA/Modbus and Telnet decoys to capture industrial protocol probing without risking live operational equipment.',
            },
          ].map((u) => {
            const Icon = u.icon;
            return (
              <div
                key={u.title}
                className="bg-white border border-[#E7E4DA] rounded-2xl p-7 flex items-start gap-5"
              >
                <div className="w-11 h-11 rounded-xl bg-[#EEEAFE] text-[#4135C8] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-[19px] font-semibold text-[#20243A]">
                    {u.title}
                  </h3>
                  <p className="text-[15px] text-[#555B6C] mt-2 leading-relaxed">{u.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Final CTA */}
      <section className="max-w-[1220px] mx-auto px-6 sm:px-8 pb-20">
        <div className="bg-[#20243A] text-white rounded-3xl p-10 sm:p-14 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="max-w-xl">
            <h2 className="font-display text-[28px] sm:text-[36px] font-bold leading-tight [text-wrap:balance]">
              Make Every Suspicious Interaction Count.
            </h2>
            <p className="text-[16px] text-[#D2D6E4] mt-3 leading-relaxed">
              Launch the TrapNet SOC Console to inspect live deception sensors, test the demonstration mode, and review explainable session investigations.
            </p>
          </div>
          <button
            type="button"
            onClick={onLaunchConsole}
            className="inline-flex items-center gap-2 px-7 py-4 text-[15px] font-semibold text-[#20243A] bg-white hover:bg-[#EEEAFE] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Launch TrapNet Console</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E7E4DA] py-8 px-6 sm:px-8">
        <div className="max-w-[1220px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#858A98]">
          <span>TrapNet — Deception-Driven Threat Detection Platform</span>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={onOpenDecoyPortal}
              className="hover:text-[#4135C8] transition-colors cursor-pointer"
            >
              Fake Web Portal Sensor
            </button>
            <button
              type="button"
              onClick={onLaunchConsole}
              className="hover:text-[#4135C8] transition-colors cursor-pointer"
            >
              SOC Console
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
