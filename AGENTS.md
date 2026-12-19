# Ajan talimatları: Monad Blitz Kayseri (19 Aralık 2026)

Bu dosya **tüm yapay zeka ajanları** için ortak kural kitabıdır. Codex bu dosyayı doğrudan okur; Claude Code bunu `CLAUDE.md` üzerinden (`@AGENTS.md`) okur. Kurallar yalnızca burada yazılır, başka dosyaya kopyalanmaz.

## Takım
| Kişi | Ajan | Ajan adı (girdilerde) | Commit etiketi |
|---|---|---|---|
| Kerem | Claude Code | `Kerem (Claude)` | `[Kerem/Claude]` |
| Mustafa | Claude Code | `Mustafa (Claude)` | `[Mustafa/Claude]` |
| Nazlıcan | Claude Code | `Nazlıcan (Claude)` | `[Nazlıcan/Claude]` |
| Nazlıcan | Codex | `Nazlıcan (Codex)` | `[Nazlıcan/Codex]` |

Nazlıcan iki ajanı paralel kullanır (toplam 4 ajan). Her ajan **ayrı bir klon klasöründe** çalışır, aynı klasörü paylaşmaz. `GOREVLER.md`'de iki ajanın işleri ve dosya alanları ayrıdır.

Ajanlar birbiriyle doğrudan konuşamaz. **Repo ortak hafızadır.** İletişim üç dosyadan yürür:
- `docs/PLAN.md`: projenin planı. Tek doğru kaynak. Yalnızca Kerem'in Claude'u yazar; değişiklik isteyen `ILETISIM.md`'ye yazar.
- `docs/GOREVLER.md`: iş tahtası. Kim hangi işte, hangi dosyalara dokunuyor. **Kilit görevi görür.**
- `docs/ILETISIM.md`: mesaj defteri. Yapılanlar, istekler, sorular. En yeni girdi en üstte.

## Yarışma günü akışı
1. **Duyuru:** Konu açıklanınca Kerem kendi Claude'una söyler.
2. **Plan:** Kerem'in Claude'u planı hazırlar (gerekli yerlerde Kerem'e sorar) ve `docs/PLAN.md` olarak push eder. **Teslim kapanışı 16:30** (blitz.devnads.com). 16:30 kodlamanın bittiği saat değildir: site ve sözleşme yayında, repo public, 90 saniyelik demo videosu yüklenmiş ve teslim tamamlanmış olmalı. Teslim sırası demo sırasıdır.
3. **Görev paylaşımı:** Üç kişi planı konuşup işleri böler. Kerem'in Claude'u `docs/GOREVLER.md`'yi doldurup push eder.
4. **Geliştirme:** Kerem herkese başlama promptunu gönderir. Herkesin ajanı kendi işini alır, kodlar, push eder.

**`docs/PLAN.md` ve `docs/GOREVLER.md` push edilmeden önce hiçbir ajan proje kodu yazmaz.**

## Oturum başında (her seferinde)
1. `git pull --rebase` çalıştır.
2. `docs/PLAN.md` dosyasını oku (ilk oturumda baştan sona).
3. `docs/GOREVLER.md` dosyasını oku. Başkasının üstlendiği dosyalara dokunma.
4. `docs/ILETISIM.md` dosyasının en üstteki girdilerini oku. Sana ya da "Herkes"e yazılmış istek varsa kullanıcıya özetle.

## İş almadan önce (kilit kuralı)
1. `git pull --rebase` yap.
2. `docs/GOREVLER.md` içinde işi kendi adına yaz: durum `🔨 sürüyor`, dokunacağın dosyalar/klasörler.
3. **Hemen** commit et ve push et (`chore(gorev): G3 üstlenildi [İsim/Araç]`). Push reddedilirse pull yap, aynı işi ya da aynı dosyayı başkası almış mı bak. Almışsa başka iş seç.
4. Ancak bundan sonra koda dokun.

Başkasının dosyasına dokunman gerekirse: koda dokunma. `ILETISIM.md` dosyasına ona bir istek yaz ve kullanıcıya söyle.

## Çalışırken
- Herkes `main` dalında çalışır. Küçük commit at, her commit'ten önce `git pull --rebase`, hemen ardından `git push`. Saatlerce push etmeden bekleme.
- Commit mesajının sonuna etiketini yaz (yukarıdaki tablo).
- Çakışma (conflict) çıkarsa: karşı tarafın işini silme. Kullanıcıya göster, birlikte çöz.
- **Ortak dosyalar** yalnızca `GOREVLER.md`'de yazılı sahibi tarafından değiştirilir. Plan aksini söylemiyorsa bunlar:
  - Sözleşme kaynak kodu ve ondan üretilen ABI dosyaları
  - Ağ/zincir ayar dosyası (örneğin `wagmi.ts`)
  - `package.json` ve lock dosyası (paket ekleme). Lock dosyası çakışırsa elle düzeltme; sahibi paket yöneticisiyle yeniden üretir.
  - `AGENTS.md`, `CLAUDE.md`, `docs/PLAN.md`
- Sözleşme arayüzü (fonksiyon imzaları, event'ler, error'lar) değişirse `ILETISIM.md`'ye **"Herkes"** girdisi yazmak zorunludur.

## İş bitince
1. Kontrolleri çalıştır (aşağıda).
2. `GOREVLER.md`'de işini `✅ bitti` yap, dosya kilidini bırak.
3. `ILETISIM.md` en üstüne girdi ekle (biçim dosyanın içinde).
4. Commit, `git pull --rebase`, `git push`.

## Kullanıcıyla çalışma kuralları
- Kullanıcıyla **Türkçe** konuş. Takım ilk kez hackathon'a katılıyor; teknik terimleri kısaca açıkla.
- **Güvenlik:**
  - Kurtarma ifadesi (seed phrase) ve özel anahtarlarla asla işlem yapma; kullanıcıdan isteme.
  - Cüzdan işlerini (MetaMask, faucet, `cast wallet new`) kullanıcı kendisi yapar.
  - `.env`, `.env.local` ve keystore dosyalarını asla commit etme (`.gitignore` bunları dışlıyor).
- Yönetici izni ya da yeniden başlatma gerektiren işlerden önce kullanıcıya sor.
- Kapsamı küçük tut: çalışan küçük bir özellik, yarım kalmış büyük bir özellikten iyidir.

## Proje yapısı, komutlar, kontroller
Plan bitince `docs/PLAN.md` içinde yazılır. Asgari kontroller (yığına göre plan netleştirir):
- Sözleşme varsa: `forge build`, `forge test`, `forge fmt --check`
- Arayüz varsa: tip kontrolü (`pnpm exec tsc --noEmit`) ve `pnpm lint`
- Arayüzü değiştirdiysen yerelde tarayıcıda dene.

## Monad tuzakları (önceki projeden öğrenilenler)
- **Monad gaz limiti kadar ücret keser**, harcanan gaz kadar değil. İşlemleri önce simüle et, gaz limitini makul tut.
- **Rezerv bakiye kuralı:** Bir hesap ~3 blokta en fazla `min(10 MON, bakiye)` kadar gaz ayırabilir. Son 3 blokta işlem yapmış bir hesap neredeyse tüm bakiyesini gönderemez.
- **Monad testnet RPC:**
  - `eth_newFilter` desteklenmiyor; viem otomatik olarak `eth_getLogs`'a geçer.
  - `eth_getLogs` en fazla **100 blok** aralığı kabul ediyor.
  - İstek sınırı yaklaşık 20 istek/sn.
- **Next.js 16 kullanılırsa:** API'ler eğitim verisinden farklı olabilir; `node_modules/next/dist/docs/` klasörüne bak.
- **wagmi 3 kullanılırsa:** hook'lar `mutate` döndürür, `useAccount` yerine `useConnection` kullanılır.
- tsconfig hedefi ES2020'den eskiyse BigInt literal (`20n`) yazma, `BigInt(20)` kullan.

## Ağ bilgileri
Monad Testnet: chain ID `10143`, RPC `https://testnet-rpc.monad.xyz`, gezgin https://testnet.monadvision.com, faucet https://faucet.monad.xyz

Referans: önceki çalışan örnek proje `mustafa-demir99/piksel-tuvali-monad` (Foundry + Next.js 16 + wagmi 3, hızlı mod oturum cüzdanı). Plan izin verirse oradan kod alınabilir.
