"""Download and verify immutable model artifacts during image build."""
import hashlib
import sys
from pathlib import Path
from urllib.request import urlopen

ORIGIN = "https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2/resolve/e8f8c211226b894fcb81acc59f3b34ba3efd5f42/"
FILES = [
    ("onnx/model_quint8_avx2.onnx", "model.onnx", "98a01d88b7de996cdea58c32ca71208c09968d143798814b2ea09d3439dc334f"),
    ("tokenizer.json", "tokenizer.json", "2c3387be76557bd40970cec13153b3bbf80407865484b209e655e5e4729076b8"),
]

if __name__ == "__main__":
    target = Path(sys.argv[1])
    target.mkdir(parents=True, exist_ok=True)
    for remote, name, expected in FILES:
        temporary = target / (name + ".partial")
        digest = hashlib.sha256()
        with urlopen(ORIGIN + remote, timeout=120) as response, temporary.open("wb") as handle:
            for chunk in iter(lambda: response.read(1024 * 1024), b""):
                digest.update(chunk)
                handle.write(chunk)
        if digest.hexdigest() != expected:
            raise SystemExit(f"Model checksum mismatch for {name}")
        temporary.replace(target / name)
