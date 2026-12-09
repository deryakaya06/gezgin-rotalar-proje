# Ek Özellikler — Gezi Sohbeti, Anketler ve İstatistikler

**Tarih:** 07.12.2026

**Hedef:** gezi planlarını birlikte yapılan bir etkinliğe dönüştürmek ve kullanıcıya kendi gezgin geçmişini grafiklerle göstermek.

| # | Özellik | Dosyalar (`apps/mobile/src/`) |
|---|---|---|
| 1 | Geziye takip edilenleri davet etme; kabul, reddetme, ayrılma | `app/plan-trip.tsx`, `app/calendar.tsx`, `services/trips.ts` |
| 2 | Katılımcılara özel gezi sohbeti | `app/trip/[id].tsx`, `services/trip-chat.ts` |
| 3 | Gezi anketleri ve oylama | `components/poll-card.tsx`, `services/polls.ts` |
| 4 | İstatistiklerim sayfası | `app/stats.tsx`, `packages/shared/src/stats.ts` |
| 5 | Profil düzeni: lider tablosu sağ üstte, İstatistiklerim kartı | `app/(tabs)/profile.tsx` |
| 6 | Web'de alt sekme çubuğu içeriği kapatmaz, dar ekrana sığar | `components/app-tabs.web.tsx` |
| 7 | Rotalarım'daki, profilde de görünen toplamlar kaldırıldı | `app/(tabs)/routes.tsx` |

## Gezi davetleri

```
planned_trips/{id}   ... invitedIds[] (yanıt bekleyenler), memberIds[] (katılanlar)
```

- **Gezi Planla** ekranında takip edilen kişilerden en fazla **5** kişi seçilir. Duraklar oklarla yeniden sıralanabilir.
- Davet, davetlinin **Takvim** ekranında "Gezi Davetlerin" bölümünde görünür: **Katıl** ya da **Reddet**.
- Katılan, planı kendi takviminde görür; sonra plandan **ayrılabilir**. Plan kartında kimin katıldığı (✓) ve kimin yanıt beklediği (…) yazar.

## Gezi sohbeti ve anketler

Takvimde bir plan kartına dokununca gezi sayfası açılır; **Sohbet** ve **Anketler** sekmeleri vardır.

```
planned_trips/{id}/messages/{id}               userId, userName, text, createdAt
planned_trips/{id}/polls/{id}                  question, options[], counts[], createdBy, createdAt
planned_trips/{id}/polls/{id}/votes/{uid}      option, createdAt
```

- **Sohbet:** yalnızca plan sahibi ve katılanlar okur ve yazar; mesajlar canlı gelir. Kişi yalnızca kendi mesajını silebilir.
- **Anket:** "Hangi gün gidelim?" gibi bir soru ve 2–4 şık. Her katılımcı bir oy verir; oyunu geri alıp değiştirebilir. Oy sayıları ve yüzdeler canlı güncellenir.
- Oy ve sayaç **transaction** ile birlikte yazılır.

## İstatistiklerim

Profil → **İstatistiklerim**:

- Özet kutuları: check-in, farklı mekan, puan, aldığın beğeni, **en uzun seri** (art arda gezilen gün).
- Grafikler: **son 6 ay**, **kategoriler**, **en çok gittiğin ilçeler**, **haftanın günleri**, **favori mekanların**.
- **Öneri modeli seni nasıl tanıyor?** Makine öğrenmesi modelinin çıkardığı zevk profili (kategori ve ilçe payları).
- Her grafik **Tablo** seçeneğiyle tablo olarak da görülebilir (erişilebilirlik).
- Hesaplamalar `packages/shared/src/stats.ts` içinde; Firebase'e bağımlı değil, birim testleriyle doğrulanıyor.

## Gezi rotası, tahmini süre ve en iyi sıra

- **Gezi Planla:** Seçilen duraklar haritada sırayla çizilir. Altında tahmini toplam süre yer alır: yolda geçen süre ile mekanlarda geçen süre ayrı yazılır.
- **En İyi Sıraya Diz:** Durakları en kısa güzergaha göre yeniden sıralar.
  - 12 durağa kadar Held-Karp dinamik programlamasıyla kesin en kısa sıra bulunur.
  - Daha uzun rotalarda en yakın komşu + 2-opt kullanılır.
  - "İlk durak sabit" seçilirse başlangıç durağı yerinde kalır.
  - Ne kadar kısaldığı not olarak gösterilir.
- **Gezi sayfası (Rota sekmesi):** Planın rotası haritada canlandırılır. Duraklar sırayla, aradaki geçiş süresi ve mesafeyle listelenir. Daveti bekleyenler de rotayı görür.
- **Süre tahmini** (`packages/shared/src/route-optimizer.ts`, `estimateTrip`):
  - 2 km'ye kadar olan ayaklar yürüyüş sayılır. Kuş uçuşu mesafe ×1,3 sokak katsayısıyla 4,5 km/sa hızda yürünür.
  - Daha uzun ayaklar toplu taşıma sayılır: 18 km/sa, artı 10 dk bekleme.
  - Mekanlarda geçen süre kategoriye göredir: Müze 90 dk, Tarihi 60 dk, Park 45 dk, Manzara 30 dk, Ada 180 dk vb.

## Güvenlik kuralları

- **Davet:** davetli listesi en fazla 5 kişi, tekrarsız, sahibin kendisi değil ve **sahibin takip ettiği** kişiler olmalı. Plan oluşturulurken katılımcı listesi boş olmalı.
- **Yanıt:** davetli `invitedIds`'den **yalnızca kendini** çıkarır; kabul ederse `memberIds`'e **yalnızca kendini** ekler. Başka alan değiştirilemez.
- **Ayrılma:** katılan `memberIds`'den yalnızca kendini çıkarabilir.
- **Sohbet:** okuma ve yazma yalnızca sahibi ve katılanlara açık; bekleyen davetli ve yabancı göremez. Mesaj kendi adına, gerçek görünen adla, 1–500 karakter.
- **Anket:** 2–4 tekrarsız şık; sayaçlar sıfırla başlar. Sayaç yalnızca aynı yazmada oy kaydı eklenip silinerek ve **yalnızca seçilen şıkta ±1** değişir. Aynı kişi iki kez oy veremez. Anketi açan ya da plan sahibi silebilir.

## Test ve doğrulama

- `firestore-tests/rules.test.mjs`: **55 testin hepsi geçiyor** (14 yeni: 7 davet, 7 sohbet ve anket).
- `packages/shared`: **27 birim testinin hepsi geçiyor** (5 yeni istatistik testi).
- Mobil ve web için lint ve tip kontrolü temiz.

## Demo senaryosu (6 dakika)

1. **Rotalar → Takvimim → Gezi Planla**: başlık, tarih, 3 durak; takip ettiğin birini davet et, kaydet.
2. İkinci hesapla gir: Takvim'de **Gezi Davetlerin** → **Katıl**.
3. Plan kartına dokun → **Sohbet**: iki hesaptan mesajlaş.
4. **Anketler → Yeni Anket Aç**: "Hangi gün gidelim?" Cumartesi / Pazar. İki hesaptan oy ver, oyu değiştir.
5. **Profil → İstatistiklerim**: grafikleri ve **Tablo** görünümünü göster.
6. `firestore.rules` içindeki `isTripResponse` ve anket `countsChanged` kurallarını ve testleri göster.
