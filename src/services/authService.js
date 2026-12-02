import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithCredential,
  signOut,
  GoogleAuthProvider,
} from '@react-native-firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  serverTimestamp,
} from '@react-native-firebase/firestore';
import {GoogleSignin} from '@react-native-google-signin/google-signin';
import {COLLECTIONS, FIREBASE_WEB_CLIENT_ID} from '../config/firebaseConfig';

let isGoogleConfigured = false;

export function configureGoogleSignIn() {
  if (isGoogleConfigured) {
    return;
  }
  GoogleSignin.configure({
    webClientId: FIREBASE_WEB_CLIENT_ID,
    offlineAccess: false,
  });
  isGoogleConfigured = true;
}

export function getCurrentUser() {
  return getAuth().currentUser;
}

export function subscribeAuthState(callback) {
  return onAuthStateChanged(getAuth(), callback);
}

export async function loginWithEmail(email, password) {
  return signInWithEmailAndPassword(getAuth(), email.trim(), password);
}

export async function registerWithEmail(email, password) {
  return createUserWithEmailAndPassword(getAuth(), email.trim(), password);
}

export async function resetUserPassword(email) {
  return sendPasswordResetEmail(getAuth(), email.trim());
}

export async function signInWithGoogleAccount() {
  configureGoogleSignIn();
  await GoogleSignin.hasPlayServices({showPlayServicesUpdateDialog: true});
  const response = await GoogleSignin.signIn();

  // Support both v11/v12 (response.idToken) and v13+ (response.data.idToken)
  if (response?.type === 'cancelled') {
    return {cancelled: true};
  }
  const idToken = response?.idToken || response?.data?.idToken;
  if (!idToken) {
    throw new Error(
      'Missing idToken from Google Sign-In. Check Web Client ID and SHA-1 configuration.',
    );
  }

  const googleCredential = GoogleAuthProvider.credential(idToken);
  const credentialResult = await signInWithCredential(
    getAuth(),
    googleCredential,
  );
  return {cancelled: false, user: credentialResult.user};
}

export async function saveUserFcmToken(user, fcmToken) {
  if (!user?.uid || !fcmToken) {
    return;
  }
  const db = getFirestore();
  const userRef = doc(db, COLLECTIONS.USERS, user.uid);
  await setDoc(
    userRef,
    {
      email: user.email || null,
      fcmToken,
      updatedAt: serverTimestamp(),
    },
    {merge: true},
  );
}

export async function logoutUser() {
  configureGoogleSignIn();
  // Clear cached Google session so Android Account Picker opens on next sign-in
  await GoogleSignin.signOut().catch(() => {});
  await signOut(getAuth());
}
