export {};
declare global {
 interface Window {
  kafen?: {
   minimizeWindow():Promise<boolean>;
   toggleMaximizeWindow():Promise<boolean>;
   closeWindow():Promise<boolean>;
   getSettings():Promise<{username:string;javaPath:string;memoryMb:number;clientId:string;loaderType:"fabric"|"forge"|"quilt"}>;
   saveSettings(value:{username:string;javaPath:string;memoryMb:number;clientId:string;loaderType:"fabric"|"forge"|"quilt"}):Promise<{username:string;javaPath:string;memoryMb:number;clientId:string;loaderType:"fabric"|"forge"|"quilt"}>;
   openGameLog(profileId:string):Promise<{ok:boolean}>;
   checkForUpdates():Promise<unknown>;
   downloadUpdate():Promise<unknown>;
   installUpdate():Promise<{ok:boolean}>;
   onUpdateStatus(callback:(p:{event:string;version?:string;percent?:number;message?:string})=>void):()=>void;
   getProfiles():Promise<{id:string;name:string;createdAt:string}[]>;
   createProfile(name:string):Promise<{id:string;name:string;createdAt:string}>;
   deleteProfile(id:string):Promise<{id:string;name:string;createdAt:string}[]>;
   getMods(profileId:string):Promise<{name:string;enabled:boolean;size:number}[]>;
   importMods(profileId:string):Promise<{mods:{name:string;enabled:boolean;size:number}[];added:number}>;
   toggleMod(args:{profileId:string;name:string;enabled:boolean}):Promise<{name:string;enabled:boolean;size:number}[]>;
   removeMod(args:{profileId:string;name:string}):Promise<{name:string;enabled:boolean;size:number}[]>;
   installVersion(args:{versionId:string;profileId:string}):Promise<{versionId:string;gameDir:string}>;
   installLoader(args:{profileId:string;minecraftVersion:string;loader:"fabric"|"forge"|"quilt";javaPath?:string}):Promise<{versionId:string;loader:string;loaderVersion:string;minecraftVersion:string}>;
   launchVersion(args:{versionId:string;username:string;javaPath?:string;profileId:string;memoryMb?:number;authMode?:"offline"|"ely"|"microsoft"}):Promise<{started:boolean;versionId:string;username:string}>;
   getInstalledVersions(profileId:string):Promise<string[]>;
   checkJava(path?:string):Promise<{ok:boolean;version?:string;error?:string}>;
   installJava(versionId:string):Promise<{path:string;major:number;installed:boolean}>;
   onProgress(callback:(p:{versionId:string;phase:string;percent:number;message:string})=>void):()=>void;
   startMicrosoftLogin(clientId:string):Promise<{userCode:string;verificationUri:string;message:string;interval:number}>;
   pollMicrosoftLogin():Promise<{status:"none"|"pending"|"expired"|"declined"|"complete";message?:string;interval?:number;account?:{name:string;id:string}} >;
   getMicrosoftAccount():Promise<{name:string;id:string}|null>;
   logoutMicrosoft():Promise<{ok:boolean}>;
   loginEly(args:{username:string;password:string;twoFactorCode?:string}):Promise<{name:string;id:string}>;
   getElyAccount():Promise<{name:string;id:string}|null>;
   logoutEly():Promise<{ok:boolean}>;
  };
 }
}