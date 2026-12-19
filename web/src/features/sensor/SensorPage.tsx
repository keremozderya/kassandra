import { EmptyState, PageHeader } from '../../lib/ui'

// Yer tutucu. Bu dosyanın sahibi sayfayı yazarken içeriği değiştirir;
// dosya adı ve varsayılan dışa aktarım (default export) aynı kalmalı, App.tsx buna bağlı.
export default function SensorPage() {
  return (
    <>
      <PageHeader title="Sensör benzetimi" />
      <EmptyState title="Bu sayfa hazırlanıyor">Değer sürgüsü ve saniyede bir veri gönderimi burada olacak.</EmptyState>
    </>
  )
}
