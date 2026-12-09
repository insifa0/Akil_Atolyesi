# Merak Adası görsel iyileştirme görevleri

**Durum:** Kullanıcı onayladı. Son teslim doğrulaması sürüyor.

1. [x] **Başlangıç incelemesi.** 37 oyunun mobil görünümünü ve görsel varlıklarını incele. İlk karşılaştırma ekran görüntülerini katalog, Köprü Yarışı, Ağırlıklı Arena, Dörtlü Sıra ve Işın Aynası'ndan al.
2. [x] **Arka plan ve palet.** Lagün turkuazını, sıcak kremi ve açık ahşabı temel al. Sarıyı etkileşimlerde, mercanı anlam taşıyan vurgularda kullan. Köprü Yarışı'ndaki koyu hücreleri ve turuncu kontrolleri sahneye yaklaştır. Arka planın düz renk şeridine geçtiği bölümü düzelt. Kontrastı, oyuncu ayrımını ve geçerli hamle işaretlerini doğrula.
3. [x] **Mobil yerleşim.** Ağırlıklı Arena'da işaretlenen geri düğmesi ile başlık aralığını, mod ile zorluk grupları arasındaki boşluğu ve skor kartlarının iç yerleşimini düzenle. Küçük ekran, uzun başlık, yatay görünüm ve dokunma alanlarını kontrol et.
4. [x] **Oyunlara özgü varlıklar.** 37 oyunun kapak, tahta ve parçalarını oyun bazında değerlendir. Zayıf varlıkları referanstaki kil, taş ve boyalı ahşap görünümüne yaklaştır. Gerektiğinde özgün görseller üret. Köprü Yarışı ve Ağırlıklı Arena'dan başla, Dörtlü Sıra ve Işın Aynası ile devam et, ardından kalan oyunları katalog sırasıyla işle.
5. [ ] **Animasyonlar.** Seçim, hamle, yerleşme, ipucu ve sonuç geri bildirimlerini oyun bazında iyileştir. Hızlı ardışık hamlelerde ve azaltılmış hareket ayarında oyun durumunu doğrula. Görsel durumları ekran görüntüleriyle, akıcılığı canlı oynanışla kontrol et.
6. [ ] **Dizüstü bilgisayar / Öğretmen deneyimi ve son teslim testi.** Otomatik test, lint ve üretim derlemesini (`npm run build`, tek dosya çıktısı hariç) çalıştır. 37 oyunun dizüstü bilgisayar Chrome/Edge ve Öğretmen Modu üzerinde başlangıçtan sonuca ve yeniden başlatmaya kadar oynanışını doğrula; mobil görünümü de koru. Doğrulanamayan adımları açık kaydet.

Her görevde değişikliği, test ortamını, ekran görüntüsü yollarını ve bulunan hataları proje günlüğüne işle. Hatanın bilinen nedenini, düzeltmesini ve tekrarını yakalayacak kontrolü kaydet. Sonuçları görev listesine işleyip sıradaki göreve geç.

## Uygulama durumları

- **4. görev.** 37 mobil görünüm incelendi. Köprü Yarışı, Ağırlıklı Arena, Dörtlü Sıra, Mangala, Beşli Kesişim ve Işın Aynası için yeni kapaklar hazırlandı. Diğer güncellenen tahta ve sahne malzemeleri proje günlüğünde.
- **5. görev.** Dörtlü Sıra'nın düşüş mesafesi parça ölçeğine bağlandı ve azaltılmış hareket ayarı Edge'de doğrulandı. Kalan oyunlara özgü hareket incelemeleri açık.
- **6. görev.** Otomatik testler ve masaüstü Edge dokunmatik emülasyonundaki katalog açılış kontrolleri çalıştı. Android Chrome başlatma komutu ortam ilkesi tarafından reddedildi. iPhone Safari ortamı doğrulanamadı. Hedef tarayıcılardaki tam oynanış testleri açık.
