// A tiny validator for the slice of JSON Schema that our tool definitions use:
// type (object, string, integer, boolean), required, properties,
// additionalProperties:false, enum, maxLength, and minimum.
// It returns a list of plain-language errors. An empty list means the value is valid.
// The errors go straight back to the model, so they say what was wrong and what is allowed.

function isType(type, value) {
  if (type === 'object') return value !== null && typeof value === 'object' && !Array.isArray(value);
  if (type === 'integer') return Number.isInteger(value);
  return typeof value === type; // 'string' or 'boolean'
}

// "a string", "an integer": pick the article from the first letter.
const withArticle = (word) => (/^[aeiou]/.test(word) ? 'an ' : 'a ') + word;

function describe(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'an array';
  return withArticle(typeof value);
}

function check(schema, value, name, errors) {
  if (!isType(schema.type, value)) {
    errors.push(`${name} must be ${withArticle(schema.type)} but is ${describe(value)}`);
    return; // The rest of the checks only make sense for the right type.
  }
  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(`${name} must be one of: ${schema.enum.join(', ')}`);
  }
  if (schema.type === 'string' && schema.maxLength !== undefined && value.length > schema.maxLength) {
    errors.push(`${name} is ${value.length} characters long; the limit is ${schema.maxLength}`);
  }
  if (schema.type === 'integer' && schema.minimum !== undefined && value < schema.minimum) {
    errors.push(`${name} is ${value}; it must be at least ${schema.minimum}`);
  }
  if (schema.type !== 'object') return;

  // Object.hasOwn looks at the object's own fields only. JSON from a model can use any name,
  // and a plain lookup such as properties["constructor"] would find a built-in function instead.
  const properties = schema.properties || {};
  for (const key of schema.required || []) {
    if (!Object.hasOwn(value, key)) errors.push(`${name} is missing the required field "${key}"`);
  }
  for (const [key, child] of Object.entries(value)) {
    if (Object.hasOwn(properties, key)) check(properties[key], child, `${name}.${key}`, errors);
    else if (schema.additionalProperties === false) {
      const allowed = Object.keys(properties).join(', ') || 'none';
      errors.push(`${name} has an unexpected field "${key}" (allowed fields: ${allowed})`);
    }
  }
}

export function validate(schema, value, name = 'arguments') {
  const errors = [];
  check(schema, value, name, errors);
  return errors;
}
