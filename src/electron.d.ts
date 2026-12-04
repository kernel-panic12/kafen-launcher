export {};
declare global {
 interface Window {
  kafen?: {
   installVersion(id:string):Promise<{versionId:string;gameDir:string}>;
   launchVersion(args:{versionId:string;username:string;javaPath?:string}):Promise<{started:boolean;versionId:string;username:string}>;
   getInstalledVersions():Promise<string[]>;
   checkJava(path?:string):Promise<{ok:boolean;version?:string;error?:string}>;
   onProgress(callback:(p:{versionId:string;phase:string;percent:number;message:string})=>void):()=>void;
  };
 }
}