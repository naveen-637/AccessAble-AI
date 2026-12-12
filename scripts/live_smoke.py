"""Opt-in smoke using a disposable document and two existing test accounts."""
import io
import os

import fitz
import httpx
from PIL import Image, ImageDraw, ImageFont

REQUIRED = ("LIVE_API_URL", "SUPABASE_URL", "SUPABASE_KEY", "LIVE_USER_EMAIL",
            "LIVE_USER_PASSWORD", "LIVE_OTHER_EMAIL", "LIVE_OTHER_PASSWORD")


def main():
    missing = [key for key in REQUIRED if not os.environ.get(key)]
    if missing:
        raise SystemExit("Missing test configuration: " + ", ".join(missing))
    api = os.environ["LIVE_API_URL"].rstrip("/")
    supabase = os.environ["SUPABASE_URL"].rstrip("/")
    with httpx.Client(timeout=150) as client:
        def login(prefix):
            reply = client.post(supabase + "/auth/v1/token", params={"grant_type": "password"},
                                headers={"apikey": os.environ["SUPABASE_KEY"]}, json={
                                    "email": os.environ[prefix + "_EMAIL"],
                                    "password": os.environ[prefix + "_PASSWORD"],
                                })
            reply.raise_for_status()
            return {"Authorization": f"Bearer {reply.json()['access_token']}"}

        owner = login("LIVE_USER")
        other = login("LIVE_OTHER")
        with fitz.open() as pdf:
            page = pdf.new_page()
            page.insert_text((60, 90), "The application deadline is January 12. Submit the signed application.")
            upload = client.post(api + "/documents", headers=owner,
                                 files={"file": ("accessable-smoke.pdf", pdf.tobytes(), "application/pdf")})
        upload.raise_for_status()
        destination = api + "/documents/" + upload.json()["id"]
        try:
            assert client.get(destination, headers=other).status_code == 404
            assert client.delete(destination, headers=other).status_code == 404
            for mode, language in (("simplify", "en"), ("summarize", "en"), ("translate", "ta"),
                                   ("chat", "en"), ("chat", "ta")):
                response = client.post(destination + "/actions", headers=owner, json={
                    "mode": mode,
                    "language": language,
                    "question": ("விண்ணப்பிக்க கடைசி நாள் எப்போது?" if language == "ta"
                                 else "When is the application deadline?") if mode == "chat" else "",
                })
                response.raise_for_status()
                result = response.json()
                assert result["text"].strip()
                if language == "ta":
                    assert any("\u0b80" <= char <= "\u0bff" for char in result["text"])
                if mode == "chat":
                    assert "12" in result["text"] and any(source["page"] == 1 for source in result["sources"])
                print(f"PASS {mode} ({language})")
            sample = Image.new("RGB", (640, 360), "white")
            drawing = ImageDraw.Draw(sample)
            drawing.rectangle((60, 120, 300, 260), fill="red")
            drawing.rectangle((340, 120, 580, 260), fill="blue")
            drawing.text((70, 65), "DEMO SCREEN", fill="black", font=ImageFont.load_default(size=40))
            stream = io.BytesIO()
            sample.save(stream, "PNG")
            response = client.post(api + "/screen", headers=owner, data={"language": "en"},
                                   files={"file": ("smoke.png", stream.getvalue(), "image/png")})
            response.raise_for_status()
            result = response.json()
            assert not result.get("notice"), "Vision request used OCR-only fallback"
            description = result["text"].lower()
            assert "red" in description and "blue" in description, "Verify visible color descriptions"
            print("PASS vision (English)")
        finally:
            client.delete(destination, headers=owner).raise_for_status()
        assert client.get(destination, headers=owner).status_code == 404
        print("PASS owner deletion and cross-account isolation")


if __name__ == "__main__":
    main()
