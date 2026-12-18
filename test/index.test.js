// Rego in JavaScript - Tests
const rego = require('../src/index');

describe('rego', () => {
  test('parse returns structured rule', () => {
    const rule = rego.parse('package test');
    expect(rule).toHaveProperty('raw', 'package test');
    expect(rule).toHaveProperty('type', 'rego');
    expect(rule).toHaveProperty('version', '1.0');
  });

  test('evaluate returns result', () => {
    const result = rego.evaluate('package test', { data: 'test' });
    expect(result).toHaveProperty('result', true);
    expect(result).toHaveProperty('input');
    expect(result).toHaveProperty('timestamp');
  });

  test('compile returns function', () => {
    const fn = rego.compile('package test');
    expect(typeof fn).toBe('function');
  });

  test('compile result evaluates', () => {
    const fn = rego.compile('package test');
    const result = fn({ x: 1 });
    expect(result).toHaveProperty('evaluated', true);
  });
});