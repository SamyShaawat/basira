# User guide

**Non-Diagnostic Viewer — For Educational & Reference Use Only.** Basira is not a medical device. Use synthetic data only.

This guide describes what works today. To start the application, see [Quick start](../../README.md#quick-start).

## Opening studies

- **Folder:** File > Open folder (Ctrl+O). The folder and its subfolders are read.
- **Media set:** open its DICOMDIR file (Ctrl+Shift+O). This suits CDs, DVDs and USB exports.
- **Drop:** drop files, folders or a DICOMDIR file on the window.
- **Samples:** "Open sample study" opens a synthetic chest CT, chest X-ray and brain MR.
- Reading shows a moving bar and can be cancelled. Skipped files are listed with the reason.
- Open recent reopens a folder or disc of this session, and Clear list empties it.
- The studies and series are listed. Each series has a thumbnail of its middle image.
- Close study (Ctrl+W) closes it. The start page offers a way back while a study is open.
- The start page ends with "Powered by" and the logo of Smart Scientific Solutions (3S). The logo opens the company's LinkedIn page in your browser.

## Signing in

The top bar always has a "Sign in" button. Sign-in is for institutes that run their own Basira servers: without one set up, the button only says so, and nothing is sent. Where the servers are set up, the start page also has an "Institute studies" card. Folders, DICOMDIR and the samples open without signing in. Study search is not built yet.

- "Sign in" opens your system's browser. You type your password there, never in Basira, and it is asked at each sign-in.
- The dialog waits up to five minutes. "Open the browser again" opens the same page, and "Cancel" stops waiting.
- Signed in, the top bar shows your name. Its menu shows your role and "Sign out".
- **Sign out** asks first if work would be lost. It then closes the open study, empties Open recent and ends the session at the institute's servers.
- **Lock.** After 15 minutes without a key or the pointer in Basira, the window is locked and you are signed out. Nothing of a study shows. An open local study, its measurements, observations, chat and summary are kept. "Sign in again" or "Work on without signing in" brings them back.
- Behind the lock an analysis, a summary or the reading of files goes on. An open window of Basira is closed, as by its Cancel or × button, so text typed into Settings or Study context and not saved is gone.

**If Basira does not start** and shows "Basira cannot start", a server or proxy address on this computer is not valid. The box names the setting and what it expects. The setting is an environment variable (`BASIRA_ORCHESTRATOR_URL`, `BASIRA_IDENTITY_PROVIDER_URL` or `HTTPS_PROXY`) or, on Windows, the proxy of Windows Settings > Network & internet > Proxy. Correct it or remove it, or ask who set up the computer, and start Basira again.

## Guided tour

The tour shows the main screen in nine steps. Start it with the Tour button, Help > Interactive tour, F1, or "Take the guided tour" on the start page. With no study open it opens the sample studies first; with a study open it runs over that study.

- The window is dimmed and the control of the step stays bright, with its explanation beside it.
- While the tour is open the chat keeps what is typed and sends nothing; an answer that is being written goes on.
- Next and Back (or Right and Left) move through the steps. Skip tour, Close on the last step, or Esc ends it, and so does Finish.
- Nothing else can be used while it runs. It changes no study data and sends nothing. The tool, image and tab are afterwards as they were.
- F1 does nothing while a dialog is open or a study is being opened.

## Viewing

- Each image is shown with its file's own window.
- A CT image whose file has none takes the default window: 400/40 unless you change it.
- The wheel, Up, Down, Home, End, Previous, Next and the slider move through the images.
- Play or Space plays them in a loop, at 10 images a second unless you change it.
- The line under the image shows the pixel position and value under the pointer.
- Nothing is drawn over the image for window or patient details. Window and image number are in the playback bar.

## Side panels

- The bar on each side of the image sets the width of the series list or of the AI panel. Drag it with the left button.
- With a bar focused (Tab), Left and Right move it, and Home and End give the narrowest and widest panel.
- A double click puts the default width back.
- The image keeps at least 320 pixels. In a smaller or zoomed window the AI panel gives way first.
- The widths are kept until the application closes.

## Tools

- One tool is active. Select is the default.
- **Contrast:** drag to change window and level.
- **Presets for CT:** Soft tissue, Lung, Bone, Brain and Liver (keys 1 to 5). Every image has Auto from image.
- **Pan:** drag to move the image. The middle mouse button does this with any tool.
- **Zoom:** Ctrl and the wheel, around the pointer.
- **Fit:** puts window, zoom and position back.
- The buttons of the top bar, tool bar and playback bar have tooltips, shown when the pointer rests on one or the keyboard reaches it. A key or Esc hides it.

## Measuring

- **Measure (M):** a distance line, with two clicks or one drag. It is in millimetres when the file gives the pixel spacing.
- A line without it is marked "at detector" or "uncalibrated".
- **Angle (A):** click the corner, then one point on each arm.
- **ROI (R):** an oval with the mean, standard deviation and area of its pixels. CT with rescale values is in HU.
- Clear removes the measurements of the image on the screen. Without one it does nothing.
- Ctrl+Z undoes and Ctrl+Y redoes a measurement or Clear on that image.
- Measurements last only while the study is open.
- Basira asks ("Unsaved work") before closing the study, opening another or exiting would discard them.

## Local AI models

- Choose the provider Ollama. Ollama runs on this PC and you install it yourself.
- The Local models window shows whether Ollama runs and what is installed.
- It downloads one of twelve listed models, with progress and cancel.
- The Model lists show those twelve and every other installed model. Ollama is asked for them when a list gets the focus.
- A model is chosen after a check that it runs on this PC and reads images. Ollama's cloud models are refused.
- Ollama fetches a download from the internet. No study data is sent with it.
- **Test model** sends one short message with nothing of the study. The reply appears as it is written, and you can stop it.

Study data is sent to a model only when you start an [analysis](#analysis), create a [summary](#summary) or send a [chat](#chat) question.

## Analyze panel and cloud providers

- The panel beside an open study chooses the provider, model and depth, and what to analyze.
- Custom uses a server of your own that offers OpenAI's chat completions. Add its model in Settings > Custom models with the provider "Other endpoint" and an address such as `http://127.0.0.1:1234/v1`. Any `https` address is accepted. Over `http` only this PC and private networks are, by number or as `localhost`.
- If that server wants an API key, enter it under Settings > AI providers with Custom chosen. It is optional, it is stored like the other keys, and it is sent only to the server it was saved for (same scheme, host and port). There is one such key: saving one for another server replaces it. **Test key** asks the server for its model list; if it has none, use **Test model**.
- For a server on the internet, the panel says that images leave this PC and names the host.
- The button in the top bar names the model and opens Settings.
- Cloud providers are OpenAI, Gemini, Claude and OpenRouter. For each you can set a default model and an API key.
- The Model list has groups. **Always the newest** follows the newest version of a model that the provider lists for your key; its first entry is the recommended one and the default. **All versions** holds single models that stay as you chose them, also without a key. **Also offered by** holds what else your key's list has: new families, older versions and previews.
- You can test a key in Settings. **Test model** sends the chosen model one short question with nothing of the study.
- With a stored key, analysis, chat and summary work with the provider as with a model on this PC. The pictures and your words leave this computer and go to the provider under your key, which you pay for.
- Depth sets the size of the picture and, for the listed model lines, how hard the model is asked to think. "Max tokens" of Settings limits each answer.
- The patient's name, ID and birth date are not sent. Settings > AI providers has a box to include them, off by default. While it is ticked, the panel says so before each analysis, chat question and summary.
- Without a key nothing is sent: a "Provider Configuration" dialog, or the message in Chat, names the missing key.
- One answer is written at a time, over all providers. Basira never sends a request a second time by itself.

## Analysis

The chosen model describes the images one at a time. This is for education only: the text can be wrong and is not a diagnosis. It has been tried by hand with one real model on a PC (LFM3-VL 2B in Ollama) and synthetic images; how good its text is was not judged. It has not been tried with a real cloud provider. The tests use fake providers.

Choose a provider, a model and a depth, then what to analyze:

| Choice | Images sent |
|---|---|
| This image | The one on the screen |
| Quick sample of this series (default) | A few evenly spaced images, with the first, middle and last |
| Every image in this series | All of them |
| Every series in this study | All images of all series, in the order of the list |

"Let AI choose the series" works with every provider. The panel shows the list of series that is sent: kind of scan, description and number of images. Descriptions can hold names, so look at it first: with a cloud provider or your own server they leave for it. No patient details are added to the list. With a cloud provider or Custom, the Analyze menu first shows the list; start again to send it. The model suggests series, and Basira asks before it sends a quick sample of each.

| Depth | Longest side of the picture | Length of the answer | Model thinking |
|---|---|---|---|
| Fast | 512 pixels | At most 512 tokens | No |
| Balanced (default) | 768 pixels | At most 1024 tokens | No |
| Deep | 1024 pixels | Max tokens of Settings | Allowed |

The 512 and 1024 tokens apply to a model on this PC. With a cloud provider or your own server only Max tokens limits the answer. No answer is longer than Max tokens, and no picture is enlarged.

- **Sample size:** 10 % of the series, at least 6 and at most 30 images. With "Use representative slices" ticked in Settings, its numbers are used instead. A sample never has more than 32 images, and a smaller series is sent whole.
- **Empty-looking images:** with "Use representative slices" and "Use content-aware scoring" on, a Quick sample leaves out an image whose share of pixels brighter than 8 % of white, in the window that is sent, is below the threshold (0.15 by default). The first, middle and last can be left out too. The panel says "Up to" that many images, and a run that leaves out every image says so. The rule is our own; the original's is not known.
- **Picture:** the whole image, without measurements. The series on the screen uses the window on the screen, the others their file's window or the CT default.
- **Study context:** optional notes of at most 4000 characters, sent with every image. They end with the study.
- **Start:** Start analysis, the Analyze menu or Ctrl+Enter. In a text field Ctrl+Enter belongs to the field. A running model test is stopped first.
- **Auto-analyze on open:** off by default. With it on, Basira asks "Analyze this study?" after a study is opened, with the number of images and where they go. Nothing is sent unless you choose Start analysis. There is no question without the provider's API key or a custom model, or about the samples that the guided tour opens for itself.
- **Delay between slides:** a pause of this length (500 ms by default) between two images. Stop ends it at once. A change applies from the next run.
- **Run:** progress is shown with Stop (Ctrl+.). The run goes on while you look at the start page or another series. A new run replaces the earlier observations.
- **Stop and failures:** finished observations stay. The first image that fails ends the run, and the tab says why. When the model could not be used, for example because Ollama does not answer or the model is not installed, the tab also has a Local models button.
- **Approximate sizes:** with "Enable AI auto-measurements (approximate)" ticked in Settings (off by default), each picture is sent twice. The first request asks the model what is visible and how large; that answer goes with the usual request, and the model is asked to give sizes under "Approximate measurements (visual estimate)". A run takes about twice as long and costs about twice as much with a cloud provider. For an image that is calibrated in the patient the model is told how many millimetres the picture shows; otherwise it is asked for shares of the picture's width. Nothing is drawn on the image and nothing is added to your measurements. **The sizes are the model's own estimates, not measurements, and can be wrong.**
- **Observations:** each is marked unverified. Choosing one shows its full text and its image.
- **Text in the pictures:** text drawn into an image, such as a name, is part of the picture that is sent. A note warns before Start when the images may hold such text.
- **Lost with the study:** observations, study context and a running analysis. Basira asks before observations or a running analysis would be discarded.

## Summary

The chosen model combines the observations and your measurements into one short educational summary. It can be wrong and is not a diagnosis. It has been tried by hand with one real model on a PC (LFM3-VL 2B in Ollama) and synthetic images; how good its text is was not judged. It has not been tried with a real cloud provider. The tests use fake providers.

- **Create:** the Summary tab, the Analyze menu or Ctrl+Shift+S, once there is an observation. A card shows Stop while it is written. Stop or a failure keeps an earlier summary.
- **Input:** the observations, the measurements and the study context, with slide numbers only. Very long observations are cut to the same length, and the window says so.
- **Text:** the answer, your measurements and an educational disclaimer, in the summary language of Settings. The note, the headings, the measurements and the disclaimer are in English.
- **Window:** opens by itself. Edit above, see the preview below, and move the line between them with the pointer or Up and Down. The Observations tab shows each slide's full note. "Open the summary" in the tab opens it again.
- **Export:** as PDF, Word, HTML or plain text, to a file you name. Every page carries a non-diagnostic notice that editing cannot remove.
- **Key images:** with "Include key images in summary", the pictures of up to 32 analyzed images follow the text, at most two on a page. Plain text holds none. A picture may have text drawn into it, such as a name.
- **Settings:** summary language, Max tokens, "Include measurements in summary" and "Include key images in summary". They count when a summary is created.
- **Lost with the study:** the summary and your edits. Basira asks before discarding a summary that was not exported since its last change.
- **Print preview** shows the pages as they are printed, with the notice at the foot of each. It opens on a whole page. The buttons fit the width or the page, zoom, turn the paper, move between pages and show one page, two facing pages or all of them. Type a number in the page box and press Enter to go there. Esc closes it.
- **Print...** opens the system's print window with these pages. Nothing is printed before you confirm there. A printed summary still counts as not exported.

## Settings

Open Settings with Ctrl+, (comma). Settings are kept over a restart.

| Tab | Holds | Shown |
|---|---|---|
| AI providers | Provider, model, API key, the patient details box | Always |
| Appearance | Light or dark theme | Always |
| Custom models | Your own models | With advanced settings |
| Viewer | Default window, overlay box, playback speed | With advanced settings |
| Analysis | How an analysis runs, summary language, Max tokens | With advanced settings |
| Summary | What a summary includes | With advanced settings |

### The window's own controls

| Control | What it does |
|---|---|
| Show advanced settings | Shows four more tabs. Off by default, and kept by Save. Unticked, their values still count |
| Reset to defaults | Puts every value of the window back, the theme to Light. It keeps your custom models, the chosen model of the Custom provider, the stored API keys and "Show advanced settings". The [welcome dialog](#help) also comes back at the next start. It takes effect with Save |
| Save | Stores the values and the theme, and stores or removes keys. A wrong number stops it: the window shows the field and says why |
| Cancel | Closes without a change, as do Esc and × |

The Analyze panel beside a study also chooses the provider and the model, and stores them at once.

### AI providers tab

| Setting | What it does | Default and limits |
|---|---|---|
| Provider: | Who answers an analysis, a chat and a summary: OpenAI, Gemini, Claude, OpenRouter, Ollama or Custom | OpenAI |
| API key: | The key of a cloud provider, or "API key (optional)" for your own server. "Show" and "Hide" show what you type, "Test key" tries it, and "Remove key" removes a stored one. Save stores it. Not shown for Ollama | None. 1 to 512 plain characters: no accents or other special letters |
| Default model: | The model of the chosen provider, kept for each cloud provider. "Model ID:" beside it shows the exact name | The recommended model of the provider; Qwen 3.5 2B for Ollama; the first custom model for Custom |
| Local models... | Ollama only. Opens the [Local models](#local-ai-models) window | |
| Include the patient's name, ID and birth date in AI requests | Sends these three with an analysis, a chat and a summary. See [what leaves this computer](#what-leaves-this-computer) | Off |

The key and the models of each provider are described under [cloud providers](#analyze-panel-and-cloud-providers).

### Appearance tab

| Setting | What it does | Default and limits |
|---|---|---|
| Application theme: | Color theme of the application. View > Dark mode and the top bar switch it too | Light; Light or Dark |

### Custom models tab

| Setting | What it does | Default and limits |
|---|---|---|
| Add custom model | Adds a model that the lists of Basira do not hold | None; at most 100 |
| Display name: | The name shown in the lists | 1 to 100 characters |
| Model ID: | The exact name the provider or server uses | 1 to 128 letters, digits and `. _ : / -`; once per provider and server |
| Provider: | OpenAI, Gemini, Claude, OpenRouter or "Other endpoint" | OpenAI |
| API endpoint: | "Other endpoint" only: the address of your server | An `https` address, or `http` on this PC or a private network |
| Edit, Remove | Change or remove an entry | |

### Viewer tab

| Setting | What it does | Default and limits |
|---|---|---|
| Default window width: | The window of a CT image whose file has none | 400; 1 to 65535 |
| Default window level: | The level of that window | 40; -32768 to 32767 |
| Show metadata overlay | No effect: nothing is drawn over the image, on or off | On |
| Playback speed (images per second): | How fast Play runs | 10; 1 to 60 |

### Analysis tab

The sample numbers, content-aware scoring and its threshold can be changed only while "Use representative slices (fast)" is ticked. They keep their values.

| Setting | What it does | Default and limits |
|---|---|---|
| Auto-analyze on open | Asks "Analyze this study?" after a study is opened | Off |
| Enable AI auto-measurements (approximate) | Asks an [analysis](#analysis) for estimated sizes; each picture is sent twice | Off |
| Use representative slices (fast) | Makes a quick sample take its size from the next three numbers, not from 10 %, 6 and 30 | Off |
| Representative sample percent: | Share of the series in a quick sample. Needs representative slices | 10; 1 to 100 |
| Representative min slices: | Fewest images of a sample; never fewer than 3. Needs representative slices | 6; 1 to 32 |
| Representative max slices: | Most images of a sample. Needs representative slices | 30; 1 to 32, not below the minimum |
| Use content-aware scoring (skip air/background slices) | Leaves empty-looking images out of a quick sample. Needs representative slices | Off |
| Content score threshold: | How much of a picture must be bright for it to be sent. Needs representative slices; used only with content-aware scoring | 0.15; 0 to 1, two decimals |
| Slides per batch: | No effect yet | 10; 1 to 50 |
| Delay between slides (ms): | The pause between two images of an analysis | 500; 0 to 10000 |
| Summary language: | The language of the model's summary | English; also Spanish, French, German, Chinese, Japanese and Arabic |
| Max tokens: | Limits each answer of an analysis, a chat, a summary and the AI's choice of series. [Depth](#analysis) can limit it further on this PC | 4096; 256 to 32768 |

### Summary tab

| Setting | What it does | Default and limits |
|---|---|---|
| Include measurements in summary | Adds your measurements to what the model gets and to the [summary](#summary) | On |
| Include key images in summary | Adds the pictures of analyzed images to the summary | On |

## Help

- **Welcome and tutorial...** opens the welcome dialog. It also comes at each start and offers the tour and the sample study, until you tick "Don't show this again" or have finished or skipped the tour. Untick the box here to have it back at start; "Reset to defaults" in Settings does that too.
- **What's new** lists what works today.
- **About and terms** has the tabs Terms, Disclaimer, Privacy, Report an issue and About, with the version. The arrow keys, Home and End move between them.
- There is no contact address yet: your institute gives one.
- Both show the non-diagnostic notice.
- Under the version, the About tab shows the same "Powered by" logo as the start page.

## Menus and keys

The window has menus, a start page, a status bar and light and dark themes. Commands whose features do not exist yet are disabled. Alt and a menu's letter opens the menu.

The keys cannot be changed. Ctrl+/ shows this list in the application.

| Keys | Action |
|---|---|
| Ctrl+O, Ctrl+Shift+O | Open a folder or a DICOMDIR |
| Ctrl+W | Close the study |
| Mouse wheel, Up, Down | Previous or next image |
| Home, End | First or last image |
| Space | Play or pause |
| Ctrl + mouse wheel, F | Zoom, fit |
| Esc, P, C | Select, Pan, Contrast |
| M, A, R | Measure distance, angle, oval region |
| Ctrl+Z; Ctrl+Y or Ctrl+Shift+Z | Undo; redo a measurement |
| Ctrl+Enter, Ctrl+. | Start or stop the analysis |
| Ctrl+Shift+S | Create a summary |
| 1 to 5 | CT presets |
| Ctrl+, | Settings |
| Ctrl+Shift+L | Light or dark theme |
| F1 | Guided tour |
| Ctrl+/ | Keyboard shortcuts |
| Ctrl+Q | Exit |

## Chat

The Chat tab asks the chosen model about what you are viewing. This is for education only: the answers can be wrong and are not a diagnosis. It has been tried by hand with one real model on a PC (LFM3-VL 2B in Ollama) and synthetic images; how good its text is was not judged. It has not been tried with a real cloud provider. The tests use fake providers.

- Choose a provider and a model. Type a question (at most 4000 characters) and press Enter or Send.
- The model sees no image unless "Include the image on screen" is ticked. The box stays as you set it until the study is closed.
- The image is the one on the screen when you send, with its window and without drawings. A line under the box says that one image will be sent. It warns when the image may have text drawn into it.
- Earlier questions and answers go with each question, the oldest left out beyond 40. Earlier images are not sent again.
- Study context is not sent with a chat; it goes with an analysis only.
- The answer shows as it is written and begins with "Informational note only (unverified):" when it is finished. Stop keeps what is written.
- One answer is written at a time: while a chat answer, an analysis, a summary or a model test runs, the others wait.
- Clear empties the conversation at once, without a question.
- The conversation goes on while you use other tabs, series or the start page, and ends with the study. Basira asks before discarding it.
- A folder or disc can hold more than one study. The conversation goes on over all of them, and earlier questions and answers go along with the next question. Press Clear before you ask about another study.
- In a long conversation Ollama may leave the earliest questions and answers out without saying so. How many it keeps depends on the context length set in Ollama.

## What is kept, and where

| What | Kept |
|---|---|
| Opened studies and images | Not saved. Local files are not changed |
| Measurements | In memory while the study is open |
| Observations and study context | In memory while the study is open |
| Chat | In memory while the study is open |
| Summary and its edits | In memory while the study is open; an export is a file where you save it |
| Open recent | In memory until the application closes, sign-out or the lock |
| Sign-in (tokens, name and role) | In memory until sign-out, the lock or the application closes |
| Settings and theme | On this computer |
| API keys | On this computer, encrypted by the operating system |
| API keys on Linux without a password manager | Only until the application closes |
| Cloud model lists | On this computer |
| Downloaded local models | By Ollama |

### Where the files are

The user data folder is `%APPDATA%\Basira` on Windows and `~/.config/Basira` on Linux (`$XDG_CONFIG_HOME/Basira` if that is set). "Chosen by" says who decides the place. What was not looked at is marked as not known.

| What | Chosen by | Windows | Linux |
|---|---|---|---|
| Settings and theme | Basira | In `%APPDATA%\Basira`, folder `Local Storage` | In `~/.config/Basira`, folder `Local Storage` |
| API keys, sealed by the system | Basira | `%APPDATA%\Basira\provider-keys.json` | `~/.config/Basira/provider-keys.json`; without a protected key store, memory only |
| Model lists of the providers | Basira | `%APPDATA%\Basira\provider-models.json` | `~/.config/Basira/provider-models.json` |
| Recent studies, sign-in, sample studies | Basira | Memory only | Memory only |
| Logs | Basira writes none | Not known (what Electron itself may write) | Not known |
| Temporary files | Basira: an export is first written beside the chosen file | The folder you chose | The folder you chose |
| Caches | Electron | In `%APPDATA%\Basira`; exact folders not known | In `~/.config/Basira`; exact folders not known |
| Downloaded local models | Ollama | Not known | Not known |
| Exported summaries and documents | You, in the save window; the suggested name is `imaging_summary` | Where you save them | Where you save them |
| DICOM studies | You; they are read where they are, not copied or changed | Where they are | Where they are |
| Program files | You, in the Windows wizard; the system on Linux | The chosen folder; by default in `%LOCALAPPDATA%\Programs` | `/opt/Basira` |
| Downloaded installer | You or your browser | Usually Downloads | Usually Downloads |

## What leaves this computer

- Nothing you open is saved. With a model on this PC, nothing of it leaves this computer.
- Sign-in sends nothing until you press "Sign in". It then talks to your identity provider and your institute's server only, and sends nothing of a study.
- Basira asks Ollama, at `127.0.0.1:11434`, only when you use the Local models window, a list of local models, Test model, an analysis, a summary or the chat.
- The patient's name, ID and birth date are sent only while "Include the patient's name, ID and birth date in AI requests" is ticked in Settings > AI providers. It is off by default.
- While it is ticked, the three go from the file with each picture of an analysis, each chat question and each summary. This is so for every provider: Ollama, your own server and the cloud providers.
- They are those of the study that is analyzed or on the screen, and for a summary of the study of its first observation.
- They do not go with the list of series, the size request of approximate sizes, Test model or a key test.
- An answer can repeat them. Such observations and answers go along with a later summary or chat question, also after you untick the box.
- An analysis sends the model the rendered pictures, a fixed request for a description and the context you typed. With approximate sizes on, it sends each picture twice, with the model's first answer and, for a calibrated image, the size in millimetres that the picture shows. It sends no DICOM file, file name, path, series description, modality or UID, and no ID or date from the file other than the patient details above.
- With "Let AI choose the series", the model first gets the list of series: modality, description and number of images. Descriptions are free text and can hold names. No picture and no patient details go with the list.
- A summary sends the model fixed rules, the observations, your measurements and the study context, with slide numbers only, and no picture.
- A chat question sends the model your questions, the earlier answers, fixed rules and, when ticked, the rendered image on the screen. It sends no DICOM file, file name, path, series description, modality or UID, and no ID or date from the file other than the patient details above.
- With your own server (Custom), those go to that server, over the internet if it is there.
- With a cloud provider, those go over the internet to that provider and are handled by its terms. OpenAI, Gemini and OpenRouter are asked not to store them, and OpenRouter to use only hosts that do not collect them.
- Text drawn into a picture is part of the picture that is sent. Basira warns before the send.
- Besides your analyses, chats, summaries and tests, a cloud provider gets only the key test you start and the model list request for a stored key.
- The model list is read when Settings is opened and the list is a day old, or after you save a key.
- Those two hold the key and nothing of a study.
- The logo on the start page and in About opens the company's LinkedIn page in your browser, only when you choose it. Basira itself loads nothing from LinkedIn.

## Not built yet

- Finding and opening the institute's studies.
- Grid layouts, multiplanar reconstruction and saved measurements with a list and export.
- Administrator limits.
- Search of guidelines, reports and earlier studies, cited report drafts and image AI models.
- Audit of access and AI actions, and offline installation.

The [roadmap](../planning/roadmap.md) has the order.
