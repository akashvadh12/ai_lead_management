'use client';

import { resolveSpeakerDisplayName, isMeSpeaker, type SpeakerMap } from '@/lib/speakers';

type Seg = { speaker?: string; text?: string; start?: string | number; end?: string | number };

export function SpeakerChatTranscript(props: {
  segments: Seg[];
  speakerMap?: SpeakerMap;
  currentUserId?: string | null;
  onSpeakerClick?: (speakerId: string) => void;
}) {
  const { segments, speakerMap, currentUserId, onSpeakerClick } = props;
  if (!segments.length) return <p className="text-sm text-muted-foreground">No segments.</p>;

  return (
    <div className="flex flex-col gap-3 py-2">
      {segments.map((s, i) => {
        const id = String(s.speaker ?? '').trim();
        const mine = isMeSpeaker(speakerMap?.[id], currentUserId ?? null);
        const name = resolveSpeakerDisplayName(speakerMap, id) || id || 'Speaker';
        return (
          <div key={i} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
            {id ? (
              <button
                type="button"
                className="mb-1 px-1 text-xs font-semibold text-muted-foreground hover:underline"
                onClick={() => onSpeakerClick?.(id)}
              >
                {name}
              </button>
            ) : null}
            <div
              className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${
                mine ? 'rounded-br-sm bg-primary/15' : 'rounded-bl-sm bg-muted'
              }`}
            >
              <div className="whitespace-pre-wrap">{s.text}</div>
              {s.start != null && String(s.start) !== '' ? (
                <div className="mt-1 text-[10px] text-muted-foreground">{String(s.start)}</div>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
