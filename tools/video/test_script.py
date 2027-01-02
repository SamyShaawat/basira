"""The video script check, run on a copy with one thing broken at a time; and what render.py refuses and writes."""

import contextlib
import io
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import script

COPIED = (script.CHAPTERS, script.TITLES, script.MATRIX, script.SETS, script.DOCUMENT, *script.LABEL_SOURCES)


class Check(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        for name in COPIED:
            source, target = script.ROOT / name, self.root / name
            target.parent.mkdir(parents=True, exist_ok=True)
            if source.is_dir():
                shutil.copytree(source, target, dirs_exist_ok=True)
            else:
                shutil.copyfile(source, target)

    def run_check(self, *argv):
        with contextlib.redirect_stdout(io.StringIO()) as out:
            failed = script.main(argv, self.root)
        return failed, out.getvalue()

    def change(self, chapter, edit):
        path = self.root / script.CHAPTERS / f"{chapter}.json"
        data = json.loads(path.read_text(encoding="utf-8"))
        edit(data)
        path.write_text(json.dumps(data), encoding="utf-8")

    def assert_fails(self, message):
        failed, out = self.run_check()
        self.assertTrue(failed, out)
        self.assertIn(message, out)

    def test_the_repository_passes(self):
        self.assertEqual(self.run_check(), (False, "video script ok\n"))

    def test_a_row_without_a_scene(self):
        self.change("measurements", lambda d: d["scenes"].pop(0))
        self.assert_fails("MEAS-01 (working): in no scene, and not listed as not filmed")

    def test_an_unknown_row(self):
        self.change("chat", lambda d: d["scenes"][0]["rows"].append("CHAT-99"))
        self.assert_fails("unknown row CHAT-99")

    def test_a_row_both_filmed_and_not(self):
        self.change("chat", lambda d: d.update(cannot_film={"CHAT-01": "reason"}))
        self.assert_fails("CHAT-01: in a scene and listed as not filmed")

    def test_no_reason(self):
        self.change("viewer", lambda d: d.update(cannot_film={"VIEW-01": " "}))
        self.assert_fails("VIEW-01: no reason why it is not filmed")

    def test_a_label_the_application_does_not_have(self):
        self.change("chat", lambda d: d["scenes"][0].update(see='"Ask the doctor"'))
        self.assert_fails("chat scene 1: the application has no label 'Ask the doctor'")

    def test_a_caption_too_long_to_read(self):
        self.change("chat", lambda d: d["scenes"][0].update(caption="a" * 81, seconds=5))
        self.assert_fails("caption of 81 characters")
        self.assert_fails("5 s is too short to read the caption")

    def test_an_unknown_need_and_a_short_chapter(self):
        self.change("chat", lambda d: d.update(scenes=[{**d["scenes"][0], "needs": ["money"]}]))
        self.assert_fails("unknown need 'money'")
        self.assert_fails("chat: 20 s, not between 60 and 240")

    def test_a_data_set_the_generator_does_not_make(self):
        self.change("viewer", lambda d: d["scenes"][0].update(sets=["x-ray-of-a-cat"]))
        self.assert_fails("viewer scene 1: make_data.ts makes no data set 'x-ray-of-a-cat'")

    def test_a_data_need_without_a_set(self):
        self.change("viewer", lambda d: d["scenes"][0].pop("sets"))
        self.assert_fails('viewer scene 1: "sets" goes with the need')

    def test_a_chapter_without_data(self):
        (self.root / script.CHAPTERS / "chat.json").unlink()
        self.assert_fails("chat: no scenes, or nothing for the outro")

    def test_an_old_document_is_found_and_written_again(self):
        self.change("chat", lambda d: d.update(shown="Something else."))
        self.assert_fails("is old")
        self.assertEqual(self.run_check("--write")[0], False)
        self.assertEqual(self.run_check()[0], False)


class Render(unittest.TestCase):
    """The commands that need no HyperFrames."""

    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.out = temporary.name

    def render(self, *argv):
        command = [sys.executable, str(script.ROOT / "tools/video/render.py"), *argv]
        return subprocess.run(command, capture_output=True, text=True)

    def test_captions_follow_the_planned_times(self):
        self.assertEqual(self.render(self.out, "captions").returncode, 0)
        first = script.load()[0]["scenes"][0]
        written = Path(self.out, "install.vtt").read_text(encoding="utf-8")
        start = f"00:00:{script.INTRO_SECONDS:02d}.000 --> 00:00:{script.INTRO_SECONDS + first['seconds']:02d}.000"
        self.assertTrue(written.startswith(f"WEBVTT\n\n{start}\n{first['caption']}\n"), written[:200])
        chapters = script.load()
        scenes = sum(scene["seconds"] for chapter in chapters for scene in chapter["scenes"])
        last = script.INTRO_SECONDS + scenes + script.CARD_SECONDS * (len(chapters) - 1)
        full = Path(self.out, "full.vtt").read_text(encoding="utf-8")
        self.assertIn(f"--> 00:{last // 60:02d}:{last % 60:02d}.000\n{chapters[-1]['scenes'][-1]['caption']}", full)

    def test_wrong_requests_are_refused(self):
        for argv, message in (
            ((self.out, "title", "nope"), "no chapter nope"),
            ((self.out, "scene", "full", "1", "f.mp4"), "no chapter full"),
            ((self.out, "scene", "chat", "99", "f.mp4"), "chat has scenes 1 to"),
            ((str(script.ROOT / "rendered"), "captions"), "render outside the repository"),
        ):
            with self.subTest(message):
                done = self.render(*argv)
                self.assertEqual(done.returncode, 2, done.stderr)
                self.assertIn(message, done.stderr)
        self.assertFalse((script.ROOT / "rendered").exists())


if __name__ == "__main__":
    unittest.main()
