# Client ask cards: design

## Intent
Meeting insights are too shallow. For every thing the client asked for, the team needs to see what
they said, how it should work and look, what to do next, and what is still unclear. Web must show
everything the app shows.

## Approaches considered
1. Ask for more in the existing single analysis call. Cheapest, stays shallow on long meetings.
2. **Separate deep pass over the whole transcript (chosen).** A few more AI calls; covers the whole meeting.
3. Short list first, details on tap. Cheapest, but reports only hold details someone opened.

## Design
- Transcript is read in ~15 minute sections. Each section yields asks with a verbatim quote.
- One merge call combines repeats; later statements win. It only references section asks by number,
  so quotes and times come from checked data, never from the merge step.
- A quote not found in the transcript is dropped (no quote, no time).
- Asks the merge step leaves out are kept as they were. If merge fails, section asks are used.
- A section that fails is reported on screen as a time range. If all fail, the run is `failed`.
- Stored in `aiAnalyses.analysis.clientAsks` (no schema change).
  `status`: generating | ready | failed. "generating" older than 10 minutes counts as failed.
- Runs in the background after analysis (normal, re-analyse and long-meeting paths). Old meetings
  get a button. Nothing is regenerated automatically.
- "What to do next" is built on screen from the cards, high priority first.
- Web and app show the same cards. Tapping a time plays the audio from there.
- Web also shows the sections it was missing: project overview, objectives, budget and timeline,
  deliverables, technology, integrations, design preferences, risks, dependencies, scope changes,
  requirement priority.
- The fact-check and gaps steps read the whole transcript (was: first 18,000 characters).
- Long meetings now also get gaps and ideas.

## Non-goals
Editing cards; cards in client PDFs, emails or the public Q&A link; regenerating all old meetings.
