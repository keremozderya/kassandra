import { EmptyState, PageHeader } from '../../lib/ui'

// Yer tutucu. Bu dosyanın sahibi sayfayı yazarken içeriği değiştirir;
// dosya adı ve varsayılan dışa aktarım (default export) aynı kalmalı, App.tsx buna bağlı.
export default function HakkindaPage() {
  return (
    <>
      <PageHeader title="Hakkında" />
      <EmptyState title="Bu sayfa hazırlanıyor">Ürünün ne yaptığı, sınırları ve ölçümler burada anlatılacak.</EmptyState>
    </>
  )
}
