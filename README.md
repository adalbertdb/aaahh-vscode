# Code Break Meme (VS Code Extension)

Play a meme sound whenever a terminal command fails.

## Features

- Detects non-zero exit codes from terminal shell integration.
- Plays your configured local audio file.
- Has a cooldown to avoid spam.
- Includes a manual command: **Code Break Meme: Play Sound Now**.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Build extension:
   ```bash
   npm run compile
   ```
3. Press `F5` in VS Code to launch the Extension Development Host.
4. In the dev host settings, set `codeBreakMeme.soundPath` to a local audio file (for example `/home/you/sounds/bruh.mp3`).

## Settings

- `codeBreakMeme.enabled`: enable/disable playback on failed commands.
- `codeBreakMeme.soundPath`: absolute path to your local audio file.
- `codeBreakMeme.playerCommand`: custom player command (optional).
- `codeBreakMeme.cooldownMs`: minimum interval between plays.
- `codeBreakMeme.notifyOnMissingSound`: warning when no valid sound path exists.

## Notes

- Requires VS Code shell integration events support.
- On Linux, auto-detects one of: `paplay`, `aplay`, `mpg123`, `ffplay`.
