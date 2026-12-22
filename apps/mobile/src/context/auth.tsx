import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { guest, doc, onSnapshot } from '@/store';
import { COLLECTIONS, type UserProfile } from '@repo/shared';

import { auth, db } from '@/firebase';
import { syncSearchName } from '@/services/users';

type AuthState = {
  user: User | null;
  /** Firestore'daki users/{uid} dokümanı; kayıt sırasında kısa bir süre null olabilir. */
  profile: UserProfile | null;
  initializing: boolean;
};

const AuthContext = createContext<AuthState>({
  user: null,
  profile: null,
  initializing: true,
});

const subscribeSession = () => () => {};
const browserGuest = () => guest;
const serverGuest = () => false;
const visitor = { uid: 'guest' } as User;
export function AuthProvider({ children }: { children: ReactNode }) {
  const localSession = useSyncExternalStore(subscribeSession, browserGuest, serverGuest);
  const [account, setUser] = useState<User | null>(null);
  const user = localSession ? visitor : account;
  // Profil, ait olduğu kullanıcının uid'siyle birlikte tutulur; çıkış yapıldığında
  // veya kullanıcı değiştiğinde eski profil effect içinde sıfırlanmadan geçersiz sayılır.
  const [profileState, setProfileState] = useState<{ uid: string; data: UserProfile | null }>();
  const profile = user && profileState?.uid === user.uid ? profileState.data : null;
  const [pending, setInitializing] = useState(true);
  const initializing = pending && !localSession;

  useEffect(() => {
    if (guest) return;
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setInitializing(false);
    });
  }, []);

  useEffect(() => {
    if (!user) return;

    // Arama alanı bu oturumda yalnızca bir kez denenir. Reddedilen bir yazma dinleyiciyi
    // yeniden tetiklediği için her bildirimde denemek sonsuz döngüye yol açar.
    let searchNameSynced = false;
    return onSnapshot(
      doc(db, COLLECTIONS.users, user.uid),
      (snapshot) => {
        if (!snapshot.exists()) {
          setProfileState({ uid: user.uid, data: null });
          return;
        }
        const data = snapshot.data() as UserProfile;
        setProfileState({ uid: user.uid, data });
        // Sprint 1'de açılmış (arama alanı olmayan) hesaplar ilk girişte aramaya eklenir.
        if (!searchNameSynced) {
          searchNameSynced = true;
          syncSearchName(user.uid, data)?.catch((error) => {
            console.log('Arama alanı güncellenemedi:', error.message);
          });
        }
      },
      (error) => {
        console.log('Profil dinlenemedi:', error.message);
      },
    );
  }, [user]);

  return <AuthContext.Provider value={{ user, profile, initializing }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
