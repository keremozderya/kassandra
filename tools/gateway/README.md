# Gerçek sensörden ölçüm gönderme

`send-reading.mjs`, bir cihazın okuduğu değeri Kassandra sözleşmesine yazar. Sitedeki sensör benzetiminin yerine geçer: pano, izleyici ve kapatma kuralları aynı şekilde çalışır. Bilgisayar, Raspberry Pi ya da Node.js çalıştırabilen başka bir cihaz yeterlidir.

> **Yalnızca testnet içindir.** Gerçek değer taşıyan bir cüzdanın anahtarını kullanma. Bu betik yerel alarmın ya da tahliye sisteminin yerini tutmaz ve sensörün doğru ölçtüğünü kanıtlamaz.

Betik yerel zincirde denendi. Henüz gerçek bir sensör donanımıyla denenmedi.

## Kurulum

Node.js 20 ya da üstü gerekir.

```
cd tools/gateway
npm install
```

(`pnpm install` de olur.)

## Gönderici anahtarı

Sözleşme, bir sensör için yalnızca kayıttaki "Sensör (gönderici) adresi"nden gelen ölçümü kabul eder. İki yol var:

**Cihaza özel yeni anahtar (önerilen)**
1. `cast wallet new` ile bir anahtar üret ([Foundry](https://getfoundry.sh) gerekir). Anahtar ekrana yazılır; kimseyle paylaşma.
2. Çıkan adrese biraz testnet MON gönder.
3. Sitedeki Kurulum sayfasında sensörü kaydederken bu adresi "Sensör (gönderici) adresi" alanına yaz.

**Sitedeki Sensör cüzdanı (hızlı deneme için)**
Sensörü kaydettiğin tarayıcıda siteyi aç, F12 ile konsola geç ve `copy(localStorage.getItem('acik-alarm:burner:reporter'))` yaz. Anahtar panoya kopyalanır. Bu anahtarı kullanırken sitedeki benzetimi durdur: ikisi aynı anda gönderirse işlem sıraları çakışır.

Anahtar yalnızca `KASSANDRA_REPORTER_KEY` ortam değişkeninden okunur. Betik onu dosyaya yazmaz ve ekrana basmaz. Aşağıdaki komutlar anahtarı sorar, böylece komut geçmişine de girmez.

PowerShell:
```powershell
$env:KASSANDRA_REPORTER_KEY = [System.Net.NetworkCredential]::new('', (Read-Host 'Anahtar' -AsSecureString)).Password
```

Bash:
```bash
read -rsp 'Anahtar: ' KASSANDRA_REPORTER_KEY && export KASSANDRA_REPORTER_KEY
```

## Kullanım

Tek ölçüm:
```
node send-reading.mjs --sensor 3 --value 0.42
```

Sürekli gönderim. Standart girdideki her satır bir ölçümdür:
```
sensor-okuyucu | node send-reading.mjs --sensor 3 --stdin
```

`sensor-okuyucu` yerine, her satıra bir sayı yazan kendi programını koy.

- Değer sensörün kendi birimindedir. Betik onu 100 ile çarpıp tam sayıya yuvarlar, yani iki ondalık basamak saklanır. `0.42` ve `0,42` aynıdır.
- Eksi değer için `--value=-5` yaz.
- Ölçümler sırayla gönderilir, hiçbiri atlanmaz. Cihaz zincirin onayından hızlı yazarsa kuyruk birikir ve ölçümler geç kaydedilir. Saniyede birden sık gönderme.
- Ölçüm gelmeyen süre sensörün sessizlik sınırını aşarsa veri kesilmiş sayılır. Gönderim aralığını bu sınırdan kısa tut.

## Hatalar ve çıkış kodları

| Kod | Anlamı |
|---|---|
| 0 | Bütün ölçümler zincire yazıldı |
| 1 | En az bir ölçüm yazılamadı (ağ, bakiye, yanlış anahtar, sayı olmayan satır) |
| 2 | Komut ya da ortam değişkeni yanlış; hiçbir şey gönderilmedi |

`--stdin` ile sayı olmayan satırlar atlanır ve bildirilir. Üst üste üç gönderim başarısız olursa betik durur. Gönderim onay beklerken zaman aşımına uğrarsa ölçüm yine de zincire girmiş olabilir; yeniden göndermeden önce panoya bak.

## Maliyet

Monad, harcanan gaz kadar değil gaz limiti kadar ücret keser. 102 gwei gaz fiyatıyla sıradan bir ölçüm 0,00816 MON, olay açan ölçüm 0,02652 MON tutar. Saniyede bir ölçüm dakikada yaklaşık 0,49 MON eder; gerçek kullanımda daha seyrek göndermek yeterli olabilir.

## Yerel zincirde deneme

`KASSANDRA_RPC_URL` ve `KASSANDRA_CONTRACT` verilirse betik testnet yerine yerel zincire (anvil, 31337) bağlanır. Anvil'i `anvil --block-time 1` ile aç.
