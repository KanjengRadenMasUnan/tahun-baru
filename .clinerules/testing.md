---
paths:
  - "**/*.test.*"
  - "**/*.spec.*"
  - "**/test_*.py"
  - "**/*_test.*"
  - "tests/**"
  - "**/__tests__/**"
---
# Testing
- Test observable behavior, not implementation details.
- A bug fix starts with a test that fails for the reported reason.
- Cover the normal case, one edge case and one failure case.
- Mock only external systems (network, clock, third-party APIs).
