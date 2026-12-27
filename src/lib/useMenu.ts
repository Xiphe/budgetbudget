import { useEffect, useMemo, useState } from 'react';
import { ipcRenderer, remote, MenuItemConstructorOptions } from 'electron';
import {
  createMenu,
  createFileMenu,
  createEditMenu,
  createOpenRecent,
  CreateMenuCallbacks,
  createWindowMenu,
  createHelpMenu,
} from '../shared/createMenu';
import { useRecentFiles } from './useRecentFiles';
import { RecentFile } from '../shared/settings';

export const MENU_ID_SAVE = 'MENU_SAVE';
export const MENU_ID_SAVE_AS = 'MENU_SAVE_AS';

let cachedAppName: string | null = null;
function getAppName(): string {
  if (cachedAppName === null) {
    cachedAppName = remote.app.name;
  }
  return cachedAppName;
}

function buildMenu(
  callbacks: CreateMenuCallbacks,
  recentFiles: RecentFile[],
): Electron.Menu {
  const { refresh } = callbacks;
  const refreshEntry: MenuItemConstructorOptions[] = refresh
    ? [
        { type: 'separator' },
        {
          label: 'Refresh MoneyMoney Data',
          enabled: true,
          accelerator: 'CommandOrControl+R',
          click: refresh,
        },
      ]
    : [];
  const fileMenuEntries: MenuItemConstructorOptions[] = [
    {
      label: 'Save',
      id: MENU_ID_SAVE,
      enabled: false,
      accelerator: 'CommandOrControl+S',
      async click() {
        ipcRenderer.send('SAVE');
      },
    },
    {
      label: 'Save As...',
      id: MENU_ID_SAVE_AS,
      enabled: false,
      accelerator: 'CommandOrControl+Shift+S',
      async click() {
        ipcRenderer.send('SAVE_AS');
      },
    },
  ];

  return remote.Menu.buildFromTemplate(
    createMenu(
      getAppName(),
      [
        createFileMenu({
          fileOpen: () => ipcRenderer.invoke('MENU_FILE_OPEN'),
          fileNew: () => ipcRenderer.invoke('MENU_FILE_NEW'),
          openRecent: createOpenRecent(recentFiles, (file) =>
            ipcRenderer.invoke('MENU_FILE_OPEN_EXISTING', file),
          ),
          entries: fileMenuEntries.concat(refreshEntry),
        }),
        createEditMenu(),
        createWindowMenu(),
        createHelpMenu({
          openExternal(url, options) {
            ipcRenderer.invoke('OPEN_EXTERNAL', url, options);
          },
        }),
      ],
      callbacks,
    ),
  );
}

export default function useMenu(
  refresh?: () => void,
  openSettings?: () => void,
) {
  const recentFiles = useRecentFiles();
  const [focus, updateFocus] = useState<boolean>(true);
  const menu = useMemo(
    () =>
      buildMenu(
        {
          openSettings,
          refresh,
          welcome: () => ipcRenderer.invoke('MENU_FILE_WELCOME'),
          openAbout: () => ipcRenderer.invoke('MENU_APP_ABOUT'),
        },
        recentFiles,
      ),
    /* eslint-disable-next-line react-hooks/exhaustive-deps */
    [openSettings, refresh, recentFiles],
  );
  useEffect(() => {
    const setFocus = () => updateFocus(true);
    const setBlur = () => updateFocus(false);

    ipcRenderer.on('FOCUS', setFocus);
    ipcRenderer.on('BLUR', setBlur);

    return () => {
      ipcRenderer.off('FOCUS', setFocus);
      ipcRenderer.off('BLUR', setBlur);
    };
  }, []);
  useEffect(() => {
    if (focus) {
      remote.Menu.setApplicationMenu(menu);
    }
  }, [focus, menu]);

  return menu;
}
