---
title: Settings
description: Every setting, what it does, its default and its limits.
---

Open Settings with Ctrl+, (comma). Settings are kept over a restart.

| Tab | Holds | Shown |
|---|---|---|
| AI providers | Provider, model, API key, the patient details box | Always |
| Appearance | Light or dark theme | Always |
| Custom models | Your own models | With advanced settings |
| Viewer | Default window, overlay box, playback speed | With advanced settings |
| Analysis | How an analysis runs, summary language, Max tokens | With advanced settings |
| Summary | What a summary includes | With advanced settings |

## The window's own controls

| Control | What it does |
|---|---|
| Show advanced settings | Shows four more tabs. Off by default, and kept by Save. Unticked, their values still count |
| Reset to defaults | Puts every value of the window back, the theme to Light. It keeps your custom models, the chosen model of the Custom provider, the stored API keys and "Show advanced settings". The welcome dialog also comes back at the next start. It takes effect with Save |
| Save | Stores the values and the theme, and stores or removes keys. A wrong number stops it: the window shows the field and says why |
| Cancel | Closes without a change, as do Esc and × |

The Analyze panel beside a study also chooses the provider and the model, and stores them at once.

## AI providers tab

| Setting | What it does | Default and limits |
|---|---|---|
| Provider: | Who answers an analysis, a chat and a summary: OpenAI, Gemini, Claude, OpenRouter, Ollama or Custom | OpenAI |
| API key: | The key of a cloud provider, or "API key (optional)" for your own server. "Show" and "Hide" show what you type, "Test key" tries it, and "Remove key" removes a stored one. Save stores it. Not shown for Ollama | None. 1 to 512 plain characters: no accents or other special letters |
| Default model: | The model of the chosen provider, kept for each cloud provider. "Model ID:" beside it shows the exact name | The recommended model of the provider; Qwen 3.5 2B for Ollama; the first custom model for Custom |
| Local models... | Ollama only. Opens the Local models window | |
| Include the patient's name, ID and birth date in AI requests | Sends these three with an analysis, a chat and a summary. See what leaves this computer | Off |

The key and the models of each provider are described under cloud providers.

## Appearance tab

| Setting | What it does | Default and limits |
|---|---|---|
| Application theme: | Color theme of the application. View > Dark mode and the top bar switch it too | Light; Light or Dark |

## Custom models tab

| Setting | What it does | Default and limits |
|---|---|---|
| Add custom model | Adds a model that the lists of Basira do not hold | None; at most 100 |
| Display name: | The name shown in the lists | 1 to 100 characters |
| Model ID: | The exact name the provider or server uses | 1 to 128 letters, digits and `. _ : / -`; once per provider and server |
| Provider: | OpenAI, Gemini, Claude, OpenRouter or "Other endpoint" | OpenAI |
| API endpoint: | "Other endpoint" only: the address of your server | An `https` address, or `http` on this PC or a private network |
| Edit, Remove | Change or remove an entry | |

## Viewer tab

| Setting | What it does | Default and limits |
|---|---|---|
| Default window width: | The window of a CT image whose file has none | 400; 1 to 65535 |
| Default window level: | The level of that window | 40; -32768 to 32767 |
| Show metadata overlay | No effect: nothing is drawn over the image, on or off | On |
| Playback speed (images per second): | How fast Play runs | 10; 1 to 60 |

## Analysis tab

The sample numbers, content-aware scoring and its threshold can be changed only while "Use representative slices (fast)" is ticked. They keep their values.

| Setting | What it does | Default and limits |
|---|---|---|
| Auto-analyze on open | Asks "Analyze this study?" after a study is opened | Off |
| Enable AI auto-measurements (approximate) | Asks an analysis for estimated sizes; each picture is sent twice | Off |
| Use representative slices (fast) | Makes a quick sample take its size from the next three numbers, not from 10 %, 6 and 30 | Off |
| Representative sample percent: | Share of the series in a quick sample. Needs representative slices | 10; 1 to 100 |
| Representative min slices: | Fewest images of a sample; never fewer than 3. Needs representative slices | 6; 1 to 32 |
| Representative max slices: | Most images of a sample. Needs representative slices | 30; 1 to 32, not below the minimum |
| Use content-aware scoring (skip air/background slices) | Leaves empty-looking images out of a quick sample. Needs representative slices | Off |
| Content score threshold: | How much of a picture must be bright for it to be sent. Needs representative slices; used only with content-aware scoring | 0.15; 0 to 1, two decimals |
| Slides per batch: | No effect yet | 10; 1 to 50 |
| Delay between slides (ms): | The pause between two images of an analysis | 500; 0 to 10000 |
| Summary language: | The language of the model's summary | English; also Spanish, French, German, Chinese, Japanese and Arabic |
| Max tokens: | Limits each answer of an analysis, a chat, a summary and the AI's choice of series. Depth can limit it further on this PC | 4096; 256 to 32768 |

## Summary tab

| Setting | What it does | Default and limits |
|---|---|---|
| Include measurements in summary | Adds your measurements to what the model gets and to the summary | On |
| Include key images in summary | Adds the pictures of analyzed images to the summary | On |
