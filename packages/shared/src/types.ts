/**
 * Firestore veri modeli. Mobil uygulama ve web admin paneli bu tipleri ortak kullanır.
 * Zaman alanları Firestore Timestamp'tir; paket Firebase'e bağımlı olmasın diye
 * yalnızca kullanılan yüzeyi tanımlıyoruz.
 */
export type FirestoreTimestamp = { toDate(): Date };

export type AccountType = 'couple' | 'friends';

/**
 * users/{uid} — herkese açık profil. E-posta burada tutulmaz, Firebase Auth'ta kalır.
 * Takipçi/takip sayıları alan olarak tutulmaz; followers/following alt
 * koleksiyonlarından count() ile hesaplanır.
 */
export type UserProfile = {
  displayName: string;
  accountType: AccountType;
  /** Check-in'lerle kazanılan puan; kayıtta 0. */
  totalPoints: number;
  /** Yapılan check-in sayısı; kayıtta 0. */
  visitCount: number;
  createdAt: FirestoreTimestamp | null;
  /** Son check-in'in id'si; kuralların puan artışını doğrulaması için. */
  lastCheckInId?: string;
  /** searchKey(displayName); kullanıcı araması için. */
  searchName?: string;
};

/** users/{uid}/following/{targetId} ve users/{uid}/followers/{followerId} */
export type FollowEntry = {
  createdAt: FirestoreTimestamp | null;
};

export type Coordinates = { latitude: number; longitude: number };

export type SponsorInfo = {
  /** Sponsor firmanın adı (ör. kafe zinciri). */
  name: string;
  /** Kullanıcıya gösterilecek kampanya/indirim metni. */
  offer?: string;
  url?: string;
};

/**
 * locations/{id} — yalnızca admin yazabilir (firestore.rules).
 * İlk sürümde eklenen mekanlarda name/description dışındaki alanlar olmayabilir.
 */
export type Location = {
  name: string;
  description: string;
  /** İlçe, ör. "Kadıköy". Keşfet'teki hızlı filtreler bunu kullanır. */
  district?: string;
  /** Ör. "Tarihi", "Müze", "Park", "Manzara", "Çarşı". */
  category?: string;
  coordinates?: Coordinates;
  /** 0–5 arası ortalama puan. */
  rating?: number;
  isFree?: boolean;
  isSponsored?: boolean;
  sponsorInfo?: SponsorInfo | null;
  /** Cloudinary'deki kapak fotoğrafı. */
  coverPhotoUrl?: string;
  /** Fotoğrafçı ve lisans, ör. "A.Savin · FAL" (lisans gereği gösterilir). */
  coverPhotoCredit?: string;
  /** Fotoğrafın kaynağı (Wikimedia Commons sayfası). */
  coverPhotoSource?: string;
};

/** users/{uid}/visits/{locationId} — mekandan en son puan alınan zaman. */
export type Visit = {
  lastAwardedAt: FirestoreTimestamp;
  checkInId: string;
};

/** check_ins/{id} */
export type CheckIn = {
  userId: string;
  locationId: string;
  locationName: string;
  note: string;
  /** POINTS_PER_CHECKIN ya da (24 saat içinde tekrar ise) 0. */
  points: number;
  /** Cloudinary'deki fotoğrafın adresi (https://res.cloudinary.com/...). */
  photoUrl?: string;
  createdAt: FirestoreTimestamp | null;
  /** Beğeni sayısı; check_ins/{id}/likes alt koleksiyonuyla aynı batch'te güncellenir. */
  likeCount?: number;
};

export type WithId<T> = T & { id: string };

/**
 * planned_trips/{id} — sahibi, davet edilenler ve katılanlar görür. date "2026-11-23" biçiminde.
 * Davet akışı: sahibi plan oluştururken takip ettiklerini invitedIds'e yazar; davetli kabul
 * edince kendini invitedIds'den memberIds'e taşır, reddedince yalnızca invitedIds'den çıkar.
 */
export type PlannedTrip = {
  /** Planın sahibi. */
  userId: string;
  title: string;
  date: string;
  /** Duraklar gidiş sırasında. */
  locationIds: string[];
  locationNames: string[];
  note: string;
  /** Yanıt bekleyen davetliler (eski planlarda yok). */
  invitedIds?: string[];
  /** Daveti kabul edenler (sahibi dahil değil). */
  memberIds?: string[];
  createdAt: FirestoreTimestamp | null;
};

/** planned_trips/{tripId}/messages/{id} — gezi sohbeti; yalnızca sahibi ve katılanlar görür. */
export type TripMessage = {
  userId: string;
  userName: string;
  text: string;
  createdAt: FirestoreTimestamp | null;
};

/**
 * planned_trips/{tripId}/polls/{id} — gezi anketi. counts[i], options[i] şıkkının oy sayısıdır;
 * oylar polls/{id}/votes/{uid} altında ve sayaçla aynı batch'te yazılır.
 */
export type TripPoll = {
  question: string;
  options: string[];
  counts: number[];
  createdBy: string;
  createdAt: FirestoreTimestamp | null;
};

export type ReportReason = 'spam' | 'inappropriate' | 'fake' | 'other';

/** reports/{checkInId}_{reporterId} — kişi başına bir şikâyet; yalnızca admin okur. */
export type Report = {
  reporterId: string;
  checkInId: string;
  reason: ReportReason;
  createdAt: FirestoreTimestamp | null;
};

