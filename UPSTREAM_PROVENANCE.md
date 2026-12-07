# Upstream Provenance — `bch-tool-capcut-cli`

- **Mirror Repository:** `https://github.com/moulasilz/bch-tool-capcut-cli` (Private)
- **Frozen From Upstream:** `https://github.com/renezander030/capcut-cli`
- **Upstream Version / Commit:** `v0.32.0` (`6521c89`)
- **Author / License:** René Zander — MIT License
- **Frozen Date:** 2026-12-07
- **Local Additions Included:**
  - `mcp-server.mjs` (local stdio MCP wrapper for Antigravity around `dist/index.js`)
  - `AI_AGENT_GUIDE.md`
  - Local reference updates in `skills/capcut-edit/`
- **Reason for Private Mirror:** Third-party individual-maintained CLI + MCP server; frozen here to prevent silent upstream code injection.

## Build From This Frozen Snapshot

```powershell
npm ci
npm run build
```

This compiles TypeScript into `dist/index.js` and copies `src/enums.json` so `node mcp-server.mjs` can serve CapCut MCP tools safely offline/locally.
