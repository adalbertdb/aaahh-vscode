# 🔊 Code Break Meme

**A VS Code extension that plays a meme sound every time a terminal command fails.**

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![VS Code API](https://img.shields.io/badge/VS%20Code-%E2%89%A51.90-007ACC?logo=visualstudiocode&logoColor=white)
![Platforms](https://img.shields.io/badge/Linux%20%7C%20macOS%20%7C%20Windows-lightgrey)

`npm test` fails → *AAAHH*. A small side project to learn the VS Code extension API, and a reminder not to take broken builds too seriously.

## How it works

- Listens to VS Code's **terminal shell integration** events (`onDidEndTerminalShellExecution`) and reacts to any non-zero exit code.
- Plays the audio file you choose with whatever player your OS has: `paplay`, `aplay`, `mpg123` or `ffplay` on Linux, `afplay` on macOS, PowerShell `Media.SoundPlayer` on Windows. You can also set your own player command.
- A **cooldown** stops it from spamming when several commands fail in a row.
- Includes a manual command for testing: **Code Break Meme: Play Sound Now**.

## Try it

```bash
npm install
npm run compile
```

Press `F5` in VS Code to open an Extension Development Host, then set `codeBreakMeme.soundPath` to an audio file. The repo includes one: `AUGGHH-AHHHHH sound effect.mp3`.

## Settings

| Setting | Description |
|---|---|
| `codeBreakMeme.enabled` | Turn playback on failed commands on or off. |
| `codeBreakMeme.soundPath` | Absolute path to the audio file. |
| `codeBreakMeme.playerCommand` | Custom player command (optional; auto-detected otherwise). |
| `codeBreakMeme.cooldownMs` | Minimum time between plays, in milliseconds. |
| `codeBreakMeme.notifyOnMissingSound` | Warn when a command fails but no sound is configured. |
| `codeBreakMeme.playOnExtensionErrors` | Also play on unhandled errors in the Extension Development Host. |

> Requires a terminal with shell integration enabled (the default for bash, zsh, fish and PowerShell in recent VS Code versions).
