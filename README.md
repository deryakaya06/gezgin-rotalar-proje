# Gezgin Rotalar

**Bilgisayarda açmak için** Code → Download ZIP ile projeyi indir, ZIP’i çıkar ve `index.html` dosyasını Chrome, Edge veya Safari’de aç.
1. **Rota planla** düğmesine bas ve geziye bir ad ver.
2. Tarih seçip Ayasofya ve Pierre Loti Kahvesi gibi durakları ekle. Oklarla sırayı değiştirebilirsin.
3. **Planı Kaydet** düğmesine bas. Kaydettiğin rota takvimde seçtiğin tarihte görünür.
4. **Keşfet** bölümünde konum ara. Ay veya güneş simgesinden temayı değiştir.

Misafir modundaki kişiler, paylaşımlar ve puanlar örnektir. İstanbul’daki 11 durağın [fotoğrafları ve lisansları](FOTOGRAFLAR.md) projeye dahildir. Planlar yalnızca kullandığın tarayıcıda tutulur. Haritalar ve Firebase üzerinden hesap işlemleri internet gerektirir.

Telefonda yayımlanan bağlantıyı Safari veya Chrome’da aç. iPhone’da **Paylaş → Ana Ekrana Ekle**, Android’de tarayıcı menüsünden **Ana ekrana ekle** seçeneğini kullanabilirsin. ZIP dosyasını telefonda önizlemek JavaScript’i çalıştırmayabilir.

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

## Kaynak kod

Mobil uygulama ve kullanıcı web arayüzü `apps/mobile`, yönetim paneli `apps/web`, ortak veri tipleri ve öneri motoru `packages/shared` altındadır. [Teknik proje notları](PROJE.md) ve [GitHub Pages kurulumu](KURULUM.md) depoda bulunur.

Node.js 24 ve npm 11.5.1 veya uyumlu npm 11 sürümüyle kök klasörde `npm ci` çalıştır. Web geliştirme ortamı için `npm run web -w mobile`, Expo için `npm run start -w mobile` kullan. Misafir modu tarayıcı sürümünde çalışır. Mobil kaynak kod, Firebase hesabı ile giriş kullanır.

Kod değişikliğinden sonra `npm run portable` ile kökteki tek dosyalık uygulamayı yeniden üret. `index.html` dosyasını da değişikliklerle birlikte depoya gönder.
