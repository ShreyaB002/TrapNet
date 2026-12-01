import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  PauseCircle,
  Plus,
  Radio,
  Server,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { DeceptionScene3D } from '../../components/DeceptionScene3D.tsx';
import { IsometricServerSvg } from '../../components/IsometricServerSvg.tsx';
import { formatDateTime, SeverityIndicator } from '../../components/SeverityTag.tsx';
import { api, parseApiError } from '../../lib/api.ts';
import type {
  Honeypot,
  HoneypotStatus,
  HoneypotType,
  ThreatEvent,
  UserProfile,
} from '../../../shared/types.ts';

interface DeceptionNetworkPageProps {
  honeypots: Honeypot[];
  user: UserProfile;
  onRefresh: () => Promise<void>;
  onOpenDecoyPortal: () => void;
}

export function DeceptionNetworkPage({
  honeypots,
  user,
  onRefresh,
  onOpenDecoyPortal,
}: DeceptionNetworkPageProps) {
  const isAdmin = user.role === 'Administrator';

  const [selectedDetails, setSelectedDetails] = useState<Honeypot | null>(null);
  const [detailsEvents, setDetailsEvents] = useState<ThreatEvent[]>([]);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const [editingHoneypot, setEditingHoneypot] = useState<Honeypot | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const [formName, setFormName] = useState('');
  const [formType, setFormType] = useState<HoneypotType>('cowrie_ssh');
  const [formProtocol, setFormProtocol] = useState('SSH');
  const [formHost, setFormHost] = useState('10.90.12.50 (DMZ Isolated)');
  const [formPort, setFormPort] = useState('2224');
  const [formNetwork, setFormNetwork] = useState('trapnet-dmz-isolated-01');
  const [formEgress, setFormEgress] = useState('Deny All Outbound (Air-gapped)');
  const [formDesc, setFormDesc] = useState('');
  const [formStatus, setFormStatus] = useState<HoneypotStatus>('active');

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [scadaTestBusy, setScadaTestBusy] = useState(false);

  async function openDetails(hp: Honeypot) {
    setSelectedDetails(hp);
    setDetailsLoading(true);
    setActionNotice(null);
    try {
      const res = await api.getHoneypotEvents(hp.id);
      setDetailsEvents(res.events);
    } catch {
      setDetailsEvents([]);
    } finally {
      setDetailsLoading(false);
    }
  }

  function openConfigure(hp: Honeypot) {
    setActionError(null);
    setEditingHoneypot(hp);
    setFormName(hp.name);
    setFormType(hp.type);
    setFormProtocol(hp.protocol);
    setFormHost(hp.host);
    setFormPort(String(hp.port));
    setFormNetwork(hp.isolationNetwork);
    setFormEgress(hp.egressPolicy);
    setFormDesc(hp.description);
    setFormStatus(hp.status);
  }

  function openAddModal() {
    setActionError(null);
    setAddOpen(true);
    setFormName('');
    setFormType('cowrie_ssh');
    setFormProtocol('SSH');
    setFormHost('10.90.12.50 (DMZ Isolated)');
    setFormPort('2224');
    setFormNetwork('trapnet-dmz-isolated-01');
    setFormEgress('Deny All Outbound (Air-gapped)');
    setFormDesc('Isolated deception container deployed in segmented VLAN.');
    setFormStatus('active');
  }

  async function handleToggle(hp: Honeypot) {
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await api.toggleHoneypot(hp.id);
      await onRefresh();
      if (selectedDetails?.id === hp.id) {
        setSelectedDetails(res.honeypot);
      }
      setActionNotice(
        `${res.honeypot.name} monitoring ${res.honeypot.monitoringEnabled ? 'enabled' : 'paused'}.`
      );
    } catch (err) {
      setActionError(parseApiError(err));
    }
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingHoneypot) return;
    setSaving(true);
    setActionError(null);
    try {
      const res = await api.updateHoneypot(editingHoneypot.id, {
        name: formName,
        protocol: formProtocol,
        host: formHost,
        port: Number(formPort),
        status: formStatus,
        isolationNetwork: formNetwork,
        egressPolicy: formEgress,
        description: formDesc,
      });
      await onRefresh();
      setEditingHoneypot(null);
      if (selectedDetails?.id === res.honeypot.id) {
        setSelectedDetails(res.honeypot);
      }
      setActionNotice(`Configuration saved for ${res.honeypot.name}.`);
    } catch (err) {
      setActionError(parseApiError(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateHoneypot(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setActionError(null);
    try {
      const res = await api.createHoneypot({
        name: formName,
        type: formType,
        protocol: formProtocol,
        host: formHost,
        port: Number(formPort),
        isolationNetwork: formNetwork,
        egressPolicy: formEgress,
        description: formDesc,
      });
      await onRefresh();
      setAddOpen(false);
      setActionNotice(`Deployed new decoy sensor "${res.honeypot.name}".`);
    } catch (err) {
      setActionError(parseApiError(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleTestScadaSensor() {
    setScadaTestBusy(true);
    setActionNotice(null);
    setActionError(null);
    try {
      await api.triggerScadaRead(1);
      await api.triggerScadaCommand({ action: 'write_register', register: 40004, value: 775 });
      await onRefresh();
      if (selectedDetails?.type === 'scada_api') {
        const evs = await api.getHoneypotEvents(selectedDetails.id);
        setDetailsEvents(evs.events);
      }
      setActionNotice(
        'Live SCADA/API Decoy probed successfully — real telemetry captured and scored.'
      );
    } catch (err) {
      setActionError(parseApiError(err));
    } finally {
      setScadaTestBusy(false);
    }
  }

  return (
    <div className="space-y-8 animate-view-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wider uppercase text-[#4338CA] mb-1">
            Isolated Honeypot Infrastructure
          </p>
          <h1 className="font-display text-[34px] sm:text-[40px] font-extrabold tracking-tight text-[#17213D] leading-tight">
            Deception Network
          </h1>
          <p className="text-[16px] text-[#475066] mt-1.5">
            Segmented decoy services designed to attract, isolate, and record suspicious activity safely.
          </p>
        </div>

        <button
          type="button"
          disabled={!isAdmin}
          onClick={openAddModal}
          title={
            isAdmin
              ? 'Deploy a new decoy service'
              : 'Administrator role required to add decoys'
          }
          className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-gradient-to-r from-[#4338CA] to-[#7357ED] hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-opacity whitespace-nowrap shrink-0 cursor-pointer shadow-[0_8px_20px_rgba(67,56,202,0.22)]"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add Honeypot</span>
        </button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="bg-[#FDF0F0] border border-[#F3C5C7] text-[#B83238] rounded-2xl px-5 py-3.5 text-sm"
        >
          {actionError}
        </div>
      )}
      {actionNotice && (
        <div className="bg-[#ECF8F2] border border-[#B9E8D3] text-[#1D6B4A] rounded-2xl px-5 py-3.5 text-sm">
          {actionNotice}
        </div>
      )}

      {/* Visual Architecture Flow Explanation: ATTACKER -> DECOY SERVICE -> EVENT CAPTURE -> TRAPNET SOC */}
      <section
        className="border border-[#DCD4FF] rounded-3xl p-6 sm:p-7"
        style={{
          background: 'linear-gradient(135deg, #F0EDFF 0%, #EDF5FF 55%, #FFFFFF 100%)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-[21px] font-bold text-[#17213D]">
              How Isolation &amp; Telemetry Capture Work
            </h2>
            <p className="text-[14px] text-[#475066]">
              Zero connection to live production data — every probe stays inside the decoy perimeter.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D6B4A] bg-[#CFF2DF]/75 px-3 py-1.5 rounded-xl">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Air-Gapped Egress Policy</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-7 gap-3 items-center">
          <div className="md:col-span-1 bg-white border border-[#F5C2C4] rounded-2xl p-4 text-center shadow-xs">
            <ShieldAlert className="w-5 h-5 text-[#E5484D] mx-auto mb-1.5" aria-hidden="true" />
            <div className="text-xs font-extrabold tracking-wide text-[#E5484D]">ATTACKER</div>
            <div className="text-[12px] text-[#475066] mt-1">Probes exposed port</div>
          </div>

          <div className="hidden md:flex justify-center text-[#4338CA]">
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </div>

          <div className="md:col-span-1 bg-white border border-[#DCD4FF] rounded-2xl p-4 text-center shadow-xs">
            <Server className="w-5 h-5 text-[#4338CA] mx-auto mb-1.5" aria-hidden="true" />
            <div className="text-xs font-extrabold tracking-wide text-[#4338CA]">DECOY SERVICE</div>
            <div className="text-[12px] text-[#475066] mt-1">Cowrie, Web, SCADA</div>
          </div>

          <div className="hidden md:flex justify-center text-[#16B8D4]">
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </div>

          <div className="md:col-span-1 bg-white border border-[#B2EBF2] rounded-2xl p-4 text-center shadow-xs">
            <Radio className="w-5 h-5 text-[#16B8D4] mx-auto mb-1.5" aria-hidden="true" />
            <div className="text-xs font-extrabold tracking-wide text-[#0E7490]">EVENT CAPTURE</div>
            <div className="text-[12px] text-[#475066] mt-1">Logs payloads &amp; paths</div>
          </div>

          <div className="hidden md:flex justify-center text-[#36A77C]">
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </div>

          <div className="md:col-span-1 bg-gradient-to-br from-[#4338CA] to-[#7357ED] text-white rounded-2xl p-4 text-center shadow-sm">
            <Activity className="w-5 h-5 text-[#61D8D0] mx-auto mb-1.5" aria-hidden="true" />
            <div className="text-xs font-extrabold tracking-wide">TRAPNET SOC</div>
            <div className="text-[12px] text-[#F0EDFF] mt-1">Correlates &amp; scores</div>
          </div>
        </div>
      </section>

      {/* Interactive 3D Three.js Deception Architecture Viewport */}
      <section className="space-y-3">
        <DeceptionScene3D
          honeypots={honeypots}
          onSelectHoneypot={(hpId) => {
            const match = honeypots.find((h) => h.id === hpId);
            if (match) openDetails(match);
          }}
        />
      </section>

      {/* Isometric Server Decoy Cards Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {honeypots.map((hp) => {
          const isOnline = hp.monitoringEnabled && hp.status === 'active';
          const isIsolated = hp.status === 'isolated';

          return (
            <div
              key={hp.id}
              onClick={() => openDetails(hp)}
              className="trapnet-card trapnet-card-interactive rounded-3xl p-6 flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    {/* Isometric 3D Layered Server Illustration */}
                    <div className="bg-gradient-to-br from-[#F0EDFF]/70 to-[#EDF5FF]/80 border border-[#E3E0D6] rounded-2xl p-2 shrink-0">
                      <IsometricServerSvg
                        type={hp.type}
                        status={hp.status}
                        monitoringEnabled={hp.monitoringEnabled}
                      />
                    </div>

                    <div className="min-w-0">
                      <div className="inline-flex items-center gap-2 mb-1.5">
                        <span className="font-mono text-xs font-bold text-[#4338CA] bg-[#F0EDFF] border border-[#DCD4FF] px-2.5 py-0.5 rounded-lg">
                          {hp.protocol} · Port {hp.port}
                        </span>
                        {isOnline ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#227D57] bg-[#CFF2DF]/75 px-2.5 py-0.5 rounded-lg">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Active</span>
                          </span>
                        ) : isIsolated ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#B8591E] bg-[#FEF4EC] px-2.5 py-0.5 rounded-lg">
                            <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Isolated</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#B83238] bg-[#FDF0F0] px-2.5 py-0.5 rounded-lg">
                            <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Paused</span>
                          </span>
                        )}
                      </div>

                      <h3 className="font-display text-[21px] font-bold text-[#17213D] truncate">
                        {hp.name}
                      </h3>
                      <div className="text-xs text-[#6C7489] mt-0.5 font-mono truncate">
                        {hp.host} · {hp.isolationNetwork}
                      </div>
                    </div>
                  </div>
                </div>

                <p className="text-[15px] text-[#475066] mt-4 leading-relaxed">{hp.description}</p>

                <div className="mt-5 pt-4 border-t border-[#E3E0D6] grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <div className="text-[#6C7489]">Interactions</div>
                    <div className="font-mono text-lg font-extrabold text-[#4338CA] mt-0.5 tabular-nums">
                      {hp.interactionCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#6C7489]">Monitoring</div>
                    <div className="font-semibold text-[#17213D] text-sm mt-1">
                      {hp.monitoringEnabled ? 'Capturing Live' : 'Paused'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#6C7489]">Last Activity</div>
                    <div className="text-[#17213D] text-sm font-medium mt-1 truncate tabular-nums">
                      {hp.lastActivity ? formatDateTime(hp.lastActivity) : 'None yet'}
                    </div>
                  </div>
                </div>
              </div>

              <div
                className="mt-5 pt-4 border-t border-[#E3E0D6] flex flex-wrap items-center justify-between gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openDetails(hp)}
                    className="px-4 py-2 text-xs font-semibold text-[#17213D] bg-[#F7F6F1] hover:bg-[#F0EDFF] hover:text-[#4338CA] border border-[#D8D4C8] rounded-xl transition-colors cursor-pointer"
                  >
                    Inspect Telemetry
                  </button>
                  <button
                    type="button"
                    disabled={!isAdmin}
                    onClick={() => openConfigure(hp)}
                    title={isAdmin ? 'Configure honeypot' : 'Administrator access required'}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#475066] bg-white hover:bg-[#F7F6F1] border border-[#D8D4C8] disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-colors cursor-pointer"
                  >
                    <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Configure</span>
                  </button>

                  {hp.type === 'web_portal' && (
                    <button
                      type="button"
                      onClick={onOpenDecoyPortal}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold text-[#4338CA] hover:underline cursor-pointer"
                    >
                      <span>Open Decoy</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}

                  {hp.type === 'scada_api' && (
                    <button
                      type="button"
                      disabled={scadaTestBusy}
                      onClick={handleTestScadaSensor}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold text-[#16B8D4] hover:underline disabled:opacity-60 cursor-pointer"
                    >
                      <span>{scadaTestBusy ? 'Probing...' : 'Test Live Probe'}</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => handleToggle(hp)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    hp.monitoringEnabled
                      ? 'text-[#475066] bg-white border-[#D8D4C8] hover:bg-[#FDF0F0] hover:text-[#E5484D]'
                      : 'text-white bg-[#4338CA] border-[#4338CA] hover:bg-[#7357ED]'
                  }`}
                >
                  {hp.monitoringEnabled ? 'Pause' : 'Enable'}
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* Details Drawer */}
      {selectedDetails && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#17213D]/35 backdrop-blur-xs">
          <div className="w-full max-w-xl bg-white h-full border-l border-[#E3E0D6] flex flex-col shadow-2xl animate-view-enter">
            <div className="px-6 py-5 border-b border-[#E3E0D6] bg-gradient-to-r from-[#F0EDFF]/70 to-[#EDF5FF]/70 flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-[#17213D]">
                  {selectedDetails.name}
                </h2>
                <p className="text-xs font-mono text-[#6C7489] mt-0.5">
                  {selectedDetails.protocol} · Port {selectedDetails.port} ·{' '}
                  {selectedDetails.isolationNetwork}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetails(null)}
                className="p-2 rounded-lg text-[#475066] hover:bg-white cursor-pointer"
                aria-label="Close details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              <div className="bg-[#F7F6F1] border border-[#E3E0D6] rounded-2xl p-4 space-y-2.5 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="text-[#6C7489]">Isolation Network</span>
                  <span className="font-mono text-xs font-semibold text-[#17213D]">
                    {selectedDetails.isolationNetwork}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#6C7489]">Egress Policy</span>
                  <span className="text-xs font-semibold text-[#17213D]">
                    {selectedDetails.egressPolicy}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#6C7489]">Endpoint / Host</span>
                  <span className="font-mono text-xs font-semibold text-[#17213D]">
                    {selectedDetails.host}
                  </span>
                </div>
              </div>

              {(selectedDetails.type === 'cowrie_ssh' ||
                selectedDetails.type === 'cowrie_telnet') && (
                <div className="bg-[#17213D] text-white rounded-2xl p-4 space-y-2">
                  <div className="text-xs font-bold text-[#61D8D0]">
                    Cowrie JSON Telemetry Ingestion Endpoint
                  </div>
                  <p className="text-xs text-[#DCE6FF]">
                    Forward Cowrie <code className="font-mono">cowrie.json</code> events directly to TrapNet:
                  </p>
                  <pre className="text-[11px] font-mono bg-black/30 rounded-xl p-3 overflow-x-auto text-[#F0EDFF]">
{`POST /api/ingest/cowrie
Content-Type: application/json

{
  "eventid": "cowrie.command.input",
  "src_ip": "203.0.113.45",
  "protocol": "${selectedDetails.protocol.toLowerCase()}",
  "session": "c9f1a82e",
  "input": "uname -a"
}`}
                  </pre>
                </div>
              )}

              <div>
                <h3 className="text-sm font-bold text-[#17213D] mb-3">
                  Recent Sensor Events ({detailsEvents.length})
                </h3>
                {detailsLoading ? (
                  <p className="text-sm text-[#6C7489]">Loading sensor history...</p>
                ) : detailsEvents.length === 0 ? (
                  <div className="bg-[#F7F6F1] border border-dashed border-[#D8D4C8] rounded-xl p-6 text-center text-xs text-[#6C7489]">
                    No events recorded on this decoy yet.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {detailsEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="border border-[#E3E0D6] rounded-xl p-3.5 text-xs space-y-1 bg-white"
                      >
                        <div className="flex items-center justify-between">
                          <SeverityIndicator severity={ev.severity} />
                          <span className="font-mono text-[#6C7489] tabular-nums">
                            {formatDateTime(ev.timestamp)}
                          </span>
                        </div>
                        <div className="font-mono text-[#17213D] font-semibold">
                          {ev.sourceIp} · {ev.eventCategory}
                        </div>
                        <div className="text-[#475066]">{ev.summary}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Configure / Add Honeypot Modal */}
      {(editingHoneypot || addOpen) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#17213D]/40 backdrop-blur-xs">
          <div className="bg-white border border-[#E3E0D6] rounded-3xl w-full max-w-lg p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto animate-view-enter">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-xl font-bold text-[#17213D]">
                {editingHoneypot ? `Configure ${editingHoneypot.name}` : 'Deploy New Decoy Sensor'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditingHoneypot(null);
                  setAddOpen(false);
                }}
                className="p-1.5 text-[#475066] hover:bg-[#F7F6F1] rounded-lg cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={editingHoneypot ? handleSaveEdit : handleCreateHoneypot}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-[#475066] mb-1">
                  Decoy Name
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Cowrie Bastion Decoy 02"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F7F6F1] border border-[#D8D4C8] rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                {!editingHoneypot && (
                  <div>
                    <label className="block text-xs font-semibold text-[#475066] mb-1">
                      Sensor Template
                    </label>
                    <select
                      value={formType}
                      onChange={(e) => {
                        const t = e.target.value as HoneypotType;
                        setFormType(t);
                        if (t === 'cowrie_ssh') setFormProtocol('SSH');
                        if (t === 'cowrie_telnet') setFormProtocol('Telnet');
                        if (t === 'web_portal') setFormProtocol('HTTPS');
                        if (t === 'scada_api') setFormProtocol('Modbus/REST');
                      }}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F7F6F1] border border-[#D8D4C8] rounded-xl"
                    >
                      <option value="cowrie_ssh">Cowrie SSH</option>
                      <option value="cowrie_telnet">Cowrie Telnet</option>
                      <option value="web_portal">Fake Web Portal</option>
                      <option value="scada_api">Custom SCADA/API</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#475066] mb-1">
                    Protocol
                  </label>
                  <input
                    type="text"
                    required
                    value={formProtocol}
                    onChange={(e) => setFormProtocol(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F7F6F1] border border-[#D8D4C8] rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#475066] mb-1">
                    Listening Port
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={65535}
                    required
                    value={formPort}
                    onChange={(e) => setFormPort(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F7F6F1] border border-[#D8D4C8] rounded-xl"
                  />
                </div>

                {editingHoneypot && (
                  <div>
                    <label className="block text-xs font-semibold text-[#475066] mb-1">
                      Deployment Status
                    </label>
                    <select
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value as HoneypotStatus)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F7F6F1] border border-[#D8D4C8] rounded-xl"
                    >
                      <option value="active">Active</option>
                      <option value="isolated">Isolated</option>
                      <option value="paused">Paused</option>
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#475066] mb-1">
                  Endpoint / Isolated Host
                </label>
                <input
                  type="text"
                  required
                  value={formHost}
                  onChange={(e) => setFormHost(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F7F6F1] border border-[#D8D4C8] rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#475066] mb-1">
                  Container Isolation Network
                </label>
                <input
                  type="text"
                  required
                  value={formNetwork}
                  onChange={(e) => setFormNetwork(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F7F6F1] border border-[#D8D4C8] rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#475066] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F7F6F1] border border-[#D8D4C8] rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingHoneypot(null);
                    setAddOpen(false);
                  }}
                  className="px-4 py-2.5 text-sm font-semibold text-[#475066] hover:text-[#17213D] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#4338CA] to-[#7357ED] hover:opacity-95 rounded-xl cursor-pointer"
                >
                  {saving ? 'Saving...' : editingHoneypot ? 'Save Configuration' : 'Deploy Decoy'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
