import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
TERMS = ROOT / "docs/release-evidence/evergreen-owner-transcription.txt"
DRAFT = ROOT / "docs/release-evidence/evergreen-installation-agreement-DRAFT.txt"

class ReviewDraftTests(unittest.TestCase):
    def test_complete_ordered_section_markers(self):
        import re
        terms = TERMS.read_text(encoding="utf-8")
        self.assertEqual([int(n) for n in re.findall(r"^(\d+)\.\s+[A-Z]", terms, re.M)], list(range(1, 16)))
        self.assertIn("MICROSOFT EDGE WEBVIEW2 RUNTIME", terms)
        self.assertIn("DISTRIBUTABLE CODE", terms)
        self.assertIn("REQUIRED NOTICES TO END USERS", terms)
        self.assertIn("EFFET JURIDIQUE", terms)
        self.assertNotIn("WEBVIEW2 RUNTIME (FIXED VERSION)", terms)
    def test_draft_preserves_complete_transcription_and_separate_mit(self):
        draft = DRAFT.read_text(encoding="utf-8")
        self.assertIn(TERMS.read_text(encoding="utf-8"), draft)
        self.assertIn((ROOT / "LICENSE").read_text(encoding="utf-8").strip(), draft)
        for text in ("DRAFT ONLY", "Microsoft Defender SmartScreen",
                     "collects and sends end-user information to Microsoft",
                     "https://aka.ms/privacy",
                     "https://learn.microsoft.com/en-us/microsoft-edge/privacy-whitepaper#smartscreen",
                     "affirmatively accept", "Declining must leave the existing installation"):
            self.assertIn(text, draft)
if __name__ == "__main__":
    unittest.main()
