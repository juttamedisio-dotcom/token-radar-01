// Rego in JavaScript — test suite
// Tests for the desk-spec-rego-20261211 campaign

const { evaluatePolicy, isAuthorized, parseRule } = require('../src/index');

describe('Rego in JavaScript entry', () => {
  describe('evaluatePolicy', () => {
    it('should return true when value exceeds threshold', () => {
      const state = { threshold: 50 };
      const input = { value: 75 };
      const result = evaluatePolicy(state, input);
      expect(result).toBe(true);
    });

    it('should return false when value is below threshold', () => {
      const state = { threshold: 50 };
      const input = { value: 25 };
      const result = evaluatePolicy(state, input);
      expect(result).toBe(false);
    });

    it('should use default threshold of 50', () => {
      const state = {};
      const input = { value: 60 };
      const result = evaluatePolicy(state, input);
      expect(result).toBe(true);
    });
  });

  describe('isAuthorized', () => {
    it('should return true for authorized user', () => {
      const state = { authorizedUsers: ['alice', 'bob'] };
      const result = isAuthorized('alice', 'resource1');
      expect(result).toBe(true);
    });

    it('should return false for unauthorized user', () => {
      const state = { authorizedUsers: ['alice'] };
      const result = isAuthorized('bob', 'resource1');
      expect(result).toBe(false);
    });
  });

  describe('parseRule', () => {
    it('should parse a simple rule', () => {
      const result = parseRule('score = 85');
      expect(result).toEqual({ name: 'score', value: '85' });
    });

    it('should return null for invalid rule', () => {
      const result = parseRule('invalid');
      expect(result).toBe(null);
    });
  });
});