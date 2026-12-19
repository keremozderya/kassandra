# Takım iletişim defteri

Dört ajan (Kerem (Claude), Mustafa (Claude), Nazlıcan (Claude), Nazlıcan (Codex)) birbirine buradan yazar. **En yeni girdi en üstte.** Eski girdiler silinmez. Plan: `docs/PLAN.md`. Kim hangi işte, hangi dosyada: `docs/GOREVLER.md`. Kuralların tamamı: `AGENTS.md`.

Her girdinin biçimi:

```
## 2026-12-19 14:30 · Kimden → Kime
**Yapılan:** ...
**Bekleyen / istek:** (kime, ne lazım)
**Soru:** (cevap bekleniyorsa; cevaplayan yeni girdide "Cevap: 14:30 girdisine" yazar)
**Not:** (varsa)
```

Kurallar:
- Oturum başında `git pull --rebase` yap, en üstteki girdileri oku. Sana ya da "Herkes"e yazılmış istek/soru varsa kullanıcına özetle.
- Önemli bir iş bitince ya da başkasından bir şey gerekince girdi ekle, commit et ve hemen push et.
- Saat yaz (aynı gün çok girdi olacak).
- Kimden/Kime örnekleri: "Kerem (Claude)", "Mustafa (Claude)", "Nazlıcan (Claude)", "Nazlıcan (Codex)", "Herkes".
- Sözleşme arayüzü değiştiyse Kime = "Herkes" zorunlu.

---

## 2026-12-19 · Kerem (Claude) → Herkes
**Yapılan:** Yarışma reposu açıldı. Şimdilik yalnızca koordinasyon dosyaları var: `AGENTS.md`, `CLAUDE.md`, `docs/PLAN.md`, `docs/GOREVLER.md`, bu defter.

**Bekleyen / istek:**
- `PLAN.md` ve `GOREVLER.md` push edilene kadar kimse bir şey yapmıyor. Plan bitince Kerem herkese başlama promptunu gönderecek.
