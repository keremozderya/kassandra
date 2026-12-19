# Demo videosu kaydedici

`web/public/kassandra-demo.mp4` bu araçla üretildi (yayında: https://keremozderya.github.io/kassandra/kassandra-demo.mp4). Yerelde çalışan siteyi tek bir 1920×1080 sayfada açar,
açılış ve kapanış kartlarını gösterir, altı demo adımını **gerçek Monad testnet işlemleriyle** oynatır ve
sayfayı videoya kaydeder. Kurgu, kesme ya da sonradan eklenen görüntü yoktur; yalnızca baştaki hazırlık
süresi (sensör kaydı ve sayfaların yüklenmesi) kırpılır.

- `film.html`: açılış, sorun, kapanış kartları ve üç sayfayı (Pano, Benzetim, İzleyici) yan yana gösteren düzen.
- `record.mjs`: tarayıcıyı sürer. Video için ayrı bir sensör kaydeder (sessizlik sınırı 6 sn, kapatma için
  3 güvenli ölçüm; kesmesiz çekim 90 saniyeye sığsın diye), adımları sırayla oynatır, her adımın gerçekten
  gerçekleştiğini ekrandan doğrular ve `timeline.json` yazar.
- `score.mjs`: müziği ve ses efektlerini sentezler (hazır kayıt ya da örnek yok) ve `timeline.json`'daki anlara oturtur:
  saat tıkları, 18:09'dan sonra mutlak sessizlik, eşik aşımında bip, rette alçak vuruş, kapanışta çanlar.
  Sensör veri gönderirken saniyelik bir nabız çalar; sensör susunca nabız da kesilir.
- `convert.mjs`: kaydı 30 fps H.264 MP4'e çevirir ve denetim için kareler çıkarır.

## Çalıştırma

Site yerelde testnet'e bağlı çalışıyor olmalı (`web/` içinde `pnpm dev`, `web/.env.local` yok).
Araç kendi klasöründe `playwright-core` ve `ffmpeg-static` ister; bilgisayarda Chrome kurulu olmalı.

```
npm i playwright-core ffmpeg-static
npx playwright-core install ffmpeg
node record.mjs wallets     # film tarayıcısındaki dört demo cüzdanının adresleri; bunlara testnet MON gönderilir
node record.mjs record      # kayıt; çıktı ./out
node convert.mjs ./out ./out/kassandra-demo.mp4
```

Bir çekim yaklaşık 45 işlem gönderir (yaklaşık 0,5 MON).

## Açılıştaki bilgilerin kaynağı

Amasra bölümündeki tarih, saatler (18:05, 18:09), iki ölçüm değeri (%1,55, %1,69) ve can kaybı sayısı
basına yansıyan bilirkişi raporu haberlerine dayanır (DHA). Ara ölçüm değeri, yorum ya da "bu ürün olsaydı
önlenirdi" iması yoktur. Müzik ve efektler `score.mjs` ile sentezlenmiştir; yapay görüntü kullanılmamıştır.
Seslendirme ElevenLabs ile üretilmiş yapay sestir; `mix.mjs` parçaları zaman çizelgesine yerleştirir ve konuşma sırasında müziği kısar.
