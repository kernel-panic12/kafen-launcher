const {contextBridge,ipcRenderer}=require("electron");
contextBridge.exposeInMainWorld("kafen",{
 installVersion:id=>ipcRenderer.invoke("minecraft:install",id),
 launchVersion:args=>ipcRenderer.invoke("minecraft:launch",args),
 getInstalledVersions:()=>ipcRenderer.invoke("minecraft:installed"),
 checkJava:p=>ipcRenderer.invoke("minecraft:java-check",p),
 onProgress:callback=>{const listener=(_e,p)=>callback(p);ipcRenderer.on("minecraft:progress",listener);return()=>ipcRenderer.removeListener("minecraft:progress",listener)}
});