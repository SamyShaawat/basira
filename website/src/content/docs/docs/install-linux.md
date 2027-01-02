---
title: Install on Ubuntu
description: Install, update and remove Basira on Ubuntu and other Debian-based systems.
---

## What you need

- Ubuntu 24.04 or later, or another Debian-based system, on a 64-bit PC.
- Your password: installing a package needs administrator rights.
- Nothing else to open, view and measure. AI needs [Ollama and a model](site:docs/local-ai/), or [your own key for a provider](site:docs/cloud-ai/).

## Install

1. Open the [Download page](site:download/).
2. Under Linux, choose the file ending in `.deb` and let your browser save it, usually in your Downloads folder.
3. Open your file manager, go to that folder and open the file with your software installer.
4. Choose Install and enter your password.
5. Find Basira among your applications and start it.

Which program opens a `.deb` differs between systems, and the graphical way has not been tried on a real desktop. If nothing on your system installs it, see [Troubleshooting](site:docs/troubleshooting/#installation).

The terms of use are shown on the Download page; the package also installs them, as `/usr/share/doc/basira/copyright`.

Then follow [First start](site:docs/first-start/).

## Update

Basira does not update itself. Download the newer package and install it over the one you have. Your settings and saved keys stay.

## Remove

Remove Basira with the software application that installed it. If it is not listed there, see [Troubleshooting](site:docs/troubleshooting/#installation).

Your settings and saved API keys stay in `~/.config/Basira`, a hidden folder in your home folder (Ctrl+H shows hidden folders). Delete it if you want them removed.
