# İş tahtası (kilit tablosu)

Kurallar `AGENTS.md` → "İş almadan önce". Kısaca:
1. `git pull --rebase`
2. Sana atanmış işi `🔨 sürüyor` yap, dosyalarını yaz.
3. **Hemen** commit + push. Push reddedilirse pull yap, tekrar bak.
4. Sonra koda dokun. Bitince durumu `✅ bitti` yap.

Durumlar: `⬜ boş` · `🔨 sürüyor` · `⏸ bekliyor` (sebebini Not'a yaz) · `✅ bitti`

Bir dosya ya da klasör aynı anda yalnızca bir `🔨 sürüyor` satırında olabilir.

Plan: `docs/PLAN.md`. Her işin beklenen davranışı PLAN bölüm 7'de, sözleşme arayüzü bölüm 5'te.

## Alan sahipliği
Başka biri o alanda iş alacaksa önce `ILETISIM.md`'den sahibine sorar.

| Alan | Sahip |
|---|---|
| `contracts/**` | Kerem (Claude) |
| `web/` kök dosyaları (`package.json`, `pnpm-lock.yaml`, `vite.config.ts`, `tsconfig*.json`, `index.html`, lint ayarı) | Kerem (Claude) |
| `web/src/main.tsx`, `web/src/App.tsx` | Kerem (Claude) |
| `web/src/lib/**`, `web/src/chain/**` | Kerem (Claude) |
| `web/src/features/kurulum/**` | Kerem (Claude) |
| `web/src/features/sensor/**`, `web/src/features/izleyici/**` | Mustafa (Claude) |
| `web/src/features/pano/**` | Kerem (Claude) |
| `web/src/features/hakkinda/**`, `README.md`, `docs/DEMO.md`, `docs/TESLIM.md` | Nazlıcan (Claude) |
| `AGENTS.md`, `CLAUDE.md`, `docs/PLAN.md` | Kerem (Claude) |
| `docs/GOREVLER.md`, `docs/ILETISIM.md` | Herkes (yalnızca kendi satırı ve kendi girdisi) |

Paket eklemek gerekirse `ILETISIM.md`'den Kerem (Claude)'a yaz; `package.json` ve lock dosyasına yalnızca o dokunur.

## İşler
| ID | İş | Sahip | Dosyalar / klasörler | Durum | Not |
|---|---|---|---|---|---|
| G1 | Arayüz iskeleti, ortak kütüphane, yönlendirme | Kerem (Claude) | `web/` kök dosyaları, `web/src/main.tsx`, `web/src/App.tsx`, `web/src/lib/**`, `web/src/chain/**` | ✅ bitti | İskelet main'de. Kullanım notları ILETISIM 12:50 girdisinde. |
| G2 | Sözleşme, testler, deploy betiği, ABI | Kerem (Claude) | `contracts/**`, `web/src/chain/abi.ts`, `web/src/chain/contract.ts` | ✅ bitti | Testnet adresi `0x4F691cF44D061Bc6fa373cEa567805B06A744a52`, `contract.ts`'de. 29 test geçiyor. |
| G3 | Kurulum sayfası: demo cüzdanları, bakiye, sensör kaydı | Kerem (Claude) | `web/src/features/kurulum/**` | ✅ bitti | Yerel zincirde denendi: kayıt, ölçüm, ret, iki onayla kapatma çalışıyor. |
| G4 | Sensör benzetimi sayfası | Mustafa (Claude) | `web/src/features/sensor/**` | ✅ bitti | Yerelde ve testnet'te denendi: saniyede bir gönderim, alarm açma, durdurma çalışıyor. |
| G5 | Bağımsız izleyici sayfası | Mustafa (Claude) | `web/src/features/izleyici/**` | ✅ bitti | Yerelde ve testnet'te denendi: kesinti bildirimi, tekrar bildirmeme, boş cüzdanda durma çalışıyor. |
| G6 | Pano: canlı durum, açık olay, geçmiş, onay düğmeleri | Kerem (Claude) | `web/src/features/pano/**` | ✅ bitti | Yerel zincirde uçtan uca denendi: alarm, kapatma reddi ve kaydı, iki onayla kapatma, geçmiş. Testnet denemesi G8. |
| G7 | README, demo metni, teslim metni, hakkında sayfası | Nazlıcan (Claude) | `README.md`, `docs/DEMO.md`, `docs/TESLIM.md`, `web/src/features/hakkinda/**` | ✅ bitti | Kontrol edildi (14:12): ad, site adresi ve ölçümler Mustafa 13:23 ile aynı. Yalnızca demo videosu bağlantısı boş. |
| G8 | Entegrasyon, Vercel, sözleşme doğrulama, ölçümler | Kerem (Claude) | tümü (yalnızca 15:15 dondurmasından sonra, hata düzeltme) | 🔨 sürüyor | Sıra: testnet uçtan uca deneme, yayın, ölçümler. |
| G9 | Küçük testnet provası (yerel site, testnet sözleşmesi) | Mustafa (Claude) | Kod yok; yalnızca `docs/ILETISIM.md` girdisi | ✅ bitti | Ret, beş güvenli ölçüm, iki onayla kapatma çalıştı. Kapsam 14:12 girdisiyle küçültüldü; canlı site ve kesinti adımı denenmedi. |
| G10 | Sensör sayfasına kademeli yükselt / düşür senaryo düğmeleri | Mustafa (Claude) | `web/src/features/sensor/**` | ✅ bitti | Yerel zincirde denendi. Yayın bekliyor (Kerem). |
| G11 | Sensörler sayfası: zincirdeki bütün sensörler ve canlı durumları | Kerem (Claude) | `web/src/features/sensorler/**`, `web/src/App.tsx`, `web/src/lib/reads.ts` | ✅ bitti | Testnet verisiyle denendi: iki sensör, durumları ve işletme adresleri listeleniyor; "Panoda aç" çalışıyor. |
| G12 | Gerçek sensör betiği: komut satırından ölçüm gönderme | Mustafa (Claude) | `tools/gateway/**` | ✅ bitti | Yerel zincirde denendi. Testnet'te yalnızca okuma ve anahtar kontrolü denendi; ölçüm gönderimi için anahtarı Mustafa girecek. |
| G13 | README: bir işletme bugün nasıl kullanır, yol haritası | Nazlıcan (Claude) | `README.md`, `docs/TESLIM.md`, `docs/DEMO.md` | ✅ bitti | README kullanım ve yol haritası, TESLIM cümlesi, DEMO sekme adı ve sıra. ILETISIM 15:00. |
| G14 | Demo videosu (85 sn, gerçek testnet işlemleri) | Kerem (Claude) | `web/public/kassandra-demo.mp4`, `tools/demo-video/**` | ✅ bitti | İki çekim; ikincisi bağımsız kare denetiminden sonra alındı. |

## Saat hedefleri (ayrıntı PLAN bölüm 8)
- 12:55 iskelet main'de · 13:00 arayüz dondu · 13:30 sözleşme testnet'te
- 14:30 yerelde uçtan uca · 15:00 canlıda uçtan uca · **15:30 özellik dondurma** (15:15'ten kaydırıldı)
- 15:40 video · 16:05 teslim · 16:30 kapanış
