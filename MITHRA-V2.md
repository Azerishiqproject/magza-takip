# Mithra V2 · Teknik çalışma rehberi

[Devir özeti](README.md) · [Hedef iş akışı ve kabul testleri](PLAN.md)

Bu sayfa mevcut kodu açıklar. Otomatik WhatsApp gönderimi ve kişi adı yazımı henüz uygulanmadı.

## Vercel pilotu

Aşağıdaki adımlar yeni bir pilot kurulumu içindir. Mevcut pilotta kayıtlı anahtarları yeniden girmeyin. Önce [durum tablosunu](README.md) kontrol edin.

[Pilot panelini aç](https://mithra-operasyon-v2.vercel.app) · [Doğrudan Entegrasyonlar’a git](https://mithra-operasyon-v2.vercel.app/?view=connections)

Bu ortam tek yöneticiyle çalışır. Asıl Mithra Firebase projesine bağlı değildir. Genel bakış, ürünler, siparişler, kategoriler, raporlar ve mağazalar yalnızca pilot verilerini gösterir. Eski finans verileri taşınmadı. Üretim kayıtlarıyla otomatik eşitleme yoktur.

1. Yönetici giriş kodunuzu kullanın. Sol menüden **Operasyon → Entegrasyonlar** bölümüne gidin.
2. OpenAI kartına kendi API anahtarınızı girin ve **Test et ve kaydet** düğmesine basın. Örnek istek API bakiyesini kullanır. Ekranda Azerbaycanca yanıtı ve test durumunu kontrol edin. Başarısız bir deneme kayıtlı anahtarı değiştirmez.
3. **AI asistanı** sayfasından mağazayı seçin. Kişisel bilgileri çıkarılmış örnekler ekleyin. Taslakları açıp kaydedin ve model testini çalıştırın. Yeni siparişlere ve müşterilere otomatik OpenAI çağrısı yapılmaz.
4. Shopify için ilgili mağaza kartını açın. Mağaza adresini ve imza anahtarını kaydedin. Webhook adresini ilgili mağazadaki sipariş oluşturma ve iptal bildirimlerine tanımlayın. Geçerli imzalı bildirimler pilotta saklanır. Otomatik aktarım kapalıyken siparişler incelemeye düşer. Mağaza seçiciden ilgili mağazayı seçip ürünleri ve stokları hazırlayın.
5. WhatsApp Business kartı gelen bildirimleri yapılandırır. Meta tarafındaki abonelik ve doğrulama ayrıca yapılır. Giden mesajlar kapalıdır. Müşteriye gönderimden önce yetkilendirme, şablonlar ve izin akışı ayrıca tamamlanmalıdır.

### WhatsApp bildirimini kontrol etme

**Entegrasyonlar → WhatsApp Business → Ortak hat** altında “Kayıtlı” ifadesi bilgilerin saklandığını gösterir. Meta'daki örnek mesaj testi sunucunun erişilebilirliğini sınar. Örneğin telefon kimliği farklıysa müşteri veya sipariş kaydı oluşmaz. İşletme hesabı aboneliğini ayrıca doğrulayın.

Farklı bir telefondan ortak hatta kişisel veri içermeyen bir mesaj gönderin. Sayfayı yenileyin. “Mesaj alındı” yalnızca imzası ve telefon kimliği doğrulanan yeni bir mesaj işlendiğinde görünür. Saat Bakü saatidir. Siparişi olmayan numaralar inceleme listesine düşer. Tekrarlanan bildirimler ve elle eşleştirme bu saati değiştirmez. Bu gösterge sürekli bağlantı garantisi vermez.

### Teknik bilgiler

Vercel projesi `mithra-operasyon-v2` için özel Blob deposu ve sunucuda şu ayarlar gerekir.

| Ayar | İşlev |
|---|---|
| `BLOB_READ_WRITE_TOKEN` | Bu pilota ait özel Blob deposuna erişim |
| `MITHRA_MASTER` | 32 rastgele baytın 64 karakterlik küçük harfli hex gösterimi. Mevcut depoda ilk anahtar korunur |
| `MITHRA_ADMIN_HASH` | Yönetici giriş kodunun SHA-256 özeti |
| `MITHRA_CLOUD=1` | Pilot modunu seçer. `VERCEL` doluysa da pilot modu seçilir |

Özel depodaki `pilot/v1.bin` dosyası müşteri ve bağlantı kayıtlarını birlikte taşır. Her ortamda ayrı depo kullanın. Gizli değerleri depoya eklemeyin. Yönetici kodu yüksek entropili rastgele bir değerdir. Kodun SHA-256 özeti sunucuda saklanır. Yönetici kodunu değiştirmek için yalnızca bu özeti yenileyin ve yeniden dağıtın. Ana şifreleme anahtarını değiştirmek eski kayıtların açılmasını engeller. Dağıtım sürümlerini geri almak veri yedeğinin yerini tutmaz.

Pilot verisi tek bir şifreli nesneye sürüm kontrolüyle kaydedilir. Kalıcı işletme kullanımından önce yedekleme, geri yükleme, çok kullanıcılı yetki ve veri hacmi için ayrı planlama gerekir. `npm run test:pilot` gerçek hizmetlere istek göndermeden şifrelemeyi, stok işlemlerini ve model istemcisini sınar.

## Yerel önizleme

Yerel oturum açma kısayolları, örnek mağazalar ve sahte telefonlar yalnızca emülatör içindir. Ana projenin Firebase ortam dosyalarını buraya kopyalamayın. Firebase konsolunda kural yayımlamayın.

## Çalıştırma

Node 22 LTS veya uyumlu sürüm, npm, Firebase CLI ve Java gerekir. Bu sürüm Firebase CLI 14.1 ve Java 17 ile denendi. Yeni bir kopyada önce `npm ci` çalıştırın. Firestore ve Auth yalnızca 127.0.0.1 üzerindeki 8184 ve 9194 numaralı portları kullanır. demo-mithra-v2 önizlemeye, demo-mithra-tests ayrı testlere aittir.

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

## Sunucuda yapılandırma

Pilot, sağlayıcı ayarlarını Entegrasyonlar ekranından kaydedilen şifreli kayıtlardan okur. Aşağıdaki sağlayıcı ortam değişkenleri yalnız yerel denemeler içindir. Gerçek müşteri ve mağaza bilgileri kullanmayın.

Operasyon modülü src/operations altında. Shopify siparişleri aynı orders, products, categories, transactions şemasını ve mevcut stok / finans hesaplama işlevlerini kullanır. Eski siparişlere sonradan kod atayan bir işlem yoktur. Shopify siparişi oluşturma ile stok düşümü ve sıra sayaçları aynı atomik işlemde yazılır. Telefon numarası yalnızca +994 için normalleştirilir. Başka biçimler, birden çok açık sipariş, bilinmeyen WhatsApp kimliği, eksik SKU veya yetersiz stok inceleme gerektirir. Bazı inceleme nedenleri için kaynakta düzeltme gerekir. Teslimat sonrası iptal otomatik finans iadesi yapmaz.

- Shopify için /api/shopify/BEL, /SIB, /DEC ve /VEL aynı /api/shopify/ kökünü kullanır. orders/create ve orders/cancelled olayları desteklenir. Sunucu tarafında her mağazanın `MITHRA_<KOD>_SHOP` (myshopify.com alan adı) ve `MITHRA_<KOD>_SECRET` (webhook imza anahtarı) değerleri ayrıdır. Gerçek OAuth kurulumu, ürün düzenleme/iade olayları ve geçmiş sipariş aktarımı yoktur.
- WhatsApp /api/whatsapp için MITHRA_WA_VERIFY, MITHRA_WA_SECRET, MITHRA_WA_PHONE_ID gerekir. Gönderim adaptörü yalnızca taklit servisle sınandı. Gerçek giden mesaj, teslimat durumu, şablon onayı, numara eşlemesi ve gönderi kimliğinin contexts kaydına bağlanması devreye alınmadı. Kullanıcı veya mesaj bağlamı belirsiz olduğunda elle kontrol gerekir.
- MITHRA_PREVIEW_AI_KEY yalnızca isteğe bağlı model testi içindir. Üretim kullanımında gerçek konuşmalardan kişisel verileri ayrıştırılmış örneklerle dil kalitesi değerlendirilmeli, arka plan görevleri, ret/iptal yönetimi ve harcama takibi tamamlanmalıdır. Ekranda belirtilen tahmini token maliyeti değişebilir.
- Yönetici e-posta hesaplarını yerel Auth ortamında açar. Rol denetimi Firebase kuralları ve sunucuda yapılır. İşlem kaydı yeni operasyon komutlarını kapsar. Mevcut bütün finans işlemleri için kapsamlı bir denetim günlüğü oluşturulmuş değildir.

## Bildirim sorunlarını ayırma

| Belirti | İlk kontrol |
|---|---|
| WhatsApp Web mesajı görüyor, sunucuda POST yok | Meta uygulamasının yayın durumu, Cloud API bağlantısı, işletme aboneliği, `messages` alanı ve hedef URL |
| WhatsApp GET 403 veya POST 401 | GET için doğrulama değeri, POST için uygulama anahtarı ve ham gövde imzası. İmza kontrolünü kapatmayın |
| WhatsApp POST 200 ama mesaj görünmüyor | `metadata.phone_number_id`, `messages` dizisi, yinelenen mesaj kimliği ve inceleme kuyruğu. Durum bildirimleri müşteri mesajı sayılmaz |
| Shopify POST 401 veya 422 | Mağazanın tam alan adı ve imza anahtarı, ardından olay gövdesi ve ayrıştırma şeması |
| Webhook 503 | Eksik bağlantı ayarlarını, depo erişimini ve sunucu hatalarını inceleyin. Mevcut şifreleme anahtarını yenilemeyin |

Ham müşteri içeriğini ve anahtarları loglara eklemeyin. Pilot paneli odağa gelince ve açıkken yaklaşık dakikada bir oturumu yeniler. Bağlantı kartındaki göstergeyi yeniden okumak için sayfayı yenileyin.

## Kontrol

Emülatör açıkken `npm run test:ops`, örnek kayıtlar ve web çalışırken `node scripts/preview-check.mjs`. Ayrıca `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`.

## Canlıya geçişten önce

1. Yetkili hesapla Firestore yedeğini oluşturun, ayrı kapalı ortamda geri yükleyerek kayıt sayıları, stok ve finans toplamlarını karşılaştırın. 14 Aralık 2026 tarihinde altı uygulama koleksiyonu dışa aktarıldı. Bu kopya ve pilotun şifreli yedeği proje sahibinde. Tam proje yedeği ve geri yükleme tatbikatı ayrıca doğrulanmalı.
2. Üretime özel giriş, roller ve erişim kurallarını ayrı test projesinde doğrulayın. Yerel kısayolları ve test işlemlerini üretimden çıkarın. Önceki girişsiz panelin erişimini kesmeden geçişi planlayın.
3. Dört mağazanın gerçek kimliklerini ve SKU / paket eşleşmelerini kontrol edin. Elle girilmiş siparişlerin Shopify kimliği bulunmadığı için bir başlangıç zamanı belirleyin. İlk pilotta yalnızca yeni bildirimleri stok ve finansı değiştirmeyen karşılaştırma kuyruğunda inceleyin.
4. Yalnızca onaylı pilot sonrasında gerçek girişleri, müşteri iletişim izinlerini, WhatsApp bağlantısını, izleme ve geri alma planını etkinleştirin. Operasyon ekibi canlı geçişi onaylayana kadar yayınlamayın.
