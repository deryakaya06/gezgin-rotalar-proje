// A guest session only uses this browser. Switching sessions reloads the app
// so subscriptions and recommendation caches never cross the boundary.
import * as cloud from 'firebase/firestore';
import { searchKey } from '@repo/shared';
const modeKey = 'rotalar.guest',
  dataKey = 'rotalar.istanbul.v2';
export const guest = typeof window !== 'undefined' && window.localStorage?.getItem(modeKey) === 'yes';
export function changeGuest(enabled) {
  if (enabled) localStorage.setItem(modeKey, 'yes');
  else localStorage.removeItem(modeKey);
  window.location.replace('/');
}
const stops = [
  [
    'İstanbul Boğazı',
    'Beşiktaş',
    'Manzara',
    41.048,
    29.027,
    'Ortaköy Meydanı’ndan Boğaz Köprüsü’nü ve karşı kıyıdaki Beylerbeyi’ni izle.',
    true,
  ],
  [
    'Pierre Loti Kahvesi',
    'Eyüpsultan',
    'Kafe',
    41.0543,
    28.9337,
    'Tarihi kahvede Türk kahvesi eşliğinde Haliç’i seyret. Eyüp’ten tepeye teleferikle çıkabilirsin.',
    false,
  ],
  [
    'Ayasofya',
    'Fatih',
    'Tarihi',
    41.0086,
    28.9802,
    'Sultanahmet Meydanı’ndan ana kubbeyi incele. Ziyaretçi galerisi için ayrı giriş ve bilet uygulanır.',
    false,
  ],
  [
    'Galata Kulesi',
    'Beyoğlu',
    'Tarihi',
    41.0256,
    28.9741,
    'Kulenin seyir katından Haliç ve Tarihi Yarımada’ya bak. Ardından Galip Dede Caddesi’ne çık.',
    false,
  ],
  [
    'Sultanahmet Camii',
    'Fatih',
    'Tarihi',
    41.0054,
    28.9768,
    'Avludan altı minareyi, içeride mavi İznik çinilerini incele. Ziyaretini namaz saatleri dışında planla.',
    true,
  ],
  [
    'Emirgan Korusu',
    'Sarıyer',
    'Park',
    41.108,
    29.052,
    'Lale bahçelerinden gölete uzanan patikaları takip et. Sarı Köşk’ün önünde mola ver.',
    true,
  ],
  [
    'Gülhane Parkı',
    'Fatih',
    'Park',
    41.0129,
    28.9814,
    'Çınarlı yoldan Gotlar Sütunu’na yürü. Sarayburnu çıkışından sahile ulaşabilirsin.',
    true,
  ],
  [
    'Kız Kulesi',
    'Üsküdar',
    'Müze',
    41.0211,
    29.0041,
    'Salacak kıyısından kuleyi seyret. Adaya geçmek için tekne seferlerini önceden kontrol et.',
    false,
  ],
  [
    'Ortaköy Camii',
    'Beşiktaş',
    'Tarihi',
    41.0472,
    29.027,
    'Büyük Mecidiye Camii’nin taş işçiliğini iskele tarafından incele.',
    true,
  ],
  [
    'Yerebatan Sarnıcı',
    'Fatih',
    'Müze',
    41.0084,
    28.9779,
    'Sütunlar arasındaki yürüyüş yolunu takip ederek iki Medusa başını bul.',
    false,
  ],
  [
    'Topkapı Sarayı',
    'Fatih',
    'Müze',
    41.0115,
    28.9834,
    'Bâb-ı Hümâyun’dan birinci avluya gir. Dördüncü avluda Boğaz’a bakan köşkleri gez.',
    false,
  ],
];
function seed() {
  const now = Date.now(),
    data = {};
  for (const [id, displayName] of [
    ['guest', 'Misafir'],
    ['pair', 'Deniz & Can'],
    ['team', 'Yol Arkadaşları'],
  ]) {
    data['users/' + id] = {
      displayName,
      searchName: searchKey(displayName),
      accountType: id === 'pair' ? 'couple' : 'friends',
      createdAt: { ms: now },
      totalPoints: id === 'guest' ? 0 : 10,
      visitCount: id === 'guest' ? 0 : 1,
    };
  }
  stops.forEach(([name, district, category, latitude, longitude, description, isFree = true], i) => {
    data['locations/p' + i] = {
      name,
      district,
      category,
      coordinates: { latitude, longitude },
      description,
      isFree,
      rating: [4.9, 4.8, 4.9, 4.7, 4.7, 4.5, 4.4, 4.6, 4.6, 4.8, 4.7][i],
    };
  });
  ['pair', 'team'].forEach(
    (userId, i) =>
      (data['check_ins/post' + i] = {
        userId,
        locationId: 'p' + i,
        locationName: stops[i][0],
        note: i ? 'Haliç’e karşı kahve molası verdik.' : 'Ortaköy sahilinde gün batımına yetiştik.',
        points: 10,
        likeCount: i ? 3 : 8,
        createdAt: { ms: now - 3600000 * (i + 1) },
      }),
  );
  return data;
}
let rows = {};
if (guest) {
  const saved = localStorage.getItem(dataKey);
  rows = saved ? JSON.parse(saved) : seed();
  if (!saved) localStorage.setItem(dataKey, JSON.stringify(rows));
}
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());
if (guest)
  window.addEventListener('storage', (event) => {
    if (event.key === dataKey && event.newValue) {
      rows = JSON.parse(event.newValue);
      notify();
    }
  });
const readValue = (v) => (v?.ms != null ? { ...v, toDate: () => new Date(v.ms), toMillis: () => v.ms } : v);
function snapshot(path) {
  const data =
    rows[path] && Object.fromEntries(Object.entries(rows[path]).map(([k, v]) => [k, readValue(v)]));
  return {
    id: path.split('/').pop(),
    data: () => data,
    exists: () => !!data,
    get: (key) => data?.[key],
  };
}
function many({ path, filters = [] }) {
  let keys = Object.keys(rows).filter((k) => k.slice(0, k.lastIndexOf('/')) === path);
  for (const [kind, k, op, target] of filters) {
    const val = (p) => rows[p][k]?.ms ?? rows[p][k];
    if (kind === 'where')
      keys = keys.filter((p) => {
        const v = val(p);
        switch (op) {
          case '==':
            return v === target;
          case 'array-contains':
            return v?.includes(target);
          case 'in':
            return target.includes(v);
          case '>=':
            return v >= target;
          case '<=':
            return v <= target;
          case '<':
            return v < target;
          default:
            throw Error('Desteklenmeyen filtre');
        }
      });
    if (kind === 'sort')
      keys.sort((a, b) => (val(a) < val(b) ? -1 : val(a) > val(b) ? 1 : 0) * (op === 'desc' ? -1 : 1));
    if (kind === 'first') keys = keys.slice(0, k);
    if (kind === 'last') keys = keys.slice(-k);
  }
  return { docs: keys.map(snapshot), size: keys.length, empty: !keys.length };
}
function batch() {
  const writes = [];
  const b = {
    get: async (r) => snapshot(r.path),
    set(r, data, opt) {
      writes.push([r.path, data, opt?.merge]);
      return b;
    },
    update(r, data) {
      writes.push([r.path, data, true]);
      return b;
    },
    delete(r) {
      writes.push([r.path, null]);
      return b;
    },
    async commit() {
      const next = { ...rows };
      for (const [path, data, merge] of writes) {
        if (!data) {
          delete next[path];
          continue;
        }
        const result = merge ? { ...next[path] } : {};
        for (const [k, v] of Object.entries(data)) {
          if (v?.op === 'inc') result[k] = (result[k] ?? 0) + v.value;
          else if (v?.op === 'add') result[k] = [...new Set([...(result[k] ?? []), ...v.value])];
          else if (v?.op === 'remove') result[k] = (result[k] ?? []).filter((a) => !v.value.includes(a));
          else result[k] = v;
        }
        next[path] = result;
      }
      try {
        localStorage.setItem(dataKey, JSON.stringify(next));
      } catch {
        throw Error('Tarayıcıda yeterli alan yok. Fotoğrafsız tekrar dene.');
      }
      rows = next;
      notify();
    },
  };
  return b;
}
const local = {
  query: (r, ...filters) => ({ path: r.path, filters }),
  where: (...a) => ['where', ...a],
  orderBy: (...a) => ['sort', ...a],
  limit: (n) => ['first', n],
  limitToLast: (n) => ['last', n],
  getDocs: async (r) => many(r),
  getDoc: async (r) => snapshot(r.path),
  getCountFromServer: async (r) => ({ data: () => ({ count: many(r).size }) }),
  onSnapshot(r, callback) {
    const emit = () => callback(r.type === 'document' ? snapshot(r.path) : many(r));
    listeners.add(emit);
    queueMicrotask(() => {
      if (listeners.has(emit)) emit();
    });
    return () => listeners.delete(emit);
  },
  setDoc: (...args) =>
    batch()
      .set(...args)
      .commit(),
  updateDoc: (...args) =>
    batch()
      .update(...args)
      .commit(),
  deleteDoc: (r) => batch().delete(r).commit(),
  async addDoc(c, data) {
    const r = cloud.doc(c);
    await batch().set(r, data).commit();
    return r;
  },
  writeBatch: batch,
  async runTransaction(db, fn) {
    const b = batch();
    const v = await fn(b);
    await b.commit();
    return v;
  },
  serverTimestamp: () => ({ ms: Date.now() }),
  increment: (value) => ({ op: 'inc', value }),
  arrayUnion: (...value) => ({ op: 'add', value }),
  arrayRemove: (...value) => ({ op: 'remove', value }),
};
export const { collection, doc } = cloud;
export const {
  query,
  where,
  orderBy,
  limit,
  limitToLast,
  getDocs,
  getDoc,
  getCountFromServer,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  writeBatch,
  runTransaction,
  serverTimestamp,
  increment,
  arrayUnion,
  arrayRemove,
} = guest ? local : cloud;
