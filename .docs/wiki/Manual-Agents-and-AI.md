# Agents and AI

FormWeb can be changed by AI agents (Claude Code, Codex, OpenCode, Grok Build, Cursor, Antigravity) through its MCP server, and can write copy and draft pages with an AI provider you choose. Every change an agent makes is one undo step and shows in the window at once.
## Allow agents

Agents can do nothing until you allow them:

- **Window > Allow agents (MCP and terminal)** turns agent access on or off. The Agent Connect window shows Agents on or Agents off.
- **Window > Agent Connect** shows each agent program, whether its project config is ready (Project config ready, Config edited by hand, Config missing), **Write config**, **Open** (starts the program in a tab of the dock), approvals and the activity list.
- Under Approvals, "Ask me before an agent deletes, replaces the open project or changes retention" makes risky changes wait until you press **Allow** or **Deny**.

## The agent dock (desktop)

**View > Toggle agent dock** (Ctrl+J, Cmd+J) opens the dock under the canvas. Its tabs:

| Tab | How to open | What it is |
| --- | --- | --- |
| Chat | **View > Chat with Claude** (Ctrl+Alt+J) | A chat with Claude Code, streamed into the dock, with FormWeb's tools |
| Claude Code | **View > Claude Code** (Ctrl+Shift+J) | Claude Code in a terminal with FormWeb's tools |
| Terminal | **View > Terminal** (Ctrl+\`), **View > New terminal session** | A shell in the FormWeb folder |
| Codex, OpenCode, Grok Build, Cursor agent, Ollama | The View menu, or the dock's More agents menu | Each program in its own tab, with FormWeb's tools (Ollama opens on the model chosen in Preferences) |
| Antigravity | The dock's More agents menu, or Agent Connect | Google's `agy` program with FormWeb's tools |
| AI providers | The dock | Choose and test the AI provider |

A program that is not installed has an **Install** button in More agents, and the View menu has Install Claude Code, Install Codex, Install OpenCode, Install Grok Build, Install Cursor, Install Antigravity and Install Ollama. Each runs its maker's official installer in a new terminal tab, with the command shown. Grok Build needs a SuperGrok or X Premium+ plan to sign in.

**View > formweb doctor** and **View > formweb run --list** run those checks in a terminal tab.

## AI writing and page drafts

- The AI writer, under the text in the Content tab, offers **Rewrite**, **Shorten**, **Lengthen**, **Change tone** and **Write from a brief**, shows the current text beside **Suggested text (you can edit it)**, and has **Try again**. Nothing changes until you accept.
- **Page > Generate pages from a description...** drafts pages from a description.

Both use the AI provider chosen in **Preferences > Plugins > AI providers**: FormVis's setting (the default), OpenCode, OpenCode Go, Anthropic, OpenAI, xAI, Google, OpenRouter, Ollama, LM Studio or your own OpenAI-compatible service. Keys stay in the system keychain, or in FormWeb's encrypted key file where there is none, and go only to that provider.

## Agents from outside the app

Any MCP client on this computer can connect to `http://127.0.0.1:PORT/mcp` while Agents is on. In the desktop app, **Write config** in Agent Connect writes `.mcp.json`, `.codex/config.toml` and `.cursor/mcp.json` into the FormWeb folder with the address the app uses now; for Antigravity it adds a `formweb` entry to its own settings file. If the app later starts on another port, press **Write config** again.

A connected agent has 106 tools: it can read and change pages, styles, components, collections, translations and timelines, insert Library sections, import a site, run the audit, export, and publish on this computer. Adding `anime.js` and switching agent access stay yours: no agent can do either.

## On Android

The dock has three tabs on Android: Termux agents, AI providers and Ollama. Claude Code, Codex, OpenCode and Grok Build run in Termux; see [[Manual-Android]]. Terminal tabs are desktop only.

## Related

[[User-Manual]] · [[Agents-and-MCP]] · [[Manual-Settings-and-Shortcuts]] · [Agent quick start](https://github.com/nodemode-dev/formweb/blob/main/docs/AGENT_QUICKSTART.md)
