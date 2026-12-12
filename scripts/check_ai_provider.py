"""Opt-in synthetic sanity check using the configured adapter and model."""
import asyncio
import io

from PIL import Image, ImageDraw

from app.config import settings
from app.services import model_provider


async def main():
    config = settings()
    missing = [name.upper() for name in ("ai_api_key", "ai_base_url", "ai_model", "vision_model")
               if not getattr(config, name)]
    if missing:
        raise SystemExit("Missing provider configuration: " + ", ".join(missing))

    provider = model_provider()
    text = await provider.generate(
        "Translate the sentence into Tamil. Keep the day and month.", {"sentence": "The deadline is January 12."}
    )
    if not any("\u0b80" <= char <= "\u0bff" for char in text):
        raise SystemExit("The model did not return Tamil script.")
    print("PASS text adapter returned Tamil script")

    image = Image.new("RGB", (256, 144), "white")
    ImageDraw.Draw(image).rectangle((16, 16, 240, 128), fill="red")
    stream = io.BytesIO()
    image.save(stream, format="PNG")
    caption = await provider.generate("Answer in English. What color is the shape?", {}, stream.getvalue())
    if "red" not in caption.lower():
        raise SystemExit("The model did not identify the red shape.")
    print("PASS vision adapter identified the red shape")


if __name__ == "__main__":
    asyncio.run(main())
