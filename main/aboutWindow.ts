import { app, BrowserWindow, nativeTheme, shell } from 'electron';

declare const __APP_VERSION__: string;
declare const __APP_DESCRIPTION__: string;
declare const __APP_LICENSE__: string;
declare const __APP_LOGO__: string;
declare const __UPSTREAM_AUTHOR__: string;
declare const __UPSTREAM_REPOSITORY__: string;
declare const __FORK_MAINTAINER__: string;
declare const __FORK_REPOSITORY__: string;
declare const __GIT_BRANCH__: string;
declare const __GIT_COMMIT__: string;
declare const __BUILD_DATE__: string;

let aboutWindow: BrowserWindow | null = null;

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

export function openAboutWindow(): void {
    if (aboutWindow && !aboutWindow.isDestroyed()) {
        aboutWindow.focus();
        return;
    }

    const version =
        typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : app.getVersion();
    const branch =
        typeof __GIT_BRANCH__ !== 'undefined' ? __GIT_BRANCH__ : 'local';
    const commit =
        typeof __GIT_COMMIT__ !== 'undefined' ? __GIT_COMMIT__ : 'dev';
    const buildDate =
        typeof __BUILD_DATE__ !== 'undefined' ? __BUILD_DATE__ : 'unpacked';
    const rawDescription =
        typeof __APP_DESCRIPTION__ !== 'undefined'
            ? __APP_DESCRIPTION__
            : 'Work with monthly budgets alongside MoneyMoney';
    const description = rawDescription
        .replace(/^./, (c) => c.toUpperCase())
        .replace(/\bmoneymoney\b/gi, 'MoneyMoney');
    const license =
        typeof __APP_LICENSE__ !== 'undefined'
            ? __APP_LICENSE__
            : 'GPL-3.0-or-later';
    const upstreamAuthor =
        typeof __UPSTREAM_AUTHOR__ !== 'undefined'
            ? __UPSTREAM_AUTHOR__
            : 'Hannes Diercks (Xiphe)';
    const upstreamRepository =
        typeof __UPSTREAM_REPOSITORY__ !== 'undefined'
            ? __UPSTREAM_REPOSITORY__
            : ['https://github.com', 'Xiphe', 'budgetbudget'].join('/');
    const forkMaintainer =
        typeof __FORK_MAINTAINER__ !== 'undefined' ? __FORK_MAINTAINER__ : 'roul76';
    const forkRepository =
        typeof __FORK_REPOSITORY__ !== 'undefined'
            ? __FORK_REPOSITORY__
            : ['https://github.com', 'roul76', 'budgetbudget'].join('/');

    const logoDataUrl =
        typeof __APP_LOGO__ !== 'undefined' && __APP_LOGO__
            ? __APP_LOGO__
            : null;
    const isDark = nativeTheme.shouldUseDarkColors;

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>About ${escapeHtml(app.name)}</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg: #242424;
      --fg: #f0f0f0;
      --muted: #9e9e9e;
      --border: #3a3a3a;
      --badge-bg: #303030;
      --badge-border: #424242;
      --link: #4da3ff;
    }
    @media (prefers-color-scheme: light) {
      :root {
        --bg: #f6f6f6;
        --fg: #1d1d1f;
        --muted: #6e6e73;
        --border: #dcdce0;
        --badge-bg: #eaeaea;
        --badge-border: #d2d2d7;
        --link: #0066cc;
      }
    }
    * {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      padding: 24px 28px;
      overflow: hidden;
      background-color: var(--bg);
      color: var(--fg);
      font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif;
      font-size: 13px;
      line-height: 1.5;
      -webkit-user-select: none;
      user-select: none;
    }
    .header {
      display: flex;
      align-items: center;
      gap: 16px;
      padding-bottom: 16px;
      border-bottom: 1px solid var(--border);
    }
    .logo {
      width: 56px;
      height: 56px;
      border-radius: 12px;
      flex-shrink: 0;
    }
    .titleGroup h1 {
      margin: 0;
      font-size: 19px;
      font-weight: 700;
      letter-spacing: -0.01em;
    }
    .subtitle {
      margin: 2px 0 0;
      color: var(--muted);
      font-size: 12.5px;
    }
    .versionBadge {
      display: inline-block;
      margin-top: 6px;
      padding: 2px 8px;
      border-radius: 4px;
      background: var(--badge-bg);
      border: 1px solid var(--badge-border);
      color: var(--fg);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11.5px;
    }
    .section {
      padding: 14px 0;
      border-bottom: 1px solid var(--border);
    }
    .section:last-of-type {
      border-bottom: none;
      padding-bottom: 8px;
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 16px;
      margin: 6px 0;
    }
    .label {
      color: var(--muted);
      flex-shrink: 0;
    }
    .value {
      color: var(--fg);
      text-align: right;
    }
    .mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px;
      white-space: nowrap;
    }
    a {
      color: var(--link);
      text-decoration: none;
    }
    a:hover {
      text-decoration: underline;
    }
    .footer {
      margin-top: 12px;
      text-align: center;
      font-size: 11px;
      line-height: 1.45;
      color: var(--muted);
    }
    .disclaimer {
      margin-top: 4px;
      font-size: 10.5px;
      opacity: 0.85;
    }
  </style>
</head>
<body>
  <div class="header">
    ${logoDataUrl ? `<img class="logo" src="${logoDataUrl}" alt="" />` : ''}
    <div class="titleGroup">
      <h1>${escapeHtml(app.name)}</h1>
      <p class="subtitle">${escapeHtml(description)}</p>
      <span class="versionBadge">${escapeHtml(version)} · ${escapeHtml(branch)} @ ${escapeHtml(commit)}</span>
    </div>
  </div>

  <div class="section">
    <div class="row">
      <span class="label">Original Author</span>
      <span class="value">${escapeHtml(upstreamAuthor)} (active until 2023)</span>
    </div>
    <div class="row">
      <span class="label">Upstream Repository</span>
      <span class="value"><a href="${escapeHtml(upstreamRepository)}">${escapeHtml(upstreamRepository)}</a></span>
    </div>
    <div class="row">
      <span class="label">Fork Maintainer</span>
      <span class="value">${escapeHtml(forkMaintainer)}</span>
    </div>
    <div class="row">
      <span class="label">Fork Repository</span>
      <span class="value"><a href="${escapeHtml(forkRepository)}">${escapeHtml(forkRepository)}</a></span>
    </div>
  </div>

  <div class="section">
    <div class="row">
      <span class="label">Built on</span>
      <span class="value mono">${escapeHtml(buildDate)}</span>
    </div>
    <div class="row">
      <span class="label">Runtime</span>
      <span class="value mono">Electron ${escapeHtml(process.versions.electron)} · Chrome ${escapeHtml(process.versions.chrome)} · Node ${escapeHtml(process.versions.node)} (${escapeHtml(process.arch)})</span>
    </div>
    <div class="row">
      <span class="label">License</span>
      <span class="value">${escapeHtml(license)}</span>
    </div>
  </div>

  <div class="footer">
    <div>© 2020–2023 ${escapeHtml(upstreamAuthor)} · Fork maintained by ${escapeHtml(forkMaintainer)}</div>
    <div class="disclaimer">MoneyMoney is a trademark of MRH applications GmbH. BudgetBudget is an independent open-source project and not affiliated with MRH applications GmbH.</div>
  </div>

  <script>
    window.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        window.close();
      }
    });
  </script>
</body>
</html>`;

    const parent = BrowserWindow.getFocusedWindow() || undefined;

    aboutWindow = new BrowserWindow({
        width: 580,
        height: 465,
        parent,
        resizable: false,
        minimizable: false,
        maximizable: false,
        fullscreenable: false,
        title: `About ${app.name}`,
        backgroundColor: isDark ? '#242424' : '#f6f6f6',
        webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
        },
    });

    aboutWindow.setMenuBarVisibility(false);

    /* Open external links in default system browser instead of navigating or opening Electron windows */
    aboutWindow.webContents.on('will-navigate', (ev, url) => {
        if (url.startsWith('http://') || url.startsWith('https://')) {
            ev.preventDefault();
            shell.openExternal(url);
        }
    });
    aboutWindow.webContents.setWindowOpenHandler(({ url }) => {
        if (url.startsWith('http://') || url.startsWith('https://')) {
            shell.openExternal(url);
        }
        return { action: 'deny' };
    });

    aboutWindow.on('closed', () => {
        aboutWindow = null;
    });

    aboutWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
}
