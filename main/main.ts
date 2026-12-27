import {
  app,
  BrowserWindow,
  dialog,
  Menu,
  ipcMain,
  nativeTheme,
  systemPreferences,
} from 'electron';
import createWindowManager from './windowManager';
import createOpenFile from './createOpenFileHandler';
import disableUnused from './disableUnused';
import { createDefaultMenu } from './defaultMenu';
import registerSave from './registerSave';
import moneymoneyHandlers from './moneymoney/handlers';
import getSettings from '../src/shared/settings';
import { autoUpdater } from 'electron-updater';
import { openAboutWindow } from './aboutWindow';

/* Prevent CALayer overlay errors on Intel Macs while keeping GPU-composited animations smooth */
app.commandLine.appendSwitch('disable-mac-overlays');

autoUpdater.channel = 'alpha';

export default function main() {
  disableUnused(app);
  autoUpdater.checkForUpdatesAndNotify();

  const settings = getSettings();
  const windowManager = createWindowManager(app, ipcMain, settings);
  windowManager.init();

  const openFile = createOpenFile(windowManager.createWindow);
  const defaultMenu = createDefaultMenu(
    windowManager.createWindow,
    openFile,
    settings,
  );
  registerSave(ipcMain, windowManager);
  const mmHandlers = moneymoneyHandlers(ipcMain);

  ipcMain.handle('MENU_FILE_OPEN', openFile);
  ipcMain.handle('MENU_APP_ABOUT', () => {
    openAboutWindow();
  });
  ipcMain.handle(
    'SHOW_UNSAVED_DIALOG',
    async (ev): Promise<number> => {
      const win = BrowserWindow.fromWebContents(ev.sender);
      const options = {
        type: 'question' as const,
        message: 'You have unsaved changes, do you really want to quit?',
        buttons: ['Save & Quit', 'Discard & Quit', 'Cancel'],
      };
      const { response } = win
        ? await dialog.showMessageBox(win, options)
        : await dialog.showMessageBox(options);
      return response;
    },
  );
  ipcMain.handle(
    'SHOW_ROLLOVER_CONTEXT_MENU',
    async (ev, overspendRollover: boolean): Promise<boolean> => {
      const win = BrowserWindow.fromWebContents(ev.sender);
      return new Promise<boolean>((resolve) => {
        const menu = Menu.buildFromTemplate([
          {
            label: overspendRollover
              ? 'Stop overspending rollover'
              : 'Rollover overspending',
            click: () => resolve(true),
          },
        ]);
        menu.popup({
          window: win || undefined,
          callback: () => resolve(false),
        });
      });
    },
  );
  nativeTheme.on('updated', () => {
    windowManager.broadcast('UPDATE_SCHEME');
  });
  const colorPrefSubId = systemPreferences.subscribeNotification(
    'AppleColorPreferencesChangedNotification',
    () => windowManager.broadcast('UPDATE_COLOR_PREFERENCES'),
  );
  let localeCC = app.getLocaleCountryCode();
  const localeSubId = systemPreferences.subscribeNotification(
    'NSCurrentLocaleDidChangeNotification',
    () => {
      const newCC = app.getLocaleCountryCode();
      if (newCC !== localeCC) {
        localeCC = newCC;
        windowManager.broadcast('UPDATE_LOCALE_COUNTRY_CODE');
      }
    },
  );
  app.on('will-quit', () => {
    systemPreferences.unsubscribeNotification(colorPrefSubId);
    systemPreferences.unsubscribeNotification(localeSubId);
  });
  app.on('window-all-closed', () => {
    mmHandlers.clearMemoryCache();
    defaultMenu.activate();
  });
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      windowManager.createWindow({ type: 'welcome' });
    }
  });
}
