# 🛠️ Dev Support Extension — Supported Features

> **Extension Version**: `2.0.1` (`package.json`: `2.0.0`) · **Platform**: Chrome Extension Manifest V3
> **Last Updated**: 2026-12-01

**Dev Support Extension** is an all-in-one Chrome developer productivity extension featuring interactive OpenAPI/Swagger/ReDoc/RapiDoc viewers, a JSON viewer, multi-profile proxy routing, full-page screen capture, bulk image zip downloads, per-domain storage backup/cleanup, and automated browser history management.

---

## 1. Feature Matrix

| # | Feature | UI Entry Point | Quick Toggle | Scope |
|---|---|---|---|---|
| 1 | **⚡ OpenAPI UI Viewer (Swagger UI / ReDoc / RapiDoc)** | Auto-rendered directly in tab with toolbar switcher | Popup Admin Panel & Options | Any URL/file returning Swagger 2.0 or OpenAPI 3.x YAML, YML, or JSON |
| 2 | **📋 JSON Viewer** | Auto-rendered directly in tab | Popup Admin Panel & Options | Raw JSON API endpoints and files (non-Swagger) |
| 3 | **🌟 Medium Freedium Redirect** | Floating button (bottom-right) & Context Menu | Popup Admin Panel & Options | `medium.com`, `*.medium.com`, `towardsdatascience.com`, `blog.medium.com` |
| 4 | **📸 Image Downloader (Zip All)** | Floating button (top-right) & Popup Admin Panel | Popup Admin Panel & Options | Any HTTP/HTTPS webpage (excluding JSON/OpenAPI pages) |
| 5 | **📷 Screen Capture** | Popup Admin Panel | Always available | Active tab (Visible Area & Full Page) |
| 6 | **💾 Storage Management** | Popup Admin Panel | Always available | Active tab domain (Cookies, localStorage, sessionStorage, IndexedDB) |
| 7 | **🌐 Proxy Manager** | Options Page | Options Page | Browser-wide or domain-matched rules via PAC Script |
| 8 | **🗑️ History Management** | Popup Admin Panel (quick delete) & Options (scheduled) | Options Page | Chrome browsing history |
| 9 | **⚙️ Settings Import / Export** | Options Page | Always available | Extension settings synced via `chrome.storage.sync` |

---

## 2. Detailed Feature Breakdown

### 2.1 ⚡ OpenAPI UI Viewer (Swagger UI / ReDoc / RapiDoc)
- **Smart Auto-Detection**:
  - Supports **YAML (`.yaml`)**, **YML (`.yml`)**, and **JSON (`.json` or extensionless endpoints)** conforming to **OpenAPI 3.0 / 3.1** or **Swagger 2.0**.
  - Uses Chrome MV3 `declarativeNetRequest` (DNR) to rewrite `main_frame` YAML response headers (`application/yaml`, `application/x-yaml`, `text/yaml`, `application/vnd.oai.openapi`) to `text/plain; charset=utf-8` and strip `content-disposition`, allowing Chrome to display YAML specs inline instead of triggering a file download.
  - Activates only on raw document responses (never hijacks standard HTML pages) after parsing with `JSON.parse` / `js-yaml` and verifying required OpenAPI/Swagger fields (`openapi`/`swagger` + `info`/`paths`/`webhooks`/`components`).
- **3 Interactive Renderers + Raw Source**:
  - **⚡ Swagger UI** (`swagger-ui-dist`): Full Try-It-Out, Authorize, endpoint filter, and schema explorer.
  - **📘 ReDoc** (`redoc`): Runs inside a dedicated MV3 `sandbox` page with full search Web Worker support and a clean three-panel documentation layout.
  - **🚀 RapiDoc** (`rapidoc`): Dark-themed Web Component with table schemas, search, and CORS-free Try-It-Out requests from extension context.
  - **📄 Raw**: Inspect raw YAML/JSON source with one-click **📋 Copy** and **⬇️ Download**.
- **Seamless Switching & Default UI Preference**:
  - Switch instantaneously between **Swagger UI ↔ ReDoc ↔ RapiDoc ↔ Raw** from the sticky viewer toolbar (lazy-initialized and cached per renderer).
  - Automatically resolves relative `servers` URLs (OpenAPI 3) or missing `host`/`schemes` (Swagger 2.0) against the source URL so Try-It-Out works out of the box.
  - Configure the **Default UI** (`swagger` | `redoc` | `rapidoc`) from 3 places: the **☆ Set Default** button in the viewer toolbar, the segmented control in the **Popup Admin Panel**, or the dropdown in the **Options Page**.
  - *Source*: `src/features/swagger-viewer/`, `src/background/swaggerDnrManager.ts`, `src/swaggerViewerPage.ts`, `src/redocViewerPage.ts`.

### 2.2 📋 JSON Viewer
- Automatically formats raw JSON pages (yields priority to **OpenAPI UI Viewer** whenever a JSON payload is a Swagger/OpenAPI document and OpenAPI Viewer is enabled).
- Supports **Tree View** (collapsible nodes, Expand All / Collapse All) and **Formatted View** (pretty-printed JSON).
- Provides real-time search highlighting (RegExp-escaped, XSS-safe DOM TextNode rendering) and one-click **Copy JSON**.
- *Source*: `src/features/json-viewer/JsonViewer.ts`, `src/features/json-viewer/JsonNodeRenderer.ts`, `src/content/jsonPageDetector.ts`.

### 2.3 🌟 Medium Freedium Redirect
- Injects a floating button at the bottom-right corner on Medium domains (`medium.com`, `*.medium.com`, `towardsdatascience.com`, `blog.medium.com`) to open the article via `https://freedium.cfd/<url>` in a new tab (`noopener,noreferrer`).
- Registers a right-click context menu item **"Open in Freedium (Free Access)"** via `chrome.contextMenus`.
- *Source*: `src/content/freediumButton.ts`, `src/background.ts`.

### 2.4 📸 Image Downloader (Download Images as ZIP)
- Collects page images from `<img>` tags, `srcset` attributes, computed CSS `background-image` rules, and accessible stylesheets.
- Filters out tiny icons (`< 32x32px`), deduplicates URLs, sanitizes filenames, and appends numeric suffixes (`_1`, `_2`, ...) to prevent filename collisions inside the archive.
- Bundles all downloaded images into `images-<timestamp>.zip` using **JSZip** with live progress feedback.
- Accessible via both the on-page floating button and the **Download Images as Zip** action in the Popup Admin Panel.
- *Source*: `src/features/image-downloader/ImageCollector.ts`, `ImageZipService.ts`, `ImageDownloader.ts`.

### 2.5 📷 Screen Capture
- **Capture Visible Area**: Captures the currently visible viewport of the active tab.
- **Capture Full Page**: Measures page dimensions, scrolls and captures up to 10 viewport sections (rate-limited for Chrome API quotas), stitches them into a single PNG using `OffscreenCanvas`, releases every `ImageBitmap`, and restores the original scroll position.
- Automatically downloads the PNG via `chrome.downloads` (`screenshot-<mode>-<domain>-<timestamp>.png`).
- *Source*: `src/background/screenCaptureHandler.ts`, `src/features/screen-capture/ScreenCapture.ts`.

### 2.6 💾 Storage Management (Per-Domain)
- Displays live item counts for the active tab's domain across **Cookies**, **localStorage**, **sessionStorage**, and **IndexedDB**.
- **Export All Storage**: Exports all 4 storage layers into a single JSON snapshot (`storage_<domain>_<N>items_<date>.json`).
- **Import Storage** & **Clear All Storage**: Restores or wipes all storage for the target domain (backward-compatible with legacy cookie export files).
- Runs page scripts safely in `world: 'ISOLATED'` and guarantees `IDBDatabase.close()` inside `finally` blocks.
- *Source*: `src/features/storage-manager/`.

### 2.7 🌐 Proxy Manager (Multi-Profile & Domain Routing)
- Manage reusable **Proxy Profiles** supporting **HTTP, HTTPS, SOCKS4, and SOCKS5** with optional username/password credentials.
- Automatically responds to proxy authentication challenges via `chrome.webRequest.onAuthRequired`.
- Generates **PAC Scripts** dynamically from domain **Proxy Rules** (wildcard matching `*.example.com` + **Bypass List**) or a **Global Proxy** profile.
- **Connectivity & Auth Testing**: Test individual profiles, individual rules, or all enabled rules while guaranteeing restoration of the original Chrome proxy configuration in `finally`.
- **Secure Import / Export**: Validates imported JSON against strict schemas and strips plaintext passwords when exporting.
- **Proxy Debug Modal**: Inspects Chrome's active proxy mode, `levelOfControl`, configured rules, and provides one-click copy for troubleshooting.
- *Source*: `src/features/proxy/`, `src/options/proxyOptionsController.ts`, `proxyDomBuilders.ts`, `proxyTestRunner.ts`, `proxyDebugModal.ts`.

### 2.8 🗑️ History Management
- **Quick Actions (Popup Admin Panel)**: Delete **ALL History**, **30+ Days Old**, or **7+ Days Old** with confirmation dialogs.
- **Scheduled Cleanup (Options Page)**:
  - Runs on `daily`, `weekly`, or `monthly` intervals via `chrome.alarms`.
  - Configurable retention window (`retentionDays`, `0` = delete all), optional **Delete on Startup**, and wildcard **Exclude Patterns** (`*`, `?`).
  - Displays total and 30-day history statistics.
- *Source*: `src/background/historyHandler.ts`, `src/options/historyOptionsController.ts`.

### 2.9 ⚙️ Centralized Admin Panel & Options
- **Popup Admin Panel**: Live toggles for OpenAPI UI Viewer (with inline Default UI selector), JSON Viewer, Medium Freedium, and Image Downloader—immediately persisted to `chrome.storage.sync`, updating DNR rules and broadcasting to open tabs.
- **Options Page**: Full configuration UI plus schema-validated JSON **Export / Import Settings** (`parseSettingsImport`).

---
---

## 3. Chrome Extension Permissions (`public/manifest.json`)

| Permission | Purpose |
|---|---|
| `storage` | Persist and sync feature toggles, default UI, history schedules, and proxy configs (`chrome.storage.sync` / `local`) |
| `tabs`, `activeTab`, `scripting` | Query active tab, inject isolated scripts for image/storage/full-page capture, and broadcast toggle changes |
| `declarativeNetRequest` | Rewrite `main_frame` YAML response headers so `.yaml`/`.yml` and `application/yaml` specs render inline |
| `proxy`, `webRequest`, `webRequestAuthProvider` | Apply PAC routing scripts, run connectivity tests, and fulfill proxy auth challenges automatically |
| `cookies` | Export, import, count, and clear domain cookies |
| `history`, `alarms` | Execute immediate and scheduled browsing history cleanup |
| `downloads`, `desktopCapture` | Save captured screenshots and support viewport capture |
| `contextMenus` | Add right-click **"Open in Freedium (Free Access)"** menu entry on Medium pages |

---
