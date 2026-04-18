/**
 * preload.js — Electron contextBridge API exposure.
 * Only exposes a minimal, safe API surface to the renderer.
 * No Node.js APIs are exposed directly.
 */

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("educoreAPI", {
  /**
   * Send an IPC message to the main process.
   * @param {string} channel
   * @param {any} data
   * @returns {Promise<any>}
   */
  invoke: (channel, data) => {
    const allowedChannels = ["get-app-version", "open-external", "show-save-dialog"];
    if (!allowedChannels.includes(channel)) {
      return Promise.reject(new Error(`Channel "${channel}" is not allowed`));
    }
    return ipcRenderer.invoke(channel, data);
  },

  /** Application version string from package.json */
  getVersion: () => ipcRenderer.invoke("get-app-version"),

  /** Open a URL in the system default browser */
  openExternal: (url) => ipcRenderer.invoke("open-external", url),

  /** Platform identification for OS-specific UI hints */
  platform: process.platform,
});


