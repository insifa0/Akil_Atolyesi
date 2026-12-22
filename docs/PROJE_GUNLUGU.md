# Akıl Atölyesi proje günlüğü

## Güncel durum

- [Merak Adası görev listesi](GOREV_LISTESI.md) kullanıcı tarafından onaylandı. Mobil başlangıç incelemesi ve ortak palet güncellemesi yapıldı. Yerleşim, oyunlara özgü varlıklar, animasyon ve son testlerin durumu görev listesinde.

- Geliştirme ve teslim kuralları [AGENTS.md](../AGENTS.md) dosyasında. Test kapsamı yeni yazılan, kodu değiştirilen ve ortak kod değişikliğinden etkilenen oyunları içeriyor. Mobil hedefler Android Chrome ve iPhone Safari.
- Görsel öncelikler animasyon kalitesi ve sahne içinde birbiriyle uyumlu görsel varlıklar. Renk paleti çocuklara uygun olacak şekilde oyun bazında seçiliyor.
- **Gerçek 2 kutulu laptop düzeni, 38. oyun ve varsayılan 2 kişilik mod:** `GameFrame` içinde `splitGameChildren` ile tüm oyunlarda kontroller sol kutuya (`.game-controls-pane`), tahta sağ kutuya (`.game-board-pane`) ayrıldı. **#38 Çarpışan Sayılar** (`g38_carpisan_sayilar`) eklendi (`10×10` çarpım tablosu, sırayla çarpan seçme, Basketbol vs Futbol 4'lü sıra). `g01`–`g24` oyunları varsayılan olarak `2 Kişi` (`pvp`) modunda başlatıldı.
- **#39 Resimli Sözler ve Web Skill'i:** `g39_resimli_sozler` eklendi (59 atasözü + 24 deyim = 83 kart, `Görselden`/`Anlamdan` modu, `Karışık`/`Atasözü`/`Deyim` filtresi, az harf ipucuyla daha yüksek puan veren sistem, sol panelde `Tahmin Et` kutucuğu ve `Anlam İpucunu Göster` düğmesi, Türkçe/fiziksel klavye, `Arşiv 0/83` ve `createPortal` ile tam ekran bulanık arka planlı görsel önizleme). **59 atasözü görseli** ve **24 deyim görseli** (toplam **83/83** görsel; P2 turunda eksik `#15` ve `#18` eklendi) `public/sozler/` altına 640×640 JPEG olarak bağlandı. Oyunun yeni kapak görseli (`merak-resimli-sozler.webp`) `GameCoverArt.tsx` içine, oyun arka planı (`src/assets/games/resimli-sozler/arkaplan.webp`) `GameFrame` `backdropUrl` ile yalnızca bu oyuna bağlandı; ana sayfa masaüstü arka planı ise kullanıcının paylaştığı gökyüzü/uçan ada görseli (`src/assets/site-arkaplan.webp`) olarak güncellendi. Web-öncelikli oyun geliştirme notları `.agent/skills/akil-atolyesi-web-oyun/SKILL.md` dosyasına kaydedildi.
- **#37 Kurbağa ve #33 Çıkış Yolu AI varlıkları ve animasyonları:** `gorseller/` içindeki 4 Kurbağa ve 9 Çıkış Yolu görseli (araçlar, bariyer, 6×6 otopark tahtası, duba, trafik ışığı, şehir otoparkı arka planı) optimize WebP olarak `src/assets/games/kurbaga/` ve `src/assets/games/cikis-yolu/` altına eklendi. **Kurbağa (`g37_kurbaga`)** gerçek 2 kutulu `GameFrame` düzenine geçirildi ve parabolik sıçrama, su dalgası halkası (`ripple`), nilüfer yaylanması ve bekleme animasyonları eklendi. **Çıkış Yolu (`g33_cikis_yolu`)** için `GameFrame` üzerine `backdropUrl` desteği eklendi; şehir otoparkı arka planı, asfalt 6×6 otopark tahtası, köşe dubaları, trafik ışığı, oyuncak araç sprite'ları, seçili araç far ışığı ve bariyer açılışlı çıkış sürüşü zafer animasyonu eklendi.
- **#40 Uzayda Sayı Zıplama (`g40_uzayda_sayi_ziplama`):** 1'den 100'e (`ones`) ve yalnızca onar onar (`tens`: 10–100) sayma modları, Kız/Erkek Astronot seçimi, 10'un katlarında daha büyük yıldızlar, tıklayarak ilerleme (`Zıpla!` veya sıradaki yıldız), hız ayarlı (`Yavaş`/`Normal`/`Hızlı`) `Otomatik İlerlet` düğmesi ve ses açıkken her yıldızın üzerine gelindiğinde / zıplandığında `tr-TR` sesli sayı telaffuzu eklendi.
- **Hata düzeltme turu (2026-12-12):** Tam proje incelemesinde bulunan hatalar düzeltildi (ayrıntı aşağıda, en yeni kayıtta). Yeni ortak yardımcılar: `src/core/undo.ts` (`findUndoIndex`), `src/core/useResultRecorder.ts` (sonucu oyun oturumu başına bir kez kaydet), `src/core/useSafeTimeout.ts`. Oyunlar artık `React.lazy` ile ayrı parçalarda yükleniyor. Karar bekleyen öneriler [ONERILER.md](ONERILER.md) dosyasında.
- **Telefonda tek ekran düzeni (2026-12-12):** `iyilestirme/masaustu-mobil-duzen` dalından seçilen parçalar `main`'e alındı (dal olduğu gibi birleştirilmedi). Telefonda (`< 768px`) oyun ekranı `100dvh` içine sığıyor: kontroller üstte (en fazla %44, kendi içinde kayar), tahta kalan alanı dolduruyor. 390×844 ekran görüntüleriyle doğrulandı.
- **2.5D / 3D R3F Sahne Motoru ve 3 Pilot Oyun (2026-12-17):** `@react-three/fiber@^9.8.2` ve `@react-three/drei@^10.7.9` kuruldu; `src/components/stage3d/` altında ortak sahne motoru (`Stage25D`, `ModelAsset`, `Badge3D`, `materials`) oluşturuldu. Çevrimdışı PWA için `RoomEnvironment` + `PMREMGenerator` stüdyo ışığı, `frameloop="demand"`, `gl.forceContextLoss()` ve `/models/*.glb` için `CacheFirst` runtime önbellekleme eklendi. İlk 3 pilot oyun **#01 Köprü Yarışı (`g01_kopru_yarisi`, 2.5D)**, **#05 Mangala (`g05_mangala`, 2.5D)** ve **#35 Düşen Bilye (`g35_dusen_bilye`, tam 3D + açı sıfırlama)** `2.5D/3D ↔ 2D` geçişiyle güncellendi.
- **#43 Peynir Peşinde (`g43_peynir_pesinde`, tam 3B mutfak dioraması, 2026-12-17):** Blender 5.3.0 ile `public/models/` altına `peynir-kitchen.glb`, `peynir-board.glb` ve `peynir-fare.glb` üretildi; `src/games/g43_peynir_pesinde/` altında 9×9 engel strateji kuralları, 4 yapay zekâ rakibi (`Spark`, `Eddie`, `Caddy`, `Anatoli`) + `2 Kişi` modu, `2.5D`/`3D` kamera geçişi, `İpucu`, dokunmatik engel onay çubuğu, Öğretmen Modu ve kapak (`src/assets/covers/g43_peynir_pesinde.webp`) eklendi.
- **P1 iyileştirme turu (2026-12-22):** 10 büyük `.glb` modeli `512×512` JPEG dokularla sıkıştırıldı (**`28.03 MB → 5.99 MB`**), `preloadModels` montaja ertelendi (`g33`, `g37`), `src/core/webgl.ts` ayrıldı, `sozler/**` precache dışına alınıp `CacheFirst` runtime önbelleğe taşındı (PWA precache **`203 girdi / 7668.79 KiB → 125 girdi / 4007.54 KiB`**). `g24_satranc` Web Worker (`bot.worker.ts`), Staunton SVG taşlar (`ChessPiecesSvg.tsx`), üç kez tekrar beraberliği (`draw_repetition`), `quiescence`/`negamax` ve `findUndoIndex` ile güncellendi. 12 strateji oyununda bot AI düzeltmeleri ve regresyon testleri eklendi. `src/core/playerNames.ts` tüm 27 iki kişilik oyuna bağlandı ve kalan 11 `winner: 'p2'` → `'lose'` bot-kazancı düzeltmesi tamamlandı (24/24 strateji oyunu). `#25` ve `#26` görsel cilaları uygulandı.
- **P2 iyileştirme turu (2026-12-22):** `#37`, `#05`, `#35` 3B `RoundedBox` yarıçap/derinlik ve ahşap doku düzeltmeleri ile `#33` başlık sıkışıklığı giderildi. `src/core/rushHour.ts` (`g32`/`g33`) ve `src/core/quoridor.ts` (`g01`/`g43` + `anatoli` `evalReply` düzeltmesi) ile 5 ortak hook (`useBotTurn` + ardışık tur `turnKey`, `useUndoHistory`, `useAutoClear`, `useCountdown`, `usePersistedGame`) eklendi ve oyunlara bağlandı. Tek paylaşımlı `AudioContext`, ayrı `Dokunsal Titreşim` (`hapticsEnabled`) ayarı, sürümlü/doğrulamalı `storage.ts`, `GameFrame` açık `board` prop'u (`g01`, `g05`, `g24`, `g33`, `g37`), talep üzerine çizilen `Tabletop3DView` (`g07`, `g17`) ve `g11_go` kompakt `v: 2` hamle günlüğü kaydı (**`91 B`**, `v1` geri uyumlu) devreye alındı. `g39` **83/83** görsel tamamlandı; `g09` ve `g18` beraberlik kuralları, `g05` oyun sonu testleri, `g17` bot düzeltmesi, `g36` Seviye 6 & `calculateLaserScore`, `g04`/`g14`/`g24` Kiwipete perft/`g43` testleri eklendi. Fontlar `@fontsource/*` ile yerel gömüldü, iOS/PWA PNG ve maskable ikonları üretildi, `src/index.css` 14 modüler `src/styles/*.css` dosyasına bölündü ve `npm run smoke` (`scripts/smoke.py`) projeye eklendi.
- **Son doğrulama ve depo:** `npm run typecheck` (temiz), `npm run lint` (`0 uyarı, 0 hata`, 183 dosya), `npm test` (**50 dosya, 286 test** geçti), `npm run build` (`2.12s`, PWA precache **154** girdi / `4368.01 KiB` — yerel `.woff2` fontlar ve 4 PNG ikon dahil), `npm run smoke` (`vite preview` `127.0.0.1:4174`, başsız Chromium SwiftShader `1366×768` ve `390×844` emülasyon: `0` konsol hatası, `0` `pageerror`, `0` HTTP>=400, `0` Google Fonts isteği; yalnızca bilinen üst akım `THREE.Clock` uyarısı). P2 değişiklikleri `main` dalında. Gerçek Android Chrome / iPhone Safari cihaz testi **beklemede**.
- **Dosya düzeni (2026-12-13):** Dokümanlar `docs/` altına, oyun görselleri oyun klasörlerine (`src/games/gXX/assets/`) taşındı; ortak görseller `src/assets/{covers,site,textures}`. Kurallar `AGENTS.md` → **Klasör düzeni** bölümünde. Eski kayıtlardaki dosya yolları o tarihteki konumlardır.
- **Sıradaki adım:** P2 değişikliklerinin isteğe bağlı commit/push onayı, `docs/ONERILER.md` içindeki karar bekleyen 3 madde (`#1` 40 oyunluk tam oynanış, `#9` `g38` öğretici notu, `#12` `"Buzları eritmek"` TDK deyim seçimi) ve gerçek Android Chrome / iPhone Safari cihaz testi.

## Görsel referans · Merak Adası

- Kullanıcının üç panelli referansı menü, Dörtlü Sıra ve Işın Aynası'nı gösteriyor. Turkuaz lagün, krem taş, açık renk ahşap, mercan ve güneş sarısı kullan. Yumuşak kenarlar, el yapımı kil ve boyalı ahşap görünümü, sol üstten sıcak ışık ve temas gölgeleriyle derinlik ver. Arka planın merkezinde oynanış için sakin alan bırak.
- Dörtlü Sıra için turkuaz çerçeve, derin yuvalar ve sarı/mercan taşlar. Işın Aynası için krem karolar, renkli aynalar ve belirgin ışın. Oyun parçalarını küçük ekranda şekil ve kontrastla okunabilir tut.

## Geçmiş

### 2026-12-22 · P2 3B Görsel Düzeltme, Mimari Refaktör, Kural & Platform Sertleştirme

- **3B görsel ve yerleşim düzeltmeleri:**
  - `g37_kurbaga/Stage25D.tsx`: ters dönen drei `RoundedBox` yarıçapları düzeltildi (çerçeve `0.28 → 0.14`, lagün tabanı `0.18 → 0.02`); `frameWoodTex` klonlanıp `(0.22, 0.22)` tekrar ve dispose eklendi. Gölet suyu, yollar, köşe taşları ve tüm `nilufer.glb` nilüferleri görünür hale geldi.
  - `g05_mangala/Stage25D.tsx` & `index.tsx`: `RoundedBox` yarıçapları (`0.24 → 0.14`, orta şerit `0.02 → 0.01`), klonlu `boardWoodTex` (`0.18, 0.18`) + dispose, oyma kuyu duvar/taban/çerçeve derinliği, `PitStones` `dy` yükseltmesi ve Öğretmen Modu `p1Name`/`p2Name` aktarımı + hook bağımlılıkları.
  - `g35_dusen_bilye/Stage3D.tsx`: yuva karosu `RoundedBox` yarıçapı `0.04 → 0.015`.
  - `g33_cikis_yolu/index.tsx`: `2.5D/2D` seçici ayrı `.control-bar` satırına alındı; `.status-pill` ve zorluk etiketi `whiteSpace: 'nowrap', flexShrink: 0` ile dar panelde sıkışmaktan kurtarıldı.
- **Çekirdek tekrar temizliği ve ortak hook'lar:**
  - `src/core/rushHour.ts` + `rushHour.test.ts` (`g32_kavsak_ac`, `g33_cikis_yolu` buraya yönlendirildi) ve `src/core/quoridor.ts` + `quoridor.test.ts` (`g01_kopru_yarisi`, `g43_peynir_pesinde` yönlendirildi; **`g43` `anatoli` `evalReply` işaret hatası `(botNextDist - oppNextDist) → (oppNextDist - botNextDist)` düzeltildi**).
  - 5 ortak hook + `src/core/hooks.test.ts`: `useBotTurn` (ardışık bot turları için `turnKey`), `useUndoHistory`, `useAutoClear`, `useCountdown`, `usePersistedGame`. Benimseyen oyunlar: `g01`, `g03`, `g05`, `g09`, `g11`, `g18`, `g25`, `g27`, `g28`, `g29`, `g33`, `g43`.
- **Platform sertleştirme:**
  - `src/core/audioContext.ts` (tek `AudioContext`, `sfxGain`, `musicGain`); `audio.ts` (`isSoundEnabled`) ve `music.ts` bağlandı.
  - Ayrı `hapticsEnabled` ayarı: `types.ts`, `storage.ts` (eski `soundEnabled` geçişi), `App.tsx`, `CatalogView.tsx` (`"Ses Efektleri"` ve `"Dokunsal Titreşim"` ayrı anahtarlar).
  - `storage.ts` + `storage.test.ts`: `saveGameState(id, state, version=1)` ve `loadGameState(id, { version, validate })` (dizi sürüm desteği + uyumsuz/bozuk kaydı otomatik temizleme).
  - `GameFrame.tsx`: açık `board?: ReactNode` prop'u (`g01`, `g05`, `g24`, `g33`, `g37` geçti; eski `splitGameChildren` yedeği korundu).
  - `Tabletop3DView.tsx` (`g07`, `g17`): talep üzerine çizim (`needsMore`, `IntersectionObserver`, `visibilitychange`, doku yükleme sonrası yeniden çizim, `renderTrigger`).
  - `g11_go`: kompakt `v: 2` hamle günlüğü kaydı (`GoLogEntry`, `replayGoLog`, `version: [2, 1]` tek çağrılı `v1` geri uyumlu yükleme, Triple Ko positional superko testi).
- **Kural, içerik ve test genişletmeleri:**
  - `g39_resimli_sozler`: eksik `#15` (`Acele işe şeytan karışır`) ve `#18` (`Akıl akıldan üstündür`) 1:1 kil/ahşap diorama görselleri üretilip `public/sozler/15.jpg` (44,503 B) ve `18.jpg` (50,228 B) olarak bağlandı (**83/83**); `rules.test.ts` `81 → 83`.
  - `g09_dokuz_tas`: 3 kez konum tekrarı ve 50 hamle alma-olmadan beraberlik + UI + testler.
  - `g18_kenar_kaydir`: 3 kez konum tekrarı ve 100 hamle sınırı beraberliği + bot güvenli skor/Infinity düzeltmesi + testler.
  - `g05_mangala` (4 oyun sonu testi), `g17_piramit_kule` (`zor` `elevBonus` korunması, `orta` tepe hediye koruması + 4 test), `g36_isin_aynasi` (Seviye 6 `3 → 2` ayna + `calculateLaserScore` + test), `g04_yorunge_yigini` / `g14_kose_bloklari` / `g24_satranc` (başlangıç `Perft(3)=8902` ve Kiwipete `Perft(1)=48`, `Perft(2)=2039`) / `g43_peynir_pesinde` (`anatoli` regresyon) testleri.
- **Yerel fontlar, PWA ikonları ve modüler CSS:**
  - `@fontsource/baloo-2`, `@fontsource/nunito`, `@fontsource/jetbrains-mono` (`latin` + `latin-ext` kullanılan ağırlıklar) `src/main.tsx` içine gömüldü; `index.html` Google Fonts `<link>`leri ve `vite.config.ts` font `runtimeCaching` kaldırıldı, `woff2` precache'e eklendi.
  - `public/icon.svg` üzerinden Playwright Chromium ile `public/apple-touch-icon.png` (`180×180`), `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` üretilip görsel olarak doğrulandı; `index.html` ve `manifest.webmanifest` güncellendi.
  - `src/index.css` (2,873 satır) sıra korunarak 14 `src/styles/*.css` dosyasına bölündü; 7 `url('./assets/...')` yolu `url('../assets/...')` yapıldı; `.bridge-score` `g01_kopru_yarisi/styles.css` içine, `.frog-game`/`.frog-pond` medya kuralları `g37_kurbaga/styles.css` içine taşındı; `.status-bar`'a `flex-wrap: wrap;` ve `.status-pill`'e `min-width: 0;` eklendi.
- **Karşılaşılan hatalar ve çözümler:**
  - **Ardışık bot turu donma riski (`useBotTurn`):** `g05` ek tur ve `g09` değirmen sonrası `pendingCapture` durumlarında `active` `true` kaldığından etki yeniden tetiklenmiyordu → `turnKey?: string | number` eklendi ve 6 çağrı yerine (`g01`, `g05`, `g09`, `g11`, `g18`, `g43`) geçirildi.
  - **`g09` `finalizeTurn` `prevKey`:** `stateAfterMove.board` yerine hamle öncesi `prevPositionKey` hesaplanıp 3 çağrı yerine geçirildi.
  - **`g11` çift `loadGameState` çağrısı:** İlk `v: 2` yüklemenin `v1` kaydını silmemesi için `storage.ts` dizi sürüm desteği (`version: [2, 1]`) eklendi.
  - **`Tabletop3DView` TDZ:** `hooks` ve `animate` bildirimleri `scheduleFrame`/`requestRender`/`onSetup` üstüne alındı.
  - **4 yeni test düzeneği hatası (`quoridor`, `g05`, `g17`, `g18`):** çakışan duvar, Türk Mangala ilk kuyu taşı (`2 → 3`), karışık `2×2` taban ve köşegen 5'li diziliş düzeltildi.
  - **Canlı `g11_go` kayıt gözlemi:** `scripts/smoke.py`, `localStorage` sarmalayıcısında `data` yerine `state` alanını okuduğu için log `moves=0` yazdı ancak `bytes=91`, `v=2` ve sayfa yenileme sonrası `Geri Al` aktifliği (`undo_enabled=True`) ile 2 taşın geri yüklendiği ekran görüntüsünde (`g11-go-desktop-1366x768.png`) doğrulandı.
- **Doğrulama ve canlı QA:**
  - Komutlar: `npm run typecheck` (temiz), `npm run lint` (`0 warnings, 0 errors`, 183 dosya, `168ms`), `npm test` (`50 dosya, 286 test` geçti, `7.19s`; `g24` `Perft(3)` + Kiwipete `134ms`), `npm run build` (`2.12s`, PWA precache `154` girdi / `4368.01 KiB`), `npm run smoke` (başsız Chromium Playwright SwiftShader, `vite preview` `127.0.0.1:4174`, `ALL SMOKE CHECKS PASSED`).
  - `npm run smoke` çıktısı: `Loaded fonts: ['Baloo 2', 'Nunito', 'JetBrains Mono']`, `g11_go save: version=2, bytes=91`, `undo_enabled=True`, `sozler/15.jpg` & `18.jpg` `200`, `0` konsol hatası, `0` `pageerror`, `0` HTTP>=400, `0` Google Fonts isteği (bilinen üst akım uyarı: `THREE.Clock` kullanımdan kalktı).
  - Görsel olarak incelenen ekran görüntüleri (`test-artifacts/screenshots/p2-iyilestirmeleri/`, emülasyon `1366×768` ve `390×844`): `catalog-desktop-1366x768.png`, `settings-haptics-1366x768.png`, `g37-kurbaga-3d-desktop-1366x768.png`, `g05-mangala-25d-desktop-1366x768.png`, `g33-cikis-yolu-25d-desktop-1366x768.png`, `g07-dortlu-sira-3d-desktop-1366x768.png`, `g17-piramit-kule-3d-desktop-1366x768.png`, `g11-go-desktop-1366x768.png`, `g39-resimli-sozler-desktop-1366x768.png`, `g37-kurbaga-mobile-390x844.png`, `g05-mangala-mobile-390x844.png`, `g33-cikis-yolu-mobile-390x844.png`, `g24-satranc-mobile-390x844.png`. Tüm mobilde yatay taşma yok (`scrollWidth <= innerWidth`).
  - Gerçek Android Chrome / iPhone Safari cihaz testi **beklemede**.

### 2026-12-22 · P1 Performans, AI, Satranç & Öğretmen Modu İyileştirmeleri

- **Performans, PWA precache ve 3B GLB optimizasyonu:**
  - `public/models/` içindeki 10 büyük `OPAQUE` GLB modeli (`arac-kamyon`, `arac-kirmizi`, `arac-mavi`, `arac-sari`, `bariyer`, `duba`, `kurbaga-altin`, `kurbaga-yesil-idle`, `kurbaga-yesil-jump`, `nilufer`) 1024×1024 PNG yerine 4-bayt hizalı 512×512 JPEG (`baseColor` q=86 subsampling=0, `metallicRoughness` q=84) ile sıkıştırıldı: **`28.03 MB → 5.99 MB` (%21.4)**. `peynir-*.glb` (toplam ~1.06 MB) dokunulmadan korundu; `public/models/` toplam **`7.1M`**.
  - `g33_cikis_yolu/Stage25D.tsx` ve `g37_kurbaga/Stage25D.tsx`: modül düzeyindeki erken `preloadModels(...)` kaldırılıp montajdaki `useEffect(..., [])` içine taşındı.
  - `src/core/webgl.ts` oluşturuldu (`isWebGLAvailable()` ayrıldı; `Tabletop3DView.tsx` üzerinden yeniden dışa aktarıldı ve 7 dosya doğrudan yeni modüle bağlandı).
  - `vite.config.ts`: `globIgnores: ['sozler/**']` ve `/\/sozler\/.*\.jpg$/i` için `CacheFirst` (`sozler-images`, `maxEntries: 120`, 90 gün) eklendi. Precache **`203 girdi (7668.79 KiB) → 125 girdi (4007.54 KiB)`** (−%47.7).
- **Satranç (`g24_satranc`):**
  - `bot.worker.ts` (Web Worker, `globalThis as unknown as WorkerScope`, `dist/assets/bot.worker-BRxugmUh.js` `7.41 kB`), `workerReqIdRef` iptali, unmount `.terminate()` ve senkron yedek.
  - `ChessPiecesSvg.tsx`: Unicode satranç glifleri yerine vektör Staunton SVG `<path>` taşları (`viewBox="0 0 45 45"`).
  - `rules.ts` & `rules.test.ts`: `draw_repetition` (üç kez konum tekrarı), `positionCounts` sıfırlama (piyon/alma), `quiescence` şah altında stand-pat yasağı, `negamax` derinlik-0 sırası düzeltildi; tekrar beraberliği ve `zor` mat/şah kaçış testleri eklendi.
  - `index.tsx`: `findUndoIndex(history, mode === 'bot', (s) => s.turn === 'w')` argüman sırası düzeltildi, `winner` durumunda `canUndo` kilidi ve `winner: mode === 'bot' ? 'lose' : 'p2'` uygulandı.
- **12 strateji oyunu bot AI düzeltmeleri ve regresyon testleri:**
  - `g01`, `g03` (`scoreReply` içinde `ArenaMove.cells` + `HEX_DIRS[m.dirIndex]` ile altın altıgen puanlaması düzeltildi), `g06` (kırık-4/açık-3 ayrık sayım + test tahtasında `(2,0)=2` ile gerçek kapalı-4 vs çift açık-3 kıyaslaması), `g09`, `g12`, `g14`, `g15`, `g17`, `g19`, `g21`, `g23`, `g43` güncellendi ve ilgili testler eklendi.
- **Öğretmen Modu takım adları ve kalan bot galibiyet düzeltmeleri:**
  - `src/core/playerNames.ts` + `playerNames.test.ts` (4 test) eklendi ve **27/27 iki kişilik oyuna** (`g01`–`g24`, `g25`, `g27`, `g31`) bağlandı (`g38`, `g43` zaten destekliyordu). `g21` bot zamanlayıcı bağımlılığına `settings.teacherMode` eklendi.
  - Kalan 11 `winner: 'p2'` → `winner: mode === 'bot' ? 'lose' : 'p2'` hatası (`g01`, `g02`, `g03`, `g09`, `g10`, `g11`, `g12`, `g18`, `g20`, `g22`, `g23`; `g24` dahil 24/24 strateji oyunu) düzeltildi.
- **Görsel cila:**
  - `src/index.css`: `.game-controls-pane` için `overflow-x: hidden;`.
  - `src/components/GameFrame.tsx`: sonuç penceresinde tek skor/süre hücresinde `gridTemplateColumns: '1fr'`.
  - `src/games/g26_dongu_esle/index.tsx`: `"Karoya Dokunuş:"` etiketine `rgba(255, 250, 240, 0.9)` açık arka plan kapsülü.
- **Karşılaşılan hatalar ve çözümler:**
  - İlk `typecheck`: `g03_arena_itisi/rules.ts(439)` (`ArenaMove` üzerinde `.to` yok) ve `g24_satranc/index.tsx(309)` (`findUndoIndex` argüman sırası ters) → ikisi de düzeltildi.
  - İlk `npm test`: `g06_besli_kesisim/rules.test.ts` yeni çift açık-3 testi `(2,2)` hücresindeki açık dörtlü (`90_000`) nedeniyle `24` döndürdü → `(2,0)=2` eklenerek kapalı-4 (`12_000`) vs kırık-4 (`6_500`) vs çift açık-3 (`39_000`) senaryosu izole edildi.
  - Tarayıcı alt ajanı (`flash`) sandbox proxy'si `127.0.0.1:4173/models/*.glb` isteklerine `HTTP 403` döndürdü (oysa `curl` ve gerçek yerel başsız Chromium `200 model/gltf-binary` döndürdü) → doğrulama yerel Chromium/Playwright (`--use-angle=swiftshader`) ile tamamlandı.
- **Doğrulama ve canlı QA:**
  - Komutlar: `npm run typecheck` (temiz), `npm run lint` (`0 warnings, 0 errors`, 172 dosya), `npm test` (`47 dosya, 256 test` geçti, `7.71s`), `npm run build` (`2.42s`, PWA precache `125` girdi / `4007.54 KiB`).
  - Playwright Chromium QA (`vite preview` `127.0.0.1:4173`, `1366×768` ve `390×844`): **10/10 `.glb` `200 model/gltf-binary`**, `0` konsol/sayfa/ağ hatası (yalnızca Three.js `THREE.Clock` kullanımdan kalktı uyarısı). `#33` tüm araç/bariyer/duba 3B dokuları temiz; `#24` `hasUnicodeChess: false`, `pathCount: 45`, `Zor` Web Worker `1. e4 Nc6` yanıtı temiz; `#25`, `#01`, `#24`, `#05` Öğretmen Modu `"Aslanlar"` / `"Kartallar"` görüntülendi; `#25` sol panel `[326, 326, 'hidden']` ve tek `"Skor 0"` rozeti ortalı; `#26` mobil `"Karoya Dokunuş:"` açık kapsüllü; tüm mobil ekranlarda `scrollWidth = 390`.
  - **Önceden mevcut gözlem (P1 dışı):** `#37 Kurbağa` 3D sahnesinde hem `nilufer.glb` hem yedek silindirler/köşe taşları/ahşap üst kenar görünmedi (kurbağalar temiz yüklendi); `#05 Mangala` çukur derinlikleri SwiftShader altında düz göründü; `#33` sol üst `Hamle: 0 / Par 4` metni dar sütunda sıkıştı. Sonraki turda incelenecek.
  - Ekran görüntüleri (`test-artifacts/screenshots/p1-iyilestirmeleri/`): `g33-cikis-yolu-25d-desktop-1366x768.png`, `g37-kurbaga-3d-desktop-1366x768.png`, `g24-satranc-desktop-1366x768.png`, `g05-mangala-ogretmen-desktop-1366x768.png`, `g25-sonuc-desktop-1366x768.png`, `g37-kurbaga-mobile-390x844.png`, `g26-dongu-esle-mobile-390x844.png`, `g24-satranc-mobile-390x844.png`.
  - `docs/ONERILER.md`: `#3`, `#6`, `#23` işaretlendi. Gerçek Android Chrome / iPhone Safari cihaz testi **beklemede**.

### 2026-12-22 · P0 Kritik Hata Düzeltme Turu

- **Çekirdek platform ve bot sonucu:**
  - `src/core/storage.ts` & `storage.test.ts`: `loadSettings()` alan doğrulaması (`VALID_MUSIC_TRACKS`), `recordGameResult()` içinde `Number.isFinite` korumaları ve opsiyonel `dailyDateKey` parametresi.
  - `src/App.tsx`: Gece yarısı güvenli `dailyKey` ve ölü `frog-viewport` sınıfının kaldırılması.
  - `src/core/catalog.ts`: `g01_kopru_yarisi` ve `g43_peynir_pesinde` için `supportsDaily: false`.
  - `src/components/GameFrame.tsx`: `disableFullscreenShortcut`, koşulsuz SFX ses düğmesi (`handleToggleSound`), Yardım penceresinde elle duraklatmayı koruyan `wasPausedBeforeHelpRef`, sabit `keydown` dinleyicisi (`keyHandlerRef`), `isVictory` içine `result.winner === 'p2'` eklenmesi.
  - 12 bot oyununda (`g04`, `g05`, `g06`, `g07`, `g08`, `g13`, `g14`, `g15`, `g16`, `g17`, `g19`, `g21`) `winner: mode === 'bot' ? 'lose' : 'p2'` düzeltmesi.
- **Müfredat oyunları (`g40`–`g42`):**
  - `g41_kankalar`: `kankalar.css` → `styles.css`, tanımsız CSS değişkenleri düzeltildi, global SVG büyümesini engelleyen boyut kuralları (`46×46`, `118×92`, `20×20`), sağ el parmak sayım yönü (soldan sağa), `useResultRecorder` / `useSafeTimeout`, çift `<ConfettiOverlay>` temizliği ve `cancelTurkishSpeech()`.
  - `g42_yirmi_icinde_islemler`: `yirmi.css` → `styles.css`, `TR_GEN`/`TR_ACC`/`TR_ABL` ek tabloları, cevap sızdırmayan `getKankaBridgeHint`, benzersiz `generateMath20Deck`, `Nokta Desteği` (`showFrame`) anahtarı, `1..20` tuş takımı (mobilde 5 sütun), renk körlüğü `×` işareti, konuşma iptali ve birim testleri.
  - `g40_uzayda_sayi_ziplama`: `styles.css` değişken düzeltmesi, `useResultRecorder` / `useSafeTimeout`, `stateRef` ile yan etkilerin `setState` dışına alınması, CSS `transform`, `score: 100`.
- **Kapak, görsel, klavye ve yumuşak kilitler:**
  - `g37_kurbaga`: yeni 16:9 diorama kapak görseli üretilip `src/assets/covers/g37_kurbaga.webp` (720×405, 24.84 KB) olarak `GameCoverArt.tsx` içine eklendi; kırık JSX bloğu ve ölü `.frog-cover` CSS temizlendi.
  - `g30_farki_bul`: ASCII güvenli `sky-${scene.id}-${panelKey}` gradyan kimlikleri, `onPointerCancel`, `relaxedTimer` (`∞`, ceza yok), `baseSeed` karıştırma + test, `useResultRecorder` / `useSafeTimeout`.
  - `g29_hafiza_boya`: `baseSeed` karıştırma + 4 tur benzersizlik testi, `settings.colorblindPatterns` eşzamanlaması.
  - `g39_resimli_sozler`: `disableFullscreenShortcut`, dialog açıkken klavye koruması, `#50` noktalama (`rs-punct`), `useResultRecorder`, `btn btn-icon` arşiv düğmeleri, son ampul kaybı ve Öğretmen Modu `revealAnswer(state, awardPoints)` + testler.
  - `g25_hizli_goz`, `g27_tek_ortak`, `g28_hizli_dizilim`: `relaxedTimer` için `∞ Süresiz` göstergesi, `"Turu Bitir"` düğmesi ve otomatik bitiş/tik koruması.
- **Geri alma, zamanlama, düzen ve oyun kuralları:**
  - `g08`, `g09`, `g23`: `findUndoIndex` ile bot hamlesi tekrarını engelleyen geri alma.
  - `g38_carpisan_sayilar`: çift `recordedRef` / `<ConfettiOverlay>` temizliği (ve kullanılmayan `useRef` içe aktarımı kaldırıldı), `winner` durumunda `canUndo` kilidi, `useSafeTimeout`, berabere alt başlığı ve `<SparkleBurst>` SVG içine kullanıcı koordinatlarıyla taşındı.
  - `g13_doner_bolme`: `280 ms` dönüş gecikmesi, bot gecikmesi `850 ms` / Öğretmen Modu `1100 ms`.
  - `g26_dongu_esle`: `startTimeRef` başlatması ve `132 px` hedef minyatüründe satır içi meşe çerçeve (masaüstünde sol sütuna yerleşim).
  - `g10_dama` (60. sessiz hamlede hareketsiz kalan rakip için beraberlik yerine galibiyet + test tahtası düzeltmesi), `g11_go` (2. pasta sıra değişimi + test), `g19_yigin_dagit` (eşzamanlı 4'lü beraberlik + test), `g20_capraz_yaris` (`P2_OUT_SPEEDS`/`P2_BACK_SPEEDS` asimetrik hızlar + test), `g35_dusen_bilye` (`inventory.length === 0` galibiyet şartı ve `getSmartHint` + test), `g43_peynir_pesinde/StagePeynir.tsx` (`lastPointerTypeRef` erken dönüş üstüne alındı + `pointer: coarse` yedeği).
- **Canlı tarayıcıda yakalanıp düzeltilen mobil üst çubuk hatası:**
  - `390×844` mobil QA'da koşulsuz SFX düğmesi sonrası `#26 Döngü Eşle` (toplam 8 düğme) üst çubuğunun `279 px` yüksekliğe genişleyip başlığı ezdiği ve `#30 Farkı Bul` başlığının 3 satıra sarıldığı yakalandı.
  - Çözüm: `src/index.css` içine `<= 520px` için `.game-topbar:has(.game-actions-row > :nth-child(6))` 2 satırlı ızgara düzeni ve `<= 460px` için `40×40 px` `.btn-icon` eklendi; `g41`/`g42` mobil bölüm etiketlerine (`kanka-label`, `yirmi-label`) okunaklı açık zemin eklendi.
  - Yeniden doğrulamada `#26` üst çubuğu `279 px → 100 px`, `#30` üst çubuğu `100 px` (tek satır başlık + tam alt başlık) olarak sıfır yatay taşmayla doğrulandı.
- **Doğrulama ve dokümantasyon:**
  - Komutlar: `npm run typecheck` (temiz), `npm run lint` (`0 warnings, 0 errors`, 167 dosya), `npm test` (`46 dosya, 242 test` geçti), `npm run build` (`2.20s`, PWA precache `203` girdi, `7668.79 KiB`).
  - Not: İlk `npm test` çalıştırmasında `g10_dama/rules.test.ts` yeni test tahtası `(0,0)` taşının atlayarak yemesine izin verdiği için başarısız oldu; tahta kurgusu düzeltilip tüm testler geçirildi.
  - Tarayıcı QA: `vite preview` (`127.0.0.1:4173`), öykünülmüş başsız Chromium (`1366×768` ve `390×844`), katalog (43 oyun, `#37` 720×405 WebP kapağı, 0 kırık görsel), `#41`, `#42`, `#40`, `#39` (fiziksel `F` tam ekran tetiklemiyor), `#30`, `#26`, `#25` (Öğretmen Modu + Süresiz), `#38` doğrulandı; güncel derlemede `0` konsol/sayfa hatası. (İlk yeniden yüklemede `?v=2` önceki SW önbelleğini gösterdi; `?v=3` ile yeni paket temiz yüklendi.)
  - Ekran görüntüleri: `test-artifacts/screenshots/p0-duzeltmeleri/` (`g41-kankalar-desktop-1366x768.png`, `g26-dongu-esle-desktop-1366x768.png`, `g42-yirmi-mobile-390x844.png`, `g26-dongu-esle-mobile-390x844.png`).
  - Açık küçük görsel notlar (engelleyici değil): `#26` mobilde `"Karoya Dokunuş:"` etiketi su arka planında düşük kontrastlı; `#25` masaüstünde sol panelde yatay kaydırma çubuğu ve sonuç rozetinde sola hizalı `Skor 0`.
  - `README.md` oyun sayısı `40 → 43` güncellendi. Gerçek Android Chrome / iPhone Safari cihaz testi **beklemede**.

### 2026-12-17 · #43 Peynir Peşinde — 3B Mutfak Dioramalı Strateji Oyunu

- **Blender 5.3.0 3B Varlıkları.**
  - `public/models/peynir-kitchen.glb` (624 KB): ahşap yemek masası, iki porselen tabakta İsviçre peyniri dilimi, kareli örtü + domatesler + fesleğen saksısı, limonlar + zeytinyağı şişesi, terakota yer karoları, nane yeşili dolaplar, retro fırın ve tavalar, çizgili perdeli güneşli pencere ve turkuaz buzdolabı.
  - `public/models/peynir-board.glb` (335 KB): eğimli ceviz çerçeve, pirinç köşe perçinleri, mavi/mercan hedef şeritleri ve 81 adet ahşap kare karo.
  - `public/models/peynir-fare.glb` (120 KB): oyuncu rengine göre boyanan kürk/tasma materyalli sevimli 3B fare figürü.
  - Kapak görseli `../gorseller/g43_peynir_pesinde/kapak.png` olarak render edilip `src/assets/covers/g43_peynir_pesinde.webp` (720×405, 41 KB) olarak kaydedildi.
- **Oyun ve Arayüz (`src/games/g43_peynir_pesinde/`).**
  - `rules.ts` ve `rules.test.ts` (5 test): 9×9 Quoridor kuralları, kişi başı 10 engel, BFS en kısa yol doğrulaması, 4 kademeli yapay zekâ (`Spark` Kolay + İpucu, `Eddie` Orta, `Caddy` Zor, `Anatoli` Acımasız) ve `getHintMove`.
  - `StagePeynir.tsx` (`PeynirKitchenScene`), `Avatars.tsx`, `styles.css`, `index.tsx`: tam ekran R3F mutfak sahnesi (`2.5D`/`3D` yumuşak kamera geçişi + dikey telefonda uyarlanan kamera mesafesi + 2B SVG yedeği), sıçrayan fare animasyonları, oluk ışın izleme ve dokunmatik engel onay çubuğu, rakip seçici penceresi ve Öğretmen Modu uyumu.
  - `catalog.ts`, `GameCoverArt.tsx` ve `GameCoverArt.test.ts` (43 oyun) güncellendi.
- **Doğrulama ve Tarayıcı Kontrolleri.**
  - `npm test` (46 dosya, 231 test geçti), `npm run typecheck` (temiz), `npm run lint` (0 uyarı, 0 hata) ve `npm run build` (202 PWA girdisi) geçti.
  - `vite preview` (`1366×768` ve `390×844`) canlı doğrulamasında saptanan masaüstü 2 sütun grid sıkışması ve mobil üst çubuk/engel düğmesi daralması `styles.css` ve `index.tsx` içinde düzeltildi; yeniden derlenip sıfır konsol/ağ hatası ve sıfır taşma ile doğrulandı (`test-artifacts/screenshots/g43-peynir-pesinde/desktop-3d.png`). Gerçek Android Chrome / iPhone Safari cihaz testi **beklemede**.

### 2026-12-17 · #39 Atasözleri ve Deyimler — 33 yeni atasözü ve 35 yeni görsel

- **Değişiklikler.**
  - Kullanıcı tarafından yüklenen 35 yeni diorama görseli incelenerek eşleştirildi: mevcut eksik `#5` (`Ağaç yaşken eğilir`) ve `#8` (`Bakarsan bağ bakmazsan dağ olur`) görselleri tamamlandı; `#51`–`#83` arası **33 yeni atasözü** `src/games/g39_resimli_sozler/data.ts` içine eklendi (toplam **83 kart**: **59 atasözü** + **24 deyim**; **81/83** görsel hazır).
  - Tüm yeni görseller `640×640` JPEG (toplam ~1.63 MB, en büyük tek dosya 60.7 KB) olarak `public/sozler/` altına optimize edildi; ham dosyalar depo dışındaki `../gorseller/g39_resimli_sozler/atasozleri/` altına (56 dosya) taşınıp adlandırıldı.
  - `src/games/g39_resimli_sozler/rules.ts` içindeki `normalizePhrase` fonksiyonuna şapkalı harf normalizasyonu (`Â→A`, `Î→İ`, `Û→U`) eklendi ve `rules.test.ts` yeni kart sayıları ile klavye harf uyumluluğu testleriyle güncellendi.
- **Doğrulama.** `npm test` (45 dosya, 226 test geçti; `g39_resimli_sozler` 9 test), `npm run typecheck` (temiz), `npm run lint` (0 uyarı, 0 hata), `npm run build` (1.57s, PWA precache 198 girdi) ve `data.ts` içindeki 81 `imagePath` dosyasının `640×640` JPEG olarak varlığı doğrulandı.

### 2026-12-17 · Ortak 2.5D / 3D R3F Sahne Motoru (Faz 0) ve 3 Pilot Oyun (Faz 1)

- **Altyapı (Faz 0).**
  - `@react-three/fiber@^9.8.2` ve `@react-three/drei@^10.7.9` kuruldu (`react@19.3.1` ve `three@0.187.0` ile uyumlu).
  - `src/components/stage3d/` oluşturuldu: `Stage25D.tsx` (çevrimdışı `RoomEnvironment` + `PMREMGenerator` yansımaları, 3 noktalı stüdyo ışığı, `frameloop="demand"`, opsiyonel `OrbitControls` + `Açıyı Sıfırla`, `gl.forceContextLoss()` temizliği, WebGL yoksa `fallback`), `materials.ts` (önbellekli PBR dokular ve Merak Adası paleti), `ModelAsset.tsx` (Faz 2 `.glb` modelleri için `ErrorBoundary` + `Suspense` + `useGLTF` köprüsü), `Badge3D.tsx` (Three.js `Sprite` + `CanvasTexture` etiketleri).
  - `vite.config.ts`: `/models/*.glb` için `CacheFirst` Workbox `runtimeCaching` kuralı eklendi.
  - `GameFrame.tsx`: `hasBoardDescendant` artık `Stage25D`, `*Stage25D` ve `*Stage3D` bileşenlerini tanıyor.
- **Pilot Oyunlar (Faz 1).**
  - `g01_kopru_yarisi/Stage25D.tsx`: 9×9 seramik lagün karolu meşe tahta, parabolik zıplayan piyonlar, oluklara düşen 3D duvarlar ve `8×8` kesişim yuvaları; `2.5D / 2D` geçişi.
  - `g05_mangala/Stage25D.tsx`: oyulmuş ahşap tahta, 12 kuyu + 2 oval hazine, spiral yığılı 3D cam/seramik taşlar, önizleme nokta yayı ve sıçrama animasyonu; `2.5D / 2D` geçişi.
  - `g35_dusen_bilye/Stage3D.tsx`: tam 3D `4×4` tahta (`OrbitControls` + `Açıyı Sıfırla`), 4 yüzünde tünel kemerli çok katlı kuleler, hover hayalet önizlemesi, parlayan bilye rotası ve yuvarlanan cam bilye; `3D / 2D` geçişi.
- **Canlı tarayıcı doğrulamasında bulunan ve düzeltilen 4 hata (`vite preview`, `1366×768` ve `390×844`):**
  1. *Masaüstü tahta yerleşimi.* `GameFrame.hasBoardDescendant` sarılmış `*Stage25D` / `*Stage3D` bileşenlerini tanımadığı için `g01` sol sütuna düştü ve `g35`'te toast eklenince tahta sola kaydı → bileşenlere explicit `displayName` verildi ve `GameFrame.tsx` eşlemesi güncellendi.
  2. *Oyun geçişinde `NotFoundError: removeChild`.* Drei `<Html>` bileşeninin React 19'da `createRoot` kaldırma sırasında DOM düğümü hatası verdiği görüldü → `<Html>` tamamen kaldırılıp Three.js sprite tabanlı `Badge3D` bileşenine geçildi (`Html` chunk'ı da derlemeden kalktı).
  3. *Mangala rozetleri ve mobil kırpma.* `MERCAN` hazine etiketi kenarda gizleniyordu ve ilk mobil `.canvas-3d-wrap` kuralındaki sabit `height: min(100cqh, 420px)` 16:10 tahtayı dikey uzatıp hazineleri kesti → `MERCAN`/`FİLDİŞİ` etiketleri karşılıklı uçlara alındı, CSS `height: auto; max-height: min(100cqh, 420px); min-height: 240px;` ile 16:10 oranı korundu (`370.4 × 260px`).
  4. *Düşen Bilye pusula etiketleri.* `K · Kuzey` görünmüyor ve mobilde `G`/`D` alttaki ipucu çubuğuyla çakışıyordu → etiketler `Badge3D` ile tahta kenarlarına alındı ve kamera hedefi `[0, 0.78, 0.28]` olarak yukarı dengelendi.
- **Doğrulama.** `npm test` (45 dosya, 225 test geçti), `npm run typecheck` (temiz), `npm run lint` (0 uyarı, 0 hata), `npm run build` (`index` 337.53 KB / gzip 101.99 KB, `stage3d` 199.16 KB, PWA precache 162 girdi). Tarayıcı alt ajanı ile `http://127.0.0.1:4173/` üzerinde `1366×768` (Öğretmen Modu açık) ve `390×844` görünümlerinde `g01`, `g05`, `g35` ve oyun geçişleri sıfır konsol hatasıyla doğrulandı.

### 2026-12-13 · Dosya ve klasör düzeni

- **Neden.** Kullanıcı yapıyı dağınık buldu: kökte 6 Markdown dosyası, ortak ve oyuna özel görseller `src/assets/` altında karışık, kapaklarda `merak-…-v2` gibi tutarsız adlar, depo dışında adsız Gemini görselleri.
- **Depo içi taşımalar (`git mv`).**
  - `GOREV_LISTESI.md`, `ONERILER.md`, `PROJE_GUNLUGU.md` → `docs/`; `CARPISAN_SAYILAR_ASET_PROMPTLARI.md` → `docs/varlik-promptlari/g38_carpisan_sayilar.md`. Kökte `AGENTS.md`, `README.md` ve yeni `CLAUDE.md` (`@AGENTS.md`) kaldı.
  - `src/assets/*.jpg` dokuları → `src/assets/textures/`; `kasif-*.webp`, `merak-adasi.webp`, `site-arkaplan.webp` → `src/assets/site/`.
  - Kapaklar oyun kimliğiyle adlandırıldı: `merak-kopru-yarisi-v2` → `g01_kopru_yarisi.webp`, `merak-agirlikli-arena` → `g03_arena_itisi`, `merak-mangala` → `g05_mangala`, `merak-besli-kesisim` → `g06_besli_kesisim`, `merak-dortlu-sira` → `g07_dortlu_sira`, `merak-isin-aynasi` → `g36_isin_aynasi`, `merak-carpisan-sayilar` → `g38_carpisan_sayilar`, `merak-resimli-sozler` → `g39_resimli_sozler`.
  - `src/assets/games/{cikis-yolu,kurbaga,carpisan-sayilar,resimli-sozler}` → `src/games/{g33_cikis_yolu,g37_kurbaga,g38_carpisan_sayilar,g39_resimli_sozler}/assets/`.
  - `g37_kurbaga/pond.css` ve `g40_uzayda_sayi_ziplama/space.css` → `styles.css`.
- **Silinenler.** ONERILER #21'deki kullanılmayan görseller (~1,5 MB; git geçmişinde duruyor).
- **Depo dışı (`../gorseller/`).** Oyun başına klasörler (`g33_cikis_yolu`, `g37_kurbaga`, `g38_carpisan_sayilar`, `g39_resimli_sozler/{atasozleri,deyimler}`), Çıkış Yolu / Kurbağa / Çarpışan Sayılar ham görselleri oyundaki asset adlarıyla yeniden adlandırıldı; kökteki `image.png` → `_referans/merak-adasi-referans.png`. Açıklama `../gorseller/README.md`.
- **Temizlik.** `dist-merak-test/` (9 Aralık'tan kalan eski derleme, 20 MB) ve dış klasördeki boş `package-lock.json` kullanıcı onayıyla silindi.
- **Doğrulama.** `npm test` (43 dosya, 219 test geçti), `npm run lint` (temiz), `npm run build` başarılı (precache 157 girdi). Kod davranışı değişmedi, yalnızca içe aktarma yolları güncellendi; tarayıcıda görsel kontrol yapılmadı.

### 2026-12-12 · `iyilestirme/masaustu-mobil-duzen` dalından seçilen düzen düzeltmeleri

- **Neden seçerek alındı.** Dal 11 Aralık'ta açılmış ve tarayıcıda hiç denenmemişti. Sonradan `main`'e giren `9d2b6dc` commit'i aynı yerleri (Kurbağa sol paneli, g39 tursuz deste, `index.css` düzeni) yeniden yazdığı için dal 7 dosyada çakışıyordu; ayrıca dalın g39 testi `main`'de artık olmayan `ROUND_SIZE`'a dayanıyordu. Bu yüzden dal birleştirilmedi, parçalar elle uyarlandı.
- **Alınanlar (düşük riskli).** `.app-viewport` için `overflow-x: clip` (yapışkan üst menü çalışsın diye); `.modal-card` için `max-height` ve iç kaydırma; README'deki eski `cd akil_atolyesi_kaynak` yolu düzeltildi (depo kökü zaten bu klasör). Masaüstünde sol kutuda skor kartları alt satıra inebiliyor, seviye düğmeleri (`.filter-row`) satır satır diziliyor. Koloni Çemberi kamera düğmeleri yan yana duruyor (`control-bar--row`).
- **g39 Atasözleri ve Deyimler.** `buildDeck(filter, seed, mode)`: Görselden modunda görseli olan kartlar destenin başına alınıyor. Test eklendi. Görselsiz kartların sahne kutusu büyütüldü. Telefonda görsel `24dvh`'ye küçülüyor ki harf kutuları ve klavye ekrana sığsın.
- **Telefon düzeni (ekran görüntüleriyle kontrol edilerek).** `GameFrame` bölünmüş düzende `game-main--split` sınıfını ekliyor. `< 768px`'de oyun ekranı `100dvh` içine sığıyor, kontroller üstte en fazla %44 yer kaplayıp kendi içinde kayıyor, tahta kalan alanı dolduruyor (`container-type: size`, `100cqh`). `≤ 430px`'de üst çubuk başlığı küçültüldü. Ek düzeltme: tahta kutusunda `justify-content: center` taşınca üst içeriği erişilemez biçimde kesiyordu; yerine `margin: auto` ile ortalama kullanıldı.
- **Alınmayanlar.** Kurbağa için "boş sol kutuyu gizle" (`game-main--board-only`) ve ona bağlı CSS: Kurbağa'nın artık kendi sol paneli var. Masaüstünde `container-type`/`100cqh` ile tahta boyutlama ve sol kutunun `align-self: start` olması: mevcut masaüstü düzeni zaten düzgün, gereksiz risk. Yatay telefon (`max-height: 540px`) için iki kutulu düzen: denenmedi. `user-scalable`, `touch-action`, `orientation: any` ve oyun sayısı güncellemesi: zaten `main`'deydi.
- **Bulgular (390×844, önce).** Kurbağa, Atasözleri, Uzayda Sayı Zıplama ve Çarpışan Sayılar'da sayfa 51–308 px taşıyor, tahta ekranın altında kalıyordu. Sonra: denenen 12 oyunun hepsinde sayfa yüksekliği tam 844 px; Atasözleri'nde uzun sözlerde klavyenin son satırı tahta kutusunun içinde kaydırılarak görülüyor.
- **Doğrulama.** `npm test` (43 dosya, 219 test), `npm run lint` (0 uyarı), `npx tsc -b` ve `npm run build` geçti. Headless Chrome ile 390×844'te 12 oyun, 1366×768'de 5 oyun açıldı, konsol hatası yok. Ekran görüntüleri: `test-artifacts/screenshots/mobil-duzen-2026-12-12/` (`once-`/`sonra-` önekli). Gerçek telefonda kontrol **beklemede**.

### 2026-12-12 · Tam proje incelemesi ve hata düzeltme turu

- **Kapsam.** Üç alt ajanla (ortak katman, g01–g20, g21–g39) kod incelemesi yapıldı ve bulunan hatalar düzeltildi. g40, başka bir ajan aynı anda eklediği için değiştirilmedi (bkz. [ONERILER.md](ONERILER.md) #23). Tasarım kararı gerektiren konular uygulanmadı, [ONERILER.md](ONERILER.md) dosyasına yazıldı.
- **Ortak yardımcılar (yeni).**
  - `src/core/undo.ts` + `undo.test.ts`: `findUndoIndex(history, isBotMode, isHumanTurn)`. Bot modunda geçmişte insanın sırası olan son duruma döner.
  - `src/core/useResultRecorder.ts`: `recordResult` / `resetRecord`. Sonuç oyun oturumu başına **bir kez** kaydedilir; kilit yalnızca yeniden başlatma, mod/varyant değişimi ya da seviye değişiminde açılır, geri almada açılmaz. g01–g39'da (g30, g39 hariç; onlarda geri alma yok) `onRecordResult` yerine kullanılıyor.
  - `src/core/useSafeTimeout.ts`: yeniden başlatma ve unmount'ta iptal edilen zamanlayıcılar (g25, g27, g28, g31).
- **Düzeltilen hatalar.**
  1. **Bot kazanınca Geri Al döngüsü (g01, g06, g07, g16).** Belirti: bot kazandıktan sonra Geri Al tek adım gidiyor, bot aynı kazanan hamleyi hemen tekrar yapıyordu. Neden: `stepsBack`, `currentPlayer === 1` koşuluna bakıyordu; kurallar ise kazanınca sırayı kazananda bırakıyor. Çözüm: `findUndoIndex`.
  2. **g11 Go'da iki pastan sonra Geri Al döngüsü.** `applyPass` ikinci pasta sırayı değiştirmediği için aynı sorun oluşuyordu. Çözüm: `findUndoIndex(..., s.turn === 1 && s.phase === 'playing')`.
  3. **İstatistik şişmesi.** Belirti: "kazan → sonucu kapat → Geri Al → tekrar kazan" döngüsü sınırsız galibiyet kaydediyordu. Neden: geri alma `recordedRef`'i sıfırlıyordu (yaklaşık 30 oyun). Çözüm: `useResultRecorder`; sonuç penceresi geri almadan sonra yine açılıyor, ancak kayıt yeniden yapılmıyor.
  4. **g33 Çıkış Yolu çift kayıt.** 480 ms'lik gecikme sırasında başka araç oynatılınca ikinci zamanlayıcı kuruluyordu. Çözüm: çözüldükten sonra (`exitAnim` / `result` / `isWon`) hamleler engellendi, zamanlayıcı id'si temizleniyor ve kayıt kilitli.
  5. **g37 Kurbağa.** Galibiyetten hemen sonra Yeniden Başlat/seviye değişiminde sonuç penceresi yeni seviyede açılıyordu. Çözüm: `winTimerRef`, `clearAnimTimers` içinde iptal ediliyor.
  6. **g22 Koloni Çemberi botu kazanan taş hareketini görmüyordu.** Neden: yalnızca ilk 75 aksiyon (önce yerleştirmeler) değerlendiriliyordu; 'zor' seviyedeki tehdit kontrolü de ilk 50'ye bakıyordu. Çözüm: önce tüm aksiyonlarda anında kazanç taranıyor, değerlendirme örneği yerleştirme/hareket arasında dengeli; tehdit kontrolü tüm rakip aksiyonlarına bakıyor. Test eklendi.
  7. **State güncelleyici içinde yan etki (g01, g06, g07, g09, g10, g11, g13, g15, g16, g23, g24 ve g25/g27/g28/g29 sayaçları).** StrictMode'da güncelleyici iki kez çalıştığından geçmişe aynı durum iki kez ekleniyor ve sesler iki kez çalıyordu. `setHistory`, `sfx` ve `setPhase` güncelleyicinin dışına alındı; sayaç sesleri ayrı effect'te çalıyor.
  8. **Kural katmanı yasadışı hamleleri kabul ediyordu.** g10 Dama `applyMove` artık yalnızca `getLegalMoves` içindeki hamleyi uyguluyor (arama için iç `applyMoveUnchecked`); g14 `validatePlacement` şeklin gerçekten o parçanın bir yönelimi olduğunu doğruluyor (`isOrientationOf`); g23 hamle varken pas geçmeyi reddediyor. Üçüne de test eklendi.
  9. **Zamanlayıcılar.** g25 ve g27'de 280 ms içinde yeniden başlatınca yeni oyun 2. turdan başlıyordu → `useSafeTimeout`.
  10. **Kalıcı bildirimler (g04, g05, g14, g17, g19).** Toast'lar bir sonraki hamleye kadar kalıyordu; artık 2,6 sn sonra kapanıyor.
  11. **Bot zamanlama bağımlılıkları (g04, g05, g14, g17, g19).** `settings.reducedMotion` / `teacherMode` effect bağımlılıklarına eklendi.
  12. **g36 Işın Aynası.** Parça veya filtre kaldırılınca galibiyet kontrol edilmiyordu → `checkWinAndRecord` çağrılıyor.
  13. **g30 Farkı Bul.** Üst üste binen fark alanlarında (ör. `pine1` / `extra_flag`) bulunmuş fark komşusunu gölgeliyordu → en yakın bulunmamış fark seçiliyor. Test eklendi.
  14. **g39 içerik ve yollar.** Görsel yolları `'/sozler/NN.jpg'` → `'sozler/NN.jpg'` (alt dizine kurulumda ve `base: './'` ile çalışır). "Balık baştan kokar" TDK'ya göre atasözü olarak sınıflandı (deste artık 26 atasözü + 24 deyim; testler güncellendi). "Sütten ağzı yanmak" → "Ağzı sütten yanmak". "Dimyata" → "Dimyat'a".
  15. **Performans.** `src/core/catalog.ts` 40 oyunu `React.lazy` ile yüklüyor; `App.tsx` aktif oyunu `<Suspense>` içinde açıyor. Ana JS paketi 1,58 MB → 333 KB (gzip 426 → 101 KB); three.js (574 KB) yalnızca 3D tahtalarda yükleniyor. `kasif-kiz.png` / `kasif-erkek.png` (1,5 MB) → 512 px WebP (64 + 67 KB, ffmpeg ile, şeffaflık korunuyor). `vite.config.ts`: `chunkSizeWarningLimit: 600` (yalnızca three.js parçası için).
  16. **3D.** `Tabletop3DView` temizlikte `renderer.forceContextLoss()` çağırıyor (WebGL bağlam sınırı); prod'da küçültülen fonksiyon adına karşı `displayName` eklendi (`GameFrame` tahta tespiti); three r187'de kaldırılan `PCFSoftShadowMap` → `PCFShadowMap` (konsol uyarısı giderildi).
  17. **Gece yarısı.** Günlük tohum (`dailySeed`) oyun açılırken `active` state'ine sabitleniyor; gece yarısı geçişinde bulmaca değişmiyor.
  18. **Müzik.** Duraklatınca/sekme gizlenince `AudioContext.suspend()` çağrılıyor (mobilde pil).
  19. **Kayıt sağlamlığı.** `loadAllStats` bozuk girdileri temizliyor (önceden `NaN` sayaç); kota hatasında eski oyun kaydı siliniyor; oyun çökünce "Kataloğa Dön" o oyunun bozuk kaydını temizliyor. `src/core/storage.test.ts` eklendi.
  20. **Erişilebilirlik ve PWA.** `index.html` artık yakınlaştırmayı engellemiyor (`user-scalable=no` kaldırıldı; çift dokunma yakınlaştırması `touch-action: manipulation` ile kapalı); katalog Ayarlar penceresi `role="dialog"`, `aria-modal`, Escape ile kapanma ve odaklanma kazandı; `input:focus-visible` odak halkası. Manifest: `start_url`/`scope` `./`, göreli ikon yolu, `orientation: any`, `purpose: any`; "37 oyun" ifadeleri sayısız metne çevrildi. Google Fonts için Workbox `runtimeCaching` eklendi.
- **Hata ve not.** Toplu düzenleme betiği bir fonksiyon içindeki iç `const` satırlarını fonksiyon sınırı sandı ve `resetRecord()` çağrısını 16 oyunun `handleUndo` fonksiyonuna da ekledi. `grep` ile yakalanıp satırlar silindi. Toplu düzenlemeden sonra her eklemenin hangi fonksiyonda olduğunu kontrol edin.
- **Doğrulama.** `npm test` (43 dosya, 218 test geçti), `npm run lint` (0 uyarı, 0 hata), `npm run build` (uyarısız, PWA precache 157 girdi). Üretim derlemesi (`vite preview`) headless Chrome ile, CDP üzerinden 1366×768'de açıldı: katalog 40 kart; Dörtlü Sıra, Köprü Yarışı, Satranç, Atasözleri ve Deyimler (görsel `sozler/12.jpg` yüklendi, 640 px), Çıkış Yolu, Piramit Küre (3D), Işın Aynası, Kurbağa ve Koloni Çemberi hatasız açıldı. Konsolda yalnızca sentetik tıklamaya bağlı `navigator.vibrate` engelleme notları kaldı. Ekran görüntüleri: `test-artifacts/screenshots/hata-duzeltme-2026-12-12/`. Elle tam oynanış ve gerçek mobil cihaz testi **çalıştırılmadı**.

### 2026-12-12 · #40 Uzayda Sayı Zıplama (1–100 ve Onar Onar Sayma Oyunu)

- **Değişiklikler.**
  - `src/games/g40_uzayda_sayi_ziplama/rules.ts` ve `rules.test.ts`: `ones` (1–100) ve `tens` (10–100) dizileri, `isMultipleOfTen`, Türkçe sayı telaffuzu için `numberToTurkish` (0–100) ve `advanceStep`/`stepBack` durum yönetimi eklendi.
  - `src/games/g40_uzayda_sayi_ziplama/index.tsx` ve `space.css`: 2 kutulu `GameFrame` düzeninde sol panele Sayma Modu (`1’den 100’e` / `Onar Onar`), Kız/Erkek Astronot seçimi, ilerleme kartı, `Zıpla!` düğmesi, `Otomatik İlerlet` / `Duraklat` (Yavaş/Normal/Hızlı) ve `Dinle` düğmesi; sağ panele ise 10'un katları daha büyük yıldızlar olarak çizilen uzay haritası, animasyonlu astronot ve üzerine gelince / zıplayınca `speechSynthesis` (`tr-TR`) sesli telaffuz eklendi.
  - `src/core/catalog.ts`, `src/components/GameCoverArt.tsx` ve `GameCoverArt.test.ts`: `#40 Uzayda Sayı Zıplama` kataloğa ve kapak görseline eklendi.
- **Doğrulama.** `npm test` (41 dosya, 206 test geçti), `npm run lint` (0 uyarı, 0 hata) ve `npm run build` (PWA precache 95 girdi) geçti. Canlı tarayıcı doğrulaması beklemede.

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
