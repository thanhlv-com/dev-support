# Feature Documentation Template & Discovery Map

## 1. Codebase Discovery Map (Required Inspection Targets)

| Target Area | Source Files / Directories | Information to Extract |
|---|---|---|
| Version & Permissions | `public/manifest.json` | `version`, `permissions`, `host_permissions`, `sandbox`, `web_accessible_resources` |
| Scripts & Dependencies | `package.json` | `version`, `scripts`, core UI/runtime libraries (`swagger-ui-dist`, `redoc`, `rapidoc`, `jszip`, `js-yaml`, etc.) |
| Feature Modules | `src/features/*` | Feature capabilities, technical limits, security/resource safeguards |
| Background Service Worker | `src/background.ts`, `src/background/*` | Default settings, message actions, alarms, context menus, DNR rules |
| Content Script & Viewers | `src/content.ts`, `src/content/*`, `src/*ViewerPage.ts`, `public/*-viewer.html` | Auto-detection rules, renderer priority, floating UI, viewer toolbars |
| Popup Admin Panel | `src/components/PopupApp.tsx`, `src/components/popup/*` | Feature toggles, default UI selector, quick actions |
| Options Page | `public/options.html`, `src/options.ts`, `src/options/*` | Detailed configuration controls, import/export, debug modal |

---

## 2. Standard `FEATURES.md` Template

```markdown
# 🛠️ Dev Support Extension — Supported Features

> **Extension Version**: `<manifest.version>` (`package.json`: `<pkg.version>`) · **Platform**: Chrome Extension Manifest V3  
> **Last Updated**: `<YYYY-MM-DD>`

<One-paragraph high-level summary of the extension.>

---

## 1. Feature Matrix

| # | Feature | UI Entry Point | Quick Toggle | Scope |
|---|---|---|---|---|
| 1 | **<Icon> <Feature Name>** | <Where it renders> | <Popup / Options> | <Target URLs / scope> |

---

## 2. Detailed Feature Breakdown

### 2.1 <Icon> <Feature Name>
- **How It Works**: <Concise, code-verified behavior>
- **Configuration & Controls**: <Toggle locations, defaults, toolbar actions>
- *Source*: `<path/to/feature/>`

---

## 3. High-Level Architecture

```mermaid
flowchart LR
    Popup["Popup Admin Panel (PopupApp.tsx)"] --> BG["Background Service Worker (background.ts)"]
    Options["Options Page (options.ts)"] --> BG
    BG --> Web["Web Page"]
    Web --> Content["Content Script (content.ts)"]
```

---

## 4. Chrome Extension Permissions (`public/manifest.json`)

| Permission | Purpose |
|---|---|
| `<permission>` | <Actual runtime usage in code> |

---

## 5. Development & Verification Commands

```bash
npm run build
npm run type-check
npm run lint
npm test
npm run package
```
```

---

## 3. Authoring Rules
- **Language**: Write `FEATURES.md` strictly in clear, concise technical **English**.
- **Accuracy**: Document only implemented, actively wired features—never speculative or dead code.
- **Mermaid Safety**: Always quote labels containing parentheses or special characters (`id["Label (Details)"]`) and avoid HTML tags inside labels.
