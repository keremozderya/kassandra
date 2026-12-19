import { EmptyState, PageHeader } from '../../lib/ui'

// Yer tutucu. Bu dosyanın sahibi sayfayı yazarken içeriği değiştirir;
// dosya adı ve varsayılan dışa aktarım (default export) aynı kalmalı, App.tsx buna bağlı.
export default function IzleyiciPage() {
  return (
    <>
      <PageHeader title="Bağımsız izleyici" />
      <EmptyState title="Bu sayfa hazırlanıyor">Veri kesintisini izleyip zincire bildiren süreç burada çalışacak.</EmptyState>
    </>
  )
}
