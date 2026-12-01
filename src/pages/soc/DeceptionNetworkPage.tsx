import {
  CheckCircle2,
  Cpu,
  ExternalLink,
  Globe,
  Lock,
  PauseCircle,
  Plus,
  Server,
  Settings2,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { DeceptionScene3D } from '../../components/DeceptionScene3D.tsx';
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
  const [bannerImgFailed, setBannerImgFailed] = useState(false);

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

  function iconForType(t: HoneypotType) {
    if (t === 'cowrie_ssh') return Lock;
    if (t === 'cowrie_telnet') return Terminal;
    if (t === 'web_portal') return Globe;
    return Cpu;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] sm:text-[38px] font-bold tracking-tight text-[#20243A] leading-tight">
            Deception Network
          </h1>
          <p className="text-[16px] text-[#555B6C] mt-1.5">
            Manage isolated decoy environments designed to observe suspicious interactions.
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
          className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#4135C8] hover:bg-[#5849D6] disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
        <div className="bg-[#EEF8F3] border border-[#BFE6D3] text-[#286C4C] rounded-2xl px-5 py-3.5 text-sm">
          {actionNotice}
        </div>
      )}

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

      {/* Isometric Server Containment Overview */}
      <section className="bg-white border border-[#E7E4DA] rounded-3xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-5">
          {!bannerImgFailed ? (
            <img
              src="/src/assets/images/decoy_server_cluster_1796136651920.jpg"
              alt="Isometric isolated decoy server cluster"
              referrerPolicy="no-referrer"
              onError={() => setBannerImgFailed(true)}
              className="w-full aspect-[4/3] object-cover rounded-2xl bg-[#F5F3EC] border border-[#E7E4DA]"
            />
          ) : (
            <div className="aspect-[4/3] rounded-2xl bg-[#F5F3EC] flex flex-col items-center justify-center p-6 text-center">
              <Server className="w-10 h-10 text-[#4135C8] mb-2" />
              <p className="font-semibold text-[#20243A]">Isolated Decoy Cluster</p>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#4135C8]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Containment &amp; Isolation Architecture</span>
          </div>
          <h2 className="font-display text-[24px] font-bold text-[#20243A]">
            Zero Production Exposure Across All Decoy Nodes
          </h2>
          <p className="text-[15px] text-[#555B6C] leading-relaxed">
            Every TrapNet sensor operates inside a segmented container network with strict outbound egress restrictions. Decoy portals and industrial APIs never connect to production databases or real credentials.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="bg-[#F8F7F2] border border-[#E7E4DA] rounded-xl p-3.5">
              <div className="text-xs text-[#858A98]">Network Isolation</div>
              <div className="text-sm font-semibold text-[#20243A] mt-0.5">
                Segmented DMZ VLANs
              </div>
            </div>
            <div className="bg-[#F8F7F2] border border-[#E7E4DA] rounded-xl p-3.5">
              <div className="text-xs text-[#858A98]">Outbound Policy</div>
              <div className="text-sm font-semibold text-[#20243A] mt-0.5">
                Egress Blocked
              </div>
            </div>
            <div className="bg-[#F8F7F2] border border-[#E7E4DA] rounded-xl p-3.5">
              <div className="text-xs text-[#858A98]">Data Access</div>
              <div className="text-sm font-semibold text-[#20243A] mt-0.5">
                Zero Production Secrets
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Honeypot Cards Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {honeypots.map((hp) => {
          const Icon = iconForType(hp.type);
          const isOnline = hp.monitoringEnabled && hp.status !== 'paused';

          return (
            <div
              key={hp.id}
              className="bg-white border border-[#E7E4DA] rounded-2xl p-6 flex flex-col justify-between hover:border-[#4135C8]/40 transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-[#EEEAFE] text-[#4135C8] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="font-display text-[19px] font-semibold text-[#20243A]">
                        {hp.name}
                      </h3>
                      <div className="text-xs text-[#555B6C] mt-0.5 font-mono tabular-nums">
                        {hp.protocol} · {hp.host} · Port {hp.port}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    {isOnline ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#48A77B] whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Active</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#858A98] whitespace-nowrap">
                        <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Paused</span>
                      </span>
                    )}
                  </div>
                </div>

                <p className="text-[14px] text-[#555B6C] mt-4 leading-relaxed">{hp.description}</p>

                <div className="mt-5 pt-4 border-t border-[#E7E4DA] grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <div className="text-[#858A98]">Interactions</div>
                    <div className="font-mono text-base font-semibold text-[#20243A] mt-0.5 tabular-nums">
                      {hp.interactionCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#858A98]">Monitoring</div>
                    <div className="font-semibold text-[#20243A] mt-1">
                      {hp.monitoringEnabled ? 'Enabled' : 'Paused'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#858A98]">Last Activity</div>
                    <div className="text-[#20243A] mt-1 truncate tabular-nums">
                      {hp.lastActivity ? formatDateTime(hp.lastActivity) : 'None yet'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-[#E7E4DA] flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openDetails(hp)}
                    className="px-3.5 py-2 text-xs font-semibold text-[#20243A] bg-[#F8F7F2] hover:bg-[#EEEAFE] hover:text-[#4135C8] border border-[#DCD8CC] rounded-xl transition-colors cursor-pointer"
                  >
                    Details
                  </button>
                  <button
                    type="button"
                    disabled={!isAdmin}
                    onClick={() => openConfigure(hp)}
                    title={isAdmin ? 'Configure honeypot' : 'Administrator access required'}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#555B6C] bg-white hover:bg-[#F5F3EC] border border-[#DCD8CC] disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-colors cursor-pointer"
                  >
                    <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Configure</span>
                  </button>

                  {hp.type === 'web_portal' && (
                    <button
                      type="button"
                      onClick={onOpenDecoyPortal}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-[#4135C8] hover:underline cursor-pointer"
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
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-[#4135C8] hover:underline disabled:opacity-60 cursor-pointer"
                    >
                      <span>{scadaTestBusy ? 'Probing...' : 'Test Live Probe'}</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => handleToggle(hp)}
                  className={`px-3 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    hp.monitoringEnabled
                      ? 'text-[#555B6C] bg-white border-[#DCD8CC] hover:bg-[#FDF0F0] hover:text-[#D94A50]'
                      : 'text-white bg-[#4135C8] border-[#4135C8] hover:bg-[#5849D6]'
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
        <div className="fixed inset-0 z-50 flex justify-end bg-[#20243A]/30 backdrop-blur-xs">
          <div className="w-full max-w-xl bg-white h-full border-l border-[#E7E4DA] flex flex-col shadow-2xl">
            <div className="px-6 py-5 border-b border-[#E7E4DA] flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-[#20243A]">
                  {selectedDetails.name}
                </h2>
                <p className="text-xs font-mono text-[#858A98] mt-0.5">
                  {selectedDetails.protocol} · Port {selectedDetails.port} ·{' '}
                  {selectedDetails.isolationNetwork}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetails(null)}
                className="p-2 rounded-lg text-[#555B6C] hover:bg-[#F5F3EC] cursor-pointer"
                aria-label="Close details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              <div className="bg-[#F8F7F2] border border-[#E7E4DA] rounded-2xl p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#858A98]">Isolation Network</span>
                  <span className="font-mono text-xs text-[#20243A]">
                    {selectedDetails.isolationNetwork}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#858A98]">Egress Policy</span>
                  <span className="text-xs font-medium text-[#20243A]">
                    {selectedDetails.egressPolicy}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#858A98]">Endpoint / Host</span>
                  <span className="font-mono text-xs text-[#20243A]">
                    {selectedDetails.host}
                  </span>
                </div>
              </div>

              {(selectedDetails.type === 'cowrie_ssh' ||
                selectedDetails.type === 'cowrie_telnet') && (
                <div className="bg-[#20243A] text-white rounded-2xl p-4 space-y-2">
                  <div className="text-xs font-semibold text-[#D8D1FA]">
                    Cowrie JSON Telemetry Ingestion Endpoint
                  </div>
                  <p className="text-xs text-[#D2D6E4]">
                    Forward Cowrie <code className="font-mono">cowrie.json</code> events directly to TrapNet:
                  </p>
                  <pre className="text-[11px] font-mono bg-black/30 rounded-xl p-3 overflow-x-auto text-[#EEEAFE]">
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
                <h3 className="text-sm font-semibold text-[#20243A] mb-3">
                  Recent Sensor Events ({detailsEvents.length})
                </h3>
                {detailsLoading ? (
                  <p className="text-sm text-[#858A98]">Loading sensor history...</p>
                ) : detailsEvents.length === 0 ? (
                  <div className="bg-[#F8F7F2] border border-dashed border-[#DCD8CC] rounded-xl p-6 text-center text-xs text-[#858A98]">
                    No events recorded on this decoy yet.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {detailsEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="border border-[#E7E4DA] rounded-xl p-3.5 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <SeverityIndicator severity={ev.severity} />
                          <span className="font-mono text-[#858A98] tabular-nums">
                            {formatDateTime(ev.timestamp)}
                          </span>
                        </div>
                        <div className="font-mono text-[#20243A] font-medium">
                          {ev.sourceIp} · {ev.eventCategory}
                        </div>
                        <div className="text-[#555B6C]">{ev.summary}</div>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#20243A]/35 backdrop-blur-xs">
          <div className="bg-white border border-[#E7E4DA] rounded-3xl w-full max-w-lg p-6 sm:p-8 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-xl font-bold text-[#20243A]">
                {editingHoneypot ? `Configure ${editingHoneypot.name}` : 'Deploy New Decoy Sensor'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditingHoneypot(null);
                  setAddOpen(false);
                }}
                className="p-1.5 text-[#555B6C] hover:bg-[#F5F3EC] rounded-lg cursor-pointer"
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
                <label className="block text-xs font-medium text-[#555B6C] mb-1">
                  Decoy Name
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Cowrie Bastion Decoy 02"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F2] border border-[#DCD8CC] rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                {!editingHoneypot && (
                  <div>
                    <label className="block text-xs font-medium text-[#555B6C] mb-1">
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
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F2] border border-[#DCD8CC] rounded-xl"
                    >
                      <option value="cowrie_ssh">Cowrie SSH</option>
                      <option value="cowrie_telnet">Cowrie Telnet</option>
                      <option value="web_portal">Fake Web Portal</option>
                      <option value="scada_api">Custom SCADA/API</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#555B6C] mb-1">
                    Protocol
                  </label>
                  <input
                    type="text"
                    required
                    value={formProtocol}
                    onChange={(e) => setFormProtocol(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F2] border border-[#DCD8CC] rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#555B6C] mb-1">
                    Listening Port
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={65535}
                    required
                    value={formPort}
                    onChange={(e) => setFormPort(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F8F7F2] border border-[#DCD8CC] rounded-xl"
                  />
                </div>

                {editingHoneypot && (
                  <div>
                    <label className="block text-xs font-medium text-[#555B6C] mb-1">
                      Deployment Status
                    </label>
                    <select
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value as HoneypotStatus)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F2] border border-[#DCD8CC] rounded-xl"
                    >
                      <option value="active">Active</option>
                      <option value="isolated">Isolated</option>
                      <option value="paused">Paused</option>
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#555B6C] mb-1">
                  Endpoint / Isolated Host
                </label>
                <input
                  type="text"
                  required
                  value={formHost}
                  onChange={(e) => setFormHost(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F8F7F2] border border-[#DCD8CC] rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#555B6C] mb-1">
                  Container Isolation Network
                </label>
                <input
                  type="text"
                  required
                  value={formNetwork}
                  onChange={(e) => setFormNetwork(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F8F7F2] border border-[#DCD8CC] rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#555B6C] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F7F2] border border-[#DCD8CC] rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingHoneypot(null);
                    setAddOpen(false);
                  }}
                  className="px-4 py-2.5 text-sm font-medium text-[#555B6C] hover:text-[#20243A] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#4135C8] hover:bg-[#5849D6] rounded-xl cursor-pointer"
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
