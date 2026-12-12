# Akıl Atölyesi · Merak Adası

40 strateji, dikkat & hız ve mantık oyununu içeren etkileşimli web uygulaması. Dizüstü bilgisayar (laptop) üzerinde öğretmen ve öğrencilerin birlikte oynaması için **Öğretmen Modu** ile mobil web deneyimini bir arada sunar.

## Gereksinimler

- **Node.js** (18+ önerilir) ve **npm**

## Yerelde (Local) Çalıştırma

Proje kaynakları `akil_atolyesi_kaynak` klasöründedir. Terminali açıp aşağıdaki adımları izleyin:

```powershell
cd akil_atolyesi_kaynak
npm install
npm run dev
```

Terminalde görünen yerel adresi (genellikle `http://localhost:5173`) tarayıcıda açın.

> İlk kurulumdan sonra `node_modules` hazırsa sonraki çalıştırmalarda yalnızca `cd akil_atolyesi_kaynak` ve `npm run dev` yeterlidir.

## Diğer Yararlı Komutlar

| Komut | Açıklama |
| --- | --- |
| `npm run dev` | Geliştirme sunucusunu başlatır (anlık yenileme). |
| `npm run build` | TypeScript kontrolü yapar ve `dist/` üretim derlemesini oluşturur. |
| `npm run preview` | `npm run build` sonrası üretim derlemesini yerelde önizler. |
| `npm test` | Tüm birim ve oyun kuralı testlerini (`vitest`) çalıştırır. |
| `npm run lint` | Kod denetimini (`oxlint`) çalıştırır. |
| `npm run typecheck` | Yalnızca TypeScript tür kontrolü (`tsc -b`) yapar. |

## Öğretmen & Bilgisayar Kullanımı

- **Öğretmen Modu:** Katalog üst çubuğundaki **Öğretmen** düğmesiyle tek tıkla açılır.
  - Oyun açılışında "Nasıl Oynanır?" penceresini otomatik açmaz (istenirse `?` ile açılabilir).
  - Üst sınıf çubuğundan **öğrenci/takım adlarını** düzenleyebilir, **Büyük Yazı & Yüksek Kontrast** ve zamanlı oyunlarda **Süresiz / Rahat Mod** açabilirsiniz.
- **Sınıf Filtreleri:** Katalogda kategori sekmelerinin altında **2 Kişilik** (sınıf yarışı) ve **Tek Kişilik** oyunları hızlıca filtreleyebilirsiniz.
- **Klavye Kısayolları (Oyun İçinde):**
  - `F`: Tam Ekran aç / kapat
  - `Ctrl + Z` (Mac: `Cmd + Z`): Son hamleyi geri al (destekleyen oyunlarda)
  - `Esc`: Yardım penceresini kapat

## İlgili Dokümanlar

- [AGENTS.md](AGENTS.md) — Geliştirme ve test yönergesi
- [GOREV_LISTESI.md](GOREV_LISTESI.md) — Görsel ve teslim görev listesi
- [PROJE_GUNLUGU.md](PROJE_GUNLUGU.md) — Yapılan değişiklikler ve doğrulama geçmişi
- [ONERILER.md](ONERILER.md) — İncelemeden çıkan, karar bekleyen öneriler
