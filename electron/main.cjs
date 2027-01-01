const { app, BrowserWindow, shell } = require("electron");

const APP_URL = "https://mamu.eckson.workers.dev/super-admin";
const TRUSTED_ORIGIN = "https://mamu.eckson.workers.dev";

function createWindow() {
  const window = new BrowserWindow({
    width: 1360,
    height: 900,
    minWidth: 900,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    title: "MAMU Super Admin",
    backgroundColor: "#10131b",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true
    }
  });

  window.once("ready-to-show", () => window.show());
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(TRUSTED_ORIGIN + "/")) return { action: "allow" };
    if (url.startsWith("https://") || url.startsWith("mailto:") || url.startsWith("tel:")) {
      void shell.openExternal(url);
    }
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(TRUSTED_ORIGIN + "/") && url !== TRUSTED_ORIGIN) {
      event.preventDefault();
      if (url.startsWith("https://")) void shell.openExternal(url);
    }
  });
  window.loadURL(APP_URL);
}

app.setAppUserModelId("com.eam.mamu.superadmin.desktop");
app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
