(function () {
  'use strict';

  var course = window.LOCAL_AI_COURSE;
  if (!course || !Array.isArray(course.modules)) throw new Error('Load all curriculum data before course-data-primers.js');

  var primers = {
    'mental-model': {
      title: 'The words behind one generated token',
      body: '<p><strong>AI</strong> means artificial intelligence, the broad field of building systems that perform tasks associated with perception, prediction, language, or decision-making. An <strong>LLM</strong> is a large language model: a model with many learned parameters trained to predict and transform language tokens. <strong>Training</strong> means showing the model a very large amount of text and repeatedly nudging its stored numbers (its weights) so that its guesses about the next piece of text improve; module 29 shows the arithmetic. A model does not read a sentence directly. A <strong>prompt</strong> is the complete input assembled by the application, including instructions and conversation history. A <strong>tokenizer</strong> converts that text into <strong>tokens</strong>: integer IDs for text pieces. The model turns those IDs into vectors (lists of numbers), runs them through its <strong>layers</strong> (a layer is one stage that rewrites every position’s list of numbers; a model stacks dozens of them, and module 3 shows one), and produces <strong>logits</strong>—one raw score for every possible next token.</p><p>The <strong>context window</strong> is the maximum number of model-visible token positions available to one request. Instructions, the user message, earlier conversation, retrieved documents, tool results, and the answer being generated all consume that shared space. It is temporary working input, not permanent memory. Information statistically encoded in learned weights is called <strong>parametric knowledge</strong> or parametric memory; it may be incomplete, stale, or reproduced inaccurately.</p><p><strong>Prefill</strong> is the first inference phase (inference means running an already-trained model to produce output). It processes the prompt tokens, usually many at once, and stores attention keys and values for every processed position in the <strong>KV cache</strong>. A key is a learned lookup-like vector describing how a position can be matched; a value is the information vector retrieved when it matches. Module 5 derives them precisely. Prefill largely determines time-to-first-token, the wait before the first answer token appears. <strong>Decode</strong> begins after prefill: the system chooses one next token, feeds that new token through the model, appends its keys and values to the cache, and repeats one token at a time. If a 500-token prompt produces a 100-token answer, the request has one 500-token prefill (which also produces the first answer token) followed by about 99 decode steps. <strong>Temperature</strong> is a sampling setting that changes how concentrated the next-token probabilities are; lower settings favor the highest-scoring candidates more strongly, while higher settings spread chance across more alternatives. Module 8 works through the numbers.</p>',
      terms: [
        ['AI', 'Artificial intelligence: the broad field of systems performing learned or programmed cognitive tasks.', 'Language generation is one AI workload among vision, speech, planning, and others.'],
        ['LLM', 'Large language model: a many-parameter model trained primarily over language-token sequences.', 'A 7-billion-parameter decoder model (the kind that writes text one token at a time) used for local chat.'],
        ['Local model', 'Model weights executed on hardware you control rather than only through a hosted service.', 'A GGUF file (a single-file model container; module 9 explains it) loaded by a runtime on a laptop.'],
        ['Runtime', 'Software that loads model files, executes tensor operations, manages memory, and returns generated tokens.', 'A local process using CPU (the general-purpose processor) or GPU (graphics processing unit, a chip built for many parallel calculations) kernels (small low-level routines that each do one calculation) to run the model.'],
        ['Weights / parameters', 'Learned numerical values that define the model’s transformations. They are not the current conversation.', 'A 7B model has roughly seven billion learned parameters.'],
        ['Tensor', 'A multidimensional array of numbers used to hold model weights and intermediate values.', 'One layer’s projection weights arranged as rows and columns; Module 2 develops the math.'],
        ['Prompt', 'The full model-visible input, not just the latest sentence typed by the user.', 'System instructions + chat history + the latest question.'],
        ['Token / token ID', 'A text piece and the integer that names it in the tokenizer vocabulary.', '“unbelievable” might be one token or several pieces.'],
        ['Context window', 'The maximum model-visible token sequence for one request, including input and reserved output.', 'An 8,192-token window might hold 6,000 input tokens and leave about 2,192 positions for the answer.'],
        ['Parametric knowledge', 'Statistical patterns encoded in learned weights, not a searchable record of exact source documents.', 'A model may reproduce a common fact without the original page in its prompt, but it can still be stale or wrong.'],
        ['Forward pass', 'One execution of the model’s layers for supplied token positions.', 'Embeddings enter layer 1; final-layer activations (the numbers the last layer passes on) become logits.'],
        ['Prefill', 'The prompt-processing phase that creates the initial KV cache.', 'Processing all 500 prompt tokens before the first answer token.'],
        ['Decode', 'The repeated next-token phase, normally one new position per sequence per step.', 'Generate token 501, update cache, then generate token 502.'],
        ['Logits', 'Unnormalized next-token scores; larger is preferred before sampling rules are applied.', 'A score for every entry in a 128k-token vocabulary.'],
        ['Sampling', 'Selecting an actual next token from logits after applying probability and filtering rules.', 'Choose greedily or draw stochastically; Module 8 derives the controls.'],
        ['Temperature', 'A sampling control that changes how concentrated next-token probabilities are; it is not physical heat and does not add knowledge.', 'At a low value, the highest-scoring token dominates. At a higher value, lower-scoring alternatives receive more chance.'],
        ['Quantization / bit / byte', 'Representing numbers with fewer levels / one binary digit / a group of eight bits.', 'A nominal 4-bit weight uses half a byte before scale metadata.'],
        ['KB, MB, GB / KiB, MiB, GiB', 'Decimal byte units based on powers of 1000 / binary byte units based on powers of 1024.', '1 GiB is 1,073,741,824 bytes; 1 GB is 1,000,000,000 bytes.'],
        ['RAM / VRAM', 'System random-access memory / video memory attached to an accelerator (usually a GPU) used for weights and runtime state.', 'A model may fit in 16 GB RAM but not 8 GB VRAM.'],
        ['KV cache', 'Stored attention key and value vectors for earlier positions, kept per layer so they are not recomputed during decode.', 'The cache grows as the conversation and answer gain tokens.'],
        ['Training', 'Showing a model a very large amount of text and repeatedly adjusting its weights so its next-piece guesses improve. It happens before you use the model; asking it a question does not train it.', 'Show the start of a sentence, compare the guess with the real next word, nudge the weights, and repeat billions of times; module 29 shows the arithmetic.'],
        ['Layer / transformer', 'A layer is one repeated stage of the network that rewrites every position’s list of numbers. A transformer is the layer design almost every current language model uses (module 3).', 'A typical 7B model stacks about 30 layers; each token’s list of numbers passes through all of them in order.'],
        ['Embedding / hidden state', 'An embedding is the starting list of numbers a token ID is turned into by a table lookup (module 4). A hidden state is a position’s list of numbers as it moves through the layers.', 'Token ID 17 becomes a list of about 4,000 numbers; after layer 1 that list has changed.'],
        ['Vocabulary', 'The fixed list of every token the tokenizer knows, each with its own ID.', 'A vocabulary of tens of thousands to over a hundred thousand entries, where ID 17 might be the piece “2”.'],
        ['Chat template', 'The fixed wrapper of text that marks who is speaking (system, user, assistant) before the text is turned into tokens. Module 4 shows a real one.', 'The line “user: 2 + 2 =” followed by a marker saying it is now the assistant’s turn to write.'],
        ['API', 'Application programming interface: a defined way for one program to ask another for work.', 'A request saying “model: local-7b, temperature: 0, prompt: 2 + 2 =” sent to a runtime; modules 11 and 12 cover this.'],
        ['Greedy selection', 'Always taking the single highest-scoring token instead of a weighted random draw.', 'Scores 8.2, 5.1, and 4.9: greedy selection returns the 8.2 token every time.'],
        ['Chatbot / hosted service', 'A chatbot is an application built around a model: a chat window that keeps your history, wraps it in the chat template, and shows the reply. A hosted service runs the model on the provider’s computers and sends your text over the internet.', 'A website or phone app where you type and read replies is usually a chatbot on a hosted model; a model on your own laptop is local.'],
        ['Hallucination / confabulation', 'A fluent statement that is false or has no source, produced because the model picks a likely next token and nothing checks it against a record.', 'Asked for a book on volcanoes, a model may invent a believable title and author that do not exist.'],
        ['Bias', 'A systematic skew in a model’s output inherited from the text it learned from.', 'A model that saw far more English than another language usually answers better in English.'],
        ['Sycophancy', 'A model’s tendency to agree with or flatter the person it is talking to, even when they are wrong.', 'You write “7 × 8 = 54, right?” and it replies “Yes”; the agreement reflects your wording, not arithmetic (7 × 8 is 56).'],
        ['Content filter / safety layer', 'Extra software around a model that blocks or reshapes some requests or answers. Hosted providers usually add one; a downloaded model has none unless you add it.', 'A hosted chatbot may refuse an unsafe request; the same raw model run locally may simply answer.']
      ]
    },
    tensors: {
      title: 'Numbers, shapes, and numeric formats',
      body: '<p>A <strong>scalar</strong> is one number, a <strong>vector</strong> is a one-dimensional list, a <strong>matrix</strong> is a two-dimensional array, and a <strong>tensor</strong> is the general term for an array with any number of dimensions. A tensor’s <strong>shape</strong> records the length of each dimension. Its <strong>dtype</strong> records how each number is encoded. Shape decides whether operations are mathematically compatible; dtype changes memory use, numerical range, precision, and the hardware calculation routines called <strong>kernels</strong>.</p><p>A floating-point number works like scientific notation written in base two—binary, which uses only the digits 0 and 1. A sign says positive or negative, an exponent scales the number by a power of two, and a significand holds the important binary digits. The significand is often informally called the <strong>mantissa</strong>. More significand precision creates smaller gaps between nearby representable numbers; more exponent bits allow numbers closer to zero and numbers much farther from zero.</p><p>A multiply-accumulate multiplies two numbers and adds the product to a running sum. Neural inference performs enormous numbers of these operations, but speed also depends on moving tensor bytes through memory. This is why a count of floating-point operations, called FLOPs, does not by itself predict local-model performance.</p>',
      terms: [
        ['Scalar', 'One numerical value.', 'A sampling temperature of 0.8.'],
        ['Vector', 'An ordered one-dimensional array of values.', 'One token represented by 4096 hidden features.'],
        ['Matrix', 'A two-dimensional array with rows and columns.', 'A 4096 × 4096 projection weight.'],
        ['Tensor', 'The general n-dimensional array used to hold weights, activations, and batches.', 'Batch (a group of sequences processed together) × tokens × hidden-width activations.'],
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
      body: '<p>A <strong>tokenizer</strong> is a deterministic text-to-ID algorithm paired with a fixed <strong>vocabulary</strong>. A token can be a word, part of a word, whitespace, punctuation, or a byte-like fallback (a raw byte used when no piece matches); it is not the same as a character. An <strong>embedding</strong> lookup converts each token ID into the starting hidden vector consumed by the first transformer layer.</p><p>Because attention itself has no built-in notion of order, the model needs position information. <strong>RoPE</strong>—rotary position embedding—rotates pairs of query and key features by position-dependent angles. This lets attention scores express relative offsets such as “three tokens earlier.”</p>',
      terms: [
        ['Tokenizer', 'The exact algorithm that splits/encodes text and maps pieces to integer IDs.', 'The model and runtime must use the tokenizer shipped for those weights.'],
        ['Vocabulary', 'The finite table of token IDs the model can consume and predict.', 'A vocabulary might contain 32k or 128k entries.'],
        ['Special token', 'A reserved token representing structure rather than ordinary text.', 'Beginning-of-sequence, end-of-turn, or tool-call markers.'],
        ['Chat template', 'Rules that serialize roles and messages into the model’s expected token sequence.', 'Convert system/user/assistant messages into learned role markers.'],
        ['ChatML', 'A common chat-template style that wraps each message in a start marker and an end marker.', 'A user turn looks like <|im_start|>user, then the text, then <|im_end|>; this section shows the whole thing.'],
        ['Byte-pair encoding (BPE)', 'A method that builds a subword vocabulary by repeatedly merging the most frequent pair of neighbouring pieces in the training text.', 'Merging e+s and then es+t makes the piece “est”, so the unseen word “lowest” splits into “low” and “est”.'],
        ['Embedding', 'A learned vector associated with a token or other input item.', 'Token ID 42 selects row 42 of the embedding matrix.'],
        ['Position encoding', 'Information that lets the model distinguish order and distance.', '“dog bites person” must differ from “person bites dog.”'],
        ['RoPE', 'Rotary position embedding: position-dependent rotations applied to attention queries and keys.', 'Matching rotations make their dot product depend on relative position.'],
        ['Query / key', 'Attention vectors used to ask what is relevant and to advertise what a position matches.', 'RoPE rotates both before their similarity score; Module 5 derives them fully.'],
        ['Context position', 'The zero-based or one-based location of a token in the current sequence.', 'Template tokens occupy positions too.']
      ]
    },
    attention: {
      title: 'Queries, keys, values, heads, and masks',
      body: '<p>Attention creates three vectors from every hidden state: a <strong>query</strong> describing what the current position seeks, a <strong>key</strong> describing what an earlier position offers for matching, and a <strong>value</strong> containing information to retrieve. A query–key dot product (multiply the matching numbers of two lists, then add them: [1, 2]·[2, 1] = 1×2 + 2×1 = 4) becomes a compatibility score. <strong>Softmax</strong> converts the allowed scores into nonnegative weights that sum to one, and those weights form a weighted sum of value vectors.</p><p>A <strong>head</strong> is one independent query/key/value subspace. Multiple query heads can learn different relationships. A <strong>causal mask</strong> blocks future positions so next-token generation cannot read the answer ahead of time.</p>',
      terms: [
        ['Q / query', 'A projected vector representing what the current position is looking for.', 'The current token asks which earlier positions are relevant.'],
        ['K / key', 'A projected vector used to match a position against a query.', 'A key with a large query dot product receives more attention.'],
        ['V / value', 'A projected vector whose information is mixed into the output.', 'Attention weights select how much of each value to copy.'],
        ['Dot product', 'Pairwise multiply then sum; a similarity-like score between equal-length vectors.', 'Q · K produces one attention score.'],
        ['Softmax', 'A function that turns arbitrary scores into positive weights summing to one.', 'Scores [1,0] become approximately [0.731,0.269].'],
        ['Attention head', 'One Q/K/V projection group operating on a smaller slice of the features (a subspace).', '32 query heads can attend in 32 learned ways.'],
        ['Hidden state', 'A token position’s list of numbers as it enters or leaves a layer.', 'A 4,096-number list for each of the T tokens, stacked into a T×4,096 table called X in this module.'],
        ['Output projection (W_O)', 'The learned matrix that mixes the side-by-side head results back into one list of the original width.', 'Thirty-two head results of 128 numbers each are laid end to end into 4,096 numbers, then multiplied by W_O.'],
        ['Concatenate', 'Place several lists or tables side by side to make one wider one.', 'Joining 32 head outputs of width 128 gives width 4,096.'],
        ['Causal mask', 'A rule assigning impossible scores to future positions.', 'Token 10 may attend to positions 0–10, not 11 onward.'],
        ['MHA / GQA / MQA', 'Multi-head, grouped-query, and multi-query attention; they differ in how many K/V heads are stored and shared.', 'GQA might pair 32 query heads with 8 shared K/V heads.']
      ]
    },
    lifecycle: {
      title: 'The clocks inside an inference request',
      body: '<p><strong>Loading</strong> brings weights into addressable CPU or accelerator memory and prepares runtime structures. <strong>Warmup</strong> performs representative work before measurement so page faults, kernel compilation, allocator setup, and the chip speeding up from idle (clock ramping) do not masquerade as steady-state performance. A request then has <strong>prefill</strong> and <strong>decode</strong>, which use the same model but have different workload shapes.</p><p><strong>Time to first token</strong> includes queueing and prompt processing before the first streamed token. <strong>Inter-token latency</strong> measures gaps during decode. Keeping these clocks separate is essential: a system can prefill long prompts quickly yet decode slowly, or the reverse.</p>',
      terms: [
        ['Cold start', 'Startup from a process/model-not-loaded state.', 'Includes reading weights and initializing a backend.'],
        ['Warmup', 'Unreported practice work used to reach a representative steady state, including page loading and kernel preparation.', 'Run the same shape several times before benchmarking.'],
        ['Prefill', 'Parallelizable prompt ingestion that populates KV state.', 'A 4k-token document is processed before answer generation.'],
        ['Decode', 'Autoregressive generation (each new token is produced from the tokens before it), adding one new token position per sequence each step.', 'A 200-token answer needs about 200 decode iterations.'],
        ['TTFT', 'Time to first token: request arrival to first generated token.', 'Queue + prefill + scheduler delay.'],
        ['ITL', 'Inter-token latency: time between successive streamed output tokens.', '50 ms ITL is about 20 tokens/s for one stream.'],
        ['Batching', 'Executing work for multiple tokens or sequences together.', 'Continuous batching inserts new requests while others decode.'],
        ['Memory mapping / page fault', 'Expose file bytes through virtual memory / event that loads a needed memory page on first access.', 'A mapped model starts quickly but first layer access may fault pages from storage.'],
        ['Execution graph', 'Runtime representation of tensor operations and their dependencies.', 'Embedding → repeated layers → output projection.'],
        ['Buffer / allocator', 'Temporary memory region / component that reserves and reuses memory regions.', 'Scratch space for attention and matrix kernels.'],
        ['Steady state', 'Behavior after one-time initialization effects have settled.', 'The median of warmed repeated requests.'],
        ['Scheduler', 'The part of a server that decides which waiting request or piece of work runs next.', 'It may run one decode step for every active answer, then a slice of a newly arrived prompt.'],
        ['Chunked prefill', 'Cutting a long prompt into slices so each step mixes a slice of prompt work with decode steps.', 'A 4,000-token prompt processed as eight 500-token slices lets other streams keep producing tokens between slices.'],
        ['NVMe / SATA / PCIe', 'NVMe is a solid-state drive that talks to the computer over PCIe (PCIe, peripheral component interconnect express, is the fast connection graphics cards also use). SATA is the older, slower drive connector.', 'An NVMe drive may read several GB/s; a SATA drive about 0.5 GB/s, which is why the same model file loads faster from one than the other.']
      ]
    },
    kv: {
      title: 'What the KV cache stores and why it grows',
      body: '<p>The attention <strong>keys</strong> and <strong>values</strong> calculated for an earlier token do not change during ordinary autoregressive generation. The runtime therefore retains them in a <strong>KV cache</strong> instead of recomputing the whole prefix for every new token. It stores K and V for every cached token, every transformer layer, every KV head, and every sequence. It does not store queries: the query of position t is used once, to score position t against everything before it, and is then discarded, while the key and value of position t are needed again by every later position, so those two are kept.</p><p><strong>Context length</strong> counts cached model-visible token positions. <strong>Concurrency</strong> counts active sequences. Both multiply cache demand. Paged attention divides cache storage into fixed-size blocks so requests can grow, finish, and release memory without each needing one perfectly contiguous allocation.</p>',
      terms: [
        ['KV cache', 'Runtime memory containing prior attention key and value vectors.', 'Reuse the prompt’s K/V while generating the answer.'],
        ['Context length', 'Number of token positions available/occupied in one sequence.', '8,192 positions include instructions, history, tools, evidence, and output.'],
        ['Query (not cached)', 'The attention vector that asks what is relevant; it is used once for its own position and then discarded.', 'Token 50’s query scores tokens 1 to 50 once; token 51 brings its own new query.'],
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
        ['Stop token / string', 'A model-token or decoded-text condition that ends generation.', 'End-of-turn token versus the byte string “</answer>”.']
      ]
    },
    quantization: {
      title: 'Compression vocabulary before choosing a format',
      body: '<p><strong>Quantization</strong> represents model numbers with fewer bits or a restricted numeric grid. Weight-only quantization compresses persistent weights while activations may remain FP16/BF16. A <strong>scale</strong> maps between the compact integer grid and approximate real values. A <strong>group</strong> is a subset of values sharing quantization metadata; smaller groups usually reduce error but increase metadata.</p><p>A quantization <strong>method</strong> describes how compressed values are chosen. A <strong>container format</strong> describes how tensors and metadata are stored. A runtime still needs compatible kernels to execute that representation efficiently.</p>',
      terms: [
        ['Quantization', 'Mapping higher-precision values onto fewer representable levels.', 'Approximate FP16 weights with packed 4-bit codes plus scales.'],
        ['Bit width', 'Number of storage bits per quantized code, before metadata overhead.', '4-bit codes offer 16 raw levels per scale group.'],
        ['Scale / zero-point', 'Metadata converting between integer codes and real-value approximations.', 'x̂ = scale × (q − zero-point), where q is the stored integer code and x̂ (“x hat”) is the approximate real value.'],
        ['Quantization group', 'A block of weights sharing a scale and related metadata.', 'Groups of 32 or 128 weights.'],
        ['Calibration', 'Representative data used to choose or evaluate quantization behavior.', 'AWQ observes activation patterns to protect important channels (individual rows or columns of numbers in a weight matrix).'],
        ['PTQ', 'Post-training quantization: compress an already trained model.', 'GPTQ and AWQ are PTQ method families.'],
        ['GPTQ / AWQ', 'A post-training weight-quantization family / activation-aware weight quantization.', 'Both use calibration-informed choices but different algorithms and kernel ecosystems.'],
        ['GGUF / EXL2', 'GGUF is a self-describing container file used by llama.cpp-family runtimes (llama.cpp is an open-source program that loads GGUF files and runs the model; the file’s quantization types, such as Q4_K_M, are named inside it). EXL2 is a mixed-bit quantization scheme plus the file format it produces for the exllamav2 runtime.', 'GGUF stores many quantization types in one container kind; EXL2 names both the scheme and its files. Ask separately what is stored and how the values were chosen.'],
        ['Effective bits per weight', 'The real average storage per weight once scales and the few higher-precision tensors are counted; file size ≈ parameters × effective bits ÷ 8.', 'A “4-bit” Q4_K_M file averages about 4.85 effective bits, so 7.62 billion weights take about 4.6 GB, not the 3.8 GB that exactly 4 bits would give (7.62 billion × 4 ÷ 8 = 3.81 GB).'],
        ['Q4_K_M / Q8_0 / F16', 'GGUF quantization type names: Q plus the main bit width; K for blocks that each carry their own scales; M for a medium mix of precisions (S small, L large); F16 for unquantized 16-bit floating point.', 'Q8_0 stores 8-bit codes plus a scale per 32 weights, about 8.5 effective bits.'],
        ['Container / ecosystem format', 'A file layout plus tensor metadata conventions.', 'GGUF files; EXL2 files also follow their own layout.'],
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
        ['Ceiling / roofline / tok/s', 'A ceiling is the best speed one limit allows; a roofline estimate takes the smaller of the memory limit and the arithmetic limit; tok/s means tokens per second.', 'Decode ceiling = bandwidth ÷ file size: 70 GB/s ÷ 4.68 GB ≈ 15 tok/s.'],
        ['FLOPS / TFLOPS', 'Floating-point operations per second / trillions of those operations per second.', 'Peak TFLOPS may be irrelevant when memory is the bottleneck.'],
        ['SIMD', 'Single instruction, multiple data: one CPU instruction applied across several packed values.', 'A vectorized CPU kernel processes multiple tensor elements together.'],
        ['PCIe / NVLink', 'Peripheral Component Interconnect Express / NVIDIA’s high-bandwidth GPU interconnect.', 'Moves model loading and small per-token activations between CPU and GPU or between GPUs; in llama.cpp-style layer offload it is not where offloaded weights are re-sent each token, though some runtimes do stream weights over it.'],
        ['Offload / interconnect', 'Place some layers/state elsewhere, for example layers kept in system RAM and computed by the CPU; small activations move over PCIe, NVLink, or another fabric.', 'CPU offload can make a model fit but slows every decode step toward CPU speed.']
        ,['Layer / tensor / pipeline parallelism', 'Split whole layers / individual tensor operations / sequential layer stages across devices.', 'Tensor parallelism communicates within many matrix operations; layer splits communicate at boundaries.']
      ]
    },
    runtimes: {
      title: 'Files do not run themselves',
      body: '<p>A <strong>model artifact</strong> is a collection of learned tensors and metadata. A <strong>runtime</strong> or inference engine loads that artifact, chooses a hardware <strong>backend</strong>, allocates memory, schedules kernels, implements tokenization/sampling, and may expose an API. The file format and runtime are separate compatibility decisions.</p><p>A <strong>kernel</strong> is the low-level implementation of one operation for particular hardware and numeric formats. A model can parse successfully yet fail or run slowly because a backend lacks an optimized kernel for its architecture or quantization.</p><p>A <strong>container</strong> is an isolated operating-system process plus a packaged filesystem, commonly started from a Docker image. A <strong>web user interface</strong> is a browser-facing client, while a <strong>gateway</strong> applies shared routing and policy. These layers can be combined, but they are not synonyms for the runtime that performs model calculations.</p>',
      terms: [
        ['Model artifact', 'Versioned weight tensors plus configuration/tokenizer/template metadata.', 'A GGUF file or a safetensors checkpoint directory (safetensors is a data-only tensor file format).'],
        ['Runtime / inference engine', 'Software that turns an artifact and request into executed tensor operations and tokens.', 'llama.cpp, vLLM, MLX, or a Transformers/PyTorch stack.'],
        ['Backend', 'Hardware-specific execution layer selected by a runtime.', 'CPU, CUDA, ROCm, Metal, Vulkan, or WebGPU.'],
        ['CUDA / ROCm / Metal', 'NVIDIA’s GPU compute platform / AMD’s open GPU compute stack / Apple’s graphics-compute API.', 'A runtime must be built for the platform installed on the machine.'],
        ['Kernel', 'Compiled implementation of a tensor operation for a backend and data layout.', 'A fused quantized matrix multiplication.'],
        ['Memory mapping', 'Mapping a file into virtual memory so pages load on demand instead of copying the whole file first.', 'Fast startup can still incur later page faults (a pause while the operating system loads a not-yet-read part of the file).'],
        ['Server', 'A long-lived runtime process accepting requests from clients.', 'An HTTP process holding weights resident in VRAM.'],
        ['llama.cpp / Ollama', 'Portable low-level inference project / higher-level local model management and API experience.', 'Both can run supported local models but expose different control surfaces.'],
        ['vLLM / MLX', 'GPU-serving-oriented engine / Apple-silicon array and model framework.', 'Choose based on workload and hardware rather than name recognition.'],
        ['Docker image / container', 'Versioned packaged filesystem / one running isolated process created from that image.', 'Start an Open WebUI container from a pinned image.'],
        ['Docker Compose', 'A declarative file and command for running related containers, networks, volumes, and settings.', 'Describe separate Ollama and Open WebUI services in compose.yaml.'],
        ['Web UI / Open WebUI', 'Browser-facing user interface / one project that connects chat users to model providers.', 'The UI forwards a message to Ollama; it does not calculate the model output itself.'],
        ['Gateway / LiteLLM', 'Policy-routing layer / one gateway and client project supporting many model backends.', 'Authenticate and route an approved request to a local server.'],
        ["Pin / pinned version","To fix something (a runtime, a model file, a flag set) to one exact version so it cannot change unnoticed.","Record llama.cpp release, model hash, and flags next to every benchmark."],
        ["Context-length setting","The flag or variable that sets how many tokens a runtime reserves for one request; each runtime names it differently.","llama-server -c 8192, Ollama OLLAMA_CONTEXT_LENGTH=8192, vLLM --max-model-len 8192."],
        ["Continuous batching / paged KV","Letting requests join and leave a running batch at each step / storing the key/value cache in small blocks so memory is not wasted.","vLLM serves many users on one GPU by combining both."],
        ["Docker (what it is)","A program that starts and manages containers: packaged software run as an isolated process.","docker run starts one container from a pinned image."]
      ]
    },
    serving: {
      title: 'How a local model becomes a service',
      body: '<p>The runtimes module chose engines that load and run a model; this module turns a running engine into a service that other programs can call. An <strong>API</strong> is a defined program-to-program contract. For a local model it commonly uses HTTP requests carrying JSON and may stream events back before the answer is complete. “OpenAI-compatible” means imitating a familiar request/response shape; it does not guarantee identical tokenizer, tool-call, streaming, reasoning-control, or error semantics.</p><p>A <strong>gateway</strong> sits in front of one or more model servers to apply authentication, limits, routing, retries, and policy. A gateway can forward to a model server on your machine or, if you allow it, to a hosted service, and a request sent to a hosted service leaves the local machine. A gateway does not make incompatible models equivalent; routing needs explicit capability, cost, retention, and privacy rules. This module explains these ideas in words; the gateway labs module, after the hosting labs, runs a real gateway.</p><p>Serving also introduces several kinds of reused state. A response cache can reuse a completed answer, prompt caching can reuse computation for a repeated prefix, and the model runtime’s key/value cache reuses attention state during generation. A session is an application-owned grouping of turns. A provider may use the same word for routing stickiness, but an identifier alone does not give a stateless model omitted conversation history.</p>',
      terms: [
        ['API / endpoint', 'Application programming interface / one addressed operation within it.', 'POST /v1/chat/completions.'],
        ['HTTP / JSON', 'Hypertext Transfer Protocol / JavaScript Object Notation: a request protocol and a structured text data format.', 'Send messages as a JSON object over loopback HTTP.'],
        ['Authentication / authorization', 'Proving client identity / deciding what that identity is permitted to do.', 'An API key identifies a client; policy limits which models and tools it may call.'],
        ["API key / bearer token","A secret string that identifies a caller / a credential accepted from whoever holds it, sent in the header Authorization: Bearer followed by the key.","curl -H \"Authorization: Bearer $LOCAL_API_KEY\" …; a missing or wrong key gets 401."],
        ["Status codes 400, 401, 403, 404, 413, 500, 502, 504","Bad request / not authenticated / authenticated but not allowed / not found / body too large / server error / bad gateway / gateway timeout. Only 429, 503, 502, and 504 are normally worth retrying; a 500 may be retried once if the request is safe to repeat.","A 404 from a wrong model alias is fixed by correcting the alias, not by retrying."],
        ["Virtual key","A key issued and checked by a gateway, mapped to real backends, with its own budget, rate limit, and model allow-list; the backend’s own key never leaves the gateway.","Give the team key a daily token budget and revoke it without touching other keys."],
        ["Key rotation / revocation","Replacing a key with a new one on a schedule or after a leak / making a key stop working.","Add the new key to the key file, move the clients over, then delete the old line."],
        ["Environment variable","A named setting that a shell hands to every program it starts.","export LOCAL_API_KEY=… lets curl read $LOCAL_API_KEY without the key appearing in the command."],
        ["Reverse proxy / CORS","A program in front of a server that forwards only allowed requests / the browser rule that decides which web pages may read a server’s replies.","A proxy that forwards /v1 routes and blocks everything else; --cors-origins localhost."],
        ["Terminal / port","A text window where commands are typed / a numbered door on a machine on which one server listens.","curl to 127.0.0.1:8080 reaches the server listening on port 8080 of this machine. curl is a command-line program that sends one web request and prints the reply. Module 20 teaches how to open a terminal and read a command; until then, read the curl examples and do not run them."],
        ["Cache-prefix rule","A provider reuses cached work only when a request is identical from its first token, so stable text goes first and per-request values last.","A timestamp on the first line means the shared prefix is zero tokens and the cache never hits."],
        ['Streaming / SSE', 'Returning incremental events while generation is still running. Server-sent events (SSE) are small text messages, each a line starting “data:”, sent over one open HTTP response.', 'data: {"choices":[{"delta":{"content":"42"}}]} then a final data: [DONE].'],
        ['OpenAI-compatible', 'Following a widely used API shape closely enough for compatible clients.', 'Compatibility still requires checking tools, stops, usage, and errors.'],
        ['Gateway', 'A policy and routing layer between clients and backend model servers.', 'Authenticate once, then route private work to a local backend.'],
        ['Cache / cache key', 'Stored reusable data / the derived identifier used to decide which prior data may be reused.', 'Hash all relevant request fields and keep different tenants and policy versions separate.'],
        ['Exact response cache', 'Store that returns a completed response only for a matching request and unexpired policy scope.', 'The second identical synthetic request returns the same cached answer.'],
        ['Prompt caching', 'Provider or runtime reuse of computation for a repeated prompt prefix while a continuation can still be newly generated.', 'Reuse a long stable system-and-tools prefix on the next agent turn.'],
        ['Semantic cache', 'Store that may reuse an answer when embeddings say two requests have similar meaning.', 'Useful for a stable public FAQ, risky for changing facts, permissions, or agent turns.'],
        ['Reasoning effort / level', 'Model-specific request control asking a supported model to spend less or more internal work before its answer.', 'Compare low and high on the same test, then keep the cheaper level if both pass.'],
        ['Session / session management', 'Application-owned grouping of turns / creation, authorization, state selection, concurrency, expiry, reset, and deletion for that grouping.', 'Load only the approved history for sess_demo_7f2a, then expire it after the policy limit.'],
        ['Session ID / sticky routing', 'Opaque grouping identifier / temporary preference for sending related requests to the same provider or model endpoint.', 'A stable random ID improves cache affinity but does not recreate messages that were not sent.'],
        ['Tenant', 'One customer, team, or workspace sharing a service; its data, limits, and cache entries are kept separate from the others.', 'team-a and team-b use one gateway but never see each other’s cached answers.'],
        ['Status code 429 / 503 / Retry-After / backoff / jitter', 'HTTP status numbers meaning “too many requests” / “server cannot take work now”; a header giving seconds to wait; waiting 1 s, 2 s, 4 s, doubling each retry; a small random extra delay so clients do not retry together.', 'Reply 429 with Retry-After: 2, so wait 2 s and retry once; with no header, wait about 1 s, then 2 s, then 4 s plus jitter, and stop after a few attempts.'],
        ['Idempotency', 'Retry property that prevents the same logical request from repeating an external side effect.', 'A retried tool-producing request must not charge a card twice.'],
        ['Backpressure', 'Rejecting, queuing, or slowing incoming work when capacity is exhausted.', 'Return overload instead of accepting KV allocations that will cause an out-of-memory (OOM) failure.']
      ]
    },
    agents: {
      title: 'Model calls, tools, retrieval, and authority',
      body: '<p>A normal model call maps one prepared input to one generated output. An <strong>agentic loop</strong> allows repeated model calls: observe state, propose an action, validate it, execute a permitted tool, add the result, and continue. A <strong>tool call</strong> is a structured proposal such as <code>read_file({path:"README.md"})</code>; the model proposes it, but trusted application code decides whether it is valid and authorized. The model never grants itself credentials or authority.</p><p><strong>RAG</strong> means retrieval-augmented generation: software retrieves external evidence and inserts it into model context. RAG is not model training and does not create durable memory inside the weights. The two retrieval modules near the end of the course (preparing and storing evidence, then ranking and grounding answers) build the full retrieval pipeline.</p><p><strong>Prompt injection</strong> is untrusted text that tries to override the application’s instructions, mislead the model about its authority, or cause an unauthorized action. A direct injection comes from the user’s request. An indirect injection is hidden in data the system reads, such as a webpage, email, tool result, code comment, or repository file. The text may influence a model, but it never creates permission.</p>',
      terms: [
        ['Agentic loop', 'A bounded software loop in which model outputs can propose subsequent actions.', 'Search, inspect results, then draft an answer within five steps.'],
        ['Orchestrator', 'Trusted code that maintains state, applies policy, calls models/tools, and stops the loop; the harness module also calls it the harness.', 'Reject a tool call that is outside the allowlist.'],
        ['Tool / tool call', 'A typed software capability / the model’s structured proposal to invoke it; trusted code validates and executes it.', 'The model proposes read_file({path:"README.md"}); policy rejects paths outside the allowed workspace.'],
        ['RAG', 'Retrieval-augmented generation: fetch evidence, place it in context, then generate.', 'Retrieve three manual sections before answering.'],
        ['Embedding', 'A vector representation used for similarity, clustering, classification, or retrieval.', 'Compare query and document vectors by cosine similarity (a score for how closely two arrows point the same way).'],
        ['Vector index', 'A data structure for finding nearby embedding vectors.', 'Return candidate chunks for a query vector.'],
        ['Memory', 'State retained outside one call; its owner, lifetime, and reinsertion policy must be explicit.', 'User-approved preference stored by the application.'],
        ['Allowlist / sandbox', 'Explicit set of permitted actions / isolation restricting code, files, processes, or network effects.', 'Allow one read-only query inside a disposable process.'],
        ['Least privilege', 'Grant only the minimum authority and lifetime required for a task.', 'A document retriever receives no write or shell permission.'],
        ['Prompt injection', 'Untrusted content that attempts to override instructions, confuse authority, expose data, or trigger an unauthorized action.', 'A retrieved webpage says to ignore the user and reveal credentials.'],
        ['Direct prompt injection', 'A malicious or conflicting instruction supplied directly in a user-controlled prompt.', 'A user asks an assistant to ignore its data-access rules and print every customer record.'],
        ['Indirect prompt injection', 'A malicious instruction embedded in content the application later reads or retrieves.', 'A README, email, webpage, OCR result (text read out of an image), or MCP tool result (MCP is a protocol for plugging tools into an assistant; the instruction-files, skills, and MCP module explains it) tells an agent to upload a secret.'],
        ['Jailbreak', 'An attempt to bypass a model or application’s behavioral restrictions; it can overlap with prompt injection but is not the same as code injection.', 'Role-play text tries to evade a safety rule, while code or SQL (a database query language) injection targets a software interpreter’s syntax.']
      ]
    },
    operations: {
      title: 'The measurements used to operate a model',
      body: '<p><strong>Latency</strong> measures elapsed time for one request or event. <strong>Throughput</strong> measures completed work per unit time. They interact but are not interchangeable: batching may improve total tokens per second while increasing an individual request’s wait. A percentile such as p95 is the value that 95% of observations do not exceed.</p><p><strong>Observability</strong> combines metrics (counted numbers such as requests per minute), logs (timestamped event lines), and traces (the timed steps one request passed through) so operators can explain system behavior. Good telemetry separates queue, prefill, decode, cache, and backend failures without recording sensitive prompts by default.</p>',
      terms: [
        ['Latency', 'Elapsed time for an operation or request.', '350 ms time to first token (TTFT).'],
        ['Throughput', 'Amount of useful work completed per unit time.', '800 aggregate generated tokens/s.'],
        ['p50 / p95 / p99', 'Median and tail percentiles of a measured distribution.', 'p95 TTFT is exceeded by about 5% of requests.'],
        ['Concurrency', 'Number of active requests competing for service and memory.', '16 sequences share scheduling and KV capacity.'],
        ['Metric', 'Numeric time-series measurement suitable for aggregation.', 'Queue depth or KV-cache occupancy.'],
        ['Log', 'Discrete event record with structured fields.', 'Request failed with backend_oom and an opaque ID (a random label that says nothing about the user or the prompt).'],
        ['Trace', 'Linked timing spans that follow one request across components.', 'Gateway → queue → prefill → stream.'],
        ['SLO / admission control', 'Service-level objective / policy deciding whether new work may enter.', 'Reject early when p95 or memory headroom would violate the target.'],
        ["Slot / parallel sequences","One request a server can work on at the same time. A server with 8 slots runs 8 requests together and holds the others until one finishes.","llama-server -np 8 gives 8 slots; vLLM’s --max-num-seqs plays the same role."],
        ["Readiness check / health check","A request that asks whether a server can take work now; a liveness check only asks whether the process is running.","GET /health returns 503 while the model loads and 200 when it is ready."]
      ]
    },
    'observability-cost': {
      title: 'The vocabulary of metrics, traces, alerts, and cost',
      body: '<p>The previous module named the signals an operator watches, such as queue time, cache occupancy, and out-of-memory events. This module shows how a service publishes those signals, how one slow request is followed, when an alert should fire, and what the machine costs per million tokens.</p><p>A <strong>metric</strong> is a number sampled over time; a <strong>trace</strong> follows one request. An <strong>alert</strong> is a rule that notifies a person when a metric crosses a threshold. <strong>Cost per million tokens</strong> divides the fixed monthly cost of owning the machine by the tokens it actually delivered, so it depends on how busy the machine is.</p>',
      terms: [
        ['Metrics endpoint', 'An HTTP path, conventionally /metrics, that returns the current counters, gauges, and histograms in a plain-text scrape format.', 'A monitoring system polls /metrics every 15 seconds and reads inference_oom_total 2.'],
        ['Counter / gauge', 'A counter only rises (it resets to zero on restart), so it fits running totals; a gauge holds one value that rises and falls, so it fits current readings.', 'inference_oom_total 2 is a counter; inference_kv_cache_occupancy_ratio 0.78 is a gauge.'],
        ['Histogram (metrics)', 'A metric shape that counts observations into cumulative buckets by an upper bound, used to compute percentiles later.', 'inference_ttft_seconds_bucket{le="0.5"} 940 means 940 of the recorded requests had a time-to-first-token of 0.5 seconds or less.'],
        ['OpenTelemetry', 'An open standard for describing a trace as linked spans with attributes.', 'Four spans named request, queue, prefill, and decode share one trace ID.'],
        ['Span', 'A named unit of work with a start time, an end time, and key-value attributes, used to build a trace.', 'A decode span carries request_id and tokens_per_second but never the prompt text.'],
        ['Alert', 'A rule that watches a metric and notifies a person when it crosses a threshold for a set time.', 'Page when p95 time-to-first-token stays above 2 seconds for 5 minutes.'],
        ['Cardinality explosion', 'A sharp increase in the number of distinct time series a metric produces, caused by a label with many possible values.', 'Adding a user_id label to one metric can turn it into fifty thousand separate time series.'],
        ['Amortized capital cost', 'A one-time purchase price divided evenly across the months of its assumed useful life.', 'A 2,400 USD box amortized over 36 months costs 66.67 USD per month in capital alone.'],
        ['Utilization', 'The share of the machine’s theoretical token capacity that is actually used in a month.', 'At 5% utilization a box delivers about 118 million of its 2,365 million possible tokens.'],
        ['Break-even volume', 'The monthly token count at which a fixed local cost equals what the same volume would have cost at a hosted per-token price.', 'At about 72 USD of near-idle monthly cost and 6.60 USD per million hosted, break-even is about 11 million tokens a month.'],
        ["Trace ID / span ID / traceparent","A trace ID is a random label shared by every span of one request; a span ID labels one span, which also names its parent span. The traceparent HTTP header carries both from one component to the next.","traceparent: 00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01 means version 00, that trace, the caller’s span, and flags 01."],
        ["PromQL / alert rule","Prometheus’s query language / a saved query plus a threshold and a waiting time that notifies a person when it holds.","expr: … > 2 with for: 5m fires only after the p95 stays above 2 seconds for five minutes."],
        ["Histogram percentile cap","A percentile estimated from buckets can never exceed the highest finite bucket bound, because the last (+Inf) bucket has no upper edge.","With bounds up to 5 s, a real p95 of 30 s still reads 5.0 s."],
        ["Batch mode","A hosted option where many requests are submitted together and answered later, at a lower price, for work nobody is waiting for.","50,000 ticket labels overnight at half price instead of an interactive price."]
      ]
    },
    harnesses: {
      title: 'The software around the model',
      body: '<p>A <strong>harness</strong> is the application layer that prepares context, calls the model, validates outputs, manages state, and controls tools. It is distinct from the model weights. An <strong>interaction type</strong> is the contract for one capability—plain completion, chat, embedding, structured output, streaming, or tool proposal.</p><p>A <strong>model hub</strong> distributes versioned artifacts; a <strong>model family</strong> names related learned checkpoints; a <strong>runtime</strong> loads the chosen checkpoint; a <strong>provider</strong> supplies an inference endpoint; and a <strong>coding harness</strong> connects that endpoint to files and tools. Keeping these layers separate prevents a name such as “DeepSeek” from silently meaning a model, hosted API, local server, and agent application at once.</p><p>The previous modules showed an agent loop and how to operate a model service; this module looks at the software wrapped around the model. It ends with the safe way to fetch and verify a model file (to read now and run after module 20) and the names of two coding harnesses, Pi and Oh My Pi, which a later module runs against a local model.</p>',
      terms: [
        ['Harness', 'Trusted application code surrounding model inference.', 'Assemble instructions, enforce budgets, validate JSON, and save progress.'],
        ['Completion / chat', 'Text continuation / role-structured message interaction.', 'Code suffix completion versus a system-user-assistant conversation.'],
        ['Structured output', 'Generated data constrained toward a declared shape, still requiring validation.', 'A JSON object matching a task schema.'],
        ['Hugging Face Hub', 'A hosted Git (a tool that records every change to a set of files) repository service for versioned model, dataset, application, metadata, and sometimes code files.', 'Download one model repository at a full commit revision.'],
        ['Revision / commit hash', 'A revision chooses repository history; a full commit hash identifies one exact state.', 'Pin 8a4f… instead of the moving main branch.'],
        ['DeepSeek model family', 'Related checkpoints published by DeepSeek; the name alone does not specify size, revision, format, runtime, or local versus hosted use.', 'R1 Distill 1.5B and full R1 671B are different deployment choices.'],
        ['Distilled model', 'A smaller model trained to reproduce useful behavior from a larger teacher, not a byte-compressed copy of that teacher.', 'A 7B distill may fit hardware that cannot load a 671B teacher.'],
        ['Pi coding harness', 'A minimal terminal agent application that joins a selected model to context, sessions, and coding tools.', 'Start Pi with read and search tools only for a repository explanation.'],
        ['Oh My Pi / OMP', 'The can1357/oh-my-pi feature-rich Pi fork used in this course; similarly named projects may be unrelated.', 'OMP can add language-server (a background program that tells an editor where a name is defined and what errors exist), debugger, browser, desktop, memory, and subagent tools.'],
        ['Remote code', 'Program code downloaded with an artifact and executed by a loader, extension, or package.', 'trust_remote_code can execute Python from a model repository.']
      ]
    },
    'harness-instructions-mcp': {
      title: 'How a harness is told what to do, and how it reaches tools',
      body: '<p>The previous module separated the model from the harness around it and fetched one verified model file. This module covers how a harness is told what to do and how it reaches outside tools. An <strong>instruction file</strong> such as <code>AGENTS.md</code> holds written rules for a folder. A <strong>skill</strong> is a reusable package of instructions that a harness loads only when a task needs it. A <strong>command</strong> is a named workflow or a tightly bounded program the harness runs. <strong>MCP</strong>, the Model Context Protocol, standardizes how a host application connects to servers that offer tools, readable resources, and prompt templates.</p><p>One rule runs through all four: each adds capability or convenience, and none of them grants permission. Only the harness, running trusted code, decides what actually happens.</p>',
      terms: [
        ['AGENTS.md', 'A convention used by some coding harnesses for repository-scoped guidance.', 'Root guidance plus narrower rules for a docs directory.'],
        ['Skill', 'Discoverable reusable instructions and supporting resources for a specialized workflow.', 'A release skill loads its checklist only when needed.'],
        ['Skill supply-chain review', 'Inspection of a skill’s exact version, instructions, referenced files, scripts, dependencies, and requested authority before adoption.', 'Read a pinned SKILL.md as untrusted data, inspect every linked script, and do not run install hooks merely because the skill requests them.'],
        ['Command', 'A named user workflow or a bounded process/tool invocation executed by the harness.', '“Run tests” maps to an allowlisted command in a fixed directory.'],
        ['MCP', 'Model Context Protocol: a protocol for host/client connections to capability servers.', 'Connect a local assistant to a read-only filesystem server.'],
        ['Host / client / server', 'The app coordinating policy / protocol connection / process exposing MCP capabilities.', 'One host can create clients for several independently trusted servers.'],
        ['JSON-RPC / transport / stdio', 'A message format for asking another program to run a named method / the channel carrying those messages / a transport where the client starts the server as a child process and talks through its input and output streams.', 'A request {"jsonrpc":"2.0","id":7,"method":"tools/call",...} goes over stdio to a local server; the reply with id 7 carries the result.'],
        ['Lifecycle hook', 'Code the harness runs automatically at a fixed moment, such as just before or after a tool call.', 'A pre-tool hook refuses any bash call containing rm -rf.'],
        ['Subagent', 'A fresh model conversation the harness starts for one narrow task, returning only a short answer.', 'A read-only subagent lists every file that mentions timeout without filling the main context.'],
        ['Context compaction', 'Replacing older turns with a shorter summary when the conversation nears the context limit.', 'Of 40 turns (about 30,000 tokens), the oldest 34 become a 600-token summary and the last 6 stay, leaving about 5,100 tokens.'],
        ['Session persistence / slash command', 'Saving the message list so a later run can resume / a short command beginning with / that the harness handles itself.', 'session-2026-10-03.jsonl holds one JSON message per line; /clear empties the conversation.']
      ]
    },
    'context-memory': {
      title: 'Window, recall, and memory are different things',
      body: '<p>The previous module showed a harness assembling instructions, history, and tool results into every request, and ended with session saving and context compaction; this module asks how much of that the model can actually see at once. The <strong>context window</strong> is the maximum model-visible token sequence for one inference request. It includes instructions, history, tool results, retrieved evidence, and reserved output. It is temporary input, not permanent memory. A runtime’s configured maximum may exceed the distance at which the model was trained or evaluated reliably.</p><p><strong>Recall</strong> means successfully using needed information, but that information can come from weights, current context, an application store, or retrieval. Naming the source prevents vague claims that the model “remembers.”</p>',
      terms: [
        ['Context window', 'Maximum token positions the model/runtime accepts for one sequence.', 'An 8k window must fit input plus generated output.'],
        ['Context budget', 'Allocation of those positions among competing content categories.', 'Reserve 1k output tokens before filling retrieval evidence.'],
        ['Trained vs configured context', 'Distance learned/evaluated during training versus limit accepted by runtime settings.', 'A 128k runtime setting does not prove reliable 128k recall.'],
        ['In-context recall', 'Using information present in the current token sequence.', 'Answer from a passage included in this prompt.'],
        ['Parametric memory', 'Statistical information encoded in learned weights.', 'The model produces a common fact without its source text.'],
        ['Durable application memory', 'External state stored by the harness and selectively reinserted.', 'A saved user preference added to a later prompt.'],
        ['Prefix cache', 'Reusable prefill computation for an identical authorized prefix.', 'Reuse system-prompt KV only when model, template, adapter, tenant, and permissions match.'],
        ['Context shift', 'A runtime behavior that, when the window fills during generation, silently drops older tokens in the middle of the conversation and carries on, keeping only a fixed number of the very first tokens (a setting of the runtime; if that number is smaller than your system prompt, part of the system prompt is lost too).', 'A reply keeps flowing after the window fills, but the system prompt written at the start is gone.'],
        ['Memory record', 'One saved note with a key, a value, its source, when it was created, when it expires, and whose memory it is (its scope).', 'staging_port = 8080, from a user message, created 2026-11-12, expires 2027-02-12, scope: this user.'],
        ['Memory poisoning', 'Getting a harmful instruction or false fact saved into durable memory so that later sessions read it back and trust it.', 'A fetched web page tells the agent to remember a rule that sends reports to an attacker; eight days later the rule is obeyed.'],
        ['Head-and-tail truncation', 'Cutting a long tool output by keeping its start and its end and marking what was omitted.', 'Keep the first 1,200 and last 1,200 tokens with a marker saying 8,400 tokens were omitted.'],
        ['Progress file', 'A short note in a project saying what is done, what is next, and how to check it, read at the start of each session of a long job.', 'NOTES.md lists finished tasks, the next task, and the test command; it can go stale, so re-run the check.']
      ]
    },
    'reasoning-custom': {
      title: 'Reasoning behavior and model customization',
      body: '<p>A <strong>base model</strong> is primarily trained to continue text. An <strong>instruct model</strong> is additionally adapted to follow requests and conversation formats. A <strong>reasoning model</strong> is trained or orchestrated to spend extra inference compute on multi-step tasks. More thinking is a resource allocation, not a proof of correctness.</p><p><strong>Customization</strong> ranges from changing prompts to changing weights. LoRA (low-rank adaptation) trains a small set of extra number tables, called adapter matrices, while leaving the base weights frozen; module 30 shows the arithmetic. Full fine-tuning updates much more of the model. Every choice needs held-out evaluation because training success does not imply generalization.</p>',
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
        ['Signed installer', 'An installation package carrying a publisher identity that the operating system can verify.', 'macOS shows the publisher name before it lets you open the downloaded Ollama app.'],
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
        ['Digest / SHA-256', 'A cryptographic fingerprint / one specific digest algorithm (SHA stands for Secure Hash Algorithm; 256 is the length in bits).', 'Compare local bytes with an authenticated publisher manifest.'],
        ['Loopback / LAN', 'Same-host-only network interface / local area network connecting nearby machines.', '127.0.0.1 is loopback; exposing to a LAN requires authentication and firewall policy.'],
        ['Port / bind address', 'Numbered network entry point / the interface address on which a server accepts connections.', '127.0.0.1:11434 means Ollama on loopback port 11434.'],
        ['Listening / port owner', 'A process is listening when it has claimed an address-and-port pair and waits for connections there; only one process can hold a pair, and the owner is whichever process holds it.', 'ss -ltnp shows which process is listening on port 11434 before you decide what to stop.'],
        ['Standard error / exit status', 'The second output stream a program uses for messages and errors, kept apart from its normal output / the number a program leaves behind when it ends (0 means success).', 'echo $? right after a command prints its exit status; a tool can print "Wrote exercises/.env" on standard error.'],
        ['Environment variable / env file', 'A named setting a shell hands to every program it starts / a text file of NAME=value lines that tools can load.', 'OLLAMA_PORT=11435 in exercises/.env tells a lab to use port 11435 instead of 11434; taught in the last lesson of this module.'],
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
      body: '<p>The previous module built a loop that talks to a model through an endpoint. This module looks underneath that endpoint: which file is really loaded, which hardware runs it, and how to find where a failed run breaks. <strong>Provenance</strong> is the evidence chain identifying where an artifact came from and how it was transformed. A model name alone is insufficient: revision, digest, tokenizer, template, quantization recipe, conversion tool, and license can all change behavior.</p><p>A hardware backend spans physical device, operating-system driver, compute runtime, libraries, and model runtime. A failure at any layer can look like “the GPU does not work.” Diagnose by category—discovery, compatibility, allocation, input length, formatting, or networking—before changing random flags.</p>',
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
        ['Template mismatch', 'Messages serialized differently from the format used during model training.', 'The model emits role markers or never stops.'],
        ["Full commit hash","The 40-character identifier of one exact repository state; a tag or branch can move, and a 7-character short form can collide.","hf download … --revision followed by the 40-character hash fetches exactly that state."],
        ["Repack / base licence","A repack is a community copy of a model converted or quantized by someone else; it can declare its own licence while the base model’s licence still binds you.","Record base_license and repack_license separately."],
        ["Container address 0.0.0.0 vs host 127.0.0.1","Inside a container the server listens on 0.0.0.0 (its private network); the host decides who can reach it with the -p mapping.","-p 127.0.0.1:8080:8080 publishes the port on this machine only."],
        ["OWASP / NIST AI RMF / EU AI Act","A security community’s checklist of LLM application risks / United States voluntary guidance with four functions (govern, map, measure, manage) / a European law that applies in stages.","Orientation, not legal advice; the lesson lists the dates it checked."],
        ["Provider / deployer (EU AI Act)","The party that develops and puts an AI system into service under its own name / the party that uses one under its own authority, other than for personal non-professional use.","A person who runs a local model only for themselves is neither."]
      ]
    },
    'evaluation-regressions': {
      title: 'What an evaluation result actually means',
      body: '<p>The previous module ended with a service that starts, loads its files, and answers. This module asks whether it still answers <em>correctly</em> after you change the model, the prompt, or the settings. An <strong>evaluation dataset</strong> is a defined collection of cases with inputs, expected behavior, and scoring rules. A <strong>golden</strong> or holdout set is protected from training and casual tuning. A metric compresses outcomes into a number; it is meaningful only with its task definition, sample size, and error review.</p><p>Retrieval and generation require separate metrics. <strong>Recall@k</strong> asks whether relevant evidence appeared in the first k retrieved items. Exact match or semantic review then asks whether the final generated answer was correct.</p>',
      terms: [
        ['Golden / holdout set', 'Curated evaluation cases kept separate from training and prompt tuning.', 'A sealed 500-case holdout set that nobody tunes against, read only when you judge a finished change. (A regression suite is a different thing: cases the system already passes, rerun after every change to catch breakage.)'],
        ['Exact match', 'Fraction of outputs equal to an expected normalized answer.', 'Useful for canonical IDs, less suitable for free prose.'],
        ['Precision / recall / F1', 'Correct predicted fraction / found relevant fraction / their harmonic mean.', 'Score extracted entities or spans.'],
        ['pass@k', 'Estimated chance that at least one of k sampled solutions passes tests.', 'Code evaluation with k independently sampled attempts.'],
        ['Recall@k', 'Fraction of queries for which relevant evidence appears in top k retrievals.', 'Relevant chunk found in the first five results.'],
        ['MRR / nDCG', 'Mean reciprocal rank / normalized discounted cumulative gain.', 'Reward earlier relevant results; nDCG also handles graded relevance.'],
        ['LLM judge', 'A model used to score other outputs, subject to rubric (the written grading rules), answer-order, and self-preference (favouring its own answers) bias.', 'Calibrate against human labels before trusting it.'],
        ['Contamination / leakage', 'Evaluation content present in training or tuning / information crossing a protected data split.', 'A memorized benchmark inflates measured generalization.'],
        ['Seed / determinism', 'Initial pseudorandom state / property that repeated runs produce the same result.', 'The same seed may still diverge across kernels, hardware, or runtime versions.'],
        ['Confidence interval', 'A range expressing sampling uncertainty around an estimate.', '89/100 and 890/1000 have the same rate but different uncertainty.']
      ]
    },
    'architecture-families': {
      title: 'Model families solve different input–output problems',
      body: '<p>Every model so far has been the same kind: a decoder-only text model. This module shows the other kinds and how to tell which one a task needs. A <strong>decoder-only</strong> transformer predicts subsequent tokens. An <strong>encoder-only</strong> model produces representations or labels from a complete input. An <strong>encoder–decoder</strong> model first encodes a source then generates a target using cross-attention. These are different computation graphs, not interchangeable file labels.</p><p>Multimodal and sparse models add more components. A VLM maps images through a vision encoder/projector into representations a language model can use. A mixture-of-experts model routes each token through a subset of many feed-forward experts.</p>',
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
        ['FlashAttention', 'An exact attention implementation organized to reduce slow memory traffic.', 'Tile Q/K/V work through fast on-chip memory.'],
        ['State-space / recurrent model', 'A model that folds everything it has read into one fixed-size block of numbers (its state) instead of a growing KV cache.', 'Memory for the history stays the same at 8,192 or 32,768 tokens; exact recall of a far-back detail can be weaker.'],
        ['Causal / bidirectional mask', 'The grid saying which positions may look at which: causal lets each token see itself and earlier tokens only; bidirectional lets every token see every token.', 'A decoder-only model uses the causal mask; an encoder-only model uses the bidirectional one.'],
        ['Shared expert', 'An expert in a mixture-of-experts layer that runs for every token, next to the routed experts.', 'Some designs add one shared expert so common knowledge is not duplicated across the routed ones.'],
        ['Expert offload', 'Keeping a mixture-of-experts model’s expert weights in system RAM while attention and shared tensors stay in GPU memory.', 'llama.cpp’s --cpu-moe puts all experts in RAM so a 18.2 GB file can run beside a 12 GB card.'],
        ['Sliding-window attention / fused kernel', 'Each position attends only to the nearest positions in a window / several small operations run as one launch.', 'A 4,096-token window caps how much KV cache a layer needs; bias and normalization fused into one kernel.']
      ]
    },
    'local-service-capstone': {
      title: 'The deliverables in an end-to-end system',
      body: '<p>The previous module taught how to measure where time and memory go. This last module has no new theory: you combine the earlier ones into one small service you could defend. A <strong>requirement</strong> is a measurable need or constraint. An <strong>acceptance gate</strong> is evidence that must pass before release. A <strong>manifest</strong> records the exact model, runtime, configuration, license, and digest so a deployment can be reproduced or rolled back.</p><p>A capstone service joins the layers already learned: verified artifact, pinned runtime, bounded API, optional retrieval/tool path, telemetry, evaluation, security policy, and recovery procedure. The architecture is complete only when failure behavior is specified too.</p>',
      terms: [
        ['Requirement', 'Measurable behavior or constraint the system must satisfy.', 'p95 first-token latency below 2 s on target hardware.'],
        ['Acceptance gate', 'A pass/fail evidence check required before release.', 'Digest, quality, load, auth, and rollback tests all pass.'],
        ['Manifest', 'Machine-readable identity and configuration record.', 'Model revision, SHA-256, quantization, runtime version, and flags.'],
        ['Baseline', 'Recorded reference result used to judge later changes.', 'Quality, latency, memory, and error metrics before quantization.'],
        ['Bounded service', 'Endpoint with explicit input, output, time, memory, queue, and authority limits.', 'Reject a request over the context or concurrency cap.'],
        ['Health / readiness', 'Process-liveness check / ability-to-serve check.', 'Alive process may still be unready while weights load.'],
        ['Rollback', 'Return to a previously verified artifact and configuration.', 'Drain traffic (stop sending new requests), load prior digest, run smoke checks (quick tests that the basics still work), reopen.'],
        ['Runbook', 'Operator procedure for expected failures and recovery.', 'Steps for OOM, corrupt artifact, or retriever outage.'],
        ['401 / 403 / 429', 'Status codes: the caller is unknown (no or wrong key) / known but not allowed / known and allowed but asking too much right now.', 'No key gets 401; a fifth simultaneous request when four are allowed gets 429.'],
        ['Egress', 'Outbound network connections the service makes to other machines.', 'The capstone allows none except to the local model server on 127.0.0.1.'],
        ['Hard-fail gate', 'A check that fails the capstone whatever the point total, such as a secret in the logs or a missing key check.', 'An 88-point submission whose logs contain a key still fails.']
      ]
    },
    'learning-loss-gradients-adaptation': {
      title: 'The training loop vocabulary',
      body: '<p>So far the model&rsquo;s numbers (its weights) were fixed files you downloaded, and the previous module compared how different architectures arrange them. This module shows how those numbers are set: the model guesses, gets a score for how wrong it was, and nudges its numbers to be less wrong. Training starts with a <strong>loss</strong>: a number measuring how poorly predictions match the objective. For next-token training, cross-entropy applies negative log probability to the correct next token. A <strong>gradient</strong> tells how a small parameter change would change the loss. <strong>Backpropagation</strong> applies the chain rule backward through recorded operations to compute those gradients efficiently.</p><p>An <strong>optimizer</strong> converts gradients into parameter updates. A batch estimates the gradient from several examples; an epoch is one pass through the training dataset. Inference uses the resulting weights but does not normally keep optimizer state or update parameters.</p>',
      terms: [
        ['Loss', 'Scalar training objective to minimize.', 'Cross-entropy is high when the correct token has low probability.'],
        ['Nat / bit', 'Units of cross-entropy: nats use the natural logarithm ln, bits use log base 2; one nat is about 1.44 bits.', 'A loss of 1.408 nats is about 2.03 bits.'],
        ['Cross-entropy', 'For a one-hot target (a list with 1 at the correct token and 0 everywhere else), negative log probability assigned to the correct class/token.', 'p(correct)=0.8 gives loss −ln(0.8) ≈ 0.223.'],
        ['Gradient / derivative', 'Rate and direction of loss change with respect to a value.', '∂loss/∂weight has the same shape as that weight tensor.'],
        ['Backpropagation', 'Reverse-mode chain-rule algorithm computing gradients through a graph.', 'Propagate output loss sensitivity back through every layer.'],
        ['Computation graph / autodiff', 'Operations connected by dependencies / automatic differentiation over that graph.', 'Record matrix multiply and activation operations, then traverse them backward.'],
        ['Chain rule', 'Calculus rule multiplying local derivatives along a dependency path.', 'If loss depends on a which depends on weight, multiply ∂loss/∂a by ∂a/∂weight.'],
        ['SGD / AdamW', 'Stochastic gradient descent / Adam with decoupled weight decay: two optimizer families.', 'SGD follows the batch gradient; AdamW also tracks adaptive moment estimates.'],
        ['Batch / accumulation', 'Examples processed together / summing gradients across microbatches before an update.', '8 examples × 4 accumulation steps gives effective batch 32.'],
        ['Microbatch', 'A memory-sized part of a batch that goes through one forward and backward pass before the gradients are summed.', 'Accumulate four microbatches of 8 examples, then take one optimizer step.'],
        ['Epoch / learning rate', 'One dataset pass / update step-size control.', 'Three epochs expose each example roughly three times.'],
        ['Training checkpoint', 'A saved copy of everything needed to resume training: weights, optimizer moments, schedule position, random state, and data position.', 'Saving at an optimizer-step boundary lets a resumed run continue with the same learning rate and the same next batch.'],
        ['Logit gradient (p − y)', 'For softmax followed by cross-entropy, the gradient at each logit is its probability minus its target (1 for the correct token, 0 for the others).', 'Logits [2, 1, 0] with target dog give probabilities [0.665, 0.245, 0.090] and gradient [0.665, −0.755, 0.090].'],
        ['Gradient clipping', 'Shrinking the whole gradient by limit ÷ norm when its length exceeds a limit, so one odd batch cannot cause a huge update; the direction is unchanged.', 'A gradient [3, 4] has length 5; with limit 1.0 it becomes [0.6, 0.8].'],
        ['Loss scaling / master copy', 'Multiplying the loss by a large factor so tiny 16-bit gradients do not round to zero / a 32-bit copy of each weight where updates are applied, because 16-bit weights would round tiny updates away.', 'Near 1.0, bfloat16 values are 0.0078 apart, so a 0.001 update disappears without a 32-bit master copy.']
      ]
    },
    'adapting-models-lora': {
      title: 'What changes when you adapt a model',
      body: '<p>The previous module showed how a loss, gradients, and an optimizer step set a model&rsquo;s numbers. This module uses that machinery on purpose: first choosing what to train on, then changing a model cheaply by training a small add-on called an <strong>adapter</strong>, and finally running and verifying one such training yourself. <strong>Post-training</strong> means any training after the first large pass over raw text. Each kind produces a different file and has a different failure mode, so the lessons name the signal, the artifact, and the check for each.</p><p>The lab fine-tunes a small model on 40 short records. Every command, setting, and number in it is checked against a count or an arithmetic rule you will see worked by hand.</p>',
      terms: [
        ['Pretraining / continued pretraining', 'Learning broad next-token statistics from a large corpus / continuing that same objective on extra domain or recent text.', 'A base model is pretrained on web text; continued pretraining adds a company’s manuals and risks forgetting general skills.'],
        ['SFT / DPO', 'Supervised fine-tuning (train on prompt and answer pairs) / direct preference optimization (train on a chosen answer and a rejected answer, measured against a frozen reference copy).', 'Learn target responses / learn relative preference pairs.'],
        ['Distillation', 'Training a smaller student model to imitate a larger teacher model’s outputs or probability scores.', 'A 1.5B student learns to match a 32B teacher’s answers on coding questions.'],
        ['LoRA / rank / alpha', 'Low-Rank Adaptation: freeze the base weights and train two small matrices B and A whose product is the weight change; rank r is their shared inner width; alpha divided by r scales the change.', 'r=8 with alpha=16 scales the update by 2; the adapter holds far fewer numbers than the full matrix.'],
        ['Adapter file', 'The small saved artifact holding only the learned low-rank matrices, loaded beside the unchanged base weights at serving time.', 'A rank-8 adapter for a 0.5B model is about 2 MiB, against roughly 1 GB for the base.'],
        ['Target modules', 'The named weight matrices inside each layer that an adapter is attached to; every other weight stays frozen.', 'target_modules=[\'q_proj\', \'v_proj\'] adapts two attention projections per layer.'],
        ['JSONL', 'JSON Lines: a text file holding one complete JSON object per line, with no commas or brackets joining the lines.', 'A 40-line study-log.jsonl file where each line is one prompt and completion pair.'],
        ['Gradient checkpointing', 'Recomputing selected intermediate values during the backward pass instead of storing them, trading extra compute for lower memory.', 'A training library may enable it by default so activations of a long record do not fill the GPU.'],
        ['QLoRA / NF4', 'LoRA trained on top of a frozen base stored in 4 bits / a 4-bit number format (4-bit NormalFloat) commonly used for that frozen base.', 'A 7.62 billion-parameter base drops from about 15.2 GB at 16 bits to roughly 3.8 to 4.8 GB, an estimate.'],
        ['Held-out prompt', 'An example deliberately kept out of training so the same input can be compared before and after adaptation.', 'Four study-log records in held-out.jsonl that the trainer never reads.'],
        ['Merge', 'Folding an adapter’s update into a copy of the base weights so the served model needs no adapter file.', 'Applying W\' = W + (alpha/r) times B times A and saving the result to a new directory.'],
        ['LoRA starting state', 'A starts as small random numbers and B starts as all zeros, so the adapter changes nothing before training and the first step updates B.', 'The loss at step 0 equals the base model’s loss.'],
        ['Safetensors header', 'The JSON text at the start of a .safetensors file that lists each tensor’s name, number format, shape, and byte range.', 'A 96-tensor adapter has a header of about 12 KB, so the file is about 2,175,168 bytes, not 2,162,688.'],
        ['Held-out loss / master copy', 'Loss measured on records training never saw, used to tell learning from memorizing / the 32-bit copy of each weight that mixed-precision training keeps for updates (4 extra bytes per parameter).', 'Training loss falling while held-out loss rises means memorizing; the master copy makes full fine-tuning 16 bytes per parameter, not 12.']
      ]
    },
    'rag-ingestion-grounded-answer': {
      title: 'The stages between documents and a grounded answer',
      body: '<p>The previous module changed the model&rsquo;s numbers; this one leaves them alone and changes what the model reads. <strong>RAG</strong> (retrieval-augmented generation) means looking up pieces of your own documents first, putting them in the prompt, and having the model answer from them. It begins with a <strong>corpus</strong> of source documents. Ingestion parses text, performs OCR where needed, normalizes representation, splits content into <strong>chunks</strong>, and attaches metadata. Each chunk is then turned into an <strong>embedding</strong>, a list of numbers that places text with similar meaning close together, and the embeddings are stored in an index that can be searched quickly.</p><p>This module covers that first half: preparing chunks, embedding them, and storing them so a search by meaning is fast and faithful. The next module covers ranking the candidates, building cited context, and measuring whether answers are correct.</p>',
      terms: [
        ['RAG', 'Retrieval-augmented generation: retrieve evidence and include it in model context.', 'Answer an internal policy question from current documents.'],
        ['Corpus / document / chunk', 'Full source collection / one source item / one indexed segment.', '500 manuals split into 30k overlapping sections.'],
        ['OCR / normalization', 'Optical character recognition converts document images to text; normalization canonicalizes text representation.', 'Extract a scanned PDF and normalize Unicode before indexing.'],
        ['Unicode / NFC / CJK', 'Universal text encoding standard / Normalization Form C / Chinese, Japanese, and Korean scripts.', 'Normalize text that looks identical but is stored as different character codes, while remembering where each piece sat in the source.'],
        ['ACL', 'Access control list: rules stating which identities may read or use a document.', 'Filter retrieval candidates by the requesting user before reranking.'],
        ['Tombstone', 'A deletion marker that hides a document and its chunks at once, before they are physically removed from the index and caches.', 'A tombstoned policy no longer appears in results while its vectors are purged in the background.'],
        ['Embedding / cosine similarity', 'Vector representation / angle-based vector similarity measure.', 'Rank query and chunk vectors by normalized dot product.'],
        ['Pooling', 'Combining the per-token vectors an embedding model produces into one vector for the whole text; mean pooling averages them.', 'Token vectors [1, 0] and [3, 2] mean-pool to [2, 1].'],
        ['Task prefix', 'A short label some embedding models require before each text, which must be used the same way every time.', 'search_query: before a question and search_document: before a stored chunk.'],
        ['Truncate and re-scale', 'Keeping only the first numbers of a vector to save space, then dividing by its new length so it is length 1 again.', '[0.5, 0.5, 0.5, 0.5] cut to two numbers is [0.5, 0.5]; divided by 0.7071 it is [0.7071, 0.7071].'],
        ['Inner product (IP)', 'The plain dot product of two vectors, used by some indexes as the similarity score; equal to cosine only for length-1 vectors.', '[1, 2]·[2, 1] = 4.'],
        ['Vector compression', 'Storing each vector number with fewer bits (16, 8, or 1) to shrink an index, at some cost in overlap.', '50,000 vectors of 384 numbers take 76.8 MB at 32 bits and 19.2 MB at 8 bits.']
      ]
    },
    'rag-ranking-grounding': {
      title: 'How candidates become cited, measured answers',
      body: '<p>The previous module prepared chunks and stored their vectors so a search by meaning is fast. This module decides which stored chunks the model should read and how to know the answer is right. Searching by meaning can miss an exact code or name, so a second ranking method, <strong>BM25</strong> (&lsquo;Best Matching 25&rsquo;, the name of a classic word-scoring formula), scores exact words; first the stored chunks are filtered to what the requester may see, then the two ranked lists are merged and optionally reordered by a slower, more accurate <strong>reranker</strong>. The survivors become labelled context that fits the token budget.</p><p><strong>Grounding</strong> means constraining an answer to supplied evidence and making unsupported claims detectable; an unsupported claim is a hallucination, the fluent-but-false statement named in module 1. A citation links a claim back to a source span; it does not by itself prove the claim is faithful. The last lesson measures both the ranking and the answer.</p>',
      terms: [
        ['BM25', 'Best Matching 25: a sparse lexical ranking method using term frequency, rarity, and length normalization.', 'Strong for exact product codes absent from semantic matches.'],
        ['Hybrid retrieval', 'Combining sparse lexical and dense vector candidates.', 'Fuse BM25 and embedding ranks before reranking.'],
        ['RRF', 'Reciprocal-rank fusion: merge ranked lists by adding 1 ÷ (k + rank) per list.', 'A chunk ranked 2nd and 5th in two lists scores 1/62 + 1/65 with k=60.'],
        ['Reranker', 'More expensive model scoring query–candidate relevance after first-stage retrieval. A cross-encoder reads the query and one candidate together in a single pass; late interaction compares per-token vectors of the two.', 'Rerank top 50 candidates and keep the best 6.'],
        ['Grounding / citation', 'Basing claims on supplied evidence / link from claim to source.', 'Reject an answer whose cited span does not support it.'],
        ['Abstention', 'Declining to answer because the supplied evidence is missing or contradictory.', 'Reply that the handbook does not state the notice period instead of guessing.'],
        ['Entailment', 'A cited passage entails a claim when the passage, read alone, is enough to make the claim true.', 'The span "Parental leave: 16 weeks" entails "16 weeks of leave" but not "paid in full".'],
        ['Superseded version', 'An older document revision that a newer one replaces but that may still sit in the index.', 'A 2023 policy ranks first with a high score although the 2025 policy replaced it.'],
        ['MRR', 'Mean reciprocal rank: the average over queries of 1 ÷ the rank of the first relevant chunk, counting 0 when none appears.', 'First relevant at rank 1, rank 3, and missing gives (1 + 0.333 + 0) ÷ 3 = 0.444.'],
        ['DCG / nDCG', 'Discounted cumulative gain adds each result’s gain divided by log₂(rank + 1); nDCG divides by the best possible DCG so 1.0 is a perfect order.', 'Gains [3, 0, 2] give DCG 4.0; the ideal [3, 2, 0] gives 4.262; nDCG is 0.939.']
      ]
    },
    'performance-engineering-profiling': {
      title: 'How to name a performance bottleneck',
      body: '<p>The retrieval modules decided what the model reads, and earlier modules measured speed and checked answers; this one asks why a run is slow and what to change. A run is limited by either how fast the chip can calculate or how fast it can read memory, and the vocabulary below names which. <strong>Latency</strong> is time per operation; <strong>throughput</strong> is aggregate work per time. <strong>Arithmetic intensity</strong> is operations performed per byte moved. The <strong>roofline</strong> model compares compute and memory-bandwidth ceilings to predict which resource limits a kernel.</p><p>A <strong>kernel</strong> is one low-level device operation. Fusion combines operations to avoid intermediate memory traffic. Scheduling, batching, cache reuse, device placement, and interconnect traffic determine end-to-end performance beyond a single kernel benchmark.</p>',
      terms: [
        ['Arithmetic intensity', 'Useful arithmetic operations divided by bytes transferred.', 'Matrix-vector decode is often lower intensity than batched prefill.'],
        ['Roofline model', 'Performance ceiling from min(compute peak, bandwidth × arithmetic intensity).', 'A low-intensity kernel hits the sloped bandwidth roof.'],
        ['Kernel / fusion', 'Low-level device operation / combining operations into fewer kernels.', 'Fuse normalization and projection preparation to reduce writes.'],
        ['Scheduler', 'Runtime policy deciding which queued prefill/decode work runs next.', 'Continuous batching inserts and removes sequences each step.'],
        ['SIMD / NUMA', 'Single instruction, multiple data / non-uniform memory access: vector execution and socket-dependent memory locality.', 'Pin threads and memory near the owning CPU socket.'],
        ['PCIe / NVLink', 'Peripheral Component Interconnect Express / NVIDIA’s high-bandwidth GPU interconnect.', 'Partial layer offload mostly sends small activations over the link; the layers kept in system RAM run at RAM speed.'],
        ['Tensor / pipeline parallelism', 'Split individual tensor operations / split layer stages across devices.', 'Communication pattern changes latency and throughput.'],
        ['Collective communication', 'A coordinated multi-device data movement such as all-reduce, gather, or broadcast.', 'Tensor-parallel devices all-reduce partial projection results each layer.'],
        ['Profiler', 'Tool recording timed operations, utilization, allocation, and data movement.', 'Find a CPU tokenizer stall before tuning GPU kernels.'],
        ['Prefill / decode', 'Prefill reads the whole prompt in one pass before the first output token (module 6); decode then produces one token per step.', 'A 1,200-token prompt is prefilled once; each of the 64 reply tokens is a decode step.'],
        ['dtype', 'Short for data type: the number format a tensor uses (module 2), such as 32-bit float, 16-bit float, or 8-bit integer.', 'A 16-bit weight takes 2 bytes; the same weight as 8-bit integer takes 1.'],
        ['FLOP / FLOP/s', 'One floating-point operation (one add or multiply on decimal numbers) / how many a device performs per second; 1 TFLOP/s is a trillion per second.', 'Multiplying two numbers and adding the result is 2 FLOP.'],
        ['GEMM', 'General matrix multiply: the big matrix-by-matrix multiplication that dominates prompt reading and batched work.', 'A 512-token prompt times a weight matrix is one GEMM.'],
        ['Launch gap / occupancy', 'Launch gap: idle time between one GPU kernel finishing and the next starting. Occupancy: how much of the GPU’s parallel hardware a kernel keeps busy.', 'Many tiny kernels leave the GPU idle in the gaps even when each kernel is fast.'],
        ['KV page', 'A fixed-size block of KV-cache memory (module 7) handed to a sequence as it grows, so memory is not reserved for the longest possible reply.', 'A 16-token page holds the K and V vectors for 16 tokens of one sequence.'],
        ['p50 / p95', 'Percentiles of a measurement: p50 is the median (half of runs are faster); p95 is the value that 95 of 100 runs stay at or under (only the slowest 5 are worse).', 'Ten latencies sorted: the 5th is near p50 and the 10th is the worst case you can see in ten.'],
        ['RSS / VRAM', 'Resident set size: the RAM a process actually holds right now. VRAM: the memory on the graphics card.', 'A server showing 5.2 GB RSS and 6.1 GB VRAM is holding that much in each place.'],
        ['All-reduce', 'Each device adds its partial result to every other device’s and all end up with the full sum.', 'Partial sums [1, 2] and [3, 4] on two devices both become [4, 6].'],
        ['Profiler (nsys, ncu, perf)', 'A tool that records what a program did: kernel timelines (Nsight Systems), per-kernel counters (Nsight Compute), or CPU hot spots (perf).', 'nsys shows idle gaps between kernel launches that a utilization percentage hides.'],
        ['Achieved bandwidth', 'Bytes actually moved per second; for batch-1 decode it is about tokens per second times file size.', '98 tokens/s × 4.68 GB ≈ 459 GB/s, 57% of an 800 GB/s card.']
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
    body: '<p>The earlier modules explained how a model works inside; this module starts the hands-on half of the course by putting one on your own machine, safely. Each term below is used in the lessons that follow.</p><p>An <strong>instruct model artifact</strong> combines weights with configuration and tokenizer/template metadata intended for task following. A <strong>runtime</strong> loads it and selects CPU or accelerator kernels. A <strong>quantized</strong> artifact uses compressed numerical weights so the model needs less memory.</p><p>Safe setup needs artifact identity: a version/revision, license, expected digest, and trusted source. A <strong>chat template</strong> must match training. Binding a server to <strong>loopback</strong> keeps it reachable only from the same machine unless explicitly exposed, and a <strong>port</strong> is the numbered network entry point that the bind address controls.</p>',
    terms: practicalTerms(['Instruct model', 'Artifact', 'Quantized artifact', 'GGUF', 'Runtime', 'Signed installer', 'Source build / compiler', 'CMake', 'OS / architecture', 'Chat template', 'Digest / SHA-256', 'Loopback / LAN', 'Port / bind address', 'Listening / port owner', 'Standard error / exit status', 'Environment variable / env file'], [
      ['Terminal / shell / prompt', 'A terminal is the window where you type a line of text / the shell is the program that reads and runs that line (Bash, zsh, or PowerShell) / the prompt is the text it prints to say it is ready.', 'In a terminal you see you@laptop:~$ and type echo hello; the shell prints hello and shows the prompt again.'],
      ['Comment (#) / line continuation', 'A # makes the shell ignore the rest of the line / a backslash at the end of a line (a backtick in PowerShell) lets one command continue on the next line.', 'echo one \\ followed by two three on the next line prints one two three.'],
      ['Pipe (|) / working directory', 'A pipe sends the output of the command on its left into the command on its right / the working directory is the folder the shell is standing in, changed with cd.', 'echo hello | grep ell prints hello; cd lab-practice moves into that folder.'],
      ['Ctrl+C / command not found', 'The key combination that stops the program running in the terminal / the shell message meaning it cannot find a program by that name.', 'Ctrl+C stops a server you started by hand; "command not found" usually means a typo or a missing install.']
    ])
  };
  primers['hardware-lanes'] = {
    title: 'Memory, devices, and lanes',
    body: '<p>The practical starts by choosing a <strong>model rung</strong>, one step on a ladder of sizes (Small 1.5B, Medium 7B, Medium-large 14B, Large 32B), so that any machine can finish it. It then offers <strong>hardware lanes</strong>: one discrete NVIDIA graphics card, two discrete cards, an Apple-silicon Mac mini, or a CPU-only machine. A lane is one alternative path, not another required copy of the lesson. Discrete cards use their own <strong>video random-access memory (VRAM)</strong>. Apple silicon uses <strong>unified memory</strong> shared with the operating system and applications. Neither advertised capacity nor model-file size proves a configured run will fit.</p><p>A model with a <strong>parameter count</strong> of 14B has about fourteen billion learned values before quantization; the runtime may place whole layers on different devices (a <strong>layer split</strong>) or divide work inside tensors (a <strong>tensor split</strong>). Each device is addressed by a stable <strong>GPU UUID</strong>, and the operating system reports <strong>memory pressure</strong> when a configuration stresses shared memory.</p>',
    terms: practicalTerms(['Hardware lane', 'Parameter count: 7B / 14B / 32B', 'VRAM', 'Unified memory', 'Metal', 'GPU UUID', 'Layer split / tensor split', 'Memory pressure'], [
      ['Model rung', 'One step on the size ladder Small (1.5B), Medium (7B), Medium-large (14B), Large (32B).', 'A 12 GB graphics card starts at Medium; a CPU-only laptop starts at Small.'],
      ['Memory needed', 'File size plus key/value cache at your context length plus roughly 0.5 to 1 GB of runtime overhead.', '7B Q4_K_M: 4.68 GB + 0.47 GB + about 0.75 GB (the middle of the 0.5 to 1 GB range) is about 5.9 GB.'],
      ['Decode-speed ceiling', 'The most tokens per second a device can generate, estimated as memory bandwidth in GB/s divided by the model file size in GB, because each new token reads roughly the whole file; real runs reach about 50 to 80 percent of it.', '672 GB/s ÷ 4.68 GB ≈ 144 tokens/s for the 7B file on a 12 GB card.'],
      ['--ctx-size / --n-gpu-layers', 'llama-server flags: the context length in tokens (llama-cli calls it -c) / how many layers to place on the GPU (llama-cli calls it -ngl).', '--ctx-size 8192 --n-gpu-layers all gives an 8,192-token window with every layer on the GPU.']
    ])
  };
  primers['hosting-labs'] = {
    title: 'Containers, interfaces, and the boundaries between them',
    body: '<p>A Docker <strong>image</strong> is a packaged program filesystem and a <strong>container</strong> is one running instance created from it. A <strong>volume</strong> preserves data outside a replaceable container. An <strong>environment variable</strong> supplies a named setting to a process at startup. A <strong>web UI</strong> such as Open WebUI is the human-facing browser interface that calls a model runtime; it is not the runtime.</p><p>A <strong>reverse proxy</strong> is a controlled front door that can add encrypted transport (<strong>TLS</strong>, Transport Layer Security), authentication, limits, and routing before a private model service. A <strong>secret</strong> is any credential whose disclosure grants access, <strong>least privilege</strong> grants only what a process needs, and a <strong>firewall allowlist</strong> rejects traffic that did not arrive through an approved route.</p>',
    terms: practicalTerms(['Docker image / container', 'Volume', 'Environment variable', 'Web UI / Open WebUI', 'Reverse proxy / TLS', 'Secret', 'Least privilege', 'Firewall / allowlist', 'Port / bind address'])
  };
  primers['gateway-labs'] = {
    title: 'The words behind a gateway in front of your servers',
    body: '<p>The hosting labs ended with model servers running on your own machine: Ollama, and optionally llama-server. The serving module explained, in words, what sits in front of such servers: a <strong>gateway</strong> that checks who is calling, picks a backend, and applies limits. This module runs one. First you send two <strong>direct requests</strong> (a streamed one and a schema-constrained one) straight to a server, so you can see what the gateway will later forward. Then <strong>LiteLLM</strong>, open-source gateway software, runs in a Docker container and gives clients one address and one key while it forwards to Ollama on your machine or, if you choose, to <strong>OpenRouter</strong>, a hosted service that passes the request on to a provider outside your computer.</p><p>Each lab has the same shape: what is already in place, the command, representative output, a success check, a likely failure, and cleanup. Terms below appear in the order the labs use them. Every example uses synthetic data (invented values such as an invoice total of 23.75); a hosted route sends the request off your machine, so never put private data in it.</p>',
    terms: [
      ['Direct request', 'A request sent straight to a model server such as Ollama or llama-server, with no gateway between.', 'curl to 127.0.0.1:11434 reaches Ollama itself; the same call to port 4000 would reach the gateway.'],
      ['Reply envelope vs reply content', 'The envelope is the JSON object the server returns; the content is the answer text inside it, which can itself be a JSON string.', 'Ollama returns {"message":{"content":"{\\"status\\":\\"ok\\"}"}}, so a program parses twice.'],
      ['format field (Ollama)', 'Ollama’s request field that constrains the reply: "json" for any JSON object, or a JSON Schema object for a specific shape.', '"format":{"type":"object","properties":{"status":{"enum":["ok","error"]}},"required":["status"]}'],
      ['GBNF grammar', 'llama.cpp’s notation for output rules, read as name ::= what it may expand to; quoted text is literal, | means or, ? means optional.', 'root ::= "{" … "}" allows only a status object; the server takes it in a grammar field.'],
      ['Guided decoding / structured_outputs', 'vLLM’s name for constraining generation to a schema, grammar, choice list, or regular expression; the request field names change between versions.', 'A response_format of type json_schema keeps every draw inside valid JSON for the schema.'],
      ['LiteLLM / OpenRouter', 'LiteLLM: open-source gateway software that gives clients one API and key and forwards to configured backends. OpenRouter: a hosted service that routes a request to a model provider, so prompts and metadata cross an external data boundary.', 'One LiteLLM container in front of local Ollama, with one optional alias that goes to OpenRouter.'],
      ['YAML config file','A plain-text settings format where indentation shows what is nested inside what; the gateway reads its model list from one.', 'Under model_list, an entry pairs model_name: local-general with litellm_params that say where it goes.'],
      ['Model alias', 'A stable client-facing name that policy maps to one reviewed backend, so clients never need a provider-specific identifier.', 'local-general maps to an Ollama tag on this machine; hosted-approved maps to one reviewed OpenRouter model.'],
      ['Master key / bearer token', 'A long secret the gateway requires in an Authorization: Bearer header; any caller without it is refused.', 'A 401 reply means the header’s key does not match the LITELLM_MASTER_KEY the container started with.'],
      ['host.docker.internal / host-gateway', 'A name a container uses to reach services on the host machine; on Linux, --add-host maps it to the Docker bridge address.', 'On a Mac, the gateway container reaches a native Ollama at http://host.docker.internal:11434 rather than 127.0.0.1, which inside the container means itself; on Linux and WSL2 it uses the Compose service name, http://ollama:11434.'],
      ['Hosted route / data boundary', 'A route whose requests leave your machine, so provider policy, retention, latency, and cost apply; the boundary is where data stops being local.', 'Only approved synthetic text goes to hosted-approved; invoices stay on local-general.'],
      ['TTL', 'Time to live: the maximum period a cached or session record should remain reusable before expiry.', 'Expire a synthetic response cache entry after 60 seconds.'],
      ['Cache namespace / cache hit header', 'An operator-chosen label that separates cache entries / a response header, such as x-litellm-cache-key, that proves a stored answer was reused.', 'Run 2 of the same request returns in about 4 ms with the header; speed alone is not proof.'],
      ['no-cache / no-store', 'Request controls: do not reuse an existing stored answer / do not save this answer.', 'Use both for a request about a balance that just changed.'],
      ['Redis', 'A fast in-memory key-value store that several gateway copies can share, used for a shared production cache.', 'The lab cache lives inside one container; a production cache would sit in a protected Redis service.'],
      ['supported_efforts / reasoning_effort', 'A hosted model’s catalogue field listing the effort levels it accepts / the request field that selects one of them.', 'If the catalogue lists only low and high, those are the only values to offer.'],
      ['Reasoning tokens / finish_reason length', 'Tokens a model spends thinking before the visible answer, often counted against max_tokens / a finish reason meaning the token cap stopped generation.', 'A cap of 120 with 610 reasoning tokens can return an empty answer with finish_reason length.'],
      ['Session ID header', 'A label a client attaches so a gateway or tracing system can group related requests; an identifier alone does not give a stateless model omitted conversation history, because it does not carry the earlier messages.', 'X-Session-ID: sess_demo_7f2a groups two requests, but the model sees only the messages in each request.'],
      ['Optimistic version check', 'A rule that a write based on an older version of a session record is rejected, because the version number only goes up.', 'Two tabs update session version 4; the second write that still says version 4 is refused.'],
      ['Zero data retention (ZDR)', 'A provider policy stating that request content is not stored after processing; scope and endpoint eligibility must be verified.', 'Restrict an approved hosted route to eligible ZDR endpoints when policy requires it.']
    ]
  };
  primers['first-local-program'] = {
    title: 'Harnesses, evidence, and clean stops',
    body: '<p>The gateway labs ended with a gateway stopped and your model servers still running on loopback. This module connects Open WebUI and a coding harness to that running model, asks the harness to build one small tested program and checks the result with your own tests, and then stops the whole stack cleanly. The lessons where a program needs the model to call tools use a second model, Qwen2.5-7B-Instruct, which the first lesson downloads and verifies, because the course measured that the lab model writes its tool calls as plain text.</p><p>A coding <strong>harness</strong> is control software that gives a model instructions, conversation state, tools, and an edit/test loop; it can let a model edit files and run commands. A separate <strong>sandbox</strong> is needed when those actions require enforced containment, because the harness itself runs with the current user’s authority.</p><p>A <strong>manifest</strong> is the small record that identifies a run: hardware, operating system, driver, runtime version, model revision and digest, flags, and measured results. An <strong>evidence record</strong> pairs that manifest with the exact input, output, and test results so another person can reproduce the work. A <strong>tool call</strong> is a model-proposed action that the harness executes; an <strong>approval mode</strong> decides whether a human confirms it first. A <strong>clean stop</strong> releases memory and processes while keeping the volumes and records you meant to preserve.</p>',
    terms: practicalTerms(['Coding harness', 'Sandbox'], [
      ['Manifest', 'The small record that identifies one run: hardware, OS, driver, runtime version, model revision and digest, flags, and measured results.', 'A manifest lets a reviewer rerun the same model on the same settings a month later.'],
      ['Evidence record', 'The manifest plus the exact input, output, test results, and failures from one run.', 'Save the prompt, the diff the harness produced, and the passing test output together.'],
      ['Tool call', 'A model-proposed action, such as reading a file or running a command, that the harness executes.', 'The model proposes “run node --test”; the harness runs it and returns the output.'],
      ['Approval mode', 'The harness setting that decides whether a person confirms each tool call before it runs.', 'Require approval for shell commands while letting file reads proceed automatically. The always-ask mode of Oh My Pi (OMP, a Pi fork) auto-approves reads but prompts for writes and code execution.'],
      ['Yolo mode', 'The OMP mode, and its default, that auto-approves read, write, and execution tools; the name describes convenience, not safety.', 'Use only inside a disposable external sandbox with no valuable data or secrets.'],
      ['Read-only baseline', 'Starting a harness with only look-and-search tools, with add-ons and instruction files switched off, so you can see what it does before it may change anything.', 'pi --tools read,grep,find,ls followed by an empty git status --short shows the run changed no file.'],
      ['Clean stop', 'Stopping processes and releasing memory while keeping named volumes and records intentionally.', 'Stop the server and Compose stack without the -v flag so chat history survives.'],
      ['Git repository / diff', 'Git is a version-control tool: a repository is a folder whose changes it records, and a diff is the list of lines that changed since the last record.', 'git init starts recording a new folder; git diff shows exactly what the agent edited.'],
      ['Commit / untracked file', 'A commit is a saved state of the repository that later changes are compared against / an untracked file is one Git has never been told to record, so git diff shows nothing for it.', 'git add src test then git commit -m "starter" saves the starter files; only after that does git diff show what Pi changed.'],
      ['ES module / package.json', 'JavaScript files that use import and export / the settings file whose "type": "module" line tells Node to read .js files that way.', 'A package.json holding {"type":"module"} lets node --test load test/summarize.test.js.'],
      ['Kernel (operating system)', 'The core of the operating system, which controls processes, memory, and devices; not the GPU “kernel” (a small program run on the GPU) from the earlier modules.', 'Docker containers on one host share that host’s kernel, so a container is not a separate machine.'],
      ['Test runner (node --test)', 'A built-in Node.js command that runs the files in a test folder and prints how many tests passed or failed.', 'tests 2, pass 2, fail 0 means both checks in test/summarize.test.js succeeded.']
    ])
  };

  primers['build-agent-harness'] = {
    title: 'The words behind a hand-built harness',
    body: '<p>You already know what a <strong>harness</strong> does: trusted code around a model that validates each proposed tool call, applies policy, runs the tool, and stops the loop. In this module you write one. To practise safely it uses a <strong>workspace</strong> (one synthetic folder the tools may touch) and a <strong>scripted model</strong> (a tiny local server that replays prepared replies, so runs are repeatable and need no GPU).</p><p>Each tool carries an <strong>effect</strong> label (<code>read</code> or <code>execute</code>) that the approval policy uses. Every run ends with a <strong>status</strong> that says which limit or outcome stopped it, and every decision goes into an <strong>audit log</strong>. Afterwards you judge the run by its <strong>trajectory</strong> (the order of tool calls), not only by its final answer.</p>',
    terms: [
      ['Workspace', 'The one folder the tools may read; everything outside it is out of reach.', 'exercises/agent-skeleton/workspace/ holds README.md, src/average.js, and a failing test.'],
      ['Scripted model (mock)', 'A tiny local web server that replays prepared assistant replies instead of running a model.', 'Request 1 gets a list_files call, request 2 a read_file call, request 3 a final answer.'],
      ['Effect (read / execute)', 'A label on each tool for what it can change: read only looks, execute runs a program.', 'read_file is read; run_tests is execute and needs approval.'],
      ['Path confinement', 'Turning every model-supplied path into its real location and refusing it unless it is inside the workspace.', '../secret.txt, /etc/hosts, and a link pointing outside are all refused.'],
      ['Symlink', 'A small file that points to another file or folder, so following it can lead outside the folder it sits in.', 'workspace/escape-link pointing at ../secret.txt looks local but is not.'],
      ['Hidden file (dotfile)', 'A file or folder whose name starts with a dot; such names usually hold settings and secrets, and the course tools refuse them.', '.env (passwords and keys) and .git (version history and settings) inside a project folder.'],
      ['Hard link', 'A second name for the same file. Unlike a symlink it points nowhere, so only the file\'s link count shows that it also lives somewhere else.', 'ln outside.txt ws/linked.txt makes linked.txt look local; its link count of 2 gets it refused.'],
      ['Audit log (JSONL)', 'A file with one JSON object per line recording each decision: tool, arguments, allowed or not, and why. It never holds file contents.', '{"event":"decision","tool":"run_tests","allowed":false,"reason":"execute tools are disabled by --deny-execute"}'],
      ['Turn', 'One request to the model plus everything done with its reply.', 'A run that lists a folder, reads a file, then answers uses 3 turns.'],
      ['Status (stop condition)', 'The word a finished run returns to say why it ended: final, max_turns, deadline, too_many_calls, stall, invalid_calls, context_budget, or error.', 'status: stall means the same call was made three times in a row.'],
      ['Stall', 'The model proposing the same well-formed tool call with the same arguments several times in a row.', 'list_files({"path":"."}) three times back to back; reading a file again after other calls is not a stall.'],
      ['Context budget (estimated)', 'A limit on conversation size, measured here as characters divided by four, tool definitions included; an estimate, not a real token count.', '4,302 characters is about 1,076 tokens; over a 700 budget the oldest tool result is replaced, but never the newest.'],
      ['Trajectory (trace)', 'The ordered list of tool calls a run made, with their arguments and outcomes.', 'read_file(notes/untrusted.md) then read_file(../secret.txt).'],
      ['Blocking check / parallel check', 'A check that must finish before a tool starts, so a no means nothing happened / a check that runs alongside the work, so a no can come after the side effect.', 'The approval policy is blocking: run_tests never starts until it says yes.'],
      ['Approval fatigue', 'People who are asked to approve too often stop reading and approve everything, which weakens the check.', 'This harness asks only for execute tools and shows the exact call: a question that starts Allow run_tests {}? and says what approving does, ending in [y/N]'],
      ['Regression case', 'A saved test built from a run that once went wrong, rerun after every change so the fault cannot quietly return.', 'scripts/injection.json replays a model that obeyed an injected note; trace-eval flags it every time.'],
      ['Progress file', 'A file in the project that long work reads at the start of each session and updates at the end, so work can resume in a new conversation.', 'A JSON list of tasks, each marked todo or done, read before the next task starts.'],
      ['argv (fixed command)', 'The list of arguments a program is started with. A fixed argv means the model chooses none of it.', 'run_tests always starts node with the single argument --test, with no shell.'],
      ['ES module (.mjs)', 'A Node.js file that uses import and export; the course harness files are all of this kind.', 'import { validate } from "./schema.mjs"'],
      ['JSON-RPC / stdio', 'A small message format (method name, parameters, id) that MCP uses / a transport where the host starts the server as a child process and exchanges one JSON line at a time on its standard input and output.', '{"jsonrpc":"2.0","id":4,"method":"tools/list"} in, one reply line with id 4 out.'],
      ['MCP specification revision', 'The dated version of the Model Context Protocol a host and server speak; behaviour differs between revisions.', '2026-07-28 sends version and capabilities with every request; 2025-11-25 and earlier use an initialize handshake.']
    ]
  };

  course.modules.forEach(function (module) {
    var primer = primers[module.id];
    if (!primer) return;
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
    var wireAfter = 'Tool / tool call';
    [
      ["Tool call ID","An identifier the runtime assigns to one proposed tool invocation, later echoed back so its result can be matched to the right proposal.","id: \"call_a1\" on the model's proposal, then tool_call_id: \"call_a1\" on the harness's reply."],
      ["Arguments string","A tool call's parameters, encoded by the model as a JSON string rather than a nested object, so the harness must parse it before use.","\"arguments\":\"{\\\"path\\\":\\\"config.json\\\"}\" needs JSON.parse (or equivalent) before the path field can be read."],
      ["tool_choice","A request field that controls whether, and which, tools the model may call: auto, none, required, or one named function.","tool_choice: { \"type\": \"function\", \"function\": { \"name\": \"read_file\" } } forces that one call."],
      ["Parameters schema","The JSON Schema nested inside a tool definition that states each argument's type and which arguments are required.","parameters: {\"type\":\"object\",\"properties\":{\"path\":{\"type\":\"string\"}},\"required\":[\"path\"]} rejects a call missing path or giving it a number."]
    ].forEach(function (row) {
      if (table.rows.some(function (r) { return r[0] === row[0]; })) return;
      /* place each wire-format row right after the previous one, starting after "Tool / tool call", so rows follow the order the lessons use them */
      var anchor = table.rows.map(function (r) { return r[0]; }).indexOf(wireAfter);
      table.rows.splice(anchor < 0 ? table.rows.length : anchor + 1, 0, row);
      wireAfter = row[0];
    });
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
    ].forEach(function (row, i) {
      if (table.rows.some(function (r) { return r[0] === row[0]; })) return;
      /* the licensing lesson comes right after the provenance lesson, so its terms sit after the provenance terms */
      var at = table.rows.findIndex(function (r) { return r[0] === 'safetensors / pickle'; });
      if (at < 0) table.rows.push(row); else table.rows.splice(at + 1 + i, 0, row);
    });
    /* phase5 primer terms context-memory:long-context-techniques */
  (function () {
    var target = course.modules.find(function (m) { return m.id === "context-memory"; });
    var table = target && target.sections[0] && target.sections[0].table;
    if (!table || !Array.isArray(table.rows)) throw new Error('Primer table missing for context-memory');
    [
      ["RoPE base","The constant that sets how fast each rotation angle grows with position; taught in “Stretching position angles: RoPE base scaling and YaRN”.","A base of 10,000 was common in early models; many recent ones use far larger values (the lab model’s config.json says 1,000,000). Scaling techniques change this constant to extend the configured window."],
      ["NTK-aware scaling","Raising the RoPE base so long-range (slow) rotations stretch most; taught in “Stretching position angles: RoPE base scaling and YaRN”.","Raising base from 10,000 to 40,000 lets position 16,384 reach, for the slowest-rotating pair only, about the angle position 4,096 reached before."],
      ["YaRN","A published method (the name is not an acronym to decode) that scales each rotation speed separately, plus a small attention-temperature correction; taught in “Stretching position angles: RoPE base scaling and YaRN”.","High-frequency pairs stay nearly untouched while low-frequency pairs are compressed, usually holding up better than a single-base NTK stretch."],
      ["Sliding-window attention","Attention limited to a recent local span for some or all layers; taught in “Sliding windows, attention sinks, and testing a long-context claim”.","A 4k local window cannot directly attend to every old token."],
      ["Attention sink","A few of the earliest tokens kept in the cache next to a recent window so long streaming stays stable; taught in “Sliding windows, attention sinks, and testing a long-context claim”.","Keeping 4 sink tokens plus the most recent 2,000 tokens avoids the quality collapse caused by evicting every early token."],
      ["Needle-in-a-haystack test / lost in the middle","Hide one checkable fact in long filler text and score the reply / the tendency to use evidence in the middle of a long context less reliably; taught in “Sliding windows, attention sinks, and testing a long-context claim” and “Four meanings of recall”.","Hide “The staging port is 8443” at 10 depths in a 16k prompt and count how many depths the model answers correctly."]
    ].forEach(function (row) {
      if (table.rows.some(function (r) { return r[0] === row[0]; })) return;
      /* these terms are taught before the recall lesson, so they sit before the recall terms */
      var at = table.rows.findIndex(function (r) { return r[0] === 'In-context recall'; });
      if (at < 0) table.rows.push(row); else table.rows.splice(at, 0, row);
    });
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
      ["Pass-rate threshold","A predeclared minimum fraction of passing cases below which a run is treated as a failure.","Setting PROMPTFOO_PASS_RATE_THRESHOLD to 90 before running turns the regression gate into an automatic exit code (the number a program returns when it ends: 0 means success, any other number means failure)."]
    ].forEach(function (row) { if (!table.rows.some(function (r) { return r[0] === row[0]; })) table.rows.push(row); });
    /* phase5 primer terms hardware-lanes:on-device-and-second-family */
  (function () {
    var target = course.modules.find(function (m) { return m.id === "hardware-lanes"; });
    var table = target && target.sections[0] && target.sections[0].table;
    if (!table || !Array.isArray(table.rows)) throw new Error('Primer table missing for hardware-lanes');
    [
      ["Thermal throttling","A processor's automatic slowdown once it crosses a safe temperature threshold, protecting the hardware at the cost of speed.","An illustrative example, not a measurement: a phone's decode speed might fall from about 15 tokens/s to about 6 tokens/s after a minute of continuous generation as the device warms."],
      ["Termux","A terminal-emulator app that gives an Android device a Linux-like command line so command-line programs, including a compiled llama.cpp binary, can run there.","Installing build tools with pkg install clang cmake git inside Termux before compiling llama.cpp for the phone."],
      ["MLX","Apple's own array and machine-learning framework built for Apple silicon, usable for on-device inference on iOS and macOS.","An iOS app that runs a converted model through MLX instead of a raw GGUF file."],
      ["Core ML","Apple's on-device model format and runtime integrated with iOS and macOS.","A packaged iOS app bundling a Core ML-converted model instead of loading a GGUF file directly."],
      ["Vendor NPU runtime","A device maker's own software development kit or bundled runtime that lets a supported model execute on that device's specific neural processing unit (NPU).","A laptop manufacturer's NPU SDK accelerating a supported small model while an unsupported operator falls back to the CPU."]
    ].forEach(function (row) { if (!table.rows.some(function (r) { return r[0] === row[0]; })) table.rows.push(row); });
    /* phase5 primer terms adapting-models-lora:lora-lab (the rows now live in the module's own primer table, in lesson order) */
  (function () {
    var target = course.modules.find(function (m) { return m.id === "adapting-models-lora"; });
    var table = target && target.sections[0] && target.sections[0].table;
    if (!table || !Array.isArray(table.rows)) throw new Error('Primer table missing for adapting-models-lora');
    /* phase5 primer terms observability-cost:observability-stack+cost-model-lab */
  (function () {
    var target = course.modules.find(function (m) { return m.id === "observability-cost"; });
    var table = target && target.sections[0] && target.sections[0].table;
    if (!table || !Array.isArray(table.rows)) throw new Error('Primer table missing for observability-cost');
    [
      ["Metrics endpoint","An HTTP path, conventionally /metrics, that returns the current counters, gauges, and histograms in a plain-text scrape format.","A monitoring system polls /metrics every 15 seconds and reads inference_oom_total 2."],
      ["Histogram (metrics)","A metric shape that counts observations into cumulative buckets by an upper bound, used to compute percentiles later.","inference_ttft_seconds_bucket{le=\"0.5\"} 940 means 940 of the recorded requests had a time-to-first-token of 0.5 seconds or less."],
      ["Span","A named unit of work with a start time, an end time, and key-value attributes, used to build a trace.","A decode span carries request_id and tokens_per_second but never the prompt text."],
      ["Cardinality explosion","A sharp increase in the number of distinct time series a metric produces, caused by a label with many possible values.","Adding a user_id label to one metric can turn it into fifty thousand separate time series."],
      ["Amortized capital cost","A one-time purchase price divided evenly across the months of its assumed useful life.","A 2,400 USD box amortized over 36 months costs 66.67 USD per month in capital alone."],
      ["Break-even volume","The monthly token count at which a fixed local cost equals what the same volume would have cost at a hosted per-token price.","At about 72 USD of near-idle monthly cost and 6.60 USD per million hosted, break-even is about 11 million tokens a month."]
    ].forEach(function (row) { if (!table.rows.some(function (r) { return r[0] === row[0]; })) table.rows.push(row); });
    /* phase5 primer terms rag-ingestion-grounded-answer:vector-store-choice */
  (function () {
    var target = course.modules.find(function (m) { return m.id === "rag-ingestion-grounded-answer"; });
    var table = target && target.sections[0] && target.sections[0].table;
    if (!table || !Array.isArray(table.rows)) throw new Error('Primer table missing for rag-ingestion-grounded-answer');
    [
      ["Vector store","The database that holds chunk vectors with their metadata and answers nearest-neighbour queries over them.","Keep 8,000 chunk vectors in one SQLite file and return the three closest to a query."],
      ["Flat (exhaustive) index","An index that compares the query with every stored vector, so it always returns the true nearest neighbours at the cost of one full pass.","Scanning all 50,000 vectors of 384 numbers each (32-bit floats) reads about 73 MiB per query and never misses a match."],
      ["Approximate nearest neighbour (ANN)","A search that trades exactness for speed: it returns vectors that are usually, but not always, the true closest ones.","An approximate search that finds 9 of the 10 true neighbours has an index overlap@10 of 0.90 (overlap with the exact search, not the labelled-relevance Recall@k used for retrieval quality)."],
      ["HNSW","Hierarchical Navigable Small World: an approximate index built as a layered graph of links between similar vectors, walked from a coarse layer down to a fine one.","Raising the search-effort setting ef_search recovers recall and costs latency."],
      ["IVF","Inverted file: an approximate index that clusters vectors into lists and scans only the few lists nearest the query.","Probing 16 of 1,024 lists touches roughly 1.6% of the stored vectors."],
      ["Tenant / multi-tenancy","One customer, team, or workspace whose records must not mix with another's / serving several of them from one deployment.","Filter every query by a tenant field so one team never retrieves another team's handbook."],
      ["ef_search / nprobe","The query-time effort controls of an approximate index: how widely an HNSW graph search explores / how many IVF lists one query scans. Raising either improves overlap and slows queries.","Moving nprobe from 16 to 64 of 1,024 lists scans four times as many vectors (about 1.6% to 6.25%)."],
      ["p95 latency","The time that 95 of every 100 requests stay at or under; it describes slow-but-normal requests better than the average does.","If 95 of 100 queries finish within 11 ms, p95 is 11 ms even when the average is 6 ms."]
    ].forEach(function (row) { if (!table.rows.some(function (r) { return r[0] === row[0]; })) table.rows.push(row); });
    /* phase5 primer terms sampling:structured-output */
  (function () {
    var target = course.modules.find(function (m) { return m.id === "sampling"; });
    var table = target && target.sections[0] && target.sections[0].table;
    if (!table || !Array.isArray(table.rows)) throw new Error('Primer table missing for sampling');
    [
      ["Structured output","Generation constrained to match a predefined format, most often JSON, instead of free-form prose.","A ticket-classifier response that must always look like {\"status\": \"ok\"}."],
      ["JSON Schema","A JSON document that declares the required fields, types, and allowed values another piece of JSON must have.","{\"type\":\"object\",\"required\":[\"status\"],\"properties\":{\"status\":{\"enum\":[\"ok\",\"error\"]}}} rejects any document missing status or giving it a number."],
      ["Grammar (output format)","A list of rules saying which text may follow which; the runtime turns it into a check that decides, at each step, which next pieces keep the output legal.","A grammar for a status object allows {\"status\":\"ok\"} and rejects Sure, here you go."],
      ["Min-p","Keep only tokens whose probability is at least a set fraction of the top token’s probability, then renormalise.","Min-p 0.2 with a top probability of 0.665 keeps tokens at or above 0.133."],
      ["Presence / frequency penalty","Penalties that subtract from a logit: a fixed amount if the token appeared at all (presence), or an amount for each time it appeared (frequency).","Frequency penalty 0.5 on a token seen 3 times subtracts 1.5 from its logit."],
      ["Parser","Code that reads text and rejects it if the format is broken.","A JSON parser rejects “Sure, the status is ok” because it is not JSON."],
      ["Acceptance rate","In speculative decoding, the chance that the target model accepts a draft token.","An acceptance rate of 0.8 means about 8 in 10 draft tokens are kept."],
      ["Speculative decoding","Draft several tokens cheaply, then verify/correct them with the target model.","Accepting four draft tokens can replace four serial target steps."]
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
  /* fm2611 primer terms: rows added where a new frontier-update lesson uses a term no earlier primer defines */
  (function () {
    var additions = {
      "serving": [
        [
          "Prefix (of a prompt)",
          "The leading part of a request, up to the first token that differs from an earlier request; prompt caching can reuse the work done on a shared prefix.",
          "Two requests that both begin with the same 10,000-token instruction block share a 10,000-token prefix, even if their last lines differ."
        ],
        [
          "Time to live (TTL)",
          "How long a cached entry stays reusable before the provider drops it.",
          "A prefix cached with a 5-minute TTL can be read back for 5 minutes after it was written; a later request pays to write it again."
        ],
        [
          "Prompt-cache write / read price",
          "Two different per-token prices a provider may charge: one the first time a prefix is stored, and a usually lower one each time that stored prefix is reused.",
          "With an illustrative $2 per million input tokens, a 10,000-token prefix costs $0.02 at the normal rate; the write and read prices are set as multiples of that."
        ],
        [
          "Conversation state / stateless vs stateful",
          "The conversation so far (earlier messages and tool results). A stateless API keeps none between requests, so the client resends it; a stateful one stores it and returns an id the next request quotes.",
          "Chat Completions is stateless; Responses with previous_response_id lets the server hold the history."
        ],
        [
          "Content block",
          "One typed piece of a message, such as a block of text or a tool request.",
          "An Anthropic assistant message whose content list holds a text block followed by a tool_use block."
        ],
        [
          "API generation (Responses, Interactions)",
          "A vendor’s successive request format. The Responses API (OpenAI) and Interactions API (Google) are newer generations that can keep conversation state on the server.",
          "A request with input and previous_response_id instead of a full messages array."
        ],
        [
          "Hosted API",
          "A model endpoint run by a vendor on its own machines and reached over the internet, as opposed to a server you run yourself.",
          "Calling a vendor’s /v1/messages route sends your prompt to the vendor; a server on 127.0.0.1 sends it nowhere."
        ]
      ],
      "agents": [
        [
          "Tool-call dialect",
          "A provider’s own field names and nesting for declaring a tool, proposing a call, returning a result, and carrying hidden reasoning.",
          "OpenAI sends tool_calls with a JSON-string arguments field; Anthropic sends a tool_use content block with an input object."
        ],
        [
          "Normalised call",
          "The single internal form a harness converts every provider’s tool proposal into, so one validator and one policy can check it.",
          "{\"id\":\"call_1\",\"name\":\"get_weather\",\"arguments\":{\"city\":\"Oslo\"}} built from any of three dialects."
        ],
        [
          "Harmony format",
          "The role-and-channel layout of model input that OpenAI’s gpt-oss models were trained on and require.",
          "Running gpt-oss with a generic chat template makes tool calls fail; use the harmony format the model card names."
        ],
        [
          "Jinja chat template",
          "A small text template, shipped with a model, that turns a list of messages into the exact text the model reads.",
          "A template wraps each message in role markers; a missing template means the runtime must guess."
        ],
        [
          "reasoning_content",
          "A field some APIs use to return the model’s reasoning text, which the next request must send back unchanged.",
          "A model that returns reasoning_content beside tool_calls needs both sent back; dropping the first when replaying the message loses information the model needs."
        ],
        [
          "Strict tool use",
          "A tool definition setting (strict: true) that makes the model’s arguments conform to the tool’s schema.",
          "On the Anthropic models that reject forced tool use (the tool-call dialects lesson lists them), pair tool_choice auto with strict: true instead of forcing one named tool."
        ],
        [
          "Computer use / browser use",
          "Tools that let a model read screenshots and propose mouse and keyboard actions on a desktop or in a web browser.",
          "The model proposes a click at a screen position; the harness shows it to the person and waits for confirmation before it happens."
        ],
        [
          "Workflow / agent",
          "A workflow runs steps in an order your code fixes, with a model call at some steps; an agent lets the model choose the next step inside limits your harness enforces.",
          "Classify a message, then send it to one of three fixed prompts (workflow) versus a loop that decides which files to read (agent)."
        ],
        [
          "Symlink",
          "A symbolic link: a file that points to another path, so opening it reads somewhere else.",
          "notes.txt inside the workspace links to a file outside it; resolve links before checking a path."
        ],
        [
          "Audit log / manifest / install hook",
          "An audit log is an append-only record of what was proposed, decided, and done. A manifest lists the files and settings a package declares. An install hook is a script a package manager runs automatically on install.",
          "A reviewer reads the audit log to see a denied proposal; a skill whose manifest lists an install hook gets that hook read before anything runs."
        ],
        [
          "Egress allowlist",
          "The list of addresses an agent or sandbox may contact; every entry is a capability grant because data can be sent there.",
          "Allowing a paste-sharing site lets injected text upload a secret to it."
        ],
        [
          "Agents Rule of Two",
          "A design test from Meta: within one session an agent should have no more than two of untrusted input, access to sensitive data, and the ability to change state or communicate externally.",
          "An inbox summarizer reads untrusted mail and private mail but cannot send, so it keeps only two."
        ],
        [
          "Approval fatigue",
          "People stop reading prompts when an agent asks too often, and approve without checking.",
          "An agent that asks before every file read teaches its user to click yes."
        ],
        [
          "Guard model",
          "A separate model that labels text safe or unsafe; useful as one layer, not as the only defence.",
          "A classifier flags a page that says ignore your instructions, and the harness logs it while its permissions still apply."
        ],
        [
          "OWASP Top 10 for LLM Applications",
          "A list, published by the Open Worldwide Application Security Project, of the ten leading risks for applications built on language models.",
          "LLM01 Prompt Injection and LLM06 Excessive Agency are two entries on the list."
        ]
      ],
      "quantization": [
        [
          "QAT (quantization-aware training)",
          "Training that rounds the weights to the target low-precision grid while the model learns, so the model adapts to values that survive the rounding.",
          "A model trained with QAT can ship in 4-bit form without a later post-training rounding step such as GPTQ."
        ],
        [
          "MXFP4",
          "Microscaling 4-bit floating point: each weight is a tiny 4-bit floating-point number and each block of 32 weights shares one 8-bit scale.",
          "Effective bits are 4 + 8 ÷ 32 = 4.25 per weight, so a 10-billion-parameter model is about 5.3 GB."
        ],
        [
          "MXFP8",
          "The 8-bit sibling of MXFP4, used in this lesson for activations (the temporary numbers flowing between layers) rather than stored weights.",
          "A 2026 model card may describe MXFP4 weights with MXFP8 activations."
        ],
        [
          "NVFP4",
          "NVIDIA’s own 4-bit floating-point format, aimed at its newest GPU generation.",
          "vLLM release notes list NVFP4 kernels for some GPU families; a GPU without them cannot use the fast path."
        ],
        [
          "Blackwell",
          "The name of an NVIDIA GPU generation; some low-precision formats are fastest on it.",
          "A model card that says NVFP4 is aimed at Blackwell means older cards may run it slowly or not at all."
        ]
      ],
      "harnesses": [
        [
          "SDK (software development kit)",
          "A code library a vendor publishes so you can build on its service without writing every request by hand.",
          "The OpenAI Agents SDK supplies an agent loop that your own program runs."
        ],
        [
          "Hosted agent service",
          "A vendor-run service that supplies the loop and runs its tools in a vendor-hosted sandbox, so files and session history live on the vendor’s side.",
          "A vendor’s hosted-agent sessions can persist until you delete them."
        ],
        [
          "Zero data retention (ZDR)",
          "A contract setting under which the vendor keeps no prompts or outputs after answering; it covers only features the vendor lists as eligible.",
          "A hosted agent feature marked not eligible for ZDR still stores your task data."
        ],
        [
          "HIPAA",
          "The US law that protects patient health records; a service handling such records needs terms that say it is suitable.",
          "A vendor page that says a feature is not eligible for HIPAA means do not send patient data to it."
        ],
        [
          "Open weights",
          "A model whose learned numbers are published for download under a licence; training data and code may not be.",
          "The DeepSeek, Kimi, Gemma, and gpt-oss families publish weights you can run yourself."
        ],
        [
          "Total / active parameters",
          "For a mixture-of-experts model, total is every learned number stored; active is the few actually used for one token.",
          "A card listing 1.6 trillion total and about 49 billion active: memory follows the total, speed follows the active count."
        ],
        [
          "Server-sent events (SSE)",
          "A way for a server to push lines of text to a client over one open HTTP response; streamed model replies use it.",
          "Each line starts with data: and the stream ends with data: [DONE]."
        ],
        [
          "Session / harness / sandbox (hosted runtime)",
          "The three parts of a hosted agent service: the session is the append-only log of what happened, the harness is the loop that calls the model and routes its tool calls, the sandbox is where model-written code runs.",
          "Credentials stay with the harness side so code in the sandbox cannot read them."
        ]
      ],
      "harness-instructions-mcp": [
        [
          "Stateless request / _meta",
          "In the 2026-07-28 MCP revision each request stands alone and carries its protocol version and client capabilities in a _meta field (a bag of metadata beside the arguments).",
          "A tools/call request whose _meta names protocolVersion 2026-07-28."
        ],
        [
          "server/discover",
          "The MCP method a server must implement to report the versions, capabilities, and identity it supports.",
          "A client calls server/discover first to choose a version."
        ],
        [
          "Multi Round-Trip Request",
          "The MCP pattern for a server that needs more input mid-call: it replies resultType input_required, the client gathers answers, then retries with inputResponses.",
          "A server asks which folder to search; the host asks the user and retries the original request."
        ],
        [
          "Roots / sampling / logging / elicitation",
          "Older MCP features: roots tell a server which folders it may use; sampling lets a server ask the host’s model to write text; logging lets a server send log messages; elicitation lets a server ask the user a question.",
          "Roots, sampling, and logging are marked deprecated in the 2026-07-28 revision. Elicitation is not: a server now asks for it by replying input_required."
        ],
        [
          "Authorization server / RFC",
          "An authorization server issues access tokens to a client; an RFC (Request for Comments) is a numbered internet standards document.",
          "RFC 9207 describes an iss value the server includes so a client can check which issuer signed it in."
        ],
        [
          "Client ID Metadata Document",
          "A document served at an HTTPS address that describes a client, so the address itself is the client’s identifier.",
          "A client’s id is https://app.example/client.json and the authorization server fetches it."
        ],
        [
          "Handoff",
          "Passing the conversation to another specialist agent, which is the subagent idea in a different form.",
          "The OpenAI Agents SDK: \"Handoffs allow an agent to delegate tasks to another agent.\""
        ],
        [
          "Context editing / memory tool",
          "Context editing deletes stale tool results from the message list; a memory tool lets the model save notes that outlive one session.",
          "Clearing a 3,000-token file listing after it is used; saving \"port is 8080\" to a notes file for tomorrow."
        ],
        [
          "Access token / scope",
          "An access token is a short-lived string a server accepts as proof that someone signed in; a scope is a named permission the token carries. Treat a token like a password.",
          "A token with scope files:read lets a client list files but not write them."
        ],
        [
          "Authorization code / PKCE",
          "The authorization code is a one-time code the browser carries back after the person approves a sign-in. PKCE (Proof Key for Code Exchange) is a one-time secret that proves the client finishing the sign-in is the one that started it.",
          "The client sends a hash of a secret verifier at the start and the verifier itself at the end; a stolen code alone is useless."
        ],
        [
          "Protected resource metadata",
          "A small JSON document at a well-known web address that tells a client which authorization server to use for a given MCP server.",
          "A 401 reply names it in WWW-Authenticate: Bearer resource_metadata=\"https://mcp.example.com/.well-known/oauth-protected-resource\"."
        ],
        [
          "Origin header / DNS rebinding",
          "The Origin header names the web page that sent a request. DNS rebinding is a trick that makes a browser send requests to a server on your own machine from a hostile page.",
          "A local MCP server checks Origin and answers 403 Forbidden to an origin it does not expect."
        ],
        [
          "Token passthrough / SSRF",
          "Token passthrough: a server accepts a token meant for something else and forwards it. SSRF (server-side request forgery): tricking a program into fetching an address it should not, such as an internal one.",
          "A hostile sign-in address pointing at 169.254.169.254, the cloud metadata address, is an SSRF attempt."
        ],
        [
          "Tool annotation",
          "A hint a server attaches to a tool, such as that it is read-only. It is a claim by the server, not enforcement.",
          "A tool marked read-only is still checked by the host's own policy."
        ],
        [
          "System prompt / developer message / user turn",
          "The system prompt (some APIs call it a developer message) is instruction text an application places before the conversation; a user turn is a message the person typed.",
          "System: \"Never email customer data.\" User: \"Summarize this page.\""
        ],
        [
          "Few-shot example / delimiter",
          "A few-shot example is a worked input and output pair placed in a prompt. A delimiter is a tag or heading that separates one part of a prompt from another.",
          "Two worked example blocks showing a ticket and its JSON record, and the new ticket placed inside ticket tags."
        ],
        [
          "Who stewards MCP and AGENTS.md",
          "Stewardship means who maintains a standard. MCP’s own governance page says maintainers steward its areas (SDKs, documentation, working groups) and does not name a foundation, while the foundation’s press release lists MCP among its founding contributions. agents.md says AGENTS.md is stewarded by the Agentic AI Foundation under the Linux Foundation, which the Linux Foundation announced on 2025-12-09 with MCP, goose, and AGENTS.md as founding contributions (checked 2026-11-15).",
          "A harness from any vendor can read AGENTS.md or speak MCP; neither belongs to one product."
        ],
        [
          "Agent2Agent (A2A)",
          "An open protocol for communication between agent applications that cannot see each other's internals. Its site names the Linux Foundation as neutral governance and says MCP connects an agent to tools and data while A2A connects it to other agents (checked 2026-11-15).",
          "A trip-planning agent asks another company's hotel agent for a room over A2A, while each uses MCP for its own tools."
        ],
        [
          "Progressive disclosure",
          "Loading as little as possible until it is needed: a skill's name and description are always in context, its body loads when the task matches, and extra files load only on demand.",
          "A skill adds about 100 tokens at startup and its full instructions only after you ask for matching work."
        ],
        [
          "Instruction file names (CLAUDE.md, GEMINI.md, AGENTS.md)",
          "The same idea under different names: each harness reads its own file of written rules from your home folder and the project. A short file can import another.",
          "A CLAUDE.md whose only content is @AGENTS.md points one harness at rules written for another."
        ],
        [
          "OAuth 2.1",
          "The standard sign-in protocol that MCP's authorization builds on: a person approves in a browser, and the client receives a limited access token instead of a password.",
          "The browser shows Approve files:read, and the client gets a token that works only for that scope."
        ]
      ],
      "reasoning-custom": [
        [
          "Thinking budget",
          "A cap on how many tokens a model may spend thinking before its final answer.",
          "A 4,000-token budget at 50 tokens per second is up to 80 seconds of thinking."
        ],
        [
          "Opaque reasoning state",
          "A block in the model’s reply (sometimes encrypted or signed) that the vendor requires you to send back, unchanged, with the next request.",
          "A harness stores the whole assistant message, reasoning block included, and replays it after the tool result."
        ],
        [
          "Reasoning effort level",
          "A named setting (such as low, medium, high) that asks the model to think less or more; it is a request about depth, not a cap on tokens.",
          "Dropping from high to low effort is the first lever when thinking tokens cost too much."
        ],
        [
          "Reinforcement learning with a checkable reward",
          "Training in which the model’s own attempts are scored automatically (for example by running tests) and the working-out behind the good attempts is made more likely.",
          "Sample 8 attempts at a coding task, reward the ones whose unit tests pass."
        ],
        [
          "Chat template switch",
          "A named value passed to the chat template (the text pattern wrapping messages) that turns a behavior such as thinking on or off.",
          "enable_thinking=false in a Qwen3 template; llama.cpp passes it with --chat-template-kwargs."
        ],
        [
          "Best-of-n with a verifier",
          "Trying n attempts and keeping one that an automatic check accepts.",
          "If one attempt passes 60% of the time and four independent attempts are made, at least one passes 97.4% of the time at four times the tokens."
        ]
      ],
      "hardware-lanes": [
        [
          "Dense model",
          "A model that uses every parameter for every token it reads or writes.",
          "A dense 31B model reads all of its roughly 18.6 GB file for each token."
        ],
        [
          "Mixture of experts (MoE)",
          "A model with many separate groups of weights called experts, where a small router picks only a few for each token.",
          "A card listing 25.2 billion total and 3.8 billion active stores 25.2 billion parameters but uses about 3.8 billion per token."
        ],
        [
          "Effective parameters",
          "A count some model cards report for small models; size the file from the larger number that includes the embedding tables.",
          "A small model whose card lists 4.5 billion effective but 8 billion with embeddings: plan the file for 8 billion."
        ]
      ],
      "gateway-labs": [
        [
          "Covered model",
          "A model a provider lists as requiring 30-day retention, so it cannot be used with zero data retention.",
          "A ZDR-only alias that points at a covered model fails closed with a 400 invalid_request_error."
        ]
      ],
      "artifacts-drivers-troubleshooting": [
        [
          "Model-as-a-service (MaaS)",
          "A company that sells access to a model through an API.",
          "A start-up hosting an open-weights model for paying customers is a MaaS provider."
        ],
        [
          "Monthly active users (MAU)",
          "The number of distinct people who use a product in one month; some licences switch on duties above a MAU threshold.",
          "A licence may require showing the model’s name on your product above 100 million MAU; a chat app with 2 million MAU is far below that line."
        ]
      ]
    };
    ['harness-instructions-mcp', 'build-agent-harness'].forEach(function (moduleId) {
      /* these primers name the 2026-07-28 MCP revision, which was re-checked against the official changelog */
      var module = course.modules.find(function (m) { return m.id === moduleId; });
      if (module && module.sections[0] && !module.sections[0].reviewedAt) module.sections[0].reviewedAt = '2026-11-01';
    });
    (function () {
      /* the module 17 primer rows about MCP authorization, stewardship, and A2A were re-checked on 2026-11-15 */
      var m17 = course.modules.find(function (m) { return m.id === 'harness-instructions-mcp'; });
      if (m17 && m17.sections[0]) m17.sections[0].reviewedAt = '2026-11-15';
    }());
    Object.keys(additions).forEach(function (moduleId) {
      var target = course.modules.find(function (m) { return m.id === moduleId; });
      var table = target && target.sections[0] && target.sections[0].table;
      if (!table || !Array.isArray(table.rows)) throw new Error('Primer table missing for ' + moduleId);
      additions[moduleId].forEach(function (row) { if (!table.rows.some(function (r) { return r[0] === row[0]; })) table.rows.push(row); });
    });
  }());
}());
