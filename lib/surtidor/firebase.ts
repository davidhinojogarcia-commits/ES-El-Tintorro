import {getApp,getApps,initializeApp} from 'firebase/app';
import {getAuth} from 'firebase/auth';
import {getFirestore} from 'firebase/firestore';
export function firebase() {
  const config={apiKey:process.env.NEXT_PUBLIC_FIREBASE_API_KEY,authDomain:process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,projectId:process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,appId:process.env.NEXT_PUBLIC_FIREBASE_APP_ID};
  if(!config.apiKey||!config.projectId||!config.authDomain||!config.appId) throw new Error('Falta configurar el proyecto Firebase.');
  const app=getApps().length?getApp():initializeApp(config);
  return {auth:getAuth(app),db:getFirestore(app)};
}
