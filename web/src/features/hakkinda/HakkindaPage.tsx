import { IS_CONTRACT_SET, OPEN_ALARM_ADDRESS } from '../../chain/contract'
import { chain } from '../../chain/monad'
import { AddressLink, DataList, DataRow, Mono, Notice, PageHeader, Panel } from '../../lib/ui'

const CLOSE_CONDITIONS = [
  { title: 'Veri akışı güncel', text: 'Sensör susmamış olmalı. Son ölçüm, sensörün sessizlik süresinden eski olmamalı.' },
  { title: 'Son ölçümler güvenli', text: 'Art arda yeterli sayıda ölçüm güvenli aralıkta olmalı (demo sensöründe 5 ölçüm).' },
  { title: 'İşletme onayladı', text: 'Sensörü kaydeden işletme adresi kapatmayı onaylamalı.' },
  { title: 'Bağımsız temsilci onayladı', text: 'Kayıtta belirtilen temsilci adresi de ayrıca onaylamalı.' },
] as const

const LIMITS = [
  'Gaz dedektörü ya da tahliye sistemi değildir. Yerel alarm ve tahliye bu kaydı beklememelidir; mevcut sistemin üstüne eklenen bağımsız bir kayıt katmanıdır.',
  'Sensörün doğru ölçtüğünü kanıtlamaz. Sensöre fiziksel müdahaleyi (yanlış yere koyma, hava tutma) çözmez.',
  'Demoda gerçek sensör yoktur; veri tarayıcıdaki benzetimden gelir.',
  '"Kim gördü" kaydedilmez. Kaydedilen, hangi adresin ne gönderdiği ve neyi onayladığıdır.',
  'Olayın kapanması kaydın kapanmasıdır; ortamın güvenli olduğu kararı değildir.',
] as const


export default function HakkindaPage() {
  return (
    <>
      <PageHeader
        title="Hakkında"
        description="Tehlikeyi bildiren sistemin tek kontrolü, tehlikenin duyulmasını istemeyebilecek taraftaysa ne olur?"
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Ne yapar" className="lg:col-span-2">
          <div className="max-w-[72ch] space-y-3">
            <p>
              Kassandra, bir güvenlik sensörünün alarmını herkese açık bir kayda dönüştürür. Sensör verisi Monad'daki tek
              bir sözleşmeye saniyede bir yazılır. Ölçüm güvenli aralığın dışına çıkınca sözleşme bir olay açar ve bu olayı
              herkes görebilir.
            </p>
            <p>
              Sensör susarsa bunu herkes zincire bildirebilir; sözleşme sürenin gerçekten dolduğunu kendisi kontrol eder.
              Sözleşmenin sahibi, yönetici fonksiyonu ve yükseltme yolu yoktur.
            </p>
            <p className="font-medium">İşletme, zincire ulaşmış bir alarmı tek başına kapatamaz ve silemez.</p>
          </div>
        </Panel>

        <Panel title="Nasıl kapanır">
          <p className="mb-4 text-muted">Bir olay ancak bu dört koşul birlikte sağlanınca kapanır.</p>
          <ol className="space-y-4">
            {CLOSE_CONDITIONS.map((c, i) => (
              <li key={c.title} className="flex gap-3">
                <Mono className="pt-0.5 text-muted">{i + 1}</Mono>
                <div>
                  <p className="font-medium">{c.title}</p>
                  <p className="text-sm text-muted">{c.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-5 text-sm text-muted">
            Koşullar sağlanmadan yapılan kapatma denemesi işlemi geri çevirmez: deneme reddedilir, reddedilen deneme sayacı
            artar ve deneme zincirde kayıtlı kalır.
          </p>
        </Panel>

        <Panel title="Ne değildir">
          <ul className="list-disc space-y-2.5 pl-5">
            {LIMITS.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </Panel>

        <Panel title="Ölçümler">
          <p className="mb-2 text-sm text-muted">
            Monad testnet'te demo sensörüyle, tarayıcıdan ölçülen değerler. İlk ölçüm 19 Aralık 13:23 (61 ölçüm, resmî
            RPC), ikincisi demo provası 14:38-14:40 (50 ölçüm, etkinlik ağı, yedekli RPC). Garanti değil, ölçtüğümüz
            değerlerdir.
          </p>
          <DataList>
            <DataRow label="Medyan onay süresi, 13:23 (61 ölçüm)">507 ms</DataRow>
            <DataRow label="Medyan onay süresi, demo provası (50 ölçüm)">626 ms</DataRow>
            <DataRow label="Onay süresi, en düşük – en yüksek (13:23)">260 – 823 ms</DataRow>
            <DataRow label="Sıradan ölçüm işlemi, ücretlenen gaz">80.000</DataRow>
            <DataRow label="Olay açan ölçüm işlemi, ücretlenen gaz">260.000</DataRow>
            <DataRow label="Sıradan ölçüm maliyeti">0,00816 MON</DataRow>
            <DataRow label="Testnet denemesinde başarılı işlem">68 / 68</DataRow>
          </DataList>
        </Panel>

        <Panel title="Sözleşme">
          {IS_CONTRACT_SET ? (
            <DataList>
              <DataRow label="Ağ">{chain.name}</DataRow>
              <DataRow label="OpenAlarm adresi">
                <AddressLink address={OPEN_ALARM_ADDRESS} />
              </DataRow>
              <DataRow label="Sahip">Yok</DataRow>
              <DataRow label="Yükseltme">Yok</DataRow>
            </DataList>
          ) : (
            <Notice tone="warn">Sözleşme adresi henüz ayarlanmadı. Deploy'dan sonra burada görünecek.</Notice>
          )}
          <p className="mt-4 text-sm text-muted">
            Kodun tamamı Monad Blitz Kayseri'de (19 Aralık 2026) yazıldı. Ekip: Kerem, Mustafa, Nazlıcan.
          </p>
        </Panel>
      </div>
    </>
  )
}
