# Mithra — Mağaza Finans Paneli

Shopify mağazaları için çoklu mağaza, gelir/gider, kategori ve kârlılık takibi yapan kompakt Next.js dashboardu.

## Özellikler

- Sağ üstten klasörlere göre mağaza seçme ve yeni mağaza oluşturma
- İsteğe bağlı mağaza klasörleri oluşturma, yeniden adlandırma ve mağazaları klasörler arasında taşıma
- Mağaza bilgilerini düzenleme, duraklatma ve onay ekranıyla bağlı kayıtlarıyla birlikte silme
- Klasör silindiğinde içindeki mağazaları koruyup klasörsüz gruba taşıma
- Mağaza bazında özel gelir/gider kategorileri
- Manuel gelir ve gider kaydı
- İşlemler ve son hareketler listesinden kayıt düzenleme; siparişe bağlı tutarları siparişle birlikte güncelleme
- Mağaza bazında ürün adı, ürün kodu, satış fiyatı, alış fiyatı ve başlangıç stoğu oluşturma
- Stok ekleme/azaltma, az stok ve tükenen ürün filtreleri, satışa açık/kapalı ürün yönetimi
- Ürün bazında ve mağaza toplamında stokta bağlı para; tüm mağazaların para birimine göre ayrı stok değeri dökümü
- Müşteri, ürün ve adet seçerek sipariş oluşturma; “Ürün ekle” ile tek siparişte birden fazla ürün/paket (bundle) oluşturma
- Ürün satırlarını ekleme/çıkarma, satır ve paket toplamını otomatik hesaplama; paket indirimi için sipariş tutarını değiştirme
- Sipariş oluşturulunca stoktan düşme; ürün/adet düzenlenince stok farkını uygulama
- İptal veya silmede daha önce düşülen stoğu yalnızca bir kez geri ekleme; teslimatta tekrar stok düşmeme
- Sipariş, stok ve bağlı finans kayıtlarını Firestore transaction ile birlikte güncelleme; yetersiz stokta siparişi engelleme
- Aktif, tamamlanan ve iptal edilen siparişlerin bilgilerini düzenleme; tamamlanan siparişin gelir/kargo kayıtlarını eş zamanlı güncelleme
- Onay ekranıyla sipariş ve ona bağlı gelir/kargo kayıtlarını birlikte silme
- İletişim, geri dönüş, konum/kargo ve teslimat aşamalarını adım adım takip etme
- Teslim edilen sipariş gelirini ve kargo giderini finans raporlarına otomatik aktarma
- İptal edilen siparişlerde kargo masrafını isteğe bağlı olarak giderlere işleme
- Günlük, haftalık, aylık, yıllık ve özel tarih aralığı filtreleri
- Net kâr, toplam gelir, toplam gider ve kâr marjı metrikleri
- Gelir/gider zaman grafiği ve kategori dağılımı
- Finans raporunda tüm mağazaların veya seçilen klasörün satış/gelir, gider ve net kâr-zarar raporu
- Rapora mağaza dahil etme/çıkarma; aktif/duraklatılmış mağaza, tarih ve kategori filtreleri
- Gelir kaydı oluşmadan günlük sipariş sayısını gösteren “Satış adedi” grafiği; sipariş durumu ve iptal filtreleri
- Yalnızca gelir, gider veya net sonuç gösteren zaman, mağaza, klasör ve kategori grafikleri; ayrıntılı toplam tabloları
- Aynı ad ve türdeki mağaza kategorilerini birleştirme; farklı para birimlerini ayrı raporlama
- Ayrı Raporlar / Mağazalarım görünümleri; mağaza arama ve tek Yönet ekranından düzenleme, duraklatma, klasör değiştirme ve silme
- Soldaki menüden **Brand Publisher**: markaların video kuyruğu, açıklama metinleri, takvimi, hesapları ve yayın geçmişi
- Soldaki menüden **WhatsApp Siparişleri**: sipariş botunu mağaza bazında açıp kapatma, siparişleri onaylama, kargoya verme ve teslim/iade olarak işaretleme, müşteri sohbetlerini yanıtlama
- Responsive masaüstü/mobil arayüz
- Firebase Firestore gerçek zamanlı veri katmanı
- İşlem, sipariş, ofis ve grafik detaylarında sayfa başına 25 kayıt
- Firebase verileri doğrulanamazsa bağlantı uyarısı ve yeniden deneme seçeneği

## Çalıştırma

```bash
npm install
npm run dev
```

Uygulama `http://localhost:3000` adresinde açılır.

Finans ekranlarını örnek verilerle denemek için `npm run dev:demo` çalıştırın. Demo değişiklikleri sayfa yenilenince sıfırlanır.

## Firestore okumaları

Başlangıçta mağazalar, klasörler, kategoriler, ürünler ve açık mağazanın dönem kayıtları yüklenir. Siparişler liste açıldığında veya rapor için gerektiğinde alınır. Rapor toplamları tüm seçili dönemi kapsar. Yıllık rapor, tüm geçmiş, kategori incelemesi ve serbest metin araması daha fazla kayıt okuyabilir.

İşlem ve sipariş listeleri son kaydın tarihi ve kimliğiyle ilerler. Bir sonraki sayfanın varlığını anlamak için 25 kayda ek olarak en fazla bir kayıt istenir. Sıralama indeksleri hazır olana kadar uygulama seçili mağazanın ilgili kayıtlarını alıp tarayıcıda sayfalar. Yetkili proje hesabıyla `firebase deploy --only firestore:indexes` çalıştırarak `firestore.indexes.json` içindeki indeksleri oluşturabilirsiniz. Web uygulamasının dağıtımı bu indeksleri oluşturmaz.

Firestore önbelleği tarayıcıda kalır ve aynı tarayıcıdaki sekmeler tarafından paylaşılır. Yalnızca güvenilir cihazlarda kullanın. Önbelleği kaldırmak için tarayıcıdan sitenin verilerini temizleyin. Kısmi önbellek sonuçları sunucudan doğrulanana kadar rapor toplamı gösterilmez.

## Firebase kurulumu

Firebase değişkenleri `.env.local` içinde tanımlıdır. Firebase Console üzerinde:

1. Firestore Database oluşturun.
2. Kuralları yayınlamak için Firebase CLI ile `firebase deploy --only firestore:rules` çalıştırın.

Kullanılan koleksiyonlar:

- `stores`: `name`, `domain`, `currency`, `status`, `color`, isteğe bağlı `folderId` ve `profitSettings`
- `storeFolders`: `name`
- `categories`: `storeId`, `name`, `type`, `color`
- `transactions`: `storeId`, `categoryId`, `type`, `title`, `amount`, `date`, `note`
- `products`: `storeId`, `name`, `sku`, `price`, `purchasePrice`, `stock`, `active`, `createdAt`, `updatedAt`
- `orders`: `storeId`, `customerName`, `product` (ürün adı), `productId`, `quantity`, `items` (ürün, adet, ad/fiyat bilgileri), `stockDeducted`, `amount`, `stage`, `status`, aşama notları ve kargo bilgisi

Çok ürünlü siparişler `items` listesinde saklanır; her satır ürün kimliği, adet, sipariş anındaki ürün adı ve birim fiyatını içerir. Her ürünün stoğu aynı Firestore transaction içinde güncellenir: satır ekleme/çıkarma ve adet değişikliklerinde yalnızca stok farkı uygulanır. Teslimatta paket toplamı tek gelir kaydı oluşturur. Eski tek ürünlü kayıtlar da okunur; düzenleme sırasında ek ürün seçilerek pakete dönüştürülebilir.

Eski, ürün bağlantısı olmayan siparişler korunur ve otomatik olarak stoktan düşülmez. Düzenleme sırasında ürün seçilirse stok takibine bağlanırlar. Sipariş oluşturulurken stok düşülür, teslimatta ikinci kez düşülmez. İptal veya silme, daha önce düşülmüş stoğu geri ekler; iptal edilmiş siparişin daha sonra silinmesi stok iadesini tekrarlamaz. Ürün adı/fiyatı değişiklikleri mevcut siparişlerin geçmiş bilgilerini değiştirmez. Stok tutarlılığı testleri Firestore transaction davranışını taklit eden yerel test katmanında çalışır.

Mevcut `firestore.rules` tek kullanıcı ve girişsiz kullanım isteğine göre doğrudan erişime açıktır. Uygulama herkese açık bir adreste yayınlanırsa bu kurallar veritabanını da herkese açar; böyle bir durumda kimlik doğrulama veya sunucu taraflı erişim eklenmelidir.

## Brand Publisher

Soldaki **Sosyal medya → Brand Publisher** bölümü, ayrı çalışan [Brand Publisher](https://github.com/AyxanAxn/brand-publisher) uygulamasını Mithra'nın kendi sayfalarında gösterir. Videolar, metinler ve ayarlar orada kalır; Mithra hiçbirinin kopyasını tutmaz ve Firestore'a yazmaz. Bölüm bir hata verirse hata kendi içinde kalır, Mithra'nın diğer sayfaları çalışmaya devam eder.

**Dil:** Bölüm, Mithra'da seçilen dili kullanır. Metinleri `src/lib/brand-publisher/messages.ts` içindedir ve Mithra'nın kataloğundan bilerek ayrıdır: oradaki `{0}` kalıpları hazır cümlelerle eşleştirildiği için kısa kalıplar başka metinlere karışabilir. Brand Publisher'dan gelen sorun ve günlük kayıtları Azerbaycanca kalır.

**Giriş:** Mithra'da oturum açma olmadığı ve buradan gerçek hesaplarda yayın yapıldığı için bölüm Brand Publisher panelinin parolasıyla açılır. Oturum 30 gün sürer, **Kilitle** ile hemen kapanır. Panel parolası değişince buradaki oturumlar da kapanır.

**Nasıl bağlanır:**

1. Sayfa yalnızca Mithra'nın `/api/brand-publisher/...` adresleriyle konuşur (`src/lib/brand-publisher/proxy.ts`). Bu köprü sadece listelenen işlemleri geçirir, değişiklikleri yalnızca Mithra'nın kendi sayfasından kabul eder.
2. Oturum anahtarı `HttpOnly`, `SameSite=Strict` bir çerezdedir; sayfadaki kod onu okuyamaz.
3. Video dosyaları sunucudan geçmez, tarayıcıdan doğrudan Google Drive'a parça parça yüklenir. Yükleme sürerken Mithra'nın başka bölümlerine geçilebilir; sekme kapatılmamalıdır.

**Ayar:** Vercel'de ek ayar gerekmez. Başka her yerde `BRAND_PUBLISHER_URL` verilmelidir; verilmezse bölüm bağlı olmadığını söyler. Böylece yerel denemeler yanlışlıkla gerçek hesaplara ulaşmaz. Brand Publisher tarafında `/api/v1` bulunan sürüm yayında olmalıdır.

Instagram/TikTok hesabı bağlama ve Drive kurulumu Brand Publisher panelinde yapılır; ilgili düğmeler paneli yeni sekmede açar. İleride bir Content-Security-Policy eklenirse `connect-src` içine `https://www.googleapis.com` yazılmalıdır, yoksa video yükleme durur.

**Yerelde denemek için** Brand Publisher'ı `STORAGE=local` ve `DRY_RUN=true` ile çalıştırın (hiçbir platforma bir şey gönderilmez), `.env.local` içine adresini yazın:

```
BRAND_PUBLISHER_URL=http://127.0.0.1:3187
NEXT_PUBLIC_DEMO_MODE=true
```

## WhatsApp Siparişleri

Soldaki **Sosyal medya → WhatsApp Siparişleri** bölümü, ayrı çalışan WhatsApp sipariş botunu Mithra'nın kendi sayfalarında gösterir. Bot, Shopify'a gelen her siparişte müşteriye WhatsApp'tan yazar, müşteri konum gönderince siparişi onaylar ve soruları yanıtlar. Müşteri, sipariş ve sohbet verileri botta kalır; Mithra hiçbirinin kopyasını tutmaz (tarayıcıda yalnızca seçilen mağazanın anahtarı hatırlanır) ve Firestore'a yazmaz. Bölüm bir hata verirse hata kendi içinde kalır.

- **Mağaza seçimi:** sekmelerin üstündeki tek seçim üç sekmeyi birden süzer. Beş mağazaya kadar yan yana düğmeler, daha fazlasında aranabilir liste görünür; tek mağazada hiç görünmez. Seçilen mağazanın anahtarı tarayıcıda hatırlanır; bot o mağazayı artık bildirmiyorsa tüm mağazalar gösterilir.
- **Genel bakış:** bugünün sayıları, sipariş durumu (konum bekleyen, kargoya hazır, kargoda, aranacaklar; her sayı o siparişleri açar), teknik sorunlar ve mağaza kartları. Bot mağaza bazında veya tüm mağazalarda açılır, kapatılır, bugünlük kapatılır ya da belirli saatlerde çalıştırılır.
- **Siparişler:** durum ve arama filtreleri, ayrıca aranması gereken siparişler için **Aranacaklar** filtresi. Her siparişte yalnızca botun o an izin verdiği işlemler görünür: konum beklemeden elle onaylama, sipariş mesajını yeniden gönderme, kargoya verme, teslim edildi veya iade edildi olarak işaretleme, son adımı geri alma. Botun notu, "Aranmalı" işareti ve müşterinin önceki siparişleri (tekrar müşteri, teslim alınmayan sipariş) siparişin altında gösterilir. Birden çok sipariş seçilip toplu olarak onaylanabilir, kargoya verilebilir veya teslim edildi olarak işaretlenebilir. **Dışa aktar (CSV)** geçerli mağaza, durum ve aramadaki tüm siparişleri Excel'in açtığı bir dosyaya yazar (`src/lib/whatsapp/csv.ts`); dosya tarayıcıda üretilir ve hücreler formül olarak çalışmayacak biçimde yazılır.
- **Sohbetler:** yanıt bekleyen müşteriler, mesaj geçmişi, müşteriye yanıt yazma, sohbeti bota geri verme, müşteriye sipariş mesajı gönderimini durdurma.

**Dil:** Bölüm, Mithra'da seçilen dili kullanır; metinleri `src/lib/whatsapp/messages.ts` içindedir. Botun kendi cümleleri (sorunlar, ret nedenleri) ve müşteri mesajları geldiği gibi, Azerbaycanca gösterilir.

**Giriş:** Bölüm müşterilerin telefon numaralarını gösterdiği ve gerçek müşterilere yazdığı için botun panel parolasıyla (botun sunucusundaki `PANEL_PASSWORD`) açılır. Oturumun süresini bot belirler, **Kilitle** ile hemen kapanır.

**Nasıl bağlanır:**

1. Sayfa yalnızca Mithra'nın `/api/whatsapp/...` adresleriyle konuşur (`src/lib/whatsapp/proxy.ts`). Köprü sadece listelenen adresleri ve bilinen sorgu alanlarını geçirir, değişiklikleri yalnızca Mithra'nın kendi sayfasından kabul eder. Brand Publisher köprüsüyle ortak kısım `src/lib/bridge.ts` içindedir.
2. Oturum anahtarı `HttpOnly`, `SameSite=Strict` bir çerezdedir; sayfadaki kod onu okuyamaz. Botun adresi ve anahtarı tarayıcıya hiç gönderilmez.
3. Her yanıt, bir kez üretilen bir anahtarla gider. Bağlantı koptuğu için yeniden denenen mesaj müşteriye ikinci kez ulaşmaz.

**Ayar:** Vercel'de ek ayar gerekmez, canlı botun adresi kullanılır. Başka her yerde `WHATSAPP_BOT_URL` verilmelidir; verilmezse bölüm bağlı olmadığını söyler. Böylece yerel denemeler yanlışlıkla gerçek müşterilere yazmaz. Botun sunucusu kullanılmadığında uyur; ilk yanıt bir dakika kadar sürebilir ve sayfa bunu söyler.

**Yerelde denemek için** bot gerekmez. `.env.local` içine aşağıdakileri yazın: sunucu, bellekte duran üç örnek mağaza, her aşamadan sipariş ve sohbetlerle yanıt verir; herhangi bir parola kabul edilir ve hiçbir yere mesaj gitmez. `WHATSAPP_DEMO` Vercel'de yok sayılır.

```
WHATSAPP_DEMO=true
NEXT_PUBLIC_DEMO_MODE=true
```

## Komutlar

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Shopify siparişlerini otomatik almak için sonraki aşamada sunucu taraflı Shopify Admin API/OAuth entegrasyonu ve webhook işleyicileri eklenmelidir. Shopify erişim anahtarı tarayıcıya konulmamalıdır.


## Finans raporu

**Finans raporu → Raporlar** tüm mağazaların gelir ve gider akışıyla açılır. Günlük satış adetlerini görmek için **Göster → Satış adedi** seçilir. Üstteki **Mağazalar / klasörler** alanından birden fazla mağazayı aynı anda işaretleyebilir, bir klasörün tamamını seçebilir veya arama yapabilirsiniz. Seçili mağazaların grafikleri ve toplamları birlikte hesaplanır. Dönem ve gösterilecek veri yanındaki menülerden belirlenir. **Göster → Gelir ve gider akışı**, Genel bakıştaki gibi yeşil gelir ve kırmızı gider alan grafiğini seçili tüm mağazaların toplamıyla gösterir. Yeşil gelir veya kırmızı gider noktasına tıklayınca o noktayı oluşturan işlemler, mağaza adı, kategori, açıklama, tarih ve toplam tutarla bir modalda açılır. Aylık/yıllık noktalarda seçili tarih aralığına giren kayıtlar listelenir; klavyeyle Enter/Boşluk açar, Escape kapatır. Mağaza/klasör seçimi, dönem, kategori ve mağaza durumu filtreleri bu grafiğe de uygulanır; farklı para birimleri ayrı tutulur. Finans özeti, Gelir, Gider ve Kâr / zarar seçenekleri de tutar grafiğini açar. Grafik yanındaki seçimle zaman, mağaza, klasör veya finans kategorisi karşılaştırmasına geçilir.

**Filtreler** düğmesi mağaza durumu ve sipariş durumu/finans kategorisi seçeneklerini açar. Ek filtreler kapalıyken de etkin seçimler görünür; **Sıfırla** ile temizlenebilir. Ek filtreleri sıfırlamak ana mağaza seçimini değiştirmez. Ayrıntılı toplamlar **Ayrıntılı tablo** bölümündedir. Farklı para birimleri finans raporunda ayrı hesaplanır; para birimi menüsüyle aralarında geçiş yapılır.

**Satış adedi** gelir kaydı oluşmasını beklemeden siparişleri oluşturuldukları yerel takvim gününe göre sayar. Paket siparişler tek satış sayılır. Varsayılan olarak iptaller hariçtir; filtrelerden iptaller dahil tümü veya belirli bir sipariş durumu seçilebilir. Farklı para birimlerinde satış yapan mağazaların adetleri birlikte sayılır. Bir yıla kadar günlük, daha uzun aralıklarda aylık/yıllık adetler gösterilir.

Finans raporu teslim edilen siparişlerin finans kayıtlarını ve manuel gelir/giderleri kullanır; siparişler ayrıca eklenerek çift sayılmaz. Aynı ad ve türdeki kategoriler birleştirilir. Silinmiş/kategorisiz kayıtlar “Kategorisiz” altında görünür. Kategori seçilirse özet ve grafik yalnızca o kategoriyi kapsar. Uzun tarih aralıkları aylık/yıllık gruplara ayrılır.

Genel bakışta üstteki **Mağaza seç** menüsünde klasörler başlangıçta kapalıdır; klasör adına tıklayarak içindeki mağazaları açabilirsiniz.

**Finans raporu → Mağazalarım** bölümünde mağaza arayabilir, mağaza veya klasör oluşturabilirsiniz. Mağazanın **Yönet** düğmesi ad, domain, klasör ve aktif/duraklatılmış durumunu düzenler. Silme işlemi bu ekrandan ayrı onayla başlatılır. Raporlar ile Mağazalarım arasında geçiş yapmak rapor seçimlerini korur.

## Mağaza bazında ROAS ve ürün kârı

ROAS penceresinin içindeki **Mağazalar / klasörler** menüsünden seçimi değiştirebilirsiniz; seçim ana raporla ortak tutulur. Yalnızca seçili mağazaların satış gelirleri ve reklam giderleri toplam ROAS’a girer. Hiç mağaza seçilmediğinde sonuçlar temizlenir ve pencere yeniden seçim için açık kalır. Mağaza durumu filtresine uyan mağazalar seçilebilir.

Toplam kârlılık satış hacmine göre ağırlıklıdır: **9.000 satışta %10 kâr + 1.000 satışta %50 kâr = 10.000 satış, 1.400 kâr ve %14 toplam kârlılık**. Karşılaştırmada her mağazanın **Satış payı** ve kâr marjının altında **Toplama etkisi** gösterilir. Katkı puanı = mağaza kârı / seçili toplam satış × 100; katkı puanlarının toplamı genel kârlılık oranına eşittir. Satışı olmayan mağazaların reklam zararı da toplam kârdan düşülür. Eksik maliyet varsa katkı puanları ve toplam kâr marjı gösterilmez.

**Göster → ROAS kazancı** ve **ROAS ve kârlılık** penceresindeki yeşil çizgi günlük ürün kârını, kesikli mavi çizgi seçili dönemin satış ağırlıklı ortalama kârlılığını gösterir. Soldaki eksen tutarı, sağdaki eksen yüzdeyi gösterir. Uzun aralıklarda kâr, ROAS grafiğiyle aynı aylık veya yıllık dönemlerde toplanır. Parçalı ödemelerde her tahsilat kendi gününe yazılır. Ürün, kargo ve paket maliyeti seçili aralıktaki ilk tahsilat gününde bir kez düşülür.

**Finans raporu → Raporlar → ROAS ve kârlılık** seçili mağazaları ve rapor dönemini kullanan karşılaştırma penceresini açar. Her mağazanın kayıtlı satış ve reklam kategorileriyle ROAS, ürün kârı ve kâr marjı gösterilir. Üstte toplam satış geliri, reklam harcaması, ürün kârı ve toplam kârlılık oranı bulunur. **Toplam ROAS = toplam satış geliri / toplam reklam harcaması**, **toplam kâr marjı = toplam ürün kârı / toplam satış geliri × 100**; mağaza oranlarının ortalaması alınmaz. Farklı para birimleri ayrı gösterilir. Mağaza durumu filtresi uygulanır; kategori ve sipariş durumu filtreleri bu pencereyi etkilemez. Tüm zamanlar seçildiğinde finans kayıtlarının tarih aralığı kullanılır. Eksik maliyet veya kategori ayarı olan mağazalar belirtilir; bu mağazalar toplamdan çıkarılmaz ve tamamlanamayan sonuçlar çizgiyle gösterilir. Mağaza adına tıklayarak ilgili mağazayı açabilirsiniz.

**Ürünler ve stok** bölümünde her ürüne satış fiyatının yanında **alış fiyatı** girilir. Alış fiyatına kargo ve paket eklenmez. Yeni ürünlerde alış fiyatı zorunludur; eski ürünler düzenlenerek tamamlanabilir. Sıfır maliyet açıkça girilebilir, boş alış fiyatı sıfır kabul edilmez.

**Stokta bağlı para = mevcut stok adedi × güncel alış fiyatı**. Her ürün kartında kendi tutarı, üstte seçili mağazanın toplamı gösterilir. **Tüm mağazalarda stokta bağlı para** bölümünde mağaza dökümü ve para birimi bazında toplam bulunur. Satışa kapalı ürünlerin eldeki stokları da dahildir; arama ve liste filtresi mağaza toplamını değiştirmez. Siparişte stoktan düşülmüş adetler eldeki stoğa eklenmez. Stok veya alış fiyatı değişince tutarlar anında yeniden hesaplanır; ek finans kaydı oluşturulmaz. Pozitif stoğu olup alış fiyatı eksik ürün varsa hesaplanabilen tutar ayrıca gösterilir, tam toplam eksikler tamamlanınca açılır. Stoğu sıfır ürünün bağlı tutarı sıfırdır. Hesap satış fiyatını, kargo veya paket giderini içermez.

Ana sayfadaki **ROAS ve ürün kârı** düğmesi ayrı bir pencere açar. Ayarlardan her mağazanın reklam gideri kategorileri ve satış geliri kaynağı seçilir. Eski ortalama satış fiyatı / maliyet oranı ve paket kargo indirimi artık kullanılmaz.

- Gelir kaynağı varsayılan olarak **Sipariş gelirleri** kategorisidir. Yalnızca seçili dönemin seçili finans kayıtları gelir sayılır; sipariş tutarları ayrıca eklenmez.
- Her gelir, bağlı olduğu tamamlanmış siparişin ürünlerine eşlenir. **Alış maliyeti = her ürünün stoktaki güncel alış fiyatı × siparişteki adedi**. Aynı veya farklı ürünlerden oluşan paketler desteklenir. Alış fiyatı siparişe kopyalanmaz; stok ekranında fiyat değiştirildiğinde geçmiş siparişlerin hesabı da güncellenir.
- **AZN siparişlerinde sipariş başına bir kez 4 ₼ kargo + 1 ₼ paket** eklenir. Ürün sayısı kargo tutarını artırmaz veya maliyetten indirim oluşturmaz. Yeni AZN siparişlerinin kayıtlı kargo tutarı da varsayılan 4 ₼ olur. Diğer para birimlerinde siparişte kayıtlı kargo kullanılır; 4 AZN başka para birimine dönüşümsüz uygulanmaz.
- Bir siparişin seçili dönemde birden fazla gelir kaydı varsa gelirleri toplanır, ürün maliyeti, kargo ve paket bir kez sayılır. Aynı finans kaydının tekrarları gelir veya maliyeti çoğaltmaz.
- **ROAS = seçili satış geliri / seçili reklam gideri**. Reklam gideri yoksa oran gösterilmez.
- **Kâr marjı (%) = ürün kârı / seçili sipariş geliri × 100**. Alış maliyeti, kargo, paket ve seçili reklam harcaması düşüldükten sonraki kâr kullanılır. Toplam gelir üzerinden hesaplanır; sipariş yüzdelerinin ortalaması alınmaz. Gelir yoksa veya kâr hesabı eksikse yüzde gösterilmez. Büyük ROAS penceresinde, küçük ROAS kartında ve mağaza karşılaştırmasında yer alır.
- **Ürün kârı = gelir − satılan ürünlerin alış maliyeti − sipariş kargosu − paket − reklam**. Stok alımları, domain, toplu paket alımları, iptal kargoları ve diğer giderler bu bölüme eklenmez. Ayrı kargo gider kayıtları ikinci kez düşülmez.
- **Sipariş başa baş ROAS = sipariş geliri / (sipariş geliri − alış maliyeti − kargo − paket)**. Toplam başa baş ROAS da toplam gelir ve toplam katkıyla hesaplanır; sipariş oranlarının aritmetik ortalaması değildir. Katkı sıfır veya negatifse sonlu bir eşik gösterilmez.
- Ürün bağlantısı olmayan eski siparişlerde açık adet bilgisi (`2 eded`, `1ədəd yastıq`, `2` gibi) okunur. Mağazada tek ürün varsa veya tüm ürün/bedenlerin stok alış fiyatı aynıysa bu güncel fiyat kullanılır; eski kayda rastgele bir beden atanmaz ve stok değiştirilmez. Farklı alış fiyatları varsa ürün eşleştirmesi gerekir. Ürün kimliği olan fakat ürünü silinmiş kayıtlar bu otomatik eşleştirmeye alınmaz.
- Sipariş bağlantısı olmadan kaydedilmiş manuel satışlarda da açık ürün adedi ve aynı fiyat koşulu kullanılır. `2 eded` tek paket içindeki iki ürün sayılır. `2 Sifaris` gibi kayıtlar yalnızca sipariş sayısı belirttiği için ürün adedi ve gönderilen paket sayısı kullanıcı tarafından onaylanır. Ürün adedi satış tutarından tahmin edilmez.
- **Eski kayıt eşleştirmeleri** bölümünde ürün/adet ve ayrı paket sayısı kaydedilebilir. Transfer gibi satış olmayan manuel gelirler yalnızca ROAS hesabından çıkarılabilir. Bu seçimler mağazanın `profitSettings.costMappings` alanında ürün kimliği, adet ve paket sayısı veya hariç tutma tercihi olarak tutulur; alış fiyatı kopyalanmaz. Başka mağazadan satılmış eski bir ürün için aynı para birimindeki mağazanın ortak alış fiyatı açıkça seçilebilir. Bu kaynak mağazanın tüm ürünlerinin alış fiyatı aynı olmalıdır; fiyatlar farklılaşırsa maliyet yeniden eşleştirilene kadar kâr gösterilmez. Kaynak mağazanın güncel stok fiyatı kullanılır, stok adedi değişmez. Bedeni belirtilmeyen eski satışlar aynı maliyetli belirli ürünlere (`productIds`) bağlanabilir; bu kimlikler alternatif bedenleri ifade eder, her biri ayrıca satılmış sayılmaz. Yeni bir ürün eklenmesi seçili grubun hesabını değiştirmez. Seçilen ürün silinirse veya alış fiyatları farklılaşırsa maliyet tamamlanana kadar kâr gösterilmez. Sipariş bazında dökümde seçili maliyet kaynağı da gösterilir. Sipariş, ürün stokları ve finans kayıtları değiştirilmez. Kaydedilen eşleştirmeler aynı bölümden düzenlenebilir veya kaldırılabilir.
- Alış fiyatı, ürün/adet bağlantısı veya gerekli kargo bilgisi eksikse ROAS hesaplanabilir; kâr ve başa baş ROAS eksikler tamamlanana kadar gösterilmez. Eksik kayıtlar pencerede belirtilir.

Pencerede seçili tarih aralığı, ROAS, başa baş eşiği, ürün kârı ve maliyetlerin dökümü bulunur. **Sipariş bazında maliyet ve başa baş ROAS** bölümü her siparişin gelirini, ürün maliyetini, kargosunu, paket giderini ve reklam öncesi katkısını gösterir. Reklam yalnızca dönem toplamından düşülür. Sipariş kartlarında da kargo ve paket dahil maliyet ve başa baş ROAS bulunur.

Ana sayfadaki gider dağılımı kartında **Gider dağılımı / ROAS** düğmeleri bulunur. Küçük ve büyük ROAS görünümü aynı hesaplama fonksiyonunu ve ana sayfanın dönem filtresini kullanır. Tüm mağazaların karşılaştırması büyük pencerenin içindedir. Genel gelir-gider raporları kayıtlı finans işlemlerini kullanmaya devam eder; geçmiş işlem ve sipariş kayıtları yeniden yazılmaz.

## Görünüm ve temalar

**Ayarlar → Görünüm ve dil** ekranından Açık, Kum veya Gece temasını seçebilirsiniz. Açık varsayılandır. Seçim anında tüm ekranlara, grafiklere ve bildirimlere uygulanır; bu tarayıcıda hatırlanır ve açık sekmeler arasında eşitlenir. Tema tercihi mağaza ve finans kayıtlarına yazılmaz.

Arayüz renkleri `src/app/globals.css` içindeki ortak renk değişkenlerinden gelir. Tema seçenekleri `src/lib/themes.ts` dosyasında tanımlıdır.

## Dil seçimi

**Ayarlar → Görünüm ve dil → Uygulama dili** alanından Türkçe, Azərbaycanca, English veya Русский seçilebilir. Türkçe varsayılandır. Menü, sipariş/stok formları, raporlar, ROAS açıklamaları ve bildirimler anında güncellenir. Tarihler, tutarlar ve yüzdeler seçilen dilin gösterim biçimini kullanır; para birimi değişmez. Tercih bu tarayıcıda saklanır ve açık sekmeler arasında eşitlenir.

Mağaza, ürün, müşteri, klasör ve kategori adları ile kaydedilmiş açıklamalar çevrilmez. Dil seçimi finans verilerini veya hesaplamaları değiştirmez. Çeviri kataloğu `src/lib/translations.ts`, dil/biçimlendirme altyapısı `src/lib/i18n.ts`, `src/lib/language-format.ts` ve `src/components/language-provider.tsx` içindedir. Dinamik mesajlarda `{0}` gibi yer tutucular kullanılır; üç çeviride de aynı yer tutucular korunmalıdır.

## Marka logosu

Onaylanan mercan/turkuaz logo `public/brand/mithra-logo.png` dosyasında gerçek alfa şeffaflığıyla tutulur. Sol menüde ve mobil üst çubukta `BrandLogo` bileşeni kullanılır. Koyu temada yazı beyaz gösterilirken simgenin özgün renkleri korunur. Görselin güvenli boşlukları CSS ile yalnızca gösterimde kırpılır.

Görsel, yerleşik imagegen aracıyla onaylanan tasarım üzerinden hazırlandı. Düzenleme yönergesi: “Yalnızca beyaz arka planı ve harf/simge içlerindeki beyaz boşlukları kaldır; mercan/turkuaz simgeyi, mithra yazısını, şekilleri ve aralıkları koru; gerçek şeffaf alfa kullan.”

**Ayarlar → Görünüm ve dil → Liquid Glass** anahtarı saydam cam yüzeylerini açar/kapatır. Varsayılan kapalıdır; Açık, Kum ve Gece temalarıyla bağımsız çalışır. Tercih `mithra-liquid-glass` tarayıcı anahtarında saklanır, sayfa açılmadan uygulanır ve sekmeler arasında eşitlenir. Finans verilerine yazılmaz. Saydamlığı azaltma tercihi olan cihazlarda opak yüzeyler kullanılır.

### Ofis giderleri ve tarih okları

**Ofis giderleri** bölümünde ortak giderler AZN olarak eklenir ve düzenlenir. Ofis, mağaza listesine veya klasörlere eklenmez. İşlemler ve kategoriler `office:AZN` kimliğiyle mevcut koleksiyonlarda saklanır. **Finans raporu → Mağazalar / klasörler → Ofis giderlerini dahil et** seçeneği, ortak giderlerin tamamını seçilen mağazaların AZN toplamına bir kez ekler. Tüm mağazalar ve tüm durumlar seçiliyken kutu varsayılan olarak açıktır. Seçim daraltıldığında varsayılan olarak kapanır. Elle yapılan seçim raporda gezinirken korunur, mağaza seçimi temizlendiğinde varsayılana döner. Ofis giderleri mağaza ve klasör dökümlerinde ayrı satırda görünür. Mağazaların kendi sonuçları, ROAS, ürün kârı ve satış adedi değişmez.

Genel bakış, ofis, mağaza raporları, ROAS pencereleri, siparişler ve kategori detaylarında oklar bir takvim dönemi ilerler veya geri gider. Hafta pazartesi başlar. Geçmiş dönemler tam, güncel dönem bugüne kadar gösterilir. Tarihin yanındaki Bugün, Bu hafta, Bu ay veya Bu yıl düğmesi güncel döneme döner. Özel aralık ve tüm zamanlar seçimleri sabit kalır.
