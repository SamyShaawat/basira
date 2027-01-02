# W-24: demo page with chapters

Issue #376, and the records for the website workspace and video hosting of #355.

## Scope

- The demo page plays one video for each chapter with the browser's own controls, and adds speed, previous and next, "Play the next chapter" (off by default), a search of the chapters, and links to a chapter and a moment. The full video is one more entry once it exists.
- A video is data: address, poster, captions, length and size, all or none. Nothing of it loads before Play.
- No video is recorded. The published site has no player and says "Not recorded yet".
- Records: [ADR 0028](../adr/0028-website-workspace.md) (workspace) and [ADR 0029](../adr/0029-video-hosting.md) (hosting), both proposed. The release script skips releases of videos.

## Not done

- The build step that copies videos into the site: described in ADR 0029, to be built with the first videos.
- Links from documentation pages to their chapter (section 17 of the brief; not in #376).
- Not played: H.264 MP4, which the real videos will be. The tests play VP8 clips made with FFmpeg when they start.
- Not tried: Safari, Edge, a real phone.

## Tests

`pnpm --filter website test:site`: 79 tests in Chromium. Where Playwright's own Firefox is installed, the demo tests run in it too; on 2027-01-02 they passed (40 of 40 in both) with the older build `firefox-1586`, set by hand.

| Behaviour | Seen to fail with |
|---|---|
| Half a video's data is refused | the check removed |
| No player while nothing is recorded | the player always drawn |
| Nothing loads before Play; captions off | `preload="auto"`; a default track |
| Speed holds and is labelled | the default rate not set; the label taken off |
| Chapters change in the page, Back returns, focus stays | each removed |
| `?chapter=` and `&t=`; wrong values ignored | each removed |
| Copy link, and the fallback | the message removed |
| Next chapter only by choice; stops before the full video | each condition removed |
| Search; failed video; logo by the player | each removed |
| Without scripts; video first on a phone; keyboard | a dead link; the order changed; a control taken from the keyboard |

## Pictures

[Screenshots](../screenshots/W-24/) with sample data (a test pattern for the video) and as the site is today.
