# Mithra V2 · Geliştirme ve devir rehberi

**Dal** `develop/mithra-v2` · **Durum** Geliştirme pilotu · **Son kontrol** 14 Aralık 2026

Mithra tek satış destek hattını paylaşan BelviaMed, Sibotes, DeCobra ve Velora mağazalarının siparişlerini yönetir. Hedef, Shopify siparişinden teslimata kadar süreci mevcut finans menüsünü koruyarak Mithra'dan izlemektir. Günde toplam 10–20 sipariş bekleniyor.

**Gerçek müşterilere otomatik WhatsApp mesajı gönderilmiyor.** Satış hattından gelen iki deneme mesajı WhatsApp Web'de görüldü. Mithra sunucusuna bu mesajlar için bildirim ulaşmadı. Dört Shopify mağazasının canlı bağlantıları henüz yapılmadı.

[İş akışı, kalan işler ve kabul testleri](PLAN.md) · [Teknik kurulum](MITHRA-V2.md) · [Mevcut finans işlevleri](docs/FINANS.md) · [Pilot bağlantı ekranı](https://mithra-operasyon-v2.vercel.app/?view=connections)

## Devralan geliştirici nereden başlamalı?

1. Bu dalı ayrı dizine indirin. Aşağıdaki yerel denemeyi anahtar kullanmadan çalıştırın.
2. [PLAN.md](PLAN.md) içindeki beş durumu ve örnek siparişi takip edin. Şu anki ekranların farklı davrandığı noktalar tabloda belirtiliyor.
3. İlk teknik araştırma, WhatsApp Business içindeki kişi **Ad** ve **Soyad** alanlarının desteklenen bir yöntemle yazılabildiğini göstermektir. Bununla birlikte gerçek hattın Cloud API bağlantısını planlayın. İkisi ayrı kabul testleridir.

| Ortam | Veri ve erişim |
|---|---|
| [Mevcut finans uygulaması](https://mithramanagment.vercel.app/) · `main` | Mevcut Firestore kayıtlarını kullanır. V2 ile otomatik veri eşitlemesi yoktur. |
| [Vercel pilotu](https://mithra-operasyon-v2.vercel.app/) | Ayrı proje, tek yönetici, özel Vercel Blob içinde şifreli veri. Entegrasyonlar burada yönetilir. Pilot işlemleri gerçek pilot verisini değiştirir. |
| [Yerel önizleme](http://127.0.0.1:3184) | Firestore ve Auth emülatörleri, sahte müşteri ve siparişler, yönetici ve çalışan rolleri. Gerçek gönderim yok. |

Bu dalın başlangıcı `main` üzerindeki `3eaf0d7` kaydıdır. V2 geçmişi `65f27bb` ile operasyon önizlemesini, `f7297de` ile pilot ve bağlantıları, `14379c8` ile imzalı mesaj göstergesini içerir. Ana dala birleştirme ve canlıya geçiş ayrıca planlanmalıdır.

## Hedef akış

Shopify'da yeni sipariş → **Wait** → mağazanın üslubuyla WhatsApp'tan konum isteme ve soruları yanıtlama → geçerli konumla **Konum** → adminin kurye kaydıyla **Karqo** → adminin kararıyla **Delivered** veya **Canceled**.

Örnek müşteri *Aysel Əliyeva* için Ad önce `Wait`, konum geldiğinde `Konum` olur. Soyad her adımda `Aysel Əliyeva` kalır. Bu düzen WhatsApp'taki işletme kişi kaydı ve Mithra'daki gösterim için isteniyor. Shopify'daki asıl isim, fatura ve teslimat kayıtları korunur. Kurye sistemine bilgiyi admin elle girer. Ayrıntılar ve eşzamanlı sipariş istisnası [planda](PLAN.md).

## Bugün ne çalışıyor?

| Bölüm | Hazır olan | Tamamlanacak |
|---|---|---|
| Mithra | Finans menüsü, sipariş akışı, müşteriler, mesajlar, inceleme, mağaza ayarları ve entegrasyon ekranı | Üretim yetkileri, beş durumun tek biçimde gösterimi ve mevcut finansla kontrollü geçiş |
| Shopify | Dört mağaza için imza ve alan adı denetimi, oluşturma ve iptal işleyicileri, SKU ve stok kontrolü, yinelenen siparişi önleme | Gerçek mağaza ayarları, webhook abonelikleri, ürün eşleştirme ve canlı doğrulama |
| Müşteri | Telefon eşleme, dahili müşteri ve sipariş kodları, birden çok açık siparişte inceleme | WhatsApp kişi kaydı oluşturma, ad alanı güncelleme ve eşitleme hatalarını yönetme |
| WhatsApp | Meta adres doğrulaması, örnek bildirim, işletme hesabı aboneliği ve imzalı mesaj kabulü. Eşleşen konumun işlenmesi yerelde sınandı | Gerçek hattın Cloud API kurulumu, giden mesaj yetkisi, ilk şablon, gönderim ve teslim raporları |
| Yapay zekâ | OpenAI bağlantı testi, mağaza başına üslup, örnekler, SSS ve günlük bütçe. Otomatik taslaklar bugün kural tabanlı | İzinli sohbet örneklerinin hazırlanması, gerçek müşteri yanıtlarını modele bağlama, güvenli gönderim ve operatöre devir |
| Kurye ve finans | Elle kurye işareti, teslim ve iptal işlemleri, stok ve finans kuralları | Kurye adımından itibaren yalnız admin yetkisi ve WhatsApp kişi adıyla tutarlılık |

## Yerelde ilk çalıştırma

Node.js 22 LTS veya uyumlu sürüm, npm, Java ve Firebase CLI gerekir. Denenen araçlar Node 23.11, npm 11.6, Java 17 ve Firebase CLI 14.1.0. Mevcut bir kopyada çalışıyorsanız değişiklikleri korumak için aşağıdaki ayrı dizini kullanın.

```bash
git clone --branch develop/mithra-v2 https://github.com/Azerishiqproject/magza-takip.git mithra-v2
cd mithra-v2
npm ci
# Firebase CLI kurulu değilse bir kez çalıştırın
npm install -g firebase-tools@14.1.0
npm run preview:db
```

İlk terminal açık kalsın. İkinci terminalde aynı proje dizininde çalıştırın.

```bash
npm run preview:seed
npm run preview:web
```

[Önizlemeyi açın](http://127.0.0.1:3184) ve yönetici olarak girin. **Sipariş akışı → Test siparişi** ekranında yeni bir sipariş numarası ve `BEL-01` kullanın. Aynı siparişi tekrar deneyin. Stok yalnız bir kez düşmeli. Tek açık siparişte konum denemesini yapın ve **Kuryeye girdim** adımına geçin. Örnek müşterilerle ayrıntılı senaryo [teknik rehberde](MITHRA-V2.md).

Yerelde `VERCEL` ve `MITHRA_CLOUD` tanımlamayın. Ana uygulamanın `.env.local` dosyasını kopyalamayın. `preview:db` Firestore için 8184 ve Auth için 9194 portunu kullanır. Testler için gerçek API anahtarı gerekmez.

## Kontrol komutları

Üçüncü terminalde, emülatör ve önizleme açıkken çalıştırın.

```bash
npm test
npm run test:pilot
npm run test:ops
node scripts/preview-check.mjs
npm run typecheck
npm run lint
npm run build
```

14 Aralık 2026 kontrolünde 155 finans, 3 pilot ve 7 operasyon testi geçti. Yerel oturum ve yetki kontrolü, tip denetimi, lint ve derleme başarılıydı. Bu sonuçlar canlı WhatsApp ve Shopify teslimatını doğrulamaz.

## Kod haritası

| İş | Başlangıç noktası |
|---|---|
| Ortam seçimi ve menü | [page.tsx](src/app/page.tsx), [portal.tsx](src/operations/portal.tsx), [sidebar.tsx](src/components/sidebar.tsx) |
| Operasyon ekranları ve durum etiketleri | [workspace.tsx](src/operations/workspace.tsx), [model.ts](src/operations/model.ts), [admin.tsx](src/operations/admin.tsx) |
| Yönetici işlemleri ve yetkiler | [operations API](src/app/api/operations/route.ts), [firestore.rules](firestore.rules) |
| Bağlantı ayarları | [connections.tsx](src/operations/connections.tsx), [connections API](src/app/api/connections/route.ts) |
| Shopify ve sipariş | [webhook](src/app/api/shopify/%5Bbrand%5D/route.ts), [ayrıştırma](src/operations/server/shopify.ts), [sipariş, stok ve finans](src/operations/server/orders.ts) |
| WhatsApp ve AI | [webhook](src/app/api/whatsapp/route.ts), [eşleştirme](src/operations/server/conversation.ts), [bütçe](src/operations/server/assistant.ts), [servis istemcileri](src/operations/server/providers.ts) |
| Pilot verisi ve oturum | [vault.ts](src/operations/server/vault.ts), [pilot-db.ts](src/operations/server/pilot-db.ts), [session.ts](src/operations/server/session.ts) |

## Devir sınırları

- Kod ve belgeler bu dalda. Müşteri yedekleri, giriş kodları, API anahtarları ve gerçek mesaj dökümleri Git dışında tutulur. Yetkileri proje sahibi kendi hesaplarından verir.
- Ana sistemin altı uygulama koleksiyonunun yerel dışa aktarımı ve pilotun şifreli kopyası alındı. Pilotun geri yüklenmesi orijinal `MITHRA_MASTER` gerektirir. Geri yükleme tatbikatı bekliyor. Bu kopyalar WhatsApp sohbet yedeği içermez.
- Eski sohbetler WhatsApp Business'a geçişten sonra telefonda görünmüyor. İşletme sahibiyle yedek durumunu doğrulamadan numarayı silmeyin, yeniden kaydetmeyin ve mevcut oturumu koparmayın.
