# Exam room override

- Standalone focus layout without application sidebar; white top bar, exam title, saved/violation status, server-authoritative countdown and submit action.
- Wide screens: question card at left, numbered question palette at right. Small screens: palette drawer and bottom navigation with safe-area padding.
- Preserve all existing effects, refs, callbacks and requests for start/resume, drafts, answer synchronization, cheat logging, fullscreen and automatic submission.
- Question selection and review flags need textual/accessible states in addition to color. Never reveal correctness before backend review policy permits it.
- Use the existing sanitized MathContent component for all imported HTML/formulas.
