import { EmptyState, PageHeader } from '../../lib/ui'

// Yer tutucu. Bu dosyanın sahibi sayfayı yazarken içeriği değiştirir;
// dosya adı ve varsayılan dışa aktarım (default export) aynı kalmalı, App.tsx buna bağlı.
export default function KurulumPage() {
  return (
    <>
      <PageHeader title="Kurulum" />
      <EmptyState title="Bu sayfa hazırlanıyor">Demo cüzdanları, bakiyeleri ve sensör kaydı burada olacak.</EmptyState>
    </>
  )
}
