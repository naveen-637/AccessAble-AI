"""CPU INT8 encoder for the pinned Phase 3 MiniLM checkpoint."""
import os

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer


class OnnxEncoder:
    def __init__(self):
        directory = os.getenv("ONNX_MODEL_DIR", "/opt/accessable-model")
        config = ort.SessionOptions()
        config.intra_op_num_threads = 1
        config.inter_op_num_threads = 1
        config.enable_cpu_mem_arena = False
        config.enable_mem_pattern = False
        config.add_session_config_entry("session.disable_prepacking", "1")
        config.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_BASIC
        self.session = ort.InferenceSession(f"{directory}/encoder.onnx", config, providers=["CPUExecutionProvider"])
        self.inputs = {value.name for value in self.session.get_inputs()}
        self.word_embeddings = np.load(f"{directory}/word_embeddings.npy", mmap_mode="r", allow_pickle=False)
        self.tokenizer = Tokenizer.from_file(f"{directory}/tokenizer.json")
        self.tokenizer.enable_truncation(max_length=128)
        pad = self.tokenizer.token_to_id("<pad>")
        self.tokenizer.enable_padding(pad_id=pad, pad_token="<pad>")

    def encode(self, texts, normalize_embeddings=True):
        vectors = []
        for text in texts:
            items = [self.tokenizer.encode(text.strip())]
            arrays = {
                "input_ids": np.asarray([item.ids for item in items], dtype=np.int64),
                "attention_mask": np.asarray([item.attention_mask for item in items], dtype=np.int64),
                "token_type_ids": np.asarray([item.type_ids for item in items], dtype=np.int64),
            }
            arrays["/embeddings/word_embeddings/Gather_output_0_quantized"] = self.word_embeddings[arrays["input_ids"]]
            hidden, *_ = self.session.run(None, {key: arrays[key] for key in self.inputs})
            mask = arrays["attention_mask"][:, :, None].astype(np.float32)
            pooled = (hidden * mask).sum(axis=1) / np.maximum(mask.sum(axis=1), 1)
            if normalize_embeddings:
                pooled /= np.maximum(np.linalg.norm(pooled, axis=1, keepdims=True), 1e-12)
            vectors.extend(pooled.tolist())
        return np.asarray(vectors, dtype=np.float32)
