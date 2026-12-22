# Akıl Atölyesi · İnceleme önerileri (karar bekleyenler)

2026-12-12 tarihli tam proje incelemesinden çıkan, **hata olmayan** ya da tasarım kararı gerektiren konular. Düzeltilen hatalar [PROJE_GUNLUGU.md](PROJE_GUNLUGU.md) içinde. Her maddede kısa gerekçe ve önerilen yol var. Uygulanacakları seçip işaretleyebilirsiniz.

## Öncelikli (etkisi yüksek)

1. [ ] **Tarayıcıda gerçek oynanış testi (GOREV_LISTESI 6. görev).** Otomatik testler kuralları doğruluyor, arayüzü doğrulamıyor. Geri alma ve kayıt hataları tam bu tür testte görünürdü. Öneri: 40 oyunun her birini en az bir kez sonuna kadar oynamak; özellikle bot modunda "kaybet → sonucu kapat → Geri Al" senaryosu.
2. [ ] **Arayüz için otomatik test.** Şu an React katmanında hiç test yok. Öneri: `@testing-library/react` + `jsdom` ile en azından ortak akışlar (Geri Al, Yeniden Başlat, sonuç kaydı tek sefer) için birkaç bileşen testi. Hafif bir alternatif: bu oturumda kullanılan headless Chrome (CDP) duman testini `npm run smoke` olarak projeye almak.
3. [x] **Satranç (g24) botunu Web Worker'a taşımak.** 'Zor' seviyede derinlik 3 + quiescence araması ana iş parçacığında çalışıyor; orta oyunda arayüz birkaç saniye donabilir. Üç kez tekrar beraberliği de yok. *(2026-12-22 P1 turunda `bot.worker.ts` ve `draw_repetition` ile tamamlandı.)*
4. [ ] **Ortak hook'ları tamamlamak.** Bu oturumda `useResultRecorder`, `useSafeTimeout` ve `findUndoIndex` eklendi. Kalan tekrarlar: bot sırası zamanlayıcısı (`useBotTurn`), geçmiş + geri alma (`useUndoHistory`), toast/callout/sparkle temizliği (`useAutoClear`), geri sayım (`useCountdown`), kayıt yükleme/yazma (`usePersistedGame`). g32 ve g33'teki Rush Hour BFS çözücüsü neredeyse aynı; tek bir `core` modülü olabilir.
5. [ ] **Fontları projeye gömmek (self-host).** Bu oturumda Google Fonts için service worker önbelleği eklendi; yine de **ilk** açılış çevrimdışıysa yazı tipleri gelmez. Öneri: `@fontsource/baloo-2` ve `@fontsource/nunito` paketleri (yeni bağımlılık, onayınızı bekliyor).

## Oyun kuralı / tasarım kararları

6. [x] **Öğretmen Modu "Süresiz" + solo oyunlar (g25, g27, g28).** Rahat modda süre işlemediği için solo oyun hiç bitmiyor ve sonuç kaydedilmiyor. Öneri: bu modda sol panele **"Turu Bitir"** düğmesi. *(2026-12-22 P0 turunda eklendi; P1 turunda tek sonuç rozeti hizalaması doğrulandı.)*
7. [ ] **g09 Dokuz Taş ve g18 Kenar Kaydır'da beraberlik kuralı yok.** Oyun sonsuza kadar sürebilir. Öneri: aynı konumun 3 kez tekrarı ya da belirli bir hamle sınırı (ör. 50 hamle alma yoksa) beraberlik.
8. [ ] **g05 Mangala oyun sonu.** Rakibin kuyuları çift alma ile boşaltılınca kalan taşlar şu an kuyuları boşalan oyuncuya veriliyor. Kural yorumuna bağlı; hangi Mangala kuralının hedeflendiğine karar verip test eklemek gerekiyor.
9. [ ] **g38 Çarpışan Sayılar.** Oyuncu çarpanını değiştirmeden aynı sayıyı tekrar seçebiliyor; klasik "Product Game" kuralında çarpanlardan biri mutlaka değişir. Bilerek seçildiyse (test bunu onaylıyor) öğretici metinde belirtilmeli.
10. [ ] **g35 / g36 puanı.** Kazanmak için tüm envanteri kullanmak gerekmiyor ama puan `level.inventory.length` ile hesaplanıyor ve çözücü tüm parçaların kullanılmasını şart koşuyor. Öneri: puanı kullanılan parça sayısına göre vermek ya da "tüm parçaları kullan" kuralını açıkça koymak.
11. [ ] **g17 Piramit bot değerlendirmesi.** 'Zor' seviyede `score = worstForMe` satırı yükseltme bonusunu siliyor; 'orta' bot rakibe tepe hamlesini bırakabiliyor. Bot gücü ayarlanmak istenirse bakılmalı.
12. [ ] **g39 "Buzları eritmek".** TDK sözlüğünde deyim olarak bulunmuyor (yaygın kullanım). Eğitim içeriği için TDK'da yer alan bir deyimle değiştirmeyi düşünebilirsiniz. Ayrıca #5, #8, #15, #18 görselleri hâlâ eksik.

## Performans / teknik bakım

13. [ ] **3D tahtayı talep üzerine çizmek.** `Tabletop3DView` sahne dursa bile her karede render ediyor (mobilde pil). Öneri: yalnızca etkileşim/animasyon varken çizmek ya da görünür değilken (`IntersectionObserver`) durdurmak.
14. [ ] **Tek AudioContext.** `audio.ts` ve `music.ts` ayrı bağlam açıyor; tek bağlam + iki gain düğümü yeterli.
15. [ ] **Titreşim ayrı ayar olsun.** Dokunsal geri bildirim şu an `soundEnabled` ayarına bağlı.
16. [ ] **GameFrame'de açık `board` prop'u.** Kontrol/tahta ayrımı sınıf adı sezgisi (`BOARD_CLASS_HINTS`) ve bileşen adına dayanıyor. Açık bir `board={...}` yuvası daha sağlam olur.
17. [ ] **Kayıt boyutu (g11 Go).** Her hamlede 80 durumluk geçmiş ve büyüyen `historyHashes` kaydediliyor; oyun sonunda yaklaşık 1 MB. Öneri: kayda yalnızca son durum + hamle listesi yazmak. Kota hatasında artık eski kayıt siliniyor, ancak ilerleme kaybolur.
18. [ ] **Kayıtlı durum şema/sürüm kontrolü.** `loadGameState` şekli doğrulamıyor. Bu oturumda çökme sonrası "Kataloğa Dön" ile bozuk kayıt temizleniyor; daha iyisi oyun başına küçük bir doğrulayıcı ya da sürüm numarası.
19. [ ] **CSS düzeni.** `index.css` yaklaşık 2700 satır, tek dosya ve global; bileşenlerde de çok fazla satır içi stil var. Oyuna özel stiller CSS Modules ya da oyun klasöründe ayrı dosyalara bölünebilir.
20. [ ] **iOS ana ekran ikonu.** Manifest yalnızca SVG ikon içeriyor; iOS için 180×180 PNG `apple-touch-icon` ve maskable PNG ikon önerilir (görsel üretimi gerekiyor).
21. [x] **Kullanılmayan görseller — 2026-12-13 dosya düzeninde silindi (git geçmişinde duruyor).** `src/assets/merak-adasi-genis.jpg` (405 KB), `src/assets/covers/g01_kopru_yarisi.jpg`, `g03_arena_itisi.jpg`, `g05_mangala.jpg`, `g06_besli_kesisim.jpg`, `src/assets/covers/merak-kopru-yarisi.webp`, ayrıca WebP'ye geçildiği için artık kullanılmayan `src/assets/kasif-kiz.png` ve `kasif-erkek.png` (toplam ~1,5 MB). Derlemeye girmiyorlar, yalnızca depoda yer kaplıyorlar.
22. [ ] **Testleri derinleştirmek.** Birçok oyunda bitiş koşulu test edilmemiş (g04, g10 kazanma/beraberlik, g14 oyun sonu puanı, g17 "hamlesi olmayan kaybeder"). g11 için superko, g24 için Kiwipete konumundan derinlik 3–4 perft testi.
23. [x] **g40 Uzayda Sayı Zıplama.** Bu oturumda başka bir ajan tarafından eklenmekteydi, bu yüzden değiştirilmedi. `handleUndo` içinde de `recordedRef` sıfırlanıyor; diğer oyunlardaki gibi `useResultRecorder`'a geçirilmesi önerilir. *(2026-12-22 P0 turunda `useResultRecorder` ve `useSafeTimeout` geçişi tamamlandı.)*
