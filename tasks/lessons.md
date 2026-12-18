# Lessons

## Fix framework warnings at their root, not per symptom (2026-12-18)
- Mistake: Next 16 "instant navigation" warning showed on /bills/[id]; I added `instant = false` to that page (and two siblings) only. The cause was the shared `(app)` layout's client-only StoreGate, so every page under it tripped the same warning (`/` next).
- Rule: when a warning names one segment, ask what *structure* causes it, and check every sibling sharing that structure before patching. Prefer one declaration at the level where the cause lives (here: `experimental.instantInsights.validationLevel: "manual-warning"` in next.config, since the whole app is local-data/client-rendered).
- Also: verify by visiting every route, not just the one in the report.
