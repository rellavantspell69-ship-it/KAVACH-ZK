# Local classification experiment

This is a binary adapter for Unsloth's Qwen2.5-0.5B-Instruct, revision ae616882a38b36759fc46ac3fd6769498833b913. It does not load into Gemma. Use only fictional messages. No deployment or integration with the payment system is performed.

Use the Studio Python environment (torch 2.11.0, transformers 5.5.4, peft 0.18.1). Put config.json, tokenizer.json, tokenizer_config.json and model.safetensors from that revision in ~/.cache/kavach-qwen-05. From the repository root on Windows:

~~~powershell
$python = "$HOME/.unsloth/studio/unsloth_studio/Scripts/python.exe"
& $python research/examples.py
& $python -u research/train.py
~~~

The JSONL files are inspectable prompt/completion exports. Training uses the same examples directly from examples.py. A means a suspicious request, B means no clear request. Neither label is a verdict about a transaction. 16 training pairs are augmented with four prefixes. The 8 evaluation pairs use different phrasing. All labels are hand-authored, and neither set represents real traffic.

The script checks the weight hash, runs CPU inference in bfloat16, and optimizes a rank-4 LoRA update on the final MLP down projection. Only the final position contributes to the two-label cross entropy. The frozen inputs are cached, so optimization needs no backward pass through earlier layers. The saved adapter is reloaded for evaluation using the same two-token decision. Free-form chat generation is not evaluated. Re-running overwrites the experiment output under build/kavach-lora.

Compare base and adapter correct counts, missed requests and false alarms in metrics.json. Treat the results as a smoke test. Expand with independently reviewed multilingual examples and a fresh blind test before considering integration. Never replace deterministic safeguards based on these results.

The [saved adapter](adapter/) requires the pinned base model. In the [held-out results](adapter/metrics.json), correct classifications rose from 8/16 to 14/16. The adapter missed a refund request and flagged advice to check the official app.

## Intelligence Lab evaluation

Run `node research/benchmark.mjs` from the repository root. It trains a separate word and bigram logistic classifier and writes synthetic JSONL, weights and metrics to `build/classifier`. The 5,000 training rows use 50 base messages. The 1,000 evaluation rows use 20 separate base messages. Prefix and suffix variations test formatting sensitivity. They do not constitute 1,000 independent scenarios.

With the Studio Python environment and pinned checkpoint above, run `python research/check_adapter.py` after the benchmark. It evaluates the existing Qwen adapter on the 20 unmodified messages without network calls. The adapter missed four of ten risky requests and flagged one of ten benign examples. Results and inference times are in `build/classifier/qwen.json`.

The browser rules flagged 250 of 500 risky variants and 50 of 500 benign variants. The word classifier flagged 405 risky and 115 benign variants. Neither experimental classifier meets the release thresholds. Neither changes the checker’s verdict. Use a fresh, independently labeled dataset before making accuracy claims. Critical gaps include indirect requests, multilingual wording and contextual negation.
