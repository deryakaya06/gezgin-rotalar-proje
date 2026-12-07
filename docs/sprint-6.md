# Sprint 6 — Takvim, Rotalar ve Moderasyon

**Süre:** 02.12.2026 – 08.12.2026

**Hedef:** kullanıcıların gezdikleri günleri takvimde görüp rotalarını haritada izleyebilmesi, ileriye dönük gezi planlayabilmesi ve uygunsuz paylaşımların yönetilebilmesi.

| # | Plan maddesi | Durum | Dosyalar (`apps/mobile/src/`) |
|---|---|---|---|
| 1 | Takvim ekranı (`react-native-calendars`) | ✅ | `app/calendar.tsx`, `components/themed-calendar.tsx` |
| 2 | Günün check-in'lerinden animasyonlu rota | ✅ Mobil ve web | `components/route-map*.tsx`, `hooks/use-route-animation.ts`, `utils/route.ts` |
| 3 | Takip edilenlerin rotalarını aynı haritada gösterme | ✅ En fazla 3 kişi | `app/calendar.tsx` |
| 4 | Gezi planlama ve `planned_trips` koleksiyonu | ✅ | `app/plan-trip.tsx`, `services/trips.ts` |
| 5 | Paylaşım şikâyet etme | ✅ | `components/report-check-in-button.tsx`, `services/reports.ts` |
| 6 | Admin panelde şikâyetler ve paylaşım kaldırma | ✅ | `apps/web/src/app/reports`, `apps/web/src/lib/moderation.ts` |
| 7 | Sponsor mekan istatistikleri | ✅ | `apps/web/src/app/sponsors`, `apps/web/src/lib/sponsor-stats.ts` |

## Takvim ve rotalar

- **Rotalarım → Takvimim ve Gün Rotaları** ile açılır.
- Check-in yapılan günler ve gezi planı olan günler farklı renkte noktalarla işaretlenir.
- Bir güne dokununca o günün check-in'leri saat sırasıyla haritada **çizilerek** gösterilir: çizgi duraktan durağa ilerler, numaralı işaretçiler sırayla belirir. **Rotayı Tekrar Oynat** ile animasyon baştan izlenir.
- Takip edilen en fazla **3 kişi** seçilip onların aynı günkü rotaları farklı renklerle aynı haritaya eklenebilir.
- Telefonda `react-native-maps`, web'de Leaflet + OpenStreetMap kullanılır.

## Gezi planlama

```
planned_trips/{id}   userId, title, date ("2026-12-05"), locationIds[], locationNames[], note, createdAt
```

- Başlık, tarih (takvimden), en fazla **10 durak** (mekan arayıp ekleme) ve not.
- Planlar takvimde işaretli görünür, silinebilir. Planları **yalnızca sahibi** görür.

## Moderasyon

```
reports/{checkInId}_{uid}   reporterId, checkInId, reason, createdAt
```

- Akıştaki her paylaşımda bayrak simgesiyle şikâyet: Spam, Uygunsuz içerik, Yanıltıcı veya sahte, Diğer.
- Belge kimliği `checkInId_uid` olduğu için bir kişi aynı paylaşımı **bir kez** şikâyet edebilir; kendi paylaşımını şikâyet edemez.
- **Admin paneli → Şikâyetler:** şikâyet edilen paylaşımlar, şikâyet sayısı ve nedenleriyle. Admin **Şikâyeti kapat** ya da **Paylaşımı kaldır** seçebilir.
- Paylaşım kaldırılınca **aynı batch'te** sahibinin kazandığı puan ve ziyaret sayısı geri alınır, ilgili şikâyetler kapanır.
- **Sponsor İstatistikleri:** her sponsorlu mekan için check-in sayısı, son 30 gün, farklı ziyaretçi, toplam beğeni ve son check-in.

## Güvenlik kuralları

- `planned_trips`: kişi yalnızca kendi adına plan oluşturur; başlık 2–80 karakter, tarih `YYYY-AA-GG`, 1–10 durak, durak adları sayısı durak sayısına eşit. Başkası okuyamaz, silemez.
- `reports`: kimlik `checkInId_uid` olmak zorunda; neden listede olmalı; paylaşım var olmalı ve şikâyet edenin kendisine ait olmamalı. Şikâyetleri yalnızca admin okur ve siler.
- Check-in'i **yalnızca admin** silebilir ve aynı batch'te sahibinin puanı **tam olarak** o check-in'in puanı kadar, ziyaret sayısı 1 azaltılmalıdır.

## Test ve doğrulama

`firestore-tests/rules.test.mjs`: **41 testin hepsi geçiyor** (Sprint 6'da 6 yeni). Mobil ve web için lint ve tip kontrolü temiz.

## Demo senaryosu (7 dakika)

1. **Rotalar → Takvimim ve Gün Rotaları**'nı aç; işaretli günleri göster.
2. Check-in yapılmış bir güne dokun; rotanın haritada çizilmesini izle.
3. Takip edilen bir kişiyi seç; onun rotası başka renkte eklenir.
4. **Gezi Planla** ile başlık, tarih ve 3 durak seçip kaydet; takvimde işaretlendiğini göster.
5. Akışta başkasının paylaşımında bayrağa dokun → **Spam**.
6. Admin panelinde **Şikâyetler**'i aç; **Paylaşımı kaldır**. Paylaşım sahibinin puanının düştüğünü lider tablosunda göster.
7. **Sponsor İstatistikleri** sayfasını göster.
8. `firestore.rules` içindeki `planned_trips` ve `reports` kurallarını ve testleri göster.
