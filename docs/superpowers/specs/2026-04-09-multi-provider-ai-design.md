# Multi-provider AI management (design)

**Goal:** Persist AI prefs in Hive; keep API keys in secure storage; support OpenAI, Gemini, Anthropic, Groq, Grok, Custom with one active provider; STT stays Gemini.

**Architecture:** Expand `AiProvider`. Hive box for non-secrets. `OpenAiCompatClient` for openai/groq/grok/custom. Keep `GeminiClient`. Add `AnthropicClient`. `AiService` routes text by provider; transcription always Gemini.

**Storage:** Hive `ai_settings` (provider, models, custom baseUrl). `flutter_secure_storage` keys `ai.{provider}.apiKey`. Migrate once from SharedPreferences.

**Out of scope:** Failover routing, NVIDIA, org-shared keys, non-Gemini STT.
