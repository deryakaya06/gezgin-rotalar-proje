# Gezgin Rotalar

<!-- DEMO -->
**Bilgisayarda açmak için** Code → Download ZIP ile projeyi indir, ZIP’i çıkar ve `index.html` dosyasını Chrome, Edge veya Safari’de aç.
<!-- /DEMO -->

**Misafir olarak devam et** ile uygulamayı hesap açmadan deneyebilirsin.

1. **Rota planla** düğmesine bas ve geziye bir ad ver.
2. Tarih seçip Ayasofya ve Pierre Loti Kahvesi gibi durakları ekle. Oklarla sırayı değiştirebilirsin.
3. **Planı Kaydet** düğmesine bas. Kaydettiğin rota takvimde seçtiğin tarihte görünür.
4. **Keşfet** bölümünde konum ara. Ay veya güneş simgesinden temayı değiştir.

Misafir modundaki kişiler, paylaşımlar ve puanlar örnektir. İstanbul’daki 11 durağın [fotoğrafları ve lisansları](FOTOGRAFLAR.md) projeye dahildir. Planlar yalnızca kullandığın tarayıcıda tutulur. Haritalar ve Firebase üzerinden hesap işlemleri internet gerektirir.

Telefonda yayımlanan bağlantıyı Safari veya Chrome’da aç. iPhone’da **Paylaş → Ana Ekrana Ekle**, Android’de tarayıcı menüsünden **Ana ekrana ekle** seçeneğini kullanabilirsin. ZIP dosyasını telefonda önizlemek JavaScript’i çalıştırmayabilir.

## Kaynak kod

Mobil uygulama ve kullanıcı web arayüzü `apps/mobile`, yönetim paneli `apps/web`, ortak veri tipleri ve öneri motoru `packages/shared` altındadır. [Teknik proje notları](PROJE.md) ve [GitHub Pages kurulumu](KURULUM.md) depoda bulunur.

Node.js 24 ve npm 11.5.1 veya uyumlu npm 11 sürümüyle kök klasörde `npm ci` çalıştır. Web geliştirme ortamı için `npm run web -w mobile`, Expo için `npm run start -w mobile` kullan. Misafir modu tarayıcı sürümünde çalışır. Mobil kaynak kod, Firebase hesabı ile giriş kullanır.

Kod değişikliğinden sonra `npm run portable` ile kökteki tek dosyalık uygulamayı yeniden üret. `index.html` dosyasını da değişikliklerle birlikte depoya gönder.
