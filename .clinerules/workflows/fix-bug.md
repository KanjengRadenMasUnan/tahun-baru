# Fix bug
1. Reproduce it (failing test or command). If you cannot, say so and ask for details.
2. Trace to the root cause and quote the responsible file and line.
3. Fix the cause, not the symptom. Keep the diff small.
4. Show the reproduction now passes, then run `python harness/verify.py`.
5. Search for the same mistake elsewhere and report it without changing it.
