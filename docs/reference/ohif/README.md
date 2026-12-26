# OHIF reference screenshots

Status: approved by the owner on 2026-12-26. Milestone M0 may start.
Date: 2026-12-26

These are screenshots of **OHIF Viewer v3.14.0** (MIT licence, <https://github.com/OHIF/Viewers>), used for internal analysis only. They are not product assets: nothing from them (logo, name, icons, artwork) goes into our application.

They show **synthetic data only**: a generated CT phantom with the fictional patient `PHANTOM^SYNTHETIC`. There is no real patient data.

The analysis is in [ui-inventory.md](../../analysis/ui-inventory.md) and [reference-analysis.md](../../analysis/reference-analysis.md).

## How they were made

| Item | Value |
|---|---|
| Image | `ohif/app:v3.14.0` (official image) |
| Container | Command below (bound to localhost only) |
| Configuration | [app-config.js](app-config.js), passed as the image's `APP_CONFIG` environment variable. The only data source is `dicomlocal`. |
| Driver | Playwright 1.66.1 with headless Chrome |
| Viewport | 1440x900, except `23-small-window.png` at 1024x700 |
| Graphics | Software WebGL (SwiftShader), Linux only |
| Data | 2 CT series of 80 slices each, 256x256, pixel spacing 1.4 mm, slice spacing 3 mm, plus one invalid file. Source: [tools/phantom](../../../tools/phantom/README.md). |

Run from the project root:

```bash
docker run -d --rm --name ohif-ref -e APP_CONFIG="$(cat docs/reference/ohif/app-config.js)" -p 127.0.0.1:3005:80 ohif/app:v3.14.0
```

## Note on two files

`02-loading.png` and `03-after-load.png` are byte-identical. The first was meant to capture a loading state, but the list had already loaded. No loading state is shown in this set.
