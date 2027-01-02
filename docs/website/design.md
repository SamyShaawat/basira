# Website design

The site shows what Basira is and offers it. It is for students and people without programming knowledge. Code is in `website/`, published at <https://samyshaawat.github.io/basira/> from `dev`.

## Colour and type

- The colours are the application's, in a light and a dark theme: tokens in `website/src/styles/tokens.css`, used by our pages and by the documentation.
- The logo's sky and teal mark only the slice position and the chapter that is shown.
- Pictures of the application are never placed on gradients.
- Headings and the word mark: Alexandria (Latin and Arabic in one design). Text: Atkinson Hyperlegible Next, made for legibility. Both are served by the site itself.

## Pages

- **Home:** headline and download button beside the application window, whose slices the visitor can move through; then demo, the way from opening a study to a summary, where AI sends the images, requirements and first steps, questions, and links.
- **Demo:** the chapter list on the left, like the Series panel, with a search; one page for each chapter. The browser's own video controls play, seek, mute, fill the screen and switch captions on; the page adds speed, previous and next, "Play the next chapter" (off until the visitor ticks it) and links to a chapter and a moment (`/demo/?chapter=measurements&t=30`). A chapter is changed in the page, so that the next one can play. Nothing of a video loads before Play. Without videos the page says "Not recorded yet" and has no player.
- **Download:** one button for the visitor's system, then each system with its file, size, checksum, needs and installation guide, and the terms the owner approved. With a release it names the date, says that the Windows installer is not signed and how to check the file.
- **Documentation:** Starlight, with the same tokens, fonts and theme choice. The pages are grouped in the sidebar, each says under its title that Basira is not for diagnosis, and their text comes from the repository's own files (see [page sources](page-sources.md)).
- **Footer, every page:** "Powered by" and the logo of Smart Scientific Solutions (3S), linked to their LinkedIn page, as the owner asked. This company's name is allowed; the rule on institute names stays.

The release and the chapters are data (`website/src/data/`). Without a release or a video the pages say so, and there is no dead link or idle control.

## Not used

Labels in capitals above headings, a coloured word in a headline, rows of equal cards, gradients, glass effects, fade-in on scroll, arrows after links, middle dots between facts, stock pictures and medical claims.

## What changed from the plan, and why

- The hero window is captured down to the image only; the playback bar under it is the website's own, so that the slider in view is the one that works.
- On a narrow screen the hero shows the image area alone: the whole window would be unreadable.
- The application in the hero is in its dark theme on both themes of the site.
- The dark theme's buttons have dark text: white on that blue is under 4.5:1.
- Roadmap, changelog, releases, security and licence are pages of the site, so that they do not depend on the repository's pages. On GitHub's free plan the whole site is unpublished if the repository becomes private (see ADR 0029).
