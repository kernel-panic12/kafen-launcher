const {contextBridge,ipcRenderer}=require("electron");
contextBridge.exposeInMainWorld("kafen",{
 checkForUpdates:()=>ipcRenderer.invoke("update:check"),
 downloadUpdate:()=>ipcRenderer.invoke("update:download"),
 installUpdate:()=>ipcRenderer.invoke("update:install"),
 onUpdateStatus:callback=>{const listener=(_e,p)=>callback(p);ipcRenderer.on("update:status",listener);return()=>ipcRenderer.removeListener("update:status",listener)},
 getProfiles:()=>ipcRenderer.invoke("profiles:list"),
 createProfile:name=>ipcRenderer.invoke("profiles:create",name),
 deleteProfile:id=>ipcRenderer.invoke("profiles:delete",id),
 getMods:profileId=>ipcRenderer.invoke("mods:list",profileId),
 importMods:profileId=>ipcRenderer.invoke("mods:import",profileId),
 toggleMod:args=>ipcRenderer.invoke("mods:toggle",args),
 removeMod:args=>ipcRenderer.invoke("mods:remove",args),
 installVersion:args=>ipcRenderer.invoke("minecraft:install",args),
 installLoader:args=>ipcRenderer.invoke("minecraft:install-loader",args),
 launchVersion:args=>ipcRenderer.invoke("minecraft:launch",args),
 getInstalledVersions:profileId=>ipcRenderer.invoke("minecraft:installed",profileId),
 checkJava:p=>ipcRenderer.invoke("minecraft:java-check",p),\n installJava:versionId=>ipcRenderer.invoke("minecraft:java-install",versionId),
 onProgress:callback=>{const listener=(_e,p)=>callback(p);ipcRenderer.on("minecraft:progress",listener);return()=>ipcRenderer.removeListener("minecraft:progress",listener)},
 startMicrosoftLogin:clientId=>ipcRenderer.invoke("auth:start",clientId),
 pollMicrosoftLogin:()=>ipcRenderer.invoke("auth:poll"),
 getMicrosoftAccount:()=>ipcRenderer.invoke("auth:account"),
 logoutMicrosoft:()=>ipcRenderer.invoke("auth:logout")
});