# Makine Öğrenmesi — Cihazda Çalışan Öneri Motoru

**Neden eklendi:** hocamızın geri bildirimi üzerine ("makine öğrenmesi ekleyebilirsiniz, zorlaştırın").

**Kısa özet:** Kosinüs benzerlikli öğe tabanlı işbirlikçi filtreleme ile TF-IDF içerik tabanlı filtrelemeyi birleştiren hibrit bir öneri sistemi kurduk. Sinyallerin ağırlıklarını negatif örneklemeli, L2 düzenlileştirmeli bir lojistik regresyonla öğrendik ve kullanıcı geri bildirimiyle kişiselleştirdik. Başarıyı leave-one-out hit-rate@5 ile ölçtük.

Hazır model ya da kütüphane kullanılmadı; her şey TypeScript ile sıfırdan yazıldı (`packages/shared/src/recommend.ts`). Proje ücretsiz Spark planında olduğu için sunucu yok: model, son 400 check-in ile **telefonda / tarayıcıda** eğitiliyor ve 5 dakika önbellekte tutuluyor.

## 1. Hibrit öneri motoru: 4 sinyal

| Sinyal | Yöntem | Ne yapıyor |
|---|---|---|
| **İşbirlikçi** | Öğe tabanlı işbirlikçi filtreleme (item-based CF) | "Senin gittiğin yerlere gidenler başka nereye gitti?" Mekanlar arası benzerlik **kosinüs benzerliği** ile hesaplanır; az ortak ziyaretçisi olan çiftler **shrinkage** (katsayı 2) ile küçültülür. |
| **İçerik** | **TF-IDF** zevk profili | Kategori, ilçe ve ücretsiz olma özelliklerinden kullanıcının zevk vektörü çıkarılır; mekanlar bu vektöre kosinüsle ne kadar benzediğine göre puanlanır. |
| **Popülerlik** | Zamanla azalan ziyaret sayısı | Yakın zamanda çok gidilen yerler öne çıkar. |
| **Kalite** | Ortalama mekan puanı | Puanı olmayan mekan nötr (3) sayılır. |

- **Zaman azalması:** bir ziyaretin ağırlığı **60 günde yarıya** iner; eski ziyaretler daha az sayılır.
- **Logaritmik sönümleme:** aynı yere 10 kez gitmek 10 kat ağırlık vermez.
- Her önerinin yanında **neden önerildiği** yazar (ör. "Galata Kulesi ziyaretçileri burayı da sevdi", "En sevdiğin kategori: Müze").

## 2. Ağırlıkları öğrenen model: lojistik regresyon

Dört sinyal elle verilen oranlarla da birleştirilebilir (ör. **Karma**: %45 işbirlikçi, %30 içerik, %15 popülerlik, %10 kalite). **Öğrenilmiş (ML)** stratejisinde bu oranları model veriden öğrenir:

- **Eğitim verisi:** her kullanıcının gerçekten gittiği mekan **pozitif** (1), gitmediği rastgele 4 mekan **negatif** (0) örnek (**negatif örnekleme**).
- **Veri sızıntısı önlemi:** pozitif örneğin sinyalleri, o ziyaret veriden çıkarılarak hesaplanır; yoksa model cevabı önceden görmüş olurdu.
- **Eğitim:** gradyan inişi, 500 tur; pozitif/negatif sayısı farklı olduğu için **sınıf dengeleme**; aşırı öğrenmeye karşı **L2 düzenlileştirme**.
- Öğrenilen katsayılar dört sinyalin ağırlığına çevrilir ve ekranda çubuklarla gösterilir.

## 3. Kişiselleştirme ("Bunu önerme")

Öneri listesinde ✕'e basılan mekanlar o kullanıcı için **negatif**, gittiği yerler **pozitif** örnek olur. Genel model bu örneklerle kullanıcıya özel yeniden eğitilir (ince ayar). L2 cezası sıfıra değil **genel modele doğru** çeker: birkaç ✕ modeli bozmaz, az veri varken sonuç genel modele yakın kalır.

## 4. Değerlendirme: leave-one-out hit-rate@5

Her kullanıcının **en son gittiği mekan saklanır**, model kalan veriyle eğitilir ve saklanan mekanın **ilk 5 öneride** çıkıp çıkmadığına bakılır. **Stratejileri Karşılaştır (isabet@5)** düğmesi bu oranı her strateji için hesaplar; böylece öğrenilmiş modelin elle verilen ağırlıklardan iyi olup olmadığı sayıyla görülür.

## Uygulamada nerede?

| Yer | Ne gösterir | Dosya (`apps/mobile/src/`) |
|---|---|---|
| **Keşfet → Sana Özel** | Kişisel ağırlıklarla ilk 6 öneri, uyum yüzdesi ve nedeni | `app/(tabs)/explore.tsx` |
| **Sana Özel → Tümü ve seçenekler** | Strateji seçimi (Öğrenilmiş, Karma, Benzer Gezginler, Zevkime Göre, Popüler), öğrenilen ağırlıklar, puan dökümü, "Yalnızca ücretsiz", ✕ ile gizleme, strateji karşılaştırması | `app/recommendations.tsx` |
| **Akış → Takip Edilenler** | "Tanıyor olabileceğin gezginler": benzer yerlere giden kullanıcılar ve benzerlik yüzdesi | `components/suggested-travelers.tsx` |
| Model | Eğitim ve önbellek | `hooks/use-recommender.ts`, `hooks/use-dismissed-places.ts` |

## Test ve doğrulama

`packages/shared/src/recommend.test.mts` ve `learn.test.mts`: **22 birim testinin hepsi geçiyor**. Örnekler: kosinüs benzerliği; eski ziyaretlerin daha az sayılması; gidilen yerlerin önerilmemesi; hiç check-in'i olmayan kullanıcıya popüler yerler önerilmesi; lojistik regresyonun doğru sinyale pozitif katsayı vermesi; genel modele doğru çeken L2; "Bunu önerme" sonrası popülerlik ağırlığının düşmesi; adil testte öğrenilmiş modelin popüler stratejiden daha iyi isabet etmesi. Testler GitHub Actions'ta her pull request'te çalışır (`npm test`).

## Demo senaryosu (5 dakika)

1. **Keşfet**'te **Sana Özel** kartlarını göster; uyum yüzdesi ve nedeni.
2. **Tümü ve seçenekler** → stratejiler arasında geçiş yap; listenin değiştiğini göster.
3. **Öğrenilmiş (ML)**'i seç; öğrenilen ağırlık çubuklarını göster.
4. **Puan dökümü**'nü aç; bir önerinin dört sinyalden nasıl oluştuğunu göster.
5. Bir öneride ✕'e bas; ağırlıkların ve listenin güncellendiğini göster.
6. **Stratejileri Karşılaştır (isabet@5)**'e bas; sonuçları yorumla.
7. **Akış → Takip Edilenler**'de önerilen gezginleri göster.
8. `recommend.ts` içinde `fitLogisticRegression` ve `evaluateHitRate` fonksiyonlarını göster.
