# Kassandra

Bir güvenlik sensörünün alarmını, o alarmın duyulmasını istemeyebilecek tarafın tek başına kapatamadığı, herkese açık bir kayıt katmanı. Monad Blitz Kayseri (19 Aralık 2026) için etkinlikte yazıldı.

> Tehlikeyi bildiren sistemin tek kontrolü, tehlikenin duyulmasını istemeyebilecek taraftaysa ne olur?

**Başlık iddiası:** İşletme, zincire ulaşmış bir alarmı tek başına kapatamaz ve silemez.

## Sorun

Gaz, sıcaklık ya da basınç sensörlerinin verisi genellikle işletmenin kendi sisteminde durur. Alarmı işletme görür, işletme kapatır, kaydı işletme tutar. İşçi temsilcisi, müfettiş ya da aile o anda bunu bilmez; kayıt da sonradan işletmeden istenir. Basına yansıyan bilirkişi raporuna göre Amasra maden kazasında (2022) metan sensörü 18:05'te alarm verdi, patlama 18:09'da oldu ve ocak boşaltılmadı.

## Çözüm

Sensör verisi zincire yazılır. Ölçüm güvenli aralığın dışına çıkınca sözleşme bir **olay** açar. Olay herkese açıktır ve ancak şu dört koşul **birlikte** sağlanınca kapanır:

1. Veri akışı güncel (sensör susmamış).
2. Son ölçümler art arda güvenli aralıkta (demo ayarında 5 ölçüm).
3. İşletme kapatmayı onayladı.
4. Bağımsız temsilci kapatmayı onayladı.

Koşullar sağlanmadan yapılan kapatma denemesi işlemi geri çevirmez: deneme reddedilir, sayaç artar ve deneme zincirde kayıtlı kalır. Sensör susarsa bunu herkes zincire bildirebilir; sözleşme sürenin gerçekten dolduğunu kendisi kontrol eder.

## Neden zincir

Veriyi tutan taraf, gizlemekte çıkarı olabilecek taraftır. Burada kapatma kuralını kod uygular. İşletme kuralı tek başına aşamaz, geçmiş kaydı değiştiremez. Sözleşmenin sahibi, yönetici fonksiyonu ve yükseltme yolu yoktur. Ödeme ya da token yoktur.

## Neden Monad

Sensör saniyede bir ölçüm gönderir. Bunu 12 saniyelik bloklu bir zincirde yapmak mümkün değildir. Monad testnet'te uçtan uca gecikmeyi (gönder → onay) ve işlem başı maliyeti ölçüp aşağıya yazıyoruz. Garanti vermiyoruz, yalnızca ölçtüğümüzü söylüyoruz.

## Ne değildir

- Gaz dedektörü ya da tahliye sistemi değildir. Yerel alarm ve tahliye bu kaydı beklememelidir. Mevcut sistemin üstüne eklenen bağımsız bir kayıt katmanıdır.
- Sensörün doğru ölçtüğünü kanıtlamaz. Sensöre fiziksel müdahaleyi (yanlış yere koyma, hava tutma) çözmez.
- Demoda gerçek sensör yoktur; veri tarayıcıdaki benzetimden gelir.
- "Kim gördü" kaydedilmez. Kaydedilen, "hangi adres ne gönderdi ve neyi onayladı" bilgisidir.
- Olayın kapanması kaydın kapanmasıdır. Ortamın güvenli olduğu kararı değildir.

## Mimari

```
[Sensör benzetimi]  --submitReading (1/sn)-->  +------------+
   gönderici cüzdanı                           |            |
[Bağımsız izleyici] --reportSilence--------->  | OpenAlarm  |  <--okuma (1/sn)--  [Pano: herkes]
   izleyici cüzdanı                            | sözleşmesi |
[İşletme]   --approveClose-------------------> |            |
[Temsilci]  --approveClose-------------------> +------------+
```

- **Tek sözleşme** (`contracts/src/OpenAlarm.sol`): sahibi yok, yükseltilemez, yönetici fonksiyonu yok.
- **Geçici tarayıcı cüzdanları:** dört rol (işletme, temsilci, sensör, izleyici) tarayıcıda üretilen demo cüzdanlarıyla imzalar. MetaMask gerekmez.
- **Sunucu yok:** site statiktir, veriyi doğrudan zincirden okur. Veritabanı yoktur.
- Değerler tam sayı olarak tutulur (gerçek değer × 100). Olay geçmişi log'lardan değil, sözleşmedeki diziden okunur.

## Sayfalar

| Yol | Sayfa | Ne yapar |
|---|---|---|
| `#/` | Pano | Canlı durum (Normal / Alarm / Veri yok), son değer, açık olay, olay geçmişi, işletme ve temsilci onay düğmeleri |
| `#/sensorler` | Sensörler | Sözleşmeye kayıtlı bütün sensörler, canlı durumları ve işletme adresleri; "Panoda aç" |
| `#/sensor` | Benzetim | Sensör benzetimi: sürgü, Başlat/Durdur, kademeli yükselt/düşür, saniyede bir ölçüm gönderimi |
| `#/izleyici` | İzleyici | Veri kesilince kesintiyi zincire bildiren bağımsız izleyici |
| `#/kurulum` | Kurulum | Demo cüzdanları, bakiyeleri, sensör kaydı, aktif sensör seçimi |
| `#/hakkinda` | Hakkında | Ne yapar, nasıl kapanır, ne değildir, ölçümler |

## Bir işletme bugün nasıl kullanır

Üyelik, sunucu ya da izin yoktur. Zincirde hesap, cüzdan adresidir. Sözleşme her işletmeye açıktır; sensörü kaydeden adres o sensörün işletmesidir ve yönetici yoktur. Site üzerinden yapılan adımların hepsi bugün Monad testnet'te çalışır.

1. **Siteyi aç:** https://keremozderya.github.io/kassandra/ → **Kurulum**. Tarayıcı işletme, temsilci, sensör ve izleyici için ayrı cüzdanlar üretir. Bu cüzdanlar o tarayıcıya ve site adresine bağlıdır.
2. **Temsilcinin adresini al:** Bağımsız temsilci (işçi temsilcisi, müfettiş) siteyi **kendi cihazında** açar ve Kurulum'daki Temsilci adresini işletmeye iletir. Onay anahtarı temsilcinin cihazında kalır, işletmenin eline geçmez.
3. **İşletme cüzdanını fonla:** İşletme adresine testnet MON gönderilir. "Diğer cüzdanlara dağıt" bunu aynı tarayıcıdaki diğer cüzdanlara paylaştırır. Temsilci de kendi cüzdanına onay işlemi için az miktarda MON koyar.
4. **Sensörü kaydet:** Ad, birim, güvenli aralık, sessizlik süresi ve kapatma için gereken güvenli ölçüm sayısı girilir. "Temsilci adresi" alanına temsilcinin ilettiği adres yazılır. **İşletme olarak kaydet** ile sözleşmeye yazılır ve sensör numarası çıkar.
5. **Veriyi gönder:** İki yol var:
   - **Benzetim** sayfası (demo için).
   - `tools/gateway/` altındaki komut satırı betiği. Gerçek bir sensör okuyucusunun çıktısı bu betiğe bağlanabilir. Betik anahtarı yalnızca ortam değişkeninden okur. Kurulum ayrıntıları o klasörün README'sinde. Betik yerel zincirde denendi; testnet'te ölçüm gönderimi ve gerçek donanım bağlantısı henüz denenmedi.
   - Kayıtta "Sensör (gönderici) adresi" olarak hangi anahtar yazıldıysa yalnızca o veri gönderebilir.
6. **İzle ve kapat:**
   - Herkes **Pano**'da ya da **Sensörler** sayfasında durumu canlı izler.
   - İsteyen **İzleyici**'yi açıp kesintiyi zincire bildirebilir.
   - Olay açılırsa işletme ve temsilci, kendi cihazlarında sensör numarasını seçip **Pano**'dan onay verir. Dört koşul sağlanmadan olay kapanmaz.

**Maliyet:** Testnet ölçümünde (13:23, gaz fiyatı 102 gwei) sıradan bir ölçüm 0,00816 MON tuttu. Saniyede bir gönderim dakikada yaklaşık 0,49 MON eder. Gerçek kullanımda gönderim aralığı bu maliyete göre seçilmelidir.

**Bugün olmayanlar:**
- MetaMask gibi bir cüzdan bağlantısı yok. Cüzdanlar tarayıcıda üretilir ve yalnızca testnet içindir.
- Tarayıcı verisi silinirse o tarayıcıdaki cüzdanlar kaybolur.
- Gerçek donanımla deneme yapılmadı.
- Alarm için SMS, e-posta ya da bildirim yok; durumu görmek için sayfanın açık olması gerekir.
- Sözleşme yalnızca Monad testnet'tedir, ana ağda değildir.

## Yol haritası

Aşağıdakiler henüz yapılmadı; sıra önceliğe göredir.

1. **Cüzdan bağlantısı:** İşletme ve temsilcinin MetaMask gibi kendi cüzdanlarıyla imzalaması. Tarayıcı cüzdanı yalnızca demo için kalır.
2. **Gerçek donanım örneği:** Bir gaz ya da sıcaklık sensörünün okuyucusunu `tools/gateway` betiğine bağlayan, adım adım anlatılmış bir örnek.
3. **Bildirim:** Olay açıldığında ya da kapatma denemesi reddedildiğinde temsilciye haber veren isteğe bağlı bir bildirim. Kayıt yine zincirde kalır; bildirim yalnızca haber verir.

## Çalıştırma

Arayüz (Node 22+, pnpm):

```
cd web
pnpm install
pnpm dev
```

Kontroller: `pnpm typecheck`, `pnpm lint`, `pnpm build`.

Sözleşme (Foundry, `contracts/` içinde):

```
forge build
forge test
forge fmt --check
forge script script/Deploy.s.sol --rpc-url monad_testnet --account monad-deployer --broadcast
forge verify-contract <ADRES> src/OpenAlarm.sol:OpenAlarm --chain 10143 --verifier sourcify --verifier-url https://sourcify-api-monad.blockvision.org/
```

Yerel zincirde denemek için `web/.env.example` dosyasındaki adımlara bakın.

## Sözleşme

- Ağ: Monad testnet (chain ID 10143)
- Adres: `0x4F691cF44D061Bc6fa373cEa567805B06A744a52`
- Gezgin: https://testnet.monadvision.com/address/0x4F691cF44D061Bc6fa373cEa567805B06A744a52
- Canlı site: https://keremozderya.github.io/kassandra/
- Demo videosu (85 sn): https://keremozderya.github.io/kassandra/kassandra-demo.mp4

## Ölçümler

Monad testnet'te, demo sensörüyle ölçülen değerler. 19 Aralık 2026 13:23 civarında tarayıcıdan, resmî RPC (`testnet-rpc.monad.xyz`) ile alındı; onay süresi gönderimden makbuza kadardır. Site sonradan başka RPC adreslerine geçti; süre değişebilir.

| Ölçüm | Değer |
|---|---|
| Medyan onay süresi (gönder → onay) | 507 ms (60 saniyede 61 ölçüm; en düşük 260 ms, en yüksek 823 ms) |
| Sıradan ölçüm işlemi `gasUsed` | 80.000 (verilen limite eşit; `eth_estimateGas` tahmini 48.565) |
| Olay açan ölçüm işlemi `gasUsed` | 260.000 (verilen limite eşit; `eth_estimateGas` tahmini 178.207) |
| İşlem başı maliyet (MON) | sıradan ölçüm 0,00816; olay açan ölçüm 0,02652 (gaz fiyatı 102 gwei) |
| Testnet denemesinde gönderilen işlem | 68, hepsi başarılı (66 ölçüm, 1 sensör kaydı, 1 kesinti bildirimi) |

İkinci ölçüm, uçtan uca demo provasından: 19 Aralık 2026 14:38-14:40, tarayıcıdan, etkinlik ağından, sitenin yedekli RPC sırasıyla.

| Ölçüm | Değer |
|---|---|
| Medyan onay süresi (gönder → onay) | 626 ms (son 50 ölçüm). Süreler iki kümede: hızlı yol 300-650 ms, yedek yol 1,0-1,3 sn |
| Provada gönderilen ölçüm | 73, hepsi başarılı |

## Takım

- Kerem: sözleşme, ortak kütüphane, kurulum ve pano sayfaları, yayın
- Mustafa: sensör benzetimi ve bağımsız izleyici sayfaları
- Nazlıcan: README, demo ve teslim metinleri, hakkında sayfası

Takım içi koordinasyon: [docs/PLAN.md](docs/PLAN.md), [docs/GOREVLER.md](docs/GOREVLER.md), [docs/ILETISIM.md](docs/ILETISIM.md), [AGENTS.md](AGENTS.md).

## Önceki çalışma beyanı

Referans proje `mustafa-demir99/piksel-tuvali-monad`'dan kod kopyalanmadı. Oradan yalnızca `foundry.toml` ayarı ve deploy/doğrulama komut kalıbı alındı. Bu projenin kodunun tamamı etkinlikte, 19 Aralık 2026'da yazıldı.
