# W-1: list of every feature, and the sources of the website

Issue #353.

## Scope

- [website/feature-matrix.md](../website/feature-matrix.md): every feature a user can see, in one table for each video chapter.
- [website/page-sources.md](../website/page-sources.md): the website's pages and what each is made from, the documents not to publish, and where the application keeps things.
- Documents only. No source and no test is changed, and nothing is fixed.

## How it was checked

- The features were read from `apps/desktop/src` (renderer, core, main).
- A row names the end-to-end test or tests that assert its result. In a review each cited test was read whole, and it was checked that together the cited tests assert every part of the row's expected result; where they did not, another test was added or the result was narrowed to what is proven. That changed 57 rows and took one out (running from source, which is for developers). The tests were not run for this slice.
- One row that no test asserts was looked at in the built application with a temporary Playwright script on a hidden screen, on Linux: folding a study in the series list. The script is not part of the repository.
- Some results are narrower than the feature, because no test asserts more: the notice is proven on the start page at both sizes and themes (PRIV-01), a PDF's page size is not asserted (SUM-09), and no test asserts the heading "AI Observations" (ANA-16). The PDF's text is read only where `pdftotext` is installed.
- The labels, titles, accessible names and keys of `apps/desktop/src/renderer` were collected by a script and compared with the matrix. Not named in it, because they are accessible names of parts that have a row, or texts with a changing part: "Main menu", "Image area", "Width of the AI panel", "Analysis progress", "Observation details", "AI Observations", "Summary progress", "Planning", "Planning progress", "List of series", "Chosen series", "API key:", "Page n of m", "Edit NAME", "Remove NAME", "Downloading NAME" and "Also offered by NAME". The script does not see every message; messages were added from reading the code.

## Results

225 rows in 14 chapters.

| By state | Rows | By check | Rows |
|---|---|---|---|
| working | 193 | asserted by an end-to-end test | 213 |
| experimental | 19 | seen in the application | 1 |
| partial | 3 | not checked | 11 |
| planned | 10 | | |

## Not checked

- Installer, Linux package, updating and removal (INS-01 to INS-06, UPD-01 to UPD-03): nothing of them exists.
- Installing Ollama (LOCAL-01): outside Basira.
- The message about the token limit (ANA-14): the case was not produced.
- Nothing on Windows 11, and nothing with a real AI service. What was used by hand is in [testing/live-test.md](../testing/live-test.md).
- The real user data folders on Windows and Linux (the storage table is read from the code).

## Differences found between the application and the user guide

None was fixed here; the five are corrected by #398, and the application's own list still does not name Ctrl+Shift+Z.

1. The keys table has no Ctrl+Shift+Z, which also redoes. The application's "Keyboard shortcuts" list does not name it either.
2. "What leaves this computer" says that an analysis and a chat send no patient name, ID or date. With the box in Settings ticked they send the name, ID and birth date. "Analyze panel and cloud providers" says so; the later section does not.
3. "Analysis", "Summary" and "Chat" say that they were tried only with a fake Ollama and fake providers. The README says that one real model was tried by hand.
4. "Analysis" says to choose the provider Ollama, although every provider analyzes.
5. The table of "Settings" does not name "Summary language" among what the Analysis tab holds.

Also seen in the application, outside the guide:

- "What's new" and "About and terms" say nothing about institute sign-in.
- The lock window says that the institute's images were removed, although study search is not built and no institute image can be there yet.

Code review: the matrix was read in full on 2027-01-02. Its first version was sent back, because tests had been read only in part; 57 rows were corrected. After that a script confirmed that every cited test exists, and ten rows were compared with the source.
