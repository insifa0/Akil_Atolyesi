---
name: akil-atolyesi-web-oyun
description: Akıl Atölyesi · Merak Adası web-öncelikli oyun geliştirme, masaüstü 2 sütunlu yerleşim, hata önleme notları ve görsel üretim prompt standardı.
---

# Akıl Atölyesi · Web-Öncelikli Oyun Geliştirme Skill'i

Bu skill, `akil_atolyesi_kaynak` içinde yeni bir oyun eklerken veya mevcut oyunu güncellerken aynı hataları tekrarlamamak için uyulması gereken kuralları içerir.

## 1. Web / Masaüstü Öncelikli Yerleşim (`GameFrame`)
- **Birincil hedef:** Chrome/Edge 1280×720, 1366×768 ve 1080p dizüstü/akıllı tahta ekranlarıdır (mobil de desteklenir ancak masaüstü tek ekranda taşmadan sığmalıdır).
- **2 Sütunlu Düzen (`>= 960px`):** `GameFrame.tsx` içindeki `splitGameChildren`, çocuk elemanları sınıf adına göre otomatik ayırır:
  - `.oak-frame`, `.canvas-3d-wrap`, `.frog-game` veya `.board-stage` sınıfına sahip (veya bunları içeren) kök eleman **sağ sütuna** (`.game-board-pane`) gider.
  - Diğer tüm kontrol/skor/buton kapsayıcıları **sol sütuna** (`.game-controls-pane`) gider.
  - **Önemli Not:** Oyun tahtası SVG değilse bile (ör. kart, harf kutuları ve klavye içeren *Resimli Sözler* gibi) mutlaka `.board-stage` sınıfını ver; aksi halde tüm arayüz sol sütuna sıkışır!
- **Bilinen Hata (Tekrarlama):** `.oak-frame` üzerinde `width: fit-content` + `svg { width: auto }` birleşimi kullanma; `width="100%"` SVG'lerin `0×0 px` boyutuna çökmesine yol açar.
- **Bilinen Hata (`board-stage` SVG İkonları):** `src/index.css` içinde `.game-shell .board-stage svg { width: 100%; height: auto; }` kuralı vardır. `.board-stage` içinde `<button>` içine Lucide ikonu (`<Eye />` vb.) koyarsan ikon dev boyuta büyür! Mutlaka `button svg { width: 15px !important; height: 15px !important; }` ile sınırla.
- **Bilinen Hata (Flexbox Üst Kırpma & Kaydırma Çubuğu):** `.game-board-pane` üzerinde `justify-content: center; overflow-y: auto;` varken sağ sütun içeriği yüksekliği aşarsa üst kısım kırpılır ve kaydırma çubuğu çıkar. Masaüstünde (`>= 960px`) tahta sahnesine `height: 100%; overflow: hidden;` ve esneyen görsel/tahta kutusuna `flex: 1 1 auto; min-height: 0;` vererek sıfır kaydırma çubuğu sağla.
- **Bilinen Hata (`position: fixed` Modalın Sol Panele Hapsolması):** `GameFrame` içindeki `splitGameChildren` tahta dışı tüm alt elemanları `.game-controls-pane` içine koyar ve bu panelde `backdrop-filter: blur(8px)` vardır. CSS'te `backdrop-filter` içeren bir ata, `position: fixed` elemanları kendi sınırına hapseder. Bu yüzden oyun içi tam ekran görsel önizleme (`lightbox`) veya modal pencereleri her zaman `createPortal(..., document.body)` ile render et.

## 2. Klavye, Türkçe Karakter ve Öğretmen Modu
- **Türkçe Harf İşlemleri:** Her zaman `toLocaleUpperCase('tr-TR')` kullan (`i -> İ`, `ı -> I` hatasını önler).
- **Fiziksel Klavye Desteği:** Web sitesinde oynanış için harf seçimi/hamleler fiziksel klavyeden de yapılabilmelidir. Ancak bir `<input>` veya modal açıkken global `keydown` dinleyicisini devre dışı bırak.
- **Öğretmen Modu:** `settings.teacherMode` açıkken öğretici otomatik açılmaz; `GameFrame` kısayolları (`F` tam ekran, `Esc` modal kapatma) korunmalıdır.
- **Ses (`sfx`) API Notu (Bilinen Hata):** `src/core/audio.ts` içindeki `sfx` nesnesinde `click`, `pop`, `error` metotları YOKTUR. Yalnızca `tap()`, `place()`, `slide()`, `capture()`, `invalid()`, `correct()`, `turn()`, `tick()`, `win()`, `lose()` kullan.
- **Müzik (`music.ts`) Notu:** `src/core/music.ts` çevrimdışı Web Audio sentezi kullanır; YouTube gibi harici bağlantılar doğrudan arka plan sesi olarak oynatılamaz. Özel müzik için `.mp3`/`.ogg` dosyasını `public/audio/` altına koyup bağla.
- **PWA Görsel Boyut Sınırı (Bilinen Hata):** `vite-plugin-pwa` varsayılan olarak 2 MiB üzerindeki dosyaları precache edemeyip derlemeyi durdurur. `public/` veya `src/assets/` altına eklenen oyun kartı görsellerini web için `640×640` JPEG/WebP (~60–120 KB) boyutuna optimize et; ham yüksek çözünürlüklü dosyaları doğrudan `public/` içine koyma.

## 3. Kayıt ve Doğrulama Kontrol Listesi
Yeni bir oyun (`gXX_oyun_adi`) eklendiğinde sırasıyla:
1. `src/games/gXX_oyun_adi/` altında `data.ts` (varsa), `rules.ts`, `rules.test.ts`, `index.tsx`, gerekiyorsa `styles.css` ve `assets/` (yalnızca bu oyunun optimize WebP görselleri) oluştur. Ham görseller depo dışındaki `../gorseller/gXX_oyun_adi/` klasörüne, kapak `src/assets/covers/gXX_oyun_adi.webp` olarak girer. Ayrıntılı klasör düzeni: `AGENTS.md` → **Klasör düzeni**.
2. `src/core/catalog.ts` içine ekle.
3. `src/components/GameCoverArt.tsx` içine `COVER_GAME_IDS` ve SVG kapak çizimi ekle.
4. `src/components/GameCoverArt.test.ts` içindeki toplam oyun sayısını güncelle.
5. `npm test`, `npm run lint` ve `npm run build` çalıştır.
6. `docs/PROJE_GUNLUGU.md` dosyasının **Güncel durum** ve **Geçmiş** bölümlerini güncelle.

## 4. Görsel Estetik ve Prompt Standardı (Merak Adası)
- **Estetik:** Yuvarlak açık ahşap kaide üzerinde mat polimer kil + boyalı ahşap minyatür diorama (*handcrafted miniature diorama on a round light wood base, sculpted from matte polymer clay and painted light wood*).
- **Arka Plan Kuralı (Bilinen Hata):** `"Warm cream and soft lagoon turquoise backdrop"` yazmak arka planı ortadan ikiye bölen sert bir çizgiye yol açar. Bunun yerine `"warm cream tabletop with a soft gradient pastel lagoon turquoise backdrop"` kullan.
- **Tahmin Edilebilirlik Kuralı:** Atasözü ve deyim görselleri pasif/genel sahneler (ör. düz fidan dikmek) olmamalıdır; eylemi ve karşıtlığı abartarak göster (ör. *Ağaç yaşken eğilir* için bükülen genç fidan vs. bükülmeyen kalın yaşlı ağaç).
- **Karakter ve Aksesuar Detayı Kuralı:** Meslek veya rol içeren sahnelerde ayırt edici kıyafet ve aksesuarları açıkça yaz (ör. doktor için *beyaz önlük, stetoskop, kızılhaçlı çanta*; fırıncı için *aşçı şapkası, unlu önlük*; dedektif için *trençkot, şapka, büyüteç*).
- **Ana Prompt Şablonu:**
  ```text
  A handcrafted miniature diorama on a round light wood base: [SCENE]. Sculpted from matte polymer clay and painted light wood, warm cream tabletop with a soft gradient pastel lagoon turquoise backdrop, clean uncluttered composition centered in frame, soft natural studio lighting with gentle shadows, cozy educational puzzle game card art. No text, no letters, no watermark. --ar 1:1
  ```
