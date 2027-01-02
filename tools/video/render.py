"""Render the templates of the chapter videos with HyperFrames. Nothing rendered is committed.

    python3 tools/video/render.py OUT title CHAPTER        intro and outro of a chapter, or of "full"
    python3 tools/video/render.py OUT captions             captions of every chapter and of the full video (.vtt)
    python3 tools/video/render.py OUT scene CHAPTER NUMBER FOOTAGE [--box L,T,W,H] [--place top]

Needs Node, FFmpeg and the website's packages (pnpm install). The first run downloads the pinned
HyperFrames CLI and its browser; the compositions load nothing from the network.
"""

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import script

HYPERFRAMES = "hyperframes@0.10.32"
HERE = Path(__file__).resolve().parent
ROOT = script.ROOT
FONTS = ROOT / "website/node_modules/@fontsource-variable"
ASSETS = {
    "base.css": HERE / "compositions/base.css",
    "alexandria.woff2": FONTS / "alexandria/files/alexandria-latin-wght-normal.woff2",
    "atkinson.woff2": FONTS / "atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2",
    "icon.svg": ROOT / "apps/desktop/resources/icon.svg",
    "3s-logo.webp": ROOT / "apps/desktop/src/renderer/3s-logo.webp",
}
NOTICE_SOURCE = ROOT / "apps/desktop/src/renderer/notice.ts"
# No usage reports, update checks or installs by the CLI.
QUIET = dict.fromkeys(
    ("DO_NOT_TRACK", "HYPERFRAMES_NO_TELEMETRY", "HYPERFRAMES_NO_UPDATE_CHECK", "HYPERFRAMES_SKIP_SKILLS"), "1")


def notice():
    return re.search(r"NOTICE = '([^']+)'", NOTICE_SOURCE.read_text(encoding="utf-8")).group(1)


def render(composition, seconds, variables, out, footage=None):
    with tempfile.TemporaryDirectory() as folder:
        project = Path(folder)
        (project / "assets").mkdir()
        page = (HERE / f"compositions/{composition}.html").read_text(encoding="utf-8")
        (project / "index.html").write_text(page.replace("{{seconds}}", str(seconds)), encoding="utf-8")
        for name, source in ASSETS.items():
            shutil.copyfile(source, project / "assets" / name)
        # The fonts are declared in base.css from local files; the packages' imports stay out.
        tokens = (ROOT / "website/src/styles/tokens.css").read_text(encoding="utf-8")
        (project / "assets/tokens.css").write_text(re.sub(r"^@import .*\n", "", tokens, flags=re.M), "utf-8")
        if footage:
            shutil.copyfile(footage, project / "assets/footage.mp4")
        subprocess.run(
            [shutil.which("npx"), "--yes", HYPERFRAMES, "render", "--fps", "30", "--quality", "high",
             "--workers", "4", "--variables", json.dumps(variables), "--output", str(out.resolve())],
            cwd=project, check=True, env={**os.environ, **QUIET})


def title(out, chapters, name):
    if name == "full":
        eyebrow, heading, sentence = "The complete demonstration", "Basira", "A viewer of CT, MR and X-ray studies."
        shown, following = "Every part of Basira, from installing it to removing it.", ""
    else:
        number = [c["id"] for c in chapters].index(name)
        chapter = chapters[number]
        eyebrow, heading, sentence = f"Chapter {number + 1} of {len(chapters)}", chapter["title"], chapter["sentence"]
        shown = chapter["shown"]
        after = chapters[number + 1:]
        following = f"Next: {after[0]['title']}" if after else "This was the last chapter."
    render("intro", script.INTRO_SECONDS, {"eyebrow": eyebrow, "title": heading, "sentence": sentence,
                                           "notice": notice()}, out / f"{name}-intro.mp4")
    render("outro", script.OUTRO_SECONDS, {"shown": shown, "next": following, "notice": notice()},
           out / f"{name}-outro.mp4")


def stamp(seconds):
    return f"{seconds // 3600:02d}:{seconds // 60 % 60:02d}:{seconds % 60:02d}.000"


def vtt(chapters):
    """Captions at the planned times, after an intro. The real times come from the edit of the recording."""
    out, start = ["WEBVTT", ""], script.INTRO_SECONDS
    for number, chapter in enumerate(chapters):
        start += script.CARD_SECONDS if number else 0
        for scene in chapter["scenes"]:
            end = start + scene["seconds"]
            out += [f"{stamp(start)} --> {stamp(end)}", scene["caption"], ""]
            start = end
    return "\n".join(out)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("out", type=Path)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("title").add_argument("chapter")
    commands.add_parser("captions")
    scene_command = commands.add_parser("scene")
    scene_command.add_argument("chapter")
    scene_command.add_argument("number", type=int)
    scene_command.add_argument("footage", type=Path)
    scene_command.add_argument("--box", default="")
    scene_command.add_argument("--place", choices=("bottom", "top"), default="bottom")
    args = parser.parse_args()
    if args.out.resolve().is_relative_to(ROOT):
        parser.error("render outside the repository")
    args.out.mkdir(parents=True, exist_ok=True)
    chapters = script.load()
    by_id = {c["id"]: c for c in chapters}
    known = args.command == "captions" or args.chapter in by_id or (args.command, args.chapter) == ("title", "full")
    if not known:
        parser.error(f"no chapter {args.chapter}")
    if args.command == "title":
        title(args.out, chapters, args.chapter)
    elif args.command == "captions":
        for name, chapter in by_id.items():
            (args.out / f"{name}.vtt").write_text(vtt([chapter]), encoding="utf-8")
        (args.out / "full.vtt").write_text(vtt(chapters), encoding="utf-8")
    else:
        scenes = by_id[args.chapter]["scenes"]
        if not 1 <= args.number <= len(scenes):
            parser.error(f"{args.chapter} has scenes 1 to {len(scenes)}")
        scene = scenes[args.number - 1]
        variables = {"caption": scene["caption"], "place": args.place, "box": args.box,
                     "simulated": "stand-in" in scene.get("needs", [])}
        render("overlay", scene["seconds"], variables, args.out / f"{args.chapter}-{args.number:02d}.mp4", args.footage)


if __name__ == "__main__":
    sys.exit(main())
