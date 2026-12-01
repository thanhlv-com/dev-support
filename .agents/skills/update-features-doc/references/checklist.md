# Update Features Doc Checklist

## 1) Problem Fit
- [ ] Confirm `FEATURES.md` needs to be created or synced after feature/config/permission changes.
- [ ] Confirm all claims will be verified directly from current source code (not stale docs).

## 2) Trigger Quality
- [ ] Must-use triggers (new feature, updated UI viewer, permission change, release doc refresh) are explicit in `SKILL.md`.
- [ ] Skip conditions (`code-standards`, `blog-content-review`, `skill-create`) are clearly stated.

## 3) Workflow Quality
- [ ] Phase 1 scanned `public/manifest.json`, `package.json`, `src/features/`, `src/background*`, `src/content*`, `src/components/popup/`, and `src/options*`.
- [ ] Phase 2 identified all added, updated, and removed features compared to existing `FEATURES.md`.
- [ ] Phase 3 followed `references/feature-doc-template.md` consistently.

## 4) Output Contract
- [ ] Deliverable written to `FEATURES.md` at repository root.
- [ ] Header includes exact `manifest.json` version, `package.json` version, and current date.
- [ ] Contains all 5 required sections: Feature Matrix, Feature Details, Mermaid Architecture, Chrome Permissions, and Dev Commands.

## 5) Validation
- [ ] Every source path cited in `FEATURES.md` exists in the repository.
- [ ] 100% of `permissions` in `public/manifest.json` are documented in Section 4.
- [ ] 100% of feature toggles in Popup Admin Panel and Options Page appear in the Feature Matrix.
- [ ] Mermaid diagram uses valid `flowchart` syntax with quoted node labels.

## 6) Publish Gate
- [ ] `SKILL.md` stays concise (`<= 150 lines`) and matches YAML frontmatter standards.
- [ ] Both `agents/openai.yaml` and `agents/copilot.yaml` are present and valid.
- [ ] Summary of additions/updates/removals is clearly reported to the user.
