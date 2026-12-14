# Mithra 2.0 • Yerel operasyon önizlemesi

Bu dal yalnızca deneme içindir. Yerel oturum açma kısayolları, örnek mağazalar ve sahte telefonlar içerir. Canlı dağıtım için kullanmayın. Orijinal Vercel ortamı, stok ve finans kayıtları taşınmadı. Güvenlik kuralları yalnızca emülatörde denendi. Ana projenin Firebase ortam dosyalarını buraya kopyalamayın. Firebase konsolunda kural yayımlamayın.

## Çalıştırma

Node 22 LTS veya uyumlu sürüm, npm, Firebase CLI ve Java gerekir. Bu sürüm Firebase CLI 14.1 ve Java 17 ile denendi. Yeni bir kopyada önce npm ci çalıştırın. Firestore ve Auth yalnızca 127.0.0.1 üzerindeki 8184 ve 9194 numaralı portları kullanır. demo-mithra-v2 önizlemeye, demo-mithra-tests ayrı testlere aittir.

1. İlk terminalde `npm run preview:db` çalıştırın.
2. İkinci terminalde `npm run preview:seed` ile örnek hesapları ve mağazaları oluşturun.
3. `npm run preview:web` ile http://127.0.0.1:3184 sayfasını açın.
4. “Yönetici olarak dene” ve “Çalışan olarak dene” yerel hesaplarını kullanın. Gerçek e-posta, parola, müşteri verisi veya API anahtarı girmeyin.

Emülatör kapatıldığında test verileri kaybolabilir. Test kopyasında üretilen siparişler gerçek satışlar değildir. Çalışan hesabında finans sayfaları ve ayarlar kapalıdır.

## Beş dakikalık deneme

- Sipariş akışı → Test siparişi. BEL-01, SIB-01, DEC-01 ve VEL-01 deneme ürün kodlarıdır. Başka bir SKU ile stok düşmeden incelemeye alınmasını deneyin.
- Aynı mağazaya aynı Shopify kimliğini yeniden gönderin. İkinci kez stok düşmez. Diğer mağazadaki aynı kimlik ayrı bir sipariştir.
- Müşteriler → Aysel. İki mağaza ve tek M kodu görünür. BEL-000001 için konum simüle ettiğinizde inceleme bölümünde hangi siparişe ait olduğunu seçin. Eşleşmeden konum işlenmez.
- Tek siparişte “Yazıldı · Wait”, “Konum geldi”, “Kuryeye girdim” ve “Teslim edildi” adımlarını deneyin. Kuryeye giriş her zaman elle yapılır. Belgelenen son adım gelir ve kargo giderini yalnızca test finansına işler.
- Mesajlar → Devral. Simüle edilen ekip yanıtları müşteriyle paylaşılmaz. Otomasyonlar bölümündeki hatırlatma kontrolü elle tetiklenir. Üretilen taslaklar gerçek gönderim değildir.
- AI asistanı → Örnek yanıt üret ücretsiz bir kural denemesidir. Model testi ayrı ve isteğe bağlıdır. Test anahtarı tanımlanırsa yalnızca açıkça başlatılan model testi, seçilen mağazanın kaydedilmiş talimatları ve deneme sorusuyla OpenAI Responses API'yi çağırır. Otomatik konuşmalar bu aşamada yereldir.

## Uygulama

Operasyon modülü src/operations altında. İthal kayıtlar aynı orders, products, categories, transactions şemasını ve mevcut stok / finans hesaplama işlevlerini kullanır. Eski siparişlere sonradan kod atayan bir işlem yoktur. Shopify siparişi oluşturma ile stok düşümü ve sıra sayaçları aynı atomik işlemde yazılır. Telefon numarası yalnızca +994 için normalleştirilir. Başka biçimler, birden çok açık sipariş, bilinmeyen WhatsApp kimliği, eksik SKU veya yetersiz stok inceleme gerektirir. Bazı inceleme nedenleri için kaynakta düzeltme gerekir. Teslimat sonrası iptal otomatik finans iadesi yapmaz.

- Shopify için /api/shopify/BEL, /SIB, /DEC ve /VEL aynı /api/shopify/ kökünü kullanır. orders/create ve orders/cancelled olayları desteklenir. Sunucu tarafında her mağazanın MITHRA_<KOD>_SHOP (myshopify.com alan adı) ve MITHRA_<KOD>_SECRET (webhook imza anahtarı) değerleri ayrıdır. Bu sürümde anahtarlar tanımlanmadı. Gerçek OAuth kurulumu, ürün düzenleme/iade olayları ve geçmiş sipariş aktarımı yoktur.
- WhatsApp /api/whatsapp için MITHRA_WA_VERIFY, MITHRA_WA_SECRET, MITHRA_WA_PHONE_ID gerekir. Gönderim adaptörü yalnızca taklit servisle sınandı. Gerçek giden mesaj, teslimat durumu, şablon onayı, numara eşlemesi ve gönderi kimliğinin contexts kaydına bağlanması devreye alınmadı. Kullanıcı veya mesaj bağlamı belirsiz olduğunda elle kontrol gerekir.
- MITHRA_PREVIEW_AI_KEY yalnızca isteğe bağlı model testi içindir. Üretim kullanımında gerçek konuşmalardan kişisel verileri ayrıştırılmış örneklerle dil kalitesi değerlendirilmeli, arka plan görevleri, ret/iptal yönetimi ve harcama takibi tamamlanmalıdır. Ekranda belirtilen tahmini token maliyeti değişebilir.
- Yönetici e-posta hesaplarını yerel Auth ortamında açar. Rol denetimi Firebase kuralları ve sunucuda yapılır. İşlem kaydı yeni operasyon komutlarını kapsar. Mevcut bütün finans işlemleri için kapsamlı bir denetim günlüğü oluşturulmuş değildir.

## Kontrol

Emülatör açıkken `npm run test:ops`, örnek kayıtlar ve web çalışırken `node scripts/preview-check.mjs`. Ayrıca `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`.

## Canlıya geçişten önce

1. Yetkili hesapla Firestore yedeğini oluşturun, ayrı kapalı ortamda geri yükleyerek kayıt sayıları, stok ve finans toplamlarını karşılaştırın. Bu aşamada canlı veritabanından yedek alınmadı.
2. Üretime özel giriş, roller ve erişim kurallarını ayrı test projesinde doğrulayın. Yerel kısayolları ve test işlemlerini üretimden çıkarın. Önceki girişsiz panelin erişimini kesmeden geçişi planlayın.
3. Dört mağazanın gerçek kimliklerini ve SKU / paket eşleşmelerini kontrol edin. Elle girilmiş siparişlerin Shopify kimliği bulunmadığı için bir başlangıç zamanı belirleyin. İlk pilotta yalnızca yeni bildirimleri stok ve finansı değiştirmeyen karşılaştırma kuyruğunda inceleyin.
4. Yalnızca onaylı pilot sonrasında gerçek girişleri, müşteri iletişim izinlerini, WhatsApp bağlantısını, izleme ve geri alma planını etkinleştirin. Operasyon ekibi canlı geçişi onaylayana kadar yayınlamayın.
