# Exercise files

Downloadable, parameterized versions of the lab commands used in the hosting and hardware modules. Every file binds to loopback, pins nothing you have not reviewed, and contains placeholders in angle brackets that you must replace after reading the lesson that introduces them.

| File | Used by | Replace before use |
|---|---|---|
| `serve.sh` | llama.cpp labs in the hardware lanes, hosting labs, and first-program modules | `MODEL`, `CTX`, `NGL`, `DEVICES`, `PORT` environment variables |
| `compose.yaml` | Open WebUI + Ollama Compose lab | both image tags or digests, `WEBUI_SECRET_KEY` in the shell |
| `litellm_config.yaml` | LiteLLM gateway lab | the Ollama model tag and, optionally, the hosted model id |
| `eval-skeleton/` | Evaluation-that-catches-regressions module | the prompts and expected answers in `cases.json` |

These files are learning artifacts, not production deployments. Review the security contract in the hosting module before running any of them.
