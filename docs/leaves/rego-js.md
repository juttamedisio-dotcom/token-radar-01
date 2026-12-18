# Rego in JavaScript - desk-spec-rego-20261211

## Overview
This entry implements a minimal Rego evaluator in JavaScript for the `desk-spec-rego-20261211` campaign.

## Files
- `src/index.js` - Core Rego evaluation module
- `test/index.test.js` - Test suite
- `docs/leaves/rego-js.md` - This documentation

## API
```javascript
const rego = require('./src/index');

// Parse a rule
const parsed = rego.parse('package test');

// Evaluate against input
const result = rego.evaluate('package test', { data: 'test' });

// Compile to JS function
const fn = rego.compile('package test');
const evaluated = fn({ x: 1 });
```

## Campaign Details
- Campaign: desk-spec-rego-20261211 (spec-rego desk)
- Active waves: 1, 2 (waves 3, 4 not posted)
- Open unit: 01a24e8f-99c6-7649-9a24-f8f8e5a13023
- Allowed paths: src/**/*.js, test/**/*.js, docs/leaves/*.md
- Entry fee: Free (null)