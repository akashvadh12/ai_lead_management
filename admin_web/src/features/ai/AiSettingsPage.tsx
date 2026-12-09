import { Bot, CheckCircle2, Eye, EyeOff, KeyRound, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { fetchProviderModels, testAiConnection } from '@/lib/ai/client';
import {
  deleteAiApiKey,
  getActiveApiKey,
  loadAiSettings,
  saveAiSettings,
  syncAiSettingsFromSql,
} from '@/lib/ai/settings';
import { AI_PROVIDERS, type AiProviderKey, type AiSettingsState } from '@/lib/ai/types';

const PROVIDER_KEYS = Object.keys(AI_PROVIDERS) as AiProviderKey[];

export function AiSettingsPage() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<AiSettingsState>(() => loadAiSettings());
  const [showKey, setShowKey] = useState(false);
  const [models, setModels] = useState<string[]>(() => [
    ...AI_PROVIDERS[loadAiSettings().provider].fallbackModels,
  ]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  useEffect(() => {
    void syncAiSettingsFromSql().then((synced) => {
      setSettings(synced);
      setModels([...AI_PROVIDERS[synced.provider].fallbackModels]);
    });
  }, []);

  const activeMeta = AI_PROVIDERS[settings.provider];
  const activeKey = getActiveApiKey(settings);

  function selectProvider(provider: AiProviderKey) {
    const meta = AI_PROVIDERS[provider];
    const next: AiSettingsState = {
      ...settings,
      provider,
      baseUrl: meta.defaultBaseUrl,
      transcriptionModel: meta.defaultModel,
      analysisModel: meta.defaultModel,
    };
    setSettings(next);
    setModels([...meta.fallbackModels]);
    setTestResult(null);
    void saveAiSettings(next).catch(() => {});
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await saveAiSettings(settings);
      toast('Encrypted BYOK settings synced to Firebase SQL Connect', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to save AI settings', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleFetchModels() {
    setLoadingModels(true);
    try {
      await saveAiSettings(settings);
      const list = await fetchProviderModels(settings);
      setModels(list);
      toast(`Loaded ${list.length} model(s) for ${activeMeta.label}`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not fetch models', 'error');
    } finally {
      setLoadingModels(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    setTestResult(null);
    try {
      await saveAiSettings(settings);
      const reply = await testAiConnection(settings);
      setTestResult(`Connected (${activeMeta.label} · ${settings.analysisModel}): "${reply}"`);
      toast('AI connection verified', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Connection failed';
      setTestResult(`Error: ${msg}`);
      toast(msg, 'error');
    } finally {
      setTesting(false);
    }
  }

  async function handleClearKey() {
    try {
      await deleteAiApiKey(settings.provider);
      setSettings({
        ...settings,
        apiKeys: { ...settings.apiKeys, [settings.provider]: '' },
      });
      setTestResult(null);
      toast(`Removed ${activeMeta.label} API key`, 'info');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not remove key', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">AI Providers (BYOK)</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Keys are encrypted with AES-256-GCM (random salt + your User ID + server master secret) in Firebase SQL
          Connect and synced automatically with your mobile app.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {PROVIDER_KEYS.map((key) => {
          const meta = AI_PROVIDERS[key];
          const active = settings.provider === key;
          const hasKey = Boolean(settings.apiKeys[key]?.trim());
          return (
            <button
              key={key}
              type="button"
              onClick={() => selectProvider(key)}
              className={`surface-card rounded-2xl p-4 text-left transition-all cursor-pointer ${
                active ? 'ring-2 ring-brand border-brand/50' : 'hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[var(--text-primary)]">{meta.label}</span>
                {hasKey ? <Badge tone="success">Encrypted &amp; Synced</Badge> : <Badge tone="neutral">No key</Badge>}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge tone="brand">Analysis</Badge>
                {meta.supportsAudioTranscription ? (
                  <Badge tone="magenta">
                    {meta.speechToTextModel ? `Audio (${meta.speechToTextModel})` : 'Native Audio'}
                  </Badge>
                ) : (
                  <Badge tone="neutral">Text / Analysis only</Badge>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-brand" />
            Configure {activeMeta.label}
          </CardTitle>
          <CardDescription>
            Stored encrypted in PostgreSQL (SQL Connect). Non-Gemini endpoints route through the stateless Firebase
            proxy for browser CORS compatibility.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[var(--text-muted)]">
                  {activeMeta.label} API Key
                </label>
                {activeMeta.keyHelpUrl && (
                  <a
                    href={activeMeta.keyHelpUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium text-brand hover:underline"
                  >
                    Get API key ↗
                  </a>
                )}
              </div>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    type={showKey ? 'text' : 'password'}
                    placeholder={`Paste your ${activeMeta.label} API key…`}
                    value={settings.apiKeys[settings.provider] ?? ''}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        apiKeys: { ...settings.apiKeys, [settings.provider]: e.target.value },
                      })
                    }
                  />
                </div>
                <Button type="button" variant="outline" size="icon" onClick={() => setShowKey((s) => !s)}>
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
                {activeKey && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => void handleClearKey()}
                    title="Remove key"
                  >
                    <Trash2 className="h-4 w-4 text-[#d42a4f]" />
                  </Button>
                )}
              </div>
            </div>

            {(settings.provider === 'custom' || activeMeta.defaultBaseUrl) && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-muted)]">Base URL</label>
                <Input
                  placeholder="https://api.openai.com/v1"
                  value={settings.baseUrl}
                  onChange={(e) => setSettings({ ...settings, baseUrl: e.target.value })}
                />
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-muted)]">Transcription Model</label>
                <Select
                  value={models.includes(settings.transcriptionModel) ? settings.transcriptionModel : '__custom__'}
                  onChange={(e) => {
                    if (e.target.value !== '__custom__') {
                      setSettings({ ...settings, transcriptionModel: e.target.value });
                    }
                  }}
                >
                  {models.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                  {!models.includes(settings.transcriptionModel) && (
                    <option value="__custom__">{settings.transcriptionModel}</option>
                  )}
                </Select>
                <Input
                  placeholder="Custom model ID"
                  value={settings.transcriptionModel}
                  onChange={(e) => setSettings({ ...settings, transcriptionModel: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-muted)]">Analysis &amp; Overview Model</label>
                <Select
                  value={models.includes(settings.analysisModel) ? settings.analysisModel : '__custom__'}
                  onChange={(e) => {
                    if (e.target.value !== '__custom__') {
                      setSettings({ ...settings, analysisModel: e.target.value });
                    }
                  }}
                >
                  {models.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                  {!models.includes(settings.analysisModel) && (
                    <option value="__custom__">{settings.analysisModel}</option>
                  )}
                </Select>
                <Input
                  placeholder="Custom model ID"
                  value={settings.analysisModel}
                  onChange={(e) => setSettings({ ...settings, analysisModel: e.target.value })}
                />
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
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{testResult}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <Button type="submit" disabled={saving}>
                <KeyRound className="h-3.5 w-3.5" />
                {saving ? 'Encrypting & Syncing…' : 'Save & Encrypt Key'}
              </Button>
              <Button type="button" variant="outline" onClick={() => void handleFetchModels()} disabled={loadingModels}>
                <RefreshCw className={`h-3.5 w-3.5 ${loadingModels ? 'animate-spin' : ''}`} />
                Fetch Live Models
              </Button>
              <Button type="button" variant="outline" onClick={() => void handleTest()} disabled={testing}>
                <Sparkles className="h-3.5 w-3.5" />
                {testing ? 'Testing…' : 'Test Connection'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
