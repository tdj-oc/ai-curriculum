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
      href: 'https://docs.pytorch.org/tutorials/beginner/basics/tensor_tutorial.html',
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
      title: 'Pi coding agent: llama.cpp router guide',
      kind: 'Official project guide',
      href: 'https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/llama-cpp.md',
      why: 'Documents router mode, explicit model loading, local provider configuration, context controls, and troubleshooting for a Pi-to-llama.cpp workflow.'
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
      href: 'https://www.rfc-editor.org/rfc/rfc9110',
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
      title: 'OpenAI model reasoning guidance',
      kind: 'Official guide',
      href: 'https://developers.openai.com/api/docs/guides/latest-model',
      why: 'Demonstrates that reasoning-effort values and defaults vary by model and should be selected through representative quality, latency, and cost evaluation.'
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
      why: 'Provides a concrete model-family case study for reasoning training, distillation, evaluation, and the limits of interpreting visible thinking text.'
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
    serving: ['liteLlmProxy', 'liteLlmCache', 'openRouterReasoning', 'openRouterPrivacy', 'openAiReasoning', 'http'],
    agents: ['react', 'owaspInjection'],
    operations: ['prometheus', 'nistGenAi'],
    harnesses: ['mcp', 'agentSkills', 'owaspInjection'],
    'context-memory': ['lostMiddle', 'cache'],
    'reasoning-custom': ['lora', 'deepseekR1'],
    'local-setup': ['hubSecurity', 'ollama', 'llamaBuild'],
    'hardware-lanes': ['ollamaGpu', 'llamaMultiGpu', 'qwenCoderGguf'],
    'hosting-labs': ['ollamaFaq', 'llamaCpp', 'openWebUi'],
    'first-local-program': ['piLlamaCpp', 'openWebUi', 'hubSecurity'],
    'artifacts-drivers-troubleshooting': ['pickleSecurity', 'dockerSecurity'],
    'evaluation-regressions': ['lmEval', 'nistGenAi'],
    'architecture-families': ['switchTransformer', 'clip'],
    'local-service-capstone': ['dockerSecurity', 'openWebUi', 'nistGenAi'],
    'learning-loss-gradients-adaptation': ['autograd', 'lora'],
    'rag-ingestion-grounded-answer': ['rag', 'googleEmbeddings', 'owaspInjection'],
    'performance-engineering-profiling': ['flashAttention', 'pagedAttention', 'vllm']
  };

  course.modules.forEach(function (module) {
    var keys = resourceKeysByModule[module.id];
    if (!keys) throw new Error('Additional resources are missing for module: ' + module.id);
    module.resources = keys.map(function (key) {
      if (!sources[key]) throw new Error('Unknown additional resource key: ' + key);
      return Object.assign({}, sources[key]);
    });
  });
}());
