// firestore.rules için emülatör testleri. Çalıştırma: npm test
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, describe, test } from 'node:test';

import { deleteApp, initializeApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth } from 'firebase/auth';
import {
  arrayRemove,
  arrayUnion,
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  getFirestore,
  increment,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  terminate,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

const PROJECT_ID = 'demo-gezgin';
const POINTS = 10;
const [fsHost, fsPort] = process.env.FIRESTORE_EMULATOR_HOST.split(':');
const [authHost, authPort] = process.env.FIREBASE_AUTH_EMULATOR_HOST.split(':');
const apps = [];

function connect(name) {
  const app = initializeApp({ projectId: PROJECT_ID, apiKey: 'fake' }, `${name}-${apps.length}`);
  apps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${authHost}:${authPort}`, { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, fsHost, Number(fsPort));
  return { auth, db };
}

async function signUp(name) {
  const { auth, db } = connect(name);
  const cred = await createUserWithEmailAndPassword(auth, `${name}-${Date.now()}@test.com`, 'secret123');
  return { uid: cred.user.uid, db };
}

// "Bearer owner" ile emülatörün REST API'si kuralları atlar (veri hazırlamak için).
async function adminSet(path, fields) {
  const res = await fetch(
    `http://${fsHost}:${fsPort}/v1/projects/${PROJECT_ID}/databases/(default)/documents/${path}`,
    {
      method: 'PATCH',
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: Object.fromEntries(
          Object.entries(fields).map(([k, v]) => [
            k,
            typeof v === 'number' ? { integerValue: String(v) } : { stringValue: String(v) },
          ])
        ),
      }),
    }
  );
  assert.ok(res.ok, `adminSet ${path}: ${res.status}`);
}

/** apps/mobile/src/services/users.ts createUserProfile ile aynı alanlar. */
const newProfile = (displayName, accountType = 'couple') => ({
  displayName,
  accountType,
  totalPoints: 0,
  visitCount: 0,
  createdAt: serverTimestamp(),
});

async function newUser(name) {
  const user = await signUp(name);
  await setDoc(doc(user.db, 'users', user.uid), newProfile(name));
  return user;
}

/** apps/mobile/src/services/follows.ts ile aynı batch; seçeneklerle hile denenir. */
function followBatch(me, targetUid, { following = true, mirror = true, remove = false } = {}) {
  const batch = writeBatch(me.db);
  const followingRef = doc(me.db, 'users', me.uid, 'following', targetUid);
  const mirrorRef = doc(me.db, 'users', targetUid, 'followers', me.uid);
  if (following) remove ? batch.delete(followingRef) : batch.set(followingRef, { createdAt: serverTimestamp() });
  if (mirror) remove ? batch.delete(mirrorRef) : batch.set(mirrorRef, { createdAt: serverTimestamp() });
  return batch.commit();
}

/** apps/mobile/src/services/checkins.ts ile aynı batch; overrides ile hile denenir. */
function checkInBatch(user, { points = POINTS, writeVisit = points > 0, writeUser = true, ...overrides } = {}) {
  const ref = doc(collection(user.db, 'check_ins'));
  const batch = writeBatch(user.db);
  batch.set(ref, {
    userId: user.uid,
    locationId: 'galata',
    locationName: 'Galata Kulesi',
    note: '',
    points,
    createdAt: serverTimestamp(),
    ...overrides,
  });
  if (writeUser) {
    batch.update(doc(user.db, 'users', user.uid), {
      totalPoints: increment(points),
      visitCount: increment(1),
      lastCheckInId: ref.id,
    });
  }
  if (writeVisit) {
    batch.set(doc(user.db, 'users', user.uid, 'visits', 'galata'), {
      lastAwardedAt: serverTimestamp(),
      checkInId: ref.id,
    });
  }
  return batch.commit();
}

async function profileOf(user, uid = user.uid) {
  return (await getDoc(doc(user.db, 'users', uid))).data();
}

before(async () => {
  await adminSet('locations/galata', { name: 'Galata Kulesi', description: 'test' });
});

after(async () => {
  for (const app of apps) {
    await terminate(getFirestore(app));
    await deleteApp(app);
  }
});

describe('kayıt: profil oluşturma', () => {
  test('kullanıcı kendi profilini oluşturabilir (çift ve arkadaş hesabı)', async () => {
    const a = await signUp('cift');
    await setDoc(doc(a.db, 'users', a.uid), newProfile('Ayşe & Mehmet', 'couple'));
    const b = await signUp('arkadas');
    await setDoc(doc(b.db, 'users', b.uid), newProfile('Kadıköy Gezginleri', 'friends'));
  });

  test('sıfırdan farklı puanla profil oluşturulamaz', async () => {
    const eve = await signUp('eve');
    await assert.rejects(setDoc(doc(eve.db, 'users', eve.uid), { ...newProfile('Eve'), totalPoints: 999 }));
  });

  test('başkasının profili oluşturulamaz', async () => {
    const eve = await signUp('eve');
    await assert.rejects(setDoc(doc(eve.db, 'users', 'baska-biri'), newProfile('Sahte')));
  });

  test('geçersiz ad, hesap türü veya fazladan alan reddedilir', async () => {
    const eve = await signUp('eve');
    const ref = doc(eve.db, 'users', eve.uid);
    await assert.rejects(setDoc(ref, newProfile('E')), 'tek harfli ad');
    await assert.rejects(setDoc(ref, newProfile('Eve', 'aile')), 'bilinmeyen hesap türü');
    await assert.rejects(setDoc(ref, { ...newProfile('Eve'), role: 'admin' }), 'kendine rol verme');
    await assert.rejects(setDoc(ref, { ...newProfile('Eve'), email: 'eve@test.com' }), 'e-posta profilde tutulmaz');
  });
});

describe('profil güncelleme', () => {
  test('görünen ad ve hesap türü değiştirilebilir', async () => {
    const bob = await newUser('bob');
    await updateDoc(doc(bob.db, 'users', bob.uid), { displayName: 'Bob & Ece', accountType: 'friends' });
  });

  test('puan doğrudan değiştirilemez', async () => {
    const bob = await newUser('bob');
    await assert.rejects(updateDoc(doc(bob.db, 'users', bob.uid), { totalPoints: 500 }));
  });

  test('başkasının profili değiştirilemez ve profil silinemez', async () => {
    const bob = await newUser('bob');
    const alice = await newUser('alice');
    await assert.rejects(updateDoc(doc(alice.db, 'users', bob.uid), { displayName: 'Ele geçirildi' }));
    await assert.rejects(deleteDoc(doc(bob.db, 'users', bob.uid)));
  });
});

describe('okuma', () => {
  test('giriş yapmış kullanıcı profilleri okuyabilir, giriş yapmamış okuyamaz', async () => {
    const bob = await newUser('bob');
    const alice = await newUser('alice');
    assert.equal((await getDoc(doc(alice.db, 'users', bob.uid))).data().displayName, 'bob');

    const anon = connect('anonim');
    await assert.rejects(getDoc(doc(anon.db, 'users', bob.uid)));
  });

  test('kuralı olmayan koleksiyonlar kapalıdır', async () => {
    const bob = await newUser('bob');
    await assert.rejects(setDoc(doc(bob.db, 'check_ins', 'x'), { a: 1 }));
  });
});

describe('takip', () => {
  test('takip et / bırak iki tarafı birlikte günceller ve count() doğru sayar', async () => {
    const alice = await newUser('alice');
    const bob = await newUser('bob');

    await followBatch(alice, bob.uid);
    const followers = await getCountFromServer(collection(alice.db, 'users', bob.uid, 'followers'));
    const following = await getCountFromServer(collection(alice.db, 'users', alice.uid, 'following'));
    assert.equal(followers.data().count, 1);
    assert.equal(following.data().count, 1);

    await followBatch(alice, bob.uid, { remove: true });
    const after = await getCountFromServer(collection(alice.db, 'users', bob.uid, 'followers'));
    assert.equal(after.data().count, 0);
  });

  test('tek taraflı takip kaydı yazılamaz', async () => {
    const alice = await newUser('alice');
    const bob = await newUser('bob');
    await assert.rejects(followBatch(alice, bob.uid, { mirror: false }));
    await assert.rejects(followBatch(alice, bob.uid, { following: false }));
  });

  test('takip bırakılırken tek taraf silinemez', async () => {
    const alice = await newUser('alice');
    const bob = await newUser('bob');
    await followBatch(alice, bob.uid);
    await assert.rejects(followBatch(alice, bob.uid, { remove: true, mirror: false }));
  });

  test('başkası adına takipçi eklenemez, kendini ve olmayan kullanıcıyı takip edemezsin', async () => {
    const alice = await newUser('alice');
    const bob = await newUser('bob');
    const carol = await newUser('carol');
    await assert.rejects(
      setDoc(doc(alice.db, 'users', carol.uid, 'followers', bob.uid), { createdAt: serverTimestamp() })
    );
    await assert.rejects(followBatch(alice, alice.uid));
    await assert.rejects(followBatch(alice, 'olmayan-kullanici'));
  });
});

describe('kullanıcı arama', () => {
  test('profil arama alanıyla oluşturulur ve sahibi güncelleyebilir', async () => {
    const eve = await signUp('eve');
    await setDoc(doc(eve.db, 'users', eve.uid), { ...newProfile('Ayşe'), searchName: 'ayse' });
    await updateDoc(doc(eve.db, 'users', eve.uid), { displayName: 'Ayşe & Can', searchName: 'ayse & can' });
  });

  test('çok uzun arama alanı reddedilir, başkasının arama alanı değiştirilemez', async () => {
    const eve = await signUp('eve');
    await assert.rejects(
      setDoc(doc(eve.db, 'users', eve.uid), { ...newProfile('Eve'), searchName: 'x'.repeat(61) })
    );
    const bob = await newUser('bob');
    await assert.rejects(updateDoc(doc(bob.db, 'users', 'baska-biri'), { searchName: 'hedef' }));
  });

  test('"ay" ile başlayan arama alanları bulunur', async () => {
    const a = await signUp('arama');
    await setDoc(doc(a.db, 'users', a.uid), { ...newProfile('Aydın & Ece'), searchName: 'aydin & ece' });
    const b = await signUp('arama2');
    await setDoc(doc(b.db, 'users', b.uid), { ...newProfile('Zeynep'), searchName: 'zeynep' });

    const snap = await getDocs(
      query(collection(a.db, 'users'), where('searchName', '>=', 'ay'), where('searchName', '<=', 'ay\uf8ff'), orderBy('searchName'))
    );
    const names = snap.docs.map((d) => d.get('searchName'));
    assert.ok(names.includes('aydin & ece'));
    assert.ok(!names.includes('zeynep'));
  });
});

describe('locations (admin)', () => {
  const validLocation = () => ({
    name: 'Moda Sahili',
    description: 'Gün batımı için.',
    district: 'Kadıköy',
    category: 'Park',
    coordinates: { latitude: 40.981, longitude: 29.026 },
    rating: 4.7,
    isFree: true,
    isSponsored: false,
    sponsorInfo: null,
  });

  async function adminUser() {
    const admin = await newUser('admin');
    await adminSet(`users/${admin.uid}`, {
      displayName: 'admin',
      accountType: 'friends',
      totalPoints: 0,
      visitCount: 0,
      role: 'admin',
    });
    return admin;
  }

  test('admin mekan ekleyebilir ve güncelleyebilir', async () => {
    const admin = await adminUser();
    await setDoc(doc(admin.db, 'locations', 'moda'), validLocation());
    await updateDoc(doc(admin.db, 'locations', 'moda'), {
      isSponsored: true,
      sponsorInfo: { name: 'Moda Kahvecisi', offer: 'Check-in yapana %10 indirim' },
    });
  });

  test('admin kapak fotoğrafı ekleyebilir, başka siteden adres reddedilir', async () => {
    const admin = await adminUser();
    const rulesText = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
    const cloudName = rulesText.match(/function cloudinaryCloudName\(\) \{\s*return '([^']+)'/)[1];
    await setDoc(doc(admin.db, 'locations', 'kapakli'), {
      ...validLocation(),
      coverPhotoUrl: `https://res.cloudinary.com/${cloudName}/image/upload/v1/kapak.jpg`,
      coverPhotoCredit: 'A.Savin · FAL',
      coverPhotoSource: 'https://commons.wikimedia.org/wiki/File:Ornek.jpg',
    });
    await assert.rejects(
      setDoc(doc(admin.db, 'locations', 'kapaksiz'), {
        ...validLocation(),
        coverPhotoUrl: 'https://kotu-site.com/kapak.jpg',
      })
    );
  });

  test('normal kullanıcı mekan ekleyemez', async () => {
    const bob = await newUser('bob');
    await assert.rejects(setDoc(doc(bob.db, 'locations', 'sahte'), validLocation()));
  });

  test('geçersiz mekan verisi reddedilir', async () => {
    const admin = await adminUser();
    await assert.rejects(setDoc(doc(admin.db, 'locations', 'x1'), { ...validLocation(), rating: 9 }));
    await assert.rejects(
      setDoc(doc(admin.db, 'locations', 'x2'), {
        ...validLocation(),
        coordinates: { latitude: 200, longitude: 29 },
      })
    );
    await assert.rejects(setDoc(doc(admin.db, 'locations', 'x3'), { ...validLocation(), hack: true }));
  });

  test('kullanıcı kendine admin rolü veremez', async () => {
    const eve = await signUp('eve');
    await assert.rejects(setDoc(doc(eve.db, 'users', eve.uid), { ...newProfile('Eve'), role: 'admin' }));
    const bob = await newUser('bob');
    await assert.rejects(updateDoc(doc(bob.db, 'users', bob.uid), { role: 'admin' }));
  });
});

describe('check_ins', () => {
  test('geçerli check-in puan ve ziyaret sayısını artırır', async () => {
    const bob = await newUser('bob');
    await checkInBatch(bob);
    const p = await profileOf(bob);
    assert.equal(p.totalPoints, POINTS);
    assert.equal(p.visitCount, 1);
  });

  test('24 saat içinde aynı mekandan ikinci kez puan alınamaz, puansız check-in olur', async () => {
    const bob = await newUser('bob');
    await checkInBatch(bob);
    await assert.rejects(checkInBatch(bob), 'ikinci puanli check-in reddedilmeli');
    await checkInBatch(bob, { points: 0 });
    const p = await profileOf(bob);
    assert.equal(p.totalPoints, POINTS);
    assert.equal(p.visitCount, 2);
  });

  test('puan miktarı değiştirilemez', async () => {
    const bob = await newUser('bob');
    await assert.rejects(checkInBatch(bob, { points: 1000 }));
  });

  test('visits kaydı olmadan puanlı check-in yapılamaz', async () => {
    const bob = await newUser('bob');
    await assert.rejects(checkInBatch(bob, { writeVisit: false }));
  });

  test('sayaç güncellenmeden check-in yapılamaz', async () => {
    const bob = await newUser('bob');
    await assert.rejects(checkInBatch(bob, { writeUser: false }));
  });

  test('mevcut bir check-in ile tekrar puan toplanamaz', async () => {
    const bob = await newUser('bob');
    await checkInBatch(bob);
    const { lastCheckInId } = await profileOf(bob);
    await assert.rejects(
      updateDoc(doc(bob.db, 'users', bob.uid), {
        totalPoints: increment(POINTS),
        visitCount: increment(1),
        lastCheckInId,
      })
    );
  });

  test('yanlış mekan adı, olmayan mekan veya başkası adına check-in reddedilir', async () => {
    const bob = await newUser('bob');
    await assert.rejects(checkInBatch(bob, { locationName: 'Sahte Ad' }));
    await assert.rejects(checkInBatch(bob, { locationId: 'olmayan', writeVisit: false, points: 0 }));
    await assert.rejects(checkInBatch(bob, { userId: 'baska-biri', points: 0 }));
  });

  test('check-in tek başına silinemez; puan geri alınmalı', async () => {
    const bob = await newUser('bob');
    await checkInBatch(bob);
    const { lastCheckInId } = await profileOf(bob);
    const batch = writeBatch(bob.db);
    batch.delete(doc(bob.db, 'check_ins', lastCheckInId));
    await assert.rejects(batch.commit());
  });
});

describe('check-in fotoğrafı', () => {
  // Kurallardaki cloudinaryCloudName() değerini okur; adı değişince test de uyum sağlar.
  const rulesText = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  const cloudName = rulesText.match(/function cloudinaryCloudName\(\) \{\s*return '([^']+)'/)[1];
  const valid = `https://res.cloudinary.com/${cloudName}/image/upload/v1/check-ins/abc.jpg`;

  test('kendi Cloudinary hesabımızdaki fotoğraf kabul edilir', async () => {
    const bob = await newUser('bob');
    await checkInBatch(bob, { photoUrl: valid });
  });

  test('başka site veya başka Cloudinary hesabı reddedilir', async () => {
    const bob = await newUser('bob');
    await assert.rejects(checkInBatch(bob, { photoUrl: 'https://kotu-site.com/foto.jpg', points: 0, writeVisit: false }));
    await assert.rejects(
      checkInBatch(bob, {
        photoUrl: 'https://res.cloudinary.com/baska-hesap/image/upload/x.jpg',
        points: 0,
        writeVisit: false,
      })
    );
  });
});

describe('beğeniler', () => {
  /** apps/mobile/src/services/likes.ts ile aynı batch; overrides ile hile denenir. */
  function likeBatch(user, checkInId, { remove = false, delta = remove ? -1 : 1, writeLike = true, writeCount = true, as } = {}) {
    const batch = writeBatch(user.db);
    const likeRef = doc(user.db, 'check_ins', checkInId, 'likes', as ?? user.uid);
    if (writeLike) remove ? batch.delete(likeRef) : batch.set(likeRef, { createdAt: serverTimestamp() });
    if (writeCount) batch.update(doc(user.db, 'check_ins', checkInId), { likeCount: increment(delta) });
    return batch.commit();
  }

  async function checkInOf(user) {
    await checkInBatch(user);
    return (await profileOf(user)).lastCheckInId;
  }

  test('beğen ve geri al sayacı birlikte günceller', async () => {
    const bob = await newUser('bob');
    const alice = await newUser('alice');
    const id = await checkInOf(bob);

    await likeBatch(alice, id);
    assert.equal((await getDoc(doc(alice.db, 'check_ins', id))).data().likeCount, 1);
    await likeBatch(bob, id);
    assert.equal((await getDoc(doc(alice.db, 'check_ins', id))).data().likeCount, 2);

    await likeBatch(alice, id, { remove: true });
    assert.equal((await getDoc(doc(alice.db, 'check_ins', id))).data().likeCount, 1);
  });

  test('aynı check-in iki kez beğenilemez', async () => {
    const bob = await newUser('bob');
    const alice = await newUser('alice');
    const id = await checkInOf(bob);
    await likeBatch(alice, id);
    await assert.rejects(likeBatch(alice, id));
  });

  test('sayaç beğenisiz değiştirilemez, birden fazla artırılamaz', async () => {
    const bob = await newUser('bob');
    const alice = await newUser('alice');
    const id = await checkInOf(bob);
    await assert.rejects(likeBatch(alice, id, { writeLike: false }));
    await assert.rejects(likeBatch(alice, id, { delta: 100 }));
    await assert.rejects(likeBatch(alice, id, { writeCount: false }));
  });

  test('başkası adına beğeni eklenemez, check-in başka alanı değiştirilemez', async () => {
    const bob = await newUser('bob');
    const alice = await newUser('alice');
    const id = await checkInOf(bob);
    await assert.rejects(likeBatch(alice, id, { as: bob.uid }));
    await assert.rejects(updateDoc(doc(alice.db, 'check_ins', id), { points: 999 }));
  });
});

describe('gezi planları', () => {
  const trip = (uid, overrides = {}) => ({
    userId: uid,
    title: 'Boğaz turu',
    date: '2026-12-05',
    locationIds: ['galata'],
    locationNames: ['Galata Kulesi'],
    note: '',
    createdAt: serverTimestamp(),
    ...overrides,
  });

  test('sahibi plan oluşturur, okur ve siler; başkası okuyamaz', async () => {
    const bob = await newUser('bob');
    const alice = await newUser('alice');
    const ref = doc(collection(bob.db, 'planned_trips'));
    await setDoc(ref, trip(bob.uid));
    assert.equal((await getDoc(ref)).data().title, 'Boğaz turu');
    await assert.rejects(getDoc(doc(alice.db, 'planned_trips', ref.id)));
    await assert.rejects(writeBatch(alice.db).delete(doc(alice.db, 'planned_trips', ref.id)).commit());
    await writeBatch(bob.db).delete(ref).commit();
  });

  test('başkası adına veya geçersiz plan reddedilir', async () => {
    const bob = await newUser('bob');
    const alice = await newUser('alice');
    const ref = () => doc(collection(bob.db, 'planned_trips'));
    await assert.rejects(setDoc(ref(), trip(alice.uid)));
    await assert.rejects(setDoc(ref(), trip(bob.uid, { title: 'x' })));
    await assert.rejects(setDoc(ref(), trip(bob.uid, { date: '5 Aralık' })));
    await assert.rejects(setDoc(ref(), trip(bob.uid, { locationIds: [], locationNames: [] })));
    await assert.rejects(setDoc(ref(), trip(bob.uid, { locationNames: [] })));
    await assert.rejects(setDoc(ref(), trip(bob.uid, { role: 'admin' })));
  });
});

describe('şikâyet ve moderasyon', () => {
  const report = (reporter, checkInId, overrides = {}) => ({
    reporterId: reporter.uid,
    checkInId,
    reason: 'spam',
    createdAt: serverTimestamp(),
    ...overrides,
  });
  const reportRef = (user, checkInId) => doc(user.db, 'reports', `${checkInId}_${user.uid}`);

  async function newAdmin() {
    const admin = await newUser('admin');
    await adminSet(`users/${admin.uid}`, {
      displayName: 'admin', accountType: 'friends', totalPoints: 0, visitCount: 0, role: 'admin',
    });
    return admin;
  }

  /** apps/web/src/lib/moderation.ts removeCheckIn ile aynı batch. */
  function removeBatch(actor, ownerUid, checkInId, points, reportIds = []) {
    const batch = writeBatch(actor.db);
    batch.delete(doc(actor.db, 'check_ins', checkInId));
    batch.update(doc(actor.db, 'users', ownerUid), {
      totalPoints: increment(-points),
      visitCount: increment(-1),
      lastDeletedCheckInId: checkInId,
    });
    for (const id of reportIds) batch.delete(doc(actor.db, 'reports', id));
    return batch.commit();
  }

  test('kullanıcı başkasının paylaşımını bir kez şikâyet edebilir, kendininkini edemez', async () => {
    const bob = await newUser('bob');
    const alice = await newUser('alice');
    await checkInBatch(bob);
    const { lastCheckInId } = await profileOf(bob);
    await setDoc(reportRef(alice, lastCheckInId), report(alice, lastCheckInId));
    await assert.rejects(setDoc(reportRef(alice, lastCheckInId), report(alice, lastCheckInId)), 'ikinci şikâyet');
    await assert.rejects(setDoc(reportRef(bob, lastCheckInId), report(bob, lastCheckInId)), 'kendi paylaşımı');
  });

  test('geçersiz şikâyet reddedilir, şikâyetleri normal kullanıcı okuyamaz', async () => {
    const bob = await newUser('bob');
    const alice = await newUser('alice');
    await checkInBatch(bob);
    const { lastCheckInId } = await profileOf(bob);
    await assert.rejects(setDoc(reportRef(alice, lastCheckInId), report(alice, lastCheckInId, { reason: 'yok' })));
    await assert.rejects(setDoc(reportRef(alice, 'olmayan'), report(alice, 'olmayan')));
    await assert.rejects(setDoc(doc(alice.db, 'reports', 'rastgele'), report(alice, lastCheckInId)));
    await setDoc(reportRef(alice, lastCheckInId), report(alice, lastCheckInId));
    await assert.rejects(getDoc(reportRef(alice, lastCheckInId)));
    await assert.rejects(getDocs(collection(alice.db, 'reports')));
  });

  test('admin paylaşımı kaldırınca sahibinin puanı geri alınır ve şikâyet kapanır', async () => {
    const bob = await newUser('bob');
    const alice = await newUser('alice');
    const admin = await newAdmin();
    await checkInBatch(bob);
    const { lastCheckInId } = await profileOf(bob);
    await setDoc(reportRef(alice, lastCheckInId), report(alice, lastCheckInId));
    assert.ok((await getDocs(collection(admin.db, 'reports'))).size >= 1);

    await removeBatch(admin, bob.uid, lastCheckInId, POINTS, [`${lastCheckInId}_${alice.uid}`]);
    const after = await profileOf(bob);
    assert.equal(after.totalPoints, 0);
    assert.equal(after.visitCount, 0);
    assert.equal((await getDoc(doc(admin.db, 'reports', `${lastCheckInId}_${alice.uid}`))).exists(), false);
  });

  test('admin puanı yanlış düşüremez, normal kullanıcı başkasının paylaşımını kaldıramaz', async () => {
    const bob = await newUser('bob');
    const alice = await newUser('alice');
    const admin = await newAdmin();
    await checkInBatch(bob);
    const { lastCheckInId } = await profileOf(bob);
    await assert.rejects(removeBatch(admin, bob.uid, lastCheckInId, POINTS + 5));
    await assert.rejects(removeBatch(alice, bob.uid, lastCheckInId, POINTS));
  });
});

describe('gezi davetleri', () => {
  const tripData = (uid, invitedIds, overrides = {}) => ({
    userId: uid, title: 'Boğaz turu', date: '2026-12-20', locationIds: ['galata'],
    locationNames: ['Galata Kulesi'], note: '', invitedIds, memberIds: [], createdAt: serverTimestamp(),
    ...overrides,
  });

  /** apps/mobile/src/services/trips.ts createPlannedTrip ile aynı yazma. */
  async function createTrip(owner, invitedIds, overrides = {}) {
    const ref = doc(collection(owner.db, 'planned_trips'));
    await setDoc(ref, tripData(owner.uid, invitedIds, overrides));
    return ref.id;
  }

  /** respondToTripInvite ile aynı güncelleme. */
  const respond = (user, tripId, accept) =>
    updateDoc(doc(user.db, 'planned_trips', tripId), {
      invitedIds: arrayRemove(user.uid),
      ...(accept ? { memberIds: arrayUnion(user.uid) } : {}),
    });

  async function ownerWithFriends(count) {
    const owner = await newUser('owner');
    const friends = [];
    for (let i = 0; i < count; i++) {
      const friend = await newUser(`friend${i}`);
      await followBatch(owner, friend.uid);
      friends.push(friend);
    }
    return { owner, friends };
  }

  test('takip edilen kişiler davet edilir; davetli planı görür, başkası göremez', async () => {
    const { owner, friends: [ayse, can] } = await ownerWithFriends(2);
    const stranger = await newUser('stranger');
    const tripId = await createTrip(owner, [ayse.uid, can.uid]);
    assert.equal((await getDoc(doc(ayse.db, 'planned_trips', tripId))).data().title, 'Boğaz turu');
    const invites = await getDocs(
      query(collection(ayse.db, 'planned_trips'), where('invitedIds', 'array-contains', ayse.uid))
    );
    assert.equal(invites.size, 1);
    await assert.rejects(getDoc(doc(stranger.db, 'planned_trips', tripId)));
  });

  test('en fazla 5 kişi davet edilebilir', async () => {
    const { owner, friends } = await ownerWithFriends(6);
    await createTrip(owner, friends.slice(0, 5).map((f) => f.uid));
    await assert.rejects(createTrip(owner, friends.map((f) => f.uid)), '6 davetli');
  });

  test('takip edilmeyen, kendisi, tekrarlanan davetli veya hazır katılımcı reddedilir', async () => {
    const { owner, friends: [ayse] } = await ownerWithFriends(1);
    const stranger = await newUser('stranger');
    await assert.rejects(createTrip(owner, [stranger.uid]), 'takip edilmiyor');
    await assert.rejects(createTrip(owner, [owner.uid]), 'kendisi');
    await assert.rejects(createTrip(owner, [ayse.uid, ayse.uid]), 'tekrar');
    await assert.rejects(createTrip(owner, [], { memberIds: [ayse.uid] }), 'hazır katılımcı');
  });

  test('davetli kabul eder: katılanlara geçer ve planı katıldıkları arasında görür', async () => {
    const { owner, friends: [ayse, can] } = await ownerWithFriends(2);
    const tripId = await createTrip(owner, [ayse.uid, can.uid]);
    await respond(ayse, tripId, true);
    const data = (await getDoc(doc(owner.db, 'planned_trips', tripId))).data();
    assert.deepEqual(data.memberIds, [ayse.uid]);
    assert.deepEqual(data.invitedIds, [can.uid]);
    const joined = await getDocs(
      query(collection(ayse.db, 'planned_trips'), where('memberIds', 'array-contains', ayse.uid))
    );
    assert.equal(joined.size, 1);
  });

  test('reddeden yalnızca davetliler listesinden çıkar ve planı artık göremez', async () => {
    const { owner, friends: [ayse] } = await ownerWithFriends(1);
    const tripId = await createTrip(owner, [ayse.uid]);
    await respond(ayse, tripId, false);
    const data = (await getDoc(doc(owner.db, 'planned_trips', tripId))).data();
    assert.deepEqual(data.invitedIds, []);
    assert.deepEqual(data.memberIds, []);
    await assert.rejects(getDoc(doc(ayse.db, 'planned_trips', tripId)));
  });

  test('davetsiz kişi katılamaz, davetli başkasını ekleyemez veya başkasının davetini silemez', async () => {
    const { owner, friends: [ayse, can] } = await ownerWithFriends(2);
    const stranger = await newUser('stranger');
    const tripId = await createTrip(owner, [ayse.uid, can.uid]);
    await assert.rejects(updateDoc(doc(stranger.db, 'planned_trips', tripId), { memberIds: arrayUnion(stranger.uid) }));
    await assert.rejects(
      updateDoc(doc(ayse.db, 'planned_trips', tripId), {
        invitedIds: arrayRemove(ayse.uid),
        memberIds: arrayUnion(ayse.uid, stranger.uid),
      })
    );
    await assert.rejects(updateDoc(doc(ayse.db, 'planned_trips', tripId), { invitedIds: arrayRemove(can.uid) }));
    await assert.rejects(
      updateDoc(doc(ayse.db, 'planned_trips', tripId), { invitedIds: arrayRemove(ayse.uid), title: 'Benim' })
    );
  });

  test('katılan ayrılabilir, başkasını çıkaramaz', async () => {
    const { owner, friends: [ayse, can] } = await ownerWithFriends(2);
    const tripId = await createTrip(owner, [ayse.uid, can.uid]);
    await respond(ayse, tripId, true);
    await respond(can, tripId, true);
    await assert.rejects(updateDoc(doc(ayse.db, 'planned_trips', tripId), { memberIds: arrayRemove(can.uid) }));
    await updateDoc(doc(ayse.db, 'planned_trips', tripId), { memberIds: arrayRemove(ayse.uid) });
    assert.deepEqual((await getDoc(doc(owner.db, 'planned_trips', tripId))).data().memberIds, [can.uid]);
  });
});

describe('gezi sohbeti ve anketler', () => {
  /** Sahibi, kabul etmiş bir katılımcı, bekleyen bir davetli ve bir yabancı. */
  async function tripWithPeople() {
    const owner = await newUser('owner');
    const member = await newUser('member');
    const pending = await newUser('pending');
    const stranger = await newUser('stranger');
    await followBatch(owner, member.uid);
    await followBatch(owner, pending.uid);
    const ref = doc(collection(owner.db, 'planned_trips'));
    await setDoc(ref, {
      userId: owner.uid, title: 'Tur', date: '2026-12-20', locationIds: ['galata'], locationNames: ['Galata Kulesi'],
      note: '', invitedIds: [member.uid, pending.uid], memberIds: [], createdAt: serverTimestamp(),
    });
    await updateDoc(doc(member.db, 'planned_trips', ref.id), {
      invitedIds: arrayRemove(member.uid),
      memberIds: arrayUnion(member.uid),
    });
    return { owner, member, pending, stranger, tripId: ref.id };
  }

  const message = (user, name, text = 'Saat kaçta buluşuyoruz?') => ({
    userId: user.uid, userName: name, text, createdAt: serverTimestamp(),
  });
  const send = (user, tripId, data) => setDoc(doc(collection(user.db, 'planned_trips', tripId, 'messages')), data);

  test('sahibi ve katılan yazar ve okur; bekleyen davetli ve yabancı okuyamaz, yazamaz', async () => {
    const { owner, member, pending, stranger, tripId } = await tripWithPeople();
    await send(owner, tripId, message(owner, 'owner'));
    await send(member, tripId, message(member, 'member'));
    const list = await getDocs(query(collection(member.db, 'planned_trips', tripId, 'messages'), orderBy('createdAt')));
    assert.equal(list.size, 2);
    await assert.rejects(getDocs(collection(pending.db, 'planned_trips', tripId, 'messages')), 'bekleyen okuyamaz');
    await assert.rejects(getDocs(collection(stranger.db, 'planned_trips', tripId, 'messages')), 'yabancı okuyamaz');
    await assert.rejects(send(pending, tripId, message(pending, 'pending')), 'bekleyen yazamaz');
    await assert.rejects(send(stranger, tripId, message(stranger, 'stranger')), 'yabancı yazamaz');
  });

  test('başkası adına, boş veya uzun mesaj reddedilir; mesajı yalnızca yazan siler', async () => {
    const { owner, member, tripId } = await tripWithPeople();
    await assert.rejects(send(member, tripId, message(member, 'owner')), 'sahte ad');
    await assert.rejects(send(member, tripId, { ...message(member, 'member'), userId: owner.uid }), 'başkası adına');
    await assert.rejects(send(member, tripId, message(member, 'member', '  ')), 'boş');
    await assert.rejects(send(member, tripId, message(member, 'member', 'x'.repeat(501))), 'uzun');
    const ref = doc(collection(member.db, 'planned_trips', tripId, 'messages'));
    await setDoc(ref, message(member, 'member'));
    await assert.rejects(writeBatch(owner.db).delete(doc(owner.db, ref.path)).commit(), 'sahibi bile silemez');
    await writeBatch(member.db).delete(ref).commit();
  });

  test('plandan ayrılan sohbeti artık okuyamaz', async () => {
    const { member, tripId } = await tripWithPeople();
    await updateDoc(doc(member.db, 'planned_trips', tripId), { memberIds: arrayRemove(member.uid) });
    await assert.rejects(getDocs(collection(member.db, 'planned_trips', tripId, 'messages')));
  });

  const pollData = (user, options = ['Cumartesi', 'Pazar']) => ({
    question: 'Hangi gün gidelim?', options, counts: options.map(() => 0), createdBy: user.uid,
    createdAt: serverTimestamp(),
  });

  async function createPoll(user, tripId, options) {
    const ref = doc(collection(user.db, 'planned_trips', tripId, 'polls'));
    await setDoc(ref, pollData(user, options));
    return ref.id;
  }

  /** apps/mobile/src/services/polls.ts vote/unvote ile aynı batch. */
  function vote(user, tripId, pollId, option, size = 2, { remove = false, counts } = {}) {
    const batch = writeBatch(user.db);
    const pollRef = doc(user.db, 'planned_trips', tripId, 'polls', pollId);
    const voteRef = doc(user.db, 'planned_trips', tripId, 'polls', pollId, 'votes', user.uid);
    if (remove) batch.delete(voteRef);
    else batch.set(voteRef, { option, createdAt: serverTimestamp() });
    batch.update(pollRef, { counts: counts ?? Array.from({ length: size }, (_, i) => increment(0)) });
    return { batch, pollRef };
  }

  async function castVote(user, tripId, pollId, option, before, { remove = false } = {}) {
    const after = before.map((c, i) => c + (i === option ? (remove ? -1 : 1) : 0));
    const { batch } = vote(user, tripId, pollId, option, before.length, { remove, counts: after });
    await batch.commit();
    return after;
  }

  test('katılımcılar anket açar; geçersiz anket reddedilir; yabancı açamaz', async () => {
    const { owner, member, stranger, tripId } = await tripWithPeople();
    await createPoll(member, tripId);
    await createPoll(owner, tripId, ['A', 'B', 'C', 'D']);
    await assert.rejects(createPoll(stranger, tripId), 'yabancı');
    await assert.rejects(createPoll(owner, tripId, ['Tek']), 'tek şık');
    await assert.rejects(createPoll(owner, tripId, ['A', 'B', 'C', 'D', 'E']), '5 şık');
    await assert.rejects(createPoll(owner, tripId, ['A', 'A']), 'tekrar');
    const ref = doc(collection(owner.db, 'planned_trips', tripId, 'polls'));
    await assert.rejects(setDoc(ref, { ...pollData(owner), counts: [5, 0] }), 'hazır oy');
  });

  test('oy ver, geri al, yeniden ver: sayaç tutarlı kalır', async () => {
    const { owner, member, tripId } = await tripWithPeople();
    const pollId = await createPoll(owner, tripId);
    let counts = await castVote(member, tripId, pollId, 1, [0, 0]);
    counts = await castVote(owner, tripId, pollId, 1, counts);
    assert.deepEqual((await getDoc(doc(owner.db, 'planned_trips', tripId, 'polls', pollId))).data().counts, [0, 2]);
    counts = await castVote(member, tripId, pollId, 1, counts, { remove: true });
    counts = await castVote(member, tripId, pollId, 0, counts);
    assert.deepEqual((await getDoc(doc(owner.db, 'planned_trips', tripId, 'polls', pollId))).data().counts, [1, 1]);
  });

  test('iki kez oy, yanlış şıkka sayaç, oysuz sayaç ve yabancı oy reddedilir', async () => {
    const { owner, member, pending, tripId } = await tripWithPeople();
    const pollId = await createPoll(owner, tripId);
    const counts = await castVote(member, tripId, pollId, 0, [0, 0]);
    await assert.rejects(castVote(member, tripId, pollId, 0, counts), 'ikinci oy');
    await assert.rejects(
      vote(owner, tripId, pollId, 0, 2, { counts: [counts[0], counts[1] + 1] }).batch.commit(),
      'oy 0, sayaç 1'
    );
    await assert.rejects(
      updateDoc(doc(owner.db, 'planned_trips', tripId, 'polls', pollId), { counts: [counts[0] + 1, counts[1]] }),
      'oy kaydı yok'
    );
    await assert.rejects(
      vote(owner, tripId, pollId, 1, 2, { counts: [counts[0], counts[1] + 2] }).batch.commit(),
      'iki birden'
    );
    await assert.rejects(castVote(pending, tripId, pollId, 1, counts), 'bekleyen davetli');
    await assert.rejects(castVote(owner, tripId, pollId, 5, counts), 'olmayan şık');
  });

  test('anketi açan ya da plan sahibi siler, diğer katılımcı silemez', async () => {
    const { owner, member, tripId } = await tripWithPeople();
    const byOwner = await createPoll(owner, tripId);
    const byMember = await createPoll(member, tripId);
    await assert.rejects(
      writeBatch(member.db).delete(doc(member.db, 'planned_trips', tripId, 'polls', byOwner)).commit()
    );
    await writeBatch(owner.db).delete(doc(owner.db, 'planned_trips', tripId, 'polls', byMember)).commit();
  });
});
