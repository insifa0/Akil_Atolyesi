# Çarpışan Sayılar (`g38_carpisan_sayilar`) — Görsel Varlık (Asset) Listesi ve AI Promptları

Bu dosya, **Çarpışan Sayılar** oyununun paylaştığınız referans görseldeki **canlı 2D çizgi-oyun / spor-arkade** stiline (temiz konturlu, parlak gölgeli, keskin 2D illüstrasyon — kesinlikle kil/çamur görünümü olmadan) yükseltilmesi için gereken tüm görselleri ve promptları içerir.

Ürettiğiniz görselleri `../gorseller/g38_carpisan_sayilar/` (depo dışındaki ham görsel klasörü) klasörüne bırakmanız yeterlidir; şeffaflaştırma, WebP optimizasyonu ve oyunun sol/sağ panellerine bağlama işlemini ben yapacağım.

---

## Genel Sanat Yönü Kuralları
- **Stil:** Temiz konturlu, parlak cel-shading / 2D dijital oyun illüstrasyonu (crisp 2D cartoon vector game art, clean dark outlines, vibrant saturated colors, glossy highlights). **Kil, hamur veya 3D çamur dokusu yok (`no clay, no polymer clay, no 3D mud`).**
- **Yazı / Arayüz:** Üretilen görsellerde **metin, sayı veya arayüz düğmesi olmasın** (`no text, no numbers, no UI`).
- **Kesim Arka Planı:** Karakter ve top sprite'larında kenardan temiz şeffaf kesim yapabilmem için düz tek renk (solid flat) arka plan kullanıldı.

---

## 1. Bölünmüş Stadyum Arka Planı (`arkaplan.webp`)
- **Kullanım Yeri:** Oyun içi tam ekran masaüstü/tablet arka planı (`GameFrame` `backdropUrl`).
- **Oran / Boyut:** `16:9` yatay (ör. `1920×1080`).
- **Klasör Hedefi:** `src/games/g38_carpisan_sayilar/assets/arkaplan.webp`

### Prompt
```text
Wide 16:9 crisp 2D cartoon vector game background of a vibrant split outdoor sports stadium under a bright sunny blue sky with soft white clouds and festive confetti. Left half: an orange hardwood/outdoor basketball court with crisp white court lines and a basketball hoop with net on the far left edge, stadium floodlight towers, and cheerful blurred stadium stands with colorful pennants. Right half: a lush bright-green soccer pitch with crisp white field lines and a white soccer goal net on the far right edge, stadium floodlight towers, and cheering stands. Keep the middle area open and gently lighter so the game UI and board stand out cleanly. Crisp 2D mobile game illustration style, clean outlines, bright joyful colors, no clay, no 3D mud, zero text, no numbers, no characters in the center, no UI.
```

---

## 2. 1. Oyuncu Karakter Avatarı — Basketbolcu (`oyuncu1-basketbol.webp`)
- **Kullanım Yeri:** Sol paneldeki **1. Oyuncu** turuncu skor kartı portresi.
- **Oran / Boyut:** `1:1` kare (ör. `1024×1024`).
- **Klasör Hedefi:** `src/games/g38_carpisan_sayilar/assets/oyuncu1-basketbol.webp`

### Prompt
```text
Cute cheerful 2D cartoon vector game character portrait of a young kid basketball player, waist-up / full upper body facing slightly toward center, wearing a bright orange #1-style sleeveless basketball jersey and orange headband, smiling confidently while holding an orange basketball under one arm. Crisp clean dark outlines, vibrant cel-shaded 2D mobile game art style, glossy highlights, no clay, no 3D render. Isolated on a completely solid flat uniform bright magenta-pink (#FF4FD8) background with no cast shadow, no text, no numbers on the jersey, no extra props.
```

---

## 3. 2. Oyuncu Karakter Avatarı — Futbolcu (`oyuncu2-futbol.webp`)
- **Kullanım Yeri:** Sol paneldeki **2. Oyuncu** mavi skor kartı portresi.
- **Oran / Boyut:** `1:1` kare (ör. `1024×1024`).
- **Klasör Hedefi:** `src/games/g38_carpisan_sayilar/assets/oyuncu2-futbol.webp`

### Prompt
```text
Cute cheerful 2D cartoon vector game character portrait of a young kid soccer player, upper body dynamic pose facing slightly toward center, wearing a bright royal-blue soccer jersey and matching shorts, smiling energetically with a classic black-and-white soccer ball beside them. Crisp clean dark outlines, vibrant cel-shaded 2D mobile game art style, glossy highlights, no clay, no 3D render. Isolated on a completely solid flat uniform bright magenta-pink (#FF4FD8) background with no cast shadow, no grass, no text, no numbers on the jersey.
```

---

## 4. Basketbol Topu Taşı (`basketbol-topu.webp`)
- **Kullanım Yeri:** `10×10` tahtadaki 1. Oyuncu taşları, skor rozeti ve çarpan seçici ikonu.
- **Oran / Boyut:** `1:1` kare (ör. `512×512` veya `1024×1024`).
- **Klasör Hedefi:** `src/games/g38_carpisan_sayilar/assets/basketbol-topu.webp`

### Prompt
```text
Single centered 2D cartoon vector game icon of a vibrant glossy orange basketball. Clean dark brown outer outline, crisp curved dark brown seam lines, bright glossy specular highlight on top-left, subtle warm shading on bottom-right. Flat 2D illustrated mobile game asset style, no clay, no 3D texture. Isolated on a completely solid flat pure white (#FFFFFF) background with no shadow, no glow, no text.
```

---

## 5. Futbol Topu Taşı (`futbol-topu.webp`)
- **Kullanım Yeri:** `10×10` tahtadaki 2. Oyuncu taşları, skor rozeti ve çarpan seçici ikonu.
- **Oran / Boyut:** `1:1` kare (ör. `512×512` veya `1024×1024`).
- **Klasör Hedefi:** `src/games/g38_carpisan_sayilar/assets/futbol-topu.webp`

### Prompt
```text
Single centered 2D cartoon vector game icon of a classic glossy white and deep navy-black pentagon soccer ball. Clean dark navy outer outline, crisp geometric panel lines, bright glossy highlight on top-left, subtle cool blue-grey shading on bottom-right. Flat 2D illustrated mobile game asset style, no clay, no 3D texture. Isolated on a completely solid flat uniform bright magenta-pink (#FF4FD8) background with no shadow, no glow, no text.
```

---

## 6. Oyun Kapak Görseli (`merak-carpisan-sayilar.webp`)
- **Kullanım Yeri:** Ana sayfa ve oyun kataloğu kartı (`GameCoverArt.tsx`).
- **Oran / Boyut:** `16:9` veya `3:2` yatay (ör. `1280×720`).
- **Klasör Hedefi:** `src/assets/covers/g38_carpisan_sayilar.webp`

### Prompt
```text
16:9 crisp 2D cartoon vector game cover illustration matching a split sunny sports stadium (orange basketball court on the left, green soccer pitch on the right, stadium lights and cheering stands under blue sky). In the center sits a warm wooden framed cream tile game grid board where four glowing orange cartoon basketballs form a winning row of four with golden sparkles, facing off against classic blue-trimmed cartoon soccer balls. Vibrant 2D mobile game art style, clean outlines, glossy highlights, no clay, no 3D mud, completely text-free, no letters, no numbers, no UI.
```

---

## Özet Kontrol Listesi
Ürettiğiniz dosyaları `../gorseller/g38_carpisan_sayilar/` (depo dışındaki ham görsel klasörü) klasörüne şu isimlerle bırakabilirsiniz:
1. `arkaplan.jpeg` (veya `.png`)
2. `oyuncu1-basketbol.jpeg` (veya `.png`)
3. `oyuncu2-futbol.jpeg` (veya `.png`)
4. `basketbol-topu.jpeg` (veya `.png`)
5. `futbol-topu.jpeg` (veya `.png`)
6. `kapak.jpeg` (veya `.png`)
