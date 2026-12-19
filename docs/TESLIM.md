# Teslim metni

**Proje adı:** Kassandra

**Tek cümle:** Bir güvenlik sensörünün alarmını, o alarmın duyulmasını istemeyebilecek tarafın tek başına kapatamadığı, herkese açık bir kayıt katmanı.

**Sorun.** Tehlikeyi bildiren sistemin tek kontrolü, tehlikenin duyulmasını istemeyebilecek taraftaysa ne olur? Gaz, sıcaklık ya da basınç sensörlerinin verisi genellikle işletmenin kendi sisteminde durur: alarmı işletme görür, işletme kapatır, kaydı işletme tutar. İşçi temsilcisi, müfettiş ya da aile o anda bunu bilmez.

**Çözüm.** Sensör verisi Monad'daki tek bir sözleşmeye saniyede bir yazılır. Ölçüm güvenli aralığın dışına çıkınca sözleşme herkese açık bir olay açar. Olay ancak dört koşul birlikte sağlanınca kapanır: veri akışı güncel, son ölçümler art arda güvenli, işletme onayladı, bağımsız temsilci onayladı. Koşullar sağlanmadan yapılan kapatma denemesi reddedilir ve zincirde kayıtlı kalır. Sensör susarsa bağımsız bir izleyici bunu zincire bildirir; sözleşme sürenin gerçekten dolduğunu kendisi kontrol eder. Sözleşmenin sahibi, yönetici fonksiyonu ve yükseltme yolu yoktur. Sözleşme her işletmeye açıktır; sensörü kaydeden adres o sensörün işletmesidir, yönetici yoktur.

**Başlık iddiası:** İşletme, zincire ulaşmış bir alarmı tek başına kapatamaz ve silemez.

**Neden Monad.** Sensör saniyede bir kayıt gönderir; bu 12 saniyelik bloklarla mümkün değildir. Testnet'te ölçtüğümüz değerler: medyan onay süresi 507 ms (60 saniyede 61 ölçüm, resmî RPC, 13:23) ve uçtan uca demo provasında 626 ms (50 ölçüm, etkinlik ağından, yedekli RPC sırasıyla, 14:38-14:40); sıradan ölçüm işlemi başına 0,00816 MON; iki denemede 68/68 ve 73/73 işlem başarılı. Garanti vermiyoruz, ölçtüğümüzü söylüyoruz.

**Ne değildir.**
- Gaz dedektörü ya da tahliye sistemi değildir; mevcut sistemin üstüne eklenen bağımsız bir kayıt katmanıdır.
- Sensörün doğru ölçtüğünü kanıtlamaz; sensöre fiziksel müdahaleyi çözmez.
- Demoda gerçek sensör yoktur; veri tarayıcıdaki benzetimden gelir.
- "Kim gördü" değil, "hangi adres ne gönderdi ve neyi onayladı" kaydedilir.
- Olayın kapanması kaydın kapanmasıdır, ortamın güvenli olduğu kararı değildir.

**Bağlantılar.**
- Repo: https://github.com/keremozderya/kassandra
- Canlı site: https://keremozderya.github.io/kassandra/
- Sözleşme (Monad testnet): `0x4F691cF44D061Bc6fa373cEa567805B06A744a52`
- Gezgin: https://testnet.monadvision.com/address/0x4F691cF44D061Bc6fa373cEa567805B06A744a52
- Demo videosu (85 sn, seslendirmeli, altyazılı): https://keremozderya.github.io/kassandra/kassandra-demo.mp4

**Takım.** Kerem, Mustafa, Nazlıcan.

**Önceki çalışma beyanı.** Kodun tamamı etkinlikte yazıldı. Referans projeden (`mustafa-demir99/piksel-tuvali-monad`) kod kopyalanmadı; yalnızca `foundry.toml` ayarı ve deploy/doğrulama komut kalıbı alındı.
