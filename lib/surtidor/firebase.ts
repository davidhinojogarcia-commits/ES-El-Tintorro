import {getApp,getApps,initializeApp,setLogLevel as setAppLogLevel} from 'firebase/app';
import {getAuth} from 'firebase/auth';
import {getFirestore,setLogLevel as setFirestoreLogLevel} from 'firebase/firestore';
let logsConfigured=false;
export function firebase() {
  const config={apiKey:process.env.NEXT_PUBLIC_FIREBASE_API_KEY,authDomain:process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,projectId:process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,appId:process.env.NEXT_PUBLIC_FIREBASE_APP_ID};
  if(!config.apiKey||!config.projectId||!config.authDomain||!config.appId) throw new Error('Falta configurar el proyecto Firebase.');
  if(!logsConfigured && process.env.NODE_ENV==='production'){
    setAppLogLevel('warn');setFirestoreLogLevel('error');logsConfigured=true;
  }
  const app=getApps().length?getApp():initializeApp(config);
  return {auth:getAuth(app),db:getFirestore(app)};
}
