/* Plain-language mathematical notation, loaded after the term-first primers. */
(function () {
  'use strict';

  var course = window.LOCAL_AI_COURSE;
  if (!course || !Array.isArray(course.modules)) throw new Error('Load all curriculum data before course-data-math-notes.js');

  function moduleById(id) {
    var module = course.modules.find(function (candidate) { return candidate.id === id; });
    if (!module) throw new Error('Missing module for mathematical notes: ' + id);
    return module;
  }

  function insertAfterPrimer(moduleId, section) {
    var module = moduleById(moduleId);
    if (module.sections.some(function (candidate) { return candidate.id === section.id; })) return;
    var primerIndex = module.sections.findIndex(function (candidate) { return candidate.id === 'primer'; });
    module.sections.splice(primerIndex >= 0 ? primerIndex + 1 : 0, 0, section);
  }

  insertAfterPrimer('tensors', {
    id: 'notation-basics',
    title: 'How to read an equation without guessing',
    body: '<p>An equation is a compressed sentence. Letters name quantities, symbols describe operations, and subscripts or superscripts add detail. The letters are labels, not magic: an author could rename <code>X</code> to <code>input</code> without changing the calculation. This course follows common conventions—uppercase letters often name matrices, lowercase letters often name single numbers or vectors, and Greek letters often name adjustable constants—but the definition beside a formula always wins.</p><p>Read in layers. First ask what the left side represents. Next identify each symbol on the right. Then check the order of operations: brackets first, then powers and roots, then multiplication or division, then addition or subtraction. Finally check shapes and units. A formula can look plausible while multiplying incompatible shapes or mixing tokens, bytes, and seconds.</p><p><strong>Practical example:</strong> <code>X ∈ ℝ^(2×3)</code> says “X is a two-row, three-column matrix of real numbers.” It describes the kind and shape of X; it does not say that X equals 2×3.</p>',
    callout: {
      type: 'definition',
      title: 'You never need to decode notation silently',
      body: 'Every formal equation in this course now includes a spoken reading, a symbol-by-symbol key, a shape or unit check, and a worked example. Open “Decode this notation” beneath the equation whenever a mark is unfamiliar.'
    },
    table: {
      headers: ['Mark', 'Say it aloud', 'What it means', 'Practical example'],
      rows: [
        ['a = b', '“a equals b”', 'Both sides describe the same value. The left side commonly names the result.', 'Y = XW names the result of multiplying X by W.'],
        ['x ∈ ℝ', '“x is in the real numbers”', 'The symbol ∈ means “belongs to.” ℝ means ordinary real-valued numbers, including positive, negative, and fractional values.', '−1.5, 0, and 3.2 are all in ℝ.'],
        ['X ∈ ℝ^(B×K)', '“X is a B by K real matrix”', 'The superscript here describes shape: B rows by K columns. × is read “by” inside a shape.', 'B=2 and K=3 means two rows and three columns.'],
        ['xᵢ or Hₖᵥ', '“x sub i” or “H sub k-v”', 'A subscript selects or labels a component. It is not ordinary multiplication.', 'In zero-indexed code x₃ is the fourth item; in one-indexed mathematics it is the third. Always check the convention.'],
        ['x² or Kᵀ', '“x squared” or “K transpose”', 'A superscript can mean a power or a transformation. T means transpose: exchange rows and columns.', 'If K is 5×8, Kᵀ is 8×5.'],
        ['Σᵢ xᵢ', '“sum x sub i over i”', 'Capital sigma, Σ, means add a sequence of terms. The index i tells which positions to visit.', 'For x=[2,3,4], Σᵢxᵢ = 2+3+4 = 9.'],
        ['√x', '“square root of x”', 'The nonnegative number that gives x when multiplied by itself.', '√64 = 8 because 8×8 = 64.'],
        ['q·d or XW', '“q dot d” or “X times W”', 'A centered dot means multiplication or a vector dot product. Adjacent matrix names usually mean matrix multiplication.', '[1,2]·[3,4] = 1×3 + 2×4 = 11.'],
        ['||q||₂', '“the L-two norm of q”', 'The Euclidean length of a vector: square entries, add them, then take the square root.', '||[3,4]||₂ = √(3²+4²) = 5.'],
        ['a ≤ b and a ≈ b', '“a is at most b” and “a is approximately b”', '≤ is an exact upper-bound claim. ≈ signals a useful approximation, not exact equality.', '3 ≤ 5 is exact; 1/3 ≈ 0.333 is rounded.'],
        ['f(x) and [a,b]', '“f of x” and “the list a, b”', 'Parentheses after a name mean apply a function. Square brackets often hold a vector, list, matrix, or index.', 'round(2.7)=3; [10,20] is a two-value vector.'],
        ['min(a,b)', '“the minimum of a and b”', 'Choose the smaller value.', 'min(60,80)=60.'],
        ['θ, τ, ε, η', '“theta, tau, epsilon, eta”', 'Greek letters are names, commonly used for parameters or small constants. Their nearby definition matters more than the letter.', 'τ can name temperature; ε can name a tiny stabilizing value.']
      ]
    }
  });

  insertAfterPrimer('learning-loss-gradients-adaptation', {
    id: 'notation-training',
    title: 'Training notation, decoded before the calculus',
    body: '<p>Training sections compress repeated ideas into calculus notation. A <strong>derivative</strong> asks how much one quantity changes when another changes a tiny amount. A <strong>gradient</strong> collects that answer for every adjustable model parameter. You can follow the mechanics without doing symbolic calculus: track which value depends on which earlier value, then follow those dependencies backward.</p><p><strong>Practical example:</strong> if increasing one weight by 0.01 raises loss by about 0.02, the local slope is about 0.02÷0.01 = 2. An optimizer normally moves the weight in the opposite direction because training tries to reduce loss.</p>',
    table: {
      headers: ['Notation', 'Plain-language reading', 'Meaning in this module'],
      rows: [
        ['L', '“loss”', 'One score for how poorly the prediction matches the training target; lower is the optimization goal.'],
        ['pᵢ and zᵢ', '“p sub i” and “z sub i”', 'Probability and raw logit for candidate i. The same i refers to the same candidate in both lists.'],
        ['exp(z) or eᶻ', '“e to the z”', 'The exponential function. It always produces a positive value and turns logit differences into probability ratios.'],
        ['log(x) or ln(x)', '“the natural logarithm of x”', 'The inverse of exp for the natural base e. In cross-entropy, a small correct-answer probability becomes a large penalty.'],
        ['∂L/∂w', '“partial L with respect to w”', 'How sensitive loss L is to a tiny change in weight w while tracking the computation around the current values.'],
        ['θ ← θ − ηg', '“replace theta with theta minus eta times g”', 'An update rule. ← means assign a new value; θ is the parameter collection, g its gradient, and η the learning rate.'],
        ['mₜ, vₜ, β₁, β₂', '“m and v at step t; beta one and beta two”', 'Adam’s running first- and second-moment estimates and their decay controls. These are optimizer state, not model inputs.'],
        ['m̂ and v̂', '“m hat and v hat”', 'A hat marks a corrected or estimated version of a quantity. Here it means bias-corrected moment estimates.'],
        ['ΔW = BA', '“delta W equals B times A”', 'Δ means a change. LoRA represents a weight update as two smaller matrix products.'],
        ['r ≪ min(d,k)', '“r is much smaller than the smaller of d and k”', '≪ is a qualitative “much less than” relation. A low rank r keeps the adapter compact.']
      ]
    },
    callout: {
      type: 'definition',
      title: 'Arrows are operations, not decoration',
      body: 'A right arrow such as input → output shows flow. The assignment arrow ← means “replace the value on the left.” A partial-derivative mark ∂ describes sensitivity. Read each differently.'
    }
  });

  insertAfterPrimer('rag-ingestion-grounded-answer', {
    id: 'notation-retrieval',
    title: 'How to read retrieval metrics',
    body: '<p>Retrieval metrics describe positions in a ranked list. The suffix <code>@k</code> means “inspect only the first k results.” A vertical-bar pair around a set, such as <code>|R|</code>, means the number of items in that set. These scores measure retrieval behavior on labelled examples; they are not probabilities that an answer is true.</p><p><strong>Practical example:</strong> suppose three chunks are known to be relevant and the first five retrieved results contain two of them. Recall@5 is 2÷3 ≈ 0.667, or 66.7%. It does not tell you whether the generator cited those chunks correctly.</p>',
    table: {
      headers: ['Notation', 'Read it as', 'Concrete meaning'],
      rows: [
        ['Recall@k', '“recall at k”', 'Relevant items found in the first k results divided by all labelled relevant items.'],
        ['|R|', '“the size of set R”', 'The count of known relevant items in R, not the visual length of a vector.'],
        ['1/rank', '“one divided by the rank”', 'A reciprocal-rank score: first place gives 1, second gives 1/2, and tenth gives 1/10.'],
        ['log₂(rank+1)', '“log base two of rank plus one”', 'A discount that reduces credit for useful results appearing farther down the list.'],
        ['q·d', '“q dot d”', 'Pairwise multiply-and-sum between query vector q and document vector d.'],
        ['1 − cos(q,d)', '“one minus cosine similarity”', 'A distance convention where a smaller number means vectors point in more similar directions.']
      ]
    }
  });

  var notes = {
    'tensors/shapes/Dense layer': {
      read: 'Y equals X multiplied by W, then b is added.',
      shape: 'If X is B×K, W is K×N, and b has N entries, Y is B×N. The two K dimensions must match. The same b is added to every row; that reuse is called broadcasting.',
      symbols: [
        ['Y', 'The output matrix produced by this layer.'],
        ['=', 'The expression on the right defines the result named on the left.'],
        ['X', 'The input matrix: B rows of examples or tokens, each with K features.'],
        ['W', 'The learned weight matrix that maps K input features to N output features.'],
        ['XW', 'Matrix multiplication: dot each row of X with each output column of W.'],
        ['+', 'Add the next quantity.'],
        ['b', 'A learned bias vector with one value per output feature.']
      ],
      example: 'Let X have shape 2×3 and W have shape 3×4. XW has shape 2×4. Adding a four-value bias b keeps the result Y at 2×4.'
    },
    'transformer/norm/RMS': {
      read: 'The root-mean-square of x equals the square root of: one divided by d, times the sum of every x sub i squared, plus epsilon.',
      shape: 'x is a vector with d entries. Squaring, summing, averaging, and taking the root produce one nonnegative scalar. ε has squared-value units inside the root and prevents an exact zero denominator later.',
      symbols: [
        ['RMS(x)', 'Apply the root-mean-square function to vector x.'],
        ['√', 'Take the nonnegative square root of everything inside the following brackets.'],
        ['d', 'The number of entries, or hidden features, in x.'],
        ['1/d', 'Divide by the number of entries to form a mean.'],
        ['Σᵢ', 'Add the following term for every index i.'],
        ['xᵢ²', 'Take entry i of x and multiply it by itself.'],
        ['ε', 'Epsilon: a very small positive constant used for numerical stability.']
      ],
      example: 'For x=[3,4], d=2, and ε≈0: RMS(x)=√((3²+4²)/2)=√12.5≈3.536.'
    },
    'tokens/embed/Lookup': {
      read: 'The initial hidden vector at position t equals the embedding-table row selected by the token ID at position t.',
      shape: 'If E has V rows and d columns, one lookup returns a length-d vector. t selects a sequence position; token_t supplies a row number from 0 through V−1.',
      symbols: [
        ['h₀', 'Hidden representation at layer zero, before transformer blocks process it.'],
        ['[t]', 'Select sequence position t. Brackets mean indexing here.'],
        ['E', 'The learned embedding table with one row per vocabulary token ID.'],
        ['token_t', 'The integer token ID stored at sequence position t.'],
        ['E[token_t]', 'Select one row; this is a lookup, not a search over text.']
      ],
      example: 'If the tokenizer assigns ID 42 at position 3, then h₀[3]=E[42]: copy row 42 of the embedding table as that position’s starting vector.'
    },
    'tokens/rope/Rotation': {
      read: 'R of theta equals a two-by-two matrix: cosine theta, negative sine theta; then sine theta, cosine theta.',
      shape: 'R(θ) is a 2×2 matrix. Multiplying it by one pair of coordinates returns another two-value vector with the same Euclidean length, apart from rounding.',
      symbols: [
        ['R(θ)', 'A rotation matrix controlled by angle θ, pronounced “theta.”'],
        ['[[…],[…]]', 'Two matrix rows; commas separate entries.'],
        ['cos θ', 'The cosine of angle θ.'],
        ['sin θ', 'The sine of angle θ.'],
        ['−sin θ', 'Negate the sine value; this sign makes the transform a rotation.']
      ],
      example: 'At θ=90°, cosθ=0 and sinθ=1. Multiplying R(θ) by [1,0] gives [0,1]: the point rotates one quarter-turn without changing length.'
    },
    'attention/math/Attention': {
      read: 'A equals softmax of Q times K transpose, divided by the square root of d sub k, plus mask M; then that result multiplies V.',
      shape: 'For T query positions and S source positions, QKᵀ makes a T×S score matrix. Softmax preserves T×S. Multiplying by V, shaped S×dᵥ, produces A shaped T×dᵥ.',
      symbols: [
        ['A', 'The attention output vectors, not the raw attention probabilities.'],
        ['Q', 'Query vectors: what each current position is looking for.'],
        ['Kᵀ', 'Key matrix transposed so queries can be dotted with every key.'],
        ['QKᵀ', 'All query–key dot-product scores.'],
        ['√dₖ', 'Square root of key width; dividing by it controls score magnitude.'],
        ['M', 'A mask added to scores; forbidden positions receive a very negative value.'],
        ['softmax(…)', 'Convert each allowed score row into nonnegative weights that sum to one.'],
        ['V', 'Value vectors containing information that the weights will mix.']
      ],
      example: 'For one query with scaled scores [1,0] and scalar values [10,20], softmax gives about [0.731,0.269]. The mixed output is 0.731×10+0.269×20≈12.69.'
    },
    'kv/formula/KV cache': {
      read: 'Cache bytes C equal two times layers L, tokens T, key/value heads H sub k-v, head width D, and bytes per stored number B.',
      shape: 'Every factor is a count except B, which is bytes per element. Multiplying them yields bytes. The leading 2 stores both a key and a value.',
      symbols: [
        ['C', 'Total KV-cache capacity in bytes for one sequence.'],
        ['2', 'One copy for keys plus one copy for values.'],
        ['L', 'Number of transformer layers.'],
        ['T', 'Number of cached token positions.'],
        ['Hₖᵥ', 'Number of key/value heads per layer.'],
        ['D', 'Number of values in one attention head.'],
        ['B', 'Bytes used by one stored value, such as 2 for FP16.'],
        ['Adjacent letters', 'Multiplication; 2LTHₖᵥDB means multiply all factors.']
      ],
      example: 'With L=32, T=4096, Hₖᵥ=8, D=128, and B=2: C=2×32×4096×8×128×2=536,870,912 bytes, or 512 MiB.'
    },
    'sampling/logits/Temperature': {
      read: 'Probability p sub i equals softmax applied to logit z sub i divided by temperature tau.',
      shape: 'z and p each have one entry per candidate token. Softmax returns nonnegative probabilities whose sum is one. τ is one positive scalar and has no physical unit.',
      symbols: [
        ['pᵢ', 'The resulting probability of candidate token i.'],
        ['zᵢ', 'The model’s raw score, or logit, for token i.'],
        ['τ', 'Tau: the temperature value.'],
        ['zᵢ/τ', 'Scale every logit by dividing it by the same temperature.'],
        ['softmax', 'Exponentiate and normalize the full logit list into probabilities.']
      ],
      example: 'For logits [2,1] at τ=1, probabilities are about [0.731,0.269]. At τ=0.5 they sharpen to about [0.881,0.119]; the leading token stays the same.'
    },
    'quantization/mechanics/Uniform quantization': {
      read: 'x hat equals scale s times x divided by s, rounded to the nearest integer.',
      shape: 'x, x̂, and s are scalar values in this simplified example. x̂ has the same unit as x. The intermediate rounded value is an integer grid code.',
      symbols: [
        ['x', 'The original higher-precision value.'],
        ['x̂', '“x hat”: the reconstructed approximation of x.'],
        ['s', 'A positive scale giving the distance between representable grid levels.'],
        ['x/s', 'Convert the original value into grid coordinates.'],
        ['round(…)', 'Choose the nearest integer grid point.'],
        ['s·', 'Multiply the integer code by the scale to reconstruct an approximate real value.']
      ],
      example: 'For x=0.73 and s=0.1: x/s=7.3, round(7.3)=7, and x̂=0.1×7=0.7. Using the convention error = x̂ − x, the quantization error is 0.7 − 0.73 = −0.03.'
    },
    'operations/sizing/KV budget': {
      read: 'Total KV memory equals concurrent sequences N times tokens T times the per-token key-and-value storage across every layer and head.',
      shape: 'N, T, L, Hₖᵥ, and D are counts; B is bytes per element. The complete result Mₖᵥ is bytes across all active sequences.',
      symbols: [
        ['Mₖᵥ', 'Total memory occupied by active KV caches.'],
        ['N', 'Number of active sequences, or concurrency.'],
        ['T', 'Cached tokens per sequence in this equal-length estimate.'],
        ['(…)', 'Calculate the grouped per-token storage before multiplying by N and T.'],
        ['2LHₖᵥDB', 'Keys plus values across layers, KV heads, head width, and bytes per value.'],
        ['·', 'Multiply the factors.']
      ],
      example: 'If one token costs 128 KiB, N=8, and T=4096, total KV memory is 8×4096×128 KiB=4 GiB, before allocator overhead and uneven sequence lengths.'
    },
    'context-memory/budget/Budget': {
      read: 'System plus history plus tool results plus retrieved evidence plus reserved output must be less than or equal to context window W.',
      shape: 'Every term is measured in tokens. Adding values with the same unit produces tokens, so the comparison with W is meaningful.',
      symbols: [
        ['S', 'System and developer instruction tokens.'],
        ['H', 'Conversation-history tokens retained for this request.'],
        ['T', 'Tool-call and tool-result tokens. T means tools here, not token positions.'],
        ['R', 'Retrieved evidence tokens.'],
        ['O', 'Space reserved for the model’s output.'],
        ['≤', 'Less than or equal to; exactly filling the window is allowed mathematically, though operational headroom is safer.'],
        ['W', 'The configured maximum context-window size in tokens.']
      ],
      example: 'With W=8192 and S=800, H=1500, T=1200, R=2700, the input uses 6200 tokens. At most 1992 remain for O; reserving 1500 leaves 492 tokens of headroom.'
    },
    'reasoning-custom/compute/Reasoning cost': {
      read: 'Cost C is approximately the number of calls times the input, thinking, and output work, times a price.',
      shape: 'This is a planning approximation, not a billing formula. Real systems may price input, cached input, reasoning, output, and tool calls differently. Keep every term in compatible token-cost units before multiplying.',
      symbols: [
        ['C', 'Estimated total compute cost or token-cost proxy.'],
        ['≈', 'Approximately equal; omitted details can materially affect the real result.'],
        ['n_calls', 'Number of model invocations, including retries or verification calls.'],
        ['input', 'Tokens supplied to the model for each call.'],
        ['thinking', 'Internal reasoning-token budget or another measured inference-compute proxy.'],
        ['output', 'Tokens emitted by the model.'],
        ['price', 'A simplified rate applied to the combined work; use separate current rates in a real estimate.'],
        ['·', 'Multiply. Parentheses mean add their contents first.']
      ],
      example: 'Three calls with 5,000 input, 2,000 thinking, and 1,000 output token-equivalents each represent 3×8,000=24,000 token-equivalents before applying category-specific rates.'
    },
    'learning-loss-gradients-adaptation/cross-entropy/Stable loss': {
      read: 'Loss L equals negative target logit z sub y, plus the logarithm of the sum, over every candidate j, of exp z sub j.',
      shape: 'z has one logit per vocabulary item. y is one target index. Summing over j and taking log produces a scalar; subtracting z_y leaves one scalar loss.',
      symbols: [
        ['L', 'Cross-entropy loss for this target position. Smaller means more probability on the correct token.'],
        ['z_y', 'The raw logit assigned to the correct target token y.'],
        ['−z_y', 'Subtract the target’s score.'],
        ['Σ_j', 'Add one term for every vocabulary candidate indexed by j.'],
        ['exp(z_j)', 'Raise the natural base e to candidate j’s logit, producing a positive value.'],
        ['log', 'Natural logarithm; stable software computes this log-sum-exp without creating enormous intermediate values.'],
        ['j versus y', 'j visits every candidate; y identifies the one correct candidate.']
      ],
      example: 'For logits [2,1,0] and target y=dog at index 1: L=−1+log(e²+e¹+e⁰)≈−1+2.4076=1.4076 nats. A nat is the information unit of the natural logarithm; 1 nat ≈ 1.443 bits, so this loss is about 2.03 bits.'
    },
    'rag-ingestion-grounded-answer/embeddings/Cosine': {
      read: 'Similarity s of query q and document d equals their dot product divided by the product of their L-two lengths.',
      shape: 'q and d must be nonzero vectors of the same length. Dot product and both norms are scalars, so the result is one unitless score from −1 to 1.',
      symbols: [
        ['s(q,d)', 'The similarity function applied to query vector q and document vector d.'],
        ['q·d', 'Dot product: multiply matching entries, then add the products.'],
        ['||q||₂', 'Euclidean, or L2, length of q.'],
        ['||d||₂', 'Euclidean length of d.'],
        ['/', 'Divide the dot product by the product of the two lengths.'],
        ['Juxtaposed norms', '||q||₂||d||₂ means multiply the two scalar lengths.']
      ],
      example: 'For q=[1,0] and d=[0.8,0.6], q·d=0.8 and both lengths are 1, so cosine similarity is 0.8÷(1×1)=0.8.'
    },
    'performance-engineering-profiling/roofline/Roofline bound': {
      read: 'Achieved performance P is at most the smaller of peak compute P peak and arithmetic intensity I times memory bandwidth B-W.',
      shape: 'I is operations per byte and BW is bytes per second, so I×BW is operations per second. P_peak and I×BW therefore have matching units and can be compared.',
      symbols: [
        ['P', 'Achieved performance, such as floating-point operations per second.'],
        ['≤', 'Cannot exceed the ceiling on the right.'],
        ['min(a,b)', 'Choose whichever of a and b is smaller.'],
        ['P_peak', 'Maximum compute-throughput ceiling for the relevant operation and dtype.'],
        ['I', 'Arithmetic intensity: useful operations divided by bytes moved.'],
        ['BW', 'Sustained memory bandwidth in bytes per second.'],
        ['I·BW', 'The bandwidth-imposed compute ceiling; units cancel to operations per second.']
      ],
      example: 'If P_peak=60 TFLOP/s, I=100 FLOP/byte, and BW=800 GB/s, then I×BW=80 TFLOP/s. min(60,80)=60, so compute caps performance at 60 TFLOP/s.'
    }
  };

  var found = {};
  course.modules.forEach(function (module) {
    module.sections.forEach(function (section) {
      (section.equations || []).forEach(function (equation) {
        var key = module.id + '/' + section.id + '/' + equation.label;
        var note = notes[key];
        if (!note) throw new Error('Equation needs plain-language notation notes: ' + key);
        Object.keys(note).forEach(function (property) { equation[property] = note[property]; });
        found[key] = true;
      });
    });
  });

  Object.keys(notes).forEach(function (key) {
    if (!found[key]) throw new Error('Mathematical note does not match an equation: ' + key);
  });
  /* phase5 math note context-memory:long-context-techniques */
  insertAfterPrimer("context-memory", {"id":"long-context-techniques","title":"RoPE base scaling","body":"<p>Read aloud: theta equals position divided by base to the power of two i over d. Position is the token's position in the sequence; i indexes which of the d/2 rotation pairs this is, from 0 (fastest-rotating) up to d/2 minus 1 (slowest-rotating); d is the size of the vector being rotated; base is a large constant fixed at training time, commonly ten thousand. Worked example: for the slowest pair, i is d/2 minus 1, so 2i/d is just under 1; take it as 1 for illustration. With base = 10,000, position 4,096 then gives theta ≈ 4,096 / 10,000^1 = 0.4096 radians. Scaling base by 4, to 40,000, and moving to position 16,384 gives theta ≈ 16,384 / 40,000^1 = 0.4096 radians again: the same angle at four times the position. That match is the mechanism NTK-aware scaling uses to extend the configured window while keeping the slowest dimension's phase near its trained range.</p>"});

  /* phase5 math note learning-loss-gradients-adaptation:lora-lab */
  insertAfterPrimer("learning-loss-gradients-adaptation", {"id":"lora-lab","title":"Counting an adapter's parameters from its shapes","body":"<p>The module already writes the LoRA update as <code>ΔW=BA</code> with <code>B∈R^{d×r}</code> and <code>A∈R^{r×k}</code>. Read those aloud as \"B is a d-by-r matrix\" and \"A is an r-by-k matrix\", where <code>k</code> is how many numbers go into the layer, <code>d</code> is how many come out, and <code>r</code> is the rank. Counting entries gives <code>d·r + r·k</code>, which factors to <code>r·(d+k)</code>: the rank multiplied by the sum of the two widths, not their product.</p><p>Check the units and a small case. The frozen matrix <code>W</code> holds <code>d·k</code> numbers; the adapter holds <code>r·(d+k)</code>, so with d=k=896 and r=8 the adapter is 8×1,792 = 14,336 against 896×896 = 802,816 — about 1.8% as many numbers. A whole run adds these up across every adapted matrix and layer: 14,336 for q_proj plus 8,192 for v_proj is 22,528 per layer, and 22,528×24 = 540,672 parameters. At four bytes each that is 2,162,688 bytes, which is why the saved adapter file should be about 2 MiB and not 20.</p>"});

  /* phase5 math note rag-ingestion-grounded-answer:vector-store-choice */
  insertAfterPrimer("rag-ingestion-grounded-answer", {"id":"vector-store-choice","title":"Why L2 distance and cosine similarity agree on unit vectors","body":"<p>Read <code>‖q−d‖</code> aloud as \"the length of the vector q minus d\": the straight-line, or L2, distance between the two points. Squaring it expands to <code>‖q‖² + ‖d‖² − 2·(q·d)</code>. If both vectors have been scaled to length 1, then <code>‖q‖² = ‖d‖² = 1</code> and the dot product is exactly the cosine similarity, so the whole expression collapses to <code>‖q−d‖² = 2 − 2·cos(q,d)</code>.</p><p>Because that formula only ever decreases as the cosine increases, sorting by L2 distance and sorting by cosine similarity produce the same order — but only after normalization. Check it on the lesson's vectors: q=(1,2) and d=(2,1) have cosine 0.8, so the squared distance is 2 − 2×0.8 = 0.4 and the distance is √0.4 ≈ 0.6325. Left unnormalized, the same pair sits √2 ≈ 1.4142 apart while a longer, better-aligned vector can look farther away, which is how a store's default metric silently reverses a ranking.</p>"});

}());
