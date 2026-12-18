// Rego in JavaScript — desk-spec-rego-20261211
// Simple module exposing policy evaluation functions

/**
 * Evaluate a simple policy rule.
 * @param {object} state - The current state
 * @param {object} input - The input data
 * @returns {boolean} Whether the policy holds
 */
function evaluatePolicy(state, input) {
  // Simple policy: check if input value is above threshold
  const threshold = state.threshold || 50;
  return (input.value || 0) > threshold;
}

/**
 * Check if user is authorized for a resource.
 * @param {string} user - The user identifier
 * @param {string} resource - The resource name
 * @returns {boolean} Whether the user is authorized
 */
function isAuthorized(user, resource) {
  // Basic authorization check
  const authorizedUsers = state?.authorizedUsers || [];
  return authorizedUsers.includes(user);
}

/**
 * Parse a simple Rego-like rule string.
 * @param {string} rule - The rule text
 * @returns {object} Parsed rule components
 */
function parseRule(rule) {
  // Basic parsing for demonstration
  const match = rule.match(/^(\w+)\s*=\s*(.+)$/);
  if (!match) return null;
  return { name: match[1], value: match[2].trim() };
}

module.exports = {
  evaluatePolicy,
  isAuthorized,
  parseRule,
};