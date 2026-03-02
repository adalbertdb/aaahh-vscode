import * as vscode from 'vscode';
import { access } from 'node:fs/promises';
import { constants as fsConstants } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

type PlayerSpec = {
  command: string;
  args: (filePath: string) => string[];
};

const DEFAULT_COOLDOWN_MS = 1200;

export function activate(context: vscode.ExtensionContext): void {
  let lastPlayedAt = 0;
  let warnedMissingPath = false;

  const maybePlayOnFailure = async (missingSoundMessage: string): Promise<void> => {
    const cfg = vscode.workspace.getConfiguration('codeBreakMeme');
    if (!cfg.get<boolean>('enabled', true)) {
      return;
    }

    const cooldownMs = Math.max(0, cfg.get<number>('cooldownMs', DEFAULT_COOLDOWN_MS));
    const now = Date.now();
    if (now - lastPlayedAt < cooldownMs) {
      return;
    }

    const played = await playConfiguredSound(false);
    if (played) {
      lastPlayedAt = now;
      warnedMissingPath = false;
      return;
    }

    if (!warnedMissingPath && cfg.get<boolean>('notifyOnMissingSound', true)) {
      warnedMissingPath = true;
      const picked = await vscode.window.showWarningMessage(missingSoundMessage, 'Open Settings');
      if (picked === 'Open Settings') {
        void vscode.commands.executeCommand('workbench.action.openSettings', 'codeBreakMeme.soundPath');
      }
    }
  };

  const playCommand = vscode.commands.registerCommand('codeBreakMeme.playNow', async () => {
    await playConfiguredSound(true);
  });

  context.subscriptions.push(playCommand);

  const shellIntegrationRegistration = registerShellExecutionListener(async (exitCode: number) => {
    if (exitCode === 0) {
      return;
    }
    await maybePlayOnFailure('Code Break Meme: command failed, but no valid soundPath is configured.');
  });

  context.subscriptions.push(shellIntegrationRegistration);

  const onUnhandledRejection = (): void => {
    const cfg = vscode.workspace.getConfiguration('codeBreakMeme');
    if (!cfg.get<boolean>('playOnExtensionErrors', true)) {
      return;
    }
    void maybePlayOnFailure('Code Break Meme: extension error detected, but no valid soundPath is configured.');
  };

  const onUncaughtException = (): void => {
    const cfg = vscode.workspace.getConfiguration('codeBreakMeme');
    if (!cfg.get<boolean>('playOnExtensionErrors', true)) {
      return;
    }
    void maybePlayOnFailure('Code Break Meme: extension error detected, but no valid soundPath is configured.');
  };

  process.on('unhandledRejection', onUnhandledRejection);
  process.on('uncaughtException', onUncaughtException);

  context.subscriptions.push(
    new vscode.Disposable(() => {
      process.off('unhandledRejection', onUnhandledRejection);
      process.off('uncaughtException', onUncaughtException);
    })
  );
}

export function deactivate(): void {
  // no-op
}

function registerShellExecutionListener(onFailure: (exitCode: number) => Promise<void>): vscode.Disposable {
  const api = vscode.window as unknown as {
    onDidEndTerminalShellExecution?: (listener: (event: { execution: { exitCode?: number } }) => void) => vscode.Disposable;
  };

  if (!api.onDidEndTerminalShellExecution) {
    void vscode.window.showWarningMessage(
      'Code Break Meme: your VS Code version does not expose terminal shell execution events. Update VS Code to use this extension.'
    );
    return new vscode.Disposable(() => undefined);
  }

  return api.onDidEndTerminalShellExecution(async (event) => {
    const code = event.execution.exitCode;
    if (typeof code !== 'number' || code === 0) {
      return;
    }

    await onFailure(code);
  });
}

async function playConfiguredSound(forceMessageIfMissing: boolean): Promise<boolean> {
  const cfg = vscode.workspace.getConfiguration('codeBreakMeme');
  const soundPath = cfg.get<string>('soundPath', '').trim();

  if (!soundPath) {
    if (forceMessageIfMissing) {
      await vscode.window.showInformationMessage('Set codeBreakMeme.soundPath to a local audio file first.');
    }
    return false;
  }

  const exists = await canReadPath(soundPath);
  if (!exists) {
    await vscode.window.showErrorMessage(`Code Break Meme: sound file not found or unreadable: ${soundPath}`);
    return false;
  }

  const player = await resolvePlayer(cfg.get<string>('playerCommand', '').trim(), soundPath);
  if (!player) {
    await vscode.window.showErrorMessage(
      'Code Break Meme: no audio player found. Set codeBreakMeme.playerCommand or install a supported player.'
    );
    return false;
  }

  try {
    await execFileAsync(player.command, player.args(soundPath));
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await vscode.window.showErrorMessage(`Code Break Meme: failed to play sound (${message})`);
    return false;
  }
}

async function canReadPath(filePath: string): Promise<boolean> {
  try {
    await access(filePath, fsConstants.R_OK);
    return true;
  } catch {
    return false;
  }
}

async function resolvePlayer(configuredCommand: string, soundPath: string): Promise<PlayerSpec | undefined> {
  if (configuredCommand) {
    return {
      command: configuredCommand,
      args: (filePath) => [filePath]
    };
  }

  if (process.platform === 'darwin') {
    if (await commandExists('afplay')) {
      return { command: 'afplay', args: (filePath) => [filePath] };
    }
    return undefined;
  }

  if (process.platform === 'win32') {
    return {
      command: 'powershell',
      args: (filePath) => [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        `(New-Object Media.SoundPlayer '${escapeSingleQuotes(filePath)}').PlaySync();`
      ]
    };
  }

  const linuxCandidates: PlayerSpec[] = [
    { command: 'paplay', args: (filePath) => [filePath] },
    { command: 'aplay', args: (filePath) => [filePath] },
    { command: 'mpg123', args: (filePath) => [filePath] },
    { command: 'ffplay', args: (filePath) => ['-nodisp', '-autoexit', '-loglevel', 'error', filePath] }
  ];

  for (const candidate of linuxCandidates) {
    if (await commandExists(candidate.command)) {
      return candidate;
    }
  }

  const soundExt = soundPath.split('.').pop()?.toLowerCase();
  if (soundExt === 'wav') {
    return { command: 'aplay', args: (filePath) => [filePath] };
  }

  return undefined;
}

async function commandExists(command: string): Promise<boolean> {
  try {
    await execFileAsync('which', [command]);
    return true;
  } catch {
    return false;
  }
}

function escapeSingleQuotes(input: string): string {
  return input.replace(/'/g, "''");
}
