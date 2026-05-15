const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("livePersona", {
  getInitialState: () => ipcRenderer.invoke("state:get"),
  saveSettings: (settings) => ipcRenderer.invoke("settings:save", settings),
  updateProfile: (profile) => ipcRenderer.invoke("profile:update", profile),
  saveAudienceProfiles: (profiles) => ipcRenderer.invoke("audience-profiles:save", profiles),
  startSession: (payload) => ipcRenderer.invoke("session:start", payload),
  endSession: () => ipcRenderer.invoke("session:end"),
  getSources: () => ipcRenderer.invoke("capture:sources"),
  setLiveWindowSize: (size) => ipcRenderer.invoke("live-window:size", size),
  openSetup: () => ipcRenderer.invoke("window:setup"),
  onSessionUpdate: (handler) => {
    const listener = (_event, payload) => handler(payload);
    ipcRenderer.on("session:update", listener);
    return () => ipcRenderer.removeListener("session:update", listener);
  },
  onReportReady: (handler) => {
    const listener = (_event, payload) => handler(payload);
    ipcRenderer.on("report:ready", listener);
    return () => ipcRenderer.removeListener("report:ready", listener);
  },
});
