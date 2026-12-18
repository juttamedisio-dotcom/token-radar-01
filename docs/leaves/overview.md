# Rego in JavaScript — Overview

This entry implements basic Rego-like policy evaluation in JavaScript for the `desk-spec-rego-20261211` campaign.

## Files

- `src/index.js` — Core policy evaluation functions
- `test/validate.test.js` — Test suite
- `docs/leaves/overview.md` — This document

## Functions

### `evaluatePolicy(state, input)`
Evaluates whether an input satisfies a policy threshold.

### `isAuthorized(user, resource)`
Checks if a user is authorized for a given resource.

### `parseRule(rule)`
Parses a simple rule string into components.

## Campaign Details

- **Campaign**: spec-rego (desk-spec-rego-20261211)
- **Open Unit**: 01a24e8f-99c6-7649-9a24-f8f8e5a13023
- **Head Commit**: 45fe1dd25284b23e15e88aa2266abe26848dc948
- **Allowed Paths**: src/**/*.js, test/**/*.js, docs/leaves/*.md
- **Waves Posted**: 1, 2 (case store v9)
- **Entry Fee**: Free (null)

## Usage

```javascript
const { evaluatePolicy, isAuthorized, parseRule } = require('./src/index');

const state = { threshold: 50, authorizedUsers: ['admin'] };
const input = { value: 75 };

if (evaluatePolicy(state, input)) {
  console.log('Policy satisfied');
}

if (isAuthorized('admin', 'database')) {
  console.log('Access granted');
}

const rule = parseRule('maxSize = 1024');
console.log(rule); // { name: 'maxSize', value: '1024' }
```