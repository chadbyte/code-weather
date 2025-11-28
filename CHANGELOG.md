# Change Log

All notable changes to the "Code Weather" extension will be documented in this file.

## [1.0.0] - 2025-11-28

### 🎉 Initial Release

**Code Weather** - Visualize cognitive load in your React components at a glance.

### Features

- **Weather Icons in Explorer** - See component health directly in the file tree (☀️🌥️💧⚡🌪️)
- **Folder-Level Aggregation** - Folders display their worst component's weather
- **Multi-Metric Analysis** - Tracks 5 key metrics:
  - Component Length (lines)
  - State Complexity (useState/useReducer count)
  - Effect Overload (useEffect count)
  - JSX Density (tag count)
  - Inline Functions (arrow functions in JSX)
- **Interactive HTML Report** - Full component breakdown with:
  - Overall codebase health score (0-100)
  - Top Refactoring Priority section
  - Sortable table by any metric
  - Quick filter buttons (Disaster, Storm, Rainy, etc.)
  - Export to CSV functionality
  - Clickable filenames to jump to components
- **Smart Status Bar** - Shows project weather with:
  - Loading state with spinner
  - Overall project weather icon
  - Structured tooltip with current file metrics
  - Quick Pick menu on click
- **Theme-Aware UI** - Report adapts to your VSCode theme
- **Real-Time Analysis** - Updates on file save and open
- **Workspace-Wide Scanning** - Analyzes all React files in your project
- **Smart Exclusions** - Ignores node_modules, dist, build, .next, out, coverage

### Weather Thresholds

- ☀️ **Sunny** - Clean and simple (≤80 lines, ≤1 effect, ≤2 states)
- 🌥️ **Cloudy** - Getting complex (80-149 lines, 2-3 effects, 3-4 states)
- 💧 **Rainy** - Refactoring recommended (150-299 lines, 3-5 effects, 4-8 states)
- ⚡ **Storm** - Needs immediate attention (300-999 lines, 5-10 effects, 8-15 states)
- 🌪️ **Disaster** - Critical priority (1000+ lines OR 10+ effects OR 15+ states OR 150+ JSX tags)

### Commands

- `Code Weather: Show Report` - Open the full interactive report
- `Code Weather: Refresh Analysis` - Clear cache and re-analyze all files
- `Code Weather: Show Worst Components` - Jump to the worst components report

### Supported Frameworks

- ✅ React
- ✅ Next.js
- ✅ Vite
- ✅ Create React App
- ✅ Any React setup

---

**Made with ❤️ (and clean code) by ChadByte**
