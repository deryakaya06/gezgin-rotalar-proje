# Sprint 5 — Sosyal Akış ve Admin Paneli

**Süre:** 25.11.2026 – 01.12.2026

**Hedef:** kullanıcıların birbirlerinin check-in'lerini görüp beğenebilmesi ve mekanların uygulama dışından yönetilebilmesi.

| # | Plan maddesi | Durum | Dosyalar |
|---|---|---|---|
| 1 | Akış ekranı | ✅ | `apps/mobile/src/app/(tabs)/index.tsx` |
| 2 | "Keşfet" ve "Takip Edilenler" sekmeleri | ✅ | `(tabs)/index.tsx` |
| 3 | Beğeni sistemi (`likes` alt koleksiyonu) | ✅ | `components/like-button.tsx`, `services/likes.ts` |
| 4 | Beğeni sayacının korunması | ✅ Batch + güvenlik kuralları | `firestore.rules` |
| 5 | Next.js admin paneli | ✅ | `apps/web` |
| 6 | Mekan ekleme, düzenleme, silme ve sponsorlu işaretleme | ✅ | `apps/web/src/components/location-form.tsx`, `apps/web/src/lib/locations.ts` |

## Akış

- **Keşfet:** herkesin son 30 check-in'i, en yeni üstte.
- **Takip Edilenler:** yalnızca takip edilen kişilerin check-in'leri. Firestore `in` sorgusu en fazla 30 değer aldığı için takip listesi 30'arlık parçalara bölünür, sonuçlar birleştirilip tarihe göre sıralanır.
- Takip listesi canlı dinlenir: başka bir ekranda birini takip edince sekme kendiliğinden güncellenir.
- Kartta paylaşanın adı ve hesap türü, mekan, fotoğraf, not, kazanılan puan ve beğeni düğmesi var. Ada dokununca profil açılır.
- Aşağı çekerek yenileme; sekmeye her dönüldüğünde akış tazelenir.

## Beğeniler

```
check_ins/{id}/likes/{uid}   createdAt
check_ins/{id}               likeCount
```

- Beğeni kaydı ve sayaç **tek batch'te** yazılır.
- Kalp dokununca hemen dolar (iyimser güncelleme); yazma başarısız olursa eski hâline döner ve hata ekranda gösterilir.

## Admin paneli (`apps/web`)

`npm run admin` → http://localhost:3001

- Yalnızca `role: "admin"` olan hesaplar girebilir. Asıl koruma `firestore.rules`'ta: panel atlatılsa bile normal kullanıcı mekan yazamaz.
- **Mekan listesi:** arama; **Eksik bilgili** ve **Sponsorlu** filtreleri; kapak küçük resimleri.
- **Mekan formu:** kurallarla aynı doğrulamalar; OpenStreetMap'ten adresle konum bulma; tarayıcıda küçültülüp Cloudinary'ye yüklenen kapak fotoğrafı ve künyesi; sponsor adı, kampanya ve bağlantısı.
- **Silme:** iki adımlı onay. Geçmiş check-in'ler silinmez.

## Güvenlik kuralları

- Kişi yalnızca **kendi adına** beğeni ekleyip silebilir.
- Check-in'de değiştirilebilen tek alan `likeCount`'tur ve yalnızca **±1** değişebilir.
- Sayaç artıyorsa aynı batch'te isteği yapanın beğeni kaydı **oluşmuş**, azalıyorsa **silinmiş** olmalıdır. Bu yüzden aynı paylaşım iki kez beğenilemez ve sayaç şişirilemez.

## Test ve doğrulama

`firestore-tests/rules.test.mjs`: **35 testin hepsi geçiyor** (Sprint 5'te 4 yeni). Mobil ve web için lint ve tip kontrolü temiz.

## Demo senaryosu (6 dakika)

1. **Akış**'ı aç; **Keşfet** sekmesinde herkesin paylaşımlarını göster.
2. Bir paylaşımı beğen; kalbin dolduğunu ve sayının arttığını göster. Tekrar dokunup geri al.
3. **Takip Edilenler**'e geç; yalnızca takip edilenlerin paylaşımları görünür.
4. Arama ile birini takip et, Akış'a dön: yeni kişinin paylaşımları listeye gelir.
5. `npm run admin` ile paneli aç; admin hesabıyla gir.
6. **Eksik bilgili** filtresini göster; bir mekanı düzenleyip **Sponsorlu** işaretle ve kaydet. Mobilde Keşfet'te mekan en üste çıkar.
7. `firestore.rules` içindeki `likes` kuralını ve testleri göster.
