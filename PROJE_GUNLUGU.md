# Akıl Atölyesi proje günlüğü

## Güncel durum

- [Merak Adası görev listesi](GOREV_LISTESI.md) kullanıcı tarafından onaylandı. Mobil başlangıç incelemesi ve ortak palet güncellemesi yapıldı. Yerleşim, oyunlara özgü varlıklar, animasyon ve son testlerin durumu görev listesinde.

- Geliştirme ve teslim kuralları [AGENTS.md](AGENTS.md) dosyasında. Test kapsamı yeni yazılan, kodu değiştirilen ve ortak kod değişikliğinden etkilenen oyunları içeriyor. Mobil hedefler Android Chrome ve iPhone Safari.
- Görsel öncelikler animasyon kalitesi ve sahne içinde birbiriyle uyumlu görsel varlıklar. Renk paleti çocuklara uygun olacak şekilde oyun bazında seçiliyor.
- **Gerçek 2 kutulu laptop düzeni, 38. oyun ve varsayılan 2 kişilik mod:** `GameFrame` içinde `splitGameChildren` ile tüm oyunlarda kontroller sol kutuya (`.game-controls-pane`), tahta sağ kutuya (`.game-board-pane`) ayrıldı. **#38 Çarpışan Sayılar** (`g38_carpisan_sayilar`) eklendi (`10×10` çarpım tablosu, sırayla çarpan seçme, Basketbol vs Futbol 4'lü sıra). `g01`–`g24` oyunları varsayılan olarak `2 Kişi` (`pvp`) modunda başlatıldı.
- **#39 Resimli Sözler ve Web Skill'i:** `g39_resimli_sozler` eklendi (25 atasözü + 25 deyim = 50 kart, `Görselden`/`Anlamdan` modu, `Karışık`/`Atasözü`/`Deyim` filtresi, az harf ipucuyla daha yüksek puan veren sistem, sol panelde `Tahmin Et` kutucuğu ve `Anlam İpucunu Göster` düğmesi, Türkçe/fiziksel klavye, `Arşiv 0/50` ve `createPortal` ile tam ekran bulanık arka planlı görsel önizleme). **21 atasözü görseli** (`01–04, 06–07, 09–14, 16–17, 19–25`) ve **25 deyim görseli** (`26–50`, toplam 46/50 görsel) `public/sozler/` altına 640×640 JPEG olarak bağlandı; yalnızca `#5, #8, #15, #18` atasözlerinin görselleri bekleniyor. Oyunun yeni kapak görseli (`merak-resimli-sozler.webp`) `GameCoverArt.tsx` içine, oyun arka planı (`src/assets/games/resimli-sozler/arkaplan.webp`) `GameFrame` `backdropUrl` ile yalnızca bu oyuna bağlandı; ana sayfa masaüstü arka planı ise kullanıcının paylaştığı gökyüzü/uçan ada görseli (`src/assets/site-arkaplan.webp`) olarak güncellendi. Web-öncelikli oyun geliştirme notları `.agent/skills/akil-atolyesi-web-oyun/SKILL.md` dosyasına kaydedildi.
- **#37 Kurbağa ve #33 Çıkış Yolu AI varlıkları ve animasyonları:** `gorseller/` içindeki 4 Kurbağa ve 9 Çıkış Yolu görseli (araçlar, bariyer, 6×6 otopark tahtası, duba, trafik ışığı, şehir otoparkı arka planı) optimize WebP olarak `src/assets/games/kurbaga/` ve `src/assets/games/cikis-yolu/` altına eklendi. **Kurbağa (`g37_kurbaga`)** gerçek 2 kutulu `GameFrame` düzenine geçirildi ve parabolik sıçrama, su dalgası halkası (`ripple`), nilüfer yaylanması ve bekleme animasyonları eklendi. **Çıkış Yolu (`g33_cikis_yolu`)** için `GameFrame` üzerine `backdropUrl` desteği eklendi; şehir otoparkı arka planı, asfalt 6×6 otopark tahtası, köşe dubaları, trafik ışığı, oyuncak araç sprite'ları, seçili araç far ışığı ve bariyer açılışlı çıkış sürüşü zafer animasyonu eklendi.
- **Son doğrulama ve depo:** `npm test` (**40 dosya, 201 test** geçti), `npm run lint` (0 uyarı, 0 hata) ve `npm run build` başarılı (PWA precache 95 dosya). Chrome uzaktan hata ayıklama (`DevToolsActivePort`) etkin olmadığı için canlı tarayıcı görsel/oynanış kontrolü henüz çalıştırılmadı.
- **Sıradaki adım:** Kalan 4 atasözü görselini (`#5, #8, #15, #18`) `public/sozler/` altına eklemek; tarayıcıda yeni arka plan, kapak ve deyim görsellerini kontrol edip [GOREV_LISTESI.md](GOREV_LISTESI.md) 5.–6. adımlarını tamamlamak.

## Görsel referans · Merak Adası

- Kullanıcının üç panelli referansı menü, Dörtlü Sıra ve Işın Aynası'nı gösteriyor. Turkuaz lagün, krem taş, açık renk ahşap, mercan ve güneş sarısı kullan. Yumuşak kenarlar, el yapımı kil ve boyalı ahşap görünümü, sol üstten sıcak ışık ve temas gölgeleriyle derinlik ver. Arka planın merkezinde oynanış için sakin alan bırak.
- Dörtlü Sıra için turkuaz çerçeve, derin yuvalar ve sarı/mercan taşlar. Işın Aynası için krem karolar, renkli aynalar ve belirgin ışın. Oyun parçalarını küçük ekranda şekil ve kontrastla okunabilir tut.

## Geçmiş

### 2026-12-12 · #38 Çarpışan Sayılar 2D spor-arkade varlıkları, karakter portreleri ve kural doğrulaması

- **Varlıklar.** `gorseller/basketbol/` içindeki 8 görsel işlendi: `arkaplan.webp` (1600×900, 97.6 KB), `merak-carpisan-sayilar.webp` (720×405, 52.6 KB), flood-fill ile şeffaflaştırılan `basketbol-topu.webp` (14.6 KB), `futbol-topu.webp` (13.7 KB), `erkek-basketbol.webp` (19.2 KB), `kiz-basketbol.webp` (21.6 KB), `erkek-futbol.webp` (22.2 KB) ve `kiz-futbol.webp` (22.0 KB) `src/assets/games/carpisan-sayilar/` ve `src/assets/covers/` altına kaydedildi.
- **Değişiklikler.**
  - `src/games/g38_carpisan_sayilar/index.tsx`: `GameFrame` `backdropUrl={arkaplanImg}`, turuncu/mavi skor kartlarında tıklanarak Erkek/Kız seçilebilen karakter avatarları, koyu ahşap çarpım göstergesi, aktif çarpan düğmelerinde mini top ikonu, tahtada seçili `f1` satırı / `f2` sütunu vurgusu ve yeni top sprite'ları bağlandı. Durum metni oyuncunun aynı çarpanı koruyabileceğini netleştirecek şekilde güncellendi.
  - `src/games/g38_carpisan_sayilar/rules.test.ts`: Oyuncunun sonraki turda kendi önceki çarpanını değiştirmeden yeniden seçebildiğini doğrulayan test eklendi.
  - `src/components/GameCoverArt.tsx`: `PHOTO_COVERS` içine `g38_carpisan_sayilar` kapak görseli eklendi.
- **Doğrulama.** `npm test` (40 dosya, 201 test geçti), `npm run lint` (0 uyarı, 0 hata) ve `npm run build` (PWA precache 95 girdi) geçti.

### 2026-12-12 · Atasözleri ve Deyimler oynanış güncellemeleri (Buldum!, sınırsız deste, isim değişikliği)

- **Değişiklikler.**
  - `src/core/catalog.ts`: `#39` oyununun adı **Atasözleri ve Deyimler** olarak güncellendi.
  - `src/games/g39_resimli_sozler/rules.ts` ve `rules.test.ts`: 5 soruluk `ROUND_SIZE` sınırı kaldırılarak seçilen filtredeki tüm soruların (`Karışık` 50, `Atasözü` 25, `Deyim` 25) oynanabilmesi sağlandı; `revealAnswer` (**Buldum! (Cevabı Göster)**) ve `finishSession` (**Oyunu Bitir**) fonksiyonları eklendi.
  - `src/games/g39_resimli_sozler/index.tsx`: Sol kontrol paneline `Anlam İpucunu Göster` düğmesinin altına **Buldum! (Cevabı Göster)** ve **Oyunu Bitir** düğmeleri eklendi; alt başlık `Soru X/toplam` şeklinde güncellendi.
- **Doğrulama.** `npm test` (40 dosya, 200 test geçti), `npm run lint` (0 uyarı, 0 hata) ve `npm run build` (PWA precache 87 girdi) geçti.

### 2026-12-12 · Ana sayfa (Homepage) tasarımı ve Türkçe font düzeltmesi

- **Hata ve çözüm (not):** `Fredoka` yazı tipi `latin-ext` (Türkçe `ö, ç, ş, ı, ğ, ü`) karakterlerini içermediği için başlıklarda sistem fontuna düşüp kalınlık/biçim bozulması yapıyordu → [index.html](index.html) ve [src/index.css](src/index.css) içinde `--font-display` tam `latin-ext` destekli, öğrenci ve öğretmen arayüzüne uygun **`Baloo 2` (600/700/800) + `Nunito`** ikilisiyle değiştirildi.
- **Değişiklikler.**
  - `src/components/CatalogView.tsx`: Görseldeki referans tasarıma uygun olarak üstte asılı **AKIL ATÖLYESİ — Merak Adası** tabelalı ahşap gezinme çubuğu (`.home-wood-nav`), gezinme bağlantıları (`Akıl Oyunları`, `Atasözü & Deyim`, `Günün Görevi`, `Öğretmen Modu`, müzik ve `Ayarlar`), sol hizalı **Hero** alanı (`Dersleri Akıllı Tahtada Maceraya Dönüştürün!`, `Oyunları Keşfet`, `Günün Görevini Başlat`, toplam oyun/galibiyet rozeti), 3 kartlı **Hemen Keşfet** öne çıkan oyunlar şeridi ve altında arama/kategori/oyuncu filtresi araç çubuğu (`.home-catalog-toolbar`) uygulandı.
  - `src/index.css`: `.home-wood-nav`, `.home-wood-sign`, `.home-hero`, `.btn-wood-cta`, `.home-featured-section` ve `.home-catalog-toolbar` responsive (mobil + masaüstü) stilleri eklendi.
- **Doğrulama.** `npm test` (40 dosya, 200 test geçti), `npm run lint` (0 uyarı, 0 hata) ve `npm run build` (PWA precache 87 girdi) geçti.

### 2026-12-12 · #39 Resimli Sözler 25 deyim görseli, oyun kapağı, oyun içi arka plan ve ana sayfa arka planı

- **Varlıklar.**
  - `gorseller/Deyimler ve Atasözleri/` içindeki 25 deyim görseli (`26–50`) 640×640 optimize JPEG (toplam 0.89 MB) olarak `public/sozler/26.jpg`–`50.jpg` altına kaydedildi.
  - `gorseller/Deyimler ve Atasözleri/Deyimler ve Atasözleri Arkaplan.jpeg` (2720×1530) 1600×900 WebP (`src/assets/games/resimli-sozler/arkaplan.webp`, 166 KB) olarak optimize edildi ve yalnızca **Resimli Sözler** oyununa ayrıldı.
  - Kullanıcının paylaştığı gökyüzü ve uçan ada ana sayfa arka planı 1600×900 WebP (`src/assets/site-arkaplan.webp`, 62.5 KB) olarak optimize edildi.
  - Kullanıcının paylaştığı kapak görseli 720×405 WebP (`src/assets/covers/merak-resimli-sozler.webp`, 60 KB) olarak kaydedildi.
- **Değişiklikler.**
  - `src/games/g39_resimli_sozler/data.ts`: `#26–#50` arası tüm deyimlere `imagePath: '/sozler/26.jpg'`–`'/sozler/50.jpg'` bağlandı.
  - `src/games/g39_resimli_sozler/index.tsx`: `<GameFrame>` bileşenine `backdropUrl={sozlerBgImg}` eklendi.
  - `src/index.css`: `@media (min-width: 768px)` `.app-viewport` arka planı `./assets/site-arkaplan.webp` (uçan ada gökyüzü sahnesi) olarak güncellendi.
  - `src/components/GameCoverArt.tsx`: `PHOTO_COVERS` içine `g39_resimli_sozler: resimliSozlerImg` eklendi.
- **Doğrulama ve açık durum.** `npm test` (40 dosya, 200 test geçti), `npm run lint` (0 uyarı, 0 hata) ve `npm run build` (PWA precache 87 girdi) geçti. Chrome uzaktan hata ayıklama (`DevToolsActivePort` bulunamadı) açık olmadığı için canlı tarayıcı görsel doğrulaması beklemede kaldı.

### 2026-12-11 · #37 Kurbağa ve #33 Çıkış Yolu AI görsel varlıkları, animasyonlar ve 2 kutulu Kurbağa düzeni

- **Varlıklar.** `gorseller/Kurbaga oyunu gorselleri/` (4 görsel) ve `gorseller/Cikis Yolu/` (5 görsel) içindeki AI üretimleri köşelerden flood-fill yöntemiyle şeffaflaştırıldı, kırpıldı ve `src/assets/games/kurbaga/` (`nilufer.webp`, `kurbaga-yesil-idle.webp`, `kurbaga-yesil-jump.webp`, `kurbaga-altin.webp`) ile `src/assets/games/cikis-yolu/` (`arac-kirmizi.webp`, `arac-sari.webp`, `arac-mavi.webp`, `arac-kamyon.webp`, `bariyer.webp`) altına optimize WebP (4–25 KB) olarak kaydedildi.
- **Değişiklikler.**
  - `src/games/g37_kurbaga/index.tsx` ve `pond.css`: Kontroller (bölüm, hamle/kurbağa sayacı, ipucu, durum ve nasıl oynanır rehberi) sol panele (`.frog-controls`), gölet ise sağ paneldeki `.board-stage` alanına taşındı. Parabolik zıplama (`frog-jumper` + `kurbaga-yesil-jump.webp`), zemin gölgesi ayrılması, üzerinden atlanan kurbağada su dalgası halkası (`frog-splash-ripple`), inişte nilüfer yaylanması (`frogPadLand`), bekleme nefesi ve `reducedMotion` desteği eklendi.
  - `src/components/GameFrame.tsx`: Oyuna özel sayfa arka planı verebilmek için `backdropUrl?: string` prop'u eklendi.
  - `src/games/g33_cikis_yolu/index.tsx`: Düz SVG dikdörtgenler ve yeşil tahta yerine AI araç sprite'ları (`-90°` dikey dönüşlü), `otopark-tahta.webp` 6×6 asfalt zemini, köşe dubaları (`duba.webp`), çıkış trafik ışığı (`trafik-isigi.webp`), `otopark-bg.webp` şehir otoparkı arka planı, seçili araç far ışığı, sınırda geri tepme (`anim-shake`) ve kazanıldığında bariyerin açılıp kırmızı aracın çıkışa sürülmesi animasyonu eklendi.
- **Hata ve çözüm (not):** Çıkış Yolu'nda şasi `<rect>` kaldırılıp `<image>` üzerine `pointerEvents: 'none'` konduğunda araçların SVG hit-test alanı kalmadığı için tıklama/sürükleme çalışmadı → her araç `<g>` içine şeffaf `fill="rgba(0, 0, 0, 0.001)"` hit-box `<rect>` eklenerek çözüldü.
- **Doğrulama.** `npm test` (40 dosya, 200 test), `npm run lint` (0 uyarı, 0 hata) ve `npm run build` (PWA precache 56 girdi) geçti. Tarayıcıda canlı görsel/animasyon doğrulaması kullanıcı tarafından sürüyor.

### 2026-12-10 · #39 Resimli Sözler görselleri, sıfır kaydırma düzeni ve tam ekran önizleme

- **Değişiklikler.** `gorseller/` içindeki 21 adet görsel incelenip ilgili atasözleriyle eşleştirildi (`01–04, 06–07, 09–14, 16–17, 19–25`), `640×640` JPEG (toplam 1.1 MB) olarak `public/sozler/` altına optimize edildi ve `data.ts` içinde bağlandı. `Anlam İpucunu Göster` düğmesi ve `Tahmin Et` kutucuğu sol kontrol paneline alındı; masaüstünde (`>= 960px`) görsel alanı `flex: 1 1 auto; min-height: 0;` ile sıfır kaydırma çubuğu ve büyük görsel gösterecek şekilde düzenlendi. Görsele tıklayınca açılan bulanık arka planlı tam ekran önizleme (`lightbox`) ve Arşiv modalı eklendi.
- **Hatalar ve çözümler (not):**
  1. `public/sozler/*.jpg` ham ~2.2 MB dosyaları `vite-plugin-pwa` 2 MiB precache sınırını aştığı için derleme hata verdi → `640×640` JPEG'e düşürülerek çözüldü.
  2. `src/index.css` içindeki `.game-shell .board-stage svg { width: 100%; }` kuralı `.board-stage` içindeki Lucide `<Eye />` ikonunu büyüttü → `.rs-board-stage button svg` için `15×15 px` sınırı eklendi.
  3. `.game-controls-pane` üzerindeki `backdrop-filter: blur(8px)`, `position: fixed` tam ekran önizlemeyi sol panele hapsetti → hem tam ekran görsel hem Arşiv modalı `createPortal(..., document.body)` ile dışarı taşındı.
  4. İlk prompt şablonunda arka planı ikiye bölen ifade (`Warm cream and soft lagoon turquoise backdrop`) yerine yumuşak geçişli tek zemin ve meslek/aksiyon detayları standartlaştırıldı.
- **Doğrulama.** `npm test` (40 dosya, 200 test), `npm run lint` (0 uyarı, 0 hata) ve `npm run build` (PWA precache 47 dosya) geçti. Tüm notlar `.agent/skills/akil-atolyesi-web-oyun/SKILL.md` dosyasına işlendi.

### 2026-12-10 · #39 Resimli Sözler oyunu, Tahmin Et puanlama sistemi ve web skill'i

- **Değişiklikler.** `src/games/g39_resimli_sozler/` altında `data.ts` (50 atasözü ve deyim), `rules.ts`, `rules.test.ts`, `styles.css` ve `index.tsx` oluşturuldu; `catalog.ts`, `GameCoverArt.tsx` ve `GameCoverArt.test.ts` güncellendi. Masaüstü 2 sütunlu `GameFrame` düzeni için tahta alanına `.board-stage` sınıfı verildi ve fiziksel Türkçe klavye desteği eklendi. `.agent/skills/akil-atolyesi-web-oyun/SKILL.md` oluşturuldu.
- **Hata ve çözüm (not):** İlk `tsc -b` derlemesinde `sfx.click()`, `sfx.pop()` ve `sfx.error()` çağrıları TS2339 hatası verdi (`src/core/audio.ts` yalnızca `tap`, `place`, `invalid`, `win` vb. sunar). Metotlar `sfx.tap()`, `sfx.place()`, `sfx.invalid()` olarak düzeltildi ve skill dosyasına not eklendi.
- **Doğrulama.** `npm test` (40 dosya, 200 test), `npm run lint` (0 uyarı, 0 hata) ve `npm run build` geçti.

### 2026-12-10 · Gerçek 2 kutulu laptop düzeni, #38 Çarpışan Sayılar ve 2 kişilik varsayılan mod

- **Değişiklikler.** `GameFrame.tsx` içine `splitGameChildren` eklendi; `.game-controls-pane` sol kutuda, `.game-board-pane` sağ kutuda yer alacak şekilde `src/index.css` laptop (`>= 960px`) düzeni güncellendi (mobilde `display: contents` ile dikey akış korundu). Yeni oyun `#38 Çarpışan Sayılar` (`src/games/g38_carpisan_sayilar/`) oluşturuldu, `catalog.ts` ve `GameCoverArt.tsx` içine eklendi. `g01`–`g24` arası tüm strateji oyunları varsayılan `pvp` (`2 Kişi`) moduna alındı.
- **Doğrulama ve GitHub.** `GameCoverArt.test.ts` 38 oyun için güncellendi; `npm test` (39 dosya, 193 test), `npm run lint` (0 uyarı, 0 hata) ve `npm run build` geçti. `.gitignore` oluşturularak `https://github.com/insifa0/Akil_Atolyesi.git` (`main`) deposuna ilk gönderim yapıldı.

### 2026-12-10 · 2 sütunlu masaüstü düzeni, tahta görünürlüğü düzeltmesi, yeni varlıklar ve bot hızı

- **Hata ve çözüm (not):** `.oak-frame` üzerinde `width: fit-content` ve `svg { width: auto; max-height: 54dvh; }` kullanıldığında *Köprü Yarışı* gibi `width="100%"` SVG tahtaları 0×0 piksele çöküyordu. İkinci olarak, kaydırılabilir 2 sütunlu `.game-main` üzerinde `align-content: center` + açık satır şablonu olmadan `grid-row: 1 / span 10` kullanıldığında üst kısım kırpılıp sol sütunda boşluk oluştu. Düzeltme: `align-content: start`, `grid-template-rows: repeat(5, auto) 1fr` ve tahta genişliği `min(100%, calc(100dvh - 165px))` ile kaydırma çubuğu ve kırpılma tamamen kaldırıldı.
- **Değişiklikler.** `@media (min-width: 960px)` için sol sütunda kontroller/skor/durum, sağ sütunda büyük tahta olacak şekilde 2 sütunlu CSS Grid düzeni kuruldu. `src/assets/merak-adasi-genis.jpg` masaüstü arka planı, `src/assets/kasif-erkek.png` ve `src/assets/kasif-kiz.png` katalog maskotu + Öğretmen Modu/zafer ekranı oyuncu avatarları olarak eklendi. 24 bot oyununda hamle gecikmesi `850 ms` (Öğretmen Modu'nda `1100 ms`) yapıldı; SVG taş/şekil geçiş animasyonları eklendi.
- **Doğrulama.** Sonraki adımda 2 kutulu düzenle birlikte doğrulandı (`npm test`, `npm run lint`, `npm run build` geçti).

### 2026-12-09 · Öğretmen Modu ve sınıf özellikleri

- **Değişiklikler.** `src/core/types.ts`, `src/core/storage.ts` ve `src/core/settingsContext.ts` ile `teacherMode`, `teacherP1Name`, `teacherP2Name`, `teacherRelaxedTimer`, `teacherLargeText` ayarları eklendi. `src/components/CatalogView.tsx` içine üst çubuk `Öğretmen` anahtarı, `2 Kişilik / Tek Kişilik` sınıf filtreleri ve Ayarlar içi takım/rahat mod/büyük yazı kontrolleri eklendi. `src/components/GameFrame.tsx` içinde `teacherMode` açıkken öğreticinin otomatik açılmaması, üst sınıf çubuğu (satır içi isim düzenleme, Rahat Mod, Büyük Yazı) ve sonuç penceresinde kazanan takım adı eklendi. `g25`, `g27`, `g28`, `g29`, `g30` zamanlı oyunlarında `Rahat Mod` sayacı durduracak şekilde bağlandı. `AGENTS.md` ve `GOREV_LISTESI.md` masaüstü/akıllı tahta birincil kullanımına göre güncellendi (tek dosya çıktısı önceliği kaldırıldı).
- **Doğrulama.** `npm test` (38 dosya, 189 test), `npm run lint` (0 uyarı, 0 hata) ve `npm run build` geçti.

### 2026-12-09 · Masaüstü ve öğretmen oynanabilirliği iyileştirmesi

- **Değişiklikler.** `src/index.css` sonuna 768 px ve 1100 px medya sorguları eklendi: `.app-viewport` masaüstünde 960 px / 1180 px genişliğe çıkıyor, `.catalog-grid` 3–4 sütuna dönüyor, `.game-main` 680–720 px ile ortalanıp tahta ve 3B sahne (`min-height: 360px`) büyütülüyor, etkileşimli öğelere `:focus-visible` odak halkası eklendi. `src/components/GameFrame.tsx` içine Tam Ekran (`Maximize2`/`Minimize2`) düğmesi ve klavye kısayolları (`F` tam ekran, `Esc` yardım kapatma, `Ctrl/Cmd+Z` geri alma) eklendi.
- **Doğrulama.** `npm test` (38 dosya, 189 test), `npm run lint` (0 uyarı, 0 hata) ve `npm run build` (Vite PWA) geçti. Masaüstü tarayıcıda canlı görsel kontrol henüz yapılmadı.

### 2026-12-09 · Varlıklar, hareket ayarı ve tarayıcı kontrolleri

- **Varlıklar.** Imagegen ile `src/assets/covers/merak-mangala.webp` ve `src/assets/covers/merak-besli-kesisim.webp` üretildi. Tarif, turkuaz lagün kıyısında krem taş, elle oyulmuş açık ahşap, sol üstten yumuşak ışık. Mangala'da iki sıra kuyu ve cam taşlar, Beşli Kesişim'de ahşap ızgara ve fildişi ile mercan seramik taşlar gösterildi. Oyunda Mangala kuyularına sırlı yeşil derinlik, Beşli Kesişim'e ince desenli taş zemin ve koyu çizgiler, Düşen Bilye'ye sırlı tahta hücreleri eklendi.
- **Animasyon.** Sistem hareket azaltma tercihi anlık olarak oyun ayarına aktarılıyor. Azaltılmış harekette animasyon gecikmeleri kaldırıldı. Sonuç konfetisi tek geçişe indirildi ve ada paletine uyarlandı.
- **Bulgular.** İlk konfeti testinde önceki testten kaydedilmiş azaltılmış hareket tercihi etkiliydi. Normal hareket senaryosu temiz ayarla tekrarlandı. Sonuçta tek geçiş, sistem tercihi anlık açıldığında konfetisiz sonuç doğrulandı. Katalogda aşağı kaydırıp uzun oyunu açınca üst çubuk görünümün üstünde kalabiliyordu. Oyun açılışında sayfayı başa alıp kataloğa dönünce önceki kaydırma konumunu geri yükle.
- **Kontroller.** 189 otomatik test geçti ve kaynak lint yalnızca önceki Çift Yüz uyarısını verdi. Masaüstü Chrome 390 × 844 dokunmatik emülasyonunda 37 oyun açıldı. Genel bakış `test-artifacts/screenshots/06-chrome-final/genel.png`. Edge'de Mangala dağıtımı, Beşli Kesişim sonucu, tekrar oynama ve azaltılmış hareket doğrulandı. Görüntüler `test-artifacts/screenshots/05-hamle-ve-hareket/` altında.

### 2026-12-08 · Oyunlara özgü Merak Adası varlıkları

- **Değişiklikler.** Köprü Yarışı'na sırlı karo ve yönüne göre aydınlatılan ahşap duvarlar eklendi. İki kişilik skor kartı dar ekranda sıkılaştırıldı. Ağırlıklı Arena'ya sırlı altıgenler, ahşap kenar, altın merkez ve kabartma taş çizgileri eklendi. Dörtlü Sıra disklerine iç halka, Işın Aynası'na mavi cam yüzey eklendi. Altıgen İtiş, Yörünge Yığını, Çift Yüz, Altıgen Köprü, Piramit Kule, Kavşak Aç, Çıkış Yolu ve Beşli Alan'da tahta veya sahne malzemeleri güncellendi.
- **Varlıklar.** Imagegen ile `src/assets/covers/merak-kopru-yarisi-v2.webp` ve `src/assets/covers/merak-agirlikli-arena.webp` üretildi. Tarif, lagün kıyısında güneş alan el yapımı kil ve sırlı tahta, krem taş kaide, sol üstten yumuşak ışık ve yazısız kapak. Köprü Yarışı'nda iki piyon ve iki kısa duvar, Ağırlıklı Arena'da mercan ve fildişi altıgen taşlar ile altın merkez kullanıldı. İlk Köprü Yarışı denemesinde tahtayı boydan boya kesen bariyerler göründü. Oynanışa daha yakın ikinci üretim kullanıldı. İlk dosyayı değiştirme ve ara kopyayı silme komutu otomatik denetimde reddedildiği için ilk dosya arşivde kaldı.
- **Doğrulama.** 189 otomatik test geçti, kaynak lint mevcut Çift Yüz uyarısıyla geçti ve üretim derlemesi tamamlandı. Edge 390 × 844 emülasyonunda 37 oyun ön inceleme derlemesinde açıldı. Köprü Yarışı'nda piyon hamlesi ve iki yönlü duvar yerleştirme, Ağırlıklı Arena'da taş seçme ve geçerli hedefe hamle doğrulandı. Tekrarlanabilir çekimler için kayıtlı maça girmek yerine test senaryosunda tahtayı yeniden başlat. CDP'de tırnaklı CSS seçicilerini JSON ile kodla. Son görseller `test-artifacts/screenshots/04-varliklar-son/` altında.
- **Görsel bulgular.** Köprü Yarışı'nda iki kişilik skor kartında oyuncu adı ve duvar sayısı bölünüyordu. Ad ve duvar sayısı ayrı satırlara alındı. Yörünge Yığını'nda takım bölgesi yazısı turkuaz üzerinde zor okunuyordu. Yazıya koyu kontur ve açık takım tonu eklendi.

### 2026-12-08 · Onay sonrası başlangıç, palet ve mobil yerleşim

- **Değişiklikler.** Köprü Yarışı ve Ağırlıklı Arena'nın koyu tahta yüzeyleri lagüne uyumlu yeşil tonlarına çekildi. Aktif kontroller sarıya, günlük görev şeridi deniz yeşiline döndü. Ada görseli düz arka plan rengine yumuşak geçiyor. Başlık, kontrol ve skor kartı boşlukları mobilde azaltıldı.
- **Bulgular.** Katalog 37 oyun açarken sayaç 36 gösteriyordu. Sayaçlar katalog verisine bağlandı. İlk fotoğraflarda öğretici kutusu tahtayı kapattı. Oynanış görüntüleri için Atla düğmesiyle öğretici kapatıldı. Bir çekimde eski yapının kullanıldığı görüldü. Karşılaştırma çekimlerinde servis çalışanı ve önbellek devre dışı bırakılıp 37 oyun etiketiyle yeni yapı kontrol edildi. Katalog görselleri yüklenmeden çekim yapılabildiği görüldü. Son çekimde görsellerin yüklenmesini bekle.
- **Çevrimdışı varlıklar.** Vite PWA önbellek listesine JPG ve WebP eklendi. Lagün ve kapak görsellerinin çevrimdışı erişimini son testte dene.
- **Doğrulama.** 189 otomatik test geçti. Kaynak lint mevcut Çift Yüz uyarısıyla geçti. Edge 390 × 844 dokunmatik emülasyonunda 37 oyun açıldı. Başlangıç ve yerleşim görüntüleri `test-artifacts/screenshots/01-baseline/` ve `test-artifacts/screenshots/03-yerlesim/` altında. `02-palet/` eski yapıyı gösterdiği için karşılaştırma kanıtı olarak kullanılmamalı.
- **Varlıklar.** Imagegen ile `src/assets/covers/merak-dortlu-sira.webp` ve `src/assets/covers/merak-isin-aynasi.webp` üretildi. Tarif, turkuaz sırlı tahta, sıcak krem taş ve ahşap kaide, lagün kıyısında el yapımı kil minyatür ve sol üstten sıcak ışık. Dörtlü Sıra'da 7×6 yuva ile sarı yıldız ve mercan üçgen, Işın Aynası'nda 5×5 karo ile mavi aynalar, altın ışın ve mercan hedef kullanıldı.
- **Sonraki bulgular.** 320 px'de Ağırlıklı Arena başlığı kelime ortasında, skor değerleri ise iki satırda bölündü. Dar ekran için iki satırlı üst çubuk ve tek satırlı skor uygulandı. Dörtlü Sıra sonuç ekranında tekrar başlatmak için üst çubuk yerine sonuç penceresindeki Tekrar Oyna kullanıldı ve temiz tahta doğrulandı. Vite ikinci önizlemeyi proje kilidi nedeniyle reddetti. Ayrı portta test derlemesi için önizleme kendi kilit seçeneğiyle açıldı.
- **Test ortamı.** Edge dokunmatik emülasyonu 390 × 844. Dörtlü Sıra'da iki kişilik 2B maç, sonuç ve tekrar oynama doğrulandı. Görüntüler `test-artifacts/screenshots/06-son-kontrol/` altında. Android emülatörü açıldı fakat otomatik komut denetimi Chrome başlatma ve ADB port yönlendirmesini ortam ilkesi nedeniyle reddetti. iPhone Safari bu ortamda doğrulanmadı.
- **Dar ekran ve hareket.** Edge 320 × 700 boyutunda 37 oyun tekrar açıldı. Ağırlıklı Arena'da başlık ve skor düzeltmesi görüntüde doğrulandı. Işın Aynası'nda ipucu hedefi vurgulandı ve İlk Yansıma seviyesi çözüldü. Görüntüler `test-artifacts/screenshots/06-dar-ekran-son/` altında. Dörtlü Sıra'da azaltılmış hareket ayarıyla düşüş animasyonu 0,01 ms olarak doğrulandı.
- **Çevrimdışı test.** Üç Merak Adası WebP dosyası servis çalışanı önbelleğinde bulundu ve Edge ağ bağlantısı kapalıyken üçünün içeriği de başarıyla alındı. İlk testte CDP, eşzamansız önbellek sorgusunun sonucunu beklemedi. `awaitPromise` ile yeniden çalıştırıldı. Hedef telefonlarda tam oynanış testleri açık.

### 2026-12-08 · Görsel görev listesi ve ekran görüntüsü kuralı

- **Bulgular.** Köprü Yarışı örneğinde koyu hücreler, turuncu kontroller ve arka planın düz renge geçişi kompozisyonu bozuyor. Ağırlıklı Arena örneğinde başlık, mod seçimi ve skor kartlarındaki boşluklar işaretlendi.
- **Değişiklikler.** Görev listesi onaya hazırlandı. Her tarayıcı test aşamasında ekran görüntüsü alıp inceleme ve hataları yeniden doğrulama kuralları eklendi.
- **Durum.** Oyun kodu değişmedi. Test ve ekran görüntüsü alımı uygulama aşamasında yapılacak.

### 2026-12-08 · Merak Adası görsel düzenlemesi

- **Değişiklikler.** 37 oyunun kaynak girişleri tarandı. Ortak çerçeve, katalog başlığı, ahşap tahta kenarları ve düğmeler yenilendi. Dörtlü Sıra'nın 2B ve 3B tahta malzemeleri ile Işın Aynası'nın karo ve çerçevesi işlendi.
- **Varlık.** Imagegen ile mobil portre lagün sahnesi üretildi ve yaklaşık 126 KB WebP olarak `src/assets/merak-adasi.webp` dosyasına eklendi. Üretim tarifi el yapımı kil ve boyalı ahşap minyatür, sıcak krem kayalıklar, ortası sakin turkuaz lagün, uzakta küçük adalar, alt köşelerde mercan ve bitkiler, sol üstten sıcak ışık, yazısız ve arayüzsüz sahne.
- **Hatalar ve uyarılar.** PowerShell, oyun yolları için kullanılan jokeri ve Bash küme sözdizimini kabul etmedi. İnceleme açık dosya yolları ve PowerShell dizin taramasıyla sürdürüldü. Genel lint bağımlılıkları ve derleme dosyalarını da taradı. Kaynakla sınırlı lint yalnızca Çift Yüz kurallarındaki mevcut uzunluk kontrolü uyarısını verdi. Vite büyük paket uyarısı verdi.
- **Doğrulama.** 38 test dosyasında 189 test geçti. Üretim derlemesi başarılı. Edge dokunmatik emülasyonunda 390 × 844 boyutunda 37 oyunun açılışı kontrol edildi ve sayfa taşması veya çalışma zamanı istisnası görülmedi. Android Chrome ve iPhone Safari'de baştan sona oynanış doğrulaması bekliyor.

### 2026-12-08 · Geliştirme yönergesi ve sohbet devri

- **Değişiklikler.** Mobil web, görsel kalite ve teslim testi kuralları `AGENTS.md` dosyasına yazıldı. Proje günlüğü oluşturuldu ve yeni sohbetlerde günlüğün okunması ile çalışma sonunda güncellenmesi yönergeye eklendi.
- **Hata ve çözüm.** Proje klasöründe Git kökü sorgusu başarısız oldu. Bu klasör ve üst dizinleri bir Git deposu olarak tanınmadı. Proje konumu doğrudan `package.json` ve `src/` üzerinden doğrulandı.
- **Doğrulama.** Her iki Markdown dosyasındaki günlük bağlantısı ve sohbet devri kuralları kontrol edildi. Oyun testleri çalıştırılmadı.
