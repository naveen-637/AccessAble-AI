"""Run against the real Sentence Transformers worker. Uses synthetic content."""
import math
import os
from urllib.error import HTTPError
from urllib.request import Request, urlopen
import json


def post(url, texts, key):
    payload = json.dumps({"texts": texts}, ensure_ascii=False).encode()
    return urlopen(Request(url, data=payload, headers={
        "Content-Type": "application/json",
        "Authorization": f"Bearer {key}",
    }), timeout=150)


def main():
    endpoint = os.environ.get("EMBEDDING_URL", "http://localhost:8001/embed")
    key = os.environ["EMBEDDING_KEY"]
    try:
        post(endpoint, ["test"], "")
    except HTTPError as error:
        assert error.code == 401
    else:
        raise AssertionError("Embedding worker must reject unauthenticated traffic")
    with post(endpoint, [
        "The application deadline is January 12.",
        "விண்ணப்பிக்க கடைசி நாள் ஜனவரி 12.",
        "Bananas grow in tropical climates.",
        "When must I submit the application?",
    ], key) as response:
        english, tamil, irrelevant, question = json.load(response)["vectors"]
    for vector in (english, tamil, irrelevant, question):
        assert len(vector) == 384
        assert math.isclose(sum(x*x for x in vector), 1.0, abs_tol=1e-3)
    for query, positive in ((tamil, english), (question, english)):
        matched = sum(x*y for x, y in zip(query, positive, strict=True))
        unrelated = sum(x*y for x, y in zip(query, irrelevant, strict=True))
        assert matched > 0.35 and matched > unrelated + 0.10
        print(f"PASS semantic match {matched:.3f}, distractor {unrelated:.3f}")


if __name__ == "__main__":
    main()
