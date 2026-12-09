# Akıl Atölyesi oyun geliştirme ve teslim yönergesi

## Çalışma günlüğü ve sohbet devri

- Yeni bir sohbette işe başlamadan önce `PROJE_GUNLUGU.md` dosyasındaki **Güncel durum** bölümünü ve son kaydı oku. Daha eski kayıtları yalnızca mevcut görev için gerektiğinde ara. Güncel kodu ve dosyaları gerektiğinde doğrudan kontrol et.
- Her çalışma sonunda proje dosyalarındaki değişiklikleri, alınan kararları, karşılaşılan hataları ve doğrulama sonuçlarını kısa bir kayıtla günlüğe ekle. Hatalar için belirtiyi, biliniyorsa nedeni, uygulanan çözümü veya açık durumu belirt. Başarısız denemeyi tekrarlamamak için gereken ayrıntıyı kaydet.
- **Güncel durum** bölümünü yeni sohbetin devam edebileceği şekilde güncelle. Tamamlanan işleri, açık kalan konuları ve varsa sıradaki somut adımı yaz. Testleri geçti, başarısız oldu veya çalıştırılmadı olarak belirt.
- En yeni kaydı geçmişin üstüne ekle. Ham terminal çıktısı yerine ilgili komutu, kısa hata mesajını ve sonucu kaydet. Gizli bilgileri günlüğe ekleme.

## Kapsam

- Bu yönerge yeni yazılan ve kodu değiştirilen oyunlara uygulanır. Ortak kod değiştiğinde, değişiklikten etkilenen oyunları belirle ve teslim testlerine dahil et.
- Her oyunda dizüstü bilgisayar (laptop) ile mobil web oynanabilirliğini ve 3A stüdyo düzeyinde işçiliği hedefle. Animasyon ve görsel varlık (asset) kalitesi başlıca işçilik ölçütleridir.
- Tek dosya (`singlefile`) çıktısı öncelikli hedef değildir; standart Vite web/PWA derlemesi (`npm run build`) esas alınır.

## Dizüstü bilgisayar (laptop) ve mobil web

- **Dizüstü bilgisayar (birincil kullanım):** Chrome ve Edge üzerinde 1280×720, 1366×768 ve ölçeklenmiş 1080p dizüstü ekranlarında kataloğu (3–4 sütun) ve oyun tahtalarını tek ekranda dikey taşma/kaydırma olmadan göster. Geniş ekranda (`>= 960px`) kontrol/skor çubuklarını sol sütunda (`270–310px`), tahtayı sağ sütunda (`max-width: 580px`, `calc(100dvh - 145px)`) ortalı tut. SVG tahta kapsayıcısında (`.oak-frame`) asla `width: fit-content` ile `svg { width: auto }` birleşimi kullanma (0×0 px çökmesine yol açar); daima somut genişlik ve `svg { width: 100%; height: auto; }` kullan. Tam ekran (`F`), geri alma (`Ctrl+Z`) ve odak halkası (`:focus-visible`) desteğini koru. Öğretmen Modu'nda öğreticinin otomatik açılmamasını, takım/öğrenci adlarını, büyük yazıyı, süresiz/rahat modu ve yavaşlatılmış bot hamle süresini (`850 ms` / Öğretmen Modu `1100 ms`) bozma.
- **Mobil web:** Android Chrome ve iPhone Safari'de de okunaklılık ve dokunmatik erişilebilirliği koru.
- Temel işlemler hem fare/kalem ile tıklayarak hem de dokunarak yapılabilmeli. Sürükleme kullanan oyunlarda bırakma hedefinin anlaşılır olmasına ve sayfanın hamle sırasında istemeden kaymamasına dikkat et.
- Açılış süresini ve animasyon akıcılığını kontrol et. Gerekirse görselleri, efektleri ve yükleme sırasını optimize et. Ekran boyutu veya yönü değiştiğinde yerleşimi ve oyun durumunu kontrol et.

## Sanat yönetimi ve animasyon

- Küçük çocuklara hitap eden, dikkat çekici ve kolay anlaşılır sahneler tasarla. Renk paletini oyunun temasına ve okunabilirliğine göre seç. Seçili parça, geçerli hedef ve sonuç gibi önemli durumları renk yanında şekil, simge veya hareketle de anlat.
- Oyun alanını, parçaları, arka planı, arayüzü ve efektleri oyun ekranında birlikte incele. Renk, ışık, perspektif, ölçek, malzeme ve detay yoğunluğu birbiriyle uyumlu olsun. Oynanışı belirleyen parçalar ilk bakışta ayırt edilebilsin.
- İhtiyaç duyulduğunda özgün görsel varlık üret. Birden fazla görsel yön oyunun karakterini belirgin biçimde değiştirecekse, seçenekleri kısa gerekçeleriyle kullanıcıya sun ve görüşünü al.
- Seçim, hamle, yerleşme ve sonuç animasyonları oyunun durumunu anlaşılır kılsın. Zamanlamayı dokunmaya hızlı yanıt verecek şekilde ayarla ve art arda yapılan hamlelerde animasyonların oyun durumuyla uyumunu kontrol et.

## Teslim öncesi test

- Her tarayıcı test aşamasında kapsamı temsil eden birkaç ekran görüntüsü al, dosyaları açıp incele. Görsel değişikliklerde aynı sahnenin önce ve sonra görüntülerini aynı ekran boyutunda karşılaştır. Son kontrolde kapsamdaki her oyundan en az bir mobil oynanış görüntüsü kaydet.
- Açılış, hamle sonrası, ipucu ve sonuç gibi etkilenen durumları örnekle. Renk uyumunu, okunabilirliği, boşlukları, hizalamayı ve taşmayı kontrol et. Bir sorun bulursan düzelt, ilgili senaryoyu yeniden çalıştır ve yeni görüntüyü incele.
- Görüntüleri `test-artifacts/screenshots/` altında görev ve oyun adıyla kaydet. Günlüğe konumu, ekran boyutunu, tarayıcıyı, gerçek cihaz veya emülasyon bilgisini ve bulguları yaz.

1. Proje klasöründe `npm test`, `npm run lint` ve `npm run build` komutlarını çalıştır.
2. Kapsamdaki her oyunu üretim derlemesinden aç ve masaüstü tarayıcıda (Chrome/Edge, tam ekran ve standart pencere) başlangıçtan sonuca kadar oyna. Mobil hedeflerde (Android Chrome / iPhone Safari) temel düzeni de kontrol et. Temel hamleleri, Öğretmen Modu kontrollerini, sonuç ekranını, yeniden başlatmayı ve varsa etkilenen oyun modlarını dene.
3. Oynanış sırasında okunabilirliği, dokunmatik geri bildirimi, animasyon akıcılığını ve varlıkların sahne içindeki uyumunu kontrol et.
4. Gerçek cihaz erişimi varsa cihazda test et. Emülasyon kullanıldığında ortamı kaydet. Android Chrome veya iPhone Safari doğrulanamadıysa ilgili testi beklemede olarak bildir.
5. Oynanışı engelleyen sorunları düzelt ve etkilenen senaryoları yeniden çalıştır. Teslim özetinde test edilen oyunları, tarayıcıları, cihaz veya emülasyon bilgisini, komut sonuçlarını ve varsa bekleyen kontrolleri belirt.

## Onaylı görev listesiyle çalışma

- Uzun işlerde yaklaşık 15 dakikada bir bağlam durumunu gözden geçir. Bağlam sınırına yaklaşıldığında son tamamlanan adımı, bekleyen testleri ve devam edilecek komutu proje günlüğüne yaz.

- Kullanıcıya onaya sunulan bir görev listesi varsa uygulamadan önce onayı bekle. Onaydan sonra görevleri sırayla uygula. Her görevde test et, bulguları düzelt, yeniden doğrula ve sonucu günlüğe yaz. Görev durumunu güncelle ve liste bitene kadar devam et.
