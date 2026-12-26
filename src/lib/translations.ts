// Turkish source messages map to Azerbaijani, English and Russian.
export const TRANSLATIONS: Record<string, readonly [string, string, string]> = {
  "Sayfalar": ["Səhifələr", "Pages", "Страницы"],
  "Önceki": ["Əvvəlki", "Previous", "Назад"],
  "Sonraki": ["Növbəti", "Next", "Далее"],
  "Sayfa {0}": ["Səhifə {0}", "Page {0}", "Страница {0}"],
  "Kayıtlar yükleniyor…": ["Qeydlər yüklənir…", "Loading records…", "Загрузка записей…"],
  "Veriler doğrulanamadı. Bağlantıyı veya Firebase kotasını kontrol edin.": ["Məlumatlar təsdiqlənmədi. Bağlantını və ya Firebase kvotasını yoxlayın.", "Could not verify data. Check your connection or Firebase quota.", "Не удалось проверить данные. Проверьте соединение или квоту Firebase."],
  "Tekrar dene": ["Yenidən cəhd et", "Retry", "Повторить"],
  "Ofis giderlerini dahil et": ["Ofis xərclərini daxil et", "Include office expenses", "Учитывать офисные расходы"],
  "Ofis giderleri hariç.": ["Ofis xərcləri daxil deyil.", "Office expenses excluded.", "Офисные расходы не учтены."],
  "Bu seçimde ofis gideri yok.": ["Bu seçimdə ofis xərci yoxdur.", "No office expenses match this selection.", "По этому выбору офисных расходов нет."],
  "Ofis giderleri": ["Ofis xərcləri", "Office expenses", "Офисные расходы"],
  "Ofis gideri ekle": ["Ofis xərci əlavə et", "Add office expense", "Добавить офисный расход"],
  "Örn. İnternet faturası": ["Məs. İnternet ödənişi", "e.g. Internet bill", "Например, оплата интернета"],
  "Ofis giderleri tüm mağazaların genel toplamından düşülür. Tek tek mağazaların kârını etkilemez.": ["Ofis xərcləri bütün mağazaların ümumi nəticəsindən çıxılır. Ayrı-ayrı mağazaların mənfəətinə təsir etmir.", "Office expenses reduce the combined profit of all stores. They do not affect individual store profits.", "Офисные расходы вычитаются из общей прибыли всех магазинов. Они не влияют на прибыль отдельных магазинов."],
  "Toplam gidere {0} ofis gideri dahildir.": ["Ümumi xərcə {0} ofis xərci daxildir.", "Total expenses include {0} in office costs.", "Общие расходы включают офисные расходы на сумму {0}."],
  "Önceki gün": ["Əvvəlki gün", "Previous day", "Предыдущий день"],
  "Sonraki gün": ["Növbəti gün", "Next day", "Следующий день"],
  "Önceki hafta": ["Əvvəlki həftə", "Previous week", "Предыдущая неделя"],
  "Sonraki hafta": ["Növbəti həftə", "Next week", "Следующая неделя"],
  "Önceki ay": ["Əvvəlki ay", "Previous month", "Предыдущий месяц"],
  "Sonraki ay": ["Növbəti ay", "Next month", "Следующий месяц"],
  "Önceki yıl": ["Əvvəlki il", "Previous year", "Предыдущий год"],
  "Sonraki yıl": ["Növbəti il", "Next year", "Следующий год"],
  "İthalat maliyeti": ["İdxal xərci", "Import cost", "Стоимость импорта"],
  "Çin": ["Çin", "China", "Китай"],
  "Azerbaycan": ["Azərbaycan", "Azerbaijan", "Азербайджан"],
  "Sipariş bilgileri": ["Sifariş məlumatları", "Order details", "Данные заказа"],
  "Ürün birim fiyatı": ["Məhsulun vahid qiyməti", "Unit price", "Цена за единицу"],
  "Ürün adedi": ["Məhsul sayı", "Quantity", "Количество"],
  "Toplam taşıma ücreti": ["Ümumi daşınma haqqı", "Total shipping cost", "Стоимость доставки"],
  "Adedi azalt": ["Sayı azalt", "Decrease quantity", "Уменьшить количество"],
  "Adedi artır": ["Sayı artır", "Increase quantity", "Увеличить количество"],
  "Geçerli bir tutar girin.": ["Düzgün məbləğ daxil edin.", "Enter a valid amount.", "Введите корректную сумму."],
  "1 ile 99.999.999 arasında tam sayı girin.": ["1 ilə 99 999 999 arasında tam ədəd daxil edin.", "Enter a whole number between 1 and 99,999,999.", "Введите целое число от 1 до 99 999 999."],
  "Toplam tutar hesaplama sınırını aşıyor.": ["Ümumi məbləğ hesablama həddini aşır.", "The total exceeds the calculation limit.", "Сумма превышает предел расчёта."],
  "Ürün bedeli": ["Məhsulların dəyəri", "Product cost", "Стоимость товаров"],
  "Taşıma": ["Daşınma", "Shipping", "Доставка"],
  "Gümrük": ["Gömrük rüsumu", "Customs duty", "Таможенная пошлина"],
  "Sabit masraflar": ["Sabit xərclər", "Fixed costs", "Фиксированные расходы"],
  "Deklarasyon": ["Bəyannamə", "Declaration", "Декларация"],
  "Çin’den çıkarma": ["Çindən ixrac", "Export from China", "Вывоз из Китая"],
  "Belgeler": ["Sənədlər", "Documents", "Документы"],
  "Gümrükten çıkarma": ["Gömrük rəsmiləşdirilməsi", "Customs clearance", "Таможенное оформление"],
  "Toplam maliyet": ["Ümumi maya dəyəri", "Total cost", "Общая стоимость"],
  "Adet başına maliyet": ["Bir ədədin maya dəyəri", "Cost per unit", "Стоимость за единицу"],
  "Kopyala": ["Kopyala", "Copy", "Копировать"],
  "Kopyalandı": ["Kopyalandı", "Copied", "Скопировано"],
  "Döviz kuru": ["Valyuta məzənnəsi", "Exchange rate", "Курс валют"],
  "Sıfırdan büyük bir kur girin.": ["Sıfırdan böyük məzənnə daxil edin.", "Enter a rate greater than zero.", "Введите курс больше нуля."],
  "Uygula": ["Tətbiq et", "Apply", "Применить"],
  "Maliyet dağılımı": ["Xərclərin bölgüsü", "Cost breakdown", "Структура затрат"],
  "Gümrük, ürün bedeli ile taşıma ücretinin toplamının %40’ıdır.": ["Gömrük rüsumu məhsulların dəyəri və daşınma haqqının cəminin 40%-ni təşkil edir.", "Customs duty is 40% of the combined product and shipping costs.", "Пошлина составляет 40% от суммы стоимости товаров и доставки."],
  "Kartlarda ve menülerde saydam cam, yumuşak bulanıklık ve ışık yansımaları. Tüm temalarla kullanılabilir.": ["Kartlarda və menyularda şəffaf şüşə, yumşaq bulanıqlıq və işıq əksləri. Bütün temalarla istifadə oluna bilər.", "Translucent glass, soft blur and light reflections on cards and menus. Works with every theme.", "Полупрозрачное стекло, мягкое размытие и блики на карточках и в меню. Совместимо со всеми темами."],
  "Etkin": ["Aktiv", "Enabled", "Включено"],
  "Devre dışı": ["Qeyri-aktiv", "Disabled", "Выключено"],
  "Görünüm ve dil": [
    "Görünüş və dil",
    "Appearance & language",
    "Оформление и язык"
  ],
  "Uygulama dili": [
    "Tətbiqin dili",
    "App language",
    "Язык приложения"
  ],
  "Dil seçin": [
    "Dil seçin",
    "Select language",
    "Выберите язык"
  ],
  "Menüler, formlar ve raporlar seçtiğiniz dilde gösterilir.": [
    "Menyular, formalar və hesabatlar seçdiyiniz dildə göstərilir.",
    "Menus, forms and reports use your selected language.",
    "Меню, формы и отчёты отображаются на выбранном языке."
  ],
  "Genel bakış": [
    "Ümumi baxış",
    "Overview",
    "Обзор"
  ],
  "Sosyal medya": [
    "Sosial media",
    "Social media",
    "Соцсети"
  ],
  "Ürünler ve stok": [
    "Məhsullar və stok",
    "Products & inventory",
    "Товары и остатки"
  ],
  "Siparişler": [
    "Sifarişlər",
    "Orders",
    "Заказы"
  ],
  "İşlemler": [
    "Əməliyyatlar",
    "Transactions",
    "Операции"
  ],
  "Kategoriler": [
    "Kateqoriyalar",
    "Categories",
    "Категории"
  ],
  "Mağazalar": [
    "Mağazalar",
    "Stores",
    "Магазины"
  ],
  "Ayarlar": [
    "Ayarlar",
    "Settings",
    "Настройки"
  ],
  "Yönetim": [
    "İdarəetmə",
    "Management",
    "Управление"
  ],
  "Yönetici hesap": [
    "İdarəçi hesabı",
    "Administrator",
    "Администратор"
  ],
  "Mithra Finans": [
    "Mithra Maliyyə",
    "Mithra Finance",
    "Mithra Финансы"
  ],
  "Raporlama": [
    "Hesabatlar",
    "Reporting",
    "Отчётность"
  ],
  "Finans raporu": [
    "Maliyyə hesabatı",
    "Financial report",
    "Финансовый отчёт"
  ],
  "Görünüm": [
    "Görünüş",
    "Appearance",
    "Оформление"
  ],
  "Görünüm ayarları": [
    "Görünüş ayarları",
    "Appearance settings",
    "Настройки оформления"
  ],
  "Çalışma alanınızı size uygun hale getirin.": [
    "İş sahənizi özünüzə uyğunlaşdırın.",
    "Make your workspace your own.",
    "Настройте рабочее пространство под себя."
  ],
  "Tema": [
    "Tema",
    "Theme",
    "Тема"
  ],
  "Tema seçin": [
    "Tema seçin",
    "Choose a theme",
    "Выберите тему"
  ],
  "Açık": [
    "Açıq",
    "Light",
    "Светлая"
  ],
  "Kum": [
    "Qum",
    "Sand",
    "Песочная"
  ],
  "Gece": [
    "Gecə",
    "Night",
    "Ночная"
  ],
  "Beyaz yüzeyler, net çizgiler. Günlük çalışma için sade bir görünüm.": [
    "Ağ səthlər, aydın xətlər. Gündəlik iş üçün sadə görünüş.",
    "White surfaces and clear lines for everyday work.",
    "Белые поверхности и чёткие линии для повседневной работы."
  ],
  "Krem zemin ve sıcak tonlar. Daha yumuşak bir çalışma alanı.": [
    "Krem fon və isti tonlar. Daha yumşaq iş sahəsi.",
    "A cream background and warm tones for a softer workspace.",
    "Кремовый фон и тёплые оттенки для уютного рабочего пространства."
  ],
  "Grafit yüzeyler ve dengeli renkler. Düşük ışıkta rahat kullanım.": [
    "Qrafit səthlər və tarazlı rənglər. Az işıqda rahat istifadə.",
    "Graphite surfaces and balanced colors for low-light comfort.",
    "Графитовые поверхности и спокойные цвета для работы при слабом освещении."
  ],
  "Seçiminiz hemen uygulanır ve bu tarayıcıda hatırlanır.": [
    "Seçiminiz dərhal tətbiq olunur və bu brauzerdə yadda saxlanılır.",
    "Your choice applies immediately and is saved in this browser.",
    "Выбор применяется сразу и сохраняется в этом браузере."
  ],
  "Seçili": [
    "Seçilib",
    "Selected",
    "Выбрано"
  ],
  "Menüyü aç": [
    "Menyunu aç",
    "Open menu",
    "Открыть меню"
  ],
  "Menüyü kapat": [
    "Menyunu bağla",
    "Close menu",
    "Закрыть меню"
  ],
  "Mağaza seç": [
    "Mağaza seç",
    "Select store",
    "Выбрать магазин"
  ],
  "Mağaza seçin": [
    "Mağaza seçin",
    "Choose a store",
    "Выберите магазин"
  ],
  "Yeni mağaza oluşturun": [
    "Yeni mağaza yaradın",
    "Create a new store",
    "Создайте новый магазин"
  ],
  "Klasörsüz": [
    "Qovluqsuz",
    "Unfiled",
    "Без папки"
  ],
  "Klasörsüz mağazalar": [
    "Qovluqsuz mağazalar",
    "Unfiled stores",
    "Магазины без папки"
  ],
  "Klasör boş": [
    "Qovluq boşdur",
    "Empty folder",
    "Папка пуста"
  ],
  "Mağaza menüsünü kapat": [
    "Mağaza menyusunu bağla",
    "Close store menu",
    "Закрыть список магазинов"
  ],
  "Mağazaları ve klasörleri yönet": [
    "Mağazaları və qovluqları idarə et",
    "Manage stores and folders",
    "Управление магазинами и папками"
  ],
  "Yeni mağaza": [
    "Yeni mağaza",
    "New store",
    "Новый магазин"
  ],
  "DEMO VERİSİ": [
    "DEMO MƏLUMATLARI",
    "DEMO DATA",
    "ДЕМО-ДАННЫЕ"
  ],
  "Finansal durum güncel": [
    "Maliyyə məlumatları aktualdır",
    "Financial data is up to date",
    "Финансовые данные актуальны"
  ],
  "Merhaba, Mithra ekibi": [
    "Salam, Mithra komandası",
    "Hello, Mithra team",
    "Здравствуйте, команда Mithra"
  ],
  "mağazasının performans özeti.": [
    "mağazasının fəaliyyət xülasəsi.",
    "store performance summary.",
    "— сводка показателей магазина."
  ],
  "Bugün": [
    "Bu gün",
    "Today",
    "Сегодня"
  ],
  "Hafta": [
    "Həftə",
    "Week",
    "Неделя"
  ],
  "Ay": [
    "Ay",
    "Month",
    "Месяц"
  ],
  "Yıl": [
    "İl",
    "Year",
    "Год"
  ],
  "Özel": [
    "Xüsusi",
    "Custom",
    "Свой период"
  ],
  "Başlangıç": [
    "Başlanğıc",
    "Start",
    "Начало"
  ],
  "Bitiş": [
    "Son",
    "End",
    "Конец"
  ],
  "Dönem": [
    "Dövr",
    "Period",
    "Период"
  ],
  "Bu ay": [
    "Bu ay",
    "This month",
    "Этот месяц"
  ],
  "Bu hafta": [
    "Bu həftə",
    "This week",
    "Эта неделя"
  ],
  "Bu yıl": [
    "Bu il",
    "This year",
    "Этот год"
  ],
  "Tüm zamanlar": [
    "Bütün dövrlər",
    "All time",
    "Всё время"
  ],
  "Özel tarih aralığı": [
    "Xüsusi tarix aralığı",
    "Custom date range",
    "Произвольный период"
  ],
  "Tüm tarihler": [
    "Bütün tarixlər",
    "All dates",
    "Все даты"
  ],
  "Gelir": [
    "Gəlir",
    "Income",
    "Доход"
  ],
  "Gider": [
    "Xərc",
    "Expense",
    "Расход"
  ],
  "Gelir ekle": [
    "Gəlir əlavə et",
    "Add income",
    "Добавить доход"
  ],
  "Gider ekle": [
    "Xərc əlavə et",
    "Add expense",
    "Добавить расход"
  ],
  "Gelir-gider farkı": [
    "Gəlir-xərc fərqi",
    "Income minus expenses",
    "Доходы минус расходы"
  ],
  "Toplam gelir": [
    "Ümumi gəlir",
    "Total income",
    "Общий доход"
  ],
  "Toplam gider": [
    "Ümumi xərc",
    "Total expenses",
    "Общие расходы"
  ],
  "Kayıt marjı": [
    "Qeydlər üzrə marja",
    "Recorded margin",
    "Маржа по операциям"
  ],
  "Gelire göre net marj": [
    "Gəlirə görə xalis marja",
    "Net margin on income",
    "Чистая маржа от дохода"
  ],
  "Kaydedilmiş tüm gelirler − giderler": [
    "Qeydə alınmış bütün gəlirlər − xərclər",
    "All recorded income minus expenses",
    "Все учтённые доходы минус расходы"
  ],
  "Gelir ve gider akışı": [
    "Gəlir və xərc axını",
    "Income and expense flow",
    "Динамика доходов и расходов"
  ],
  "Günün üzerine gelin, gelir veya gider noktasına tıklayın": [
    "Günün üzərinə gəlin, gəlir və ya xərc nöqtəsinə klikləyin",
    "Hover over a date, then click an income or expense point",
    "Наведите на дату и нажмите на точку дохода или расхода"
  ],
  "Dışa aktar": [
    "İxrac et",
    "Export",
    "Экспорт"
  ],
  "Detay için renkli noktaya tıklayın": [
    "Təfərrüat üçün rəngli nöqtəyə klikləyin",
    "Click a colored point for details",
    "Нажмите на цветную точку для подробностей"
  ],
  "Detaylar için yeşil gelir veya kırmızı gider noktasına tıklayın.": [
    "Təfərrüat üçün yaşıl gəlir və ya qırmızı xərc nöqtəsinə klikləyin.",
    "Click a green income or red expense point for details.",
    "Нажмите на зелёную точку дохода или красную точку расхода для подробностей."
  ],
  "Gelir detayları": [
    "Gəlir təfərrüatları",
    "Income details",
    "Детали доходов"
  ],
  "Gider detayları": [
    "Xərc təfərrüatları",
    "Expense details",
    "Детали расходов"
  ],
  "Günlük toplam": [
    "Günlük cəm",
    "Daily total",
    "Итого за день"
  ],
  "Detay panelini kapat": [
    "Təfərrüat panelini bağla",
    "Close details",
    "Закрыть панель деталей"
  ],
  "Gider dağılımı": [
    "Xərclərin bölgüsü",
    "Expense breakdown",
    "Структура расходов"
  ],
  "Gider dağılımı görünümü": [
    "Xərclərin bölgüsü görünüşü",
    "Expense breakdown view",
    "Вид структуры расходов"
  ],
  "Gider dağılımı ve ROAS özeti": [
    "Xərclərin bölgüsü və ROAS xülasəsi",
    "Expense breakdown and ROAS summary",
    "Структура расходов и сводка ROAS"
  ],
  "Özet kartı görünümü": [
    "Xülasə kartının görünüşü",
    "Summary card view",
    "Вид карточки сводки"
  ],
  "Seçili dönemin giderleri": [
    "Seçilmiş dövrün xərcləri",
    "Expenses for selected period",
    "Расходы за выбранный период"
  ],
  "Son hareketler": [
    "Son əməliyyatlar",
    "Recent activity",
    "Последние операции"
  ],
  "Seçili dönemin en güncel kayıtları": [
    "Seçilmiş dövrün ən son qeydləri",
    "Latest records for the selected period",
    "Последние записи за выбранный период"
  ],
  "Tümünü gör": [
    "Hamısına bax",
    "View all",
    "Показать все"
  ],
  "Daha az göster": [
    "Daha az göstər",
    "Show less",
    "Свернуть"
  ],
  "Tüm kategoriler": [
    "Bütün kateqoriyalar",
    "All categories",
    "Все категории"
  ],
  "İşlem": [
    "Əməliyyat",
    "Transaction",
    "Операция"
  ],
  "İşlem / açıklama": [
    "Əməliyyat / açıqlama",
    "Transaction / description",
    "Операция / описание"
  ],
  "Kategori": [
    "Kateqoriya",
    "Category",
    "Категория"
  ],
  "Tarih": [
    "Tarix",
    "Date",
    "Дата"
  ],
  "Tutar": [
    "Məbləğ",
    "Amount",
    "Сумма"
  ],
  "Düzenle": [
    "Redaktə et",
    "Edit",
    "Изменить"
  ],
  "Kapat": [
    "Bağla",
    "Close",
    "Закрыть"
  ],
  "Vazgeç": [
    "Ləğv et",
    "Cancel",
    "Отмена"
  ],
  "Tamam": [
    "Tamam",
    "Done",
    "Готово"
  ],
  "Kaydet": [
    "Yadda saxla",
    "Save",
    "Сохранить"
  ],
  "Kaydet ve hesapla": [
    "Yadda saxla və hesabla",
    "Save and calculate",
    "Сохранить и рассчитать"
  ],
  "Değişiklikleri kaydet": [
    "Dəyişiklikləri yadda saxla",
    "Save changes",
    "Сохранить изменения"
  ],
  "Sil": [
    "Sil",
    "Delete",
    "Удалить"
  ],
  "Yönet": [
    "İdarə et",
    "Manage",
    "Управление"
  ],
  "Yeni işlem": [
    "Yeni əməliyyat",
    "New transaction",
    "Новая операция"
  ],
  "Yeni finansal kayıt": [
    "Yeni maliyyə qeydi",
    "New financial record",
    "Новая финансовая запись"
  ],
  "İşlemi düzenle": [
    "Əməliyyatı redaktə et",
    "Edit transaction",
    "Изменить операцию"
  ],
  "İşlem adı": [
    "Əməliyyatın adı",
    "Transaction name",
    "Название операции"
  ],
  "Not (isteğe bağlı)": [
    "Qeyd (istəyə bağlı)",
    "Note (optional)",
    "Примечание (необязательно)"
  ],
  "Manuel kayıt": [
    "Əl ilə daxil edilib",
    "Manual entry",
    "Ручная запись"
  ],
  "Manuel gelir": [
    "Əl ilə daxil edilmiş gəlir",
    "Manual income",
    "Доход вручную"
  ],
  "Manuel satış": [
    "Əl ilə daxil edilmiş satış",
    "Manual sale",
    "Продажа вручную"
  ],
  "Kategorisiz": [
    "Kateqoriyasız",
    "Uncategorized",
    "Без категории"
  ],
  "İşlem ara...": [
    "Əməliyyat axtar...",
    "Search transactions...",
    "Поиск операций..."
  ],
  "İşlem veya not ara...": [
    "Əməliyyat və ya qeyd axtar...",
    "Search transactions or notes...",
    "Поиск операций или примечаний..."
  ],
  "Tüm işlemler": [
    "Bütün əməliyyatlar",
    "All transactions",
    "Все операции"
  ],
  "Gelir kategorisi": [
    "Gəlir kateqoriyası",
    "Income category",
    "Категория дохода"
  ],
  "Gider kategorisi": [
    "Xərc kateqoriyası",
    "Expense category",
    "Категория расхода"
  ],
  "Gelir kategorileri": [
    "Gəlir kateqoriyaları",
    "Income categories",
    "Категории доходов"
  ],
  "Gider kategorileri": [
    "Xərc kateqoriyaları",
    "Expense categories",
    "Категории расходов"
  ],
  "Yeni kategori": [
    "Yeni kateqoriya",
    "New category",
    "Новая категория"
  ],
  "Kategori oluştur": [
    "Kateqoriya yarat",
    "Create category",
    "Создать категорию"
  ],
  "Kategoriyi oluştur": [
    "Kateqoriyanı yarat",
    "Create category",
    "Создать категорию"
  ],
  "Kategoriyi düzenle": [
    "Kateqoriyanı redaktə et",
    "Edit category",
    "Изменить категорию"
  ],
  "Kategori adı": [
    "Kateqoriyanın adı",
    "Category name",
    "Название категории"
  ],
  "Kategori tipi": [
    "Kateqoriyanın növü",
    "Category type",
    "Тип категории"
  ],
  "Renk": [
    "Rəng",
    "Color",
    "Цвет"
  ],
  "Bu kategoriye bağlı işlemler": [
    "Bu kateqoriyaya aid əməliyyatlar",
    "Transactions in this category",
    "Операции этой категории"
  ],
  "Kategori detayını kapat": [
    "Kateqoriya təfərrüatını bağla",
    "Close category details",
    "Закрыть детали категории"
  ],
  "Filtrelenmiş toplam": [
    "Filtrlənmiş cəm",
    "Filtered total",
    "Итого по фильтру"
  ],
  "Filtreler": [
    "Filtrlər",
    "Filters",
    "Фильтры"
  ],
  "Ek filtreler": [
    "Əlavə filtrlər",
    "Additional filters",
    "Дополнительные фильтры"
  ],
  "Sıfırla": [
    "Sıfırla",
    "Reset",
    "Сбросить"
  ],
  "Etkin rapor filtreleri": [
    "Aktiv hesabat filtrləri",
    "Active report filters",
    "Активные фильтры отчёта"
  ],
  "Yeni ürün": [
    "Yeni məhsul",
    "New product",
    "Новый товар"
  ],
  "Ürün": [
    "Məhsul",
    "Product",
    "Товар"
  ],
  "Ürün adı": [
    "Məhsulun adı",
    "Product name",
    "Название товара"
  ],
  "Ürün kodu (isteğe bağlı)": [
    "Məhsul kodu (istəyə bağlı)",
    "SKU (optional)",
    "Артикул (необязательно)"
  ],
  "Ürün kodu yok": [
    "Məhsul kodu yoxdur",
    "No SKU",
    "Нет артикула"
  ],
  "Satış fiyatı": [
    "Satış qiyməti",
    "Selling price",
    "Цена продажи"
  ],
  "Alış fiyatı": [
    "Alış qiyməti",
    "Purchase price",
    "Закупочная цена"
  ],
  "Alış maliyeti": [
    "Alış maya dəyəri",
    "Purchase cost",
    "Закупочная стоимость"
  ],
  "Ürün alış maliyeti": [
    "Məhsulun alış maya dəyəri",
    "Product purchase cost",
    "Закупочная стоимость товара"
  ],
  "Kalan stok": [
    "Qalan stok",
    "Remaining stock",
    "Остаток"
  ],
  "Toplam stok": [
    "Ümumi stok",
    "Total stock",
    "Общий остаток"
  ],
  "Ürün çeşidi": [
    "Məhsul çeşidi",
    "Product types",
    "Виды товаров"
  ],
  "Stoku tükenen": [
    "Stoku bitən",
    "Out of stock",
    "Нет в наличии"
  ],
  "Stoku tükenenler": [
    "Stoku bitənlər",
    "Out-of-stock products",
    "Товары не в наличии"
  ],
  "Stok filtresi": [
    "Stok filtri",
    "Stock filter",
    "Фильтр остатков"
  ],
  "Tüm ürünler": [
    "Bütün məhsullar",
    "All products",
    "Все товары"
  ],
  "Satışa açık": [
    "Satışa açıq",
    "Available for sale",
    "Доступен для продажи"
  ],
  "Satışa kapalı": [
    "Satışa bağlı",
    "Unavailable for sale",
    "Недоступен для продажи"
  ],
  "Yeni siparişler için satışa açık": [
    "Yeni sifarişlər üçün satışa açıq",
    "Available for new orders",
    "Доступен для новых заказов"
  ],
  "Ürün ekle": [
    "Məhsul əlavə et",
    "Add product",
    "Добавить товар"
  ],
  "Ürün seçin": [
    "Məhsul seçin",
    "Select a product",
    "Выберите товар"
  ],
  "Ürünü oluştur": [
    "Məhsulu yarat",
    "Create product",
    "Создать товар"
  ],
  "Ürünü düzenle": [
    "Məhsulu redaktə et",
    "Edit product",
    "Изменить товар"
  ],
  "Ürün ve stok ekle": [
    "Məhsul və stok əlavə et",
    "Add products and stock",
    "Добавить товары и остатки"
  ],
  "Ürünler toplamı": [
    "Məhsulların cəmi",
    "Products subtotal",
    "Итого по товарам"
  ],
  "Ürün ara": [
    "Məhsul axtar",
    "Search products",
    "Поиск товаров"
  ],
  "Ürün adı veya kodu ara...": [
    "Məhsul adı və ya kodu axtar...",
    "Search by product name or SKU...",
    "Поиск по названию или артикулу..."
  ],
  "Stokta bağlı para": [
    "Stoka bağlanan vəsait",
    "Inventory value",
    "Средства в запасах"
  ],
  "Stoktaki para": [
    "Stokdakı vəsait",
    "Inventory value",
    "Стоимость запасов"
  ],
  "Stok işlemi": [
    "Stok əməliyyatı",
    "Stock adjustment",
    "Изменение остатков"
  ],
  "Stok ekle": [
    "Stok əlavə et",
    "Add stock",
    "Добавить остаток"
  ],
  "Stok ekle / düzelt": [
    "Stok əlavə et / düzəlt",
    "Add / adjust stock",
    "Добавить / скорректировать остаток"
  ],
  "Stok azalt (sayım düzeltmesi)": [
    "Stoku azalt (sayım düzəlişi)",
    "Remove stock (count adjustment)",
    "Уменьшить остаток (инвентаризация)"
  ],
  "Stoğu güncelle": [
    "Stoku yenilə",
    "Update stock",
    "Обновить остаток"
  ],
  "Başlangıç stoğu (adet)": [
    "İlkin stok (ədəd)",
    "Opening stock (units)",
    "Начальный остаток (шт.)"
  ],
  "İşlem türü": [
    "Əməliyyat növü",
    "Operation type",
    "Тип операции"
  ],
  "Adet": [
    "Ədəd",
    "Quantity",
    "Количество"
  ],
  "Satır toplamı": [
    "Sətir cəmi",
    "Line total",
    "Сумма строки"
  ],
  "Kayıtlı ürün": [
    "Qeydiyyatlı məhsul",
    "Registered product",
    "Товар из каталога"
  ],
  "Ürün kârı": [
    "Məhsul mənfəəti",
    "Product profit",
    "Прибыль по товарам"
  ],
  "Alış fiyatını kontrol edin": [
    "Alış qiymətini yoxlayın",
    "Check purchase price",
    "Проверьте закупочную цену"
  ],
  "Fiyat girin": [
    "Qiymət daxil edin",
    "Enter a price",
    "Введите цену"
  ],
  "Eksik": [
    "Çatışmır",
    "Missing",
    "Не указано"
  ],
  "Eksik bilgi": [
    "Məlumat çatışmır",
    "Missing information",
    "Недостаточно данных"
  ],
  "Eksik maliyet": [
    "Maya dəyəri çatışmır",
    "Missing cost",
    "Не указана себестоимость"
  ],
  "Eksik maliyet bilgisi": [
    "Maya dəyəri məlumatı çatışmır",
    "Missing cost information",
    "Недостаточно данных о себестоимости"
  ],
  "Maliyet bilgisi eksik": [
    "Maya dəyəri məlumatı çatışmır",
    "Cost information missing",
    "Не указана себестоимость"
  ],
  "Alış fiyatı / ürün bilgisi eksik": [
    "Alış qiyməti / məhsul məlumatı çatışmır",
    "Purchase price / product information missing",
    "Не указана закупочная цена или товар"
  ],
  "Ürün maliyetleri tamamlanmalı.": [
    "Məhsulların maya dəyəri tamamlanmalıdır.",
    "Complete the product costs.",
    "Укажите себестоимость товаров."
  ],
  "Henüz ürün eklenmedi": [
    "Hələ məhsul əlavə edilməyib",
    "No products yet",
    "Товары ещё не добавлены"
  ],
  "Bu filtrelerde ürün yok": [
    "Bu filtrlərə uyğun məhsul yoxdur",
    "No products match these filters",
    "Нет товаров по этим фильтрам"
  ],
  "Sipariş": [
    "Sifariş",
    "Order",
    "Заказ"
  ],
  "Yeni sipariş": [
    "Yeni sifariş",
    "New order",
    "Новый заказ"
  ],
  "Siparişi oluştur": [
    "Sifariş yarat",
    "Create order",
    "Создать заказ"
  ],
  "Siparişi düzenle": [
    "Sifarişi redaktə et",
    "Edit order",
    "Изменить заказ"
  ],
  "Siparişi sil": [
    "Sifarişi sil",
    "Delete order",
    "Удалить заказ"
  ],
  "Siparişi iptal et": [
    "Sifarişi ləğv et",
    "Cancel order",
    "Отменить заказ"
  ],
  "Sipariş durumu": [
    "Sifarişin statusu",
    "Order status",
    "Статус заказа"
  ],
  "Sipariş sayısı": [
    "Sifariş sayı",
    "Order count",
    "Количество заказов"
  ],
  "Sipariş ürünleri": [
    "Sifariş məhsulları",
    "Order products",
    "Товары заказа"
  ],
  "Kişi adı": [
    "Müştərinin adı",
    "Customer name",
    "Имя клиента"
  ],
  "Kişi veya sipariş ara...": [
    "Müştəri və ya sifariş axtar...",
    "Search customers or orders...",
    "Поиск клиентов или заказов..."
  ],
  "Verdiği sipariş": [
    "Verdiyi sifariş",
    "Customer order",
    "Заказ клиента"
  ],
  "Kişiye yazıldı": [
    "Müştəriyə yazıldı",
    "Customer contacted",
    "Клиенту написали"
  ],
  "Geri dönüş alındı": [
    "Cavab alındı",
    "Response received",
    "Ответ получен"
  ],
  "Konum ve kargo": [
    "Ünvan və çatdırılma",
    "Address and shipping",
    "Адрес и доставка"
  ],
  "Teslim edildi": [
    "Çatdırıldı",
    "Delivered",
    "Доставлен"
  ],
  "Devam ediyor": [
    "Davam edir",
    "In progress",
    "В процессе"
  ],
  "Devam eden": [
    "Davam edən",
    "In progress",
    "В процессе"
  ],
  "Tamamlandı": [
    "Tamamlandı",
    "Completed",
    "Завершён"
  ],
  "Tamamlanan": [
    "Tamamlanan",
    "Completed",
    "Завершённые"
  ],
  "İptal": [
    "Ləğv",
    "Cancel",
    "Отмена"
  ],
  "İptal edildi": [
    "Ləğv edildi",
    "Cancelled",
    "Отменён"
  ],
  "İptal edilen": [
    "Ləğv edilən",
    "Cancelled",
    "Отменённые"
  ],
  "Devam eden siparişler": [
    "Davam edən sifarişlər",
    "Orders in progress",
    "Заказы в процессе"
  ],
  "Teslim edilen siparişler": [
    "Çatdırılan sifarişlər",
    "Delivered orders",
    "Доставленные заказы"
  ],
  "İptal edilen siparişler": [
    "Ləğv edilən sifarişlər",
    "Cancelled orders",
    "Отменённые заказы"
  ],
  "İptaller hariç": [
    "Ləğv edilənlər xaric",
    "Excluding cancellations",
    "Без отменённых"
  ],
  "İptaller dahil": [
    "Ləğv edilənlər daxil",
    "Including cancellations",
    "С отменёнными"
  ],
  "İptaller dahil tümü": [
    "Ləğv edilənlər daxil hamısı",
    "All, including cancellations",
    "Все, включая отменённые"
  ],
  "Bu filtrelerde sipariş yok": [
    "Bu filtrlərə uyğun sifariş yoxdur",
    "No orders match these filters",
    "Нет заказов по этим фильтрам"
  ],
  "Teslimatı onayla": [
    "Çatdırılmanı təsdiqlə",
    "Confirm delivery",
    "Подтвердить доставку"
  ],
  "Aşamayı tamamla": [
    "Mərhələni tamamla",
    "Complete stage",
    "Завершить этап"
  ],
  "Konum aşamasını tamamla": [
    "Ünvan mərhələsini tamamla",
    "Complete address stage",
    "Завершить этап адреса"
  ],
  "Konum ve kargoyu düzenle": [
    "Ünvan və çatdırılmanı redaktə et",
    "Edit address and shipping",
    "Изменить адрес и доставку"
  ],
  "Konum / adres": [
    "Məkan / ünvan",
    "Location / address",
    "Местоположение / адрес"
  ],
  "Konum / adres notu": [
    "Məkan / ünvan qeydi",
    "Location / address note",
    "Примечание к адресу"
  ],
  "Geri dönüş notu": [
    "Cavab qeydi",
    "Response note",
    "Примечание к ответу"
  ],
  "Geri dönüş notu (isteğe bağlı)": [
    "Cavab qeydi (istəyə bağlı)",
    "Response note (optional)",
    "Примечание к ответу (необязательно)"
  ],
  "Geri dönüşü düzenle": [
    "Cavabı redaktə et",
    "Edit response",
    "Изменить ответ"
  ],
  "Müşteri geri dönüşü": [
    "Müştərinin cavabı",
    "Customer response",
    "Ответ клиента"
  ],
  "Müşteri cevabı ve notu": [
    "Müştərinin cavabı və qeyd",
    "Customer response and note",
    "Ответ клиента и примечание"
  ],
  "Müşteriyle iletişime geçildi": [
    "Müştəri ilə əlaqə quruldu",
    "Customer contacted",
    "Связь с клиентом установлена"
  ],
  "Adres alındı, kargo gideri girildi": [
    "Ünvan alındı, çatdırılma xərci daxil edildi",
    "Address received and shipping cost entered",
    "Адрес получен, стоимость доставки указана"
  ],
  "Gelir ve kargo finansa aktarılır": [
    "Gəlir və çatdırılma maliyyəyə köçürülür",
    "Income and shipping are posted to finance",
    "Доход и доставка отражаются в финансах"
  ],
  "Kargo": [
    "Çatdırılma",
    "Shipping",
    "Доставка"
  ],
  "Kargo giderleri": [
    "Çatdırılma xərcləri",
    "Shipping expenses",
    "Расходы на доставку"
  ],
  "Kargo maliyeti": [
    "Çatdırılma xərci",
    "Shipping cost",
    "Стоимость доставки"
  ],
  "Paket": [
    "Qablaşdırma",
    "Packaging",
    "Упаковка"
  ],
  "Paket gideri": [
    "Qablaşdırma xərci",
    "Packaging expense",
    "Расходы на упаковку"
  ],
  "Paket maliyeti": [
    "Qablaşdırma xərci",
    "Packaging cost",
    "Стоимость упаковки"
  ],
  "İptal kargosu": [
    "Ləğv edilmiş sifarişin çatdırılması",
    "Cancelled-order shipping",
    "Доставка отменённого заказа"
  ],
  "İptal notu": [
    "Ləğv qeydi",
    "Cancellation note",
    "Причина отмены"
  ],
  "İptal notu (isteğe bağlı)": [
    "Ləğv qeydi (istəyə bağlı)",
    "Cancellation note (optional)",
    "Причина отмены (необязательно)"
  ],
  "Kargo masrafı giderlere girsin mi?": [
    "Çatdırılma xərci xərclərə əlavə edilsin?",
    "Post shipping cost to expenses?",
    "Учесть доставку в расходах?"
  ],
  "Kargo masrafını giderlere işle": [
    "Çatdırılma xərcini xərclərə əlavə et",
    "Post shipping to expenses",
    "Учесть доставку в расходах"
  ],
  "Kayıtlı kargo:": [
    "Qeyd edilmiş çatdırılma:",
    "Recorded shipping:",
    "Указанная доставка:"
  ],
  "Gidere eklenecek kargo": [
    "Xərclərə əlavə ediləcək çatdırılma",
    "Shipping to post as expense",
    "Доставка к списанию в расходы"
  ],
  "Gelire eklenecek": [
    "Gəlirə əlavə ediləcək",
    "To be posted as income",
    "Будет учтено в доходах"
  ],
  "Oluşturulma tarihi filtresi": [
    "Yaradılma tarixi filtri",
    "Filter by creation date",
    "Фильтр по дате создания"
  ],
  "Bugün oluşturulan": [
    "Bu gün yaradılan",
    "Created today",
    "Созданы сегодня"
  ],
  "Bu hafta oluşturulan": [
    "Bu həftə yaradılan",
    "Created this week",
    "Созданы на этой неделе"
  ],
  "Bu ay oluşturulan": [
    "Bu ay yaradılan",
    "Created this month",
    "Созданы в этом месяце"
  ],
  "Raporlar": [
    "Hesabatlar",
    "Reports",
    "Отчёты"
  ],
  "Finans özeti": [
    "Maliyyə xülasəsi",
    "Financial summary",
    "Финансовая сводка"
  ],
  "Satış özeti": [
    "Satış xülasəsi",
    "Sales summary",
    "Сводка продаж"
  ],
  "Göster": [
    "Göstər",
    "Show",
    "Показать"
  ],
  "Mağazalar / klasörler": [
    "Mağazalar / qovluqlar",
    "Stores / folders",
    "Магазины / папки"
  ],
  "Rapor dönemi": [
    "Hesabat dövrü",
    "Report period",
    "Период отчёта"
  ],
  "Grafik metriği": [
    "Qrafik göstəricisi",
    "Chart metric",
    "Показатель графика"
  ],
  "Grafik kırılımı": [
    "Qrafikin bölgüsü",
    "Chart breakdown",
    "Разбивка графика"
  ],
  "Rapor para birimi": [
    "Hesabatın valyutası",
    "Report currency",
    "Валюта отчёта"
  ],
  "Para birimi": [
    "Valyuta",
    "Currency",
    "Валюта"
  ],
  "Zaman": [
    "Zaman",
    "Time",
    "Время"
  ],
  "Zamana göre": [
    "Zamana görə",
    "By time",
    "По времени"
  ],
  "Mağazalara göre": [
    "Mağazalara görə",
    "By store",
    "По магазинам"
  ],
  "Klasörlere göre": [
    "Qovluqlara görə",
    "By folder",
    "По папкам"
  ],
  "Kategorilere göre": [
    "Kateqoriyalara görə",
    "By category",
    "По категориям"
  ],
  "Günlük": [
    "Günlük",
    "Daily",
    "По дням"
  ],
  "Aylık": [
    "Aylıq",
    "Monthly",
    "По месяцам"
  ],
  "Yıllık": [
    "İllik",
    "Yearly",
    "По годам"
  ],
  "Satış adedi": [
    "Satış sayı",
    "Sales count",
    "Количество продаж"
  ],
  "Toplam satış adedi": [
    "Ümumi satış sayı",
    "Total sales count",
    "Общее количество продаж"
  ],
  "Satış gelen gün": [
    "Satış olan gün",
    "Days with sales",
    "Дней с продажами"
  ],
  "Satış / gelir": [
    "Satış / gəlir",
    "Sales / income",
    "Продажи / доход"
  ],
  "Kâr / zarar": [
    "Mənfəət / zərər",
    "Profit / loss",
    "Прибыль / убыток"
  ],
  "Net sonuç": [
    "Xalis nəticə",
    "Net result",
    "Чистый результат"
  ],
  "Kategori net sonucu": [
    "Kateqoriya üzrə xalis nəticə",
    "Category net result",
    "Чистый результат категории"
  ],
  "Mağaza karşılaştırması": [
    "Mağazaların müqayisəsi",
    "Store comparison",
    "Сравнение магазинов"
  ],
  "Klasör karşılaştırması": [
    "Qovluqların müqayisəsi",
    "Folder comparison",
    "Сравнение папок"
  ],
  "Kategori karşılaştırması": [
    "Kateqoriyaların müqayisəsi",
    "Category comparison",
    "Сравнение категорий"
  ],
  "Mağaza toplamları": [
    "Mağazalar üzrə cəmlər",
    "Store totals",
    "Итоги по магазинам"
  ],
  "Klasör toplamları": [
    "Qovluqlar üzrə cəmlər",
    "Folder totals",
    "Итоги по папкам"
  ],
  "Kategori toplamları": [
    "Kateqoriyalar üzrə cəmlər",
    "Category totals",
    "Итоги по категориям"
  ],
  "Ayrıntılı tablo": [
    "Ətraflı cədvəl",
    "Detailed table",
    "Подробная таблица"
  ],
  "Rapor mağazaları": [
    "Hesabat mağazaları",
    "Report stores",
    "Магазины в отчёте"
  ],
  "Rapor mağazalarında ara": [
    "Hesabat mağazalarında axtar",
    "Search report stores",
    "Поиск магазинов в отчёте"
  ],
  "Rapora dahil edilecek mağazalar": [
    "Hesabata daxil ediləcək mağazalar",
    "Stores included in report",
    "Магазины для отчёта"
  ],
  "Bir veya birkaç mağaza seçin": [
    "Bir və ya bir neçə mağaza seçin",
    "Select one or more stores",
    "Выберите один или несколько магазинов"
  ],
  "Mağaza veya klasör ara...": [
    "Mağaza və ya qovluq axtar...",
    "Search stores or folders...",
    "Поиск магазинов или папок..."
  ],
  "Tüm mağazaları seç": [
    "Bütün mağazaları seç",
    "Select all stores",
    "Выбрать все магазины"
  ],
  "Seçimi temizle": [
    "Seçimi təmizlə",
    "Clear selection",
    "Снять выбор"
  ],
  "Tüm mağazalar": [
    "Bütün mağazalar",
    "All stores",
    "Все магазины"
  ],
  "Mağazaları yeniden seç": [
    "Mağazaları yenidən seç",
    "Select stores again",
    "Выбрать магазины заново"
  ],
  "Mağaza durumu": [
    "Mağazanın statusu",
    "Store status",
    "Статус магазина"
  ],
  "Rapor mağaza durumu": [
    "Hesabatda mağaza statusu",
    "Report store status",
    "Статус магазинов в отчёте"
  ],
  "Tüm mağaza durumları": [
    "Bütün mağaza statusları",
    "All store statuses",
    "Все статусы магазинов"
  ],
  "Yalnızca aktif": [
    "Yalnız aktiv",
    "Active only",
    "Только активные"
  ],
  "Yalnızca duraklatılmış": [
    "Yalnız dayandırılmış",
    "Paused only",
    "Только приостановленные"
  ],
  "Aktif": [
    "Aktiv",
    "Active",
    "Активен"
  ],
  "Aktif mağazalar": [
    "Aktiv mağazalar",
    "Active stores",
    "Активные магазины"
  ],
  "Duraklatıldı": [
    "Dayandırıldı",
    "Paused",
    "Приостановлен"
  ],
  "Duraklatılmış mağazalar": [
    "Dayandırılmış mağazalar",
    "Paused stores",
    "Приостановленные магазины"
  ],
  "Durum": [
    "Status",
    "Status",
    "Статус"
  ],
  "Mağazalarım": [
    "Mağazalarım",
    "My stores",
    "Мои магазины"
  ],
  "Mağaza": [
    "Mağaza",
    "Store",
    "Магазин"
  ],
  "Mağaza adı": [
    "Mağazanın adı",
    "Store name",
    "Название магазина"
  ],
  "Mağaza domaini": [
    "Mağazanın domeni",
    "Store domain",
    "Домен магазина"
  ],
  "Mağaza oluştur": [
    "Mağaza yarat",
    "Create store",
    "Создать магазин"
  ],
  "Mağazayı oluştur": [
    "Mağazanı yarat",
    "Create store",
    "Создать магазин"
  ],
  "Mağazayı aç": [
    "Mağazanı aç",
    "Open store",
    "Открыть магазин"
  ],
  "Mağazayı düzenle": [
    "Mağazanı redaktə et",
    "Edit store",
    "Изменить магазин"
  ],
  "Mağazayı sil": [
    "Mağazanı sil",
    "Delete store",
    "Удалить магазин"
  ],
  "Mağaza ara": [
    "Mağaza axtar",
    "Search stores",
    "Поиск магазинов"
  ],
  "Mağaza ara...": [
    "Mağaza axtar...",
    "Search stores...",
    "Поиск магазинов..."
  ],
  "Mağaza yok": [
    "Mağaza yoxdur",
    "No stores",
    "Нет магазинов"
  ],
  "Henüz mağaza yok": [
    "Hələ mağaza yoxdur",
    "No stores yet",
    "Магазинов пока нет"
  ],
  "Mağaza yönetimi": [
    "Mağaza idarəetməsi",
    "Store management",
    "Управление магазинами"
  ],
  "Mağazalar görünümü": [
    "Mağazaların görünüşü",
    "Stores view",
    "Вид магазинов"
  ],
  "Mağazalar finans raporu": [
    "Mağazaların maliyyə hesabatı",
    "Stores financial report",
    "Финансовый отчёт по магазинам"
  ],
  "Mağaza seçimi": [
    "Mağaza seçimi",
    "Store selection",
    "Выбор магазинов"
  ],
  "Klasör": [
    "Qovluq",
    "Folder",
    "Папка"
  ],
  "Klasörler": [
    "Qovluqlar",
    "Folders",
    "Папки"
  ],
  "Yeni klasör": [
    "Yeni qovluq",
    "New folder",
    "Новая папка"
  ],
  "Klasör adı": [
    "Qovluğun adı",
    "Folder name",
    "Название папки"
  ],
  "Klasör (isteğe bağlı)": [
    "Qovluq (istəyə bağlı)",
    "Folder (optional)",
    "Папка (необязательно)"
  ],
  "Klasörü sil": [
    "Qovluğu sil",
    "Delete folder",
    "Удалить папку"
  ],
  "Klasörü yeniden adlandır": [
    "Qovluğun adını dəyiş",
    "Rename folder",
    "Переименовать папку"
  ],
  "Toplam net sonuç": [
    "Ümumi xalis nəticə",
    "Total net result",
    "Общий чистый результат"
  ],
  "Satışları takip edin, mağazalarınızı yönetin.": [
    "Satışları izləyin, mağazalarınızı idarə edin.",
    "Track sales and manage your stores.",
    "Следите за продажами и управляйте магазинами."
  ],
  "Mağazalarınızın gelir, gider ve kârını birlikte inceleyin.": [
    "Mağazalarınızın gəlir, xərc və mənfəətini birlikdə təhlil edin.",
    "Review income, expenses and profit across stores.",
    "Анализируйте доходы, расходы и прибыль магазинов вместе."
  ],
  "Mağaza bilgilerini ve çalışma durumunu güncelleyin.": [
    "Mağaza məlumatlarını və fəaliyyət statusunu yeniləyin.",
    "Update store details and operating status.",
    "Обновите данные магазина и статус работы."
  ],
  "Her gün kaç sipariş geldiğini takip edin.": [
    "Hər gün neçə sifariş gəldiyini izləyin.",
    "Track how many orders arrive each day.",
    "Следите за количеством заказов за каждый день."
  ],
  "ROAS ve ürün kârı": [
    "ROAS və məhsul mənfəəti",
    "ROAS & product profit",
    "ROAS и прибыль по товарам"
  ],
  "ROAS ve kârlılık": [
    "ROAS və gəlirlilik",
    "ROAS & profitability",
    "ROAS и рентабельность"
  ],
  "Mevcut ROAS": [
    "Cari ROAS",
    "Current ROAS",
    "Текущий ROAS"
  ],
  "Başa baş ROAS": [
    "Başabaş ROAS",
    "Break-even ROAS",
    "Безубыточный ROAS"
  ],
  "Başa baş": [
    "Başabaş",
    "Break-even",
    "Безубыточность"
  ],
  "ROAS performansı": [
    "ROAS göstəricisi",
    "ROAS performance",
    "Показатель ROAS"
  ],
  "Ürün kârı = satış geliri − ürün alış maliyeti − kargo − paket − reklam.": [
    "Məhsul mənfəəti = satış gəliri − alış dəyəri − çatdırılma − qablaşdırma − reklam.",
    "Product profit = sales revenue − purchase cost − shipping − packaging − advertising.",
    "Прибыль по товарам = выручка от продаж − закупочная стоимость − доставка − упаковка − реклама."
  ],
  "ROAS kazancı": ["ROAS mənfəəti", "ROAS profit", "Прибыль по ROAS"],
  "Günlük kâr": ["Gündəlik mənfəət", "Daily profit", "Прибыль за день"],
  "Aylık kâr": ["Aylıq mənfəət", "Monthly profit", "Прибыль за месяц"],
  "Yıllık kâr": ["İllik mənfəət", "Yearly profit", "Прибыль за год"],
  "Ortalama kârlılık": ["Orta gəlirlilik", "Average profit margin", "Средняя рентабельность"],
  "ROAS değişimi": [
    "ROAS dəyişimi",
    "ROAS trend",
    "Динамика ROAS"
  ],
  "ROAS ayarlarını aç": [
    "ROAS ayarlarını aç",
    "Open ROAS settings",
    "Открыть настройки ROAS"
  ],
  "ROAS hesabını başlatın": [
    "ROAS hesablamasını başladın",
    "Set up ROAS",
    "Настройте ROAS"
  ],
  "Ayrıntılı ROAS": [
    "Ətraflı ROAS",
    "Detailed ROAS",
    "Подробный ROAS"
  ],
  "Küçük ROAS görünümü": [
    "Kiçik ROAS görünüşü",
    "Compact ROAS view",
    "Компактный вид ROAS"
  ],
  "Satılan ürünlerin kârı": [
    "Satılan məhsulların mənfəəti",
    "Profit from sold products",
    "Прибыль от проданных товаров"
  ],
  "Kâr marjı": [
    "Mənfəət marjası",
    "Profit margin",
    "Маржа прибыли"
  ],
  "Toplam kârlılık oranı": [
    "Ümumi gəlirlilik faizi",
    "Overall profit margin",
    "Общая рентабельность продаж"
  ],
  "Kârlılık para birimi": [
    "Gəlirlilik valyutası",
    "Profitability currency",
    "Валюта рентабельности"
  ],
  "Toplam ürün kârı": [
    "Ümumi məhsul mənfəəti",
    "Total product profit",
    "Общая прибыль по товарам"
  ],
  "Toplam satış geliri": [
    "Ümumi satış gəliri",
    "Total sales revenue",
    "Общая выручка от продаж"
  ],
  "Toplam reklam harcaması": [
    "Ümumi reklam xərci",
    "Total ad spend",
    "Общие расходы на рекламу"
  ],
  "Satış geliri": [
    "Satış gəliri",
    "Sales revenue",
    "Выручка от продаж"
  ],
  "Sipariş geliri": [
    "Sifariş gəliri",
    "Order revenue",
    "Выручка от заказов"
  ],
  "Sipariş gelirleri": [
    "Sifariş gəlirləri",
    "Order revenue",
    "Выручка от заказов"
  ],
  "Sipariş kargosu": [
    "Sifarişin çatdırılması",
    "Order shipping",
    "Доставка заказа"
  ],
  "Satılan ürünlerin alış maliyeti": [
    "Satılan məhsulların alış maya dəyəri",
    "Purchase cost of sold products",
    "Закупочная стоимость проданных товаров"
  ],
  "Seçili reklam harcaması": [
    "Seçilmiş reklam xərci",
    "Selected ad spend",
    "Выбранные расходы на рекламу"
  ],
  "Reklam": [
    "Reklam",
    "Advertising",
    "Реклама"
  ],
  "Reklam harcaması": [
    "Reklam xərci",
    "Ad spend",
    "Расходы на рекламу"
  ],
  "Reklam gideri kategorileri": [
    "Reklam xərci kateqoriyaları",
    "Ad expense categories",
    "Категории рекламных расходов"
  ],
  "Satış geliri kategorileri": [
    "Satış gəliri kateqoriyaları",
    "Sales revenue categories",
    "Категории выручки от продаж"
  ],
  "Satış geliri kaynağı": [
    "Satış gəlirinin mənbəyi",
    "Sales revenue source",
    "Источник выручки от продаж"
  ],
  "Reklam öncesi katkı": [
    "Reklamdan əvvəlki mənfəət",
    "Contribution before ads",
    "Прибыль до рекламы"
  ],
  "Kâr bölgesi": [
    "Mənfəət zonası",
    "Profitable",
    "Зона прибыли"
  ],
  "Kâr bölgesinde": [
    "Mənfəət zonasındadır",
    "Profitable",
    "В зоне прибыли"
  ],
  "Zarar bölgesi": [
    "Zərər zonası",
    "Loss-making",
    "Зона убытка"
  ],
  "Zarar bölgesinde": [
    "Zərər zonasındadır",
    "Loss-making",
    "В зоне убытка"
  ],
  "Mevcut performans": [
    "Cari göstərici",
    "Current performance",
    "Текущий показатель"
  ],
  "Eşik": [
    "Hədd",
    "Threshold",
    "Порог"
  ],
  "Henüz satış yok": [
    "Hələ satış yoxdur",
    "No sales yet",
    "Продаж пока нет"
  ],
  "Hesap eksik": [
    "Hesablama natamamdır",
    "Incomplete calculation",
    "Расчёт неполный"
  ],
  "Hesaplama için mağaza seçin": [
    "Hesablama üçün mağaza seçin",
    "Select stores to calculate",
    "Выберите магазины для расчёта"
  ],
  "Maliyet veya reklam seçimi bekleniyor": [
    "Maya dəyəri və ya reklam seçimi gözlənilir",
    "Awaiting costs or ad selection",
    "Ожидаются данные о затратах или рекламе"
  ],
  "Maliyet tamamlanana kadar kâr gösterilmez.": [
    "Maya dəyəri tamamlanana qədər mənfəət göstərilmir.",
    "Profit is hidden until costs are complete.",
    "Прибыль не показывается до заполнения себестоимости."
  ],
  "Kâr hesabı için maliyet bilgilerini tamamlayın": [
    "Mənfəət hesabı üçün maya dəyərini tamamlayın",
    "Complete costs to calculate profit",
    "Укажите затраты для расчёта прибыли"
  ],
  "Kâr hesabı tamamlandığında gösterilir.": [
    "Mənfəət hesabı tamamlandıqda göstərilir.",
    "Shown when the profit calculation is complete.",
    "Отображается после завершения расчёта прибыли."
  ],
  "Satış geliri oluştuğunda hesaplanır.": [
    "Satış gəliri yarandıqda hesablanır.",
    "Calculated once sales revenue exists.",
    "Рассчитывается при появлении выручки."
  ],
  "Alış maliyeti, kargo ve paket satış gelirini karşılamıyor.": [
    "Alış maya dəyəri, çatdırılma və qablaşdırma satış gəlirini qarşılamır.",
    "Sales revenue does not cover purchase cost, shipping and packaging.",
    "Выручка не покрывает закупочную стоимость, доставку и упаковку."
  ],
  "Satılan ürünlerin gerçek maliyetiyle hesaplanan eşik.": [
    "Satılan məhsulların faktiki maya dəyəri ilə hesablanan hədd.",
    "Threshold based on the actual cost of sold products.",
    "Порог на основе фактической себестоимости проданных товаров."
  ],
  "Gelir − alış maliyeti − kargo − paket − reklam": [
    "Gəlir − alış maya dəyəri − çatdırılma − qablaşdırma − reklam",
    "Revenue − purchase cost − shipping − packaging − ads",
    "Выручка − закупочная стоимость − доставка − упаковка − реклама"
  ],
  "Kâr / sipariş geliri × 100. Kargo, paket ve reklam sonrası.": [
    "Mənfəət / sifariş gəliri × 100. Çatdırılma, qablaşdırma və reklamdan sonra.",
    "Profit / order revenue × 100, after shipping, packaging and ads.",
    "Прибыль / выручка от заказов × 100, после доставки, упаковки и рекламы."
  ],
  "Toplam ürün kârı / toplam satış geliri × 100": [
    "Ümumi məhsul mənfəəti / ümumi satış gəliri × 100",
    "Total product profit / total sales revenue × 100",
    "Общая прибыль по товарам / общая выручка × 100"
  ],
  "Diğer giderler bu hesaba katılmaz.": [
    "Digər xərclər bu hesablamaya daxil edilmir.",
    "Other expenses are excluded from this calculation.",
    "Другие расходы не входят в этот расчёт."
  ],
  "Farklı para birimleri ayrı hesaplanır.": [
    "Fərqli valyutalar ayrıca hesablanır.",
    "Different currencies are calculated separately.",
    "Разные валюты рассчитываются отдельно."
  ],
  "Eksik maliyetler sıfır sayılmaz.": [
    "Çatışmayan maya dəyəri sıfır sayılmır.",
    "Missing costs are not treated as zero.",
    "Неуказанные затраты не считаются нулевыми."
  ],
  "Eksik bilgiler tamamlandığında toplam kâr ve oran hesaplanır.": [
    "Çatışmayan məlumat tamamlandıqda ümumi mənfəət və faiz hesablanır.",
    "Total profit and margin are calculated when missing data is completed.",
    "Общая прибыль и рентабельность рассчитываются после заполнения данных."
  ],
  "Hesabı tamamlamak için gelir ve reklam kategorilerini kontrol edin.": [
    "Hesabı tamamlamaq üçün gəlir və reklam kateqoriyalarını yoxlayın.",
    "Check revenue and ad categories to complete the calculation.",
    "Проверьте категории выручки и рекламы для завершения расчёта."
  ],
  "Kârlılık oranı için bu dönemde satış geliri bulunmalı.": [
    "Gəlirlilik faizi üçün bu dövrdə satış gəliri olmalıdır.",
    "Sales revenue is required in this period to calculate a margin.",
    "Для расчёта рентабельности нужна выручка за этот период."
  ],
  "Seçili mağazalar · ROAS ve kârlılık": [
    "Seçilmiş mağazalar · ROAS və gəlirlilik",
    "Selected stores · ROAS & profitability",
    "Выбранные магазины · ROAS и рентабельность"
  ],
  "Seçili mağazaların ROAS’ı": [
    "Seçilmiş mağazaların ROAS-ı",
    "ROAS of selected stores",
    "ROAS выбранных магазинов"
  ],
  "Mağazaların ROAS ve kârlılık tablosu": [
    "Mağazaların ROAS və gəlirlilik cədvəli",
    "Store ROAS and profitability table",
    "Таблица ROAS и рентабельности магазинов"
  ],
  "Tüm mağazaların ROAS ve ürün kârı": [
    "Bütün mağazaların ROAS və məhsul mənfəəti",
    "ROAS and product profit across all stores",
    "ROAS и прибыль по товарам всех магазинов"
  ],
  "Satış hacmine göre ağırlıklı kârlılık": [
    "Satış həcminə görə çəkili gəlirlilik",
    "Sales-weighted profitability",
    "Рентабельность с учётом объёма продаж"
  ],
  "Satış payı": [
    "Satış payı",
    "Revenue share",
    "Доля выручки"
  ],
  "Satış payı toplam kârlılığı nasıl etkiler?": [
    "Satış payı ümumi gəlirliliyə necə təsir edir?",
    "How does revenue share affect overall profitability?",
    "Как доля выручки влияет на общую рентабельность?"
  ],
  "Bilgisi tamamlanması gereken mağazalar": [
    "Məlumatı tamamlanmalı mağazalar",
    "Stores with missing information",
    "Магазины с неполными данными"
  ],
  "Kategori ayarı eksik": [
    "Kateqoriya ayarı çatışmır",
    "Category setup incomplete",
    "Не настроены категории"
  ],
  "Toplam için eksik maliyetleri tamamlayın": [
    "Cəmi hesablamaq üçün çatışmayan maya dəyərlərini tamamlayın",
    "Complete missing costs for the total",
    "Заполните недостающие затраты для расчёта итога"
  ],
  "Seçili tarih aralığının ROAS grafiği": [
    "Seçilmiş tarix aralığının ROAS qrafiki",
    "ROAS chart for the selected period",
    "График ROAS за выбранный период"
  ],
  "Seçili tarih aralığında satış veya reklam kaydı bulunmuyor.": [
    "Seçilmiş tarix aralığında satış və ya reklam qeydi yoxdur.",
    "No sales or advertising records in the selected period.",
    "За выбранный период нет записей о продажах или рекламе."
  ],
  "Eski kayıt eşleştirmeleri (": [
    "Köhnə qeydlərin uyğunlaşdırılması (",
    "Legacy record mappings (",
    "Сопоставление старых записей ("
  ],
  "Eski kayıt · stok takibi yok": [
    "Köhnə qeyd · stok izlənilmir",
    "Legacy record · no stock tracking",
    "Старая запись · без учёта остатков"
  ],
  "Düzeltilecek kayıt": [
    "Düzəldiləcək qeyd",
    "Record to resolve",
    "Запись для исправления"
  ],
  "Eşleştir ve yeniden hesapla": [
    "Uyğunlaşdır və yenidən hesabla",
    "Map and recalculate",
    "Сопоставить и пересчитать"
  ],
  "Eşleştirmeyi kaldır": [
    "Uyğunlaşdırmanı sil",
    "Remove mapping",
    "Удалить сопоставление"
  ],
  "Ayrı gönderilen paket sayısı": [
    "Ayrı göndərilmiş bağlama sayı",
    "Number of separate packages",
    "Количество отдельных отправлений"
  ],
  "Satış değil · ROAS hesabının dışında tut": [
    "Satış deyil · ROAS hesabına daxil etmə",
    "Not a sale · exclude from ROAS",
    "Не продажа · исключить из ROAS"
  ],
  "Silinmiş kategori": [
    "Silinmiş kateqoriya",
    "Deleted category",
    "Удалённая категория"
  ],
  "Silinmiş mağaza": [
    "Silinmiş mağaza",
    "Deleted store",
    "Удалённый магазин"
  ],
  "Silinmiş ürün": [
    "Silinmiş məhsul",
    "Deleted product",
    "Удалённый товар"
  ],
  "ortak alış fiyatı ({0} {1})": [
    "ortaq alış qiyməti ({0} {1})",
    "shared purchase price ({0} {1})",
    "общая закупочная цена ({0} {1})"
  ],
  "Toplam": [
    "Cəmi",
    "Total",
    "Итого"
  ],
  "kayıt": [
    "qeyd",
    "records",
    "записей"
  ],
  "kayıtları": [
    "qeydləri",
    "records",
    "записи"
  ],
  "mağaza": [
    "mağaza",
    "stores",
    "магазинов"
  ],
  "işlem": [
    "əməliyyat",
    "transactions",
    "операций"
  ],
  "sipariş": [
    "sifariş",
    "orders",
    "заказов"
  ],
  "ürün": [
    "məhsul",
    "products",
    "товаров"
  ],
  "ürün satırı": [
    "məhsul sətri",
    "product lines",
    "строк товаров"
  ],
  "adet": [
    "ədəd",
    "units",
    "шт."
  ],
  "kategori": [
    "kateqoriya",
    "categories",
    "категорий"
  ],
  "tamamlanan sipariş": [
    "tamamlanmış sifariş",
    "completed orders",
    "завершённых заказов"
  ],
  "özeti": [
    "xülasəsi",
    "summary",
    "сводка"
  ],
  "gelir": [
    "gəlir",
    "income",
    "доход"
  ],
  "Giderler": [
    "Xərclər",
    "Expenses",
    "Расходы"
  ],
  "Geri dönüş:": [
    "Cavab:",
    "Response:",
    "Ответ:"
  ],
  "Ürün/adet bilgisi eksik": [
    "Məhsul / say məlumatı çatışmır",
    "Product / quantity information missing",
    "Не указан товар или количество"
  ],
  "Ürün/adet bağlantısı eksik": [
    "Məhsul / say əlaqəsi çatışmır",
    "Product / quantity mapping missing",
    "Нет связи товара и количества"
  ],
  "Ürün bağlantısı eksik": [
    "Məhsul əlaqəsi çatışmır",
    "Product mapping missing",
    "Нет связи с товаром"
  ],
  "Ürün bilgisi eksik": [
    "Məhsul məlumatı çatışmır",
    "Product information missing",
    "Не указан товар"
  ],
  "Ürün adet veya maliyetini kontrol edin": [
    "Məhsul sayını və maya dəyərini yoxlayın",
    "Check product quantity or cost",
    "Проверьте количество или себестоимость товара"
  ],
  "alış fiyatı eksik": [
    "alış qiyməti çatışmır",
    "purchase price missing",
    "не указана закупочная цена"
  ],
  "alış fiyatlarını kontrol edin": [
    "alış qiymətlərini yoxlayın",
    "check purchase prices",
    "проверьте закупочные цены"
  ],
  "ürün/adet veya maliyet bilgileri tamamlanmalı": [
    "məhsul/say və ya xərc məlumatları tamamlanmalıdır",
    "complete product/quantity or cost details",
    "заполните данные товара, количества или себестоимости"
  ],
  "ürünün alış fiyatı veya stok bilgisi eksik.": [
    "məhsulun alış qiyməti və ya stok məlumatı çatışmır.",
    "products have missing purchase prices or stock data.",
    "товаров с неуказанной закупочной ценой или остатками."
  ],
  "reklam kategorisi seçilmeli": [
    "reklam kateqoriyası seçilməlidir",
    "select an ad category",
    "выберите рекламную категорию"
  ],
  "satış geliri kategorisi seçilmeli": [
    "satış gəliri kateqoriyası seçilməlidir",
    "select a sales revenue category",
    "выберите категорию выручки"
  ],
  "Kontrol edilmesi gereken ürün/adet bilgileri:": [
    "Yoxlanmalı məhsul / say məlumatı:",
    "Product / quantity information to check:",
    "Проверьте данные о товаре и количестве:"
  ],
  "Siparişin kargo tutarı eksik.": [
    "Sifarişin çatdırılma məbləği çatışmır.",
    "Order shipping cost is missing.",
    "Не указана стоимость доставки заказа."
  ],
  "Kargo gideri işlenmedi": [
    "Çatdırılma xərci əlavə edilmədi",
    "Shipping expense not posted",
    "Доставка не учтена в расходах"
  ],
  "Kargo giderlere işlendi": [
    "Çatdırılma xərclərə əlavə edildi",
    "Shipping posted to expenses",
    "Доставка учтена в расходах"
  ],
  "Mevcut stok adedi × güncel alış fiyatı": [
    "Cari stok sayı × cari alış qiyməti",
    "Current stock quantity × current purchase price",
    "Текущий остаток × текущая закупочная цена"
  ],
  "Gün": [
    "Gün",
    "Day",
    "День"
  ],
  "Oca": [
    "Yan",
    "Jan",
    "янв."
  ],
  "Şub": [
    "Fev",
    "Feb",
    "февр."
  ],
  "Mar": [
    "Mar",
    "Mar",
    "март"
  ],
  "Nis": [
    "Apr",
    "Apr",
    "апр."
  ],
  "May": [
    "May",
    "May",
    "май"
  ],
  "Haz": [
    "İyn",
    "Jun",
    "июнь"
  ],
  "Tem": [
    "İyl",
    "Jul",
    "июль"
  ],
  "Ağu": [
    "Avq",
    "Aug",
    "авг."
  ],
  "Eyl": [
    "Sen",
    "Sep",
    "сент."
  ],
  "Eki": [
    "Okt",
    "Oct",
    "окт."
  ],
  "Kas": [
    "Noy",
    "Nov",
    "нояб."
  ],
  "Ara": [
    "Dek",
    "Dec",
    "дек."
  ],
  "{0} — {1} · {2} seçili mağaza": [
    "{0} — {1} · {2} seçilmiş mağaza",
    "{0} — {1} · {2} selected stores",
    "{0} — {1} · Выбрано магазинов: {2}"
  ],
  "{0} · Ana sayfada seçili dönem": [
    "{0} · Ana səhifədə seçilmiş dövr",
    "{0} · Period selected on the dashboard",
    "{0} · Период, выбранный на главной"
  ],
  "{0} · ROAS ve ürün kârı": [
    "{0} · ROAS və məhsul mənfəəti",
    "{0} · ROAS and product profit",
    "{0} · ROAS и прибыль от товаров"
  ],
  "{0} · tüm ürünlerin ortak alış fiyatı ({1} {2})": [
    "{0} · bütün məhsulların ortaq alış qiyməti ({1} {2})",
    "{0} · common purchase price for all products ({1} {2})",
    "{0} · Общая закупочная цена всех товаров ({1} {2})"
  ],
  "{0} (demo modu; değişiklikler bu oturumda geçerli).": [
    "{0} (demo rejimi; dəyişikliklər bu sessiyada keçərlidir).",
    "{0} (demo mode; changes apply to this session).",
    "{0} (деморежим; изменения действуют в этом сеансе)."
  ],
  "{0} {1} detaylarını aç": [
    "{0} {1} təfərrüatlarını aç",
    "Open details for {0} {1}",
    "Открыть подробности: {0} {1}"
  ],
  "{0} akışı": [
    "{0} axını",
    "{0} flow",
    "Динамика: {0}"
  ],
  "{0} bilgilerini düzenle": [
    "{0} məlumatlarını redaktə et",
    "Edit {0} details",
    "Изменить данные: {0}"
  ],
  "{0} detaylarını aç": [
    "{0} təfərrüatlarını aç",
    "Open {0} details",
    "Открыть подробности: {0}"
  ],
  "{0} gelir kaydı": [
    "{0} gəlir qeydi",
    "{0} income entries",
    "Записей о доходах: {0}"
  ],
  "{0} gelir kaydı siparişe bağlı değil.": [
    "{0} gəlir qeydi sifarişə bağlı deyil.",
    "{0} income entries are not linked to an order.",
    "Записей о доходах без привязки к заказу: {0}."
  ],
  "{0} gider kaydı": [
    "{0} xərc qeydi",
    "{0} expense entries",
    "Записей о расходах: {0}"
  ],
  "{0} grafiği, {1}, {2}": [
    "{0} qrafiki, {1}, {2}",
    "{0} chart, {1}, {2}",
    "График «{0}», {1}, {2}"
  ],
  "{0} grafiği, Satış adedi": [
    "{0} qrafiki, Satış sayı",
    "{0} chart, Sales count",
    "График «{0}», Количество продаж"
  ],
  "{0} grubundaki mağazaları seç": [
    "{0} qrupundakı mağazaları seç",
    "Select stores in {0}",
    "Выбрать магазины в группе «{0}»"
  ],
  "{0} gün": [
    "{0} gün",
    "{0} days",
    "Дней: {0}"
  ],
  "{0} için yeterli stok yok. Mevcut stok: {1}.": [
    "{0} üçün kifayət qədər stok yoxdur. Mövcud stok: {1}.",
    "Not enough stock for {0}. Available: {1}.",
    "Недостаточно товара «{0}». В наличии: {1}."
  ],
  "{0} işlemini düzenle": [
    "{0} əməliyyatını redaktə et",
    "Edit transaction {0}",
    "Изменить операцию «{0}»"
  ],
  "{0} kategorisini düzenle": [
    "{0} kateqoriyasını redaktə et",
    "Edit category {0}",
    "Изменить категорию «{0}»"
  ],
  "{0} klasörünü sil": [
    "{0} qovluğunu sil",
    "Delete folder {0}",
    "Удалить папку «{0}»"
  ],
  "{0} klasörünü yeniden adlandır": [
    "{0} qovluğunun adını dəyiş",
    "Rename folder {0}",
    "Переименовать папку «{0}»"
  ],
  "{0} mağaza seçili": [
    "{0} mağaza seçilib",
    "{0} stores selected",
    "Выбрано магазинов: {0}"
  ],
  "{0} mağazası için gelir veya gider ekleyin.": [
    "{0} mağazası üçün gəlir və ya xərc əlavə edin.",
    "Add income or expenses for {0}.",
    "Добавьте доход или расход для магазина «{0}»."
  ],
  "{0} mağazası için ürün bilgilerini girin.": [
    "{0} mağazası üçün məhsul məlumatlarını daxil edin.",
    "Enter product details for {0}.",
    "Введите данные товара для магазина «{0}»."
  ],
  "{0} mağazasındaki gelir ve gider kayıtları": [
    "{0} mağazasının gəlir və xərc qeydləri",
    "Income and expense entries for {0}",
    "Доходы и расходы магазина «{0}»"
  ],
  "{0} mağazasını aç": [
    "{0} mağazasını aç",
    "Open store {0}",
    "Открыть магазин «{0}»"
  ],
  "{0} mağazasını yönet": [
    "{0} mağazasını idarə et",
    "Manage store {0}",
    "Управление магазином «{0}»"
  ],
  "{0} ortak alış fiyatı": [
    "{0} ortaq alış qiyməti",
    "{0} common purchase price",
    "{0} — общая закупочная цена"
  ],
  "{0} ROAS sonuçları": [
    "{0} ROAS nəticələri",
    "{0} ROAS results",
    "Результаты ROAS: {0}"
  ],
  "{0} satış": [
    "{0} satış",
    "{0} sales",
    "Продаж: {0}"
  ],
  "{0} satış adedi": [
    "{0} satış sayı",
    "{0} sales",
    "Количество продаж: {0}"
  ],
  "{0} satış adetleri": [
    "{0} satış sayları",
    "{0} sales counts",
    "Количество продаж: {0}"
  ],
  "{0} satışa kapalı.": [
    "{0} satışa bağlıdır.",
    "{0} is unavailable for sale.",
    "«{0}» недоступен для продажи."
  ],
  "{0} seçili mağaza · {1} kayıt · {2}": [
    "{0} seçilmiş mağaza · {1} qeyd · {2}",
    "{0} selected stores · {1} entries · {2}",
    "Выбрано магазинов: {0} · Записей: {1} · {2}"
  ],
  "{0} seçili mağazanın satış geliri / reklam harcaması": [
    "{0} seçilmiş mağazanın satış gəliri / reklam xərci",
    "Sales revenue / ad spend for {0} selected stores",
    "Выручка / расходы на рекламу для {0} выбранных магазинов"
  ],
  "{0} siparişin alış fiyatı veya ürün bilgisi eksik.": [
    "{0} sifarişin alış qiyməti və ya məhsul məlumatı çatışmır.",
    "{0} orders have missing purchase prices or product details.",
    "Заказов без закупочной цены или данных товара: {0}."
  ],
  "{0} siparişini düzenle": [
    "{0} sifarişini redaktə et",
    "Edit order {0}",
    "Изменить заказ «{0}»"
  ],
  "{0} siparişini sil": [
    "{0} sifarişini sil",
    "Delete order {0}",
    "Удалить заказ «{0}»"
  ],
  "{0} stok değeri": [
    "{0} stok dəyəri",
    "{0} inventory value",
    "Стоимость запасов: {0}"
  ],
  "{0} stok işlemi": [
    "{0} stok əməliyyatı",
    "{0} stock movements",
    "Операций со складом: {0}"
  ],
  "{0} ürününü düzenle": [
    "{0} məhsulunu redaktə et",
    "Edit product {0}",
    "Изменить товар «{0}»"
  ],
  "{0}: alış fiyatını ve stok bilgisini tamamlayın.": [
    "{0}: alış qiymətini və stok məlumatını tamamlayın.",
    "{0}: complete the purchase price and stock details.",
    "{0}: укажите закупочную цену и данные об остатках."
  ],
  "{0}{1} · ortak alış fiyatı ({2} {3})": [
    "{0}{1} · ortaq alış qiyməti ({2} {3})",
    "{0}{1} · common purchase price ({2} {3})",
    "{0}{1} · Общая закупочная цена ({2} {3})"
  ],
  "1 {0} reklam → {1} {2} satış geliri": [
    "1 {0} reklam → {1} {2} satış gəliri",
    "1 {0} in ads → {1} {2} in sales revenue",
    "1 {0} на рекламу → {1} {2} выручки"
  ],
  "Alış fiyatı ({0})": [
    "Alış qiyməti ({0})",
    "Purchase price ({0})",
    "Закупочная цена ({0})"
  ],
  "Satış fiyatı ({0})": [
    "Satış qiyməti ({0})",
    "Sale price ({0})",
    "Цена продажи ({0})"
  ],
  "Sipariş tutarı ({0})": [
    "Sifariş məbləği ({0})",
    "Order amount ({0})",
    "Сумма заказа ({0})"
  ],
  "İptal edilen sipariş: {0}": [
    "Ləğv edilmiş sifariş: {0}",
    "Cancelled order: {0}",
    "Отменённый заказ: {0}"
  ],
  "Kullanılabilir: {0}": [
    "Mövcuddur: {0}",
    "Available: {0}",
    "Доступно: {0}"
  ],
  "Onaylamak için “{0}” yazın": [
    "Təsdiqləmək üçün “{0}” yazın",
    "Type “{0}” to confirm",
    "Введите «{0}» для подтверждения"
  ],
  "ROAS göstergesi. Başa baş {0}, mevcut {1}.": [
    "ROAS göstəricisi. Başabaş {0}, cari {1}.",
    "ROAS indicator. Break-even {0}, current {1}.",
    "Индикатор ROAS. Безубыточность: {0}, текущий: {1}."
  ],
  "Sipariş kargosu: {0}": [
    "Sifariş çatdırılması: {0}",
    "Order shipping: {0}",
    "Доставка заказа: {0}"
  ],
  "Tüm kategoriler ({0})": [
    "Bütün kateqoriyalar ({0})",
    "All categories ({0})",
    "Все категории ({0})"
  ],
  "Ürün {0}": [
    "Məhsul {0}",
    "Product {0}",
    "Товар {0}"
  ],
  "Ürün {0} satırını kaldır": [
    "Məhsul {0} sətrini sil",
    "Remove product row {0}",
    "Удалить строку товара {0}"
  ],
  "“{0}” klasörü silinecek. İçindeki mağazalar ve kayıtları korunarak Klasörsüz grubuna taşınacak.": [
    "“{0}” qovluğu silinəcək. İçindəki mağazalar və qeydləri saxlanılaraq Qovluqsuz qrupuna köçürüləcək.",
    "Folder “{0}” will be deleted. Its stores and records will be kept and moved to Unfiled.",
    "Папка «{0}» будет удалена. Магазины и их записи сохранятся в группе «Без папки»."
  ],
  "Adet pozitif bir tam sayı olmalıdır.": [
    "Say müsbət tam ədəd olmalıdır.",
    "Quantity must be a positive whole number.",
    "Количество должно быть положительным целым числом."
  ],
  "Alış fiyatı sıfır veya pozitif ve en fazla iki ondalık basamaklı olmalıdır.": [
    "Alış qiyməti sıfır və ya müsbət, ən çox iki onluq rəqəmli olmalıdır.",
    "Purchase price must be zero or positive, with at most two decimal places.",
    "Закупочная цена должна быть неотрицательной, не более двух знаков после запятой."
  ],
  "Ayarlar kaydedilemedi.": [
    "Ayarlar yadda saxlanılmadı.",
    "Could not save settings.",
    "Не удалось сохранить настройки."
  ],
  "Başlangıç tarihi bitiş tarihinden sonra olamaz.": [
    "Başlanğıc tarixi bitmə tarixindən sonra ola bilməz.",
    "Start date cannot be after end date.",
    "Дата начала не может быть позже даты окончания."
  ],
  "Bir ürün seçin.": [
    "Məhsul seçin.",
    "Select a product.",
    "Выберите товар."
  ],
  "Bu ad veya domain başka bir mağazada kullanılıyor.": [
    "Bu ad və ya domen başqa mağazada istifadə olunur.",
    "This name or domain is used by another store.",
    "Это название или домен уже используется другим магазином."
  ],
  "Bu isimde bir klasör zaten var.": [
    "Bu adda qovluq artıq var.",
    "A folder with this name already exists.",
    "Папка с таким названием уже существует."
  ],
  "Bu mağaza zaten mevcut": [
    "Bu mağaza artıq mövcuddur",
    "This store already exists",
    "Этот магазин уже существует"
  ],
  "Bu mağazaya ait geçerli kategoriler seçin.": [
    "Bu mağazaya aid keçərli kateqoriyalar seçin.",
    "Select valid categories for this store.",
    "Выберите действующие категории этого магазина."
  ],
  "Geçerli bir başlangıç ve bitiş tarihi seçin.": [
    "Keçərli başlanğıc və bitmə tarixi seçin.",
    "Select valid start and end dates.",
    "Выберите корректные даты начала и окончания."
  ],
  "Her satır için bir ürün seçin.": [
    "Hər sətir üçün məhsul seçin.",
    "Select a product for each row.",
    "Выберите товар для каждой строки."
  ],
  "İşlem bulunamadı": [
    "Əməliyyat tapılmadı",
    "Transaction not found",
    "Операция не найдена"
  ],
  "İşlem bulunamadı. Listeyi yenileyip tekrar deneyin.": [
    "Əməliyyat tapılmadı. Siyahını yeniləyib təkrar sınayın.",
    "Transaction not found. Refresh the list and try again.",
    "Операция не найдена. Обновите список и повторите попытку."
  ],
  "İşlem kaydedilemedi": [
    "Əməliyyat yadda saxlanılmadı",
    "Could not save transaction",
    "Не удалось сохранить операцию"
  ],
  "İşlem kaydedilemedi. Bağlantınızı kontrol edip tekrar deneyin.": [
    "Əməliyyat yadda saxlanılmadı. Bağlantınızı yoxlayıb təkrar sınayın.",
    "Could not save transaction. Check your connection and try again.",
    "Не удалось сохранить операцию. Проверьте соединение и повторите попытку."
  ],
  "İşlem kaydedilemedi. Bilgilerinizi ve bağlantınızı kontrol edip tekrar deneyin.": [
    "Əməliyyat yadda saxlanılmadı. Məlumatları və bağlantınızı yoxlayıb təkrar sınayın.",
    "Could not save transaction. Check your details and connection, then try again.",
    "Не удалось сохранить операцию. Проверьте данные и соединение, затем повторите попытку."
  ],
  "İşlem kaydedilemedi. Tekrar deneyin.": [
    "Əməliyyat yadda saxlanılmadı. Təkrar sınayın.",
    "Could not save transaction. Try again.",
    "Не удалось сохранить операцию. Повторите попытку."
  ],
  "İşlem tamamlanamadı. Bağlantınızı kontrol edip tekrar deneyin.": [
    "Əməliyyat tamamlanmadı. Bağlantınızı yoxlayıb təkrar sınayın.",
    "Could not complete the action. Check your connection and try again.",
    "Не удалось выполнить действие. Проверьте соединение и повторите попытку."
  ],
  "Kayıt içeren mağazanın para birimi değiştirilemez.": [
    "Qeydləri olan mağazanın valyutası dəyişdirilə bilməz.",
    "The currency of a store with records cannot be changed.",
    "Нельзя изменить валюту магазина, в котором есть записи."
  ],
  "Klasör adı girin.": [
    "Qovluq adı daxil edin.",
    "Enter a folder name.",
    "Введите название папки."
  ],
  "Klasör bulunamadı.": [
    "Qovluq tapılmadı.",
    "Folder not found.",
    "Папка не найдена."
  ],
  "Mağaza adı ve domaini girin.": [
    "Mağaza adı və domeni daxil edin.",
    "Enter the store name and domain.",
    "Введите название и домен магазина."
  ],
  "Mağaza bulunamadı.": [
    "Mağaza tapılmadı.",
    "Store not found.",
    "Магазин не найден."
  ],
  "Mağaza oluşturulamadı.": [
    "Mağaza yaradıla bilmədi.",
    "Could not create store.",
    "Не удалось создать магазин."
  ],
  "Rapor için en az bir mağaza seçin.": [
    "Hesabat üçün ən azı bir mağaza seçin.",
    "Select at least one store for the report.",
    "Выберите хотя бы один магазин для отчёта."
  ],
  "Reklam gideri için en az bir kategori seçin.": [
    "Reklam xərci üçün ən azı bir kateqoriya seçin.",
    "Select at least one ad expense category.",
    "Выберите хотя бы одну категорию расходов на рекламу."
  ],
  "Reklam gideri kategorisini seçin.": [
    "Reklam xərci kateqoriyasını seçin.",
    "Select the ad expense category.",
    "Выберите категорию расходов на рекламу."
  ],
  "Satış geliri kategorisini seçin.": [
    "Satış gəliri kateqoriyasını seçin.",
    "Select the sales revenue category.",
    "Выберите категорию выручки."
  ],
  "Satış gelirinin hesaplanacağı kategoriyi seçin.": [
    "Satış gəlirinin hesablanacağı kateqoriyanı seçin.",
    "Select the category used to calculate sales revenue.",
    "Выберите категорию для расчёта выручки."
  ],
  "Seçili kategori artık yok": [
    "Seçilmiş kateqoriya artıq yoxdur",
    "The selected category no longer exists",
    "Выбранная категория больше не существует"
  ],
  "Sipariş aşamasını kontrol edin.": [
    "Sifariş mərhələsini yoxlayın.",
    "Check the order stage.",
    "Проверьте этап заказа."
  ],
  "Sipariş bulunamadı.": [
    "Sifariş tapılmadı.",
    "Order not found.",
    "Заказ не найден."
  ],
  "Sipariş teslimata hazır değil.": [
    "Sifariş çatdırılmaya hazır deyil.",
    "Order is not ready for delivery.",
    "Заказ не готов к доставке."
  ],
  "Siparişe bağlı işlemin türü değiştirilemez.": [
    "Sifarişə bağlı əməliyyatın növü dəyişdirilə bilməz.",
    "The type of an order-linked transaction cannot be changed.",
    "Нельзя изменить тип операции, связанной с заказом."
  ],
  "Siparişe en az bir ürün ekleyin.": [
    "Sifarişə ən azı bir məhsul əlavə edin.",
    "Add at least one product to the order.",
    "Добавьте хотя бы один товар в заказ."
  ],
  "Siparişin ürünü bulunamadı.": [
    "Sifarişin məhsulu tapılmadı.",
    "Order product not found.",
    "Товар заказа не найден."
  ],
  "Stok değişimi sıfırdan farklı bir tam sayı olmalıdır.": [
    "Stok dəyişikliyi sıfırdan fərqli tam ədəd olmalıdır.",
    "Stock adjustment must be a non-zero whole number.",
    "Изменение остатка должно быть ненулевым целым числом."
  ],
  "Stok sıfır veya pozitif bir tam sayı olmalıdır.": [
    "Stok sıfır və ya müsbət tam ədəd olmalıdır.",
    "Stock must be zero or a positive whole number.",
    "Остаток должен быть неотрицательным целым числом."
  ],
  "Stok sıfırın altına düşemez.": [
    "Stok sıfırdan aşağı düşə bilməz.",
    "Stock cannot be negative.",
    "Остаток не может быть отрицательным."
  ],
  "Stok takibi yapılan siparişten ürün kaldırılamaz.": [
    "Stok izlənən sifarişdən məhsul silinə bilməz.",
    "Products cannot be removed from a stock-tracked order.",
    "Нельзя удалить товар из заказа с учётом складских остатков."
  ],
  "Stok tutarlarını kontrol edin.": [
    "Stok məbləğlərini yoxlayın.",
    "Check stock amounts.",
    "Проверьте данные об остатках."
  ],
  "Toplam adet geçerli bir tam sayı olmalıdır.": [
    "Ümumi say keçərli tam ədəd olmalıdır.",
    "Total quantity must be a valid whole number.",
    "Общее количество должно быть целым числом."
  ],
  "Ürün adı ve fiyatını kontrol edin.": [
    "Məhsul adı və qiymətini yoxlayın.",
    "Check the product name and price.",
    "Проверьте название и цену товара."
  ],
  "Ürün bu mağazaya ait değil.": [
    "Məhsul bu mağazaya aid deyil.",
    "Product does not belong to this store.",
    "Товар не принадлежит этому магазину."
  ],
  "Ürün bulunamadı.": [
    "Məhsul tapılmadı.",
    "Product not found.",
    "Товар не найден."
  ],
  "Ürünün alış fiyatını girin.": [
    "Məhsulun alış qiymətini daxil edin.",
    "Enter the product purchase price.",
    "Введите закупочную цену товара."
  ],
  "Arama veya dönem filtresini değiştirebilirsiniz.": [
    "Axtarış və ya dövr filtrini dəyişə bilərsiniz.",
    "Try changing the search or date filter.",
    "Попробуйте изменить поиск или период."
  ],
  "Aramanıza uygun mağaza bulunamadı.": [
    "Axtarışınıza uyğun mağaza tapılmadı.",
    "No stores match your search.",
    "Магазины по вашему запросу не найдены."
  ],
  "Aramayı veya stok filtresini değiştirebilirsiniz.": [
    "Axtarışı və ya stok filtrini dəyişə bilərsiniz.",
    "Try changing the search or stock filter.",
    "Попробуйте изменить поиск или фильтр остатков."
  ],
  "Bu dönem için kayıt bulunmuyor.": [
    "Bu dövr üçün qeyd yoxdur.",
    "No entries for this period.",
    "За этот период записей нет."
  ],
  "Bu dönemde gider yok": [
    "Bu dövrdə xərc yoxdur",
    "No expenses in this period",
    "За этот период расходов нет"
  ],
  "Bu dönemde henüz sipariş yok.": [
    "Bu dövrdə hələ sifariş yoxdur.",
    "No orders in this period yet.",
    "За этот период заказов пока нет."
  ],
  "Bu dönemde reklam harcaması yok.": [
    "Bu dövrdə reklam xərci yoxdur.",
    "No ad spend in this period.",
    "За этот период расходов на рекламу нет."
  ],
  "Bu dönemde satış yok": [
    "Bu dövrdə satış yoxdur",
    "No sales in this period",
    "За этот период продаж нет"
  ],
  "Bu dönemde seçili reklam kategorisinde gider yok.": [
    "Bu dövrdə seçilmiş reklam kateqoriyasında xərc yoxdur.",
    "No expenses in the selected ad category for this period.",
    "За этот период в выбранной рекламной категории расходов нет."
  ],
  "Bu dönemde sipariş geliri yok.": [
    "Bu dövrdə sifariş gəliri yoxdur.",
    "No order revenue in this period.",
    "За этот период выручки от заказов нет."
  ],
  "Bu gün için kayıt yok": [
    "Bu gün üçün qeyd yoxdur",
    "No entries for this day",
    "За этот день записей нет"
  ],
  "Bu noktada": [
    "Bu nöqtədə",
    "At this point",
    "В этой точке"
  ],
  "Bu seçim için finans kaydı bulunmuyor.": [
    "Bu seçim üçün maliyyə qeydi yoxdur.",
    "No financial entries for this selection.",
    "По выбранным условиям финансовых записей нет."
  ],
  "Bu türde kategori yok. Kategoriler bölümünden ekleyebilirsiniz.": [
    "Bu növdə kateqoriya yoxdur. Kateqoriyalar bölməsindən əlavə edə bilərsiniz.",
    "No categories of this type. Add one in Categories.",
    "Категорий этого типа нет. Добавьте их в разделе «Категории»."
  ],
  "Bu işlem türü için önce Kategoriler bölümünden bir kategori oluşturun.": [
    "Bu əməliyyat növü üçün əvvəlcə Kateqoriyalar bölməsində kateqoriya yaradın.",
    "Create a category for this transaction type in Categories first.",
    "Сначала создайте категорию для этого типа операции в разделе «Категории»."
  ],
  "Bu klasör boş. Mağazanın Yönet ekranından buraya taşıyabilirsiniz.": [
    "Bu qovluq boşdur. Mağazanı İdarəetmə ekranından buraya köçürə bilərsiniz.",
    "This folder is empty. Move stores here from their Manage screen.",
    "Эта папка пуста. Переместите сюда магазины через экран управления магазином."
  ],
  "Bu mağazada satışa açık ve stokta olan ürün yok. Önce ürün oluşturun veya stok ekleyin.": [
    "Bu mağazada satışa açıq və stokda olan məhsul yoxdur. Əvvəlcə məhsul yaradın və ya stok əlavə edin.",
    "This store has no available products in stock. Create a product or add stock first.",
    "В этом магазине нет доступных для продажи товаров в наличии. Создайте товар или пополните остатки."
  ],
  "Demo eşleştirmesi kaydedildi": [
    "Demo uyğunlaşdırması yadda saxlanıldı",
    "Demo mapping saved",
    "Сопоставление сохранено в деморежиме"
  ],
  "Devam eden sipariş bulunamadı.": [
    "Davam edən sifariş tapılmadı.",
    "No active orders found.",
    "Активных заказов не найдено."
  ],
  "Durum, tarih veya arama filtresini değiştirebilirsiniz.": [
    "Status, tarix və ya axtarış filtrini dəyişə bilərsiniz.",
    "Try changing the status, date or search filter.",
    "Попробуйте изменить статус, дату или поисковый запрос."
  ],
  "Eski kayıt eşleştirildi; ROAS güncellendi": [
    "Köhnə qeyd uyğunlaşdırıldı; ROAS yeniləndi",
    "Legacy entry mapped; ROAS updated",
    "Старая запись сопоставлена; ROAS обновлён"
  ],
  "Eski kayıt eşleştirmelerini kontrol edin.": [
    "Köhnə qeydlərin uyğunlaşdırılmasını yoxlayın.",
    "Check the legacy entry mappings.",
    "Проверьте сопоставления старых записей."
  ],
  "Eşleştirme kaldırıldı": [
    "Uyğunlaşdırma silindi",
    "Mapping removed",
    "Сопоставление удалено"
  ],
  "Eşleştirme kaydedilemedi": [
    "Uyğunlaşdırma yadda saxlanılmadı",
    "Could not save mapping",
    "Не удалось сохранить сопоставление"
  ],
  "Finansa aktarılıyor…": [
    "Maliyyəyə köçürülür…",
    "Posting to finances…",
    "Перенос в финансы…"
  ],
  "Gelir kaydedildi": [
    "Gəlir yadda saxlanıldı",
    "Income saved",
    "Доход сохранён"
  ],
  "Gelir ve giderlerinizi size uygun başlıklarla düzenleyin": [
    "Gəlir və xərclərinizi sizə uyğun başlıqlarla təşkil edin",
    "Organize income and expenses with your own categories",
    "Упорядочивайте доходы и расходы с помощью своих категорий"
  ],
  "Gelir ve reklam kategorilerini seçin.": [
    "Gəlir və reklam kateqoriyalarını seçin.",
    "Select revenue and ad categories.",
    "Выберите категории выручки и рекламы."
  ],
  "Geri dönüş kaydedildi": [
    "Cavab yadda saxlanıldı",
    "Response saved",
    "Ответ сохранён"
  ],
  "Geri dönüş notu güncellendi": [
    "Cavab qeydi yeniləndi",
    "Response note updated",
    "Примечание об ответе обновлено"
  ],
  "Gider kaydedildi": [
    "Xərc yadda saxlanıldı",
    "Expense saved",
    "Расход сохранён"
  ],
  "Gider kaydettiğinizde kategori dağılımını burada görebilirsiniz.": [
    "Xərc qeydə aldığınızda kateqoriya bölgüsünü burada görə bilərsiniz.",
    "The category breakdown will appear here when you add expenses.",
    "После добавления расходов здесь появится разбивка по категориям."
  ],
  "Girilen adet mevcut stoğa eklenir veya stoktan çıkarılır.": [
    "Daxil edilən say mövcud stoka əlavə edilir və ya stokdan çıxılır.",
    "The entered quantity is added to or removed from current stock.",
    "Указанное количество добавляется к остаткам или вычитается из них."
  ],
  "Henüz mağaza yok. Başlamak için Mağaza oluştur düğmesini kullanın.": [
    "Hələ mağaza yoxdur. Başlamaq üçün Mağaza yarat düyməsindən istifadə edin.",
    "No stores yet. Use Create store to get started.",
    "Магазинов пока нет. Нажмите «Создать магазин», чтобы начать."
  ],
  "İptal edilen siparişin ürünleri stoktan düşmez.": [
    "Ləğv edilmiş sifarişin məhsulları stokdan çıxılmır.",
    "Cancelled orders do not reduce stock.",
    "Товары отменённого заказа не списываются со склада."
  ],
  "İptal ediliyor…": [
    "Ləğv edilir…",
    "Cancelling…",
    "Отмена…"
  ],
  "İşlem adı, tutar ve kategoriyi kontrol edin.": [
    "Əməliyyat adı, məbləğ və kateqoriyanı yoxlayın.",
    "Check the transaction name, amount and category.",
    "Проверьте название, сумму и категорию операции."
  ],
  "İşlem adı, tutar, tarih ve kategoriyi kontrol edin.": [
    "Əməliyyat adı, məbləğ, tarix və kateqoriyanı yoxlayın.",
    "Check the transaction name, amount, date and category.",
    "Проверьте название, сумму, дату и категорию операции."
  ],
  "İşlem demo modunda güncellendi; değişiklikler bu oturumda geçerli.": [
    "Əməliyyat demo rejimində yeniləndi; dəyişikliklər bu sessiyada keçərlidir.",
    "Transaction updated in demo mode; changes apply to this session.",
    "Операция обновлена в деморежиме; изменения действуют в этом сеансе."
  ],
  "İşlem güncellendi": [
    "Əməliyyat yeniləndi",
    "Transaction updated",
    "Операция обновлена"
  ],
  "Kargo için siparişte kayıtlı tutar kullanılır.": [
    "Çatdırılma üçün sifarişdə qeydə alınmış məbləğ istifadə olunur.",
    "Shipping uses the amount recorded in the order.",
    "Для доставки используется сумма, указанная в заказе."
  ],
  "Kategori adı, türü ve rapor rengini güncelleyin.": [
    "Kateqoriya adını, növünü və hesabat rəngini yeniləyin.",
    "Update the category name, type and report color.",
    "Измените название, тип и цвет категории в отчёте."
  ],
  "Kategori güncellendi": [
    "Kateqoriya yeniləndi",
    "Category updated",
    "Категория обновлена"
  ],
  "Kategori oluşturuldu": [
    "Kateqoriya yaradıldı",
    "Category created",
    "Категория создана"
  ],
  "Kategori seçin": [
    "Kateqoriya seçin",
    "Select category",
    "Выберите категорию"
  ],
  "Kaydı oluştur": [
    "Qeyd yarat",
    "Create entry",
    "Создать запись"
  ],
  "Kısa bir açıklama ekleyin...": [
    "Qısa açıqlama əlavə edin...",
    "Add a short description...",
    "Добавьте краткое описание..."
  ],
  "Kişiye yazıldı olarak işaretlendi": [
    "Müştəriyə yazıldı kimi işarələndi",
    "Marked as contacted",
    "Отмечено как «Связались»"
  ],
  "Klasör kaydedildi": [
    "Qovluq yadda saxlanıldı",
    "Folder saved",
    "Папка сохранена"
  ],
  "Klasör satış adetleri": [
    "Qovluq satış sayları",
    "Folder sales counts",
    "Количество продаж по папке"
  ],
  "Klasör silindi; mağazalar klasörsüz gruba taşındı": [
    "Qovluq silindi; mağazalar qovluqsuz qrupa köçürüldü",
    "Folder deleted; stores moved to Unfiled",
    "Папка удалена; магазины перемещены в группу «Без папки»"
  ],
  "Klasörlere göre satış adedi": [
    "Qovluqlar üzrə satış sayı",
    "Sales count by folder",
    "Количество продаж по папкам"
  ],
  "Konum ve kargo bilgisi güncellendi": [
    "Məkan və çatdırılma məlumatı yeniləndi",
    "Location and shipping details updated",
    "Данные адреса и доставки обновлены"
  ],
  "Konum ve kargo bilgisi kaydedildi": [
    "Məkan və çatdırılma məlumatı yadda saxlanıldı",
    "Location and shipping details saved",
    "Данные адреса и доставки сохранены"
  ],
  "Mağaza güncellendi": [
    "Mağaza yeniləndi",
    "Store updated",
    "Магазин обновлён"
  ],
  "Mağaza oluşturuldu": [
    "Mağaza yaradıldı",
    "Store created",
    "Магазин создан"
  ],
  "Mağaza satış adetleri": [
    "Mağaza satış sayları",
    "Store sales counts",
    "Количество продаж магазина"
  ],
  "Mağaza ve bağlı kayıtları silindi": [
    "Mağaza və bağlı qeydlər silindi",
    "Store and linked records deleted",
    "Магазин и связанные записи удалены"
  ],
  "Mağazalara göre satış adedi": [
    "Mağazalar üzrə satış sayı",
    "Sales count by store",
    "Количество продаж по магазинам"
  ],
  "Müşteri reddetti, ulaşılamadı...": [
    "Müştəri imtina etdi, əlaqə saxlanılmadı...",
    "Customer declined, unreachable...",
    "Клиент отказался, не удалось связаться..."
  ],
  "Müşteri, ürün, sipariş tutarı ve kargo giderini kontrol edin.": [
    "Müştəri, məhsul, sifariş məbləği və çatdırılma xərcini yoxlayın.",
    "Check the customer, product, order amount and shipping cost.",
    "Проверьте клиента, товар, сумму заказа и стоимость доставки."
  ],
  "Müşterinin cevabı, talebi veya konuşma özeti...": [
    "Müştərinin cavabı, tələbi və ya söhbətin xülasəsi...",
    "Customer response, request or conversation summary...",
    "Ответ клиента, запрос или краткое содержание разговора..."
  ],
  "Oluşturuluyor…": [
    "Yaradılır…",
    "Creating…",
    "Создание…"
  ],
  "Örn. Aylin Məmmədova": [
    "Məs. Aylin Məmmədova",
    "e.g. Aylin Məmmədova",
    "Напр. Айлин Мамедова"
  ],
  "Örn. CANTA-01": [
    "Məs. CANTA-01",
    "e.g. BAG-01",
    "Напр. BAG-01"
  ],
  "Örn. Influencer reklamları": [
    "Məs. İnfluenser reklamları",
    "e.g. Influencer ads",
    "Напр. Реклама у блогеров"
  ],
  "Örn. Meta reklam harcaması": [
    "Məs. Meta reklam xərci",
    "e.g. Meta ad spend",
    "Напр. Расходы на рекламу Meta"
  ],
  "Örn. North Atelier": [
    "Məs. North Atelier",
    "e.g. North Atelier",
    "Напр. North Atelier"
  ],
  "Örn. Shopify satışları": [
    "Məs. Shopify satışları",
    "e.g. Shopify sales",
    "Напр. Продажи Shopify"
  ],
  "Örn. Siyah deri çanta": [
    "Məs. Qara dəri çanta",
    "e.g. Black leather bag",
    "Напр. Чёрная кожаная сумка"
  ],
  "Örneğin: Türkiye mağazaları, Azerbaycan mağazaları.": [
    "Məsələn: Türkiyə mağazaları, Azərbaycan mağazaları.",
    "For example: Türkiye stores, Azerbaijan stores.",
    "Например: Магазины Турции, Магазины Азербайджана."
  ],
  "Rapor başlangıç tarihi": [
    "Hesabat başlanğıc tarixi",
    "Report start date",
    "Дата начала отчёта"
  ],
  "Rapor bitiş tarihi": [
    "Hesabat bitmə tarixi",
    "Report end date",
    "Дата окончания отчёта"
  ],
  "Rapor kategorisi": [
    "Hesabat kateqoriyası",
    "Report category",
    "Категория отчёта"
  ],
  "Raporlarda kullanacağınız özel bir gelir veya gider başlığı ekleyin.": [
    "Hesabatlarda istifadə edəcəyiniz xüsusi gəlir və ya xərc başlığı əlavə edin.",
    "Add a custom income or expense category for reports.",
    "Добавьте собственную категорию дохода или расхода для отчётов."
  ],
  "ROAS ayarları demo oturumunda kaydedildi": [
    "ROAS ayarları demo sessiyasında yadda saxlanıldı",
    "ROAS settings saved for this demo session",
    "Настройки ROAS сохранены для демосеанса"
  ],
  "ROAS ayarları kaydedildi": [
    "ROAS ayarları yadda saxlanıldı",
    "ROAS settings saved",
    "Настройки ROAS сохранены"
  ],
  "Satış adedi sipariş durumu": [
    "Satış sayı üçün sifariş statusu",
    "Order status for sales count",
    "Статус заказа для подсчёта продаж"
  ],
  "Seçilen grafik türünde işlem bulunamadı.": [
    "Seçilmiş qrafik növü üçün əməliyyat tapılmadı.",
    "No transactions for the selected chart type.",
    "Для выбранного типа графика операций нет."
  ],
  "Shopify mağazanız için ayrı bir finans çalışma alanı oluşturun.": [
    "Shopify mağazanız üçün ayrıca maliyyə iş sahəsi yaradın.",
    "Create a separate finance workspace for your Shopify store.",
    "Создайте отдельное финансовое пространство для вашего магазина Shopify."
  ],
  "Sipariş / manuel satış": [
    "Sifariş / əl ilə satış",
    "Order / manual sale",
    "Заказ / продажа вручную"
  ],
  "Sipariş başına 4 ₼ kargo + 1 ₼ paket dahil": [
    "Hər sifarişə 4 ₼ çatdırılma + 1 ₼ qablaşdırma daxildir",
    "Includes 4 ₼ shipping + 1 ₼ packaging per order",
    "Включено на заказ: 4 ₼ доставка + 1 ₼ упаковка"
  ],
  "Sipariş bazında maliyet ve başa baş ROAS": [
    "Sifariş üzrə maya dəyəri və başabaş ROAS",
    "Cost and break-even ROAS per order",
    "Себестоимость и ROAS безубыточности по заказам"
  ],
  "Sipariş demo modunda güncellendi; değişiklikler bu oturumda geçerli.": [
    "Sifariş demo rejimində yeniləndi; dəyişikliklər bu sessiyada keçərlidir.",
    "Order updated in demo mode; changes apply to this session.",
    "Заказ обновлён в деморежиме; изменения действуют в этом сеансе."
  ],
  "Sipariş demo modunda silindi; değişiklikler bu oturumda geçerli.": [
    "Sifariş demo rejimində silindi; dəyişikliklər bu sessiyada keçərlidir.",
    "Order deleted in demo mode; changes apply to this session.",
    "Заказ удалён в деморежиме; изменения действуют в этом сеансе."
  ],
  "Sipariş iptal edildi": [
    "Sifariş ləğv edildi",
    "Order cancelled",
    "Заказ отменён"
  ],
  "Sipariş kaydedilince her ürün kendi stoğundan düşülür.": [
    "Sifariş yadda saxlanıldıqda hər məhsul öz stokundan çıxılır.",
    "Each product is deducted from its stock when the order is saved.",
    "После сохранения заказа каждый товар списывается со своего остатка."
  ],
  "Sipariş oluşturmak için ilk ürününüzü ekleyin.": [
    "Sifariş yaratmaq üçün ilk məhsulunuzu əlavə edin.",
    "Add your first product to create an order.",
    "Добавьте первый товар, чтобы создать заказ."
  ],
  "Sipariş oluşturuldu; stok düşüldü": [
    "Sifariş yaradıldı; stok azaldıldı",
    "Order created; stock deducted",
    "Заказ создан; остатки списаны"
  ],
  "Sipariş tamamlandı; gelir ve kargo finansa aktarıldı": [
    "Sifariş tamamlandı; gəlir və çatdırılma maliyyəyə köçürüldü",
    "Order completed; revenue and shipping posted to finances",
    "Заказ завершён; выручка и доставка перенесены в финансы"
  ],
  "Sipariş ve bağlı finans kayıtları güncellendi": [
    "Sifariş və bağlı maliyyə qeydləri yeniləndi",
    "Order and linked financial entries updated",
    "Заказ и связанные финансовые записи обновлены"
  ],
  "Sipariş ve bağlı finans kayıtları silindi": [
    "Sifariş və bağlı maliyyə qeydləri silindi",
    "Order and linked financial entries deleted",
    "Заказ и связанные финансовые записи удалены"
  ],
  "Sipariş ve finans takibine başlamak için ilk mağazanızı oluşturun.": [
    "Sifariş və maliyyə izləməsinə başlamaq üçün ilk mağazanızı yaradın.",
    "Create your first store to start tracking orders and finances.",
    "Создайте первый магазин, чтобы начать учёт заказов и финансов."
  ],
  "Stok güncellendi": [
    "Stok yeniləndi",
    "Stock updated",
    "Остатки обновлены"
  ],
  "Şehir, bölge veya teslimat notu...": [
    "Şəhər, rayon və ya çatdırılma qeydi...",
    "City, region or delivery note...",
    "Город, район или примечание к доставке..."
  ],
  "Teslim edilen sipariş": [
    "Çatdırılmış sifariş",
    "Delivered order",
    "Доставленный заказ"
  ],
  "Teslimat bilgisini ve bu siparişe ait kargo giderini kaydedin.": [
    "Çatdırılma məlumatını və bu sifarişin çatdırılma xərcini yadda saxlayın.",
    "Save delivery details and shipping costs for this order.",
    "Сохраните данные доставки и её стоимость для этого заказа."
  ],
  "Tüm mağazalarda stokta bağlı para": [
    "Bütün mağazaların stokuna bağlı vəsait",
    "Money tied up in stock across all stores",
    "Средства в запасах всех магазинов"
  ],
  "Tüm mağazaların mevcut stokları. Para birimleri ayrı hesaplanır.": [
    "Bütün mağazaların mövcud stokları. Valyutalar ayrı hesablanır.",
    "Current stock across all stores. Currencies are calculated separately.",
    "Текущие остатки всех магазинов. Валюты рассчитываются отдельно."
  ],
  "Tümü": [
    "Hamısı",
    "All",
    "Все"
  ],
  "Ürün alış fiyatlarını gir": [
    "Məhsulların alış qiymətlərini daxil et",
    "Enter product purchase prices",
    "Указать закупочные цены товаров"
  ],
  "Ürün güncellendi": [
    "Məhsul yeniləndi",
    "Product updated",
    "Товар обновлён"
  ],
  "Ürün oluşturuldu": [
    "Məhsul yaradıldı",
    "Product created",
    "Товар создан"
  ],
  "Yanlış girilen bilgileri düzeltip değişiklikleri kaydedin.": [
    "Yanlış daxil edilmiş məlumatları düzəldib dəyişiklikləri yadda saxlayın.",
    "Correct the details and save your changes.",
    "Исправьте данные и сохраните изменения."
  ],
  "Yukarıdaki menüden bir veya birkaç mağaza ekleyebilirsiniz.": [
    "Yuxarıdakı menyudan bir və ya bir neçə mağaza əlavə edə bilərsiniz.",
    "Add one or more stores from the menu above.",
    "Добавьте один или несколько магазинов через меню выше."
  ],
  "gider": [
    "xərc",
    "expense",
    "расход"
  ],
  "gelir kaydı (": [
    "gəlir qeydi (",
    "income entries (",
    "записей о доходах ("
  ],
  "kaydı bulunmuyor.": [
    "qeydi yoxdur.",
    "entries found.",
    "записей нет."
  ],
  "mağaza ·": [
    "mağaza ·",
    "stores ·",
    "магазинов ·"
  ],
  "sipariş ·": [
    "sifariş ·",
    "orders ·",
    "заказов ·"
  ],
  "ürün ·": [
    "məhsul ·",
    "products ·",
    "товаров ·"
  ],
  "mağaza seçili": [
    "mağaza seçilib",
    "stores selected",
    "магазинов выбрано"
  ],
  "· ürün bulunamadı": [
    "· məhsul tapılmadı",
    "· product not found",
    "· товар не найден"
  ],
  "· {0} manuel satış kaydı": [
    "· {0} əl ilə satış qeydi",
    "· {0} manual sales entries",
    "· Продаж вручную: {0}"
  ],
  "· {0} satılan ürün": [
    "· {0} satılmış məhsul",
    "· {0} products sold",
    "· Продано товаров: {0}"
  ],
  "işlem · Detayları görmek için açın": [
    "əməliyyat · Təfərrüatlar üçün açın",
    "transactions · Open for details",
    "операций · Открыть подробности"
  ],
  "← Hesaba dön": [
    "← Hesaba qayıt",
    "← Back to account",
    "← Назад к счёту"
  ],
  ". Alış maliyeti, her ürünün alış fiyatı × adedidir.": [
    ". Alış xərci hər məhsulun alış qiyməti × sayıdır.",
    ". Purchase cost is each product’s purchase price × quantity.",
    ". Закупочная стоимость — цена закупки каждого товара × количество."
  ],
  ") için ürün/adet eşleştirmesi gerekiyor. Eski manuel satışları aşağıdan eşleştirebilirsiniz.": [
    ") üçün məhsul/say uyğunlaşdırması tələb olunur. Köhnə əl ilə satışları aşağıdan uyğunlaşdıra bilərsiniz.",
    ") need product/quantity mapping. Map legacy manual sales below.",
    ") требуют сопоставления товара и количества. Сопоставьте старые ручные продажи ниже."
  ],
  ") tercihinizle ROAS dışında tutuluyor. Gelir-gider kayıtları korunur.": [
    ") seçiminizə əsasən ROAS-dan kənar saxlanılır. Gəlir-xərc qeydləri qorunur.",
    ") are excluded from ROAS by your choice. Income and expense entries are retained.",
    ") исключены из ROAS по вашему выбору. Записи доходов и расходов сохраняются."
  ],
  "9.000 satışta %10 kâr ve 1.000 satışta %50 kâr: toplam satış 10.000, toplam kâr 1.400, toplam kârlılık %14 olur. Büyük satış hacmine sahip mağazanın etkisi daha fazladır.": [
    "9.000 satışda 10% mənfəət və 1.000 satışda 50% mənfəət: ümumi satış 10.000, ümumi mənfəət 1.400, ümumi mənfəətlilik 14% olur. Satış həcmi böyük mağazanın təsiri daha çoxdur.",
    "A 10% margin on 9,000 in sales and 50% on 1,000 gives 10,000 total sales, 1,400 profit and a 14% overall margin. Stores with more sales have more influence.",
    "Маржа 10% при продажах 9 000 и 50% при продажах 1 000 дают 10 000 продаж, 1 400 прибыли и общую маржу 14%. Магазины с большим объёмом продаж влияют сильнее."
  ],
  "Alış fiyatına kargo ve paket eklemeyin. ROAS hesabı AZN siparişlerine bir kez 4 ₼ kargo ve 1 ₼ paket ekler.": [
    "Alış qiymətinə çatdırılma və qablaşdırma əlavə etməyin. ROAS hesabı AZN sifarişlərinə bir dəfə 4 ₼ çatdırılma və 1 ₼ qablaşdırma əlavə edir.",
    "Do not include shipping or packaging in the purchase price. ROAS adds 4 ₼ shipping and 1 ₼ packaging once per AZN order.",
    "Не включайте доставку и упаковку в закупочную цену. Расчёт ROAS добавляет 4 ₼ доставки и 1 ₼ упаковки один раз на заказ в AZN."
  ],
  "Alış fiyatlarını Ürünler ve stok bölümünde girin. Başa baş ROAS, her siparişin ürünleri, kargosu ve paketi üzerinden otomatik hesaplanır. Ortalama satış fiyatı veya maliyet girmeniz gerekmez.": [
    "Alış qiymətlərini Məhsullar və stok bölməsində daxil edin. Başabaş ROAS hər sifarişin məhsulları, çatdırılması və qablaşdırması əsasında avtomatik hesablanır. Orta satış qiyməti və ya xərc daxil etmək lazım deyil.",
    "Enter purchase prices in Products and stock. Break-even ROAS is calculated automatically from each order’s products, shipping and packaging. No average sale price or cost is needed.",
    "Укажите закупочные цены в разделе «Товары и склад». ROAS безубыточности рассчитывается по товарам, доставке и упаковке каждого заказа. Среднюю цену продажи или себестоимость вводить не нужно."
  ],
  "Aynı siparişteki ürünler birlikte gönderildiyse 1 paket seçin. Eski bir manuel kayıt birden fazla ayrı siparişi topluyorsa gönderilen paket sayısını girin.": [
    "Eyni sifarişdəki məhsullar birlikdə göndərilibsə 1 bağlama seçin. Köhnə əl ilə qeyd bir neçə ayrı sifarişi birləşdirirsə göndərilən bağlama sayını daxil edin.",
    "Choose 1 parcel if the order’s products were shipped together. If a legacy entry combines separate orders, enter the number of parcels sent.",
    "Выберите 1 посылку, если товары заказа отправлялись вместе. Если старая запись объединяет отдельные заказы, укажите число отправленных посылок."
  ],
  "Bu gider henüz finansa eklenmez. Sipariş teslim edilince veya iptal sırasında siz onaylarsanız giderlere yansır.": [
    "Bu xərc hələ maliyyəyə əlavə edilmir. Sifariş çatdırıldıqda və ya ləğv zamanı təsdiqləsəniz xərclərə əlavə olunur.",
    "This cost is not posted yet. It is posted on delivery, or on cancellation if you confirm it.",
    "Этот расход пока не учитывается в финансах. Он будет проведён при доставке или при отмене с вашим подтверждением."
  ],
  "Bu işlem siparişi kapatır ve finans kayıtlarını oluşturur.": [
    "Bu əməliyyat sifarişi bağlayır və maliyyə qeydlərini yaradır.",
    "This closes the order and creates financial entries.",
    "Это действие закрывает заказ и создаёт финансовые записи."
  ],
  "Bu kayıt bir siparişe bağlıdır; işlem türü sabittir. Tutar değişikliği ilgili siparişe de yansır.": [
    "Bu qeyd sifarişə bağlıdır; əməliyyat növü sabitdir. Məbləğ dəyişikliyi həmin sifarişə də tətbiq olunur.",
    "This entry is linked to an order; its type is fixed. Amount changes also update the order.",
    "Запись связана с заказом; её тип изменить нельзя. Изменение суммы также обновит заказ."
  ],
  "Çizgi, ROAS hesaplanan dönemleri birleştirir. Reklam harcaması olmayan dönemlerin detayında ROAS “—” olarak gösterilir.": [
    "Xətt ROAS hesablanan dövrləri birləşdirir. Reklam xərci olmayan dövrlərin təfərrüatında ROAS “—” göstərilir.",
    "The line connects periods with a calculated ROAS. Periods without ad spend show “—” in their details.",
    "Линия соединяет периоды с рассчитанным ROAS. Для периодов без расходов на рекламу в подробностях отображается «—»."
  ],
  "Detaylar için noktaların üzerine gelin veya grafiğe dokunun. Her dönemin ROAS’ı, seçili mağazaların toplam satış geliri / toplam reklam harcamasıdır.": [
    "Təfərrüatlar üçün nöqtələrin üzərinə gəlin və ya qrafikə toxunun. Hər dövrün ROAS-ı seçilmiş mağazaların ümumi satış gəliri / ümumi reklam xərcidir.",
    "Hover over points or tap the chart for details. Each period’s ROAS is total sales revenue / total ad spend for the selected stores.",
    "Наведите курсор на точку или нажмите на график. ROAS периода — общая выручка / общие расходы на рекламу выбранных магазинов."
  ],
  "Eksik maliyetler sıfır sayılmaz; mağazalar toplamdan çıkarılmaz. Mağazayı açarak ROAS ayarlarını ve ürün maliyetlerini tamamlayabilirsiniz.": [
    "Çatışmayan xərclər sıfır sayılmır; mağazalar ümumi hesabdan çıxarılmır. Mağazanı açıb ROAS ayarlarını və məhsul xərclərini tamamlaya bilərsiniz.",
    "Missing costs are not treated as zero and stores are not excluded from totals. Open a store to complete its ROAS settings and product costs.",
    "Отсутствующая себестоимость не считается нулевой, магазины не исключаются из итогов. Откройте магазин и заполните настройки ROAS и закупочные цены."
  ],
  "Eksik maliyetler sıfır sayılmaz. ROAS gösterilir; kâr ve başa baş eşiği bilgiler tamamlanınca hesaplanır.": [
    "Çatışmayan xərclər sıfır sayılmır. ROAS göstərilir; mənfəət və başabaş həddi məlumatlar tamamlandıqda hesablanır.",
    "Missing costs are not treated as zero. ROAS is shown; profit and break-even are calculated once details are complete.",
    "Отсутствующая себестоимость не считается нулевой. ROAS отображается; прибыль и порог безубыточности появятся после заполнения данных."
  ],
  "Eldeki ürünlere bağlı alış maliyeti. Satışa kapalı ürünlerin stokları da dahildir. Arama ve liste filtresi bu toplamı değiştirmez.": [
    "Mövcud məhsulların alış dəyəri. Satışa bağlı məhsulların stokları da daxildir. Axtarış və siyahı filtri bu cəmi dəyişmir.",
    "Purchase value of stock on hand, including products unavailable for sale. Search and list filters do not change this total.",
    "Закупочная стоимость текущих запасов, включая товары, снятые с продажи. Поиск и фильтры списка не меняют эту сумму."
  ],
  "Eski kayıt için bu mağazadan ürün veya aynı para biriminde geçerli bir maliyet kaynağı, adet ve paket sayısı seçin.": [
    "Köhnə qeyd üçün bu mağazadan məhsul və ya eyni valyutada keçərli xərc mənbəyi, say və bağlama sayı seçin.",
    "For the legacy entry, select a product from this store or a valid cost source in the same currency, plus quantity and parcel count.",
    "Для старой записи выберите товар магазина или допустимый источник себестоимости в той же валюте, количество и число посылок."
  ],
  "eski kayıt, açık adet bilgisi ve stok alış fiyatları veya kaydettiğiniz eşleştirmelerle hesaplandı. Eski ürün bağlantısı olmayan kayıtlarda mağazadaki tüm ürünlerin alış fiyatı aynıysa ortak fiyat kullanılır.": [
    "köhnə qeyd açıq say məlumatı və stok alış qiymətləri və ya saxladığınız uyğunlaşdırmalarla hesablandı. Məhsul bağlantısı olmayan qeydlərdə mağazanın bütün məhsullarının alış qiyməti eynidirsə ortaq qiymət istifadə olunur.",
    "legacy entries were calculated using explicit quantities and stock purchase prices or saved mappings. Unlinked entries use a common price when all store products share the same purchase price.",
    "старых записей рассчитано по указанным количествам и закупочным ценам или сохранённым сопоставлениям. Для записей без товара используется общая цена, если она одинакова у всех товаров магазина."
  ],
  "Gelen cevabı veya önemli detayları siparişe not edin.": [
    "Gələn cavabı və ya vacib təfərrüatları sifarişə qeyd edin.",
    "Note the response or important details on the order.",
    "Запишите ответ или важные подробности в заказе."
  ],
  "Gönderilen her pakete, ürün sayısından bağımsız 4 ₼ kargo ve 1 ₼ paket gideri eklenir.": [
    "Göndərilən hər bağlamaya məhsul sayından asılı olmayaraq 4 ₼ çatdırılma və 1 ₼ qablaşdırma xərci əlavə olunur.",
    "Each parcel adds 4 ₼ shipping and 1 ₼ packaging, regardless of product count.",
    "К каждой посылке добавляется 4 ₼ доставки и 1 ₼ упаковки независимо от числа товаров."
  ],
  "Grafik için seçili mağazaların satış ve reklam kategorilerini tamamlayın.": [
    "Qrafik üçün seçilmiş mağazaların satış və reklam kateqoriyalarını tamamlayın.",
    "Complete sales and ad categories for the selected stores to show the chart.",
    "Чтобы построить график, заполните категории продаж и рекламы выбранных магазинов."
  ],
  "Grafikte seçilen günün tüm": [
    "Qrafikdə seçilmiş günün bütün",
    "All entries for the selected day:",
    "Все записи за выбранный на графике день:"
  ],
  "Grafikteki bu noktaya dahil edilen kayıtlar. Seçili mağaza, dönem, kategori ve para birimi filtreleri uygulanır.": [
    "Qrafikdəki bu nöqtəyə daxil edilən qeydlər. Seçilmiş mağaza, dövr, kateqoriya və valyuta filtrləri tətbiq olunur.",
    "Entries included at this chart point. Selected store, period, category and currency filters apply.",
    "Записи, включённые в эту точку графика. Применены фильтры магазинов, периода, категории и валюты."
  ],
  "Her sipariş bir satıştır; paket siparişler de tek sayılır. Farklı para birimlerindeki mağazaların adetleri birlikte toplanır. İptalleri dahil etmek için Filtreler bölümünü kullanın.": [
    "Hər sifariş bir satışdır; paket sifarişlər də bir sayılır. Fərqli valyutalı mağazaların sayları birlikdə toplanır. Ləğvləri daxil etmək üçün Filtrlər bölməsindən istifadə edin.",
    "Each order counts as one sale, including bundles. Counts are combined across currencies. Use Filters to include cancellations.",
    "Каждый заказ считается одной продажей, включая комплекты. Количество суммируется независимо от валюты. Для включения отмен используйте фильтры."
  ],
  "Mağaza ve ona ait tüm ürünler, siparişler, finans işlemleri ve kategoriler kalıcı olarak silinir. Bu işlem geri alınamaz.": [
    "Mağaza və ona aid bütün məhsullar, sifarişlər, maliyyə əməliyyatları və kateqoriyalar həmişəlik silinir. Bu əməliyyat geri qaytarıla bilməz.",
    "The store and all its products, orders, financial transactions and categories will be permanently deleted. This cannot be undone.",
    "Магазин, все его товары, заказы, финансовые операции и категории будут удалены навсегда. Это действие нельзя отменить."
  ],
  "Paket indirimi için sipariş tutarını değiştirebilirsiniz.": [
    "Paket endirimi üçün sifariş məbləğini dəyişə bilərsiniz.",
    "Adjust the order amount for a bundle discount.",
    "Измените сумму заказа для скидки на комплект."
  ],
  "Paket siparişinin ürünlerini satır bazında düzenleyin.": [
    "Paket sifarişinin məhsullarını sətir üzrə redaktə edin.",
    "Edit bundle products one row at a time.",
    "Редактируйте товары комплекта построчно."
  ],
  "Reklam harcaması dönem toplamından düşülür. Aşağıdaki katkı, reklam öncesi tutardır.": [
    "Reklam xərci dövr cəmindən çıxılır. Aşağıdakı töhfə reklamdan əvvəlki məbləğdir.",
    "Ad spend is deducted from the period total. The contribution below is before advertising.",
    "Расходы на рекламу вычитаются из итога периода. Вклад ниже указан до рекламы."
  ],
  "ROAS ve kârlılık yalnızca seçtiğiniz mağazalardan hesaplanır. Seçimi değiştirdiğinizde tüm toplamlar anında güncellenir.": [
    "ROAS və mənfəətlilik yalnız seçdiyiniz mağazalar üzrə hesablanır. Seçimi dəyişdikdə bütün cəmlər dərhal yenilənir.",
    "ROAS and profitability use only selected stores. All totals update immediately when the selection changes.",
    "ROAS и рентабельность рассчитываются только по выбранным магазинам. Итоги обновляются сразу при изменении выбора."
  ],
  "Satılan ürünlerin alış fiyatları, sipariş kargosu, paket ve seçili reklam harcaması.": [
    "Satılmış məhsulların alış qiymətləri, sifariş çatdırılması, qablaşdırma və seçilmiş reklam xərci.",
    "Purchase prices of sold products, order shipping, packaging and selected ad spend.",
    "Закупочные цены проданных товаров, доставка заказов, упаковка и выбранные расходы на рекламу."
  ],
  "Seçili mağazaların satış geliri, satış payı, reklam harcaması, ROAS, ürün kârı, kâr marjı ve toplam kârlılığa katkısı": [
    "Seçilmiş mağazaların satış gəliri, satış payı, reklam xərci, ROAS, məhsul mənfəəti, mənfəət marjası və ümumi mənfəətliliyə töhfəsi",
    "Sales revenue, sales share, ad spend, ROAS, product profit, profit margin and contribution to overall profitability for selected stores",
    "Выручка, доля продаж, реклама, ROAS, прибыль от товаров, маржа и вклад в общую рентабельность выбранных магазинов"
  ],
  "Sipariş gelire yansımaz ve düşülen stok geri eklenir. Kargo masrafını giderlere ekleyebilirsiniz.": [
    "Sifariş gəlirə daxil edilmir və çıxılmış stok geri əlavə olunur. Çatdırılma xərcini xərclərə əlavə edə bilərsiniz.",
    "The order will not count as revenue and deducted stock will be restored. You can add shipping to expenses.",
    "Заказ не учитывается в выручке, списанные остатки восстанавливаются. Доставку можно добавить в расходы."
  ],
  "Sipariş geliri − satılan ürünlerin alış maliyeti − sipariş kargosu − paket − reklam. Kâr marjı, bu kârın sipariş gelirine oranıdır.": [
    "Sifariş gəliri − satılmış məhsulların alış xərci − sifariş çatdırılması − qablaşdırma − reklam. Mənfəət marjası bu mənfəətin sifariş gəlirinə nisbətidir.",
    "Order revenue − purchase cost of sold products − shipping − packaging − ads. Profit margin is this profit divided by order revenue.",
    "Выручка заказов − закупочная стоимость проданных товаров − доставка − упаковка − реклама. Маржа — отношение этой прибыли к выручке заказов."
  ],
  "Sipariş teslim edildiyse değişen kargo tutarı finans kayıtlarında da otomatik güncellenir.": [
    "Sifariş çatdırılıbsa dəyişmiş çatdırılma məbləği maliyyə qeydlərində də avtomatik yenilənir.",
    "For delivered orders, shipping amount changes automatically update financial entries too.",
    "Для доставленных заказов изменение стоимости доставки автоматически обновляет финансовые записи."
  ],
  "Sipariş ve ona bağlı gelir/kargo gideri kayıtları silinir. Düşülen stok geri eklenir. Bu işlem geri alınamaz.": [
    "Sifariş və ona bağlı gəlir/çatdırılma xərc qeydləri silinir. Çıxılmış stok geri əlavə olunur. Bu əməliyyat geri qaytarıla bilməz.",
    "The order and linked revenue/shipping entries will be deleted. Deducted stock will be restored. This cannot be undone.",
    "Заказ и связанные записи выручки и доставки будут удалены. Списанные остатки восстановятся. Это действие нельзя отменить."
  ],
  "Siparişi ilk kayıttan teslimata kadar takip edin; teslim edilenler otomatik olarak finansa işlensin.": [
    "Sifarişi ilk qeyddən çatdırılmaya qədər izləyin; çatdırılanlar avtomatik maliyyəyə işlənsin.",
    "Track orders from creation to delivery; delivered orders are automatically posted to finances.",
    "Отслеживайте заказы от создания до доставки; доставленные заказы автоматически учитываются в финансах."
  ],
  "Siparişin geldiği güne göre sayılır. Teslimat bekleyenler de dahildir.": [
    "Sifarişin gəldiyi günə görə sayılır. Çatdırılma gözləyənlər də daxildir.",
    "Counted by the day the order was received, including orders awaiting delivery.",
    "Учитываются по дате получения заказа, включая ожидающие доставки."
  ],
  "Stok değişikliklerini “Stok ekle / düzelt” ile yapın. Alış fiyatı değiştiğinde geçmiş siparişlerin maliyeti ve başa baş ROAS hesabı da güncellenir. Alış fiyatı yalnızca üründe tutulur.": [
    "Stok dəyişikliklərini “Stok əlavə et / düzəlt” ilə edin. Alış qiyməti dəyişdikdə keçmiş sifarişlərin xərci və başabaş ROAS da yenilənir. Alış qiyməti yalnız məhsulda saxlanılır.",
    "Use “Add / adjust stock” for stock changes. Changing a purchase price also updates historical order costs and break-even ROAS. The purchase price is stored only on the product.",
    "Меняйте остатки через «Пополнить / скорректировать». Изменение закупочной цены обновляет себестоимость прошлых заказов и ROAS безубыточности. Цена хранится только в товаре."
  ],
  "Tablodaki katkı puanı = mağaza kârı / toplam satış geliri × 100. Katkı puanlarının toplamı, üstteki kârlılık oranıdır. Satışı olmayan mağazanın reklam zararı da hesaba katılır.": [
    "Cədvəldəki töhfə balı = mağaza mənfəəti / ümumi satış gəliri × 100. Töhfə ballarının cəmi yuxarıdakı mənfəətlilik nisbətidir. Satışı olmayan mağazanın reklam zərəri də hesablanır.",
    "Contribution points = store profit / total sales revenue × 100. Their sum is the overall margin above. Ad losses from stores without sales are included.",
    "Вклад в пунктах = прибыль магазина / общая выручка × 100. Сумма вкладов даёт общую маржу выше. Убытки от рекламы магазинов без продаж также учитываются."
  ],
  "Teslim edilen siparişler ve kaydedilmiş gelir/giderler gösterilir. Para birimleri ayrı hesaplanır. Kategori seçildiğinde özet ve grafik yalnızca o kategoriye aittir.": [
    "Çatdırılmış sifarişlər və qeydə alınmış gəlir/xərclər göstərilir. Valyutalar ayrı hesablanır. Kateqoriya seçildikdə xülasə və qrafik yalnız həmin kateqoriyaya aiddir.",
    "Shows delivered orders and recorded income/expenses. Currencies are calculated separately. Selecting a category filters both the summary and chart.",
    "Отображаются доставленные заказы и записанные доходы/расходы. Валюты рассчитываются отдельно. При выборе категории сводка и график показывают только её."
  ],
  "Ürün ekle ile aynı siparişe birden fazla ürün ekleyin; her ürünün stoğu otomatik düşsün.": [
    "Məhsul əlavə et ilə eyni sifarişə bir neçə məhsul əlavə edin; hər məhsulun stoku avtomatik azalsın.",
    "Use Add product to include multiple products in one order; each product’s stock is deducted automatically.",
    "Нажмите «Добавить товар», чтобы включить несколько товаров в заказ; остатки каждого списываются автоматически."
  ],
  "Ürün kârı = satış geliri − ürün alış maliyeti − kargo − paket − reklam. Diğer işletme giderleri bu hesaba dahil değildir. Mağazaların kayıtlı ROAS ayarları kullanılır. Para birimleri ayrı gösterilir. Kategori ve sipariş durumu filtreleri bu hesaba uygulanmaz.": [
    "Məhsul mənfəəti = satış gəliri − məhsul alış xərci − çatdırılma − qablaşdırma − reklam. Digər biznes xərcləri bu hesaba daxil deyil. Mağazaların saxlanmış ROAS ayarları istifadə olunur. Valyutalar ayrı göstərilir. Kateqoriya və sifariş statusu filtrləri bu hesaba tətbiq edilmir.",
    "Product profit = sales revenue − purchase cost − shipping − packaging − ads. Other operating expenses are excluded. Saved store ROAS settings are used. Currencies are shown separately. Category and order status filters do not apply.",
    "Прибыль от товаров = выручка − закупочная стоимость − доставка − упаковка − реклама. Прочие расходы бизнеса не включены. Используются сохранённые настройки ROAS магазинов. Валюты показаны отдельно. Фильтры категории и статуса заказа не применяются."
  ],
  "Ürün veya adet değişince her ürünün stok farkı uygulanır.": [
    "Məhsul və ya say dəyişdikdə hər məhsulun stok fərqi tətbiq olunur.",
    "Changing a product or quantity adjusts each product’s stock difference.",
    "При изменении товара или количества применяется разница остатков каждого товара."
  ],
  "Ürün veya adet değişirse stok farkı uygulanır. Tamamlanan siparişin finans kayıtları da güncellenir.": [
    "Məhsul və ya say dəyişərsə stok fərqi tətbiq olunur. Tamamlanmış sifarişin maliyyə qeydləri də yenilənir.",
    "Product or quantity changes adjust stock. Completed orders’ financial entries are also updated.",
    "При изменении товара или количества корректируются остатки. Финансовые записи завершённых заказов также обновляются."
  ],
  "Ürünler ve stok bölümünde alış fiyatlarını girin, bu mağazanın reklam kategorisini seçin.": [
    "Məhsullar və stok bölməsində alış qiymətlərini daxil edin, bu mağazanın reklam kateqoriyasını seçin.",
    "Enter purchase prices in Products and stock and select this store’s ad category.",
    "Укажите закупочные цены в разделе «Товары и склад» и выберите рекламную категорию магазина."
  ],
  "ürünlerini oluşturun, stok ekleyin ve kalan adetleri takip edin.": [
    "məhsullarını yaradın, stok əlavə edin və qalıq sayları izləyin.",
    "create products, add stock and track remaining quantities.",
    "создавайте товары, пополняйте склад и отслеживайте остатки."
  ],
  "Ürünü, adedi ve kaç ayrı paket gönderildiğini seçin. Alış fiyatı stoktan alınır. Bedeni belirtilmeyen eski satışlarda aynı alış fiyatındaki ürünler birlikte seçilebilir. Yalnızca seçilen ürünlerin güncel maliyeti kullanılır. Başka mağazadan seçimde para birimleri aynı olmalıdır. Bu eşleştirmeler yalnızca ROAS hesabında kullanılır.": [
    "Məhsulu, sayını və neçə ayrı bağlama göndərildiyini seçin. Alış qiyməti stokdan alınır. Ölçüsü qeyd edilməyən köhnə satışlarda eyni alış qiymətli məhsullar birlikdə seçilə bilər. Yalnız seçilən məhsulların cari xərci istifadə olunur. Başqa mağazadan seçimdə valyuta eyni olmalıdır. Bu uyğunlaşdırmalar yalnız ROAS hesabında istifadə olunur.",
    "Select products, quantities and the number of separate parcels sent. Purchase prices come from stock. Legacy sales without a size can group products sharing a purchase price. Only selected products’ current costs are used. Cross-store selections must use the same currency. Mappings are used only for ROAS.",
    "Выберите товары, количество и число отдельных посылок. Закупочные цены берутся со склада. В старых продажах без размера можно выбрать вместе товары с одинаковой закупочной ценой. Используется текущая стоимость только выбранных товаров. При выборе из другого магазина валюта должна совпадать. Сопоставления используются только для ROAS."
  ],
  "Reklam harcaması olarak kullanılacak kategorileri seçin.": [
    "Reklam xərci kimi istifadə ediləcək kateqoriyaları seçin.",
    "Select the categories to use for ad spend.",
    "Выберите категории расходов на рекламу."
  ],
  "Siparişe bağlı gelirlerin bulunduğu kategorileri seçin. Varsayılan: Sipariş gelirleri.": [
    "Sifarişə bağlı gəlirlərin olduğu kateqoriyaları seçin. Standart: Sifariş gəlirləri.",
    "Select the categories containing order-linked revenue. Default: Order revenue.",
    "Выберите категории выручки, связанной с заказами. По умолчанию: Доходы от заказов."
  ],
  "Birim fiyat:": [
    "Vahid qiymət:",
    "Unit price:",
    "Цена за единицу:"
  ],
  "stok": [
    "stok",
    "in stock",
    "в наличии"
  ],
  "Adet {0}": [
    "Say {0}",
    "Quantity {0}",
    "Количество {0}"
  ],
  "Mevcut stok: {0}": [
    "Mövcud stok: {0}",
    "Current stock: {0}",
    "Текущий остаток: {0}"
  ],
  "Kargo ve paket dahil maliyet:": [
    "Çatdırılma və qablaşdırma daxil xərc:",
    "Cost including shipping and packaging:",
    "Себестоимость с доставкой и упаковкой:"
  ],
  "Konum:": [
    "Məkan:",
    "Location:",
    "Адрес:"
  ],
  "Kargo:": [
    "Çatdırılma:",
    "Shipping:",
    "Доставка:"
  ],
  "Az stok (1–5 adet)": [
    "Az stok (1–5 ədəd)",
    "Low stock (1–5 units)",
    "Мало на складе (1–5 шт.)"
  ],
  "Maliyet:": [
    "Maya dəyəri:",
    "Cost:",
    "Себестоимость:"
  ],
  "paket": [
    "bağlama",
    "parcels",
    "посылок"
  ],
  "Toplama etkisi:": [
    "Cəmə təsiri:",
    "Contribution to total:",
    "Вклад в итог:"
  ],
  "puan": [
    "bal",
    "points",
    "п. п."
  ],
  "Tutar ({0})": [
    "Məbləğ ({0})",
    "Amount ({0})",
    "Сумма ({0})"
  ],
  "Kaydediliyor…": [
    "Yadda saxlanılır…",
    "Saving…",
    "Сохранение…"
  ],
  "ROAS mağazaları": [
    "ROAS mağazaları",
    "ROAS stores",
    "Магазины для ROAS"
  ],
  "{0} rapora dahil": [
    "{0} hesabata daxildir",
    "Include {0} in report",
    "Включить «{0}» в отчёт"
  ],
  "Siliniyor…": [
    "Silinir…",
    "Deleting…",
    "Удаление…"
  ],
  "Teslim edildi, finansa aktar": [
    "Çatdırıldı, maliyyəyə köçür",
    "Delivered, post to finances",
    "Доставлен, провести в финансах"
  ],
  "Gelir, gider ve kâr": [
    "Gəlir, xərc və mənfəət",
    "Income, expenses and profit",
    "Доходы, расходы и прибыль"
  ],
  "· Kargo gideri işlenmedi": [
    "· Çatdırılma xərci əlavə edilmədi",
    "· Shipping expense not posted",
    "· Доставка не учтена в расходах"
  ],
  "· Kargo giderlere işlendi": [
    "· Çatdırılma xərclərə əlavə edildi",
    "· Shipping posted to expenses",
    "· Доставка учтена в расходах"
  ],
  "· Mevcut stok adedi × güncel alış fiyatı": [
    "· Cari stok sayı × cari alış qiyməti",
    "· Current stock quantity × current purchase price",
    "· Текущий остаток × текущая закупочная цена"
  ],
  "· Satışa kapalı": [
    "· Satışa bağlı",
    "· Unavailable for sale",
    "· Недоступен для продажи"
  ],
  "AKTİF": [
    "AKTIV",
    "ACTIVE",
    "АКТИВЕН"
  ],
  "Başa baş ROAS:": [
    "Başabaş ROAS:",
    "Break-even ROAS:",
    "Безубыточный ROAS:"
  ],
  "Henüz mağaza yok.": [
    "Hələ mağaza yoxdur.",
    "No stores yet.",
    "Магазинов пока нет."
  ],
  "işlem,": [
    "əməliyyat,",
    "transactions,",
    "операций,"
  ],
  "kayıt (": [
    "qeyd (",
    "records (",
    "записей ("
  ],
  "sipariş,": [
    "sifariş,",
    "orders,",
    "заказов,"
  ],
  "siparişin kargo tutarı eksik.": [
    "sifarişin çatdırılma məbləği çatışmır.",
    "order shipping cost is missing.",
    "не указана стоимость доставки заказа."
  ],
  "ürün.": [
    "məhsul.",
    "products.",
    "товаров."
  ]
};
