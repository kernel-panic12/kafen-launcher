export {};
declare global {
 interface Window {
  kafen?: {
   checkForUpdates():Promise<unknown>;
   downloadUpdate():Promise<unknown>;
   installUpdate():Promise<{ok:boolean}>;
   onUpdateStatus(callback:(p:{event:string;version?:string;percent?:number;message?:string})=>void):()=>void;
   installVersion(id:string):Promise<{versionId:string;gameDir:string}>;
   launchVersion(args:{versionId:string;username:string;javaPath?:string}):Promise<{started:boolean;versionId:string;username:string}>;
   getInstalledVersions():Promise<string[]>;
   checkJava(path?:string):Promise<{ok:boolean;version?:string;error?:string}>;
   onProgress(callback:(p:{versionId:string;phase:string;percent:number;message:string})=>void):()=>void;
   startMicrosoftLogin(clientId:string):Promise<{userCode:string;verificationUri:string;message:string;interval:number}>;
   pollMicrosoftLogin():Promise<{status:"none"|"pending"|"expired"|"declined"|"complete";message?:string;interval?:number;account?:{name:string;id:string}} >;
   getMicrosoftAccount():Promise<{name:string;id:string}|null>;
   logoutMicrosoft():Promise<{ok:boolean}>;
  };
 }
}