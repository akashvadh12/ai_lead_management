'use client';

import {
  Activity, AlertCircle, ArrowDown, ArrowUp, Check, CheckCircle2, ChevronDown, CircleHelp, Eye, EyeOff, ExternalLink,
  GripVertical, KeyRound, Plus, RefreshCw, RotateCcw, Save, ShieldCheck, Sparkles, Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useOrg } from '@/features/organizations/useOrg';
import { fetchProviderModels, testAiConnection } from '@/lib/ai/client';
import {
  addAiBackupKey,
  deleteAiApiKey,
  hasConfiguredApiKey,
  loadAiSettings,
  reorderAiApiKeys,
  removeAiApiKeyAt,
  saveAiSettings,
  syncAiSettingsFromSql,
  type MaskedAiSettings,
} from '@/lib/ai/settings';
import { AI_PROVIDERS } from '@/lib/ai/types';

function ModelPicker({ id, label, value, options, onChange }: {
  id: string;
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const list = options.includes(value) ? options : [value, ...options];

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-options`}
        onClick={() => setOpen((current) => !current)}
        className={`group flex min-h-[58px] w-full items-center justify-between gap-3 rounded-xl border bg-[var(--bg-card)] px-3.5 py-2.5 text-left shadow-sm transition-all duration-200 ease-out hover:border-blue-400 hover:shadow-md hover:shadow-blue-500/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 ${open ? 'border-blue-500 ring-2 ring-blue-500/15' : 'border-[var(--border-strong)]'}`}
      >
        <span className="min-w-0">
          <span className="mb-0.5 block text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">{label}</span>
          <span className="block truncate font-mono text-[13px] font-medium text-[var(--text-primary)]">{value}</span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-200 ${open ? 'rotate-180 text-blue-600' : 'group-hover:text-[var(--text-primary)]'}`} />
      </button>
      <div
        id={`${id}-options`}
        role="listbox"
        aria-label={`${label} options`}
        aria-hidden={!open}
        className={`absolute inset-x-0 top-[calc(100%+8px)] z-40 origin-top rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1.5 shadow-xl shadow-slate-950/10 transition-all duration-200 ease-out motion-reduce:transition-none ${open ? 'visible translate-y-0 scale-100 opacity-100' : 'invisible -translate-y-1 scale-[0.98] opacity-0'}`}
      >
        <div className="max-h-56 space-y-1 overflow-y-auto">
          {list.map((model) => {
            const selected = model === value;
            return <button
              key={model}
              type="button"
              role="option"
              aria-selected={selected}
              tabIndex={open ? 0 : -1}
              onClick={() => { onChange(model); setOpen(false); }}
              className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-all duration-150 hover:translate-x-0.5 ${selected ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-200' : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'}`}
            >
              <span className="min-w-0"><span className="block truncate font-mono text-xs font-medium">{model}</span><span className="mt-0.5 block text-[10px] text-[var(--text-muted)]">{model === value ? 'Currently selected' : 'Gemini model'}</span></span>
              {selected && <Check className="h-4 w-4 shrink-0 text-blue-600" />}
            </button>;
          })}
          {list.length === 0 && <p className="px-3 py-4 text-xs text-[var(--text-muted)]">No models available. Use Sync models to refresh.</p>}
        </div>
      </div>
    </div>
  );
}

export function AiSettingsPage() {
  const { toast } = useToast();
  const { activeOrgId } = useOrg();
  const [settings, setSettings] = useState<MaskedAiSettings>(() => loadAiSettings());
  const [keyDraft, setKeyDraft] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [models, setModels] = useState<string[]>([...AI_PROVIDERS.gemini.fallbackModels]);
  const [saving, setSaving] = useState(false);
  const [mutatingKey, setMutatingKey] = useState(false);
  const [draggingKeyIndex, setDraggingKeyIndex] = useState<number | null>(null);
  const [dropKeyIndex, setDropKeyIndex] = useState<number | null>(null);
  const [testing, setTesting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [confirmClearKey, setConfirmClearKey] = useState(false);
  const [clearingKey, setClearingKey] = useState(false);

  useEffect(() => {
    let mounted = true;
    void syncAiSettingsFromSql(activeOrgId).then((synced) => { if (mounted) setSettings(synced); });
    return () => { mounted = false; };
  }, [activeOrgId]);

  const keyMeta = settings.maskedKeys.gemini;
  const maskedKeys = keyMeta?.maskedList?.length ? keyMeta.maskedList : keyMeta?.masked ? [keyMeta.masked] : [];
  const keySources = keyMeta?.keySources ?? [];
  const manageableKeyCount = keyMeta?.manageableKeyCount ?? maskedKeys.filter((_, idx) => (keySources[idx] ?? 'personal') !== 'server').length;
  const configured = hasConfiguredApiKey(settings);
  const connectionLabel = testResult?.startsWith('Connected')
    ? 'Connection verified'
    : configured
      ? 'API key configured'
      : 'Setup required';

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const synced = await saveAiSettings(settings, keyDraft, activeOrgId);
      setSettings(synced);
      setKeyDraft('');
      toast('Gemini settings saved securely', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save Gemini settings', 'error');
    } finally { setSaving(false); }
  }

  async function handleAddKey() {
    const clean = keyDraft.trim();
    if (!clean) return;
    setMutatingKey(true);
    try {
      const synced = await addAiBackupKey('gemini', clean, activeOrgId);
      setSettings(synced);
      setKeyDraft('');
      toast(configured ? 'Backup Gemini API key added for organization' : 'Primary Gemini API key saved for organization', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not add Gemini API key', 'error');
    } finally { setMutatingKey(false); }
  }

  async function handleRemoveKeyAt(index: number) {
    setMutatingKey(true);
    try {
      const synced = await removeAiApiKeyAt('gemini', index, activeOrgId);
      setSettings(synced); setTestResult(null);
      toast('Gemini API key removed', 'info');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not remove the key', 'error');
    } finally { setMutatingKey(false); }
  }

  async function handleReorderKeys(fromIndex: number, toIndex: number) {
    if (fromIndex === toIndex) return;
    if (fromIndex < 0 || toIndex < 0 || fromIndex >= manageableKeyCount || toIndex >= manageableKeyCount) return;
    setMutatingKey(true);
    try {
      const order = Array.from({ length: manageableKeyCount }, (_, index) => index);
      const [moved] = order.splice(fromIndex, 1);
      order.splice(toIndex, 0, moved!);
      const synced = await reorderAiApiKeys('gemini', order, activeOrgId);
      setSettings(synced);
      toast('API key order updated', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not reorder API keys', 'error');
    } finally { setMutatingKey(false); setDraggingKeyIndex(null); setDropKeyIndex(null); }
  }

  async function handleSync() {
    setSyncing(true);
    try {
      const [synced, list] = await Promise.all([
        syncAiSettingsFromSql(activeOrgId),
        fetchProviderModels({ candidateApiKey: keyDraft.trim() || undefined }),
      ]);
      setSettings(synced); setModels(list);
      toast('Settings and Gemini models synced', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not sync AI settings', 'error');
    } finally { setSyncing(false); }
  }

  async function handleTest() {
    setTesting(true); setTestResult(null);
    try {
      const reply = await testAiConnection({ settings, candidateApiKey: keyDraft.trim() || undefined });
      setTestResult(`Connected (${settings.analysisModel}): “${reply}”`);
      toast('Gemini connection verified on the server', 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Connection failed';
      setTestResult(`Error: ${message}`); toast(message, 'error');
    } finally {
      const synced = await syncAiSettingsFromSql(activeOrgId);
      setSettings(synced);
      setTesting(false);
    }
  }

  async function handleClearKey() {
    setClearingKey(true);
    try {
      const synced = await deleteAiApiKey('gemini', activeOrgId);
      setSettings(synced); setKeyDraft(''); setTestResult(null); setConfirmClearKey(false);
      toast('All organization Gemini API keys removed', 'info');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not remove keys', 'error');
    } finally { setClearingKey(false); }
  }

  function resetModelDefaults() {
    setSettings((current) => ({
      ...current,
      transcriptionModel: AI_PROVIDERS.gemini.transcriptionModel,
      analysisModel: AI_PROVIDERS.gemini.defaultModel,
    }));
    setTestResult(null);
    toast('Default model choices selected. Save to apply them.', 'info');
  }

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-5 pb-24">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">AI Settings</h1>
            <Badge tone="neutral">Gemini</Badge>
          </div>
          <p className="max-w-3xl text-sm text-[var(--text-muted)]">
            Manage server-side API keys, choose transcription and analysis models, and verify your connection.
          </p>
        </div>
        <a href={AI_PROVIDERS.gemini.keyHelpUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563eb] hover:underline dark:text-[#60a5fa]">
          Get a Gemini API key <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </header>

      <section aria-label="AI configuration status" className="grid gap-px overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--border-subtle)] sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex min-h-14 items-center gap-2.5 bg-[var(--bg-card)] px-4 py-3">
          {testResult?.startsWith('Connected') || configured ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" /> : <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />}
          <span className="text-xs text-[var(--text-muted)]">Status</span><strong className="truncate text-xs font-semibold">{connectionLabel}</strong>
        </div>
        <div className="flex min-h-14 items-center gap-2.5 bg-[var(--bg-card)] px-4 py-3">
          <KeyRound className="h-4 w-4 shrink-0 text-[var(--text-muted)]" /><span className="text-xs text-[var(--text-muted)]">Active keys</span><strong className="text-xs font-semibold">{maskedKeys.length}</strong>
        </div>
        <div className="flex min-h-14 min-w-0 items-center gap-2.5 bg-[var(--bg-card)] px-4 py-3">
          <Activity className="h-4 w-4 shrink-0 text-[var(--text-muted)]" /><span className="text-xs text-[var(--text-muted)]">Transcription</span><strong className="truncate text-xs font-semibold">{settings.transcriptionModel}</strong>
        </div>
        <div className="flex min-h-14 min-w-0 items-center gap-2.5 bg-[var(--bg-card)] px-4 py-3">
          <Sparkles className="h-4 w-4 shrink-0 text-[var(--text-muted)]" /><span className="text-xs text-[var(--text-muted)]">Analysis</span><strong className="truncate text-xs font-semibold">{settings.analysisModel}</strong>
        </div>
      </section>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid items-start gap-4 xl:grid-cols-[1.2fr_0.9fr]">
          <Card className="min-w-0">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-3">
                <div><CardTitle>Google Gemini API keys</CardTitle><CardDescription className="mt-1">Primary and backup keys are encrypted on the server and tried in priority order.</CardDescription></div>
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {maskedKeys.length > 0 ? <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)]">
                <div className="hidden grid-cols-[minmax(0,1fr)_auto_auto] gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)] sm:grid">
                  <span>Gemini key</span><span>Status · priority</span><span className="text-right">Actions</span>
                </div>
                <div className="divide-y divide-[var(--border-subtle)]">
                  {maskedKeys.map((masked, index) => {
                    const source = keySources[index] ?? 'organization';
                    const isServer = source === 'server';
                    const isManageable = !isServer && index < manageableKeyCount;
                    const usage = keyMeta?.keyUsage?.[index];
                    const status = usage?.status ?? 'unused';
                    const statusLabel = status === 'rate_limited' ? 'Rate limit reached' : status === 'used' ? 'Used' : 'Never used';
                    const statusColor = status === 'rate_limited' ? 'bg-red-500' : status === 'used' ? 'bg-amber-400' : 'bg-emerald-500';
                    const statusDate = usage?.lastUsedAt ? ` · Last used ${new Date(usage.lastUsedAt).toLocaleString()}` : '';
                    return <div key={`${masked}-${index}`} draggable={isManageable && !mutatingKey} onDragStart={(event) => { if (!isManageable) return; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', String(index)); setDraggingKeyIndex(index); }} onDragOver={(event) => { if (!isManageable) return; event.preventDefault(); setDropKeyIndex(index); }} onDragLeave={() => setDropKeyIndex((current) => current === index ? null : current)} onDrop={(event) => { if (!isManageable) return; event.preventDefault(); const from = Number(event.dataTransfer.getData('text/plain')); if (Number.isInteger(from)) void handleReorderKeys(from, index); setDropKeyIndex(null); }} onDragEnd={() => { setDraggingKeyIndex(null); setDropKeyIndex(null); }} className={`grid grid-cols-1 items-center gap-2 px-3 py-2.5 transition-colors sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-3 ${draggingKeyIndex === index ? 'bg-blue-50 opacity-50 dark:bg-blue-950/30' : dropKeyIndex === index ? 'bg-emerald-50 ring-2 ring-inset ring-emerald-400 dark:bg-emerald-950/30' : 'hover:bg-[var(--bg-elevated)]/45'}`}>
                      <span className="flex min-w-0 items-center gap-2">
                        {isManageable ? <button type="button" draggable={false} aria-label={`Drag to reorder key ${index + 1}`} title="Drag this row to reorder keys" className="cursor-grab touch-none text-[var(--text-muted)] active:cursor-grabbing"><GripVertical className="h-4 w-4" /></button> : <span className="w-4 shrink-0" />}
                        <span className="min-w-0 truncate font-mono text-xs text-[var(--text-primary)]">{masked}</span>
                        <span role="img" aria-label={statusLabel} title={`${statusLabel}${statusDate}`} className={`h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white dark:ring-slate-900 ${statusColor}`} />
                      </span>
                      <span className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={index === 0 ? 'success' : 'neutral'}>{index === 0 ? 'Primary' : `Backup ${index}`}</Badge>
                        {source === 'organization' && <Badge tone="brand">Organization</Badge>}
                        {isServer && <Badge tone="neutral">Server backup</Badge>}
                      </span>
                      <span className="flex items-center justify-end gap-1">
                        {isManageable ? <>
                          {manageableKeyCount > 1 && <>
                            <Button type="button" size="icon" variant="ghost" disabled={mutatingKey || index === 0} aria-label={`Move key ${index + 1} up`} title="Move up" onClick={() => void handleReorderKeys(index, index - 1)}><ArrowUp className="h-3.5 w-3.5" /></Button>
                            <Button type="button" size="icon" variant="ghost" disabled={mutatingKey || index >= manageableKeyCount - 1} aria-label={`Move key ${index + 1} down`} title="Move down" onClick={() => void handleReorderKeys(index, index + 1)}><ArrowDown className="h-3.5 w-3.5" /></Button>
                          </>}
                          <Button type="button" size="icon" variant="ghost" disabled={mutatingKey} aria-label={`Remove ${index === 0 ? 'primary' : `backup ${index}`} Gemini API key`} onClick={() => manageableKeyCount === 1 ? setConfirmClearKey(true) : void handleRemoveKeyAt(index)} title="Remove key"><Trash2 className="h-4 w-4 text-red-500" /></Button>
                        </> : <span className="text-[11px] text-[var(--text-muted)]">Env backup</span>}
                      </span>
                    </div>;
                  })}
                </div>
              </div> : <div className="flex items-start gap-2.5 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)]/35 p-3.5 text-xs text-[var(--text-muted)]"><CircleHelp className="mt-0.5 h-4 w-4 shrink-0" /><span>No Gemini API key is configured. Add a key to enable transcription, analysis, and plan generation.</span></div>}

              {maskedKeys.length > 0 && <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10px] text-[var(--text-muted)]"><span className="font-semibold">Usage:</span><span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-emerald-500" />Never used</span><span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-amber-400" />Used</span><span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-red-500" />Rate limit reached</span><span>Updates after AI requests and connection tests.</span></div>}

              <div className="space-y-2">
                <label htmlFor="gemini-key" className="text-xs font-semibold text-[var(--text-primary)]">Add {configured ? 'backup' : 'primary'} key</label>
                <div className="flex flex-wrap gap-2">
                  <div className="relative min-w-[220px] flex-1">
                    <Input id="gemini-key" type={showKey ? 'text' : 'password'} autoComplete="off" placeholder="Paste a Gemini API key" value={keyDraft} onChange={(event) => setKeyDraft(event.target.value)} className="pr-10" />
                    <button type="button" aria-label={showKey ? 'Hide API key' : 'Show API key'} onClick={() => setShowKey((value) => !value)} className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]">{showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                  </div>
                  <Button type="button" variant="solid" disabled={!keyDraft.trim() || mutatingKey} onClick={() => void handleAddKey()}><Plus className="h-4 w-4" />{mutatingKey ? 'Adding…' : 'Add key'}</Button>
                  {manageableKeyCount > 0 && <Button type="button" variant="ghost" disabled={mutatingKey} onClick={() => setConfirmClearKey(true)}>Remove all keys</Button>}
                </div>
                <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">Keys added here are encrypted on the server and saved to your active organization so every member on web and mobile can use, add, and reorder them.</p>
              </div>
              {maskedKeys.length > 1 && <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"><CheckCircle2 className="h-3 w-3" />Automatic failover ready across {maskedKeys.length} keys</div>}
            </CardContent>
          </Card>

          <Card className="min-w-0">
            <CardHeader className="pb-3"><CardTitle>Model configuration</CardTitle><CardDescription>Choose the models used for audio transcription and meeting analysis.</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2"><label htmlFor="transcription-model" className="text-xs font-semibold">Transcription model</label><Badge tone="brand">Audio</Badge></div>
                <ModelPicker id="transcription-model" label="Selected transcription model" value={settings.transcriptionModel} options={models.filter((model) => model.includes('transcribe'))} onChange={(value) => setSettings((current) => ({ ...current, transcriptionModel: value }))} />
                <p className="text-[11px] text-[var(--text-muted)]">Used for uploaded and recorded audio transcription.</p>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2"><label htmlFor="analysis-model" className="text-xs font-semibold">Analysis model</label><Badge tone="neutral">Summaries &amp; plans</Badge></div>
                <ModelPicker id="analysis-model" label="Selected analysis model" value={settings.analysisModel} options={models.filter((model) => model.includes('flash') && !model.includes('transcribe'))} onChange={(value) => setSettings((current) => ({ ...current, analysisModel: value }))} />
                <p className="text-[11px] text-[var(--text-muted)]">Used for meeting insights, project plans, and transcript tools.</p>
              </div>
              <div className="rounded-xl bg-[var(--bg-elevated)]/55 p-3 text-[11px] leading-relaxed text-[var(--text-muted)]">Model choices apply to server AI work across workspace applications after you save.</div>
            </CardContent>
          </Card>
        </div>

        {testResult && <div role="status" className={`flex items-start gap-2 rounded-xl border px-3.5 py-3 text-xs ${testResult.startsWith('Error:') ? 'border-red-500/30 bg-red-50 text-red-800 dark:bg-red-950/50 dark:text-red-300' : 'border-emerald-500/30 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'}`}>
          {testResult.startsWith('Error:') ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}<span className="min-w-0 break-words">{testResult}</span>
        </div>}

        <div className="sticky bottom-2 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/95 p-3 shadow-lg shadow-black/5 backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="solid" disabled={saving}><Save className="h-3.5 w-3.5" />{saving ? 'Saving…' : 'Save changes'}</Button>
            <Button type="button" variant="outline" onClick={() => void handleTest()} disabled={testing}><Sparkles className="h-3.5 w-3.5" />{testing ? 'Testing…' : 'Test connection'}</Button>
            <Button type="button" variant="outline" onClick={() => void handleSync()} disabled={syncing}><RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />{syncing ? 'Syncing…' : 'Sync models'}</Button>
            <Button type="button" variant="ghost" onClick={resetModelDefaults}><RotateCcw className="h-3.5 w-3.5" />Reset model defaults</Button>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]"><ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />Keys encrypted on the server</span>
        </div>
      </form>

      <ConfirmDialog open={confirmClearKey} onClose={() => setConfirmClearKey(false)} title={maskedKeys.length > 1 ? 'Remove all Gemini API keys?' : 'Remove Gemini API key?'} description="Removing your saved API keys will disable AI transcription, meeting analysis, and plan generation until you add a new key." confirmLabel={maskedKeys.length > 1 ? 'Remove all keys' : 'Remove key'} busy={clearingKey} onConfirm={handleClearKey} />
    </div>
  );
}
