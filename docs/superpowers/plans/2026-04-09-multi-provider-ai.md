# Multi-provider AI Implementation Plan

> **For agentic workers:** Implement task-by-task. Steps use checkbox syntax.

**Goal:** Multi-provider AI settings + Hive prefs + OpenAI-compat/Anthropic clients.

**Architecture:** Thin adapters; one active provider; STT Gemini-only.

**Tech Stack:** Flutter, Hive, flutter_secure_storage, http

## Task 1: Domain + Hive deps
- [ ] Add hive/hive_flutter; expand AiProvider + defaults
- [ ] Rewrite AiSettingsRepository for Hive + migrate prefs
- [ ] Init Hive in main; wire AppDependencies

## Task 2: Clients + AiService
- [ ] OpenAiCompatClient + AnthropicClient
- [ ] Route listModels/test/analyze/overview; STT Gemini

## Task 3: UI + tests
- [ ] Settings screen custom baseUrl + STT note + help links
- [ ] Update ai_settings_test; run tests
