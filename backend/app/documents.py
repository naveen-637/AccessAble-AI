import io
import re
import subprocess
import zipfile
from pathlib import PurePosixPath

import fitz
from docx import Document
from docx.table import Table
from docx.text.paragraph import Paragraph
from fastapi import HTTPException, UploadFile
from PIL import Image, ImageOps

MAX_PIXELS = 16_000_000
MAX_PAGES = 30
MAX_TEXT = 120_000


async def read_upload(file: UploadFile, limit: int) -> tuple[str, bytes]:
    try:
        data = await file.read(limit + 1)
    finally:
        await file.close()
    if len(data) > limit:
        raise HTTPException(413, "Upload exceeds the file size limit.")
    if not data:
        raise HTTPException(422, "The file is empty.")
    name = PurePosixPath((file.filename or "Upload").replace(chr(92), "/")).name
    name = "".join(c for c in name if c.isprintable()).strip()
    if not name or len(name) > 160:
        raise HTTPException(422, "Use a filename between 1 and 160 characters.")
    return name, data


def open_image(data: bytes) -> Image.Image:
    with Image.open(io.BytesIO(data), formats=["PNG", "JPEG"]) as image:
        if image.width * image.height > MAX_PIXELS:
            raise ValueError("Image exceeds pixel limit")
        return ImageOps.exif_transpose(image).convert("RGB")


def ocr(image_bytes: bytes) -> str:
    try:
        result = subprocess.run(
            ["tesseract", "stdin", "stdout", "-l", "eng+tam", "--psm", "3"],
            input=image_bytes, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
            timeout=12, check=True,
        )
    except subprocess.TimeoutExpired as exc:
        raise HTTPException(422, "OCR exceeded the time limit. Try a smaller document.") from exc
    except (OSError, subprocess.CalledProcessError) as exc:
        raise HTTPException(503, "OCR is temporarily unavailable.") from exc
    return result.stdout.decode("utf-8", errors="replace")


def png_bytes(image: Image.Image) -> bytes:
    buffer = io.BytesIO()
    image.save(buffer, "PNG")
    return buffer.getvalue()


def extract(name: str, data: bytes) -> tuple[str, list[dict]]:
    suffix = PurePosixPath(name).suffix.lower()
    try:
        if suffix == ".pdf" and data.startswith(b"%PDF-"):
            kind = "pdf"
            with fitz.open(stream=data, filetype="pdf") as pdf:
                if pdf.needs_pass or len(pdf) > MAX_PAGES:
                    raise ValueError("Unsupported PDF")
                pages = []
                scans = 0
                for page in pdf:
                    content = page.get_text(sort=True).strip()
                    if len(content) < 24:
                        scans += 1
                        if scans > 8 or page.rect.width * page.rect.height * 2.25 > MAX_PIXELS:
                            raise ValueError("Scanned PDF exceeds OCR limits")
                        detected = ocr(page.get_pixmap(matrix=fitz.Matrix(1.5, 1.5), alpha=False).tobytes("png"))
                        content = detected.strip() or content
                    fields = [widget.field_label or widget.field_name for widget in page.widgets()]
                    labels = [label for label in fields if label]
                    if labels:
                        content += "\n\nForm field labels:\n" + "\n".join(labels)
                    pages.append(content)
        elif suffix == ".docx" and data.startswith(b"PK"):
            kind = "docx"
            with zipfile.ZipFile(io.BytesIO(data)) as archive:
                entries = archive.infolist()
                if len(entries) > 1500 or sum(entry.file_size for entry in entries) > 32_000_000:
                    raise ValueError("DOCX exceeds decompression limits")
                if "word/document.xml" not in archive.namelist():
                    raise ValueError("Missing Word document")
            parts = []
            for block in Document(io.BytesIO(data)).iter_inner_content():
                if isinstance(block, Paragraph):
                    parts.append(block.text)
                elif isinstance(block, Table):
                    parts.extend(" | ".join(cell.text for cell in row.cells) for row in block.rows)
            content = "\n".join(parts)
            pages = [content[i:i + 4000] for i in range(0, len(content), 4000)]
        elif suffix in {".png", ".jpg", ".jpeg"}:
            kind = "image"
            pages = [ocr(png_bytes(open_image(data)))]
        else:
            raise HTTPException(415, "Upload a valid PDF, DOCX, PNG or JPEG file.")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(422, "Could not read the file. Check its format, page count and size.") from exc
    if sum(map(len, pages)) > MAX_TEXT:
        raise HTTPException(422, "The extracted text exceeds the document limit.")
    if not any(page.strip() for page in pages):
        raise HTTPException(422, "No readable text was found.")
    return kind, [{"page": number, "text": page.strip()} for number, page in enumerate(pages, 1)]


def chunks(pages: list[dict]) -> list[dict]:
    result = []
    for page in pages:
        words = page["text"].split()
        for offset in range(0, len(words), 65):
            result.append({"page": page["page"], "text": " ".join(words[offset:offset + 90])})
            if offset + 90 >= len(words):
                break
    return [chunk for chunk in result if chunk["text"]]


def readability(text: str) -> dict:
    words = re.findall(r"\S+", text)
    sentences = [s.strip() for s in re.split(r"[.!?…]+|\n", text) if s.strip()]
    paragraphs = [p for p in re.split(r"\n\s*\n", text) if p.strip()]
    return {
        "words": len(words),
        "average_words_per_sentence": round(len(words) / max(len(sentences), 1), 1),
        "long_sentences": [s for s in sentences if len(s.split()) > 25][:12],
        "long_paragraphs": sum(len(p.split()) > 120 for p in paragraphs),
        "abbreviations_to_check": sorted(set(re.findall(r"\b[A-Z]{2,8}\b", text)))[:25],
        "long_vocabulary_to_check": sorted(set(w.strip(".,:;") for w in words if len(w) > 12))[:25],
        "note": "Experimental heuristics. Review language, context and layout manually. This is not a certified WCAG assessment.",
    }


def text_sections(text: str, size: int = 5000, *, max_sections: int = 8):
    """Prefer whitespace boundaries while retaining every character in the budget."""
    offset = 0
    for index in range(max_sections):
        end = min(offset + size, len(text))
        if end < len(text):
            minimum = max(offset + size // 2, len(text) - (max_sections - index - 1) * size)
            for split in range(end, minimum - 1, -1):
                if text[split - 1].isspace():
                    end = split
                    break
        yield text[offset:end]
        offset = end
        if offset == len(text):
            return


def fit_image(image: Image.Image) -> bytes:
    """Keep small sharp screenshots lossless and bound encoded vision payloads."""
    image.thumbnail((1800, 1800), Image.Resampling.LANCZOS)
    png = png_bytes(image)
    if len(png) <= 800_000:
        return png
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", quality=85, subsampling=0)
    return buffer.getvalue()
