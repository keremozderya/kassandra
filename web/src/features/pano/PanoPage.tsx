import { EmptyState, PageHeader } from '../../lib/ui'

// Yer tutucu. Bu dosyanın sahibi sayfayı yazarken içeriği değiştirir;
// dosya adı ve varsayılan dışa aktarım (default export) aynı kalmalı, App.tsx buna bağlı.
export default function PanoPage() {
  return (
    <>
      <PageHeader title="Pano" />
      <EmptyState title="Bu sayfa hazırlanıyor">Sensörün canlı durumu, açık olay ve olay geçmişi burada görünecek.</EmptyState>
    </>
  )
}
