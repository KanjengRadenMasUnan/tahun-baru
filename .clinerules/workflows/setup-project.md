# Setup project
1. Inspect manifests, lockfiles, README, CI config and the top two folder levels. Do not edit source code.
2. Fill `.clinerules/01-project.md` with verified facts only. Write "unknown" where unsure.
3. Run `python harness/verify.py`. If it misses the project's real checks, propose a `harness/verify.json` of the form {"commands": ["..."]} and wait for approval.
4. Report failures that existed before any change.
