#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const CLI_PATH = join(__dirname, "dist", "index.js");

function runCli(args, inputData = null) {
  const options = {
    encoding: "utf-8",
    env: process.env,
    windowsHide: true,
  };
  if (inputData !== null) {
    options.input = inputData;
  }

  const result = spawnSync(process.execPath, [CLI_PATH, ...args], options);
  const stdout = (result.stdout || "").trim();
  const stderr = (result.stderr || "").trim();

  let parsed = null;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    // not JSON
  }

  return {
    success: result.status === 0,
    status: result.status,
    data: parsed,
    rawOutput: stdout,
    error: stderr || (result.status !== 0 ? stdout : undefined),
  };
}

function formatResponse(res) {
  if (res.data) {
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(res.data, null, 2),
        },
      ],
    };
  }
  return {
    content: [
      {
        type: "text",
        text: res.rawOutput || res.error || (res.success ? "Success" : "Failed with status " + res.status),
      },
    ],
  };
}

const server = new McpServer({
  name: "capcut-mcp-server",
  version: "0.32.0",
});

// 1. List projects
server.tool(
  "capcut_list_projects",
  "List all CapCut and JianYing draft projects found on this machine.",
  {
    query: z.string().optional().describe("Optional search filter for project names"),
  },
  async ({ query }) => {
    const args = ["projects", "--names"];
    if (query) args.push(query);
    const res = runCli(args);
    return formatResponse(res);
  }
);

// 2. Doctor preflight
server.tool(
  "capcut_doctor",
  "Check system environment, detected CapCut directories, FFmpeg, Whisper, and capabilities.",
  {},
  async () => {
    const res = runCli(["doctor"]);
    return formatResponse(res);
  }
);

// 3. Project Info
server.tool(
  "capcut_get_info",
  "Get overview and material summary of a CapCut project (duration, resolution, fps, tracks, segments).",
  {
    project: z.string().describe("Project name or path to project folder / draft_content.json"),
  },
  async ({ project }) => {
    const res = runCli(["info", project]);
    return formatResponse(res);
  }
);

// 4. Init Project
server.tool(
  "capcut_init_project",
  "Create a new empty CapCut project draft from template.",
  {
    name: z.string().describe("Project name (must be unique or new)"),
    ratio: z
      .enum(["16:9", "9:16", "1:1", "4:3", "3:4"])
      .optional()
      .describe("Canvas aspect ratio (default: 16:9; use 9:16 for TikTok/Shorts/Reels)"),
  },
  async ({ name, ratio }) => {
    const args = ["init", name];
    if (ratio) args.push("--ratio", ratio);
    const res = runCli(args);
    return formatResponse(res);
  }
);

// 5. Quickstart
server.tool(
  "capcut_quickstart",
  "One-command creation of a ready-to-edit project with video, audio, or SRT captions.",
  {
    name: z.string().describe("Project name"),
    video: z.string().optional().describe("Path to video file"),
    audio: z.string().optional().describe("Path to audio file"),
    srt: z.string().optional().describe("Path to SRT subtitle file"),
    ratio: z.enum(["16:9", "9:16", "1:1", "4:3", "3:4"]).optional().describe("Canvas aspect ratio"),
  },
  async ({ name, video, audio, srt, ratio }) => {
    const args = ["quickstart", name];
    if (video) args.push("--video", video);
    if (audio) args.push("--audio", audio);
    if (srt) args.push("--srt", srt);
    if (ratio) args.push("--ratio", ratio);
    const res = runCli(args);
    return formatResponse(res);
  }
);

// 6. Add Text
server.tool(
  "capcut_add_text",
  "Add styled text or caption to a project timeline.",
  {
    project: z.string().describe("Project name or path"),
    start: z.string().describe("Start time (e.g. '0s', '1.5s', '1000ms')"),
    duration: z.string().describe("Duration (e.g. '3s', '500ms')"),
    text: z.string().describe("Text content"),
    fontSize: z.number().optional().describe("Font size (default: 12)"),
    color: z.string().optional().describe("Hex color code, e.g. '#ffffff'"),
  },
  async ({ project, start, duration, text, fontSize, color }) => {
    const args = ["add-text", project, start, duration, text];
    if (fontSize) args.push("--font-size", String(fontSize));
    if (color) args.push("--color", color);
    const res = runCli(args);
    return formatResponse(res);
  }
);

// 7. Import SRT
server.tool(
  "capcut_import_srt",
  "Import an SRT subtitle file into a CapCut project as editable caption track.",
  {
    project: z.string().describe("Project name or path"),
    srtFile: z.string().describe("Path to the SRT subtitle file"),
  },
  async ({ project, srtFile }) => {
    const res = runCli(["import-srt", project, srtFile]);
    return formatResponse(res);
  }
);

// 8. Add Video / Audio
server.tool(
  "capcut_add_media",
  "Add a video or audio file to a project timeline.",
  {
    project: z.string().describe("Project name or path"),
    type: z.enum(["video", "audio"]).describe("Type of media to add"),
    file: z.string().describe("Path to the media file"),
    start: z.string().optional().describe("Timeline start position (e.g. '0s')"),
    duration: z.string().optional().describe("Duration in timeline (e.g. '5s')"),
  },
  async ({ project, type, file, start, duration }) => {
    const cmd = type === "video" ? "add-video" : "add-audio";
    const args = [cmd, project, file];
    if (start) args.push("--start", start);
    if (duration) args.push("--duration", duration);
    const res = runCli(args);
    return formatResponse(res);
  }
);

// 9. Lint & Repair
server.tool(
  "capcut_lint_project",
  "Check a draft for timeline overlaps, missing files, frame errors, and optionally auto-repair them.",
  {
    project: z.string().describe("Project name or path"),
    fix: z.boolean().optional().describe("Auto-repair fixable issues (gaps, overlaps, long cues)"),
  },
  async ({ project, fix }) => {
    const args = ["lint", project];
    if (fix) args.push("--fix");
    const res = runCli(args);
    return formatResponse(res);
  }
);

// 10. List Tracks & Segments
server.tool(
  "capcut_list_tracks",
  "List all tracks and segments in a project timeline.",
  {
    project: z.string().describe("Project name or path"),
  },
  async ({ project }) => {
    const res = runCli(["tracks", project]);
    return formatResponse(res);
  }
);

// 11. Batch Operations
server.tool(
  "capcut_batch_edit",
  "Execute a batch of transactional timeline edits (e.g. set-text, volume, speed, shift, trim).",
  {
    project: z.string().describe("Project name or path"),
    operations: z
      .array(
        z.object({
          cmd: z.enum(["set-text", "shift", "shift-all", "speed", "volume", "opacity", "trim"]),
          id: z.string().describe("Segment ID prefix"),
        }).passthrough()
      )
      .describe("Array of operations to execute in one transaction"),
  },
  async ({ project, operations }) => {
    const jsonLines = operations.map((op) => JSON.stringify(op)).join("\n");
    const res = runCli(["batch", project], jsonLines);
    return formatResponse(res);
  }
);

// 12. Execute Any Raw Command
server.tool(
  "capcut_execute_command",
  "Execute any capcut-cli command directly (e.g. cut, speed, volume, keyframe, anim, effect, render, serve).",
  {
    command: z.string().describe("The capcut-cli subcommand (e.g. 'segments', 'texts', 'cut', 'speed', etc.)"),
    args: z.array(z.string()).describe("Arguments passed to the command"),
  },
  async ({ command, args }) => {
    const res = runCli([command, ...args]);
    return formatResponse(res);
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  process.stderr.write("CapCut MCP Server running on stdio\n");
}

main().catch((err) => {
  process.stderr.write(`Fatal error: ${err.message}\n`);
  process.exit(1);
});
