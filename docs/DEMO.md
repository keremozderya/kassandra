# Demo metni (90 saniye)

Hazırlık (kayıttan önce):
- `#/kurulum`'da demo cüzdanlarına MON gönderilmiş, demo sensörü (`Metan (benzetim)`) kayıtlı ve aktif.
- Üç pencere yan yana ve **üçü de görünür** (tarayıcı arka plan sekmelerini yavaşlatır): solda `#/sensor` (üst menüde **Benzetim**), ortada `#/` (Pano), sağda `#/izleyici`.
- Sıra önemli: **önce Benzetim'de Başlat**, Normal (0,40) değerle 10-15 saniye çalışsın; **sonra İzleyici'de Başlat**. Yeni kaydedilen sensör ilk ölçüm gelene kadar "Veri yok" görünür; izleyici önce başlatılırsa hemen kesinti bildirir ve demo başlamadan olay açılır.
- Açık olay yok, pano yeşil.

| # | Süre | Ekranda | Ne yapılır | Ne söylenir |
|---|---|---|---|---|
| 0 | 0-8 sn | Pano | Hiçbir şey | "Tehlikeyi bildiren sistemin tek kontrolü, tehlikenin duyulmasını istemeyebilecek taraftaysa ne olur? Kassandra bu soruya bir kayıt katmanıyla cevap veriyor." |
| 1 | 8-18 sn | Benzetim + Pano | Sensör saniyede bir ölçüm gönderiyor | "Bu bir metan sensörü benzetimi. Her saniye ölçüm Monad testnet'e yazılıyor. Pano zincirden okuyor: durum normal." |
| 2 | 18-30 sn | Benzetim → Pano | Benzetim'de **Kademeli yükselt (1,60)** düğmesi; alarm yaklaşık 4 saniye sonra açılır | "Metan yavaş yavaş yükseliyor. Eşiği aşan ölçüm onaylandığı anda sözleşme olayı açıyor: pano kırmızı. Bu olayı artık kimse silemez." |
| 3 | 30-45 sn | Pano | **İşletme olarak kapatmayı onayla** | "İşletme alarmı kapatmak istiyor. Sözleşme reddediyor, çünkü ölçümler hâlâ tehlikeli. Reddedilen deneme sayacı arttı ve deneme zincirde kayıtlı." |
| 4 | 45-60 sn | Benzetim → İzleyici → Pano | Benzetim'de **Durdur**; 10 saniye beklenir | "Sensör susarsa ne olur? Bağımsız izleyici süre dolunca kesintiyi zincire yazıyor. Sürenin dolduğunu sözleşme kendisi kontrol ediyor." |
| 5 | 60-78 sn | Benzetim → Pano | Benzetim'de **Normal (0,40)** ve **Başlat**; beş güvenli ölçüm beklenir; **İşletme olarak kapatmayı onayla**, sonra **Temsilci olarak kapatmayı onayla** | "Veri normale döndü. Beş güvenli ölçümden sonra işletme ve bağımsız temsilci birlikte onaylıyor. Olay ancak şimdi kapanıyor." |
| 6 | 78-90 sn | Pano (Olay geçmişi) → gezgin | Geçmişteki olay satırı ve reddedilen deneme; gezgin bağlantısı | "Olay kapandı ama geçmiş ve reddedilen deneme herkese açık duruyor. İşletme, zincire ulaşmış bir alarmı tek başına kapatamaz ve silemez. Sınırımız: sensörün doğru ölçtüğünü kanıtlamıyoruz; kaydettiğimiz şey, hangi adresin ne gönderdiği ve neyi onayladığı." |

Notlar:
- Adım 2: "Kademeli yükselt" değeri 7 ölçümde 1,60'a çıkarır; eşik 4. ölçümde aşılır. Düğme yalnızca gönderim açıkken çalışır; sürgüye ya da başka bir düğmeye basmak geçişi keser. Düğme canlı sitede yoksa ya da çalışmazsa **Tehlike (2,00)** kullanılır (alarm hemen açılır). Kademeli düğmeler Kerem'in 14:42 provasında testnet'te çalıştı.
- Adım 4'te sensör en az 10 saniye (demo sensörünün sessizlik süresi) durmalı. Süre kısa kalırsa izleyici bildirim göndermez.
- Adım 5'te kapatma için beş art arda güvenli ölçüm gerekir. Çekimde bu bekleme kesilebilir; anlatımda "beş ölçüm sonra" denir.
- Ölçülen onay süresi ve işlem maliyeti adım 1'de tek cümleyle söylenir: "Testnet'te medyan onay süresini 507 milisaniye ölçtük; bir ölçüm yaklaşık 0,008 MON tutuyor." (Ölçülen değerler Mustafa'nın 13:23 girdisinde: medyan 507 ms, sıradan ölçüm 0,00816 MON.)
