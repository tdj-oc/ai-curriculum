/* Curated primary and canonical sources for optional study beyond each module. */
(function () {
  'use strict';

  var course = window.LOCAL_AI_COURSE;
  if (!course || !Array.isArray(course.modules)) return;

  var sources = {
    googleLlm: {
      title: 'Google Machine Learning Crash Course: Large language models',
      kind: 'Official guide',
      href: 'https://developers.google.com/machine-learning/crash-course/llm',
      why: 'Revisits tokens, context, Transformers, and generation in a shorter interactive sequence from an established teaching program.'
    },
    pytorchTensors: {
      title: 'PyTorch tutorial: Tensors',
      kind: 'Official guide',
      href: 'https://docs.pytorch.org/tutorials/beginner/basics/tensorqs_tutorial.html',
      why: 'Turns shapes, data types, devices, and tensor operations into small executable examples using a widely used framework.'
    },
    googleEmbeddings: {
      title: 'Google Machine Learning Crash Course: Embeddings',
      kind: 'Official guide',
      href: 'https://developers.google.com/machine-learning/crash-course/embeddings',
      why: 'Explains how vectors place related items near one another and includes exercises that connect geometry to practical recommendations.'
    },
    embeddingProjector: {
      title: 'TensorFlow Embedding Projector',
      kind: 'Interactive tool',
      href: 'https://projector.tensorflow.org/',
      why: 'Lets you inspect high-dimensional vectors in two or three dimensions; use public or synthetic data rather than uploading private text.'
    },
    word2vec: {
      title: 'Efficient Estimation of Word Representations in Vector Space',
      kind: 'Research paper',
      href: 'https://arxiv.org/abs/1301.3781',
      why: 'The original word2vec paper shows an influential method for learning vector representations and how their quality was evaluated.'
    },
    attentionPaper: {
      title: 'Attention Is All You Need',
      kind: 'Research paper',
      href: 'https://arxiv.org/abs/1706.03762',
      why: 'The original Transformer paper is the canonical source for scaled attention, multi-head attention, and the architecture that followed.'
    },
    tokenizers: {
      title: 'Hugging Face Tokenizers documentation',
      kind: 'Official guide',
      href: 'https://huggingface.co/docs/tokenizers/index',
      why: 'Shows how normalization, splitting, vocabulary lookup, special tokens, and offsets become an actual tokenization pipeline.'
    },
    generation: {
      title: 'Hugging Face generation strategies',
      kind: 'Official guide',
      href: 'https://huggingface.co/docs/transformers/generation_strategies',
      why: 'Connects generation controls to greedy decoding, sampling, beam search, stopping, and cache behavior in a real inference library.'
    },
    cache: {
      title: 'Hugging Face: Caching',
      kind: 'Official guide',
      href: 'https://huggingface.co/docs/transformers/cache_explanation',
      why: 'Derives key/value cache shapes and shows exactly what is appended and reused as one new token is generated.'
    },
    nucleus: {
      title: 'The Curious Case of Neural Text Degeneration',
      kind: 'Research paper',
      href: 'https://arxiv.org/abs/1904.09751',
      why: 'Introduces nucleus sampling and provides evidence for why a decoding rule can change output quality without changing model weights.'
    },
    gptq: {
      title: 'GPTQ: Accurate Post-Training Quantization for Generative Pre-trained Transformers',
      kind: 'Research paper',
      href: 'https://arxiv.org/abs/2210.17323',
      why: 'Explains a widely referenced post-training method and evaluates the relationship among bit width, memory, speed, and accuracy.'
    },
    awq: {
      title: 'AWQ: Activation-aware Weight Quantization',
      kind: 'Research paper',
      href: 'https://arxiv.org/abs/2306.00978',
      why: 'Shows why protecting a small set of activation-important weight channels can improve low-bit inference quality.'
    },
    nvidiaGpu: {
      title: 'NVIDIA deep-learning performance: GPU architecture fundamentals',
      kind: 'Official guide',
      href: 'https://docs.nvidia.com/deeplearning/performance/dl-performance-gpu-background/index.html',
      why: 'Explains compute, memory hierarchy, bandwidth, and parallel execution from the hardware vendor’s performance documentation.'
    },
    llamaCpp: {
      title: 'llama.cpp project documentation',
      kind: 'Official project',
      href: 'https://github.com/ggml-org/llama.cpp',
      why: 'The maintained source documents supported platforms, GGUF models, build options, local commands, server behavior, and performance notes.'
    },
    ollama: {
      title: 'Ollama quickstart',
      kind: 'Official guide',
      href: 'https://docs.ollama.com/quickstart',
      why: 'Provides current Windows, macOS, and Linux entry points plus the supported command and API paths for a first local response.'
    },
    ollamaGpu: {
      title: 'Ollama hardware and GPU support',
      kind: 'Official guide',
      href: 'https://docs.ollama.com/gpu',
      why: 'Lists current NVIDIA, AMD, Apple Metal, and Vulkan support plus device-selection controls used to verify a hardware-specific run.'
    },
    ollamaFaq: {
      title: 'Ollama frequently asked questions: model scheduling',
      kind: 'Official guide',
      href: 'https://docs.ollama.com/faq',
      why: 'Explains how model fit, context, parallel requests, and available memory affect single- and multi-GPU loading decisions.'
    },
    qwenCoderGguf: {
      title: 'Qwen2.5-Coder-32B-Instruct GGUF publisher repository',
      kind: 'Official model repository',
      href: 'https://huggingface.co/Qwen/Qwen2.5-Coder-32B-Instruct-GGUF',
      why: 'Provides the publisher model card, license, quantization choices, file sizes, version history, and artifact metadata used in the practical.'
    },
    llamaMultiGpu: {
      title: 'llama.cpp multi-GPU guide',
      kind: 'Official project guide',
      href: 'https://github.com/ggml-org/llama.cpp/blob/master/docs/multi-gpu.md',
      why: 'Defines current device, layer-split, tensor-split, fit, cache, and topology behavior instead of relying on copied command folklore.'
    },
    llamaBuild: {
      title: 'llama.cpp local build guide',
      kind: 'Official project guide',
      href: 'https://github.com/ggml-org/llama.cpp/blob/master/docs/build.md',
      why: 'Documents current CMake, compiler, CUDA, Metal, Windows, and other backend requirements for producing a reviewed local binary.'
    },
    piLlamaCpp: {
      title: 'Pi coding agent: llama.cpp router guide (version 0.84.4)',
      kind: 'Official project guide',
      href: 'https://github.com/earendil-works/pi/blob/v0.84.4/packages/coding-agent/docs/llama-cpp.md',
      why: 'Documents router mode, explicit model loading, local provider configuration, context controls, and troubleshooting for a Pi-to-llama.cpp workflow, at the Pi version the course pins; later versions describe different commands.'
    },
    vllm: {
      title: 'vLLM documentation',
      kind: 'Official guide',
      href: 'https://docs.vllm.ai/',
      why: 'Covers high-throughput serving, continuous batching, PagedAttention, compatible APIs, metrics, quantization, and distributed execution.'
    },
    http: {
      title: 'RFC 9110: HTTP Semantics',
      kind: 'Internet standard',
      href: 'https://www.rfc-editor.org/rfc/rfc9110.html',
      why: 'Defines the request, response, method, status, and caching semantics beneath an inference API instead of relying on one vendor’s examples.'
    },
    liteLlmProxy: {
      title: 'LiteLLM AI Gateway quickstart',
      kind: 'Official guide',
      href: 'https://docs.litellm.ai/docs/proxy/docker_quick_start',
      why: 'Documents the current proxy container, model configuration, authentication, virtual keys, database-free limits, and client-facing API flow.'
    },
    liteLlmCache: {
      title: 'LiteLLM gateway caching guide',
      kind: 'Official guide',
      href: 'https://docs.litellm.ai/docs/proxy/caching',
      why: 'Separates exact and semantic response caches and documents opt-in controls, expiry, bypass, deletion, shared-cache choices, and agent-session risks.'
    },
    openRouterReasoning: {
      title: 'OpenRouter reasoning controls',
      kind: 'Official guide',
      href: 'https://openrouter.ai/docs/guides/best-practices/reasoning-tokens',
      why: 'Shows how to discover model-specific effort levels and inspect reasoning support instead of presenting one unsupported universal selector.'
    },
    openRouterPrivacy: {
      title: 'OpenRouter data collection and privacy',
      kind: 'Official privacy guide',
      href: 'https://openrouter.ai/docs/guides/privacy/data-collection',
      why: 'Explains current prompt, response, and metadata handling at the hosted routing layer so learners can review the real external data boundary.'
    },
    openAiReasoning: {
      title: 'OpenAI reasoning models guide',
      kind: 'Official guide',
      href: 'https://developers.openai.com/api/docs/guides/reasoning',
      why: 'Explains reasoning tokens and the reasoning-effort parameter across OpenAI’s reasoning-capable model family, showing that effort values and defaults vary by model and should be selected through representative quality, latency, and cost evaluation.'
    },
    react: {
      title: 'ReAct: Synergizing Reasoning and Acting in Language Models',
      kind: 'Research paper',
      href: 'https://arxiv.org/abs/2210.03629',
      why: 'Presents an influential interleaved reasoning-and-action loop and the environments used to evaluate it.'
    },
    owaspInjection: {
      title: 'OWASP LLM01: Prompt Injection',
      kind: 'Security guide',
      href: 'https://genai.owasp.org/llmrisk/llm01-prompt-injection/',
      why: 'Catalogs direct and indirect prompt-injection consequences and mitigations while making clear that model instructions are not authorization.'
    },
    nistGenAi: {
      title: 'NIST AI 600-1: Generative AI Profile',
      kind: 'Risk framework',
      href: 'https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-generative-artificial-intelligence',
      why: 'Provides a maintained cross-sector framework for mapping, measuring, governing, and managing generative-AI risks across a lifecycle.'
    },
    prometheus: {
      title: 'Prometheus instrumentation practices',
      kind: 'Official guide',
      href: 'https://prometheus.io/docs/practices/instrumentation/',
      why: 'Explains how to choose useful counters, timings, labels, and failure metrics without creating an unmaintainable telemetry surface.'
    },
    dockerSecurity: {
      title: 'Docker Engine security',
      kind: 'Official security guide',
      href: 'https://docs.docker.com/engine/security/',
      why: 'Explains namespaces, resource controls, daemon authority, capabilities, image trust, and why a container is not an automatic security boundary.'
    },
    mcp: {
      title: 'Model Context Protocol specification',
      kind: 'Specification',
      href: 'https://modelcontextprotocol.io/specification/latest',
      why: 'The authoritative current protocol separates hosts, clients, servers, resources, prompts, tools, consent, and trust requirements.'
    },
    agentSkills: {
      title: 'Agent Skills specification',
      kind: 'Specification',
      href: 'https://agentskills.io/specification',
      why: 'Defines the portable SKILL.md structure, metadata, progressive disclosure, and optional scripts, references, and assets.'
    },
    lostMiddle: {
      title: 'Lost in the Middle: How Language Models Use Long Contexts',
      kind: 'Research paper',
      href: 'https://arxiv.org/abs/2307.03172',
      why: 'Measures how answer quality changes with the position of relevant information, showing why window size and dependable recall are different.'
    },
    lora: {
      title: 'LoRA: Low-Rank Adaptation of Large Language Models',
      kind: 'Research paper',
      href: 'https://arxiv.org/abs/2106.09685',
      why: 'Introduces the low-rank adapter method and quantifies its trainable-parameter, memory, throughput, quality, and latency trade-offs.'
    },
    deepseekR1: {
      title: 'DeepSeek-R1: Incentivizing Reasoning Capability in LLMs via Reinforcement Learning',
      kind: 'Research paper',
      href: 'https://arxiv.org/abs/2501.12948',
      why: 'Describes the R1 distills (small models trained to imitate a larger one; no course lab runs one) from a model family whose current flagship is DeepSeek V4, and the training, evaluation, and limits of interpreting visible thinking text.'
    },
    hubSecurity: {
      title: 'Hugging Face Hub security',
      kind: 'Official security guide',
      href: 'https://huggingface.co/docs/hub/security',
      why: 'Explains repository access controls and security features to consider alongside revision pinning, file inspection, licensing, and local isolation.'
    },
    pickleSecurity: {
      title: 'Hugging Face: Pickle scanning and safer model formats',
      kind: 'Official security guide',
      href: 'https://huggingface.co/docs/hub/security-pickle',
      why: 'Explains why serialized model files can execute code and why scanning and safer weight formats reduce—but do not erase—artifact risk.'
    },
    openWebUi: {
      title: 'Open WebUI documentation',
      kind: 'Official guide',
      href: 'https://docs.openwebui.com/',
      why: 'Documents provider connections, storage, updates, security, troubleshooting, and the extra responsibilities introduced by a self-hosted interface.'
    },
    lmEval: {
      title: 'EleutherAI Language Model Evaluation Harness',
      kind: 'Official project',
      href: 'https://github.com/EleutherAI/lm-evaluation-harness',
      why: 'Shows how a widely used evaluation tool represents tasks, prompts, model adapters, samples, configurations, and reproducible results.'
    },
    switchTransformer: {
      title: 'Switch Transformers: Scaling with Simple and Efficient Sparsity',
      kind: 'Research paper',
      href: 'https://arxiv.org/abs/2101.03961',
      why: 'Introduces an influential mixture-of-experts design and measures routing, communication, stability, capacity, and sparse-compute trade-offs.'
    },
    clip: {
      title: 'Learning Transferable Visual Models From Natural Language Supervision',
      kind: 'Research paper',
      href: 'https://arxiv.org/abs/2103.00020',
      why: 'The CLIP paper connects image and text embeddings and evaluates zero-shot transfer across many visual tasks.'
    },
    autograd: {
      title: 'PyTorch tutorial: Automatic differentiation',
      kind: 'Official guide',
      href: 'https://docs.pytorch.org/tutorials/beginner/basics/autogradqs_tutorial.html',
      why: 'Uses small executable tensors to show a forward calculation, recorded computation graph, gradients, and parameter updates.'
    },
    adamwPaper: {
      title: 'Decoupled Weight Decay Regularization (AdamW)',
      kind: 'Research paper',
      href: 'https://arxiv.org/abs/1711.05101',
      why: 'The paper that separates weight decay from the Adam gradient update, which is the AdamW step the optimizer lesson works through by hand.'
    },
    rag: {
      title: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
      kind: 'Research paper',
      href: 'https://arxiv.org/abs/2005.11401',
      why: 'The original RAG paper separates parametric model memory from retrieved evidence and documents the retriever-generator evaluation setup.'
    },
    flashAttention: {
      title: 'FlashAttention: Fast and Memory-Efficient Exact Attention',
      kind: 'Research paper',
      href: 'https://arxiv.org/abs/2205.14135',
      why: 'Explains how memory movement and tiling can dominate attention performance even when the mathematical output remains exact.'
    },
    pagedAttention: {
      title: 'Efficient Memory Management for LLM Serving with PagedAttention',
      kind: 'Research paper',
      href: 'https://arxiv.org/abs/2309.06180',
      why: 'Connects dynamic key/value cache allocation to fragmentation, batching, latency, and measured serving throughput.'
    }
  };

  var resourceKeysByModule = {
    'mental-model': ['googleLlm', 'generation'],
    tensors: ['pytorchTensors', 'googleEmbeddings'],
    transformer: ['attentionPaper', 'googleLlm'],
    tokens: ['tokenizers', 'word2vec'],
    attention: ['attentionPaper', 'embeddingProjector'],
    lifecycle: ['generation', 'cache'],
    kv: ['cache', 'pagedAttention'],
    sampling: ['nucleus', 'generation'],
    quantization: ['gptq', 'awq'],
    hardware: ['nvidiaGpu', 'flashAttention'],
    runtimes: ['llamaCpp', 'ollama', 'vllm'],
    serving: ['http', 'liteLlmProxy', 'liteLlmCache'],
    agents: ['react', 'owaspInjection'],
    operations: ['llamaCpp', 'pagedAttention', 'nistGenAi'],
    'observability-cost': ['prometheus'],
    harnesses: ['hubSecurity', 'pickleSecurity', 'deepseekR1'],
    'harness-instructions-mcp': ['mcp', 'agentSkills', 'owaspInjection'],
    'context-memory': ['lostMiddle', 'cache'],
    'reasoning-custom': ['lora', 'deepseekR1'],
    'local-setup': ['hubSecurity', 'ollama', 'llamaBuild'],
    'hardware-lanes': ['ollamaGpu', 'llamaMultiGpu', 'qwenCoderGguf'],
    'hosting-labs': ['ollamaFaq', 'llamaCpp', 'openWebUi'],
    'gateway-labs': ['ollamaStructuredOutputs', 'llamaCppServerReadme', 'vllmStructuredOutputs', 'liteLlmProxy', 'liteLlmCache', 'openRouterReasoning', 'openRouterPrivacy', 'openAiReasoning'],
    'first-local-program': ['piLlamaCpp', 'openWebUi', 'hubSecurity'],
    'build-agent-harness': ['mcpVersioning', 'mcp', 'openaiChatToolsReference', 'llamaCppServerReadme', 'owaspInjection'],
    'artifacts-drivers-troubleshooting': ['pickleSecurity', 'dockerSecurity'],
    'evaluation-regressions': ['lmEval', 'nistGenAi'],
    'architecture-families': ['switchTransformer', 'clip'],
    'local-service-capstone': ['dockerSecurity', 'openWebUi', 'nistGenAi'],
    'learning-loss-gradients-adaptation': ['autograd', 'adamwPaper'],
    'adapting-models-lora': ['lora'],
    'rag-ingestion-grounded-answer': ['rag', 'googleEmbeddings'],
    'rag-ranking-grounding': ['lostMiddle', 'owaspInjection', 'rag'],
    'performance-engineering-profiling': ['flashAttention', 'pagedAttention', 'vllm']
  };

  /* phase5 resources agents:tool-call-format */
  sources.openaiChatToolsReference = {"title":"OpenAI API reference: Chat Completions tools, tool_choice, and tool_calls","kind":"Official documentation","href":"https://developers.openai.com/api/reference/resources/chat","why":"Documents the exact Chat Completions wire shape this section teaches: the tools array (type function, nested function.name/description/parameters), the tool_choice values, the response's tool_calls array (id, type, function.name, function.arguments as a JSON string), and the follow-up role: \"tool\" / tool_call_id message."};
  sources.ollamaToolCalling = {"title":"Ollama API reference: tool calling (tools and tool_calls)","kind":"Official documentation","href":"https://github.com/ollama/ollama/blob/main/docs/api.md","why":"Documents Ollama's native /api/chat tools/tool_calls shape directly, which is the source for the lesson's caveat that native tool_calls[].function.arguments is a parsed object, not a JSON string, unlike the OpenAI-compatible endpoint."};
  resourceKeysByModule["agents"] = (resourceKeysByModule["agents"] || []).concat(["openaiChatToolsReference", "ollamaToolCalling"]);

  /* phase5 resources artifacts-drivers-troubleshooting:model-licensing */
  sources.apacheLicense2 = {"title":"Apache License, Version 2.0","kind":"Primary source (license text)","href":"https://www.apache.org/licenses/LICENSE-2.0","why":"The canonical Apache-2.0 text for permissive commercial use, redistribution, and patent-grant terms compared in the lesson's table."};
  sources.llamaCommunityLicense = {"title":"Llama 3.1 Community License (Hugging Face repository)","kind":"Primary source (license text)","href":"https://huggingface.co/meta-llama/Llama-3.1-8B/blob/main/LICENSE","why":"The exact Llama 3.1 license text with the 700 million monthly-active-user threshold, naming, and attribution clauses cited in the comparison table."};
  sources.qwenResearchLicense = {"title":"Qwen Research License (Hugging Face repository)","kind":"Primary source (license text)","href":"https://huggingface.co/Qwen/Qwen2.5-3B-Instruct/blob/main/LICENSE","why":"The exact research-only license text used as the lesson's research-only example, including its non-commercial and attribution clauses."};
  resourceKeysByModule["artifacts-drivers-troubleshooting"] = (resourceKeysByModule["artifacts-drivers-troubleshooting"] || []).concat(["apacheLicense2", "llamaCommunityLicense", "qwenResearchLicense"]);

  /* w2 resources: serving, runtimes, operations, observability-cost, artifacts-drivers-troubleshooting */
  sources.llamaCppServerFlags = {"title":"llama.cpp server README: flags, API keys, metrics, and security notes","kind":"Official documentation","href":"https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md","why":"Lists the server flags the lessons use (context size, parallel slots, GPU layers, API key files, the metrics switch), the /health and /metrics routes, the CORS defaults, and the error shapes, so you can check any flag against the version you run."};
  sources.vllmSecurity = {"title":"vLLM security guide","kind":"Official documentation","href":"https://docs.vllm.ai/en/latest/usage/security/","why":"Says which vLLM routes its API key covers and which need no key, and recommends a reverse proxy that allows only the routes you mean to expose; read it before sharing a vLLM server."};
  sources.anthropicRetention = {"title":"API and data retention (Anthropic documentation)","kind":"Official documentation","href":"https://platform.claude.com/docs/en/manage-claude/api-and-data-retention","why":"States how long prompts and outputs are kept on the Claude API, including the models that require 30-day retention and what zero data retention changes."};
  sources.openaiYourData = {"title":"Data controls in the OpenAI platform","kind":"Official documentation","href":"https://developers.openai.com/api/docs/guides/your-data","why":"Explains abuse-monitoring log retention, how long the Responses API keeps application state, and what zero data retention changes, which is the table of where a prompt rests."};
  sources.geminiLogs = {"title":"Gemini API logs and data policy","kind":"Official documentation","href":"https://ai.google.dev/gemini-api/docs/logs-policy","why":"Describes when Gemini API logging is on by default, how long logs are kept, and how to change the retention window."};
  sources.prometheusQuantile = {"title":"Prometheus query functions: histogram_quantile","kind":"Official documentation","href":"https://prometheus.io/docs/prometheus/latest/querying/functions/#histogram_quantile","why":"Defines how a percentile is estimated from histogram buckets, including the rule that a percentile in the last bucket is reported as the highest finite bound."};
  sources.dockerPacketFiltering = {"title":"Docker: packet filtering and firewalls","kind":"Official documentation","href":"https://docs.docker.com/engine/network/packet-filtering-firewalls/","why":"Explains why Docker\u2019s own packet rules apply before host firewall rules such as ufw, which is why a published container port needs a 127.0.0.1 mapping."};
  sources.hfCliGuide = {"title":"Hugging Face Hub command-line guide","kind":"Official documentation","href":"https://huggingface.co/docs/huggingface_hub/guides/cli","why":"Documents hf download with --revision and --local-dir, the commands the provenance lesson uses to fetch one pinned commit."};
  sources.euAiActTimeline = {"title":"EU AI Act implementation timeline (AI Act Service Desk)","kind":"Official government guidance","href":"https://ai-act-service-desk.ec.europa.eu/en/ai-act/timeline/timeline-implementation-eu-ai-act","why":"The European Commission\u2019s dated timeline of when each part of the AI Act applies, taking into account the amendments the Commission calls the Digital Omnibus on AI."};
  resourceKeysByModule.runtimes = resourceKeysByModule.runtimes.concat(['llamaCppServerFlags']);
  resourceKeysByModule.serving = resourceKeysByModule.serving.concat(['llamaCppServerFlags', 'vllmSecurity', 'anthropicRetention', 'openaiYourData', 'geminiLogs']);
  resourceKeysByModule.operations = resourceKeysByModule.operations.concat(['llamaCppServerFlags']);
  resourceKeysByModule['observability-cost'] = resourceKeysByModule['observability-cost'].concat(['prometheusQuantile']);
  resourceKeysByModule['artifacts-drivers-troubleshooting'] = resourceKeysByModule['artifacts-drivers-troubleshooting'].concat(['dockerPacketFiltering', 'hfCliGuide', 'euAiActTimeline']);

  /* phase5 resources context-memory:long-context-techniques */
  sources.yarnPaper = {"title":"YaRN: Efficient Context Window Extension of Large Language Models","kind":"Research paper","href":"https://arxiv.org/abs/2309.00071","why":"Primary source for the NTK-by-parts and attention-temperature mechanism this section summarizes in words."};
  sources.streamingLlmPaper = {"title":"Efficient Streaming Language Models with Attention Sinks","kind":"Research paper","href":"https://arxiv.org/abs/2309.17453","why":"Primary source for the attention-sink mechanism and the perplexity-collapse observation this section relies on."};
  resourceKeysByModule["context-memory"] = (resourceKeysByModule["context-memory"] || []).concat(["yarnPaper", "streamingLlmPaper"]);

  /* phase5 resources evaluation-regressions:eval-tooling */
  sources.promptfooConfigGuide = {"title":"promptfoo configuration guide","kind":"Official documentation","href":"https://www.promptfoo.dev/docs/configuration/guide/","why":"Documents the providers/prompts/tests config schema and the built-in assertion types used in the lesson's example."};
  sources.promptfooCommandLine = {"title":"promptfoo command line reference","kind":"Official documentation","href":"https://www.promptfoo.dev/docs/usage/command-line/","why":"Documents promptfoo eval, promptfoo view, --output formats, and the PROMPTFOO_PASS_RATE_THRESHOLD environment variable used to gate a regression run."};
  sources.inspectAisiDocs = {"title":"Inspect (UK AI Security Institute) documentation","kind":"Official documentation","href":"https://inspect.aisi.org.uk/","why":"Documents Inspect's task/dataset/solver/scorer model and the inspect eval and inspect view commands referenced in the tool comparison."};
  resourceKeysByModule["evaluation-regressions"] = (resourceKeysByModule["evaluation-regressions"] || []).concat(["promptfooConfigGuide", "promptfooCommandLine", "inspectAisiDocs"]);

  /* phase5 resources hardware-lanes:on-device-and-second-family */
  sources.mistral7bInstructModelCard = {"title":"Mistral-7B-Instruct model card","kind":"Official model card","href":"https://huggingface.co/mistralai/Mistral-7B-Instruct-v0.3","why":"Publisher page for the second model family's license, files, and revision history used for the pinned-download substitution."};
  sources.llamaCppAndroidBuild = {"title":"llama.cpp README: build instructions","kind":"Official documentation","href":"https://github.com/ggml-org/llama.cpp/blob/master/README.md","why":"Canonical build steps referenced by the Termux/Android build commands, since flags and prerequisites change over time."};
  sources.appleMlxDocs = {"title":"Apple MLX documentation","kind":"Official documentation","href":"https://ml-explore.github.io/mlx/build/html/index.html","why":"Primary source for the MLX on-device framework path mentioned for iOS/macOS, including current supported model conversions."};
  resourceKeysByModule["hardware-lanes"] = (resourceKeysByModule["hardware-lanes"] || []).concat(["mistral7bInstructModelCard", "llamaCppAndroidBuild", "appleMlxDocs"]);

  /* phase5 resources learning-loss-gradients-adaptation:lora-lab */
  sources.peftLoraReference = {"title":"PEFT LoRA configuration reference","kind":"Official documentation","href":"https://huggingface.co/docs/peft/main/en/package_reference/lora","why":"Defines r, lora_alpha, target_modules, and the merge_and_unload step the lab uses, including the alpha-over-rank scaling rule."};
  sources.trlSftTrainer = {"title":"TRL SFTTrainer documentation","kind":"Official documentation","href":"https://huggingface.co/docs/trl/main/en/sft_trainer","why":"Gives the current SFTConfig arguments, the accepted dataset shapes, and the rule that prompt-completion records mask the prompt from the loss by default."};
  sources.qloraPaper = {"title":"QLoRA: Efficient Finetuning of Quantized LLMs","kind":"Research paper","href":"https://arxiv.org/abs/2305.14314","why":"Primary source for training LoRA adapters on a frozen 4-bit base with the NF4 format, including the memory arithmetic and the quality comparison the QLoRA paragraph summarizes."};
  resourceKeysByModule["adapting-models-lora"] = (resourceKeysByModule["adapting-models-lora"] || []).concat(["peftLoraReference", "trlSftTrainer", "qloraPaper"]);

  /* phase5 resources observability-cost:observability-stack+cost-model-lab */
  sources.prometheusExpositionFormat = {"title":"Exposition formats","kind":"Official documentation","href":"https://prometheus.io/docs/instrumenting/exposition_formats/","why":"Defines the counter, gauge, and histogram text format this section's scrape sample follows."};
  sources.otelSpanNaming = {"title":"Naming | OpenTelemetry","kind":"Standards specification","href":"https://opentelemetry.io/docs/specs/semconv/general/naming/","why":"Confirms the lowercase, dot-separated span and attribute naming convention used in this section's trace example."};
  resourceKeysByModule["observability-cost"] = (resourceKeysByModule["observability-cost"] || []).concat(["prometheusExpositionFormat", "otelSpanNaming"]);

  /* phase5 resources rag-ingestion-grounded-answer:vector-store-choice */
  sources.sqliteVecDocs = {"title":"sqlite-vec documentation","kind":"Official documentation","href":"https://alexgarcia.xyz/sqlite-vec/","why":"Shows the vec0 virtual table constructor, metadata columns, partition keys, and the KNN query form used in the lesson."};
  sources.pgvectorRepo = {"title":"pgvector repository and README","kind":"Official documentation","href":"https://github.com/pgvector/pgvector","why":"Documents the vector column type, the HNSW and IVFFlat index types, and the distance operators that decide ranking direction."};
  sources.qdrantIndexing = {"title":"Qdrant indexing and filtered search","kind":"Official documentation","href":"https://qdrant.tech/documentation/manage-data/indexing/","why":"Explains why payload indexes must exist before ingestion for filtered HNSW search to stay accurate."};
  resourceKeysByModule["rag-ingestion-grounded-answer"] = (resourceKeysByModule["rag-ingestion-grounded-answer"] || []).concat(["sqliteVecDocs", "pgvectorRepo", "qdrantIndexing"]);

  /* phase5 resources sampling:structured-output */
  sources.ollamaStructuredOutputs = {"title":"Ollama API reference: structured outputs (format field)","kind":"Official documentation","href":"https://github.com/ollama/ollama/blob/main/docs/api.md","why":"Documents the exact format field (string \"json\" or a JSON Schema object) accepted by /api/generate and /api/chat."};
  sources.llamaCppServerReadme = {"title":"llama.cpp server README: grammar and json_schema request fields","kind":"Official documentation","href":"https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md","why":"Documents the grammar (GBNF) and json_schema/response_format fields on /completion and /v1/chat/completions, and links the grammars directory of worked GBNF examples."};
  sources.vllmStructuredOutputs = {"title":"vLLM documentation: structured outputs","kind":"Official documentation","href":"https://docs.vllm.ai/en/latest/features/structured_outputs/","why":"Documents vLLM's current guided-decoding/structured-outputs request fields and backends (xgrammar, guidance), including the OpenAI-compatible response_format path; the field names changed across recent vLLM releases, so this is the source to re-check before shipping a version-pinned example."};
  /* the runtime request-field documents belong to the direct-request lab in gateway-labs (see resourceKeysByModule above); sampling keeps its two concept sources */

  /* resources build-agent-harness:mcp-sketch */
  sources.mcpVersioning = {"title":"Model Context Protocol: Versioning and Compatibility","kind":"Specification","href":"https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning","why":"States how a host and server agree on a protocol revision, including the 2026-07-28 per-request metadata and the older initialize handshake; read it for the revision your host speaks before relying on the MCP sketch."};

  /* fm2611 resources: official pages for the November 2026 frontier update (each fetched and confirmed to load on 2026-11-01) */
  sources.claudeModelsOverview = {"title":"Claude models overview (Anthropic documentation)","kind":"Official documentation","href":"https://platform.claude.com/docs/en/models/overview","why":"The vendor table the lessons check model ids, list prices, context sizes, default effort levels, and retirement dates against; open it to see which of those facts have changed since the lesson was checked."};
  sources.claudePromptCaching = {"title":"Prompt caching (Anthropic documentation)","kind":"Official documentation","href":"https://platform.claude.com/docs/en/build-with-claude/prompt-caching","why":"Shows how a cache breakpoint marks a reusable prompt prefix, the 5-minute and 1-hour lifetimes, and how cache writes and reads are counted, which makes the prefix, TTL, and write/read price arithmetic concrete."};
  sources.claudeDataRetention = {"title":"API and data retention (Anthropic documentation)","kind":"Official documentation","href":"https://platform.claude.com/docs/en/manage-claude/api-and-data-retention","why":"The vendor page that says which API features are eligible for zero data retention or HIPAA readiness and which models carry retention requirements; read it before sending real data to a hosted model or agent."};
  sources.openaiModelsCatalog = {"title":"OpenAI API models catalogue","kind":"Official documentation","href":"https://developers.openai.com/api/docs/models","why":"The vendor catalogue of OpenAI models with pricing, context windows, reasoning options, and supported tools; use it to re-check any model fact the lessons quote with a date."};
  sources.openaiApiChangelog = {"title":"OpenAI API changelog","kind":"Official documentation","href":"https://developers.openai.com/api/docs/changelog","why":"A dated list of new models, features, deprecations, and pricing changes, which shows how quickly API generations and routes move and where to look for what changed."};
  sources.geminiPricing = {"title":"Gemini Developer API pricing","kind":"Official documentation","href":"https://aistudio.google.com/docs/pricing","why":"Lists Gemini per-token prices by tier and service option; useful for filling the cost-model lab with a real hosted price and seeing that batch and cached prices differ from the base price."};
  sources.geminiThinking = {"title":"Gemini API: thinking","kind":"Official documentation","href":"https://aistudio.google.com/docs/thinking","why":"Explains thinking levels, thought summaries, token limits, and thought signatures that must be sent back unchanged, which is the Gemini side of the reasoning-effort and opaque-reasoning-state lessons."};
  sources.geminiInteractions = {"title":"Gemini API: Interactions API","kind":"Official documentation","href":"https://aistudio.google.com/docs/interactions-overview","why":"Describes the stateful Interactions API, including stored interactions, the previous interaction id, and data retention, so you can see where a hosted conversation lives and who holds a copy."};
  sources.mcpChangelog20260728 = {"title":"Model Context Protocol 2026-07-28: key changes","kind":"Specification","href":"https://modelcontextprotocol.io/specification/2026-07-28/changelog","why":"The official list of what changed from the 2025-11-25 revision: stateless requests, server/discover, Multi Round-Trip Requests, cacheable lists, authorization changes, and deprecations. It is the source for the lesson’s revision list."};
  sources.hfKimiK3 = {"title":"Kimi K3 model card (Hugging Face)","kind":"Official model card","href":"https://huggingface.co/moonshotai/Kimi-K3","why":"Publisher page for Kimi K3: parameter counts, context length, native low-precision weights, and the licence terms with revenue and user thresholds, so you can check the lessons’ claims against the source."};
  sources.hfDeepseekV4Pro = {"title":"DeepSeek-V4-Pro model card (Hugging Face)","kind":"Official model card","href":"https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro","why":"Publisher page for DeepSeek V4 Pro and V4 Flash: total and activated parameter counts, context length, reasoning modes, precision formats, and the MIT licence, used for the total-versus-active memory arithmetic."};
  sources.hfGemma431b = {"title":"Gemma 4 31B instruction-tuned model card (Hugging Face)","kind":"Official model card","href":"https://huggingface.co/google/gemma-4-31B-it","why":"Publisher page for a dense open-weights model: size, context window, and licence. Compare it with the mixture-of-experts Gemma 4 sizes when you practise estimating whether a model fits a lane."};
  sources.hfGptOss20b = {"title":"gpt-oss-20b model card (Hugging Face)","kind":"Official model card","href":"https://huggingface.co/openai/gpt-oss-20b","why":"Publisher page for a 21-billion-parameter mixture-of-experts model released with MXFP4 weights and the harmony format; it shows total versus active parameters and the memory it needs in one place."};
  sources.owaspAgenticTop10 = {"title":"OWASP Top 10 for Agentic Applications for 2026","kind":"Security framework","href":"https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/","why":"A community-reviewed threat list for autonomous agents, published 2025-12-09 with ASI01 to ASI10 numbering; use it as a checklist when you review a harness’s tools, permissions, and approvals."};
  sources.nistCaisiDeepseekV4 = {"title":"NIST CAISI evaluation of DeepSeek V4 Pro","kind":"Government evaluation","href":"https://www.nist.gov/news-events/news/2026/05/caisi-evaluation-deepseek-v4-pro","why":"A government evaluation that compares a vendor’s self-reported scores with the evaluator’s own suite, which shows why you re-run important evaluations on your tasks instead of trusting a model card."};
  sources.ollamaOpenAiCompat = {"title":"Ollama: OpenAI compatibility","kind":"Official documentation","href":"https://docs.ollama.com/api/openai-compatibility","why":"Lists which parts of the OpenAI API a local Ollama server supports and what is missing, so you can tell in advance whether a client written for a hosted API will work against a local endpoint."};
  resourceKeysByModule["serving"] = (resourceKeysByModule["serving"] || []).concat(["claudeModelsOverview","claudePromptCaching","openaiModelsCatalog","openaiApiChangelog","geminiInteractions","ollamaOpenAiCompat"]);
  resourceKeysByModule["observability-cost"] = (resourceKeysByModule["observability-cost"] || []).concat(["claudeModelsOverview","claudePromptCaching","openaiModelsCatalog","openaiApiChangelog","geminiPricing"]);
  resourceKeysByModule["reasoning-custom"] = (resourceKeysByModule["reasoning-custom"] || []).concat(["claudeModelsOverview","geminiThinking"]);
  resourceKeysByModule["gateway-labs"] = (resourceKeysByModule["gateway-labs"] || []).concat(["claudePromptCaching","claudeDataRetention"]);
  resourceKeysByModule["harnesses"] = (resourceKeysByModule["harnesses"] || []).concat(["claudeDataRetention"]);
  resourceKeysByModule["harness-instructions-mcp"] = (resourceKeysByModule["harness-instructions-mcp"] || []).concat(["mcpChangelog20260728"]);
  resourceKeysByModule["hardware-lanes"] = (resourceKeysByModule["hardware-lanes"] || []).concat(["hfKimiK3","hfDeepseekV4Pro","hfGemma431b","hfGptOss20b"]);
  resourceKeysByModule["artifacts-drivers-troubleshooting"] = (resourceKeysByModule["artifacts-drivers-troubleshooting"] || []).concat(["hfKimiK3"]);
  resourceKeysByModule["architecture-families"] = (resourceKeysByModule["architecture-families"] || []).concat(["hfDeepseekV4Pro","hfGptOss20b"]);
  resourceKeysByModule["agents"] = (resourceKeysByModule["agents"] || []).concat(["owaspAgenticTop10"]);
  resourceKeysByModule["agents"] = (resourceKeysByModule["agents"] || []).concat(["owaspLlmTop10"]);
  resourceKeysByModule["evaluation-regressions"] = (resourceKeysByModule["evaluation-regressions"] || []).concat(["nistCaisiDeepseekV4"]);

  /* fm2611b W8 resources: each URL fetched and confirmed to load on 2026-11-15 */
  sources.claudePromptingBest = {"title":"Claude prompting best practices (Anthropic documentation)","kind":"Official guide","href":"https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices","why":"One vendor’s living reference for writing clear instructions, giving examples, and structuring long prompts, which you can compare with your own instruction files."};
  sources.openaiPromptEngineering = {"title":"OpenAI prompt engineering guide","kind":"Official guide","href":"https://developers.openai.com/api/docs/guides/prompt-engineering","why":"Shows how developer and user messages, examples, and context placement shape what a model does, so you can compare instruction-writing advice across vendors."};
  sources.geminiPromptStrategies = {"title":"Gemini API: prompt design strategies","kind":"Official guide","href":"https://aistudio.google.com/docs/prompting-strategies","why":"Google’s own advice on clear instructions, few-shot examples, and long-context ordering, a third vendor view of the same writing skill."};
  sources.mcpAuthorization = {"title":"Model Context Protocol: Authorization (2026-07-28)","kind":"Specification","href":"https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization","why":"The specification text for how a client proves who it is to a remote tool server using OAuth tokens, which explains why a token should never be pasted into a prompt."};
  sources.mcpSecurityBestPractices = {"title":"Model Context Protocol: Security best practices","kind":"Security guidance","href":"https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices","why":"Names concrete attacks on tool servers, such as the confused deputy and token passthrough, and the mitigations that limit what a server can do."};
  sources.anthropicBuildingEffectiveAgents = {"title":"Building effective AI agents (Anthropic)","kind":"Vendor engineering article","href":"https://www.anthropic.com/research/building-effective-agents","why":"Separates fixed workflows from agents that choose their own steps and recommends starting with the simplest pattern that works."};
  sources.anthropicWritingTools = {"title":"Writing effective tools for AI agents (Anthropic)","kind":"Vendor engineering article","href":"https://www.anthropic.com/research/writing-tools-for-agents","why":"Explains how to name, describe, and test a tool so a model calls it correctly, which is the same skill as writing a safe tool schema."};
  sources.anthropicContainClaude = {"title":"How we contain Claude across products (Anthropic)","kind":"Security guidance","href":"https://www.anthropic.com/research/how-we-contain-claude","why":"Describes layered limits on what an agent can reach, using sandboxes and network egress controls and keeping credentials out of the agent’s environment."};
  sources.anthropicSandboxing = {"title":"Making Claude Code safer with sandboxing (Anthropic)","kind":"Security guidance","href":"https://www.anthropic.com/research/claude-code-sandboxing","why":"Explains why an agent needs both file-system and network isolation, because either one alone leaves a way to leak data."};
  sources.metaRuleOfTwo = {"title":"Agents Rule of Two (Meta)","kind":"Security guidance","href":"https://ai.meta.com/blog/practical-ai-agent-security/","why":"Proposes that an agent should hold at most two of three risky properties at once and walks through four example agent designs."};
  sources.googleLayeredDefense = {"title":"Mitigating prompt injection attacks with a layered defense (Google)","kind":"Security guidance","href":"https://blog.google/security/mitigating-prompt-injection-attacks/","why":"Lists several defences stacked on top of each other against injected instructions, showing why no single filter is enough."};
  sources.saifFocusOnAgents = {"title":"Secure AI Framework: Focus on agents (Google)","kind":"Security framework","href":"https://saif.google/focus-on-agents","why":"Maps the parts of an agent system to their risks and controls so you can check which part of your own design each control protects."};
  sources.openaiMcpRisks = {"title":"OpenAI: Building MCP servers and connectors, risks","kind":"Security guidance","href":"https://developers.openai.com/api/docs/mcp","why":"Lists the risks of connecting third-party tool servers, including prompt injection and sensitive data reaching a server you do not control."};
  sources.owaspLlmTop10 = {"title":"OWASP Top 10 for LLM Applications","kind":"Security framework","href":"https://genai.owasp.org/llm-top-10/","why":"A community-reviewed list of the ten most common risks in applications built on language models, useful as a checklist when you review a deployment."};
  sources.nistAiRmf = {"title":"NIST AI Risk Management Framework","kind":"Government guidance","href":"https://www.nist.gov/itl/ai-risk-management-framework","why":"The US government framework for finding, measuring, and managing AI risks, with links to its generative AI profile."};
  sources.euAiAct = {"title":"EU AI Act overview (European Commission)","kind":"Government guidance","href":"https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai","why":"The official summary of the European Union’s risk-based AI law and its timeline, useful for knowing when a model or product has legal duties."};
  sources.anthropicEvals = {"title":"Demystifying evals for AI agents (Anthropic)","kind":"Vendor engineering article","href":"https://www.anthropic.com/research/demystifying-evals-for-ai-agents","why":"A practical roadmap for writing graders, separating capability tests from regression tests, and reading repeated-run results."};
  sources.openaiEvalBestPractices = {"title":"OpenAI evaluation best practices","kind":"Official guide","href":"https://developers.openai.com/api/docs/guides/evaluation-best-practices","why":"Describes building evals first, mixing metric, human, and model-judge scoring, and the pitfalls of using a model as a judge."};
  sources.adkEvaluate = {"title":"Agent Development Kit: Why evaluate agents","kind":"Official documentation","href":"https://adk.dev/evaluate/","why":"Shows how to score both an agent’s final answer and the sequence of tool calls it took to get there."};
  sources.llamaCppServerReadmeHosting = {"title":"llama.cpp server README","kind":"Official documentation","href":"https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md","why":"The maintainers’ reference for every llama-server flag, endpoint, and the API-key and host options that control who can reach the server."};
  sources.vllmSecurity = {"title":"vLLM security guide","kind":"Security guidance","href":"https://docs.vllm.ai/en/latest/usage/security/","why":"Explains how a vLLM server is exposed on a network, where its authentication stops, and the cautions for sharing one server between users."};
  sources.liteLlmVirtualKeys = {"title":"LiteLLM virtual keys","kind":"Official documentation","href":"https://docs.litellm.ai/docs/proxy/virtual_keys","why":"Shows how to give each user or app its own key with a spending limit, rate limit, and list of allowed models."};
  sources.unescoStudentAiCompetency = {"title":"UNESCO AI competency framework for students","kind":"Education framework","href":"https://www.unesco.org/en/articles/ai-competency-framework-students","why":"An international framework for what school students should learn about AI, covering a human-centred mindset, ethics, techniques, and system design."};
  sources.ai4k12 = {"title":"AI4K12: Five Big Ideas in AI","kind":"Education framework","href":"https://ai4k12.org/","why":"A widely used school-level outline of AI in five ideas (perception, representation and reasoning, learning, natural interaction, societal impact)."};
  sources.ailitFramework = {"title":"AILit Framework (European Commission and OECD)","kind":"Education framework","href":"https://ailiteracyframework.org/","why":"Describes AI literacy as engaging with, creating with, managing, and shaping AI, a plain way to check what you can already do and what to learn next."};
  sources.experienceAi = {"title":"Experience AI (Raspberry Pi Foundation and Google DeepMind)","kind":"Educational lessons","href":"https://experience-ai.org/en/","why":"Free lessons and worksheets that explain how AI systems work using applications young people already know."};
  resourceKeysByModule["harness-instructions-mcp"] = (resourceKeysByModule["harness-instructions-mcp"] || []).concat(["claudePromptingBest","openaiPromptEngineering","geminiPromptStrategies","mcpAuthorization","mcpSecurityBestPractices"]);
  resourceKeysByModule["agents"] = (resourceKeysByModule["agents"] || []).concat(["anthropicBuildingEffectiveAgents","anthropicWritingTools","anthropicContainClaude","anthropicSandboxing","metaRuleOfTwo","googleLayeredDefense","saifFocusOnAgents","openaiMcpRisks"]);
  resourceKeysByModule["artifacts-drivers-troubleshooting"] = (resourceKeysByModule["artifacts-drivers-troubleshooting"] || []).concat(["owaspLlmTop10","nistAiRmf","euAiAct"]);
  resourceKeysByModule["evaluation-regressions"] = (resourceKeysByModule["evaluation-regressions"] || []).concat(["anthropicEvals","openaiEvalBestPractices","adkEvaluate"]);
  resourceKeysByModule["hosting-labs"] = (resourceKeysByModule["hosting-labs"] || []).concat(["llamaCppServerReadmeHosting","vllmSecurity"]);
  resourceKeysByModule["gateway-labs"] = (resourceKeysByModule["gateway-labs"] || []).concat(["liteLlmVirtualKeys"]);
  resourceKeysByModule["mental-model"] = (resourceKeysByModule["mental-model"] || []).concat(["unescoStudentAiCompetency","ai4k12","ailitFramework","experienceAi"]);

  sources.promptarmorAntigravity = {"title":"PromptArmor: Google Antigravity Exfiltrates Data","kind":"Security write-up","href":"https://www.promptarmor.com/resources/google-antigravity-exfiltrates-data","why":"The original write-up, published 2025-11-20, behind the lesson’s worked trace: an instruction hidden in an online guide leads a coding agent to read a secrets file and send it to an address the attacker watches. Read it as one product at one date, not a verdict on today’s version."};
  sources.claudeChromeAnnouncement = {"title":"Anthropic: Claude in Chrome announcement and safety testing","kind":"Official announcement","href":"https://claude.com/blog/claude-for-chrome","why":"The post dated 2025-08-25 that reports the prompt-injection test set (123 test cases, 29 attack scenarios) and the attack success rates quoted in the lesson, with later update lines about availability. It shows what a vendor publishes about its own risk."};
  sources.grokBotApprovals = {"title":"xAI: Grok Bot approvals, security and privacy","kind":"Official documentation","href":"https://docs.x.ai/grok-bot/approvals-security-and-privacy.md","why":"The vendor’s page for the default approval behaviour of Grok Bot, the Auto Review check, and its warning that separate Bots are not a security boundary. A primary source for the first row of the lesson’s table."};
  sources.geminiTaskHelp = {"title":"Google: Gemini Task help page","kind":"Official documentation","href":"https://support.google.com/gemini/answer/17094507","why":"Google’s help page explaining that Spark was renamed Task and warning against typing sign-in details, payment details or sensitive information into the task thread. It is the primary source for the Gemini Task row."};
  sources.claudeCodePermissionModes = {"title":"Claude Code: permission modes","kind":"Official documentation","href":"https://code.claude.com/docs/en/permission-modes.md","why":"Lists the six permission modes of Claude Code and which mode a session starts in for each version and plan, so you can check the first column of the comparison table against the version you run."};
  sources.codexApprovalsSecurity = {"title":"OpenAI: Codex agent approvals and security","kind":"Official documentation","href":"https://learn.chatgpt.com/docs/agent-approvals-security.md","why":"Explains Codex sandbox modes, the Auto and read-only presets by folder type, the network-off default, and the macOS and Linux sandbox mechanisms. It is the primary source for the Codex rows of the lesson’s tables."};
  sources.grokBuildPermissions = {"title":"xAI: Grok Build permissions","kind":"Official documentation","href":"https://docs.x.ai/build/features/permissions.md","why":"Documents the Ask, Auto and Always-approve modes of Grok Build and which deny rules and hooks still apply in each. A primary source for the permission table in the coding-agent comparison."};
  sources.antigravityPermissions = {"title":"Google Antigravity: permissions","kind":"Official documentation","href":"https://antigravity.google/docs/permissions.md","why":"Describes the four permission presets of the Antigravity App and how they set the sandbox, terminal and filesystem access. The command-line tool has its own execution modes, so read the page that matches the tool you use."};
  sources.opencodePermissions = {"title":"OpenCode: permissions (version 2)","kind":"Official documentation","href":"https://opencode.ai/docs/permissions.md","why":"Shows the rule format, the permissive base policy, the last-match-wins rule, and the warning that shell commands run with the host user’s authority. Check which major version your install is, because version 1 uses different names."};
  sources.agentsMdSite = {"title":"AGENTS.md: a shared file of instructions for coding agents","kind":"Convention site","href":"https://agents.md","why":"The home of the AGENTS.md convention, which says who stewards it and how many open-source projects use it. It supports the lesson’s table of shared conventions."};
  resourceKeysByModule["agents"] = (resourceKeysByModule["agents"] || []).concat(["promptarmorAntigravity","claudeChromeAnnouncement","grokBotApprovals","geminiTaskHelp"]);
  resourceKeysByModule["harness-instructions-mcp"] = (resourceKeysByModule["harness-instructions-mcp"] || []).concat(["claudeCodePermissionModes","codexApprovalsSecurity","grokBuildPermissions","antigravityPermissions","opencodePermissions","agentsMdSite"]);
  sources.opencodeModelsDocs = {"title":"OpenCode: models and custom providers (version 2)","kind":"Official documentation","href":"https://opencode.ai/docs/models.md","why":"Shows the version 2 config for an OpenAI-compatible local server (providers, package, settings.baseURL, modelID, capabilities, limit) and the fallback limits it assumes when you leave them out. It is the source for the config file in the open-agent lab."};
  sources.opencodeReleaseV230 = {"title":"OpenCode release v2.3.0 (assets and SHA256SUMS)","kind":"Release page","href":"https://github.com/anomalyco/opencode/releases/tag/v2.3.0","why":"The pinned release the lab installs: its publication date, its asset list, and the SHA256SUMS file you compare your download against. Newer releases exist; apply the same review and the seven-day rule before moving the pin."};
  sources.llamaCppFunctionCalling = {"title":"llama.cpp: function calling","kind":"Official documentation","href":"https://github.com/ggml-org/llama.cpp/blob/master/docs/function-calling.md","why":"Explains that tool calling in llama-server needs the Jinja chat-template engine, which tool-call formats are native, and the generic fallback. It is the background for the lab’s probe of whether a model returns structured tool calls."};
  sources.qwen25GeneralGguf = {"title":"Qwen2.5-7B-Instruct GGUF repository at the pinned commit","kind":"Publisher model repository","href":"https://huggingface.co/Qwen/Qwen2.5-7B-Instruct-GGUF/tree/bb5d59e06d9551d752d08b292a50eb208b07ab1f","why":"The publisher’s file list at the exact commit the lab downloads, with the two Q4_K_M part files, their sizes, and a page for each file that shows its checksum to compare against. Hugging Face is an external site: read its privacy notice before signing in."};
  sources.ollamaContextLength = {"title":"Ollama: context length","kind":"Official documentation","href":"https://docs.ollama.com/context-length","why":"The source of the statement that agents and coding tools should be given a context of at least 64,000 tokens, and of Ollama’s memory-based defaults. It is Ollama’s guidance, not OpenCode’s."};
  resourceKeysByModule["first-local-program"] = (resourceKeysByModule["first-local-program"] || []).concat(["opencodePermissions","opencodeModelsDocs","opencodeReleaseV230","llamaCppFunctionCalling","qwen25GeneralGguf","ollamaContextLength"]);

  course.modules.forEach(function (module) {
    var keys = resourceKeysByModule[module.id];
    if (!keys) return;
    module.resources = keys.map(function (key) {
      if (!sources[key]) throw new Error('Unknown additional resource key: ' + key);
      return Object.assign({}, sources[key]);
    });
  });
}());
