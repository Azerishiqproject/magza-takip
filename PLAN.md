# Mithra V2 · Siparişten teslimata geliştirme planı

[README](README.md) · [Kurulum ve test](MITHRA-V2.md) · 14 Aralık 2026 · `develop/mithra-v2`

**Amaç** Dört Shopify mağazası için tek WhatsApp satış hattını Mithra'dan yönetmek. Müşteri sipariş verdiği mağazanın dilinde yanıt alır. Ekip siparişe ait konumu görür, kurye sistemine elle girer ve sonucu Mithra'da işaretler.

## 1. İşletmenin istediği akış

Başlangıç olayı Shopify'ın `orders/create` bildirimidir. Siparişi başlatmak için müşterinin ayrıca WhatsApp'tan yazmasını beklemeyin. Mağazayı webhook kaynağından belirleyin. Ekip, Mithra'da mağaza ve durum filtreleriyle çalışır.

| Olay | WhatsApp kişi kaydı · Ad | WhatsApp kişi kaydı · Soyad | Mithra'da beklenen davranış |
|---|---|---|---|
| Yeni, geçerli Shopify siparişi | **Wait** | Aysel Əliyeva | Otomatik kaydet veya eşleştir. İzin ve şablon uygunsa ilk mesajı bir kez gönder. |
| Müşteri soru sordu, henüz konum yok | **Wait** | Aysel Əliyeva | Mağazanın kurallarına göre cevapla. Belirsizlik varsa operatöre aktar. |
| Doğru sipariş için geçerli konum geldi | **Konum** | Aysel Əliyeva | Koordinatları ve harita bağlantısını kaydet. Durumu otomatik güncelle. Konum istemeyi durdur. |
| Admin kurye sistemine girdi ve Mithra'da onayladı | **Karqo** | Aysel Əliyeva | Adminin seçimini kaydet, otomasyonu durdur, kişi adını eşitle. |
| Admin teslimatı doğruladı | **Delivered** | Aysel Əliyeva | Siparişi tamamla. Gelir ve kargo giderini bir kez işle. |
| Admin iptali onayladı | **Canceled** | Aysel Əliyeva | İptali kaydet. Daha önce düşüldüyse stoğu bir kez iade et. |

**Yorum ve sınırlar**

- “Ad” işletmenin WhatsApp'ta kendi kaydettiği kişinin durumudur. “Soyad” müşterinin tam adını, boşluklarını ve Azerbaycanca karakterlerini korur. Örnekteki müşteri kurgusaldır. Müşterinin profil adı, Shopify'daki ad alanları ve geçmiş belgeler değişmez. Mithra'da gerçek adı `customerName` ve `customers.name` içinde koruyun.
- Durum yazımlarını `Wait`, `Konum`, `Karqo`, `Delivered`, `Canceled` olarak standartlaştırdık. Son ikisi alternatif sonuçlardır. Mevcut veri tabanında iptal değeri `cancelled` kalır.
- **Otomasyon Konum'a kadar ilerler.** Kurye girişi, Karqo'ya geçiş, teslim ve iptal kararları admindedir. Admin Mithra'da bir kez işlem yapar. WhatsApp'a yansıtma otomatik olmalıdır. Kuryeye API üzerinden kayıt açılması kapsam dışı.
- Durum siparişe aittir. Aynı numaranın farklı mağazalarda iki açık siparişi varsa kişi adı tek başına yeterli değildir. Mesaj bağlamı kesin değilse konumu ve ad değişikliğini bekletin. Admin siparişi seçene kadar başka mağazaya veri yazmayın. Ayrı sipariş geçmişlerini koruyun.
- Dahili müşteri kodu örneği `M-000001`, sipariş kodu örneği `BEL-000001`. Bu kodları, durumları ve yönetici notlarını müşteri mesajlarına eklemeyin.
- Bir mesajın gönderilmesi, WhatsApp'ta teslim edilmesi ve kuryenin ürünü teslim etmesi ayrı olaylardır. Hiçbir mesaj okundu veya iletildi bildirimi siparişi `Delivered` yapamaz.

## 2. Mevcut durum ve farklar

| Alan | Kod bugün ne yapıyor? | Hedefe ulaşmak için gereken |
|---|---|---|
| Sipariş | `ingest` mağaza + Shopify sipariş kimliğiyle tekilleştirir. `new` aşamasında başlatır. İlk mesaj ayara ve saate göre taslaktır. | Yeni geçerli siparişte otomatik Wait. İletişim izni bulunmasa bile sipariş izlenebilir olmalı. Gönderim engeli ayrıca görünmeli. |
| Aşamalar | `stage()` içinde `new → Yeni`, `contacted → Wait`, `responded → Cevap geldi`, `addressed → Konum`. `courierAt` Karqo'yu gösterir. | Konum öncesindeki üç aşamayı hedef görünümde Wait altında toplayın. Mesaj durumu, admin uyarısı ve cevap bilgisini ayrı gösterin. Geçmiş kayıtları topluca yeniden yazmayın. |
| WhatsApp | İmza ve telefon kimliği denetlenir. Yeni mesaj tekilleştirilir. Konum eşleşirse kaydedilir. Birden fazla açık sipariş veya bilinmeyen gönderen incelemeye gider. | Gerçek hatta gelen ve giden iletişim, bağlam kaydı, kişi adı yazımı ve hataların yeniden denenmesi eksik. |
| AI | OpenAI yalnız yönetici denemesinde çağrılır. `sampleReply` kurallı taslak üretir. `team` mesajı da yalnız Mithra'ya yazılır. | Yeni soruyu gerçek modele bağlayıp uygun yanıtı göndermek, örneklerle üslubu değerlendirmek ve operatör devrini güvenceye almak. |
| Kurye | `flow.courier` konumu kontrol eder, `courierAt` yazar ve otomasyonu duraklatır. Yerel `agent` rolü de bu işlemi yapabilir. | Arayüz ve sunucuda Karqo, Delivered, Canceled yalnız admin. Pilotun tek yönetici oturumunu gerçek rol yönetimiyle değiştirin. |
| İptal | Shopify iptali bugün aktif siparişte doğrudan `finish` çağırabilir. Oluşturmadan önce gelen iptal sipariş açılmasını önler. Teslim sonrası iptal incelemeye gider. | Aktif siparişte Shopify iptalini admin onayına alın. Beklerken iletişimi ve kurye işlemini durdurun. Kullanıcı “ləğv edin” yazarsa AI tek başına finans veya stok değiştirmesin. |

## 3. Sıralı iş listesi

### A · Önce WhatsApp erişimini ve kişi yazımını kanıtlayın

- [x] Mithra Ai uygulamasının webhook adresi doğrulandı. Meta'nın örnek `messages` bildirimi başarılı. Satış hesabının `subscribed_apps` listesinde Mithra Ai görüldü.
- [x] Gerçek hat sorgusunda `is_on_biz_app=true`, `platform_type=ON_PREMISE`. Abonelikten sonraki test dahil iki mesaj WhatsApp Web'de görüldü, sunucuya gerçek mesaj bildirimi ulaşmadı. Uygulama yayımlanmamıştı, gizlilik URL'si eksikti.
- [ ] İşletme sahibiyle eski sohbetlerin yedek durumunu kontrol edin. WhatsApp Business'a geçişte görünmez olan sohbetler hâlâ kurtarılmadı. **Bu işlem sohbet kurtarma yöntemi değildir.** Mevcut hesabı silmeyin. Bağlı cihazların yeniden eşleştirilmesini, tarihçe paylaşım kapsamını ve maliyeti işletmeyle kararlaştırın.
- [ ] Mevcut Business uygulamasıyla aynı numarayı koruyan [Meta Coexistence kurulumunu](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users/) değerlendirin. Uygun çözüm ortağı veya teknoloji sağlayıcısı üzerinden Embedded Signup, izinler, telefon onayı ve gerekiyorsa geçmiş eşitleme adımlarını planlayın. Mevcut uygulamaya erişim, hesap aboneliği ve webhook imza sorumluluğunu sağlayıcıyla netleştirin.
- [ ] [Gizlilik taslağını](docs/GIZLILIK-TASLAK-AZ.md) işletmeye doğrulatın. Resmî ad, iletişim adresi, saklama ve silme koşulları tamamlanınca onaylanan URL'yi Meta'ya ekleyin. Uygulama yayın ve izin gereksinimlerini kontrol edin.
- [ ] Kurulumdan sonra `GET /{phone-number-id}?fields=is_on_biz_app,platform_type` ile `true` ve `CLOUD_API` değerlerini, [hesap aboneliğini](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/subscribed_apps/) ve `messages` alanını doğrulayın. İzinli bir test numarasından yeni mesaj ve konum gönderin. Mithra'da doğru kaydı ve son mesaj saatini görün. Tek başına HTTP 200 yeterli değildir. Yanlış telefon kimliği de işlenmeden 200 döner.
- [ ] **Ayrı kabul testi** İşletmenin kontrol ettiği bir test kişisinde Ad ve Soyad oluşturmayı, ardından yalnız Ad alanını değiştirmeyi ve sonucu WhatsApp Web'de okumayı gösterin. Meta'nın [kişi eşitleme belgesi](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users/) WhatsApp'taki değişikliklerin `smb_app_state_sync` ile uygulamaya ulaşmasını açıklar. Mithra'dan WhatsApp rehberine ters yönde yazma desteği doğrulanmadı. Sağlayıcıdan yazma yeteneği için belge ve çalışan örnek isteyin. Desteklenmezse Mithra'da durum + tam ad ve manuel WhatsApp güncelleme kuyruğunu işletmeye önerin. İşletme kabul etmeden bu gereksinimi tamamlandı saymayın.

### B · Shopify siparişini güvenle alın

| Mağaza | Kod | Pilot alan adına eklenecek yol | Yerel örnek SKU |
|---|---|---|---|
| BelviaMed | BEL | `/api/shopify/BEL` | `BEL-01` |
| Sibotes | SIB | `/api/shopify/SIB` | `SIB-01` |
| DeCobra | DEC | `/api/shopify/DEC` | `DEC-01` |
| Velora | VEL | `/api/shopify/VEL` | `VEL-01` |

- [x] Alan adı ve ham gövde imzası kontrolü, `orders/create` ve `orders/cancelled`, +994 telefon normalizasyonu, mağaza bazlı stok kontrolü, dahili sayaçlar ve inceleme ekranı mevcut.
- [ ] Her mağazanın gerçek `.myshopify.com` alanını ve webhook imza anahtarını Mithra → Entegrasyonlar'a ayrı girin. İlgili Shopify uygulamasında iki olayı tanımlayın. Gerçek SKU, paketler, satış para birimi, kargo bedeli ve müşteri izni kaynağını doğrulayın. Kodda AZN için başlangıç kargo bedeli 4 olarak atanıyor. İşletmeyle kontrol edin.
- [ ] İlk mağazada otomatik aktarımı kapalı tutup yalnız yeni siparişleri inceleme kuyruğunda karşılaştırın. İnceleme onayı stok düşürebilir. Eski elle girilmiş siparişleri tekrar içeri almayın. Mağaza ve telefon güvenle eşleştirildikten sonra Wait kaydını ve gönderim işini birlikte oluşturun.
- [ ] Geçersiz veri, tekrar ve sıra dışı iptal senaryolarını sınayın. Manuel incelemede bekleyen bir kayıttan yanlış kişiye ilk mesaj çıkmamalı. Tek mağazada doğrulamadan dört mağazayı birlikte açmayın.

### C · Mağazanın üslubuyla konuşun

- [ ] Yönetici eski sohbetlerden isim, numara, konum ve sipariş ayrıntılarını çıkardığı örnekleri mağaza bazında seçsin. Selamlama, ürün sorusu, teslimat, iptal ve itiraz için iyi yanıtları ve kaçınılacak vaatleri tanımlasın. Örnekler ve sık sorulan sorular Mithra'dan yönetilsin. Mevcut örnek alanı isteme bağlam sağlar. Otomatik eğitim yapılmıyor.
- [ ] İşletme tarafından başlatılan iletişimde kayıtlı izin ve onaylı şablon kullanın. Müşterinin mesajından sonraki 24 saatlik yanıt penceresini, retleri ve insana doğrudan geçişi [WhatsApp mesajlaşma politikasına](https://business.whatsapp.com/policy/) göre uygulayın. İlk mesajın taslağı aşağıdadır. Şablon henüz Meta onayına sunulmadı.
- [ ] WhatsApp gönderici kimlik bilgilerini sunucu tarafında güvenle saklayın. Gönderim kuyruğunda mağaza + sipariş + mesaj amacıyla tekrarı önleyin. Başarılı sağlayıcı mesaj kimliğini `contexts/{hash(messageId)}` altında siparişle eşleştirin. Teslim ve hata bildirimlerini kaydedin. Belirsiz zaman aşımında körlemesine ikinci mesaj göndermeyin.
- [ ] Basit konum teşekkürü ve sabit yanıtlar için şablon kullanın. Soruları kısa konuşma bağlamı ve yalnız ilgili mağazanın doğrulanmış verileriyle işleyin. Fiyat, stok veya teslim zamanı belirsizse operatöre devredin. Doğal Azerbaycanca yazın. Sahte çalışan kimliği kullanmayın. Dahili `ADMIN` yanıtını müşteriye göndermeyin.
- [ ] Devralma, engel, izin iptali, bütçe aşımı, mesai dışı ve Karqo sonrası için gönderim öncesi kontrol ekleyin. Hatırlatmalar bugün elle tetikleniyor. Otomatikleştirirken konum geldiğinde bekleyen hatırlatmaları iptal edin.

**Örnek konuşma** · BelviaMed için kurgusal içerik

> **Mağaza** — Salam, Aysel xanım! BelviaMed mağazasından yazırıq. Sifarişinizi aldıq. Çatdırılma üçün zəhmət olmasa, WhatsApp-dan məkanınızı göndərə bilərsiniz?
>
> **Müşteri** — Sabah çatdırmaq olar?
>
> **Mağaza** — Çatdırılma vaxtını dəqiqləşdirib sizə xəbər verərik. Hansı ünvana çatdıraq?
>
> **Müşteri** — WhatsApp üzerinden konum paylaşır.
>
> **Mağaza** — Çox sağ olun, məkanınızı qeyd etdik.

### D · Mithra ve WhatsApp durumlarını tutarlı tutun

- [ ] Sipariş durumundan tek bir gösterim değeri üretin. Gönderim ve kişi eşitleme sonucu için ayrı alanlar tutun. WhatsApp kişi güncellemesi başarısızsa Mithra'da bekliyor veya hata gösterin. Tekrar deneme son geçerli durumu kullansın. Gecikmiş bir Wait yazımı Konum'u geri almamalı.
- [ ] Gönderen, mesaj bağlamı ve aktif siparişi birlikte doğrulayın. Yeni koordinat mevcut konumu kendiliğinden ezmesin. Düz adres metnini veya harita bağlantısını koordinat olarak kabul etmeden önce doğrulayın. Belirsiz konumu admin incelemesine gönderin.
- [ ] Admin kurye sistemine elle giriş yaptıktan sonra Mithra'da **Kuryeye girdim** seçer. Konum yoksa veya inceleme sürüyorsa işlemi reddedin. Her manuel kararda önceki durum, yeni durum, zaman ve kullanıcıyı kaydedin.
- [ ] Pilot verisi tek şifreli nesnede tutuluyor. Üretim için çok kullanıcılı yetki, kuyruk, işlem bütünlüğü, yedekleme ve geri yükleme denemesi hazırlayın. Eski finans kayıtlarının nasıl korunacağını ve yeni kayıtların hangi tarihten itibaren işleneceğini yazılı hale getirin.

## 4. Teslimden önce kabul testleri

| Deneme | Başarı ölçütü |
|---|---|
| Yeni sipariş, aynı webhook iki kez | Tek sipariş, tek stok düşümü, tek Wait ve izin varsa tek ilk mesaj |
| Aynı Shopify kimliği iki mağazada | Ayrı marka kodları, doğru mağaza adı ve doğru ürün bilgisi |
| Aynı telefon, iki açık sipariş | Bağlam yoksa otomatik eşleme yok. Seçim sonrası yalnız doğru sipariş güncellenir |
| Soru, sonra yinelenen konum | Önce Wait, sonra tek Konum ve tek teşekkür. Soyad değişmez |
| Kişi adı yazımı başarısız | Sipariş korunur, hata görünür. Yeniden denemede ikinci kişi oluşmaz |
| Çalışan kurye veya teslim isteği yollar | Sunucu 403 döner. Admin geçerli konumla Karqo'ya geçebilir |
| Teslim, iptal ve gecikmiş bildirim | Teslimatta tek gelir ve kargo kaydı. İptalde stok bir kez döner. Teslim sonrası iptal incelemeye gider |
| İzin yok, devralma veya bütçe bitti | Otomatik serbest metin çıkmaz. Sebep operatöre görünür |
| Canlıya geçiş ve geri dönüş | Ayrı ortamda geri yükleme doğrulanır. Mağaza bazında otomasyonu kapatınca bekleyen gönderimler durur. Mevcut finans toplamları değişmez |

**Devir teslim kanıtı** Test mağazası, maskelenmiş olay kimlikleri, tarih ve sonuç kaydedilsin. Müşteri yazışması, telefon numarası, konum, yedek veya gizli anahtar Git'e eklenmesin. Önce tek mağazada kontrollü deneme yapın. Sorun halinde gönderimi ve yeni aktarımı durdurun, bekleyenleri saklayın ve mevcut manuel işleyişe dönün.
