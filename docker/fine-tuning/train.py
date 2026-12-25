import json
import os
import sys
import yaml
from pathlib import Path

def load_config(config_path: str) -> dict:
    with open(config_path) as f:
        return yaml.safe_load(f)


def load_dataset(dataset_path: str, dataset_format: str):
    from datasets import Dataset

    with open(dataset_path) as f:
        raw = json.load(f)

    if dataset_format == "alpaca":
        texts = []
        for item in raw:
            instruction = item["instruction"]
            inp = item.get("input", "")
            output = item["output"]
            if inp:
                text = f"### Instruction:\n{instruction}\n\n### Input:\n{inp}\n\n### Response:\n{output}"
            else:
                text = f"### Instruction:\n{instruction}\n\n### Response:\n{output}"
            texts.append({"text": text})
        return Dataset.from_list(texts)

    elif dataset_format == "chat":
        texts = []
        for item in raw:
            parts = []
            for msg in item["conversations"]:
                role = msg["role"]
                content = msg["content"]
                if role == "system":
                    parts.append(f"### System:\n{content}")
                elif role == "user":
                    parts.append(f"### User:\n{content}")
                elif role == "assistant":
                    parts.append(f"### Assistant:\n{content}")
            texts.append({"text": "\n\n".join(parts)})
        return Dataset.from_list(texts)

    elif dataset_format == "completion":
        return Dataset.from_list(raw)

    else:
        raise ValueError(f"Unknown dataset format: {dataset_format}")


def train(config: dict, job_dir: str):
    from unsloth import FastLanguageModel
    from trl import SFTTrainer
    from transformers import TrainingArguments

    status_file = os.path.join(job_dir, "status.json")

    def update_status(status: str, **kwargs):
        data = {"status": status, **kwargs}
        with open(status_file, "w") as f:
            json.dump(data, f)

    update_status("loading_model", message="Loading base model...")

    base_model = config["base_model"]
    max_seq_length = config.get("max_seq_length", 2048)
    load_in_4bit = config.get("load_in_4bit", True)

    model, tokenizer = FastLanguageModel.from_pretrained(
        model_name=base_model,
        max_seq_length=max_seq_length,
        load_in_4bit=load_in_4bit,
        dtype=None,
    )

    lora_r = config.get("lora_r", 16)
    lora_alpha = config.get("lora_alpha", 16)
    lora_dropout = config.get("lora_dropout", 0)
    target_modules = config.get("target_modules", [
        "q_proj", "k_proj", "v_proj", "o_proj",
        "gate_proj", "up_proj", "down_proj",
    ])

    model = FastLanguageModel.get_peft_model(
        model,
        r=lora_r,
        lora_alpha=lora_alpha,
        lora_dropout=lora_dropout,
        target_modules=target_modules,
        bias="none",
        use_gradient_checkpointing="unsloth",
        random_state=3407,
    )

    update_status("loading_dataset", message="Loading dataset...")

    dataset_path = config["dataset_path"]
    dataset_format = config.get("dataset_format", "alpaca")
    dataset = load_dataset(dataset_path, dataset_format)

    update_status("training", message=f"Training on {len(dataset)} samples...", total_steps=0)

    epochs = config.get("epochs", 3)
    batch_size = config.get("batch_size", 2)
    gradient_accumulation = config.get("gradient_accumulation_steps", 4)
    learning_rate = config.get("learning_rate", 2e-4)
    warmup_steps = config.get("warmup_steps", 5)
    save_steps = config.get("save_steps", 50)
    logging_steps = config.get("logging_steps", 10)

    output_dir = os.path.join(job_dir, "checkpoints")

    class StatusCallback:
        def __init__(self):
            self.current_step = 0

        def on_log(self, args, state, control, logs=None, **kwargs):
            self.current_step = state.global_step
            loss = logs.get("loss", 0) if logs else 0
            update_status(
                "training",
                message=f"Step {state.global_step}/{state.max_steps}",
                current_step=state.global_step,
                total_steps=state.max_steps,
                loss=round(loss, 4),
                epoch=round(state.epoch, 2) if state.epoch else 0,
            )

    from transformers import TrainerCallback

    class ProgressCallback(TrainerCallback):
        def on_log(self, args, state, control, logs=None, **kwargs):
            loss = logs.get("loss", 0) if logs else 0
            update_status(
                "training",
                message=f"Step {state.global_step}/{state.max_steps}",
                current_step=state.global_step,
                total_steps=state.max_steps,
                loss=round(loss, 4),
                epoch=round(state.epoch, 2) if state.epoch else 0,
            )

    trainer = SFTTrainer(
        model=model,
        tokenizer=tokenizer,
        train_dataset=dataset,
        dataset_text_field="text",
        max_seq_length=max_seq_length,
        dataset_num_proc=2,
        packing=False,
        callbacks=[ProgressCallback()],
        args=TrainingArguments(
            per_device_train_batch_size=batch_size,
            gradient_accumulation_steps=gradient_accumulation,
            warmup_steps=warmup_steps,
            num_train_epochs=epochs,
            learning_rate=learning_rate,
            fp16=True,
            logging_steps=logging_steps,
            save_steps=save_steps,
            output_dir=output_dir,
            optim="adamw_8bit",
            weight_decay=0.01,
            lr_scheduler_type="linear",
            seed=3407,
            report_to="none",
        ),
    )

    trainer.train()

    update_status("saving", message="Saving fine-tuned model...")

    merged_dir = os.path.join(job_dir, "merged")
    model.save_pretrained_merged(merged_dir, tokenizer, save_method="merged_16bit")

    update_status("complete", message="Training complete!", model_path=merged_dir)
    return merged_dir


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python train.py <config.yaml> <job_dir>")
        sys.exit(1)
    cfg = load_config(sys.argv[1])
    train(cfg, sys.argv[2])
