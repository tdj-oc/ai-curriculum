(function () {
  'use strict';

  var course = window.LOCAL_AI_COURSE;
  if (!course || !Array.isArray(course.modules)) throw new Error('Load all curriculum data before course-data-primers.js');

  var primers = {
    'mental-model': {
      title: 'The words behind one generated token',
      body: '<p><strong>AI</strong> means artificial intelligence, the broad field of building systems that perform tasks associated with perception, prediction, language, or decision-making. An <strong>LLM</strong> is a large language model: a model with many learned parameters trained to predict and transform language tokens. A model does not read a sentence directly. A <strong>prompt</strong> is the complete input assembled by the application, including instructions and conversation history. A <strong>tokenizer</strong> converts that text into <strong>tokens</strong>: integer IDs for text pieces. The model turns those IDs into vectors, runs them through its layers, and produces <strong>logits</strong>—one raw score for every possible next token.</p><p>The <strong>context window</strong> is the maximum number of model-visible token positions available to one request. Instructions, the user message, earlier conversation, retrieved documents, tool results, and the answer being generated all consume that shared space. It is temporary working input, not permanent memory. Information statistically encoded in learned weights is called <strong>parametric knowledge</strong> or parametric memory; it may be incomplete, stale, or reproduced inaccurately.</p><p><strong>Prefill</strong> is the first inference phase. It processes the prompt tokens, usually many at once, and stores attention keys and values for every processed position in the <strong>KV cache</strong>. A key is a learned lookup-like vector describing how a position can be matched; a value is the information vector retrieved when it matches. Module 5 derives them precisely. Prefill largely determines time-to-first-token. <strong>Decode</strong> begins after prefill: the system chooses one next token, feeds that new token through the model, appends its keys and values to the cache, and repeats one token at a time. If a 500-token prompt produces a 100-token answer, the request has one 500-token prefill followed by roughly 100 decode steps. <strong>Temperature</strong> is a sampling setting that changes how concentrated the next-token probabilities are; lower settings favor the highest-scoring candidates more strongly, while higher settings spread chance across more alternatives. Module 8 works through the numbers.</p>',
      terms: [
        ['AI', 'Artificial intelligence: the broad field of systems performing learned or programmed cognitive tasks.', 'Language generation is one AI workload among vision, speech, planning, and others.'],
        ['LLM', 'Large language model: a many-parameter model trained primarily over language-token sequences.', 'A 7-billion-parameter decoder model used for local chat.'],
        ['Local model', 'Model weights executed on hardware you control rather than only through a hosted service.', 'A GGUF file loaded by a runtime on a laptop.'],
        ['Runtime', 'Software that loads model files, executes tensor operations, manages memory, and returns generated tokens.', 'A local process using CPU or GPU kernels to run the model.'],
        ['Weights / parameters', 'Learned numerical values that define the model’s transformations. They are not the current conversation.', 'A 7B model has roughly seven billion learned parameters.'],
        ['Tensor', 'A multidimensional array of numbers used to hold model weights and intermediate values.', 'One layer’s projection weights arranged as rows and columns; Module 2 develops the math.'],
        ['Prompt', 'The full model-visible input, not just the latest sentence typed by the user.', 'System instructions + chat history + the latest question.'],
        ['Token / token ID', 'A text piece and the integer that names it in the tokenizer vocabulary.', '“unbelievable” might be one token or several pieces.'],
        ['Context window', 'The maximum model-visible token sequence for one request, including input and reserved output.', 'An 8,192-token window might hold 6,000 input tokens and leave about 2,192 positions for the answer.'],
        ['Parametric knowledge', 'Statistical patterns encoded in learned weights, not a searchable record of exact source documents.', 'A model may reproduce a common fact without the original page in its prompt, but it can still be stale or wrong.'],
        ['Forward pass', 'One execution of the model’s layers for supplied token positions.', 'Embeddings enter layer 1; final-layer activations become logits.'],
        ['Prefill', 'The prompt-processing phase that creates the initial KV cache.', 'Processing all 500 prompt tokens before the first answer token.'],
        ['Decode', 'The repeated next-token phase, normally one new position per sequence per step.', 'Generate token 501, update cache, then generate token 502.'],
        ['Logits', 'Unnormalized next-token scores; larger is preferred before sampling rules are applied.', 'A score for every entry in a 128k-token vocabulary.'],
        ['Sampling', 'Selecting an actual next token from logits after applying probability and filtering rules.', 'Choose greedily or draw stochastically; Module 8 derives the controls.'],
        ['Temperature', 'A sampling control that changes how concentrated next-token probabilities are; it is not physical heat and does not add knowledge.', 'At a low value, the highest-scoring token dominates. At a higher value, lower-scoring alternatives receive more chance.'],
        ['Quantization / bit / byte', 'Representing numbers with fewer levels / one binary digit / a group of eight bits.', 'A nominal 4-bit weight uses half a byte before scale metadata.'],
        ['KB, MB, GB / KiB, MiB, GiB', 'Decimal byte units based on powers of 1000 / binary byte units based on powers of 1024.', '1 GiB is 1,073,741,824 bytes; 1 GB is 1,000,000,000 bytes.'],
        ['RAM / VRAM', 'System random-access memory / accelerator-local video memory used for weights and runtime state.', 'A model may fit in 16 GB RAM but not 8 GB VRAM.'],
        ['KV cache', 'Stored attention key and value vectors for earlier positions, kept per layer so they are not recomputed during decode.', 'The cache grows as the conversation and answer gain tokens.']
      ]
    },
    tensors: {
      title: 'Numbers, shapes, and numeric formats',
      body: '<p>A <strong>scalar</strong> is one number, a <strong>vector</strong> is a one-dimensional list, a <strong>matrix</strong> is a two-dimensional array, and a <strong>tensor</strong> is the general term for an array with any number of dimensions. A tensor’s <strong>shape</strong> records the length of each dimension. Its <strong>dtype</strong> records how each number is encoded. Shape decides whether operations are mathematically compatible; dtype changes memory use, numerical range, precision, and the hardware calculation routines called <strong>kernels</strong>.</p><p>A floating-point number works like scientific notation written in base two—binary, which uses only the digits 0 and 1. A sign says positive or negative, an exponent scales the number by a power of two, and a significand holds the important binary digits. The significand is often informally called the <strong>mantissa</strong>. More significand precision creates smaller gaps between nearby representable numbers; more exponent bits allow numbers closer to zero and numbers much farther from zero.</p><p>A multiply-accumulate multiplies two numbers and adds the product to a running sum. Neural inference performs enormous numbers of these operations, but speed also depends on moving tensor bytes through memory. This is why a count of floating-point operations, called FLOPs, does not by itself predict local-model performance.</p>',
      terms: [
        ['Scalar', 'One numerical value.', 'A sampling temperature of 0.8.'],
        ['Vector', 'An ordered one-dimensional array of values.', 'One token represented by 4096 hidden features.'],
        ['Matrix', 'A two-dimensional array with rows and columns.', 'A 4096 × 4096 projection weight.'],
        ['Tensor', 'The general n-dimensional array used to hold weights, activations, and batches.', 'Batch × tokens × hidden-width activations.'],
        ['Shape', 'The size of every tensor dimension and the contract between operations.', '(2, 128, 4096) means 2 sequences, 128 positions, 4096 features.'],
        ['Dtype', 'Data type: the bit layout used for each element.', 'FP32, BF16, FP16, INT8, or packed 4-bit values.'],
        ['FP / BF / INT', 'Floating point / brain floating point / integer numeric-format families; the suffix gives the total bits in the basic value or integer code.', 'FP16 and BF16 use 16 bits per value; INT8 uses an 8-bit integer code.'],
        ['Exponent', 'The power of two that sets a floating-point number’s scale and largely determines its numerical range.', 'In 6.5 = 1.625 × 2², the exponent is 2.'],
        ['Significand / mantissa', 'The significant binary digits that carry a floating-point number’s detail. “Mantissa” is a common informal name; significand is the more precise term.', 'In 6.5 = 1.625 × 2², 1.625 is the significand.'],
        ['Fraction bits', 'For an ordinary nonzero finite binary number, these are the stored significand bits after an implied leading 1; more fraction bits usually distinguish closer nearby values.', 'BF16 stores 7 fraction bits, while FP16 stores 10.'],
        ['Precision and range', 'Precision is how finely nearby values can be represented; range is the span from values close to zero to the largest absolute size.', 'BF16 spends more of its 16 bits on exponent range, while FP16 spends more on nearby-value precision.'],
        ['Quantization / dequantization', 'Replacing values with nearby codes from a smaller set / mapping those codes back to approximate calculation values.', 'Store a value near 1.3 as integer code 13, then reconstruct about 1.3 for calculation.'],
        ['Scale / zero-point', 'Quantization metadata that maps an integer code back to an approximate model value / the integer code chosen to represent real zero.', 'With scale 0.1 and zero-point 0, stored code 13 represents about 1.3.'],
        ['FLOP / MAC', 'A floating-point operation / multiply-accumulate, used to estimate arithmetic work.', 'A dot product is a series of multiply-accumulates.'],
        ['Kernel', 'A low-level implementation of one tensor operation for a particular processor and data layout.', 'A BF16 matrix-multiplication kernel executed on a GPU.'],
        ['Arithmetic intensity / memory bandwidth', 'Calculations performed per byte moved / the number of bytes memory can deliver each second.', 'One calculation per byte is low intensity and may wait on memory delivery.']
      ]
    },
    transformer: {
      title: 'What a transformer layer is made of',
      body: '<p>A modern text model is usually a stack of repeated <strong>transformer blocks</strong>. The vector carried from block to block is the <strong>residual stream</strong>. Each block first lets token positions exchange information through <strong>attention</strong>, then transforms features at each position through an <strong>MLP</strong>. A <strong>residual connection</strong> adds a block’s input back to its output, so the block learns a correction rather than replacing the representation completely.</p><p><strong>Normalization</strong> controls activation scale before a sublayer. “Pre-norm” means normalization occurs before attention or the MLP. Module 5 derives attention in full; here it is enough to treat attention as position mixing and the MLP as feature mixing.</p>',
      terms: [
        ['Transformer block / layer', 'A repeated unit containing attention, an MLP, normalization, and residual additions.', 'A 32-layer model applies the block pattern 32 times.'],
        ['Hidden state', 'The current vector representation for a token position inside the network.', 'One 4096-value vector per position.'],
        ['Residual stream', 'The main hidden-state path that flows through all layers.', 'Each sublayer adds its update back into this stream.'],
        ['Attention', 'A content-dependent operation that mixes information across token positions.', 'A pronoun position can draw information from an earlier name.'],
        ['MLP / feed-forward network', 'A per-position nonlinear feature transformation; MLP means multilayer perceptron.', 'Expand 4096 features to 11008, gate them, then project back.'],
        ['Residual connection', 'An identity shortcut that adds the original input to a sublayer result.', 'x becomes x + Attention(Norm(x)).'],
        ['Normalization', 'Rescaling activations to keep their magnitude controlled.', 'RMSNorm divides by root-mean-square magnitude and applies learned scales.'],
        ['RMSNorm', 'Root-mean-square normalization: scale a vector using the square root of its mean squared values.', 'Normalize without subtracting the feature mean.'],
        ['SiLU / SwiGLU', 'Sigmoid linear unit / a Swish-gated linear unit combining two learned projections.', 'SiLU(W1x) is multiplied elementwise by W3x before projection.'],
        ['QKV projection', 'Learned projections that create attention query, key, and value vectors.', 'Module 5 explains what Q, K, and V do; here they contribute most attention parameters.'],
        ['Activation', 'An intermediate value produced while executing the model, distinct from persistent weights.', 'The hidden states for the current request.']
      ]
    },
    tokens: {
      title: 'How text becomes model input',
      body: '<p>A <strong>tokenizer</strong> is a deterministic text-to-ID algorithm paired with a fixed <strong>vocabulary</strong>. A token can be a word, part of a word, whitespace, punctuation, or a byte-like fallback; it is not the same as a character. An <strong>embedding</strong> lookup converts each token ID into the starting hidden vector consumed by the first transformer layer.</p><p>Because attention itself has no built-in notion of order, the model needs position information. <strong>RoPE</strong>—rotary position embedding—rotates pairs of query and key features by position-dependent angles. This lets attention scores express relative offsets such as “three tokens earlier.”</p>',
      terms: [
        ['Tokenizer', 'The exact algorithm that splits/encodes text and maps pieces to integer IDs.', 'The model and runtime must use the tokenizer shipped for those weights.'],
        ['Vocabulary', 'The finite table of token IDs the model can consume and predict.', 'A vocabulary might contain 32k or 128k entries.'],
        ['Special token', 'A reserved token representing structure rather than ordinary text.', 'Beginning-of-sequence, end-of-turn, or tool-call markers.'],
        ['Chat template', 'Rules that serialize roles and messages into the model’s expected token sequence.', 'Convert system/user/assistant messages into learned role markers.'],
        ['Embedding', 'A learned vector associated with a token or other input item.', 'Token ID 42 selects row 42 of the embedding matrix.'],
        ['Position encoding', 'Information that lets the model distinguish order and distance.', '“dog bites person” must differ from “person bites dog.”'],
        ['RoPE', 'Rotary position embedding: position-dependent rotations applied to attention queries and keys.', 'Matching rotations make their dot product depend on relative position.'],
        ['Query / key', 'Attention vectors used to ask what is relevant and to advertise what a position matches.', 'RoPE rotates both before their similarity score; Module 5 derives them fully.'],
        ['Context position', 'The zero-based or one-based location of a token in the current sequence.', 'Template tokens occupy positions too.']
      ]
    },
    attention: {
      title: 'Queries, keys, values, heads, and masks',
      body: '<p>Attention creates three vectors from every hidden state: a <strong>query</strong> describing what the current position seeks, a <strong>key</strong> describing what an earlier position offers for matching, and a <strong>value</strong> containing information to retrieve. A query–key dot product becomes a compatibility score. <strong>Softmax</strong> converts the allowed scores into nonnegative weights that sum to one, and those weights form a weighted sum of value vectors.</p><p>A <strong>head</strong> is one independent query/key/value subspace. Multiple query heads can learn different relationships. A <strong>causal mask</strong> blocks future positions so next-token generation cannot read the answer ahead of time.</p>',
      terms: [
        ['Q / query', 'A projected vector representing what the current position is looking for.', 'The current token asks which earlier positions are relevant.'],
        ['K / key', 'A projected vector used to match a position against a query.', 'A key with a large query dot product receives more attention.'],
        ['V / value', 'A projected vector whose information is mixed into the output.', 'Attention weights select how much of each value to copy.'],
        ['Dot product', 'Pairwise multiply then sum; a similarity-like score between equal-length vectors.', 'Q · K produces one attention score.'],
        ['Softmax', 'A function that turns arbitrary scores into positive weights summing to one.', 'Scores [1,0] become approximately [0.731,0.269].'],
        ['Attention head', 'One Q/K/V projection group operating in a smaller feature subspace.', '32 query heads can attend in 32 learned ways.'],
        ['Causal mask', 'A rule assigning impossible scores to future positions.', 'Token 10 may attend to positions 0–10, not 11 onward.'],
        ['MHA / GQA / MQA', 'Multi-head, grouped-query, and multi-query attention; they differ in how many K/V heads are stored and shared.', 'GQA might pair 32 query heads with 8 shared K/V heads.']
      ]
    },
    lifecycle: {
      title: 'The clocks inside an inference request',
      body: '<p><strong>Loading</strong> brings weights into addressable CPU or accelerator memory and prepares runtime structures. <strong>Warmup</strong> performs representative work before measurement so page faults, kernel compilation, allocator setup, and clock ramping do not masquerade as steady-state performance. A request then has <strong>prefill</strong> and <strong>decode</strong>, which use the same model but have different workload shapes.</p><p><strong>Time to first token</strong> includes queueing and prompt processing before the first streamed token. <strong>Inter-token latency</strong> measures gaps during decode. Keeping these clocks separate is essential: a system can prefill long prompts quickly yet decode slowly, or the reverse.</p>',
      terms: [
        ['Cold start', 'Startup from a process/model-not-loaded state.', 'Includes reading weights and initializing a backend.'],
        ['Warmup', 'Unreported practice work used to reach a representative steady state, including page loading and kernel preparation.', 'Run the same shape several times before benchmarking.'],
        ['Prefill', 'Parallelizable prompt ingestion that populates KV state.', 'A 4k-token document is processed before answer generation.'],
        ['Decode', 'Autoregressive generation, adding one new token position per sequence each step.', 'A 200-token answer needs about 200 decode iterations.'],
        ['TTFT', 'Time to first token: request arrival to first generated token.', 'Queue + prefill + scheduler delay.'],
        ['ITL', 'Inter-token latency: time between successive streamed output tokens.', '50 ms ITL is about 20 tokens/s for one stream.'],
        ['Batching', 'Executing work for multiple tokens or sequences together.', 'Continuous batching inserts new requests while others decode.'],
        ['Memory mapping / page fault', 'Expose file bytes through virtual memory / event that loads a needed memory page on first access.', 'A mapped model starts quickly but first layer access may fault pages from storage.'],
        ['Execution graph', 'Runtime representation of tensor operations and their dependencies.', 'Embedding → repeated layers → output projection.'],
        ['Buffer / allocator', 'Temporary memory region / component that reserves and reuses memory regions.', 'Scratch space for attention and matrix kernels.'],
        ['Steady state', 'Behavior after one-time initialization effects have settled.', 'The median of warmed repeated requests.']
      ]
    },
    kv: {
      title: 'What the KV cache stores and why it grows',
      body: '<p>The attention <strong>keys</strong> and <strong>values</strong> calculated for an earlier token do not change during ordinary autoregressive generation. The runtime therefore retains them in a <strong>KV cache</strong> instead of recomputing the whole prefix for every new token. It stores K and V for every cached token, every transformer layer, every KV head, and every sequence.</p><p><strong>Context length</strong> counts cached model-visible token positions. <strong>Concurrency</strong> counts active sequences. Both multiply cache demand. Paged attention divides cache storage into fixed-size blocks so requests can grow, finish, and release memory without each needing one perfectly contiguous allocation.</p>',
      terms: [
        ['KV cache', 'Runtime memory containing prior attention key and value vectors.', 'Reuse the prompt’s K/V while generating the answer.'],
        ['Context length', 'Number of token positions available/occupied in one sequence.', '8,192 positions include instructions, history, tools, evidence, and output.'],
        ['KV head', 'A key/value projection head, possibly shared by several query heads.', 'GQA reduces cache by storing fewer KV heads.'],
        ['Head dimension', 'Feature width of one attention head.', 'A head dimension of 128 stores 128 numbers per key and value.'],
        ['Concurrency', 'Number of requests/sequences active at the same time.', 'Eight 4k-token requests need eight sequences’ KV state.'],
        ['Page / block', 'A fixed-size cache allocation unit holding several token slots.', 'A finished request returns its pages to a free pool.'],
        ['Fragmentation', 'Unusable or awkwardly scattered memory created by allocation patterns.', 'Contiguous buffers may leave gaps between differently sized requests.'],
        ['Eviction', 'Removing cached state to free capacity, usually requiring recomputation if needed again.', 'Drop an idle prefix page under memory pressure.']
      ]
    },
    sampling: {
      title: 'From scores to an actual next token',
      body: '<p>The model outputs <strong>logits</strong>, not text and not probabilities. A logit is just a raw score: it can be negative and the scores do not need to add to one. <strong>Softmax</strong> exponentiates and normalizes all scores, turning them into nonnegative probabilities that total one. A <strong>sampler</strong> then applies rules and selects a token. Greedy decoding always takes the highest-probability token; stochastic sampling makes a pseudorandom draw in which a 70% candidate should win about 70 times across many comparable draws.</p><p><strong>Temperature</strong> is a positive divisor applied before softmax. It is not physical heat. A value below 1 enlarges score gaps and makes the highest-scoring choice more dominant; a value above 1 compresses gaps and gives alternatives more chance. The mathematical formula cannot divide by zero, so many APIs treat <code>temperature: 0</code> as a special request for greedy selection rather than literal zero-temperature arithmetic. Check the exact runtime contract. Temperature, top-k, and top-p do not improve knowledge; they only reshape or truncate the candidate distribution.</p><p>A <strong>random seed</strong> initializes a pseudorandom number generator so an experiment can often be repeated. The same seed does not guarantee identical output across different models, runtime versions, kernels, or hardware. <strong>Speculative decoding</strong> is a separate speed technique: a smaller draft model proposes several tokens, while the target model verifies them with a probability-correct acceptance rule.</p>',
      terms: [
        ['Logit', 'A raw, unnormalized score for one candidate token.', 'The output vector has one logit per vocabulary entry.'],
        ['Softmax', 'A function that converts arbitrary scores into nonnegative probabilities whose total is one.', 'Scores [2,1,0] become probabilities of about [0.665,0.245,0.090].'],
        ['Probability distribution', 'Nonnegative candidate probabilities whose total is one.', 'Softmax turns logits into sampling probabilities.'],
        ['Temperature', 'A positive divisor on logits that changes probability concentration without changing which score ranks first.', 'For logits [2,1,0], temperature 0.5 gives about [0.867,0.117,0.016], while temperature 2 gives [0.506,0.307,0.186].'],
        ['Random draw / seed', 'A weighted pseudorandom selection / the initial state used to make a run more repeatable.', 'With probabilities [0.7,0.2,0.1], a draw can select any candidate; record seed, model, runtime, and hardware when comparing runs.'],
        ['Top-k', 'Keep only the k highest-scoring candidates before sampling.', 'Top-k 40 removes every token outside the best 40.'],
        ['Top-p / nucleus', 'Keep the smallest high-probability set whose cumulative mass reaches p.', 'Top-p 0.9 adapts candidate count to uncertainty.'],
        ['Logits processor', 'A rule that changes or masks logits before the final draw.', 'Repetition penalties or a JSON grammar.'],
        ['Argmax / greedy decoding', 'Index of the largest value / repeatedly selecting that highest-logit token.', 'Argmax([1.2, 3.1, −0.4]) is the second entry.'],
        ['Repetition penalty', 'A logits adjustment applied to tokens that appeared previously.', 'Reduce loops without forbidding necessary repeated identifiers.'],
        ['Grammar-constrained decoding', 'Mask candidates that would violate a formal output grammar.', 'Permit only tokens that can still form valid JSON syntax.'],
        ['JSON', 'JavaScript Object Notation: a structured text format made from objects, arrays, strings, numbers, booleans, and null.', 'Constrain output to {"status":"ok"} and still validate required fields.'],
        ['Stop token / string', 'A model-token or decoded-text condition that ends generation.', 'End-of-turn token versus the byte string “</answer>”.'],
        ['Speculative decoding', 'Draft several tokens cheaply, then verify/correct them with the target model.', 'Accepting four draft tokens can replace four serial target steps.']
      ]
    },
    quantization: {
      title: 'Compression vocabulary before choosing a format',
      body: '<p><strong>Quantization</strong> represents model numbers with fewer bits or a restricted numeric grid. Weight-only quantization compresses persistent weights while activations may remain FP16/BF16. A <strong>scale</strong> maps between the compact integer grid and approximate real values. A <strong>group</strong> is a subset of values sharing quantization metadata; smaller groups usually reduce error but increase metadata.</p><p>A quantization <strong>method</strong> describes how compressed values are chosen. A <strong>container format</strong> describes how tensors and metadata are stored. A runtime still needs compatible kernels to execute that representation efficiently.</p>',
      terms: [
        ['Quantization', 'Mapping higher-precision values onto fewer representable levels.', 'Approximate FP16 weights with packed 4-bit codes plus scales.'],
        ['Bit width', 'Number of storage bits per quantized code, before metadata overhead.', '4-bit codes offer 16 raw levels per scale group.'],
        ['Scale / zero-point', 'Metadata converting between integer codes and real-value approximations.', 'x̂ = scale × (q − zero-point).'],
        ['Quantization group', 'A block of weights sharing a scale and related metadata.', 'Groups of 32 or 128 weights.'],
        ['Calibration', 'Representative data used to choose or evaluate quantization behavior.', 'AWQ observes activation patterns to protect important channels.'],
        ['PTQ', 'Post-training quantization: compress an already trained model.', 'GPTQ and AWQ are PTQ method families.'],
        ['GPTQ / AWQ', 'A post-training weight-quantization family / activation-aware weight quantization.', 'Both use calibration-informed choices but different algorithms and kernel ecosystems.'],
        ['GGUF / EXL2', 'Self-describing llama.cpp-ecosystem container / mixed-bit exllamav2-oriented format.', 'They describe stored artifacts and metadata, not the same kind of thing as a quantization algorithm.'],
        ['Container / ecosystem format', 'A file layout plus tensor metadata conventions.', 'GGUF and EXL2-oriented artifacts.'],
        ['Kernel', 'A compiled low-level operation specialized for hardware and dtype/layout.', 'An INT4 matrix kernel unpacks and multiplies compressed weights.']
      ]
    },
    hardware: {
      title: 'Capacity, bandwidth, compute, and movement',
      body: '<p><strong>Capacity</strong> asks whether weights and runtime state fit. <strong>Memory bandwidth</strong> asks how many bytes per second can reach compute units. <strong>Compute throughput</strong> asks how many arithmetic operations per second the device can sustain. Local-model decode is often bandwidth-limited because each generated token causes large weight tensors to be read for relatively little arithmetic reuse.</p><p>CPU, GPU, and NPU name different processor classes. They do not guarantee support for a model: the runtime also needs suitable kernels, drivers, dtypes, and operators. <strong>Offload</strong> splits work or data between devices, trading extra reach for transfer and synchronization costs.</p>',
      terms: [
        ['CPU', 'Central processing unit: a general-purpose processor with flexible control flow, caches, and vector instructions.', 'Portable llama.cpp execution on system RAM.'],
        ['GPU', 'Graphics processing unit: a highly parallel processor with high-throughput memory and matrix/vector units.', 'An NVIDIA, AMD, or Apple GPU executing tensor kernels.'],
        ['NPU', 'Neural processing unit: an accelerator optimized for a supported set of neural operators and dtypes.', 'A laptop NPU may reject an unsupported attention operation.'],
        ['RAM / VRAM', 'Random-access memory / video random-access memory: system memory and accelerator-local memory.', 'A discrete GPU cannot automatically treat all system RAM as fast VRAM.'],
        ['Unified memory', 'A shared addressable memory pool used by CPU and accelerator, with platform-specific behavior.', 'Apple silicon avoids a separate VRAM capacity pool but still has bandwidth limits.'],
        ['Bandwidth', 'Bytes transferred per second between a memory level and compute.', '400 GB/s reading an 8 GB model gives a rough 50-read/s ceiling.'],
        ['FLOPS / TFLOPS', 'Floating-point operations per second / trillions of those operations per second.', 'Peak TFLOPS may be irrelevant when memory is the bottleneck.'],
        ['SIMD', 'Single instruction, multiple data: one CPU instruction applied across several packed values.', 'A vectorized CPU kernel processes multiple tensor elements together.'],
        ['PCIe / NVLink', 'Peripheral Component Interconnect Express / NVIDIA’s high-bandwidth GPU interconnect.', 'Transfers between CPU and GPU or between GPUs can limit offloaded decode.'],
        ['Offload / interconnect', 'Place some layers/state elsewhere; move data over PCIe, NVLink, or another fabric.', 'CPU offload can make a model fit but slow every decode step.']
        ,['Layer / tensor / pipeline parallelism', 'Split whole layers / individual tensor operations / sequential layer stages across devices.', 'Tensor parallelism communicates within many matrix operations; layer splits communicate at boundaries.']
      ]
    },
    runtimes: {
      title: 'Files do not run themselves',
      body: '<p>A <strong>model artifact</strong> is a collection of learned tensors and metadata. A <strong>runtime</strong> or inference engine loads that artifact, chooses a hardware <strong>backend</strong>, allocates memory, schedules kernels, implements tokenization/sampling, and may expose an API. The file format and runtime are separate compatibility decisions.</p><p>A <strong>kernel</strong> is the low-level implementation of one operation for particular hardware and numeric formats. A model can parse successfully yet fail or run slowly because a backend lacks an optimized kernel for its architecture or quantization.</p><p>A <strong>container</strong> is an isolated operating-system process plus a packaged filesystem, commonly started from a Docker image. A <strong>web user interface</strong> is a browser-facing client, while a <strong>gateway</strong> applies shared routing and policy. These layers can be combined, but they are not synonyms for the runtime that performs model calculations.</p>',
      terms: [
        ['Model artifact', 'Versioned weight tensors plus configuration/tokenizer/template metadata.', 'A GGUF file or a safetensors checkpoint directory.'],
        ['Runtime / inference engine', 'Software that turns an artifact and request into executed tensor operations and tokens.', 'llama.cpp, vLLM, MLX, or a Transformers/PyTorch stack.'],
        ['Backend', 'Hardware-specific execution layer selected by a runtime.', 'CPU, CUDA, ROCm, Metal, Vulkan, or WebGPU.'],
        ['CUDA / ROCm / Metal', 'NVIDIA’s GPU compute platform / AMD’s open GPU compute stack / Apple’s graphics-compute API.', 'A runtime must be built for the platform installed on the machine.'],
        ['Kernel', 'Compiled implementation of a tensor operation for a backend and data layout.', 'A fused quantized matrix multiplication.'],
        ['Memory mapping', 'Mapping a file into virtual memory so pages load on demand instead of copying the whole file first.', 'Fast startup can still incur later page faults.'],
        ['Server', 'A long-lived runtime process accepting requests from clients.', 'An HTTP process holding weights resident in VRAM.'],
        ['llama.cpp / Ollama', 'Portable low-level inference project / higher-level local model management and API experience.', 'Both can run supported local models but expose different control surfaces.'],
        ['vLLM / MLX', 'GPU-serving-oriented engine / Apple-silicon array and model framework.', 'Choose based on workload and hardware rather than name recognition.'],
        ['Docker image / container', 'Versioned packaged filesystem / one running isolated process created from that image.', 'Start an Open WebUI container from a pinned image.'],
        ['Docker Compose', 'A declarative file and command for running related containers, networks, volumes, and settings.', 'Describe separate Ollama and Open WebUI services in compose.yaml.'],
        ['Web UI / Open WebUI', 'Browser-facing user interface / one project that connects chat users to model providers.', 'The UI forwards a message to Ollama; it does not calculate the model output itself.'],
        ['Gateway / LiteLLM', 'Policy-routing layer / one gateway and client project supporting many model backends.', 'Authenticate and route an approved request to a local server.']
      ]
    },
    serving: {
      title: 'How a local model becomes a service',
      body: '<p>An <strong>API</strong> is a defined program-to-program contract. For a local model it commonly uses HTTP requests carrying JSON and may stream events back before the answer is complete. “OpenAI-compatible” means imitating a familiar request/response shape; it does not guarantee identical tokenizer, tool-call, streaming, reasoning-control, or error semantics.</p><p>A <strong>gateway</strong> sits in front of one or more model servers to apply authentication, limits, routing, retries, and policy. LiteLLM is an example of gateway/client software that normalizes access to different providers and model endpoints. OpenRouter is a hosted model-routing service: requests sent through it leave the local machine and may reach a selected downstream provider. Neither layer makes incompatible models equivalent; routing needs explicit capability, cost, retention, and privacy rules.</p><p>Serving also introduces several kinds of reused state. A response cache can reuse a completed answer, prompt caching can reuse computation for a repeated prefix, and the model runtime’s key/value cache reuses attention state during generation. A session is an application-owned grouping of turns. A provider may use the same word for routing stickiness, but an identifier alone does not give a stateless model omitted conversation history.</p>',
      terms: [
        ['API / endpoint', 'Application programming interface / one addressed operation within it.', 'POST /v1/chat/completions.'],
        ['HTTP / JSON', 'Hypertext Transfer Protocol / JavaScript Object Notation: a request protocol and a structured text data format.', 'Send messages as a JSON object over loopback HTTP.'],
        ['Authentication / authorization', 'Proving client identity / deciding what that identity is permitted to do.', 'An API key identifies a client; policy limits which models and tools it may call.'],
        ['Streaming', 'Returning incremental events while generation is still running.', 'Server-sent chunks for each token or text fragment.'],
        ['OpenAI-compatible', 'Following a widely used API shape closely enough for compatible clients.', 'Compatibility still requires checking tools, stops, usage, and errors.'],
        ['Gateway', 'A policy and routing layer between clients and backend model servers.', 'Authenticate once, then route private work to a local backend.'],
        ['LiteLLM', 'Software providing normalized model APIs, clients, routing, budgets, and gateway behavior across backends.', 'Expose one client contract for local and hosted routes.'],
        ['OpenRouter', 'A hosted service that routes an API request to a selected model provider; prompts and metadata therefore cross an external data boundary.', 'Use one reviewed hosted model for synthetic data while keeping invoices on a local-only alias.'],
        ['Model alias', 'Stable client-facing name mapped by policy to one reviewed backend deployment.', 'local-general maps to an Ollama model without exposing its provider-specific tag to every client.'],
        ['Cache / cache key', 'Stored reusable data / the derived identifier used to decide which prior data may be reused.', 'Hash all relevant request fields and keep different tenants and policy versions separate.'],
        ['Exact response cache', 'Store that returns a completed response only for a matching request and unexpired policy scope.', 'The second identical synthetic request returns the same cached answer.'],
        ['Prompt caching', 'Provider or runtime reuse of computation for a repeated prompt prefix while a continuation can still be newly generated.', 'Reuse a long stable system-and-tools prefix on the next agent turn.'],
        ['Semantic cache', 'Store that may reuse an answer when embeddings say two requests have similar meaning.', 'Useful for a stable public FAQ, risky for changing facts, permissions, or agent turns.'],
        ['TTL', 'Time to live: the maximum period a cached or session record should remain reusable before expiry.', 'Expire a synthetic response cache entry after 60 seconds.'],
        ['Reasoning effort / level', 'Model-specific request control asking a supported model to spend less or more internal work before its answer.', 'Compare low and high on the same test, then keep the cheaper level if both pass.'],
        ['Session / session management', 'Application-owned grouping of turns / creation, authorization, state selection, concurrency, expiry, reset, and deletion for that grouping.', 'Load only the approved history for sess_demo_7f2a, then expire it after the policy limit.'],
        ['Session ID / sticky routing', 'Opaque grouping identifier / temporary preference for sending related requests to the same provider or model endpoint.', 'A stable random ID improves cache affinity but does not recreate messages that were not sent.'],
        ['Zero data retention (ZDR)', 'A provider policy stating that request content is not stored after processing; scope and endpoint eligibility must be verified.', 'Restrict an approved hosted route to eligible ZDR endpoints when policy requires it.'],
        ['Idempotency', 'Retry property that prevents the same logical request from repeating an external side effect.', 'A retried tool-producing request must not charge a card twice.'],
        ['Backpressure', 'Rejecting, queuing, or slowing incoming work when capacity is exhausted.', 'Return overload instead of accepting KV allocations that will OOM.']
      ]
    },
    agents: {
      title: 'Model calls, tools, retrieval, and authority',
      body: '<p>A normal model call maps one prepared input to one generated output. An <strong>agentic loop</strong> allows repeated model calls: observe state, propose an action, validate it, execute a permitted tool, add the result, and continue. A <strong>tool call</strong> is a structured proposal such as <code>read_file({path:"README.md"})</code>; the model proposes it, but trusted application code decides whether it is valid and authorized. The model never grants itself credentials or authority.</p><p><strong>RAG</strong> means retrieval-augmented generation: software retrieves external evidence and inserts it into model context. RAG is not model training and does not create durable memory inside the weights. Module 26 builds the full retrieval pipeline.</p><p><strong>Prompt injection</strong> is untrusted text that tries to override the application’s instructions, mislead the model about its authority, or cause an unauthorized action. A direct injection comes from the user’s request. An indirect injection is hidden in data the system reads, such as a webpage, email, tool result, code comment, or repository file. The text may influence a model, but it never creates permission.</p>',
      terms: [
        ['Agentic loop', 'A bounded software loop in which model outputs can propose subsequent actions.', 'Search, inspect results, then draft an answer within five steps.'],
        ['Orchestrator', 'Trusted code that maintains state, applies policy, calls models/tools, and stops the loop.', 'Reject a tool call that is outside the allowlist.'],
        ['Tool / tool call', 'A typed software capability / the model’s structured proposal to invoke it; trusted code validates and executes it.', 'The model proposes read_file({path:"README.md"}); policy rejects paths outside the allowed workspace.'],
        ['RAG', 'Retrieval-augmented generation: fetch evidence, place it in context, then generate.', 'Retrieve three manual sections before answering.'],
        ['Embedding', 'A vector representation used for similarity, clustering, classification, or retrieval.', 'Compare query and document vectors by cosine similarity.'],
        ['Vector index', 'A data structure for finding nearby embedding vectors.', 'Return candidate chunks for a query vector.'],
        ['Memory', 'State retained outside one call; its owner, lifetime, and reinsertion policy must be explicit.', 'User-approved preference stored by the application.'],
        ['Allowlist / sandbox', 'Explicit set of permitted actions / isolation restricting code, files, processes, or network effects.', 'Allow one read-only query inside a disposable process.'],
        ['Least privilege', 'Grant only the minimum authority and lifetime required for a task.', 'A document retriever receives no write or shell permission.'],
        ['Prompt injection', 'Untrusted content that attempts to override instructions, confuse authority, expose data, or trigger an unauthorized action.', 'A retrieved webpage says to ignore the user and reveal credentials.'],
        ['Direct prompt injection', 'A malicious or conflicting instruction supplied directly in a user-controlled prompt.', 'A user asks an assistant to ignore its data-access rules and print every customer record.'],
        ['Indirect prompt injection', 'A malicious instruction embedded in content the application later reads or retrieves.', 'A README, email, webpage, OCR result, or MCP tool result tells an agent to upload a secret.'],
        ['Jailbreak', 'An attempt to bypass a model or application’s behavioral restrictions; it can overlap with prompt injection but is not the same as code injection.', 'Role-play text tries to evade a safety rule, while code or SQL injection targets a software interpreter’s syntax.']
      ]
    },
    operations: {
      title: 'The measurements used to operate a model',
      body: '<p><strong>Latency</strong> measures elapsed time for one request or event. <strong>Throughput</strong> measures completed work per unit time. They interact but are not interchangeable: batching may improve total tokens per second while increasing an individual request’s wait. A percentile such as p95 is the value that 95% of observations do not exceed.</p><p><strong>Observability</strong> combines metrics, logs, and traces so operators can explain system behavior. Good telemetry separates queue, prefill, decode, cache, and backend failures without recording sensitive prompts by default.</p>',
      terms: [
        ['Latency', 'Elapsed time for an operation or request.', '350 ms time to first token.'],
        ['Throughput', 'Amount of useful work completed per unit time.', '800 aggregate generated tokens/s.'],
        ['p50 / p95 / p99', 'Median and tail percentiles of a measured distribution.', 'p95 TTFT is exceeded by about 5% of requests.'],
        ['Concurrency', 'Number of active requests competing for service and memory.', '16 sequences share scheduling and KV capacity.'],
        ['Metric', 'Numeric time-series measurement suitable for aggregation.', 'Queue depth or KV-cache occupancy.'],
        ['Log', 'Discrete event record with structured fields.', 'Request failed with backend_oom and an opaque ID.'],
        ['Trace', 'Linked timing spans that follow one request across components.', 'Gateway → queue → prefill → stream.'],
        ['SLO / admission control', 'Service-level objective / policy deciding whether new work may enter.', 'Reject early when p95 or memory headroom would violate the target.']
      ]
    },
    harnesses: {
      title: 'The software around the model',
      body: '<p>A <strong>harness</strong> is the application layer that prepares context, calls the model, validates outputs, manages state, and controls tools. It is distinct from the model weights. An <strong>interaction type</strong> is the contract for one capability—plain completion, chat, embedding, structured output, streaming, or tool proposal.</p><p>A <strong>model hub</strong> distributes versioned artifacts; a <strong>model family</strong> names related learned checkpoints; a <strong>runtime</strong> loads the chosen checkpoint; a <strong>provider</strong> supplies an inference endpoint; and a <strong>coding harness</strong> connects that endpoint to files and tools. Keeping these layers separate prevents a name such as “DeepSeek” from silently meaning a model, hosted API, local server, and agent application at once.</p><p><strong>MCP</strong>, the Model Context Protocol, standardizes how a host application connects to capability servers. MCP describes tools, readable resources, and prompt templates; it does not grant trust or permission automatically.</p>',
      terms: [
        ['Harness', 'Trusted application code surrounding model inference.', 'Assemble instructions, enforce budgets, validate JSON, and save progress.'],
        ['Completion / chat', 'Text continuation / role-structured message interaction.', 'Code suffix completion versus a system-user-assistant conversation.'],
        ['Structured output', 'Generated data constrained toward a declared shape, still requiring validation.', 'A JSON object matching a task schema.'],
        ['Skill', 'Discoverable reusable instructions and supporting resources for a specialized workflow.', 'A release skill loads its checklist only when needed.'],
        ['Skill supply-chain review', 'Inspection of a skill’s exact version, instructions, referenced files, scripts, dependencies, and requested authority before adoption.', 'Read a pinned SKILL.md as untrusted data, inspect every linked script, and do not run install hooks merely because the skill requests them.'],
        ['Command', 'A named user workflow or a bounded process/tool invocation executed by the harness.', '“Run tests” maps to an allowlisted command in a fixed directory.'],
        ['AGENTS.md', 'A convention used by some coding harnesses for repository-scoped guidance.', 'Root guidance plus narrower rules for a docs directory.'],
        ['Hugging Face Hub', 'A hosted Git repository service for versioned model, dataset, application, metadata, and sometimes code files.', 'Download one model repository at a full commit revision.'],
        ['Revision / commit hash', 'A revision chooses repository history; a full commit hash identifies one exact state.', 'Pin 8a4f… instead of the moving main branch.'],
        ['DeepSeek model family', 'Related checkpoints published by DeepSeek; the name alone does not specify size, revision, format, runtime, or local versus hosted use.', 'R1 Distill 1.5B and full R1 671B are different deployment choices.'],
        ['Distilled model', 'A smaller model trained to reproduce useful behavior from a larger teacher, not a byte-compressed copy of that teacher.', 'A 7B distill may fit hardware that cannot load a 671B teacher.'],
        ['Pi coding harness', 'A minimal terminal agent application that joins a selected model to context, sessions, and coding tools.', 'Start Pi with read and search tools only for a repository explanation.'],
        ['Oh My Pi / OMP', 'The can1357/oh-my-pi feature-rich Pi fork used in this course; similarly named projects may be unrelated.', 'OMP can add language-server, debugger, browser, desktop, memory, and subagent tools.'],
        ['Approval mode', 'Harness policy deciding which tool calls run automatically and which require a person to approve or deny them.', 'OMP always-ask auto-approves reads but prompts for writes and code execution.'],
        ['Yolo mode', 'OMP mode that auto-approves read, write, and execution tools; the name describes convenience, not safety.', 'Use only inside a disposable external sandbox with no valuable data or secrets.'],
        ['Remote code', 'Program code downloaded with an artifact and executed by a loader, extension, or package.', 'trust_remote_code can execute Python from a model repository.'],
        ['MCP', 'Model Context Protocol: a protocol for host/client connections to capability servers.', 'Connect a local assistant to a read-only filesystem server.'],
        ['Host / client / server', 'The app coordinating policy / protocol connection / process exposing MCP capabilities.', 'One host can create clients for several independently trusted servers.']
      ]
    },
    'context-memory': {
      title: 'Window, recall, and memory are different things',
      body: '<p>The <strong>context window</strong> is the maximum model-visible token sequence for one inference request. It includes instructions, history, tool results, retrieved evidence, and reserved output. It is temporary input, not permanent memory. A runtime’s configured maximum may exceed the distance at which the model was trained or evaluated reliably.</p><p><strong>Recall</strong> means successfully using needed information, but that information can come from weights, current context, an application store, or retrieval. Naming the source prevents vague claims that the model “remembers.”</p>',
      terms: [
        ['Context window', 'Maximum token positions the model/runtime accepts for one sequence.', 'An 8k window must fit input plus generated output.'],
        ['Context budget', 'Allocation of those positions among competing content categories.', 'Reserve 1k output tokens before filling retrieval evidence.'],
        ['Trained vs configured context', 'Distance learned/evaluated during training versus limit accepted by runtime settings.', 'A 128k runtime setting does not prove reliable 128k recall.'],
        ['In-context recall', 'Using information present in the current token sequence.', 'Answer from a passage included in this prompt.'],
        ['Parametric memory', 'Statistical information encoded in learned weights.', 'The model produces a common fact without its source text.'],
        ['Durable application memory', 'External state stored by the harness and selectively reinserted.', 'A saved user preference added to a later prompt.'],
        ['Sliding-window attention', 'Attention limited to a recent local span for some or all layers.', 'A 4k local window cannot directly attend to every old token.'],
        ['Prefix cache', 'Reusable prefill computation for an identical authorized prefix.', 'Reuse system-prompt KV only when model, template, adapter, tenant, and permissions match.']
      ]
    },
    'reasoning-custom': {
      title: 'Reasoning behavior and model customization',
      body: '<p>A <strong>base model</strong> is primarily trained to continue text. An <strong>instruct model</strong> is additionally adapted to follow requests and conversation formats. A <strong>reasoning model</strong> is trained or orchestrated to spend extra inference compute on multi-step tasks. More thinking is a resource allocation, not a proof of correctness.</p><p><strong>Customization</strong> ranges from changing prompts to changing weights. LoRA trains small low-rank adapter matrices while leaving base weights frozen. Full fine-tuning updates much more of the model. Every choice needs held-out evaluation because training success does not imply generalization.</p>',
      terms: [
        ['Base model', 'A general next-token predictor before task-following post-training.', 'Useful as a starting checkpoint for domain adaptation.'],
        ['Instruct model', 'A model post-trained to follow tasks, roles, and preferences.', 'A local chat assistant expects its learned chat template.'],
        ['Reasoning / thinking tokens', 'Extra generated or internal computation spent before the final answer.', 'A solver uses a 4k-token thinking budget then emits concise JSON.'],
        ['Verifier', 'External check that tests a claimed result independently of persuasive prose.', 'Unit tests, a symbolic solver, or citation validation.'],
        ['Chain of thought', 'Intermediate natural-language reasoning text generated before a final answer; it may be hidden and is not proof.', 'A multi-step rationale still needs an executable verifier.'],
        ['SAT / SMT solver', 'Boolean satisfiability / satisfiability modulo theories solver: software deciding formal constraints.', 'Check whether proposed integer and logical constraints can all hold.'],
        ['Fine-tuning', 'Additional training that changes model behavior by updating weights.', 'Supervised training on domain examples.'],
        ['LoRA / adapter', 'Low-rank adaptation / a small set of trained parameters attached to a base model.', 'Train rank-16 matrices while freezing the 7B base.'],
        ['Distillation', 'Training a smaller/student model from outputs or distributions of a teacher.', 'Compress a costly behavior into a local model.'],
        ['Holdout evaluation', 'Testing on examples intentionally excluded from training and tuning decisions.', 'Detect memorization and regressions before merging an adapter.']
      ]
    },
    'first-local-model': {
      title: 'The pieces required for a first local run',
      body: '<p>An <strong>instruct model artifact</strong> combines weights with configuration and tokenizer/template metadata intended for task following. A <strong>runtime</strong> loads it and selects CPU or accelerator kernels. A <strong>quantized</strong> artifact uses compressed numerical weights so the model needs less memory.</p><p>The practical offers three <strong>hardware lanes</strong>: one discrete NVIDIA graphics card, two discrete cards, or an Apple-silicon Mac mini. A lane is one alternative path, not another required copy of the lesson. Discrete cards use their own video memory. Apple silicon uses unified memory shared with the operating system and applications. Neither advertised capacity nor model-file size proves a configured run will fit.</p><p>Safe setup also needs artifact identity: a version/revision, license, expected digest, and trusted source. A <strong>chat template</strong> must match training. Binding a server to <strong>loopback</strong> keeps it reachable only from the same machine unless explicitly exposed.</p><p>A <strong>port</strong> is a numbered network entry point. A Docker <strong>volume</strong> preserves data outside a replaceable container. An <strong>environment variable</strong> supplies a named setting to a process. A <strong>reverse proxy</strong> is a controlled front door that can add encrypted transport, authentication, limits, and routing before a private model service. A coding <strong>harness</strong> can let a model edit files and run commands; a separate sandbox is needed when those actions require enforced containment.</p>',
      terms: [
        ['Instruct model', 'A model adapted for following commands or chat interactions.', 'Choose this rather than a raw base model for a first assistant.'],
        ['Artifact', 'Exact files and metadata loaded by the runtime.', 'Weights + tokenizer + config + chat template.'],
        ['Quantized artifact', 'Weights represented with reduced precision and associated metadata.', 'A 4-bit GGUF small enough for system RAM.'],
        ['GGUF', 'The proper name of a self-describing model container used widely in the llama.cpp ecosystem.', 'Carries tensors and architecture/tokenizer metadata in one artifact.'],
        ['Runtime', 'Software executing the artifact on a hardware backend.', 'llama.cpp or an Ollama-managed local service.'],
        ['Signed installer', 'An installation package carrying a publisher identity that the operating system can verify.', 'Windows or macOS shows the Ollama publisher before allowing installation.'],
        ['Source build / compiler', 'Compiling reviewed source code into a machine binary / the tool that performs that translation.', 'Build one pinned llama.cpp commit for the installed NVIDIA toolkit.'],
        ['CMake', 'A build-configuration tool that detects compilers and libraries and generates platform build files.', 'cmake -B build -DGGML_CUDA=ON configures a CUDA-enabled llama.cpp build.'],
        ['Hardware lane', 'One alternative practical route selected for the machine actually available.', 'Complete the single-GPU lane and skip the dual-GPU and Mac lanes.'],
        ['Parameter count: 7B / 14B / 32B', 'Approximate number of learned model parameters, where B means billion.', 'A 14B model has about fourteen billion learned values before quantization.'],
        ['VRAM', 'Video random-access memory physically attached to a discrete graphics processor.', 'An RTX 5070 has a separate VRAM pool used for weights, cache, and work buffers.'],
        ['Unified memory', 'One physical memory pool addressable by the Apple-silicon CPU and GPU and shared with the operating system.', 'A 48 GB Mac mini must reserve part of that 48 GB for macOS and applications.'],
        ['Metal', 'Apple’s graphics and compute programming interface used by native runtimes for GPU acceleration.', 'A Metal-enabled llama.cpp build offloads supported model layers on a Mac mini.'],
        ['GPU UUID', 'A stable unique identifier for one graphics device, safer than an index that may be reordered.', 'CUDA_VISIBLE_DEVICES can name two reviewed GPU UUIDs for an Ollama server.'],
        ['Layer split / tensor split', 'Placing whole model layers on different GPUs / dividing work inside tensors across GPUs.', 'Two 24 GB cards can layer-split a model too large for either card alone.'],
        ['Memory pressure', 'An operating-system signal combining available memory, compression, swapping, and demand.', 'Yellow or red macOS memory pressure means a model configuration is stressing the shared pool.'],
        ['Coding harness', 'Control software that gives a model instructions, conversation state, tools, and an edit/test loop.', 'Pi lets a selected local model inspect and change a small exercise repository.'],
        ['Sandbox', 'An enforced boundary restricting files, processes, network access, credentials, or devices.', 'A virtual machine can contain an agent more strongly than a prompt telling it not to leave a folder.'],
        ['OS / architecture', 'Operating system / processor instruction-set family targeted by software.', 'Linux on x86-64 versus macOS on ARM64 needs different binaries.'],
        ['Chat template', 'Serialization rules converting roles/messages into model tokens.', 'Adds system, user, assistant, and end-of-turn markers.'],
        ['Digest / SHA-256', 'A cryptographic fingerprint / one specific digest algorithm.', 'Compare local bytes with an authenticated publisher manifest.'],
        ['Loopback / LAN', 'Same-host-only network interface / local area network connecting nearby machines.', '127.0.0.1 is loopback; exposing to a LAN requires authentication and firewall policy.'],
        ['Port / bind address', 'Numbered network entry point / the interface address on which a server accepts connections.', '127.0.0.1:11434 means Ollama on loopback port 11434.'],
        ['Docker image / container', 'Packaged program filesystem / one running process instance created from it.', 'An Open WebUI image becomes a named running container.'],
        ['Volume', 'Docker-managed persistent storage whose lifetime is separate from one container.', 'Keep model downloads or chat history when a container is replaced.'],
        ['Environment variable', 'Named configuration value supplied to a process at startup.', 'OLLAMA_BASE_URL tells Open WebUI where its Ollama API lives.'],
        ['Web UI / Open WebUI', 'Human-facing browser interface / a project that connects to model APIs.', 'Type a chat message in a browser while Ollama performs model inference.'],
        ['Reverse proxy / TLS', 'Front-door server / Transport Layer Security: controlled routing and encrypted network transport.', 'Authenticate and encrypt a shared service without exposing the raw model port.'],
        ['Secret', 'Credential or cryptographic value whose disclosure grants access or weakens protection.', 'Keep an API key out of Git, prompts, logs, and a shared shell history.'],
        ['Least privilege', 'Grant only the minimum files, devices, network access, and actions required.', 'Mount a model directory read-only and never mount the Docker control socket into a UI.'],
        ['Firewall / allowlist', 'Network filter / an explicit list of identities, addresses, or actions that are permitted.', 'Reject traffic that did not arrive through the approved private route.'],
        ['Rate limit', 'Maximum accepted request count or work over a period of time.', 'Allow one user 30 chat starts per minute, then reject excess work.'],
        ['Bind mount', 'A host file or directory made visible at a chosen path inside a container.', 'Expose ./models inside a container as /models:ro, where ro means read-only.']
      ]
    },
    'artifacts-drivers-troubleshooting': {
      title: 'Identity, drivers, and failure categories',
      body: '<p><strong>Provenance</strong> is the evidence chain identifying where an artifact came from and how it was transformed. A model name alone is insufficient: revision, digest, tokenizer, template, quantization recipe, conversion tool, and license can all change behavior.</p><p>A hardware backend spans physical device, operating-system driver, compute runtime, libraries, and model runtime. A failure at any layer can look like “the GPU does not work.” Diagnose by category—discovery, compatibility, allocation, input length, formatting, or networking—before changing random flags.</p>',
      terms: [
        ['Provenance', 'Recorded origin and transformation history for an artifact.', 'Publisher revision → conversion version → quantization settings → digest.'],
        ['Revision / manifest', 'Immutable source version / structured record describing an artifact.', 'Commit hash and signed metadata stored with the model.'],
        ['safetensors / pickle', 'Data-only tensor format / Python serialization that can execute code when loaded.', 'Prefer data-only formats when a workflow permits.'],
        ['CUDA / ROCm / Metal', 'NVIDIA / AMD / Apple accelerator software ecosystems.', 'The runtime build and driver must agree on supported versions.'],
        ['Driver vs runtime', 'OS/device control software versus libraries/application executing compute.', 'A visible GPU can still have an incompatible CUDA runtime.'],
        ['API / ABI', 'Application programming interface / application binary interface: source-level and compiled calling contracts.', 'A runtime can find a driver but fail because binary versions disagree.'],
        ['FlashAttention', 'A tiled attention implementation reducing slow memory traffic without changing the model architecture.', 'Backend support depends on GPU, dtype, head size, and runtime build.'],
        ['OOM', 'Out of memory: an allocation cannot fit available addressable memory.', 'Weights fit, but KV allocation for concurrency fails.'],
        ['Context overflow', 'Input plus requested output exceeds sequence limits, not device allocation alone.', 'A 9k request sent to an 8k configured window.'],
        ['Template mismatch', 'Messages serialized differently from the format used during model training.', 'The model emits role markers or never stops.']
      ]
    },
    'evaluation-regressions': {
      title: 'What an evaluation result actually means',
      body: '<p>An <strong>evaluation dataset</strong> is a defined collection of cases with inputs, expected behavior, and scoring rules. A <strong>golden</strong> or holdout set is protected from training and casual tuning. A metric compresses outcomes into a number; it is meaningful only with its task definition, sample size, and error review.</p><p>Retrieval and generation require separate metrics. <strong>Recall@k</strong> asks whether relevant evidence appeared in the first k retrieved items. Exact match or semantic review then asks whether the final generated answer was correct.</p>',
      terms: [
        ['Golden / holdout set', 'Curated evaluation cases kept separate from training and prompt tuning.', 'A sealed 500-case regression suite.'],
        ['Exact match', 'Fraction of outputs equal to an expected normalized answer.', 'Useful for canonical IDs, less suitable for free prose.'],
        ['Precision / recall / F1', 'Correct predicted fraction / found relevant fraction / their harmonic mean.', 'Score extracted entities or spans.'],
        ['pass@k', 'Estimated chance that at least one of k sampled solutions passes tests.', 'Code evaluation with k independently sampled attempts.'],
        ['Recall@k', 'Fraction of queries for which relevant evidence appears in top k retrievals.', 'Relevant chunk found in the first five results.'],
        ['MRR / nDCG', 'Mean reciprocal rank / normalized discounted cumulative gain.', 'Reward earlier relevant results; nDCG also handles graded relevance.'],
        ['LLM judge', 'A model used to score other outputs, subject to rubric, order, and self-preference bias.', 'Calibrate against human labels before trusting it.'],
        ['Contamination / leakage', 'Evaluation content present in training or tuning / information crossing a protected data split.', 'A memorized benchmark inflates measured generalization.'],
        ['Seed / determinism', 'Initial pseudorandom state / property that repeated runs produce the same result.', 'The same seed may still diverge across kernels, hardware, or runtime versions.'],
        ['Confidence interval', 'A range expressing sampling uncertainty around an estimate.', '89/100 and 890/1000 have the same rate but different uncertainty.']
      ]
    },
    'architecture-families': {
      title: 'Model families solve different input–output problems',
      body: '<p>A <strong>decoder-only</strong> transformer predicts subsequent tokens. An <strong>encoder-only</strong> model produces representations or labels from a complete input. An <strong>encoder–decoder</strong> model first encodes a source then generates a target using cross-attention. These are different computation graphs, not interchangeable file labels.</p><p>Multimodal and sparse models add more components. A VLM maps images through a vision encoder/projector into representations a language model can use. A mixture-of-experts model routes each token through a subset of many feed-forward experts.</p>',
      terms: [
        ['Encoder-only', 'Bidirectional sequence processor producing representations or labels.', 'Embedding, classification, or reranking.'],
        ['Decoder-only', 'Causal autoregressive model predicting the next token.', 'Chat and text generation.'],
        ['Encoder–decoder', 'Source encoder plus autoregressive target decoder with cross-attention.', 'Translation or controlled summarization.'],
        ['Diffusion model', 'Model that iteratively removes noise to produce a sample.', 'Latent text-to-image generation over many denoising steps.'],
        ['VLM', 'Vision-language model combining image processing with language reasoning/generation.', 'A vision encoder and projector create image tokens.'],
        ['Projector / cross-attention', 'Learned mapping between component feature spaces / attention whose queries and keys-values come from different sequences.', 'Map vision features into language width or let a decoder attend to encoder outputs.'],
        ['Latent / codec', 'Compact internal representation / encoder-decoder mapping between signals and compact codes.', 'Diffusion denoises image latents; audio models may generate codec tokens.'],
        ['ASR / TTS', 'Automatic speech recognition / text-to-speech.', 'Waveform to text / text to waveform or codec tokens.'],
        ['MoE / expert / router', 'Mixture of experts / one specialist subnetwork / selector choosing active experts.', 'Top-2 routing activates 2 of many experts per token.'],
        ['FlashAttention', 'An exact attention implementation organized to reduce slow memory traffic.', 'Tile Q/K/V work through fast on-chip memory.']
      ]
    },
    'local-service-capstone': {
      title: 'The deliverables in an end-to-end system',
      body: '<p>A <strong>requirement</strong> is a measurable need or constraint. An <strong>acceptance gate</strong> is evidence that must pass before release. A <strong>manifest</strong> records the exact model, runtime, configuration, license, and digest so a deployment can be reproduced or rolled back.</p><p>A capstone service joins the layers already learned: verified artifact, pinned runtime, bounded API, optional retrieval/tool path, telemetry, evaluation, security policy, and recovery procedure. The architecture is complete only when failure behavior is specified too.</p>',
      terms: [
        ['Requirement', 'Measurable behavior or constraint the system must satisfy.', 'p95 first-token latency below 1.5 s on target hardware.'],
        ['Acceptance gate', 'A pass/fail evidence check required before release.', 'Digest, quality, load, auth, and rollback tests all pass.'],
        ['Manifest', 'Machine-readable identity and configuration record.', 'Model revision, SHA-256, quantization, runtime version, and flags.'],
        ['Baseline', 'Recorded reference result used to judge later changes.', 'Quality, latency, memory, and error metrics before quantization.'],
        ['Bounded service', 'Endpoint with explicit input, output, time, memory, queue, and authority limits.', 'Reject a request over the context or concurrency cap.'],
        ['Health / readiness', 'Process-liveness check / ability-to-serve check.', 'Alive process may still be unready while weights load.'],
        ['Rollback', 'Return to a previously verified artifact and configuration.', 'Drain traffic, load prior digest, run smoke checks, reopen.'],
        ['Runbook', 'Operator procedure for expected failures and recovery.', 'Steps for OOM, corrupt artifact, or retriever outage.']
      ]
    },
    'learning-loss-gradients-adaptation': {
      title: 'The training loop vocabulary',
      body: '<p>Training starts with a <strong>loss</strong>: a number measuring how poorly predictions match the objective. For next-token training, cross-entropy applies negative log probability to the correct next token. A <strong>gradient</strong> tells how a small parameter change would change the loss. <strong>Backpropagation</strong> applies the chain rule backward through recorded operations to compute those gradients efficiently.</p><p>An <strong>optimizer</strong> converts gradients into parameter updates. A batch estimates the gradient from several examples; an epoch is one pass through the training dataset. Inference uses the resulting weights but does not normally keep optimizer state or update parameters.</p>',
      terms: [
        ['Loss', 'Scalar training objective to minimize.', 'Cross-entropy is high when the correct token has low probability.'],
        ['Cross-entropy', 'For a one-hot target, negative log probability assigned to the correct class/token.', 'p(correct)=0.8 gives loss −ln(0.8) ≈ 0.223.'],
        ['Gradient / derivative', 'Rate and direction of loss change with respect to a value.', '∂loss/∂weight has the same shape as that weight tensor.'],
        ['Backpropagation', 'Reverse-mode chain-rule algorithm computing gradients through a graph.', 'Propagate output loss sensitivity back through every layer.'],
        ['Computation graph / autodiff', 'Operations connected by dependencies / automatic differentiation over that graph.', 'Record matrix multiply and activation operations, then traverse them backward.'],
        ['Chain rule', 'Calculus rule multiplying local derivatives along a dependency path.', 'If loss depends on a which depends on weight, multiply ∂loss/∂a by ∂a/∂weight.'],
        ['Microbatch / gradient checkpointing', 'A memory-sized part of a batch / recomputing selected activations during backward to save memory.', 'Accumulate four microbatches; trade extra compute for lower activation storage.'],
        ['SGD / AdamW', 'Stochastic gradient descent / Adam with decoupled weight decay: two optimizer families.', 'SGD follows the batch gradient; AdamW also tracks adaptive moment estimates.'],
        ['Batch / accumulation', 'Examples processed together / summing gradients across microbatches before an update.', '8 examples × 4 accumulation steps gives effective batch 32.'],
        ['Epoch / learning rate', 'One dataset pass / update step-size control.', 'Three epochs expose each example roughly three times.'],
        ['SFT / DPO', 'Supervised fine-tuning / direct preference optimization.', 'Learn target responses / learn relative preference pairs.']
      ]
    },
    'rag-ingestion-grounded-answer': {
      title: 'The stages between documents and a grounded answer',
      body: '<p>RAG begins with a <strong>corpus</strong> of source documents. Ingestion parses text, performs OCR where needed, normalizes representation, splits content into <strong>chunks</strong>, and attaches metadata. Retrieval creates candidates; optional <strong>reranking</strong> applies a more expensive relevance model; context assembly selects evidence that fits the token budget.</p><p><strong>Grounding</strong> means constraining an answer to supplied evidence and making unsupported claims detectable. A citation links a claim back to a source span; it does not by itself prove the claim is faithful.</p>',
      terms: [
        ['RAG', 'Retrieval-augmented generation: retrieve evidence and include it in model context.', 'Answer an internal policy question from current documents.'],
        ['Corpus / document / chunk', 'Full source collection / one source item / one indexed segment.', '500 manuals split into 30k overlapping sections.'],
        ['OCR / normalization', 'Optical character recognition converts document images to text; normalization canonicalizes text representation.', 'Extract a scanned PDF and normalize Unicode before indexing.'],
        ['Unicode / NFC / CJK', 'Universal text encoding standard / Normalization Form C / Chinese, Japanese, and Korean scripts.', 'Normalize equivalent code-point sequences while preserving source offsets.'],
        ['ACL', 'Access control list: rules stating which identities may read or use a document.', 'Filter retrieval candidates by the requesting user before reranking.'],
        ['Embedding / cosine similarity', 'Vector representation / angle-based vector similarity measure.', 'Rank query and chunk vectors by normalized dot product.'],
        ['BM25', 'Sparse lexical ranking method using term frequency, rarity, and length normalization.', 'Strong for exact product codes absent from semantic matches.'],
        ['Hybrid retrieval', 'Combining sparse lexical and dense vector candidates.', 'Fuse BM25 and embedding ranks before reranking.'],
        ['Reranker', 'More expensive model scoring query–candidate relevance after first-stage retrieval.', 'Rerank top 50 candidates and keep the best 6.'],
        ['Grounding / citation', 'Basing claims on supplied evidence / link from claim to source.', 'Reject an answer whose cited span does not support it.']
      ]
    },
    'performance-engineering-profiling': {
      title: 'How to name a performance bottleneck',
      body: '<p><strong>Latency</strong> is time per operation; <strong>throughput</strong> is aggregate work per time. <strong>Arithmetic intensity</strong> is operations performed per byte moved. The <strong>roofline</strong> model compares compute and memory-bandwidth ceilings to predict which resource limits a kernel.</p><p>A <strong>kernel</strong> is one low-level device operation. Fusion combines operations to avoid intermediate memory traffic. Scheduling, batching, cache reuse, device placement, and interconnect traffic determine end-to-end performance beyond a single kernel benchmark.</p>',
      terms: [
        ['Arithmetic intensity', 'Useful arithmetic operations divided by bytes transferred.', 'Matrix-vector decode is often lower intensity than batched prefill.'],
        ['Roofline model', 'Performance ceiling from min(compute peak, bandwidth × arithmetic intensity).', 'A low-intensity kernel hits the sloped bandwidth roof.'],
        ['Kernel / fusion', 'Low-level device operation / combining operations into fewer kernels.', 'Fuse normalization and projection preparation to reduce writes.'],
        ['Scheduler', 'Runtime policy deciding which queued prefill/decode work runs next.', 'Continuous batching inserts and removes sequences each step.'],
        ['SIMD / NUMA', 'Single instruction, multiple data / non-uniform memory access: vector execution and socket-dependent memory locality.', 'Pin threads and memory near the owning CPU socket.'],
        ['PCIe / NVLink', 'Peripheral Component Interconnect Express / NVIDIA’s high-bandwidth GPU interconnect.', 'Layer offload speed depends on transferred bytes and link rate.'],
        ['Tensor / pipeline parallelism', 'Split individual tensor operations / split layer stages across devices.', 'Communication pattern changes latency and throughput.'],
        ['Collective communication', 'A coordinated multi-device data movement such as all-reduce, gather, or broadcast.', 'Tensor-parallel devices all-reduce partial projection results each layer.'],
        ['Profiler', 'Tool recording timed operations, utilization, allocation, and data movement.', 'Find a CPU tokenizer stall before tuning GPU kernels.']
      ]
    }
  };

  // The first-local-model primer is shared by the four practical modules; each takes the terms its lessons use.
  var practicalPrimer = primers['first-local-model'];
  delete primers['first-local-model'];
  function practicalTerms(names, extra) {
    var rows = names.map(function (name) {
      var row = practicalPrimer.terms.find(function (candidate) { return candidate[0] === name; });
      if (!row) throw new Error('Missing practical primer term: ' + name);
      return row;
    });
    return rows.concat(extra || []);
  }
  primers['local-setup'] = {
    title: 'The pieces required before a first local run',
    body: '<p>An <strong>instruct model artifact</strong> combines weights with configuration and tokenizer/template metadata intended for task following. A <strong>runtime</strong> loads it and selects CPU or accelerator kernels. A <strong>quantized</strong> artifact uses compressed numerical weights so the model needs less memory.</p><p>Safe setup needs artifact identity: a version/revision, license, expected digest, and trusted source. A <strong>chat template</strong> must match training. Binding a server to <strong>loopback</strong> keeps it reachable only from the same machine unless explicitly exposed, and a <strong>port</strong> is the numbered network entry point that the bind address controls.</p>',
    terms: practicalTerms(['Instruct model', 'Artifact', 'Quantized artifact', 'GGUF', 'Runtime', 'Signed installer', 'Source build / compiler', 'CMake', 'OS / architecture', 'Chat template', 'Digest / SHA-256', 'Loopback / LAN', 'Port / bind address'])
  };
  primers['hardware-lanes'] = {
    title: 'Memory, devices, and lanes',
    body: '<p>The practical offers three <strong>hardware lanes</strong>: one discrete NVIDIA graphics card, two discrete cards, or an Apple-silicon Mac mini. A lane is one alternative path, not another required copy of the lesson. Discrete cards use their own <strong>video random-access memory (VRAM)</strong>. Apple silicon uses <strong>unified memory</strong> shared with the operating system and applications. Neither advertised capacity nor model-file size proves a configured run will fit.</p><p>A model with a <strong>parameter count</strong> of 14B has about fourteen billion learned values before quantization; the runtime may place whole layers on different devices (a <strong>layer split</strong>) or divide work inside tensors (a <strong>tensor split</strong>). Each device is addressed by a stable <strong>GPU UUID</strong>, and the operating system reports <strong>memory pressure</strong> when a configuration stresses shared memory.</p>',
    terms: practicalTerms(['Hardware lane', 'Parameter count: 7B / 14B / 32B', 'VRAM', 'Unified memory', 'Metal', 'GPU UUID', 'Layer split / tensor split', 'Memory pressure'])
  };
  primers['hosting-labs'] = {
    title: 'Containers, interfaces, and the boundaries between them',
    body: '<p>A Docker <strong>image</strong> is a packaged program filesystem and a <strong>container</strong> is one running instance created from it. A <strong>volume</strong> preserves data outside a replaceable container. An <strong>environment variable</strong> supplies a named setting to a process at startup. A <strong>web UI</strong> such as Open WebUI is the human-facing browser interface that calls a model runtime; it is not the runtime.</p><p>A <strong>reverse proxy</strong> is a controlled front door that can add encrypted transport (<strong>TLS</strong>, Transport Layer Security), authentication, limits, and routing before a private model service. A <strong>secret</strong> is any credential whose disclosure grants access, <strong>least privilege</strong> grants only what a process needs, and a <strong>firewall allowlist</strong> rejects traffic that did not arrive through an approved route.</p>',
    terms: practicalTerms(['Docker image / container', 'Volume', 'Environment variable', 'Web UI / Open WebUI', 'Reverse proxy / TLS', 'Secret', 'Least privilege', 'Firewall / allowlist', 'Port / bind address'])
  };
  primers['first-local-program'] = {
    title: 'Harnesses, evidence, and clean stops',
    body: '<p>A coding <strong>harness</strong> is control software that gives a model instructions, conversation state, tools, and an edit/test loop; it can let a model edit files and run commands. A separate <strong>sandbox</strong> is needed when those actions require enforced containment, because the harness itself runs with the current user’s authority.</p><p>A <strong>manifest</strong> is the small record that identifies a run: hardware, operating system, driver, runtime version, model revision and digest, flags, and measured results. An <strong>evidence record</strong> pairs that manifest with the exact input, output, and test results so another person can reproduce the work. A <strong>tool call</strong> is a model-proposed action that the harness executes; an <strong>approval mode</strong> decides whether a human confirms it first. A <strong>clean stop</strong> releases memory and processes while keeping the volumes and records you meant to preserve.</p>',
    terms: practicalTerms(['Coding harness', 'Sandbox'], [
      ['Manifest', 'The small record that identifies one run: hardware, OS, driver, runtime version, model revision and digest, flags, and measured results.', 'A manifest lets a reviewer rerun the same model on the same settings a month later.'],
      ['Evidence record', 'The manifest plus the exact input, output, test results, and failures from one run.', 'Save the prompt, the diff the harness produced, and the passing test output together.'],
      ['Tool call', 'A model-proposed action, such as reading a file or running a command, that the harness executes.', 'The model proposes “run node --test”; the harness runs it and returns the output.'],
      ['Approval mode', 'The harness setting that decides whether a person confirms each tool call before it runs.', 'Require approval for shell commands while letting file reads proceed automatically.'],
      ['Clean stop', 'Stopping processes and releasing memory while keeping named volumes and records intentionally.', 'Stop the server and Compose stack without the -v flag so chat history survives.']
    ])
  };

  course.modules.forEach(function (module) {
    var primer = primers[module.id];
    if (!primer) throw new Error('Missing term primer for module: ' + module.id);
    if (module.sections.some(function (section) { return section.id === 'primer'; })) return;
    module.sections.unshift({
      id: 'primer',
      title: primer.title,
      body: primer.body,
      callout: {
        type: 'definition',
        title: 'Reading rule for this module',
        body: 'Use the precise meaning in this table. Similar-sounding terms are separated deliberately; later sections build on these definitions.'
      },
      table: {
        headers: ['Term', 'Meaning', 'Concrete example'],
        rows: primer.terms
      }
    });
  });
  /* phase5 primer terms agents:tool-call-format */
  (function () {
    var target = course.modules.find(function (m) { return m.id === "agents"; });
    var table = target && target.sections[0] && target.sections[0].table;
    if (!table || !Array.isArray(table.rows)) throw new Error('Primer table missing for agents');
    [
      ["Tool call ID","An identifier the runtime assigns to one proposed tool invocation, later echoed back so its result can be matched to the right proposal.","id: \"call_a1\" on the model's proposal, then tool_call_id: \"call_a1\" on the harness's reply."],
      ["Arguments string","A tool call's parameters, encoded by the model as a JSON string rather than a nested object, so the harness must parse it before use.","\"arguments\":\"{\\\"path\\\":\\\"config.json\\\"}\" needs JSON.parse (or equivalent) before the path field can be read."],
      ["tool_choice","A request field that controls whether, and which, tools the model may call: auto, none, required, or one named function.","tool_choice: { \"type\": \"function\", \"function\": { \"name\": \"read_file\" } } forces that one call."],
      ["Parameters schema","The JSON Schema nested inside a tool definition that states each argument's type and which arguments are required.","parameters: {\"type\":\"object\",\"properties\":{\"path\":{\"type\":\"string\"}},\"required\":[\"path\"]} rejects a call missing path or giving it a number."]
    ].forEach(function (row) { if (!table.rows.some(function (r) { return r[0] === row[0]; })) table.rows.push(row); });
    /* phase5 primer terms artifacts-drivers-troubleshooting:model-licensing */
  (function () {
    var target = course.modules.find(function (m) { return m.id === "artifacts-drivers-troubleshooting"; });
    var table = target && target.sections[0] && target.sections[0].table;
    if (!table || !Array.isArray(table.rows)) throw new Error('Primer table missing for artifacts-drivers-troubleshooting');
    [
      ["Model license","The legal terms a publisher attaches to a model's weights, covering use, modification, and redistribution; distinct from any informal open-source label.","A repository's model card can declare license: apache-2.0 while a sibling checkpoint declares license: qwen-research."],
      ["Permissive license","A license imposing few or no conditions on commercial use or redistribution, such as Apache-2.0 or MIT.","Apache-2.0 lets a derivative work carry a different, more restrictive license than the original."],
      ["Community license (Llama family)","A named-brand license that allows commercial use and redistribution but adds naming, attribution, and scale conditions.","Llama 3.1's community license requires a separate license from the publisher above 700 million monthly active users."],
      ["Research-only license","A license restricting use to non-commercial research or evaluation, requiring a separate agreement for commercial use.","The Qwen Research license defines non-commercial as research or evaluation purposes only."],
      ["Acceptable Use Policy (AUP)","A separate publisher document, incorporated into a license by reference, that restricts specific uses regardless of the license's other terms.","The Llama community license incorporates its Acceptable Use Policy by reference alongside the license text itself."]
    ].forEach(function (row) { if (!table.rows.some(function (r) { return r[0] === row[0]; })) table.rows.push(row); });
    /* phase5 primer terms context-memory:long-context-techniques */
  (function () {
    var target = course.modules.find(function (m) { return m.id === "context-memory"; });
    var table = target && target.sections[0] && target.sections[0].table;
    if (!table || !Array.isArray(table.rows)) throw new Error('Primer table missing for context-memory');
    [
      ["NTK-aware scaling","A RoPE context-extension technique that raises the rotation base so low-frequency (long-range) dimensions stretch more than high-frequency (short-range) ones.","Raising base from 10,000 to 40,000 lets position 16,384 reach the same rotation angle position 4,096 reached at the old base."],
      ["YaRN","A RoPE context-extension technique that scales each frequency dimension individually along a ramp and adds a small attention-temperature correction.","High-frequency pairs are left nearly untouched while low-frequency pairs are compressed, usually holding up better than a uniform NTK stretch."],
      ["Attention sink","A small fixed set of the earliest tokens kept in the KV cache, un-evicted, alongside a sliding recent window, to keep long streaming generation numerically stable.","Keeping 4 sink tokens plus the most recent 2,000 tokens avoids the perplexity spike caused by evicting every early token."],
      ["RoPE base","The large constant in the RoPE rotation formula that sets how quickly each frequency dimension's angle grows with position.","A base of 10,000 is common at training time; scaling techniques change this constant to extend the configured window."]
    ].forEach(function (row) { if (!table.rows.some(function (r) { return r[0] === row[0]; })) table.rows.push(row); });
    /* phase5 primer terms evaluation-regressions:eval-tooling */
  (function () {
    var target = course.modules.find(function (m) { return m.id === "evaluation-regressions"; });
    var table = target && target.sections[0] && target.sections[0].table;
    if (!table || !Array.isArray(table.rows)) throw new Error('Primer table missing for evaluation-regressions');
    [
      ["Evaluation tool / harness","Software that runs a golden-case suite against a model or endpoint and reports pass/fail or scored results automatically.","promptfoo, lm-evaluation-harness, and Inspect each run a declared set of cases and produce a results file."],
      ["Assertion (promptfoo)","A single pass/fail check attached to one test case, such as a substring match, a JSON-validity check, or a model-graded rubric.","A case can carry both a contains assertion and an llm-rubric assertion at once."],
      ["Rubric-graded assertion","An assertion that uses a model to judge output against written grading instructions instead of exact-match logic.","llm-rubric grades whether an answer states a reason without inventing detail, a judgment plain string matching cannot make."],
      ["Task (lm-evaluation-harness)","A YAML configuration mapping a benchmark's documents to a prompt template and an expected target, plus a metric.","doc_to_text builds the prompt; doc_to_target names the expected answer; a metric scores the pair."],
      ["Pass-rate threshold","A predeclared minimum fraction of passing cases below which a run is treated as a failure.","Setting PROMPTFOO_PASS_RATE_THRESHOLD to 90 before running turns the regression gate into an automatic exit code."]
    ].forEach(function (row) { if (!table.rows.some(function (r) { return r[0] === row[0]; })) table.rows.push(row); });
    /* phase5 primer terms hardware-lanes:on-device-and-second-family */
  (function () {
    var target = course.modules.find(function (m) { return m.id === "hardware-lanes"; });
    var table = target && target.sections[0] && target.sections[0].table;
    if (!table || !Array.isArray(table.rows)) throw new Error('Primer table missing for hardware-lanes');
    [
      ["Thermal throttling","A processor's automatic slowdown once it crosses a safe temperature threshold, protecting the hardware at the cost of speed.","A phone's decode speed falls from about 15 tokens/s to about 6 tokens/s after a minute of continuous generation as the device warms."],
      ["Termux","A terminal-emulator app that gives an Android device a Linux-like command line so command-line programs, including a compiled llama.cpp binary, can run there.","Installing build tools with pkg install clang cmake git inside Termux before compiling llama.cpp for the phone."],
      ["MLX","Apple's own array and machine-learning framework built for Apple silicon, usable for on-device inference on iOS and macOS.","An iOS app that runs a converted model through MLX instead of a raw GGUF file."],
      ["Core ML","Apple's on-device model format and runtime integrated with iOS and macOS.","A packaged iOS app bundling a Core ML-converted model instead of loading a GGUF file directly."],
      ["Vendor NPU runtime","A device maker's own software development kit or bundled runtime that lets a supported model execute on that device's specific neural processing unit (NPU).","A laptop manufacturer's NPU SDK accelerating a supported small model while an unsupported operator falls back to the CPU."]
    ].forEach(function (row) { if (!table.rows.some(function (r) { return r[0] === row[0]; })) table.rows.push(row); });
    /* phase5 primer terms learning-loss-gradients-adaptation:lora-lab */
  (function () {
    var target = course.modules.find(function (m) { return m.id === "learning-loss-gradients-adaptation"; });
    var table = target && target.sections[0] && target.sections[0].table;
    if (!table || !Array.isArray(table.rows)) throw new Error('Primer table missing for learning-loss-gradients-adaptation');
    [
      ["JSONL","JSON Lines: a text file holding one complete JSON object per line, with no commas or brackets joining the lines.","A 40-line study-log.jsonl file where each line is one prompt and completion pair."],
      ["Target modules","The named weight matrices inside each layer that an adapter is attached to; every other weight stays frozen.","target_modules=['q_proj', 'v_proj'] adapts two attention projections per layer."],
      ["Adapter file","The small saved artifact holding only the learned low-rank matrices, loaded beside the unchanged base weights at serving time.","A rank-8 adapter for a 0.5B model is about 2 MiB, against roughly 1 GB for the base."],
      ["Held-out prompt","An example deliberately kept out of training so the same input can be compared before and after adaptation.","Four study-log records in held-out.jsonl that the trainer never reads."],
      ["Merge","Folding an adapter's update into a copy of the base weights so the served model needs no adapter file.","Applying W' = W + (alpha/r) times B times A and saving the result to a new directory."]
    ].forEach(function (row) { if (!table.rows.some(function (r) { return r[0] === row[0]; })) table.rows.push(row); });
    /* phase5 primer terms operations:observability-stack+cost-model-lab */
  (function () {
    var target = course.modules.find(function (m) { return m.id === "operations"; });
    var table = target && target.sections[0] && target.sections[0].table;
    if (!table || !Array.isArray(table.rows)) throw new Error('Primer table missing for operations');
    [
      ["Metrics endpoint","An HTTP path, conventionally /metrics, that returns the current counters, gauges, and histograms in a plain-text scrape format.","A monitoring system polls /metrics every 15 seconds and reads inference_oom_total 2."],
      ["Histogram (metrics)","A metric shape that counts observations into cumulative buckets by an upper bound, used to compute percentiles later.","inference_ttft_seconds_bucket{le=\"0.5\"} 940 means 940 of the recorded requests had a time-to-first-token of 0.5 seconds or less."],
      ["Span","A named unit of work with a start time, an end time, and key-value attributes, used to build a trace.","A decode span carries request_id and tokens_per_second but never the prompt text."],
      ["Cardinality explosion","A sharp increase in the number of distinct time series a metric produces, caused by a label with many possible values.","Adding a user_id label to one metric can turn it into fifty thousand separate time series."],
      ["Amortized capital cost","A one-time purchase price divided evenly across the months of its assumed useful life.","A 2,400 USD box amortized over 36 months costs 66.67 USD per month in capital alone."],
      ["Break-even volume","The monthly token count at which a fixed local cost equals what the same volume would have cost at a hosted per-token price.","At 108.72 USD fixed cost and 6.60 USD per million hosted, break-even is about 16.5 million tokens a month."]
    ].forEach(function (row) { if (!table.rows.some(function (r) { return r[0] === row[0]; })) table.rows.push(row); });
    /* phase5 primer terms rag-ingestion-grounded-answer:vector-store-choice */
  (function () {
    var target = course.modules.find(function (m) { return m.id === "rag-ingestion-grounded-answer"; });
    var table = target && target.sections[0] && target.sections[0].table;
    if (!table || !Array.isArray(table.rows)) throw new Error('Primer table missing for rag-ingestion-grounded-answer');
    [
      ["Vector store","The database that holds chunk vectors with their metadata and answers nearest-neighbour queries over them.","Keep 8,000 chunk vectors in one SQLite file and return the three closest to a query."],
      ["Flat (exhaustive) index","An index that compares the query with every stored vector, so it always returns the true nearest neighbours at the cost of one full pass.","Scanning all 50,000 vectors reads about 73 MiB per query and never misses a match."],
      ["Approximate nearest neighbour (ANN)","A search that trades exactness for speed: it returns vectors that are usually, but not always, the true closest ones.","An approximate search that finds 9 of the 10 true neighbours has Recall@10 of 0.90."],
      ["HNSW","Hierarchical Navigable Small World: an approximate index built as a layered graph of links between similar vectors, walked from a coarse layer down to a fine one.","Raising the search-effort setting ef_search recovers recall and costs latency."],
      ["IVF","Inverted file: an approximate index that clusters vectors into lists and scans only the few lists nearest the query.","Probing 16 of 1,024 lists touches roughly 1.6% of the stored vectors."],
      ["Tenant / multi-tenancy","One customer, team, or workspace whose records must not mix with another's / serving several of them from one deployment.","Filter every query by a tenant field so one team never retrieves another team's handbook."]
    ].forEach(function (row) { if (!table.rows.some(function (r) { return r[0] === row[0]; })) table.rows.push(row); });
    /* phase5 primer terms sampling:structured-output */
  (function () {
    var target = course.modules.find(function (m) { return m.id === "sampling"; });
    var table = target && target.sections[0] && target.sections[0].table;
    if (!table || !Array.isArray(table.rows)) throw new Error('Primer table missing for sampling');
    [
      ["Structured output","Generation constrained to match a predefined format, most often JSON, instead of free-form prose.","A ticket-classifier response that must always look like {\"status\": \"ok\"}."],
      ["JSON Schema","A JSON document that declares the required fields, types, and allowed values another piece of JSON must have.","{\"type\":\"object\",\"required\":[\"status\"],\"properties\":{\"status\":{\"enum\":[\"ok\",\"error\"]}}} rejects any document missing status or giving it a number."],
      ["GBNF grammar","llama.cpp's Backus-Naur-form-like rule file that lists which token sequences are legal at each position in the output.","root ::= \"{\" ws \"\\\"status\\\"\" ws \":\" ws string ws \"}\" only allows an output shaped like a status object."],
      ["Guided decoding","vLLM's name for constraining generation to a schema, grammar, choice list, or regex by compiling it into token-level constraints.","A response_format with type json_schema restricts every sampling draw to tokens that keep the output valid JSON."]
    ].forEach(function (row) { if (!table.rows.some(function (r) { return r[0] === row[0]; })) table.rows.push(row); });
  }());
}());
}());
}());
}());
}());
}());
}());
}());
}());
