"""Export a fine-tuned model to GGUF format and register it with Ollama."""
import json
import os
import subprocess
import sys
import tempfile

import httpx


def export_to_gguf(model_dir: str, output_path: str, quantization: str = "q4_k_m"):
    from unsloth import FastLanguageModel

    model, tokenizer = FastLanguageModel.from_pretrained(
        model_name=model_dir,
        max_seq_length=2048,
        load_in_4bit=False,
        dtype=None,
    )
    model.save_pretrained_gguf(output_path, tokenizer, quantization_method=quantization)
    gguf_file = None
    for f in os.listdir(output_path):
        if f.endswith(".gguf"):
            gguf_file = os.path.join(output_path, f)
            break
    return gguf_file


def register_with_ollama(gguf_path: str, model_name: str, ollama_host: str = "http://ollama:11434"):
    modelfile_content = f"""FROM {gguf_path}
PARAMETER temperature 0.7
PARAMETER top_p 0.9
PARAMETER stop "### User:"
PARAMETER stop "### Instruction:"
"""
    with tempfile.NamedTemporaryFile(mode="w", suffix=".modelfile", delete=False) as f:
        f.write(modelfile_content)
        modelfile_path = f.name

    try:
        resp = httpx.post(
            f"{ollama_host}/api/create",
            json={"name": model_name, "modelfile": modelfile_content},
            timeout=httpx.Timeout(600.0),
        )
        resp.raise_for_status()
        return resp.json()
    finally:
        os.unlink(modelfile_path)


def export_and_register(
    model_dir: str,
    model_name: str,
    quantization: str = "q4_k_m",
    ollama_host: str = "http://ollama:11434",
    status_file: str | None = None,
):
    def update_status(status: str, message: str):
        if status_file:
            with open(status_file, "w") as f:
                json.dump({"status": status, "message": message}, f)

    export_dir = os.path.join(os.path.dirname(model_dir), "gguf")
    os.makedirs(export_dir, exist_ok=True)

    update_status("exporting", f"Converting to GGUF ({quantization})...")
    gguf_path = export_to_gguf(model_dir, export_dir, quantization)

    if not gguf_path:
        update_status("error", "GGUF export failed — no .gguf file produced")
        return None

    update_status("registering", f"Registering {model_name} with Ollama...")
    register_with_ollama(gguf_path, model_name, ollama_host)

    update_status("complete", f"Model {model_name} is ready to use!")
    return gguf_path


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python export_to_ollama.py <model_dir> <model_name> [quantization]")
        sys.exit(1)
    model_dir = sys.argv[1]
    model_name = sys.argv[2]
    quant = sys.argv[3] if len(sys.argv) > 3 else "q4_k_m"
    ollama_host = os.environ.get("OLLAMA_HOST", "http://ollama:11434")
    result = export_and_register(model_dir, model_name, quant, ollama_host)
    if result:
        print(f"Success! Model exported to: {result}")
    else:
        print("Export failed.")
        sys.exit(1)
