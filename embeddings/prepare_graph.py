"""Externalize the large token lookup table without changing inference math."""
import sys
from pathlib import Path

import numpy as np
import onnx
from onnx import helper, numpy_helper


def prepare(directory: Path):
    model = onnx.load(directory / "model.onnx")
    graph = model.graph
    weight_name = "embeddings.word_embeddings.weight_quantized"
    weight = next(value for value in graph.initializer if value.name == weight_name)
    gather = next(node for node in graph.node if list(node.input) == [weight_name, "input_ids"])
    if gather.op_type != "Gather" or len(gather.output) != 1 or list(weight.dims) != [250037, 384]:
        raise ValueError("Unexpected embedding lookup layout")
    weight_values = numpy_helper.to_array(weight)
    np.save(directory / "word_embeddings.npy", weight_values, allow_pickle=False)
    graph.input.append(helper.make_tensor_value_info(gather.output[0], weight.data_type, ["batch", "sequence", 384]))
    graph.node.remove(gather)
    graph.initializer.remove(weight)
    onnx.checker.check_model(model)
    onnx.save(model, directory / "encoder.onnx")


if __name__ == "__main__":
    prepare(Path(sys.argv[1]))
