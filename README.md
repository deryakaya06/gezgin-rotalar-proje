# Gezgin Rotalar

Çiftlerin ve arkadaş gruplarının İstanbul'da gezdikleri yerlerde check-in yapıp puan topladığı, birbirlerinin rotalarını takip ettiği mobil uygulama.

**Durum:** Sprint 0–6 tamamlandı.

| Sprint | Konu | Rapor |
|---|---|---|
| 0 | Kurulum ve Planlama | [docs/sprint-0-1.md](docs/sprint-0-1.md) |
| 1 | Temel Kullanıcı Sistemi ve UI Altyapısı | [docs/sprint-0-1.md](docs/sprint-0-1.md) |
| 2 | Profil ve Takip Sistemi | [docs/sprint-2.md](docs/sprint-2.md) |
| 3 | Keşfet, Mekanlar ve Harita | [docs/sprint-3.md](docs/sprint-3.md) |
| 4 | Check-in ve Oyunlaştırma | [docs/sprint-4.md](docs/sprint-4.md) |
| 5 | Sosyal Akış ve Admin Paneli | [docs/sprint-5.md](docs/sprint-5.md) |
| 6 | Takvim, Rotalar ve Moderasyon | [docs/sprint-6.md](docs/sprint-6.md) |
| + | Makine Öğrenmesi: öneri motoru | [docs/makine-ogrenmesi.md](docs/makine-ogrenmesi.md) |
| + | Gezi sohbeti, anketler, istatistikler, gezi rotası ve süre tahmini | [docs/ek-ozellikler.md](docs/ek-ozellikler.md) |

## Özellikler

**Sprint 1**

- E-posta ve şifreyle kayıt olma; hesap türü seçimi (**Çift** / **Arkadaşlar**)
- Giriş, çıkış ve oturumun korunması (uygulama kapatılıp açılsa da)
- Giriş yapmamış kullanıcıyı giriş ekranına, yapmış olanı ana sayfaya yönlendirme
- Cihaz temasına göre değişen açık / koyu renk paleti
- 4 sekmeli ana yapı: Akış, Keşfet, Rotalar, Profil (ilk üçü sonraki sprintlerde doldurulacak)
- Firestore güvenlik kuralları ve otomatik testleri

**Sprint 2**

- Kullanıcı arama (görünen adla, Türkçe karakter ve büyük/küçük harf duyarsız)
- Başka kullanıcıların profil sayfası
- Takip et / takibi bırak; takipçi ve takip sayıları
- Takipçiler ve Takip Edilenler listeleri

**Sprint 3**

- Keşfet ekranı: kapak fotoğraflı 29 mekan, sponsorlu mekanlar en üstte
- Mekan arama; puan, ücretsiz giriş ve ilçe filtreleri
- Liste ve harita görünümü
- Mekan detay sayfası ve yol tarifi

**Sprint 4**

- Mekan detayından check-in; not ve kamera/galeriden fotoğraf
- Check-in başına 10 puan; aynı mekanda 24 saat içinde tekrar puan yok
- Profilde puan, check-in sayısı ve rozetler
- Rotalarım: geçmiş check-in'ler
- Lider tablosu

**Sprint 5**

- Akış: **Keşfet** (herkes) ve **Takip Edilenler** sekmeleri
- Paylaşımları beğenme; beğeni sayacı kurallarla korunur
- Admin paneli: mekan ekleme, düzenleme, silme, sponsorlu işaretleme, kapak fotoğrafı yükleme

**Sprint 6**

- Takvim: check-in ve plan yapılan günler işaretli
- Günün rotası haritada sırayla çizilir; takip edilenlerin rotaları farklı renklerle eklenebilir
- Gezi planlama (tarih, en fazla 10 durak, not)
- Paylaşım şikâyet etme; admin panelde şikâyetler, paylaşım kaldırma ve sponsor istatistikleri

**Makine öğrenmesi** (hoca geri bildirimi)

- Cihazda eğitilen hibrit öneri motoru: işbirlikçi filtreleme + TF-IDF içerik + popülerlik + kalite
- Sinyal ağırlıklarını öğrenen lojistik regresyon; "Bunu önerme" ile kişiselleştirme
- Keşfet'te **Sana Özel**, strateji seçenekleri, isabet@5 ile strateji karşılaştırması
- Takip Edilenler'de "Tanıyor olabileceğin gezginler"

**Ek özellikler**

- Geziye takip edilenleri davet etme; kabul, reddetme, ayrılma
- Katılımcılara özel gezi sohbeti ve anketler (oy sayaçları kurallarla korunur)
- İstatistiklerim: aylık, kategori, ilçe ve gün dağılımı, en uzun seri, modelin zevk profili

## Yapı

| Klasör | İçerik |
|---|---|
| `apps/mobile` | Expo / React Native uygulaması (Expo Router) |
| `apps/web` | Admin paneli (Next.js): mekanlar, şikâyetler, sponsor istatistikleri |
| `packages/shared` | Mobil ve web'in ortak Firestore tipleri ve sabitleri |
| `packages/ui`, `packages/eslint-config`, `packages/typescript-config` | Ortak paketler (Turborepo) |
| `firestore.rules`, `firestore-tests` | Güvenlik kuralları ve emülatör testleri |
| `.github/workflows/ci.yml` | Her pull request'te lint, tip kontrolü ve kural testleri |
| `docs` | Sprint raporları |

## Başlangıç

Gereksinimler: Node.js 24+, npm 11. Kural testleri için Java.

```sh
npm install
cd apps/mobile && npx expo start
```

Telefondaki **Expo Go** uygulamasıyla terminaldeki QR kodu okut (telefon ve bilgisayar aynı Wi-Fi ağında olmalı; olmazsa `npx expo start --tunnel`).

## Kontroller

```sh
npx turbo run lint check-types              # lint + tip kontrolü
npm test                                     # birim testleri (öneri motoru)
cd firestore-tests && npm install && npm test   # güvenlik kuralı testleri (emülatörde)
```

## Admin paneli

```sh
npm run admin   # http://localhost:3001
```

Yalnızca `role: "admin"` olan hesaplar girebilir. Bir hesabı admin yapmak için Firebase Console'da o hesabın `users/{uid}` dokümanına `role` = `admin` (string) alanı eklenir; kullanıcılar bu alanı kendileri ekleyemez.

## Web sürümü

```sh
npm run web:deploy   # mobil uygulamanın web hâlini derler ve Firebase Hosting'e yükler
```

> **Not:** `firestore.rules` bu depoda emülatör testleri için tutulur ve buradan Firebase'e yayınlanmaz. Bu yüzden bu depodan `firebase deploy --only firestore` çalıştırılmamalı; web yayınlama komutu (`--only hosting`) yalnızca web sitesini günceller.
