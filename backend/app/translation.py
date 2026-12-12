"""Tamil translation policy and output checks."""
import re
import unicodedata

from fastapi import HTTPException

TAMIL_GUIDANCE = (
    "Use idiomatic, standard written Tamil (தமிழ்). Prefer common Tamil words, "
    "natural subject–object–verb order and complete sentences. Proofread spelling, "
    "suffixes and agreement. Use Tamil script for the prose. Retain original "
    "Latin product names, URLs, identifiers and acronyms only where needed. "
    "Preserve names, numbers, units, dates and meaning. Do not introduce other "
    "scripts or pad the output with an English paraphrase."
)


def tamil_script_ok(result: str) -> bool:
    prose = re.sub(r"```[\s\S]*?```|`[^`]*`", "", result)
    letters = [char for char in prose if char.isalpha()]
    tamil = [char for char in letters if "\u0b80" <= char <= "\u0bff"]
    if any(not ("\u0b80" <= char <= "\u0bff" or "LATIN" in unicodedata.name(char, "")) for char in letters):
        return False
    return len(letters) < 12 or bool(tamil)


async def translate_tamil(provider, instruction, section):
    payload = {"source": section}
    result = await provider.generate(f"{instruction} {TAMIL_GUIDANCE}", payload)
    if tamil_script_ok(result):
        return result
    result = await provider.generate(
        f"{instruction} {TAMIL_GUIDANCE} Return a corrected translation in Tamil script, with no commentary.",
        payload,
    )
    if not tamil_script_ok(result):
        raise HTTPException(502, "The model returned mixed-script Tamil twice. Try a shorter selection.")
    return result
