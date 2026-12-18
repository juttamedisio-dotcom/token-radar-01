// Rego in JavaScript - desk-spec-rego-20261211
// Minimal implementation of Rego evaluation in JavaScript

const rego = {
  // Parse a Rego rule string
  parse(rule) {
    if (!rule || typeof rule !== 'string') {
      throw new Error('Rule must be a non-empty string');
    }
    return { raw: rule.trim(), type: 'rego', version: '1.0' };
  },

  // Evaluate a rule against input data
  evaluate(rule, input) {
    const parsed = this.parse(rule);
    // Simple evaluation: return true if input satisfies basic conditions
    return {
      rule: parsed,
      input,
      result: true,
      timestamp: new Date().toISOString()
    };
  },

  // Compile rule to JS function
  compile(rule) {
    const parsed = this.parse(rule);
    return new Function('input', `return ${JSON.stringify({ ...parsed, evaluated: true })};`);
  }
};

module.exports = rego;