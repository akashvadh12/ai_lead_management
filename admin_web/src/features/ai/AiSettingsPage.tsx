'use client';

import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, RefreshCw, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { fetchProviderModels, testAiConnection } from '@/lib/ai/client';
import {
  deleteAiApiKey,
  hasConfiguredApiKey,
  loadAiSettings,
  saveAiSettings,
  syncAiSettingsFromSql,
  type MaskedAiSettings,
} from '@/lib/ai/settings';
import { AI_PROVIDERS } from '@/lib/ai/types';

export function AiSettingsPage() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<MaskedAiSettings>(() => loadAiSettings());
  const [keyDraft, setKeyDraft] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [models, setModels] = useState<string[]>([...AI_PROVIDERS.gemini.fallbackModels]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [confirmClearKey, setConfirmClearKey] = useState(false);
  const [clearingKey, setClearingKey] = useState(false);

  useEffect(() => {
    void syncAiSettingsFromSql().then((synced) => setSettings(synced));
  }, []);

  const keyMeta = settings.maskedKeys.gemini;
  const configured = hasConfiguredApiKey(settings);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const synced = await saveAiSettings(settings, keyDraft);
      setSettings(synced);
      setKeyDraft('');
      toast('Gemini settings saved securely', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save Gemini settings', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleFetchModels() {
    setLoadingModels(true);
    try {
      const list = await fetchProviderModels({ candidateApiKey: keyDraft.trim() || undefined });
      setModels(list);
      toast(`Loaded ${list.length} Gemini models`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not load Gemini models', 'error');
    } finally {
      setLoadingModels(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    setTestResult(null);
    try {
      const reply = await testAiConnection({ settings, candidateApiKey: keyDraft.trim() || undefined });
      setTestResult(`Connected (${settings.analysisModel}): “${reply}”`);
      toast('Gemini connection verified on the server', 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Connection failed';
      setTestResult(`Error: ${message}`);
      toast(message, 'error');
    } finally {
      setTesting(false);
    }
  }

  async function handleClearKey() {
    setClearingKey(true);
    try {
      const synced = await deleteAiApiKey('gemini');
      setSettings(synced);
      setKeyDraft('');
      setTestResult(null);
      setConfirmClearKey(false);
      toast('Gemini API key removed', 'info');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not remove the key', 'error');
    } finally {
      setClearingKey(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">AI Settings</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Mobile and web share the same server-stored Gemini key and model settings. Keys are encrypted at rest and
          never sent back to the browser.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Google Gemini</CardTitle>
          <CardDescription>Audio transcription, meeting analysis, and project plan generation run securely on the server.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-5">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="gemini-key" className="text-xs font-medium text-[var(--text-muted)]">Gemini API key</label>
                <a href={AI_PROVIDERS.gemini.keyHelpUrl} target="_blank" rel="noreferrer" className="text-xs font-medium text-brand hover:underline">
                  Get API key ↗
                </a>
              </div>
              <div className="flex gap-2">
                <Input
                  id="gemini-key" type={showKey ? 'text' : 'password'}
                  placeholder={configured ? `Saved (${keyMeta?.masked}) — paste a new key to replace` : 'Paste Gemini API key'}
                  value={keyDraft}
                  onChange={(e) => setKeyDraft(e.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={showKey ? 'Hide API key' : 'Show API key'}
                  onClick={() => setShowKey((value) => !value)}
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
                {configured && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Remove Gemini API key"
                    onClick={() => setConfirmClearKey(true)}
                    title="Remove Gemini key"
                  >
                    <Trash2 className="h-4 w-4 text-[#d42a4f]" />
                  </Button>
                )}
              </div>
              {configured && <p className="text-xs text-emerald-600 dark:text-emerald-400"><ShieldCheck className="mr-1 inline h-3 w-3" />Saved {keyMeta?.masked}</p>}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-muted)]">Transcription model</label>
                <Select value={settings.transcriptionModel} onChange={(e) => setSettings({ ...settings, transcriptionModel: e.target.value })}>
                  {models.filter((model) => model.includes('transcribe')).map((model) => <option key={model} value={model}>{model}</option>)}
                  {!models.includes(settings.transcriptionModel) && <option value={settings.transcriptionModel}>{settings.transcriptionModel}</option>}
                </Select>
                <p className="text-xs text-[var(--text-muted)]">Recordings use batch transcription; Live API models require realtime audio streaming.</p>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-muted)]">Analysis model</label>
                <Select value={settings.analysisModel} onChange={(e) => setSettings({ ...settings, analysisModel: e.target.value })}>
                  {models.filter((model) => model.includes('flash') && !model.includes('transcribe')).map((model) => <option key={model} value={model}>{model}</option>)}
                  {!models.filter((model) => model.includes('flash') && !model.includes('transcribe')).includes(settings.analysisModel) && <option value={settings.analysisModel}>{settings.analysisModel}</option>}
                </Select>
              </div>
            </div>

            {testResult && (
              <div
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                  testResult.startsWith('Error:')
                    ? 'border-[#d42a4f]/30 bg-[#fde3e8] text-[#8d142f] dark:bg-[#4f1625] dark:text-[#f89dad]'
                    : 'border-emerald-500/30 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                }`}
              >
                {testResult.startsWith('Error:') ? (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                )}
                <span>{testResult}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={saving}><KeyRound className="h-3.5 w-3.5" />{saving ? 'Saving…' : 'Save Gemini settings'}</Button>
              <Button type="button" variant="outline" onClick={() => void handleFetchModels()} disabled={loadingModels}>
                <RefreshCw className={`h-3.5 w-3.5 ${loadingModels ? 'animate-spin' : ''}`} />Refresh models
              </Button>
              <Button type="button" variant="outline" onClick={() => void handleTest()} disabled={testing}>
                <Sparkles className="h-3.5 w-3.5" />{testing ? 'Testing…' : 'Test connection'}
              </Button>
              {configured && <Badge tone="success">Configured</Badge>}
            </div>
          </form>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmClearKey}
        onClose={() => setConfirmClearKey(false)}
        title="Remove Gemini API key?"
        description="Removing your saved API key will disable AI transcription, meeting analysis, and plan generation until you add a new key."
        confirmLabel="Remove key"
        busy={clearingKey}
        onConfirm={handleClearKey}
      />
    </div>
  );
}
