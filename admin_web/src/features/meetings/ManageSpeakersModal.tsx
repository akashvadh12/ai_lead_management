'use client';

import { Check, Merge, RotateCcw, User, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { apiGet } from '@/lib/api/client';
import type { TranscriptData } from '@/lib/ai/types';
import {
  mergeSpeakers,
  normalizeTranscriptSpeakers,
  resolveSpeakerDisplayName,
  type SpeakerMap,
  type SpeakerMapEntry,
} from '@/lib/speakers';

interface MemberOption {
  userId: string;
  name: string;
  email: string;
  role: string;
  status: string;
}

interface LeadOption {
  id: string;
  name: string;
  companyName?: string;
}

export function ManageSpeakersModal({
  open,
  onClose,
  organizationId,
  transcript,
  initialSpeakerId,
  currentUser,
  saving,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  organizationId: string;
  transcript: TranscriptData | null;
  initialSpeakerId?: string | null;
  currentUser: { uid: string; name: string } | null;
  saving?: boolean;
  onSave: (next: {
    speakerMap: SpeakerMap;
    segments: TranscriptData['segments'];
    speakers: string[];
  }) => Promise<void> | void;
}) {
  const [speakerMap, setSpeakerMap] = useState<SpeakerMap>({});
  const [segments, setSegments] = useState<TranscriptData['segments']>([]);
  const [speakers, setSpeakers] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [customName, setCustomName] = useState('');
  const [mergeTarget, setMergeTarget] = useState('');
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [leads, setLeads] = useState<LeadOption[]>([]);

  useEffect(() => {
    if (!open || !transcript?.segments?.length) return;
    const base = normalizeTranscriptSpeakers({
      segments: transcript.segments,
      speakers: transcript.speakers,
      speakerMap: (transcript.speakerMap ?? {}) as SpeakerMap,
    });
    setSpeakerMap(base.speakerMap);
    setSegments(base.segments);
    setSpeakers(base.speakers);
    const first =
      initialSpeakerId && base.speakers.includes(initialSpeakerId)
        ? initialSpeakerId
        : (base.speakers[0] ?? '');
    setSelectedId(first);
    setCustomName(first ? (base.speakerMap[first]?.displayName ?? '') : '');
    setMergeTarget('');
  }, [open, transcript, initialSpeakerId]);

  useEffect(() => {
    if (!open || !organizationId) return;
    let cancelled = false;
    void Promise.allSettled([
      apiGet<{ members: MemberOption[] }>(`/organizations/${organizationId}/members`),
      apiGet<{ items: LeadOption[] }>(`/organizations/${organizationId}/leads?limit=50`),
    ]).then(([mRes, lRes]) => {
      if (cancelled) return;
      if (mRes.status === 'fulfilled') {
        setMembers((mRes.value.members ?? []).filter((m) => m.status === 'active'));
      }
      if (lRes.status === 'fulfilled') {
        setLeads(lRes.value.items ?? []);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, organizationId]);

  const sampleBySpeaker = useMemo(() => {
    const map: Record<string, string> = {};
    for (const seg of segments) {
      if (!seg.speaker || map[seg.speaker]) continue;
      const text = seg.text?.trim();
      if (text) map[seg.speaker] = text;
    }
    return map;
  }, [segments]);

  function selectSpeaker(id: string) {
    setSelectedId(id);
    setCustomName(speakerMap[id]?.displayName ?? '');
    setMergeTarget('');
  }

  function assignSpeaker(entry: Omit<SpeakerMapEntry, 'label'>) {
    if (!selectedId) return;
    const prev = speakerMap[selectedId];
    setSpeakerMap((cur) => ({
      ...cur,
      [selectedId]: {
        label: prev?.label || selectedId,
        displayName: entry.displayName,
        type: entry.type,
        refId: entry.refId,
      },
    }));
    setCustomName(entry.displayName);
  }

  function clearSpeaker() {
    if (!selectedId) return;
    const prev = speakerMap[selectedId];
    setSpeakerMap((cur) => ({
      ...cur,
      [selectedId]: {
        label: prev?.label || selectedId,
        displayName: '',
        type: 'custom',
        refId: null,
      },
    }));
    setCustomName('');
  }

  function applyMerge() {
    if (!selectedId || !mergeTarget || selectedId === mergeTarget) return;
    const merged = mergeSpeakers(speakerMap, segments, selectedId, mergeTarget);
    const nextSpeakers = Array.from(new Set(merged.segments.map((s) => s.speaker).filter(Boolean)));
    setSpeakerMap(merged.speakerMap);
    setSegments(merged.segments);
    setSpeakers(nextSpeakers);
    selectSpeaker(mergeTarget);
  }

  const otherSpeakers = speakers.filter((id) => id !== selectedId);
  const selectedEntry = selectedId ? speakerMap[selectedId] : undefined;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Manage speakers"
      subtitle="Assign real names to Speaker 1, Speaker 2, and others across all transcript languages."
      maxWidth="max-w-2xl"
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="solid"
            disabled={saving || speakers.length === 0}
            onClick={() => void onSave({ speakerMap, segments, speakers })}
          >
            {saving ? 'Saving…' : 'Save speakers'}
          </Button>
        </>
      }
    >
      {speakers.length === 0 ? (
        <p className="py-4 text-sm text-[var(--text-muted)]">No speakers detected in this transcript.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-[0.95fr_1.15fr]">
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Detected speakers ({speakers.length})
            </div>
            <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
              {speakers.map((id) => {
                const active = id === selectedId;
                const entry = speakerMap[id];
                const resolved = resolveSpeakerDisplayName(speakerMap, id);
                const sample = sampleBySpeaker[id];
                const isNamed = Boolean(entry?.displayName?.trim());
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => selectSpeaker(id)}
                    className={`w-full rounded-xl border p-2.5 text-left transition ${
                      active
                        ? 'border-brand bg-brand/5 ring-1 ring-brand/30'
                        : 'border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-[var(--text-primary)]">{resolved}</span>
                      <Badge tone={isNamed ? 'success' : 'neutral'}>
                        {entry?.label && entry.label !== resolved ? entry.label : isNamed ? entry?.type : 'Unassigned'}
                      </Badge>
                    </div>
                    {sample ? (
                      <p className="mt-1 line-clamp-2 text-xs text-[var(--text-muted)]">“{sample}”</p>
                    ) : (
                      <p className="mt-1 text-xs text-[var(--text-muted)]">{id}</p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {selectedId && (
            <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/30 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    Assign {selectedEntry?.label || selectedId}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Current: {resolveSpeakerDisplayName(speakerMap, selectedId)}
                  </div>
                </div>
                {selectedEntry?.displayName ? (
                  <Button type="button" size="sm" variant="ghost" onClick={clearSpeaker}>
                    <RotateCcw className="h-3.5 w-3.5" /> Clear
                  </Button>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="speaker-custom-name" className="text-xs font-semibold text-[var(--text-primary)]">
                  Custom name
                </label>
                <div className="flex gap-2">
                  <Input
                    id="speaker-custom-name"
                    placeholder="e.g. Rahul Sharma or Client"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && customName.trim()) {
                        e.preventDefault();
                        assignSpeaker({ displayName: customName.trim(), type: 'custom', refId: null });
                      }
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="solid"
                    disabled={!customName.trim()}
                    onClick={() =>
                      assignSpeaker({ displayName: customName.trim(), type: 'custom', refId: null })
                    }
                  >
                    <Check className="h-3.5 w-3.5" /> Apply
                  </Button>
                </div>
              </div>

              {currentUser && (
                <button
                  type="button"
                  onClick={() =>
                    assignSpeaker({
                      displayName: currentUser.name,
                      type: 'user',
                      refId: currentUser.uid,
                    })
                  }
                  className="flex w-full items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-left text-xs font-medium hover:border-brand"
                >
                  <span className="flex items-center gap-2">
                    <User className="h-3.5 w-3.5 text-brand" />
                    <span>{currentUser.name} (Me)</span>
                  </span>
                  {selectedEntry?.type === 'user' && selectedEntry.refId === currentUser.uid && (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  )}
                </button>
              )}

              {members.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    <Users className="h-3 w-3" /> Team members
                  </div>
                  <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                    {members.map((m) => {
                      const label = m.name || m.email;
                      const picked = selectedEntry?.type === 'user' && selectedEntry.refId === m.userId;
                      return (
                        <button
                          key={m.userId}
                          type="button"
                          onClick={() =>
                            assignSpeaker({ displayName: label, type: 'user', refId: m.userId })
                          }
                          className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                            picked
                              ? 'border-brand bg-brand/10 font-semibold text-brand'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-brand/50'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {leads.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    Clients / Leads
                  </div>
                  <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                    {leads.map((l) => {
                      const picked = selectedEntry?.type === 'lead' && selectedEntry.refId === l.id;
                      return (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() =>
                            assignSpeaker({ displayName: l.name, type: 'lead', refId: l.id })
                          }
                          className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                            picked
                              ? 'border-brand bg-brand/10 font-semibold text-brand'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-brand/50'
                          }`}
                        >
                          {l.name}
                          {l.companyName ? ` · ${l.companyName}` : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {otherSpeakers.length > 0 && (
                <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    <Merge className="h-3 w-3" /> Merge into another speaker
                  </div>
                  <div className="flex gap-2">
                    <Select
                      className="h-9 text-xs"
                      value={mergeTarget}
                      onChange={(e) => setMergeTarget(e.target.value)}
                    >
                      <option value="">Choose target speaker…</option>
                      {otherSpeakers.map((id) => (
                        <option key={id} value={id}>
                          {resolveSpeakerDisplayName(speakerMap, id)} ({speakerMap[id]?.label || id})
                        </option>
                      ))}
                    </Select>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!mergeTarget}
                      onClick={applyMerge}
                    >
                      Merge
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
