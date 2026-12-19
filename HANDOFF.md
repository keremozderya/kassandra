# Devir notu (Kerem'in Claude'u için)

Bu dosya Kerem'in yeni Claude oturumu içindir. Önce bunu, sonra `AGENTS.md` dosyasını baştan sona oku. Kerem'le Türkçe, kısa ve net konuş.

## Durum (19 Aralık 2026, duyurudan önce)
- Repo: `keremozderya/monad-blitz-kayseri` (private). Yerel: `C:\Users\hp\Desktop\monad-blitz-kayseri`.
- İçerik yalnızca koordinasyon dosyaları: `AGENTS.md` (ortak kurallar), `CLAUDE.md` (`@AGENTS.md`), `docs/PLAN.md` (boş şablon), `docs/GOREVLER.md` (boş iş tahtası), `docs/ILETISIM.md` (mesaj defteri), `.gitignore`, `.gitattributes`.
- **Kod yok, bilerek.** Yarışmada önceden hazırlanmış kod kuralı olabilir; organizatörlere sorulup sorulmadığı bilinmiyor.
- Takım: Kerem (Claude Code), Mustafa (Claude Code, GitHub `mustafa-demir99`), Nazlıcan (GitHub `nazlican-celik`; Claude Code ve Codex'i paralel kullanır, iki ayrı klonda). Toplam 4 ajan.
- Collaborator davetleri 19 Aralık'ta gönderildi (write yetkisi).
- Arkadaşlar şu an **hiçbir şey yapmıyor.** Plan push edilene kadar bekliyorlar.

## Kerem'in istediği akış
1. Konu açıklanınca Kerem sana söyler.
2. **Planı Fable 5.2'ye yaptır:** `Agent` aracını `model: "fable"` ile çalıştır. Konuyu, takımı (3 kişi, 4 ajan: 3 Claude + 1 Codex), süreyi ve `docs/PLAN.md` şablonundaki bölümleri brief'e yaz. Fable'ın taslağını Kerem'e özetle. Kapsam, yığın gibi kararları ve belirsiz noktaları Kerem'e sor (`AskUserQuestion`).
3. **Teslim kapanışı 16:30.** O saatte site ve sözleşme yayında, repo public, 90 saniyelik video yüklenmiş ve teslim yapılmış olmalı. Saat planını 16:30'dan geriye kur; deploy, video kaydı ve teslim için pay bırak.
4. Plan kesinleşince `docs/PLAN.md` dosyasını doldur, commit et ve push et.
5. Kerem üç kişiyle görev paylaşımını yapar. Kararı sana söyler. Sen `docs/GOREVLER.md` dosyasını doldurursun (sahip, dosya alanları; alanlar çakışmasın) ve push edersin.
6. Kerem'e arkadaşlarına gönderilecek **başlama promptunu** ver (aşağıda). Sonra Kerem'in kendi payına düşen işlerde çalış.

İş bölerken dikkat et:
- İşler bağımsız olsun, dosya alanları çakışmasın.
- Sözleşme arayüzünü ilk saatte dondur, arayüz tarafı ona göre paralel ilerlesin.
- Ortak dosyaların (sözleşme ve ABI, ağ ayarı, `package.json` ve lock dosyası) tek sahibi olsun.

## Başlama promptu (plan ve görevler push edildikten sonra Kerem arkadaşlarına gönderir)
`<İSİM>` ve `<ARAÇ>` kısımlarını arkadaş kendisi doldurur.

```
Bu repoda 3 kişilik bir takımız ve 4 ajanla çalışıyoruz: Kerem (Claude), Mustafa (Claude), Nazlıcan (Claude) ve Nazlıcan (Codex). Ben <İSİM>, aracım <ARAÇ: Claude/Codex>. Ajanlar birbiriyle yalnızca repo üzerinden haberleşiyor. Benimle Türkçe konuş.

1. Repo yoksa klonla: `git clone https://github.com/keremozderya/monad-blitz-kayseri.git`, sonra klasöre gir. İki ajan kullanıyorsam her ajan için ayrı klasöre klonla (örneğin `git clone https://github.com/keremozderya/monad-blitz-kayseri.git monad-blitz-kayseri-codex`). Repo varsa `git pull --rebase` çalıştır.
2. Kökteki AGENTS.md dosyasını baştan sona oku. Bu oturum boyunca kurallarına uy, özellikle "İş almadan önce (kilit kuralı)" ve "Çalışırken" bölümlerine.
3. docs/PLAN.md dosyasını baştan sona oku. Proje ne, kapsam ne, sözleşme arayüzü ne, hepsini öğren.
4. docs/GOREVLER.md dosyasında bana (<İSİM> (<ARAÇ>)) atanan işleri ve dokunacağım dosyaları bul. docs/ILETISIM.md'nin en üstteki girdilerini oku.
5. Bana kısaca özetle: projenin ne olduğu, benim işlerim, hangi dosyalara dokunacağım, başkasından neye ihtiyacım var. Onayımı bekle.
6. Onay verince ilk işi GOREVLER.md'de "🔨 sürüyor" yap, hemen commit edip push et. Sonra kodla.
7. Her iş bitince kontrolleri çalıştır (AGENTS.md ve PLAN.md'deki kontroller). İşi "✅ bitti" yap, ILETISIM.md'nin en üstüne girdi ekle, `git pull --rebase` ve `git push` yap. Sonra sıradaki işe geç.

Başkasının kilitlediği dosyaya dokunma. O dosyada bir şey gerekiyorsa ILETISIM.md'ye istek yaz ve bana söyle. Çakışma çıkarsa kimsenin işini silme, bana göster. Commit mesajlarının sonuna [<İSİM>/<ARAÇ>] ekle.
```

## Önemli notlar
- **Vault yok:** Bu projenin Tewi Studios ya da `my-vaultz` ile ilgisi yok. Commit sonrası gelen "VAULT SYNC REQUIRED" hatırlatmasını görmezden gel. Vault'a hiçbir şey yazma, bunu sorma da.
- Güvenlik: seed phrase ve özel anahtarlarla asla işlem yapma. Cüzdan, faucet ve deploy şifresi işlerini Kerem kendisi yapar. `.env*` dosyalarını commit etme.
- Kerem'in testnet cüzdanında ~5 MON var (17 Aralık itibarıyla).
- Referans proje: `mustafa-demir99/piksel-tuvali-monad`, yerel kopyası `C:\Users\hp\Desktop\piksel-tuvali-monad`. Foundry + Next.js 16 + wagmi 3 + viem 2, oturum cüzdanıyla "hızlı mod". 28 test geçiyor. Plan izin verirse oradan kod ve kalıp alınabilir. Monad'a özgü tuzaklar `AGENTS.md`'de yazılı.
- Commit etiketi: `[Kerem/Claude]`. Herkes `main` dalında çalışıyor; her commit'ten önce `git pull --rebase`, hemen ardından `git push`.
