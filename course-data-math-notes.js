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

  /* Place a notation page right before the first lesson that uses its symbols. */
  function insertAfterSection(moduleId, afterSectionId, section) {
    var module = moduleById(moduleId);
    if (module.sections.some(function (candidate) { return candidate.id === section.id; })) return;
    var anchor = module.sections.findIndex(function (candidate) { return candidate.id === afterSectionId; });
    if (anchor < 0) throw new Error('Missing anchor section ' + afterSectionId + ' in ' + moduleId);
    module.sections.splice(anchor + 1, 0, section);
  }

  insertAfterPrimer('tensors', {
    id: 'notation-basics',
    title: 'How to read an equation without guessing',
    body: '<p>An equation is a compressed sentence. Letters name quantities, symbols describe operations, and subscripts or superscripts add detail. The letters are labels, not magic: an author could rename <code>X</code> to <code>input</code> without changing the calculation. This course follows common conventions—uppercase letters often name matrices, lowercase letters often name single numbers or vectors, and Greek letters often name adjustable constants—but the definition beside a formula always wins.</p><p>Read in layers. First ask what the left side represents. Next identify each symbol on the right. Then check the order of operations: brackets first, then powers and roots, then multiplication or division, then addition or subtraction. Finally check shapes and units. A formula can look plausible while multiplying incompatible shapes or mixing tokens, bytes, and seconds.</p><p><strong>Practical example:</strong> <code>X ∈ ℝ^(2×3)</code> says “X is a two-row, three-column matrix of real numbers.” It describes the kind and shape of X; it does not say that X equals 2×3.</p><p><strong>You only need these three for the next lesson:</strong> <code>a = b</code>, the shape mark <code>X ∈ ℝ^(B×K)</code>, and the product <code>XW</code>. The first four rows of the table below cover them (the <code>x ∈ ℝ</code> row explains symbols inside the shape mark); the rows after the first marker appear later in this module, and the rows after the second marker are not needed until a later module.</p>',
    callout: {
      type: 'definition',
      title: 'You never need to decode notation silently',
      body: 'Every boxed equation in this course includes a spoken reading, a symbol-by-symbol key, a shape or unit check, and a worked example; open “Decode this notation” beneath the equation whenever a mark is unfamiliar. A formula written inside a lesson paragraph is read aloud in that paragraph.'
    },
    table: {
      headers: ['Mark', 'Say it aloud', 'What it means', 'Practical example'],
      rows: [
        ['a = b', '“a equals b”', 'Both sides describe the same value. The left side commonly names the result.', 'Y = XW names the result of multiplying X by W.'],
        ['x ∈ ℝ', '“x is in the real numbers”', 'The symbol ∈ means “belongs to.” ℝ means ordinary real-valued numbers, including positive, negative, and fractional values.', '−1.5, 0, and 3.2 are all in ℝ.'],
        ['X ∈ ℝ^(B×K)', '“X is a B by K real matrix”', 'The superscript here describes shape: B rows by K columns. × is read “by” inside a shape.', 'B=2 and K=3 means two rows and three columns.'],
        ['q·d or XW', '“q dot d” or “X times W”', 'A centered dot means multiplication or a vector dot product. Adjacent matrix names usually mean matrix multiplication.', '[1,2]·[3,4] = 1×3 + 2×4 = 11.'],
        ['Used later in this module', '(group marker)', 'The rows below appear in the shapes, numerical-formats, and bandwidth lessons, but you can read those lessons with only the four rows above.', 'Come back here when one of these marks looks unfamiliar.'],
        ['f(x) and [a,b]', '“f of x” and “the list a, b”', 'Parentheses after a name mean apply a function. Square brackets often hold a vector, list, matrix, or index.', 'round(2.7)=3; [10,20] is a two-value vector.'],
        ['x² or Kᵀ', '“x squared” or “K transpose”', 'A superscript can mean a power or a transformation. T means transpose: exchange rows and columns.', 'If K is 5×8, Kᵀ is 8×5.'],
        ['xᵢ or Hₖᵥ', '“x sub i” or “H sub k-v”', 'A subscript selects or labels a component. It is not ordinary multiplication.', 'In zero-indexed code x₃ is the fourth item; in one-indexed mathematics it is the third. Always check the convention.'],
        ['a ≤ b and a ≈ b', '“a is at most b” and “a is approximately b”', '≤ is an exact upper-bound claim. ≈ signals a useful approximation, not exact equality.', '3 ≤ 5 is exact; 1/3 ≈ 0.333 is rounded.'],
        ['You will meet these later', '(group marker)', 'Nothing in this module uses the rows below. Later modules (the transformer, attention, and training modules among them) introduce each one again beside the equation that needs it.', 'Skip them now; return when an equation uses one.'],
        ['Σᵢ xᵢ', '“sum x sub i over i”', 'Capital sigma, Σ, means add a sequence of terms. The index i tells which positions to visit.', 'For x=[2,3,4], Σᵢxᵢ = 2+3+4 = 9.'],
        ['√x', '“square root of x”', 'The nonnegative number that gives x when multiplied by itself.', '√64 = 8 because 8×8 = 64.'],
        ['||q||₂', '“the L-two norm of q”', 'The Euclidean length of a vector: square entries, add them, then take the square root.', '||[3,4]||₂ = √(3²+4²) = 5.'],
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
        ['m̂ and v̂', '“m hat and v hat”', 'A hat marks a corrected or estimated version of a quantity. Here it means bias-corrected moment estimates.']
      ]
    },
    callout: {
      type: 'definition',
      title: 'Arrows are operations, not decoration',
      body: 'A right arrow such as input → output shows flow. The assignment arrow ← means “replace the value on the left.” A partial-derivative mark ∂ describes sensitivity. Read each differently.'
    }
  });

  /* Part 1 of retrieval: the page sits right before embeddings, the first lesson that uses vector symbols. */
  insertAfterSection('rag-ingestion-grounded-answer', 'ingest', {
    id: 'notation-retrieval',
    title: 'How to read similarity and overlap scores',
    body: '<p>The next lessons compare lists of numbers (vectors) and compare two searches. The suffix <code>@k</code> means “inspect only the first k results.” A pair of double bars around a vector difference, such as <code>‖q−d‖</code>, means the straight-line length of that difference. These scores describe how close two vectors are or how faithfully one search copies another; none of them is a probability that an answer is true.</p><p><strong>Practical example:</strong> an exact search returns ten chunks as the true nearest neighbours of a query, and a faster approximate index returns nine of those ten. The overlap@10 is 9÷10 = 0.90. It says the index copies the exact search well; it does not say the ten chunks answer the question.</p>',
    table: {
      headers: ['Notation', 'Read it as', 'Concrete meaning'],
      rows: [
        ['@k', '“at k”', 'Look only at the first k results of a ranked list; k is a count you choose, such as 10.'],
        ['overlap@k', '“overlap at k”', 'The share of the exact top-k neighbours that an approximate index also returns: 9 of 10 gives 0.90.'],
        ['q·d', '“q dot d”', 'Pairwise multiply-and-sum between query vector q and document vector d.'],
        ['‖q−d‖', '“the length of q minus d”', 'The straight-line (L2) distance between the two vectors; smaller means closer.'],
        ['1 − cos(q,d)', '“one minus cosine similarity”', 'A distance convention where a smaller number means vectors point in more similar directions.']
      ]
    }
  });

  /* Part 2 of retrieval: ranking-quality symbols appear only in the last lesson, so the page sits right before it. */
  insertAfterSection('rag-ranking-grounding', 'context-citations', {
    id: 'notation-metrics',
    title: 'How to read ranking-quality metrics',
    body: '<p>The next lesson scores a ranked list against labelled examples: chunks that a person marked as the correct evidence for a question. The suffix <code>@k</code> still means “inspect only the first k results.” A vertical-bar pair around a set, such as <code>|R|</code>, means the number of items in that set. These scores measure retrieval behavior on labelled examples; they are not probabilities that an answer is true.</p><p><strong>Practical example:</strong> suppose three chunks are known to be relevant and the first five retrieved results contain two of them. Recall@5 is 2÷3 ≈ 0.667, or 66.7%. It does not tell you whether the generator cited those chunks correctly.</p>',
    table: {
      headers: ['Notation', 'Read it as', 'Concrete meaning'],
      rows: [
        ['Recall@k', '“recall at k”', 'Relevant items found in the first k results divided by all labelled relevant items.'],
        ['|R|', '“the size of set R”', 'The count of known relevant items in R, not the visual length of a vector.'],
        ['1/rank', '“one divided by the rank”', 'A reciprocal-rank score: first place gives 1, second gives 1/2, and tenth gives 1/10.'],
        ['log₂(rank+1)', '“log base two of rank plus one”', 'A discount that reduces credit for useful results appearing farther down the list.']
      ]
    }
  });

  /* Adaptation: the LoRA symbols are first used in the inference-artifacts lesson, so the page sits right before it. */
  insertAfterSection('adapting-models-lora', 'posttraining', {
    id: 'notation-adaptation',
    title: 'LoRA notation, decoded before the next lesson',
    body: '<p>The next lessons describe a weight change as a product of two small matrices. Three marks matter: <code>Δ</code> (the Greek capital delta) means “a change in”, a plain product of two matrices is written by putting their names side by side, and <code>≪</code> means “much smaller than”. A shape such as <code>d×r</code> reads “d rows by r columns”, as in the basic notation page of the tensors module.</p><p><strong>Practical example:</strong> let a frozen weight matrix W have d=896 rows and k=896 columns. A rank-8 update uses B with 896 rows and 8 columns and A with 8 rows and 896 columns. Multiplying a 896×8 matrix by an 8×896 matrix gives an 896×896 result, the same shape as W, so the two can be added. B and A together hold 896×8 + 8×896 = 14,336 numbers, while W holds 802,816.</p>',
    table: {
      headers: ['Notation', 'Plain-language reading', 'Meaning in this module'],
      rows: [
        ['ΔW = BA', '“delta W equals B times A”', 'Δ means a change. LoRA represents a weight update as the product of two smaller matrices.'],
        ['B∈R^{d×r}, A∈R^{r×k}', '“B is a d-by-r real matrix; A is an r-by-k real matrix”', 'd is how many numbers the layer outputs, k is how many it takes in, and r is the shared inner width called the rank.'],
        ['r ≪ min(d,k)', '“r is much smaller than the smaller of d and k”', '≪ is a qualitative “much less than” relation. A low rank r keeps the adapter compact.'],
        ['α/r', '“alpha over r”', 'The scale applied to the update: α=16 with r=8 gives 16÷8 = 2, not 16.'],
        ['W′ = W + (α/r)·BA', '“W prime equals W plus alpha over r times B A”', 'The merged weight: the frozen matrix plus the scaled update, saved as a new matrix. The prime mark ′ names a new version of W.'],
        ['r·(d+k)', '“r times d plus k”', 'How many numbers one adapted matrix trains: d·r for B plus r·k for A.']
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
    'attention/shapes/Projections': {
      read: 'Q equals X times W sub Q; K equals X times W sub K; V equals X times W sub V.',
      shape: 'X is T×4096. W_Q is 4096×4096, so Q is T×4096 (split into 32 heads of width 128). W_K and W_V are 4096×1024, so K and V are T×1024 (8 heads of width 128). In each product the inner 4096 matches and disappears.',
      symbols: [
        ['Q, K, V', 'The query, key, and value tables, one row per token position.'],
        ['X', 'The hidden states entering the layer: T rows, 4096 columns.'],
        ['W_Q', 'Learned query weights, 4096×4096.'],
        ['W_K', 'Learned key weights, 4096×1024 in this grouped-query model.'],
        ['W_V', 'Learned value weights, 4096×1024 in this grouped-query model.'],
        ['·', 'Matrix multiplication: each row of X is combined with each column of the weight matrix.']
      ],
      example: 'With a 3-token prompt, X is 3×4096, Q is 3×4096, and K and V are each 3×1024. The cache for those three positions keeps only K and V, 3×1024 numbers each, per layer.'
    },
    'attention/shapes/Output projection': {
      read: 'Y equals the head outputs A one through A h, placed side by side, then multiplied by W sub O.',
      shape: 'Each head output A is T×128. With h=32 heads, concatenation gives T×4096. W_O is 4096×4096, so Y is T×4096, the same shape as X, which lets the result be added to the residual stream.',
      symbols: [
        ['Y', 'The attention layer output, T rows and 4096 columns.'],
        ['A₁,…,A_h', 'The outputs of the h attention heads, each T×128.'],
        ['h', 'The number of query heads (32 in this model).'],
        ['concat', 'Place the head outputs side by side to make one wider table.'],
        ['W_O', 'Learned output weights, 4096×4096, that mix the heads together.'],
        ['·', 'Matrix multiplication.']
      ],
      example: 'For one position, 32 head outputs of 128 numbers each are laid end to end into 4096 numbers, and W_O then mixes them, so information found by different heads can combine into one vector.'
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
      read: 'x hat equals the scale s times the rounded value of x divided by s; the rounding to the nearest integer happens inside, before the multiplication by s.',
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
      example: 'If one token costs 56 KiB (the real 7B model’s 57,344 bytes: 2 × 28 layers × 4 KV heads × 128 × 2 bytes), N=8, and T=4096, total KV memory is 8×4096×56 KiB=1,835,008 KiB=1.75 GiB, before allocator overhead and uneven sequence lengths.'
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
        ['thinking', 'Reasoning tokens the model generates before its answer. They are output tokens: they count against the output cap and the context window, and locally they cost time (4,000 tokens at 50 tokens/s = 80 s).'],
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
    'learning-loss-gradients-adaptation/graphs-backprop/Logit gradient': {
      read: 'The gradient of the loss with respect to logit i equals the probability of candidate i minus its target value y sub i.',
      shape: 'p, y, and z each have one entry per vocabulary item, so the gradient has the same length as the logits and its entries sum to zero because the probabilities and the one-hot target each sum to one.',
      symbols: [
        ['∂L/∂z_i', 'How much the loss changes per small increase in logit i.'],
        ['p_i', 'The softmax probability the model gave candidate i.'],
        ['y_i', 'The target: 1 for the correct token, 0 for every other token (one-hot).'],
        ['−', 'Subtract the target from the probability.'],
        ['i', 'Indexes the candidates; the same i is used in p, y, and z.']
      ],
      example: 'Logits [2,1,0] with target dog (index 1): p=[0.665,0.245,0.090], y=[0,1,0], so the gradient is [0.665,−0.755,0.090]. It sums to 0, and raising the dog logit by 0.001 lowers the loss by about 0.00076.'
    },
    'learning-loss-gradients-adaptation/graphs-backprop/Dense-layer gradients': {
      read: 'The gradient for the weights is X transpose times G, and the gradient for the inputs is G times W transpose.',
      shape: 'X is B×K, W is K×N, and G is B×N. Xᵀ is K×B, so XᵀG is K×N, the shape of W. Wᵀ is N×K, so GWᵀ is B×K, the shape of X. The other orders do not multiply.',
      symbols: [
        ['∂L/∂W', 'The gradient of the loss with respect to the weight matrix, one entry per weight.'],
        ['X', 'The layer input: B rows (examples or tokens) by K features.'],
        ['Xᵀ', 'X transposed: rows and columns exchanged.'],
        ['G', 'The upstream gradient ∂L/∂Y arriving from the layers above, shape B×N.'],
        ['W', 'The weight matrix, K×N.'],
        ['∂L/∂X', 'The gradient handed to the layer below.']
      ],
      example: 'With B=1, x=[1,0.5] (K=2), and G=[0.665,−0.755,0.090] (N=3), XᵀG is 2×3: the first row is [0.665,−0.755,0.090] and the second is [0.333,−0.378,0.045].'
    },
    'learning-loss-gradients-adaptation/optimizers/AdamW update': {
      read: 'The new weight equals the old weight shrunk by one minus learning rate times weight decay, minus the learning rate times the corrected average gradient divided by the corrected typical gradient size plus epsilon.',
      shape: 'θ, m̂, and v̂ have the same shape (one entry per weight), and every operation is entry by entry, so the update has the weight’s shape. η, λ, and ε are scalars.',
      symbols: [
        ['θ', 'One weight (or the list of all weights); the arrow ← means “is replaced by”.'],
        ['η', 'The learning rate, the base step size.'],
        ['λ', 'Weight decay, a small shrink-toward-zero factor (0 turns it off).'],
        ['m̂', 'The bias-corrected running average of gradients (the direction).'],
        ['v̂', 'The bias-corrected running average of squared gradients; √v̂ is the typical gradient size.'],
        ['ε', 'A tiny constant (about 1e-8) that prevents division by zero.']
      ],
      example: 'With θ=1.0, η=0.001, λ=0.01, m̂=0.5, v̂=0.25, ε=1e-8: shrink to 1.0×(1−0.00001)=0.99999, then subtract 0.001×0.5/(0.5+1e-8)≈0.001, giving θ≈0.99899.'
    },
    'adapting-models-lora/inference-artifacts/LoRA merge': {
      read: 'The merged weight W prime equals the frozen weight W plus alpha over r times the product B A.',
      shape: 'W is d×k. B is d×r and A is r×k, so BA is d×k, the same shape as W and therefore addable. α and r are scalars, so α/r scales every entry.',
      symbols: [
        ['W′', 'The merged weight, saved as a new matrix.'],
        ['W', 'The frozen base weight matrix, d×k.'],
        ['α', 'The LoRA alpha, a scaling numerator (16 in the lab).'],
        ['r', 'The rank, the shared inner width of B and A (8 in the lab).'],
        ['B, A', 'The two small trained matrices, d×r and r×k.'],
        ['BA', 'Their matrix product: the full-size update.']
      ],
      example: 'For α=16, r=8 the scale is 2. If one entry of BA is 0.0004 and the same entry of W is 0.0300, the merged entry is 0.0300 + 2×0.0004 = 0.0308.'
    },
    'rag-ranking-grounding/ranking/BM25 term score': {
      read: 'A word’s score in a chunk equals its rarity IDF times term frequency times k one plus one, divided by term frequency plus k one times one minus b plus b times chunk length over average length.',
      shape: 'Every quantity is a plain number (counts, lengths, or constants), so each query word gives one score and a chunk’s score is the sum over its matching query words. Lengths share one unit (words).',
      symbols: [
        ['IDF(t)', 'Inverse document frequency: how rare word t is across chunks (high for rare words).'],
        ['tf', 'How many times the word appears in this chunk.'],
        ['k₁', 'Saturation constant (1.2 here): larger lets repeats keep counting.'],
        ['b', 'Length-normalisation strength (0.75 here), from 0 (ignore length) to 1 (full).'],
        ['len, avglen', 'This chunk’s length and the average chunk length, in words.']
      ],
      example: 'For “parental” in a 4-word chunk (avglen 7.67, tf=1, IDF 0.981): tf part = 1×2.2÷(1+1.2×(0.25+0.75×4÷7.67)) ≈ 1.243, so the score is 0.981×1.243 ≈ 1.22.'
    },
    'rag-ranking-grounding/ranking/Reciprocal-rank fusion': {
      read: 'A chunk’s fused score equals the sum over every list of one divided by k plus the chunk’s rank in that list.',
      shape: 'Ranks are whole numbers starting at 1 and k is a constant (60), so each term is a number between 0 and 1/(k+1). A chunk missing from a list adds nothing for that list.',
      symbols: [
        ['RRF(d)', 'The fused score of chunk d.'],
        ['Σ_lists', 'Add one term for every ranked list that contains d.'],
        ['rank_list(d)', 'The position of d in that list (1 is first).'],
        ['k', 'A damping constant, conventionally 60.'],
        ['1/(k+rank)', 'Higher ranks give larger terms, but first and second are nearly equal.']
      ],
      example: 'A chunk ranked 2nd, 5th, and 9th in three lists scores 1/62 + 1/65 + 1/69 = 0.0161 + 0.0154 + 0.0145 ≈ 0.0460.'
    },
    'rag-ranking-grounding/metrics-freshness/nDCG@k': {
      read: 'nDCG at k equals discounted cumulative gain at k divided by the ideal discounted cumulative gain at k, where DCG adds each gain divided by log base two of position plus one.',
      shape: 'Gains are plain numbers (0 or 1, or 0 to 3), positions are whole numbers, and both DCG and IDCG are sums of the same kind, so nDCG is a unitless ratio from 0 to 1.',
      symbols: [
        ['DCG@k', 'Discounted cumulative gain over the first k results.'],
        ['IDCG@k', 'The DCG of the best possible ordering of the same labelled chunks.'],
        ['gain_i', 'The relevance label of the result at position i.'],
        ['log₂(i+1)', 'The discount: position 1 divides by 1, position 3 by 2.'],
        ['Σ_{i=1..k}', 'Add over positions 1 to k.']
      ],
      example: 'Gains [3,0,2]: DCG=3/1+0/1.585+2/2=4.0. Ideal [3,2,0]: 3+2/1.585=4.262. So nDCG=4.0÷4.262≈0.939.'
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
        ['P_peak', 'Maximum compute-throughput ceiling for the relevant operation and number format (dtype, such as 16-bit float or 8-bit integer); the peak differs per format.'],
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

}());
