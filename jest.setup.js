/* eslint-env jest */
jest.mock('@react-native-firebase/firestore', () => ({
  getFirestore: jest.fn(() => ({})),
  collection: jest.fn((_db, name) => ({name})),
  doc: jest.fn((_db, col, id) => ({col, id})),
  addDoc: jest.fn(() => Promise.resolve({id: 'mock-note-id'})),
  setDoc: jest.fn(() => Promise.resolve()),
  updateDoc: jest.fn(() => Promise.resolve()),
  deleteDoc: jest.fn(() => Promise.resolve()),
  query: jest.fn((...args) => args),
  where: jest.fn((field, op, val) => ({field, op, val})),
  onSnapshot: jest.fn((_q, cb) => {
    cb({docs: []});
    return jest.fn();
  }),
  serverTimestamp: jest.fn(() => 'SERVER_TIMESTAMP'),
  Timestamp: {
    fromDate: jest.fn(date => ({
      seconds: Math.floor(date.getTime() / 1000),
      toDate: () => date,
    })),
  },
}));

jest.mock('@react-native-firebase/auth', () => ({
  getAuth: jest.fn(() => ({currentUser: {uid: 'user-123', email: 'student@eiu.edu.vn'}})),
  onAuthStateChanged: jest.fn((_auth, cb) => {
    cb(null);
    return jest.fn();
  }),
  signInWithEmailAndPassword: jest.fn(() => Promise.resolve({user: {uid: 'user-123'}})),
  createUserWithEmailAndPassword: jest.fn(() => Promise.resolve({user: {uid: 'user-123'}})),
  sendPasswordResetEmail: jest.fn(() => Promise.resolve()),
  signInWithCredential: jest.fn(() => Promise.resolve({user: {uid: 'user-123'}})),
  signOut: jest.fn(() => Promise.resolve()),
  GoogleAuthProvider: {
    credential: jest.fn(token => ({token})),
  },
}));

jest.mock('@react-native-firebase/messaging', () => ({
  getMessaging: jest.fn(() => ({})),
  getToken: jest.fn(() => Promise.resolve('mock-fcm-token')),
  onMessage: jest.fn(() => jest.fn()),
  onNotificationOpenedApp: jest.fn(() => jest.fn()),
  getInitialNotification: jest.fn(() => Promise.resolve(null)),
  onTokenRefresh: jest.fn(() => jest.fn()),
  setBackgroundMessageHandler: jest.fn(),
}));

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn(() => Promise.resolve(true)),
    signIn: jest.fn(() => Promise.resolve({data: {idToken: 'mock-id-token'}})),
    signOut: jest.fn(() => Promise.resolve()),
  },
  statusCodes: {
    SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED',
    PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE',
  },
}));
