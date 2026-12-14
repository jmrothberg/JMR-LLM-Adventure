"""Download optional Whisper Small for both WebGPU and CPU recognition."""
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1] / "browser_adventure" / "local_models"
COMMON = ("tokenizer.json", "tokenizer_config.json", "config.json",
          "generation_config.json", "preprocessor_config.json")


def install(repo, models):
    folder = ROOT / repo
    (folder / "onnx").mkdir(parents=True, exist_ok=True)
    api = f"https://huggingface.co/api/models/{repo}/tree/main"
    sizes = {}
    for suffix in ("", "/onnx"):
        tree = subprocess.check_output(["curl", "-fsSL", "--retry", "3", api + suffix])
        sizes.update({entry["path"]: entry["size"] for entry in json.loads(tree)})

    def fetch(name):
        path = folder / name
        if path.exists() and path.stat().st_size == sizes[name]:
            return
        temporary = path.with_suffix(path.suffix + ".part")
        subprocess.run(["curl", "-fsSL", "--retry", "3",
                        f"https://huggingface.co/{repo}/resolve/main/{name}",
                        "-o", temporary], check=True)
        if temporary.stat().st_size != sizes[name]:
            raise ValueError(f"Unexpected size for {repo}/{name}")
        temporary.replace(path)

    with ThreadPoolExecutor(4) as pool:
        list(pool.map(fetch, (*COMMON, *models)))
    (folder / "ready").write_text(repo)
    print(repo)


if __name__ == "__main__":
    install("onnx-community/whisper-small.en", (
        "onnx/encoder_model_fp16.onnx", "onnx/decoder_model_merged.onnx"))
    install("Xenova/whisper-small.en", (
        "onnx/encoder_model_quantized.onnx", "onnx/decoder_model_merged_quantized.onnx"))
