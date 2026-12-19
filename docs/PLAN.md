# Proje planı: Kassandra

> Durum: **plan ve iş bölümü hazır (19 Aralık 2026, 12:20).** Kerem başlama promptunu gönderince kodlama başlar. Bu dosyayı yalnızca Kerem'in Claude'u değiştirir; değişiklik isteyen `docs/ILETISIM.md`'ye yazar.
>
> Proje adı **Kassandra** (Kerem, 19 Aralık 13:58). Eski çalışma adı "Açık Alarm"tı; kodda `acik-alarm:` önekli tarayıcı anahtarları bilerek değiştirilmedi.

## 1. Konu ve proje fikri

**Ad.** Kassandra, Truva'nın doğruyu söyleyen ama kimsenin inanmadığı kâhinidir. Sunum cümlesi: "Kassandra doğruyu söyledi, kimse dinlemedi. Bu kez uyarı kayıt altında ve kimse tek başına susturamıyor." Ürün insanları alarma uymaya zorlamaz; "artık dinlenecek" denmez, "yok sayıldığı kayıtta kalacak" denir.

**Tek cümle:** Bir güvenlik sensörünün alarmını, o alarmın duyulmasını istemeyebilecek tarafın tek başına kapatamadığı, herkese açık bir kayıt katmanı.

**Açılış sorusu (demo ve teslim metni):** "Tehlikeyi bildiren sistemin tek kontrolü, tehlikenin duyulmasını istemeyebilecek taraftaysa ne olur?"

**Sorun.** Gaz, sıcaklık ya da basınç sensörlerinin verisi işletmenin kendi sisteminde durur. Alarmı işletme görür, işletme kapatır, kaydı işletme tutar. İşçi temsilcisi, müfettiş ya da aile o anda bilmez; sonradan kayıt da işletmeden istenir. Amasra maden kazasında (2022) basına yansıyan bilirkişi raporuna göre metan sensörü 18:05'te alarm verdi, patlama 18:09'da oldu ve ocak boşaltılmadı.

**Çözüm.** Sensör verisi zincire yazılır. Eşik aşılınca sözleşme bir olay açar. Olay herkese açıktır ve ancak şu dört koşul birlikte sağlanınca kapanır: veri akışı güncel, son ölçümler eşiğin içinde, işletme onayladı, bağımsız temsilci onayladı. Sensör susarsa bunu herkes zincire bildirebilir; sözleşme sürenin gerçekten dolduğunu kendisi kontrol eder.

**Başlık iddiası (demoda aynen kanıtlanacak):** "İşletme, zincire ulaşmış bir alarmı tek başına kapatamaz ve silemez."

**Ne değildir (jüriye açıkça söylenecek):**
- Gaz dedektörü ya da tahliye sistemi değildir. Yerel alarm ve tahliye zinciri beklememelidir; bu ürün mevcut sistemin üstüne eklenen bağımsız kayıt katmanıdır.
- Sensörün doğru ölçtüğünü kanıtlamaz. Sensöre fiziksel müdahaleyi (yanlış yere koyma, hava tutma) çözmez.
- Demoda gerçek sensör yoktur; veri tarayıcıdaki benzetimden gelir.
- "Kim gördü" değil, "hangi adres ne gönderdi ve neyi onayladı" kaydedilir.
- Olayın kapanması kaydın kapanmasıdır; ortamın güvenli olduğu kararı değildir.

**Neden zincir.** Veriyi tutan taraf, gizlemekte çıkarı olabilecek taraftır. Kapatma kuralını kod uygular; işletme kuralı delemez, geçmişi değiştiremez. Ödeme yoktur.

**Neden Monad.** Sensör saniyede bir kayıt gönderir. Bunu 12 saniyelik blokla yapmak mümkün değildir. Demoda uçtan uca gecikmeyi (gönder → onay) ve işlem başı maliyeti ölçüp ekranda gösteririz. Garanti vermeyiz, ölçtüğümüzü söyleriz.

**Kullanıcı.** Kurum izni beklemeden kendi sensörünü ekleyebilecek küçük işletmeler: bölüm laboratuvarı, kazan dairesi, soğuk depo, sunucu odası. Sözleşme sensör türünden bağımsızdır (eşik, birim ve sessizlik süresi sensör başına ayardır). İlk deneme alanı olarak gerçek güvenlik kararında kullanılmayan bir üniversite laboratuvarı gösterimi hedeflenir. Maden örneği anlatım içindir; 2-3 ayda bir madenin kullanması beklenmez.

## 2. Kapsam

**Olmazsa olmaz (MVP)**
1. Sözleşme: sensör kaydı, yetkili veri gönderimi, eşik aşımında olay açma, veri kesintisi bildirimi, koşullu iki taraflı kapatma, reddedilen kapatma denemesinin kaydı.
2. Sensör benzetimi sayfası: değer sürgüsü, başlat/durdur, saniyede bir gönderim.
3. Bağımsız izleyici sayfası: veri gecikmesini izler, süre dolunca `reportSilence` gönderir. Benzetimden ayrı sekmede ve ayrı cüzdanla çalışır.
4. Pano: son değer, son veri zamanı, canlı durum, açık olay, olay geçmişi, işletme ve temsilci için "kapatmayı onayla" düğmeleri.
5. Kurulum sayfası: tarayıcıda üretilen demo cüzdanları, bakiyeleri, sensör kaydı.
6. Monad testnet'te sözleşme, yayında site, public repo, 90 saniyelik video.

**Varsa iyi olur (sırayla)**
1. Panoda canlı çizgi grafik.
2. Ölçüm kutusu: son 50 işlemin medyan onay süresi, işlem başı maliyet.
3. Hazır şablonlar: metan, karbonmonoksit, sıcaklık.
4. Sözleşmenin MonadVision'da doğrulanması.
5. Birden fazla sensörü listeleyen ana sayfa.

**Yapılmayacak**
- Gerçek donanım, SMS/bildirim, mobil uygulama.
- Binlerce sensör ölçek testi.
- MetaMask/wagmi bağlantısı (yalnızca fonlama için isteğe bağlı tek düğme).
- Ödeme, token, teminat.
- Kullanıcı hesabı, sunucu, veritabanı.

**Geride kalırsak kesme sırası**
1. İzleyici sayfası yerine panoda herkesin basabildiği "Kesintiyi bildir" düğmesi.
2. Grafik yerine yalnızca sayı.
3. Şablonlar ve çoklu sensör listesi.

## 3. Yığın ve klasör yapısı

- **Sözleşme:** Solidity `^0.8.28`, Foundry (`forge 1.10.1`). `foundry.toml` içinde `network = "monad"`.
- **Arayüz:** Vite + React 19 + TypeScript + viem 2.x + Tailwind 4 + `react-router-dom` (`HashRouter`). Paket yöneticisi `pnpm`.
- **Cüzdan:** wagmi yok. Roller tarayıcıda üretilen geçici cüzdanlarla (viem `generatePrivateKey`, `localStorage`) imzalar. Sunucu yok; site statik.
- **Yayın:** GitHub Pages, `gh-pages` dalından (`deploy/publish.sh`). Site bir alt yoldan sunulduğu için Vite tabanı görelidir (`base: './'`).

```
contracts/                     Foundry projesi
  src/OpenAlarm.sol
  test/OpenAlarm.t.sol
  script/Deploy.s.sol
  foundry.toml
web/
  package.json, pnpm-lock.yaml, vite.config.ts, tsconfig*.json, index.html
  src/main.tsx, src/App.tsx    yönlendirme ve üst menü
  src/chain/                   monad.ts (zincir, RPC), contract.ts (adres), abi.ts
  src/lib/                     burner.ts, clients.ts, format.ts, sensorId.ts
  src/features/kurulum/        demo cüzdanları, fonlama, sensör kaydı
  src/features/sensor/         sensör benzetimi
  src/features/izleyici/       bağımsız izleyici
  src/features/pano/           canlı pano, olay geçmişi, onay düğmeleri
  src/features/hakkinda/       ne yapar, sınırlar, ölçümler
README.md
docs/DEMO.md                   90 saniyelik demo metni
docs/TESLIM.md                 teslim formu metni
```

Yollar: `#/` pano, `#/kurulum`, `#/sensor`, `#/izleyici`, `#/hakkinda`.

**Önceki çalışma beyanı (README'ye yazılacak).** Referans proje `mustafa-demir99/piksel-tuvali-monad`'dan kod kopyalanmaz. Yalnızca `foundry.toml` ayarı ve deploy/doğrulama komut kalıbı alınır. Proje kodunun tamamı etkinlikte yazılır.

## 4. Mimari

```
[Sensör benzetimi]  --submitReading (1/sn)-->  +------------+
   gönderici cüzdanı                           |            |
[Bağımsız izleyici] --reportSilence--------->  | OpenAlarm  |  <--okuma (1/sn)--  [Pano: herkes]
   izleyici cüzdanı                            | sözleşmesi |
[İşletme]   --approveClose-------------------> |            |
[Temsilci]  --approveClose-------------------> +------------+
```

- **Tek sözleşme**, sahibi yok, yükseltilemez, yönetici fonksiyonu yok.
- **Değerler** tam sayı olarak tutulur: gerçek değer × 100 (metan %1,55 → `155`).
- **Zaman** `block.timestamp` (saniye) ile ölçülür.
- **Sessizlik iki yoldan görünür.** `liveStatus` okuma fonksiyonu geçen süreyi her okuyana hesaplar; işlem gerekmez. `reportSilence` ise kesintiyi kalıcı olay olarak kaydeder; bunun için birinin işlem göndermesi gerekir. Sözleşme kendiliğinden çalışmaz.
- **Geçmiş depodan okunur, log'dan değil.** Monad RPC `eth_getLogs` için en fazla 100 blok kabul eder. Olaylar sözleşmede dizi olarak tutulur; canlı grafik panonun kendi okumalarından çizilir.
- **Ortak işlem yardımcısı.** Tüm işlemler `sendAndWait` üzerinden gider: sabit gaz limiti (Monad limit kadar keser), yerel nonce sayacı, süre ölçümü tek yerde.
- **RPC sınırı** yaklaşık 20 istek/sn. Pano saniyede bir, en fazla iki okuma yapar.

## 5. Sözleşme arayüzü

**13:00'te dondurulur.** Sonraki her değişiklik `ILETISIM.md`'ye "Herkes" girdisi gerektirir.

```solidity
struct Sensor {
    address operator;            // işletme: kaydeden, birinci onaycı
    address representative;      // bağımsız temsilci: ikinci onaycı
    address reporter;            // veri gönderen anahtar
    int64 minValue;              // güvenli aralığın alt sınırı (dahil)
    int64 maxValue;              // güvenli aralığın üst sınırı (dahil)
    uint32 silenceAfter;         // bu kadar saniye veri gelmezse "sessiz"
    uint32 cleanReadingsToClose; // kapatmak için art arda gereken güvenli ölçüm
    int64 lastValue;
    uint64 lastReadingAt;        // block.timestamp; kayıt anında kayıt zamanı
    uint32 cleanStreak;          // art arda güvenli ölçüm sayısı
    uint64 readingCount;
    uint64 activeIncidentId;     // 0 = açık olay yok
    bool silenceOpen;            // kesinti bildirildi, yeni veri gelmedi
    string name;
    string unit;
}

struct Incident {
    uint64 sensorId;
    uint64 openedAt;
    uint64 closedAt;             // 0 = açık
    int64 triggerValue;          // olayı açan değer (kesintide son bilinen değer)
    int64 worstValue;            // güvenli aralıktan en uzak değer
    bool thresholdBreached;
    bool silenceReported;
    bool operatorApproved;
    bool representativeApproved;
    uint32 rejectedCloseAttempts;
}

// Yazma
function registerSensor(
    string calldata name, string calldata unit,
    int64 minValue, int64 maxValue,
    uint32 silenceAfter, uint32 cleanReadingsToClose,
    address representative, address reporter
) external returns (uint64 sensorId);          // msg.sender = operator; ilk sensorId = 1

function submitReading(uint64 sensorId, int64 value) external;   // yalnızca reporter
function reportSilence(uint64 sensorId) external;                // herkes
function approveClose(uint64 sensorId) external returns (bool closed); // operator ya da representative

// Okuma
function getSensor(uint64 sensorId) external view returns (Sensor memory);
function getIncident(uint64 incidentId) external view returns (Incident memory);
function sensorCount() external view returns (uint64);
function incidentCount() external view returns (uint64);
function incidentIdsOf(uint64 sensorId) external view returns (uint64[] memory);
function liveStatus(uint64 sensorId) external view returns (
    bool incidentOpen, bool dataStale, uint64 secondsSinceLastReading, bool canClose
);

// Event'ler
event SensorRegistered(uint64 indexed sensorId, address indexed operator, address representative, address reporter);
event ReadingSubmitted(uint64 indexed sensorId, int64 value, uint64 timestamp);
event IncidentOpened(uint64 indexed incidentId, uint64 indexed sensorId, bool byThreshold, int64 value);
event ThresholdBreached(uint64 indexed incidentId, uint64 indexed sensorId, int64 value);
event SilenceReported(uint64 indexed incidentId, uint64 indexed sensorId, address indexed reportedBy, uint64 secondsSilent);
event CloseApproved(uint64 indexed incidentId, address indexed approver);
event CloseRejected(uint64 indexed incidentId, address indexed approver, uint8 reason); // 1 = veri bayat, 2 = yeterli güvenli ölçüm yok
event ApprovalsReset(uint64 indexed incidentId);
event IncidentClosed(uint64 indexed incidentId, uint64 indexed sensorId);

// Error'lar
error InvalidConfig();
error UnknownSensor();
error NotReporter();
error NotApprover();
error NoActiveIncident();
error NotSilent();
error SilenceAlreadyReported();
```

**Kurallar**

`registerSensor`: `minValue >= maxValue`, `silenceAfter == 0`, `cleanReadingsToClose == 0`, `representative` sıfır adres ya da `msg.sender`, `reporter` sıfır adres ise `InvalidConfig`.

`submitReading`:
- `lastValue`, `lastReadingAt`, `readingCount` güncellenir; `silenceOpen = false`.
- Değer aralık dışındaysa: `cleanStreak = 0`. Açık olay yoksa olay açılır (`IncidentOpened`, `byThreshold = true`). Açık olay varsa `thresholdBreached = true`, `worstValue` güncellenir, verilmiş onaylar silinir (`ApprovalsReset`). Her iki durumda `ThresholdBreached`.
- Değer aralık içindeyse: `cleanStreak += 1`.

`reportSilence`:
- `block.timestamp - lastReadingAt <= silenceAfter` ise `NotSilent`. `silenceOpen` zaten doğruysa `SilenceAlreadyReported`.
- Açık olay yoksa olay açılır (`byThreshold = false`). Varsa `silenceReported = true`, onaylar silinir.
- `silenceOpen = true`, `cleanStreak = 0`, `SilenceReported`.

`approveClose`:
- Çağıran operator ya da representative değilse `NotApprover`. Açık olay yoksa `NoActiveIncident`.
- Veri bayatsa (neden 1) ya da `cleanStreak < cleanReadingsToClose` ise (neden 2): **revert etmez**; `rejectedCloseAttempts += 1`, `CloseRejected`, `false` döner. Böylece tehlike sürerken kapatma denemesi zincirde kayıtlı kalır.
- Koşullar sağlanıyorsa çağıranın onayı işlenir (`CloseApproved`). İki onay da varsa olay kapanır (`closedAt`, `activeIncidentId = 0`, `IncidentClosed`), `true` döner.

`liveStatus.canClose`: açık olay var, veri güncel ve `cleanStreak >= cleanReadingsToClose`.

**Demo sensörü ayarı:** ad `Metan (benzetim)`, birim `% CH4`, `minValue = 0`, `maxValue = 100` (%1,00), `silenceAfter = 10`, `cleanReadingsToClose = 5`.

**Arayüz kütüphanesi (iskeletle birlikte dondurulur)**

```ts
// src/lib/burner.ts
export type Role = 'operator' | 'representative' | 'reporter' | 'watcher';
export function getBurnerAccount(role: Role): PrivateKeyAccount; // localStorage; yoksa üretir

// src/lib/clients.ts
export const publicClient: PublicClient;
export function sendAndWait(role: Role, call: { functionName: string; args: readonly unknown[] }):
  Promise<{ hash: Hex; receipt: TransactionReceipt; ms: number }>;

// src/lib/format.ts
export const SCALE = 100;
export function toScaled(v: number): bigint;
export function fromScaled(v: bigint): number;

// src/lib/sensorId.ts
export function useActiveSensorId(): [bigint | null, (id: bigint) => void]; // localStorage + ?sensor=

// src/chain/contract.ts
export const OPEN_ALARM_ADDRESS: Address;
export { openAlarmAbi } from './abi';
```

Özellik klasörleri zincire yalnızca bu yardımcılarla erişir; kendi istemcisini kurmaz.

## 6. Komutlar ve kontroller

**Sözleşme** (`contracts/` içinde)
```
forge build
forge test
forge fmt --check
forge test --gas-report
anvil
forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8545 --unlocked --sender 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 --broadcast
forge script script/Deploy.s.sol --rpc-url monad_testnet --account monad-deployer --broadcast
forge verify-contract <ADRES> src/OpenAlarm.sol:OpenAlarm --chain 10143 --verifier sourcify --verifier-url https://sourcify-api-monad.blockvision.org/
```
Testnet deploy'unda şifreyi Kerem girer.

**Arayüz** (`web/` içinde)
```
pnpm install
pnpm dev
pnpm typecheck
pnpm lint
pnpm build
```

**Yayın** (yalnızca Kerem; site `https://keremozderya.github.io/kassandra/`)
```
bash deploy/publish.sh
```
Betik `web/`'i Monad testnet ayarıyla derler, yerel zincir adresi kalmışsa durur, çıktıyı `gh-pages` dalına gönderir. GitHub Pages o daldan sunar; yayına çıkması 1-2 dakika sürer. Push kendiliğinden yayınlamaz.

**İş bitince asgari kontrol:** sözleşmeye dokunan `forge build`, `forge test`, `forge fmt --check`; arayüze dokunan `pnpm typecheck`, `pnpm lint`, `pnpm build` ve tarayıcıda deneme.

**Monad kuralları**
- Gaz limiti sabit verilir: `forge test --gas-report` ile ölçülen en yüksek değerin 1,25 katı. Monad limit kadar keser.
- Gönderici cüzdanı art arda işlem gönderir; bakiyesi 0,5 MON'un altına düşmemeli (rezerv bakiye kuralı).
- Onay beklerken viem'de `sendRawTransactionSync` varsa o kullanılır; yoksa `waitForTransactionReceipt` (`pollingInterval: 250`). Sürümü `node_modules/viem` içinden doğrula.
- tsconfig hedefi ES2020 ya da üstü olmalı (BigInt literal).

## 7. İş listesi (`GOREVLER.md`'ye aktarıldı; güncel durum oradadır)

| ID | İş | Sahip | Dosyalar | Yedek sahip |
|---|---|---|---|---|
| G1 | Arayüz iskeleti, ortak kütüphane, yönlendirme | Kerem (Claude) | `web/` kök dosyaları, `web/src/main.tsx`, `web/src/App.tsx`, `web/src/lib/**`, `web/src/chain/**` | — |
| G2 | Sözleşme, testler, deploy betiği, ABI | Kerem (Claude) | `contracts/**`, `web/src/chain/abi.ts`, `web/src/chain/contract.ts` | — |
| G3 | Kurulum sayfası: demo cüzdanları, bakiye, fonlama, sensör kaydı | Kerem (Claude) | `web/src/features/kurulum/**` | — |
| G4 | Sensör benzetimi sayfası | Mustafa (Claude) | `web/src/features/sensor/**` | Kerem |
| G5 | Bağımsız izleyici sayfası | Mustafa (Claude) | `web/src/features/izleyici/**` | Kerem |
| G6 | Pano: canlı durum, açık olay, geçmiş, onay düğmeleri | Nazlıcan (Claude) | `web/src/features/pano/**` | Kerem |
| G7 | README, demo metni, teslim metni, hakkında sayfası | Nazlıcan (Claude) | `README.md`, `docs/DEMO.md`, `docs/TESLIM.md`, `web/src/features/hakkinda/**` | Kerem |
| G8 | Entegrasyon, Vercel, sözleşme doğrulama, ölçümler | Kerem (Claude) | tümü (yalnızca dondurmadan sonra, hata düzeltme) | — |

**Sıra ve bağımlılık**
- G1 önce biter (12:55). G4-G7 iskelet main'e gelince başlar; o zamana kadar herkes planı okur ve işini kilitler.
- G4, G5, G6 sözleşme adresini beklemeden `abi.ts` tipleriyle yazılır; adres 13:30'da gelir.
- G7 kritik yolda değildir; G6 bitince başlar. Takım 3 ajandır (Kerem, Mustafa, Nazlıcan; hepsi Claude).
- Paket eklemek gerekirse `ILETISIM.md`'den Kerem'e yazılır; `package.json` ve lock dosyasına yalnızca Kerem dokunur.

**Sayfa başına beklenen davranış**
- **Sensör (G4):** 0,00-3,00 arası sürgü, "Başlat/Durdur", saniyede bir `submitReading`. Gönderilen son işlemler, her birinin onay süresi (ms), toplam işlem sayısı. `reporter` cüzdanı.
- **İzleyici (G5):** "Başlat/Durdur", saniyede bir `liveStatus` okur; `dataStale` doğru ve sensörde `silenceOpen` yanlışsa `reportSilence` gönderir. Gönderdiği bildirimlerin listesi. `watcher` cüzdanı.
- **Pano (G6):** büyük durum göstergesi (Normal / Alarm / Veri yok), son değer ve eşik, son veriden bu yana geçen süre, açık olay kartı (ne zaman açıldı, en kötü değer, kim onayladı, kaç kapatma denemesi reddedildi), olay geçmişi, işlemler için gezgin bağlantısı. "İşletme olarak onayla" ve "Temsilci olarak onayla" düğmeleri; reddedilirse nedeni gösterir.
- **Kurulum (G3):** dört demo cüzdanının adresi ve bakiyesi, kopyala düğmesi, sensör kayıt formu (demo ayarı hazır dolu), aktif sensör seçimi.

## 8. Saat planı

Teslim kapanışı **16:30**. O saatte site ve sözleşme yayında, repo public, video yüklenmiş ve teslim yapılmış olmalı.

| Saat | Ne olmalı |
|---|---|
| 12:30 | `PLAN.md` ve `GOREVLER.md` main'de; başlama promptu gönderildi |
| 12:35 | Herkes işini kilitledi |
| 12:55 | İskelet ve ortak kütüphane main'de |
| 13:00 | Sözleşme arayüzü ve `abi.ts` donduruldu |
| 13:10 | İlk Vercel yayını (boş iskelet); yayın riski erken kapanır |
| 13:30 | Sözleşme testnet'te, adres `contract.ts`'de |
| 14:30 | Altı demo adımı yerelde uçtan uca çalışıyor |
| 15:00 | Aynı akış canlı sitede çalışıyor; ölçümler alındı |
| 15:15 | **Özellik dondurma.** Sonrası yalnızca hata düzeltme |
| 15:15-15:40 | Prova, README son hâli, repo public, sözleşme doğrulama |
| 15:40-16:05 | Video kaydı (90 sn) ve yeniden çekim payı |
| 16:05-16:20 | blitz.devnads.com teslimi |
| 16:20-16:30 | Pay |

**Demo (90 sn), `docs/DEMO.md`'de ayrıntılanır**
1. Normal: veri geliyor, pano yeşil.
2. Tehlike: sürgü yükselir, işlem onaylanınca alarm açılır.
3. Çatışma: işletme kapatmayı dener; sözleşme reddeder ve denemeyi kaydeder.
4. Kesinti: benzetim durur; izleyici kesintiyi zincire yazar.
5. İyileşme: veri normale döner, beş güvenli ölçümden sonra iki onayla olay kapanır.
6. Kanıt: olay kapandı ama geçmiş ve reddedilen deneme gezginde duruyor.

## 9. Değerlendirme, riskler ve yedek plan

**Puan ölçütlerine göre nesnel beklenti (1-5)**

| Ölçüt | Ağırlık | Beklenti | Gerekçe |
|---|---|---|---|
| Execution | %24 | 4 | Kapsam dar, tek sözleşme. Risk süre ve ekibin ilk hackathon'u. |
| On-chain necessity / Monad fit | %20 | 4 | Veriyi tutan taraf gizlemekte çıkarı olan taraf; kural kodda, ödeme yok. Monad payı saniyelik kayıt; tek sensörle ölçek iddiası zayıf. |
| Problem & promise | %16 | 3 | Sorun net. Yakın vadeli gerçek kullanıcı zayıf: gerçek sensör yok, kurum benimsemesi uzun. |
| Originality | %12 | 3 | Blitz arşivinde iş güvenliği alarmı yok; yapı Safe Stock ve Kanarya'ya benziyor. Akademide izinli zincirle maden sensör kaydı önerileri var. |
| Presentation | %8 | 4 | Demoda açık bir çatışma sahnesi var. |
| Community vote | %20 | belirsiz | Konu salonda karşılık bulur; ölümlü bir kaza örneği dikkatli dil ister. |

**Kapılar**
- Built at the event: repo geçmişi bugünden; önceki çalışma beyanı README'de.
- Deployed on Monad: 13:30 hedefi; adres README ve teslim metninde.
- Honest pitch: başlık iddiası dar tutulur ve demoda aynen gösterilir.

**Riskler**

| Risk | Önlem |
|---|---|
| Süre yetmez | Kesme sırası (bölüm 2). 15:15'te çalışmayan özellik çıkarılır. |
| Testnet MON biter | Benzetim yalnızca prova ve çekimde çalışır. İlk entegrasyonda işlem başı maliyet ölçülür; yüksekse gönderim 2 saniyede bire iner. |
| RPC yavaş ya da sınırlı | Okuma saniyede bir; `sendAndWait` içinde tek yeniden deneme. Çekim öncesi prova. |
| Art arda işlemde nonce hatası | Yerel nonce sayacı `sendAndWait` içinde; hata olursa zincirden yeniden okur. |
| Sözleşme arayüzü geç değişir | 13:00'te dondurma; değişiklik yalnızca "Herkes" girdisiyle. |
| Vercel yayını son anda bozulur | 13:10'da boş iskelet yayınlanır. |
| Dosya çakışması | Her özellik kendi klasöründe; ortak dosyaların tek sahibi Kerem. |
| "Sunucuyla da olur" itirazı | Cevap: sunucuyu işleten taraf kapatabilir; burada kapatma kuralı kimsenin elinde değil. |
| "Sensör yalan söylerse" itirazı | Sınır olarak açıkça söylenir; kanıtlanan şey gönderilen verinin ve kapatma kararının kaydıdır. |

**Dil.** Amasra örneği tek cümleyle ve "basına yansıyan bilirkişi raporuna göre" kaydıyla kullanılır. Manipülasyon iddiaları ve "bu ürün olsaydı önlenirdi" iması kullanılmaz.

## 10. Açık sorular ve kararlar

**Verilen kararlar**
- Konu: sensör alarmı için bağımsız kayıt katmanı (Kerem, 19 Aralık).
- Proje adı Kassandra; "Kanarya" Blitz Antalya'daki KANARYA projesiyle çakıştığı için kullanılmadı (Kerem, 19 Aralık).
- Kapsam genel sensör, anlatım maden örneğiyle (Kerem, 19 Aralık).
- wagmi yok, tarayıcı cüzdanları; Vite, Next.js değil (Claude'un kararı, risk azaltmak için; Kerem değiştirebilir).
- Kod tanımlayıcıları İngilizce, arayüz metni Türkçe (Claude'un kararı).

**Kerem'den beklenenler**
1. Deploy cüzdanı: `cast wallet new monad-deployer -p`, faucet ya da blitz.devnads.com'dan MON.
3. Demo cüzdanlarına MON gönderme (kurulum sayfasındaki adreslere).
4. Vercel yayını, repoyu public yapma, video kaydı, teslim.

**Açık teknik sorular (ilk entegrasyonda cevaplanır)**
- `submitReading` işlem başı maliyeti kaç MON; saniyede bir gönderim bütçeye sığıyor mu.
- Kurulu viem sürümünde `sendRawTransactionSync` var mı.
