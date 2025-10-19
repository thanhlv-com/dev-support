# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview
This is a Chrome Browser Extension (Manifest V3) for developer productivity and support. The extension provides multiple tools including Medium Freedium redirect, JSON viewer, image downloader, screen capture, proxy management, storage management, and browser history cleanup.

## Technology Stack
- **Frontend**: React 18.2.0 with TypeScript (strict mode)
- **Build System**: Webpack 5.x with TypeScript and Babel loaders
- **Extension API**: Chrome Extension Manifest V3
- **Package Manager**: npm (requires Node.js 16.0.0+)

## Development Commands

### Building
```bash
# Production build
npm run build

# Development build with source maps
npm run build:dev

# Development build with file watching
npm run watch
```

### Code Quality
```bash
# Run ESLint
npm run lint

# Fix ESLint issues automatically
npm run lint:fix

# TypeScript type checking (no emit)
npm run type-check

# TypeScript type checking with watch mode
npm run type-check:watch
```

### Extension Packaging
```bash
# Clean, build, and create zip file for Chrome Web Store
npm run package

# Clean dist directory
npm run clean
```

### Icon Management
```bash
# Convert SVG icons to PNG format
npm run icons:convert

# Generate icon previews
npm run icons:preview
```

## Architecture Overview

### Entry Points
The extension has four main entry points defined in `webpack.config.js`:
- `popup.tsx`: Main popup UI (React application)
- `background.ts`: Service worker for extension logic
- `content.ts`: Content script injected into web pages
- `options.ts`: Options/settings page

### Directory Structure
- `src/features/`: Modular feature implementations
  - `image-downloader/`: Image downloading functionality
  - `json-viewer/`: JSON formatting and viewing
  - `proxy/`: Proxy configuration management
  - `screen-capture/`: Screenshot and screen recording
  - `storage-manager/`: Browser storage management (cookies, localStorage, etc.)
- `src/components/`: React UI components
- `src/assets/styles/`: CSS stylesheets for different parts of the extension
- `src/types/`: TypeScript type definitions
- `public/`: Static assets including manifest.json and HTML files

### Key Architectural Patterns
- **Modular Features**: Each feature is self-contained in its own directory with TypeScript classes
- **Message Passing**: Background script handles communication between popup, content scripts, and Chrome APIs
- **Singleton Pattern**: Feature managers use singleton pattern (e.g., `ProxyManager.getInstance()`)
- **Event-Driven**: Uses Chrome extension event listeners for tab updates, alarms, context menus

### Chrome Extension Permissions
The extension uses extensive permissions including:
- Storage (sync and local)
- Active tab access
- History management
- Proxy configuration
- Desktop capture for screenshots
- Downloads API
- Cookies access
- All URLs access for content injection

## Development Notes

### TypeScript Configuration
- Uses strict mode with `noEmitOnError: true`
- Path alias `@/*` maps to `./src/*` for imports
- Includes Chrome extension types via `@types/chrome`

### Build Process
- Webpack copies static assets from `public/` to `dist/`
- CSS files are extracted in production, inlined in development
- Source maps enabled in development mode
- Console logs are stripped in production builds

### Feature Implementation
When adding new features:
1. Create a new directory under `src/features/`
2. Implement as TypeScript class with singleton pattern if needed
3. Add message handlers in `background.ts` if Chrome API access is required
4. Update the popup UI in `src/components/PopupApp.tsx` if user interaction is needed
5. Add any required permissions to `public/manifest.json`

### Content Script Integration
The extension injects content scripts on all URLs and includes special handling for Medium.com pages for the Freedium redirect feature.

### Testing
Currently no formal testing framework is set up (`npm test` just exits with a placeholder). Consider implementing tests before making significant changes to core functionality.