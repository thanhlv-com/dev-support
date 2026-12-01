---
name: update-features-doc
description: Scan the Dev Support Chrome Extension codebase and generate or update FEATURES.md in English with an accurate, code-verified catalog of all supported features, UI entry points, permissions, architecture diagram, and dev commands. Use when adding, modifying, or removing extension features, preparing release documentation, or refreshing FEATURES.md. Do NOT use for reviewing source code quality (use code-standards), editing blog articles (use blog-content-review), or creating new AI skills (use skill-create).
---

# Update Features Documentation Engine

A standardized workflow that guides AI agents to inspect the live **Dev Support Extension** codebase and generate or synchronize [`FEATURES.md`](../../../FEATURES.md) in clear technical English, ensuring zero drift between implementation and documentation.

---

## 1. Core Principles

- **Code as Source of Truth**: Never rely on memory or outdated docs. Every feature, toggle, UI renderer, Chrome permission, and npm command must be verified directly from the current codebase.
- **Zero Drift Policy**: Whenever a feature is added, renamed, removed, or its defaults change, update the Feature Matrix, Detailed Breakdown, Mermaid Architecture diagram, and Permissions table in lockstep.
- **Deterministic English Output**: Always write `FEATURES.md` in concise, accurate technical English following [`references/feature-doc-template.md`](references/feature-doc-template.md) to keep Git diffs clean and reviewable.

---

## 2. Four-Phase Execution Workflow

### Phase 1: Codebase Feature Discovery
Inventory all active feature entry points (prefer `codebase-memory-mcp` for structural lookup, paired with direct reads of config files):
1. **Metadata & Permissions**: Inspect `public/manifest.json` (`version`, `permissions`, `host_permissions`, `sandbox`, `web_accessible_resources`) and `package.json` (`version`, `scripts`, key UI/runtime dependencies).
2. **Feature Modules**: List every directory under `src/features/` and confirm active wiring into entry points.
3. **Entry Points & UI Controls**:
   - `src/background.ts` & `src/background/` (message actions, alarms, context menus, DNR rules, default settings).
   - `src/content.ts` & `src/content/` (auto-detection rules, viewer precedence, floating UI buttons).
   - `src/components/PopupApp.tsx` & `src/components/popup/` (Admin Panel toggles, default selectors, quick actions).
   - `public/options.html`, `src/options.ts`, `src/options/` (detailed settings, import/export, debug tools).
   - `public/*-viewer.html` & `src/*ViewerPage.ts` (standalone and sandboxed viewer pages).

**Phase 1 Gate**: Produce a complete, code-verified inventory of active features and their exact source paths.

### Phase 2: Diff & Gap Analysis
1. If `FEATURES.md` exists, read it in full and compare it against the Phase 1 inventory.
2. Classify discrepancies into four buckets:
   - **Added**: New features, UI modes, permissions, or scripts.
   - **Updated**: Changed detection behavior, toggle locations, defaults, or source paths.
   - **Removed**: Deleted features, obsolete permissions, or retired scripts.
   - **Metadata**: Sync `version` fields from `manifest.json` / `package.json` and refresh `Last Updated` date.

**Phase 2 Gate**: Every mismatch between code and `FEATURES.md` is explicitly identified before editing.

### Phase 3: Document Generation / Update
1. Write or update `FEATURES.md` at the repository root in **English** using [`references/feature-doc-template.md`](references/feature-doc-template.md).
2. Include all 5 mandatory sections:
   - **Header Metadata** (`manifest.json` version, `package.json` version, Manifest V3 platform, `Last Updated` date).
   - **Section 1 — Feature Matrix** (table: feature name, UI entry point, quick toggle location, scope).
   - **Section 2 — Detailed Feature Breakdown** (behavior, configuration/defaults, exact source paths).
   - **Section 3 — High-Level Architecture** (valid Mermaid `flowchart LR` reflecting current modules).
   - **Section 4 — Chrome Extension Permissions** (100% parity with `public/manifest.json`).
   - **Section 5 — Development & Verification Commands** (verified against `package.json`).

**Phase 3 Gate**: `FEATURES.md` is complete, concise, written in English, and uses valid GFM & Mermaid syntax.

### Phase 4: Verification & Quality Gate
Validate the output against [`references/checklist.md`](references/checklist.md):
1. Confirm every file/directory path referenced in `FEATURES.md` exists on disk.
2. Confirm 100% of `permissions` in `public/manifest.json` appear in Section 4.
3. Confirm 100% of feature toggles in `FeatureTogglesSection.tsx` and `public/options.html` appear in the Feature Matrix.
4. Confirm Mermaid node labels are quoted (`id["Label (Details)"]`) with no HTML tags.
5. Report a concise summary of added, updated, and removed items with a clickable link to `FEATURES.md`.

---

## 3. References

- **Template & Discovery Map**: [`references/feature-doc-template.md`](references/feature-doc-template.md)
- **Verification Checklist**: [`references/checklist.md`](references/checklist.md)
- **Multi-Agent Configs**: [`agents/openai.yaml`](agents/openai.yaml), [`agents/copilot.yaml`](agents/copilot.yaml)
