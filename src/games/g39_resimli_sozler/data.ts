export type SozTuru = 'atasozu' | 'deyim'

export interface ResimliSozItem {
  id: number
  type: SozTuru
  text: string
  meaning: string
  sceneTr: string
  sceneEn: string
  imagePath?: string
}

export const RESIMLI_SOZLER_DATA: readonly ResimliSozItem[] = [
  // === ATASÖZLERİ (1 - 25; ayrıca #39 da TDK'ya göre atasözüdür) ===
  {
    id: 1,
    type: 'atasozu',
    text: 'Damlaya damlaya göl olur',
    imagePath: 'sozler/01.jpg',
    meaning: 'Küçük birikimler zamanla bir araya gelerek büyük bir varlık oluşturur.',
    sceneTr: 'Ahşap bir musluktan düşen tek bir su damlasının altında dalgalar yayarak büyüyen turkuaz gölet ve içinde minik ahşap sandal.',
    sceneEn:
      'a rustic wooden faucet dripping one crystal-clear blue water droplet into a growing shimmering turquoise lake in a hollowed clay basin, with gentle ripples, tiny reeds, and a miniature wooden rowboat floating on it',
  },
  {
    id: 2,
    type: 'atasozu',
    text: 'Ayağını yorganına göre uzat',
    imagePath: 'sozler/02.jpg',
    meaning: 'Harcamalarını gelirine ve imkânlarına göre ayarlamalısın.',
    sceneTr: 'Çizgili pijamalı sevimli kil karakter, ahşap yatakta kısa mercan yorganı çenesine çekerken çıplak ayak parmaklarının dışarıda kalması.',
    sceneEn:
      'a cute clay character in striped pajamas lying on a carved wooden bed, pulling a too-short coral patchwork quilt up to their chin while both bare feet stick straight out past the bottom edge of the blanket',
  },
  {
    id: 3,
    type: 'atasozu',
    text: 'Sakla samanı gelir zamanı',
    imagePath: 'sozler/03.jpg',
    meaning: 'Şimdi önemsiz görünen şeyler bile günü geldiğinde işe yarar.',
    sceneTr: 'Tulumlu kil çiftçi, karlı rüzgârlı havada ağzına kadar altın sarısı saman balyalarıyla dolu ahşap ambarın kapısını özenle kilitlerken.',
    sceneEn:
      'a clay farmer in denim overalls locking the wooden door of a cozy barn stacked full of neat golden clay hay bales while chilly winter snow flurries blow gently outside',
  },
  {
    id: 4,
    type: 'atasozu',
    text: 'Bir elin nesi var iki elin sesi var',
    imagePath: 'sozler/04.jpg',
    meaning: 'Başarıya ulaşmak için birlik ve dayanışma içinde çalışmak gerekir.',
    sceneTr: 'İki renkli kil arkadaşın omuz omuza verip el ele tutuşarak tek kişinin kaldıramayacağı dev boyalı ahşap sandığı neşeyle kaldırması.',
    sceneEn:
      'two colorful clay friends standing side-by-side working together cheerfully to lift a massive heavy painted wooden chest that neither could lift alone',
  },
  {
    id: 5,
    type: 'atasozu',
    text: 'Ağaç yaşken eğilir',
    meaning: 'İnsanlara temel alışkanlıklar ve eğitim küçük yaşta kolayca kazandırılır.',
    sceneTr: 'Solda ellerle kolayca U şeklinde bükülen ince esnek yeşil fidan; sağda ise bir karakterin tüm gücüyle itmesine rağmen hiç bükülmeyen kalın yaşlı ağaç gövdesi.',
    sceneEn:
      'on the left, a small flexible bright-green sapling being gently bent into a smooth U-curve by a clay gardener’s hands; on the right, a thick gnarled rigid old brown tree trunk that refuses to budge even as another clay character braces both feet and pushes hard against it',
  },
  {
    id: 6,
    type: 'atasozu',
    text: 'Gülme komşuna gelir başına',
    imagePath: 'sozler/06.jpg',
    meaning: 'Başkalarının başına gelen kötü durumlarla alay etmemelisin; aynı şey senin de başına gelebilir.',
    sceneTr: 'Solda muz kabuğuna basıp yere düşen komşusuna parmağıyla gösterip kahkaha atan figür; tam kendi kalkık topuğunun altında başka bir sarı muz kabuğu dururken.',
    sceneEn:
      'on the left a clay neighbor sitting bewildered on the ground next to a yellow banana peel, while on the right another clay character points and laughs heartily with eyes closed—completely unaware of a second yellow banana peel lying directly beneath their own raised heel',
  },
  {
    id: 7,
    type: 'atasozu',
    text: 'İşleyen demir ışıldar',
    imagePath: 'sozler/07.jpg',
    meaning: 'Çalışan ve üreten kimse veya kullanılan araç canlı, parlak ve dinç kalır.',
    sceneTr: 'Ahşap tezgâhta solda dönüp altın gibi parlayan pırıl pırıl gümüş dişli ve çekiç; sağda ise hiç kullanılmadığı için pas ve örümcek ağı tutmuş mat dişli.',
    sceneEn:
      'on a wooden workbench, a polished silver iron gear and tiny hammer sparkling cleanly on the left, contrasted beside a dull rusty unused iron gear covered in orange rust and cobwebs on the right',
  },
  {
    id: 8,
    type: 'atasozu',
    text: 'Bakarsan bağ bakmazsan dağ olur',
    meaning: 'İlgi ve emek gösterilen iş gelişir, ihmal edilen iş ise bozulur.',
    sceneTr: 'Tam ortadan ikiye bölünmüş sahne: solda sulanan yemyeşil çardaklı mor üzüm bağı, sağda ise çatlamış kurak toprak ve çıplak kayalık tepe.',
    sceneEn:
      'a diorama split cleanly down the center: the left half has a neat wooden trellis overflowing with lush green vine leaves, ripe purple grape clusters, and a tiny water stream; the right half is cracked dry sun-baked earth with jagged rocks and a dead leafless twig',
  },
  {
    id: 9,
    type: 'atasozu',
    text: 'Ne ekersen onu biçersin',
    imagePath: 'sozler/09.jpg',
    meaning: 'Nasıl davranır ve nasıl çalışırsan karşılığında onun sonucunu alırsın.',
    sceneTr: 'Solda paketinden altın ayçiçeği tohumlarını toprağa eken çiftçi, sağda ise aynı sıradan fışkırmış dev parlak ayçiçeklerini sepete toplayan çiftçi.',
    sceneEn:
      'on the left a clay farmer in a straw hat kneeling to drop golden sunflower seeds from a seed packet into neat soil rows, and on the right the same rows bursting with tall bright yellow blooming sunflowers being harvested into a wicker basket',
  },
  {
    id: 10,
    type: 'atasozu',
    text: 'Sabır acıdır meyvesi tatlıdır',
    imagePath: 'sozler/10.jpg',
    meaning: 'Zorluklara katlanmak başta güç olsa da sonunda güzel bir kazanç getirir.',
    sceneTr: 'Kumu dolmak üzere olan ahşap kum saatinin yanında sakince bekleyen figürün başının üzerinde ballı altın sarısı olgun armutlarla dolu dallar.',
    sceneEn:
      'a patient clay character sitting calmly beside a tall wooden hourglass whose sand is nearly empty, holding a tiny sour green leaf while right above them a lush branch glows with sweet golden ripe pears and a full harvest basket',
  },
  {
    id: 11,
    type: 'atasozu',
    text: 'Üzüm üzüme baka baka kararır',
    imagePath: 'sozler/11.jpg',
    meaning: 'Bir arada yaşayan insanlar zamanla birbirlerinin huy ve davranışlarını alır.',
    sceneTr: 'Üzerinde sevimli küçük gözler bulunan iki üzüm salkımı birbirine bakarken: sağdaki mor salkıma bakan soldaki yeşil üzüm tanelerinin yarı yarıya mora dönmesi.',
    sceneEn:
      'two clay grape clusters with cute expressive little eyes looking sideways at each other on a wooden vine: the deep purple cluster on the right gazes at the green cluster on the left, whose green grapes nearest the purple cluster are visibly turning purple',
  },
  {
    id: 12,
    type: 'atasozu',
    text: 'Tatlı dil yılanı deliğinden çıkarır',
    imagePath: 'sozler/12.jpg',
    meaning: 'Güler yüz ve yumuşak söz en sert, en huysuz kişileri bile yumuşatır.',
    sceneTr: 'Ağaç kovuğunun önünde diz çöküp tatlı tatlı gülümseyerek konuşan figür ve ağzından çıkan bal sarısı kalp baloncuklarına kapılıp kovuktan neşeyle başını uzatan şirin yılan.',
    sceneEn:
      'a warm smiling clay character kneeling peacefully beside a dark tree-root burrow speaking gently with tiny sculpted golden heart and music-note bubbles floating in the air, luring a cute green clay snake to happily slither halfway out with a friendly smile',
  },
  {
    id: 13,
    type: 'atasozu',
    text: 'Komşu komşunun külüne muhtaçtır',
    imagePath: 'sozler/13.jpg',
    meaning: 'İnsanlar en küçük ihtiyaçlarında bile yakın çevresinin yardımına gereksinim duyar.',
    sceneTr: 'Ahşap çitin iki yanındaki şirin kil evlerden biri soğuk sönmüş ocağını gösterirken komşusunun çitin üzerinden ona sıcak köz dolu seramik kâse uzatması.',
    sceneEn:
      'two cozy clay cottages separated by a low wooden picket fence: one neighbor reaches warmly across the fence handing a small ceramic bowl of glowing orange hearth embers and ash to a grateful neighbor whose own hearth pot is cold and empty',
  },
  {
    id: 14,
    type: 'atasozu',
    text: 'Keskin sirke küpüne zarar',
    imagePath: 'sozler/14.jpg',
    meaning: 'Öfkeli ve sert davranan kişi en çok kendisine zarar verir.',
    sceneTr: 'Kaşları çatık öfkeli yüzlü toprak sirke küpünün içinde şiddetle köpüren sıvının kendi kil duvarlarını çatlatıp sızması.',
    sceneEn:
      'an angry scowling terracotta clay vinegar jug filled with violently bubbling sour foam, the internal pressure visibly cracking and splitting open its own clay walls with droplets seeping through',
  },
  {
    id: 15,
    type: 'atasozu',
    text: 'Acele işe şeytan karışır',
    meaning: 'Düşünmeden, telaşla yapılan işler yanlışlıklarla ve aksiliklerle sonuçlanır.',
    sceneTr: 'Çözülmüş ayakkabı bağcıklarına takılıp kolları havada telaşla düşen figürün ahşap blok kulesini devirip kırmızı boya kovasını her yere dökmesi.',
    sceneEn:
      'a frantic clay character sprinting wildly with untied shoelaces, tripping forward with panicked wide eyes while knocking over a stack of wooden blocks and spilling a bright red paint bucket everywhere',
  },
  {
    id: 16,
    type: 'atasozu',
    text: 'Lafla peynir gemisi yürümez',
    imagePath: 'sozler/16.jpg',
    meaning: 'Sadece konuşarak iş yapılmaz; emek ve somut çaba gerekir.',
    sceneTr: 'Sarı delikli peynir dilimleri yüklü minik ahşap yelkenli durgun suda kımıldamadan dururken yanaklarını şişirip var gücüyle yelkenine üfleyen kil denizci.',
    sceneEn:
      'a tiny wooden sailboat stacked high with yellow Swiss cheese wedges sitting completely motionless on flat calm water while a clay sailor puffs huge rosy cheeks blowing swirling air puffs at its slack sail',
  },
  {
    id: 17,
    type: 'atasozu',
    text: 'Yuvarlanan taş yosun tutmaz',
    imagePath: 'sozler/17.jpg',
    meaning: 'Sürekli yer veya iş değiştiren kimse bir yerde kökleşip birikim yapamaz.',
    sceneTr: 'Solda eğimli ahşap yamaçtan toz çıkararak hızla yuvarlanan pürüzsüz gri taş; sağda ise hiç kıpırdamadan durduğu için üzeri yemyeşil yosun ve minik mantarlarla kaplanmış taş.',
    sceneEn:
      'on the left a smooth bare grey clay stone rolling fast down a tilted wooden slope with tiny dust pebbles trailing behind; on the right an identical stone resting completely still, thickly blanketed in lush velvety green moss and tiny mushrooms',
  },
  {
    id: 18,
    type: 'atasozu',
    text: 'Akıl akıldan üstündür',
    meaning: 'Başkalarının fikirlerine danışmak daha iyi çözümler bulmamızı sağlar.',
    sceneTr: 'Yuvarlak ahşap masada bulmaca çözen iki figür; birinin üzerinde küçük sönükçe ampul, büyüteçle doğru parçayı gösteren diğerinin üzerinde ise çok daha büyük ve parlak altın ampul.',
    sceneEn:
      'two clay thinkers at a round wooden table solving a wooden puzzle: above the first floats a small dim lightbulb, while above the second—who holds a magnifying glass pointing to the winning piece—glows a much larger, taller, bright golden lightbulb',
  },
  {
    id: 19,
    type: 'atasozu',
    text: 'Güneş girmeyen eve doktor girer',
    imagePath: 'sozler/19.jpg',
    meaning: 'Güneş ışığı almayan, havasız ortamlarda yaşayanlar kolay hastalanır.',
    sceneTr: 'Solda pencereleri sonuna kadar açık çiçekli güneşli ev; sağda panjurları çivili karanlık ev ve kapısını çalan beyaz önlüklü, boynunda stetoskoplu, kızılhaçlı çanta taşıyan kil doktor.',
    sceneEn:
      'split scene on the wooden base: on the left a cheerful sunlit cottage with wide-open windows and blooming flower boxes; on the right a gloomy dark house with tightly shut wooden shutters where a clay doctor wearing a crisp white lab coat, a stethoscope around the neck, and carrying a white medical bag with a red cross knocks on the front door',
  },
  {
    id: 20,
    type: 'atasozu',
    text: 'Büyük lokma ye büyük söz söyleme',
    imagePath: 'sozler/20.jpg',
    meaning: 'Gelecekte başına gelebilecek durumlar hakkında kesin ve kibirli konuşmamalısın.',
    sceneTr: 'İki eliyle dev katlı sandviçten kocaman bir ısırık alan neşeli kil karakter, aynı anda diğer elinin işaret parmağıyla dudağına "sus" işareti yaparken.',
    sceneEn:
      'a clay character joyfully taking a massive bite out of a comically giant layered sandwich while holding one finger vertically to shush their lips beside a closed wooden megaphone resting unused on the ground',
  },
  {
    id: 21,
    type: 'atasozu',
    text: 'Mum dibine ışık vermez',
    imagePath: 'sozler/21.jpg',
    meaning: 'İnsan bazen başkalarına çok faydalı olduğu konularda kendi yakınlarına yetişemez.',
    sceneTr: 'Parlak aleviyle kaidenin dışını altın sarısıyla aydınlatan uzun krem mum ve tam kendi pirinç şamdanının dibinde oluşan koyu karanlık daire gölge.',
    sceneEn:
      'a tall cream wax candle in a brass holder glowing brightly to illuminate the outer edge of the wooden base in warm golden light, while directly around its own bottom base lies a sharp pitch-dark circular shadow',
  },
  {
    id: 22,
    type: 'atasozu',
    text: 'Dağ dağa kavuşmaz insan insana kavuşur',
    imagePath: 'sozler/22.jpg',
    meaning: 'İnsanlar ne kadar uzaklaşsa da günün birinde mutlaka yeniden karşılaşır.',
    sceneTr: 'Kaidenin iki uzak ucunda birbirinden ayrı duran iki yüksek dağ, ortadaki ahşap kemer köprü üzerinde ise karşılaşıp sımsıkı sarılan iki sırt çantalı kil yolcu.',
    sceneEn:
      'two tall rocky clay mountains standing far apart on opposite edges of the wooden base, while down in the valley between them two tiny clay travelers with backpacks meet on an arched wooden footbridge and hug warmly',
  },
  {
    id: 23,
    type: 'atasozu',
    text: 'Her horoz kendi çöplüğünde öter',
    imagePath: 'sozler/23.jpg',
    meaning: 'Herkes kendi çevresinde ve bildiği ortamda daha güçlü ve etkilidir.',
    sceneTr: 'Kendi küçük ahşap kümesinin çatısına çıkmış, göğsünü kabartıp gagasını açarak gün doğarken gururla öten kırmızı ibikli renkli kil horoz.',
    sceneEn:
      'a proud colorful clay rooster with a bright red comb perched triumphantly atop its own small wooden barnyard coop roof, chest puffed out and beak wide open crowing boldly at sunrise',
  },
  {
    id: 24,
    type: 'atasozu',
    text: 'Ateş düştüğü yeri yakar',
    imagePath: 'sozler/24.jpg',
    meaning: 'Bir acıyı veya sıkıntıyı en derinden yalnızca o olayı yaşayanlar hisseder.',
    sceneTr: 'Soğuk krem karo taş zemin üzerinde yalnızca tam ortada yanan tek bir kor parçasının kendi altındaki karoyu kömürleştirip yakması, diğer tüm karoların tertemiz kalması.',
    sceneEn:
      'a neat floor of cool cream ceramic tiles where a single glowing red-orange coal ember rests in the exact center, scorching a deep charred black ring directly beneath itself while all surrounding tiles stay cool and spotless',
  },
  {
    id: 25,
    type: 'atasozu',
    text: 'Emek olmadan yemek olmaz',
    imagePath: 'sozler/25.jpg',
    meaning: 'Çalışıp çaba harcamadan güzel bir sonuca ve kazanca ulaşılamaz.',
    sceneTr: 'Uzun beyaz aşçı şapkalı, unlu önlüklü kil fırıncının kollarını sıvayıp merdane ile hamur yoğurması ve hemen yanında buharı tüten taze kızarmış ekmek somunu.',
    sceneEn:
      'a hardworking clay baker wearing a tall white chef hat, flour-dusted apron, and rolled sleeves kneading dough with a wooden rolling pin on a table beside a warm golden crusty loaf of freshly baked bread',
  },

  // === DEYİMLER (26 - 50; #39 hariç) ===
  {
    id: 26,
    type: 'deyim',
    text: 'Ağzı kulaklarına varmak',
    imagePath: 'sozler/26.jpg',
    meaning: 'Çok sevinmek, yüzünden mutluluk taşmak.',
    sceneTr: 'Yanakları pembeleşmiş aşırı sevinçli kil karakterin kocaman gülümsemesinin uçlarının gerçekten iki kulağına kadar uzanması.',
    sceneEn:
      'a close-up clay character bust with sparkling happy eyes and rosy cheeks wearing an absurdly huge curved cheerful smile whose corners stretch all the way up to touch both ears',
  },
  {
    id: 27,
    type: 'deyim',
    text: 'Gözden düşmek',
    imagePath: 'sozler/27.jpg',
    meaning: 'Daha önce gördüğü ilgi ve değeri davranışları yüzünden kaybetmek.',
    sceneTr: 'Üstteki dev oyma göz şeklindeki ahşap rafın alt göz kapağı kenarından ayağı kayıp havada aşağıya doğru düşen şaşkın küçük altın yıldız.',
    sceneEn:
      'a giant sculpted wooden shelf at the top shaped unmistakably like a wide-open human eye with carved eyelids and iris, while a tiny panicked golden clay star figure slips off the lower eyelid edge and tumbles down through mid-air',
  },
  {
    id: 28,
    type: 'deyim',
    text: 'Kulak misafiri olmak',
    imagePath: 'sozler/28.jpg',
    meaning: 'Yanında konuşulanlara doğrudan katılmadan, istemeden ya da gizlice kulak vermek.',
    sceneTr: 'Ortada taburede fısıldaşarak sohbet eden iki figür ve ince ahşap paravanın arkasından dev gibi büyümüş tek kulağını uzatıp gizlice dinleyen meraklı figür.',
    sceneEn:
      'two clay characters sitting on wooden stools chatting quietly in the center while behind a thin wooden folding screen a sneaky eavesdropper leans sideways with one comically oversized cupped ear tilted right up to the edge',
  },
  {
    id: 29,
    type: 'deyim',
    text: 'Burnu havada olmak',
    imagePath: 'sozler/29.jpg',
    meaning: 'Kendini başkalarından üstün görmek, kibirli davranmak.',
    sceneTr: 'Silindir şapkalı ve papyonlu kibirli figürün burnunu 90 derece gökyüzüne dikip gözleri kapalı yürürken yerdeki ahşap bloğa takılmak üzere olması.',
    sceneEn:
      'a pompous clay character wearing a tiny bow tie and top hat walking arrogantly with their nose pointed straight up at a 90-degree angle toward the sky, eyes closed, about to trip blindly over a small wooden block on the ground',
  },
  {
    id: 30,
    type: 'deyim',
    text: 'Etekleri zil çalmak',
    imagePath: 'sozler/30.jpg',
    meaning: 'Çok heyecanlanmak ve sevinçten içi içine sığmamak.',
    sceneTr: 'Sevinçten havaya zıplayıp kollarını iki yana açmış kil karakterin dönen turkuaz eteğinin ucuna dikili parlak altın zillerin çınlayarak sallanması.',
    sceneEn:
      'an overjoyed clay character leaping high off the wooden base with arms flung wide in excitement, wearing a swirling turquoise skirt lined with shiny golden brass bells ringing with motion',
  },
  {
    id: 31,
    type: 'deyim',
    text: 'İpe un sermek',
    imagePath: 'sozler/31.jpg',
    meaning: 'İşi yapmamak için bahaneler bulmak.',
    sceneTr: 'İki ahşap direk arasına gerilmiş ince çamaşır ipine kürekle beyaz un serpmeye çalışan komik figür ve ipten aşağıya dökülen un bulutları.',
    sceneEn:
      'a comical clay character holding a wooden scoop of white flour, seriously trying to drape powdery flour over a thin white clothesline stretched between two wooden posts while clouds of flour spill helplessly to the ground',
  },
  {
    id: 32,
    type: 'deyim',
    text: 'Saman altından su yürütmek',
    imagePath: 'sozler/32.jpg',
    meaning: 'Başkalarına fark ettirmeden gizli iş çevirmek.',
    sceneTr: 'Üstü sakin ve kuru görünen altın saman yığınının yandan kesit görünümünde, tam altındaki topraktan gizlice akan ince turkuaz su kanalı.',
    sceneEn:
      'a clean side cross-section view slicing through a golden clay haystack on brown earth: calm and dry on top, while hidden underneath the hay inside the soil flows a secret narrow turquoise water channel',
  },
  {
    id: 33,
    type: 'deyim',
    text: 'Pireyi deve yapmak',
    imagePath: 'sozler/33.jpg',
    meaning: 'Küçük bir olayı gereğinden fazla abartıp büyütmek.',
    sceneTr: 'Solda büyüteç altında minicik bir kil pire, sağda ise göğe kadar yükselen devasa kil deve.',
    sceneEn:
      'on the left a tiny dark clay flea under a small wooden magnifying glass, and on the right a gigantic towering tan clay camel looming high over the entire scene',
  },
  {
    id: 34,
    type: 'deyim',
    text: 'Kılı kırk yarmak',
    imagePath: 'sozler/34.jpg',
    meaning: 'En küçük ayrıntılara kadar aşırı titizlikle incelemek.',
    sceneTr: 'Kalın yuvarlak gözlüklü titiz bilginin ahşap stant üzerindeki tek bir siyah saç telini büyüteç ve minik gümüş cımbız-makasla boylamasına ayırmaya çalışması.',
    sceneEn:
      'a meticulous clay scholar wearing thick round spectacles leaning closely over a wooden stand holding a single hair strand, carefully using a magnifying loupe and tiny silver scissors to split that single hair lengthwise',
  },
  {
    id: 35,
    type: 'deyim',
    text: 'Ateş püskürmek',
    imagePath: 'sozler/35.jpg',
    meaning: 'Çok öfkelenip sert ve kızgın sözler söylemek.',
    sceneTr: 'Yüzü kıpkırmızı kesilmiş, kaşları çatık kızgın figürün açık ağzından turuncu-kırmızı kil alevler ve sarı kıvılcımlar püskürtmesi.',
    sceneEn:
      'a furious bright-red-faced clay character with deeply furrowed eyebrows blasting a dramatic stream of sculpted orange-red flames and yellow sparks straight out of their wide-open mouth',
  },
  {
    id: 36,
    type: 'deyim',
    text: 'Çam devirmek',
    imagePath: 'sozler/36.jpg',
    meaning: 'Farkında olmadan karşısındakini kıracak, yersiz bir söz söylemek.',
    sceneTr: 'Şaşkın arkadaşının karşısında heyecanla konuşan figürün farkında olmadan dirseğiyle arkasındaki büyük boyalı çam ağacını devirmesi.',
    sceneEn:
      'a clueless clay character gesturing excitedly while chatting with a shocked friend, completely unaware that their elbow has just knocked over a large sculpted green pine tree crashing down behind them',
  },
  {
    id: 37,
    type: 'deyim',
    text: 'Kulağına küpe olmak',
    imagePath: 'sozler/37.jpg',
    meaning: 'Yaşanan bir olaydan unutulmayacak önemli bir ders çıkarmak.',
    sceneTr: 'Bir eliyle çenesini tutan bilge görünümlü figürün diğer eliyle kulağındaki minik yazılı parşömen şeklindeki parlak altın halkalı küpeyi işaret etmesi.',
    sceneEn:
      'a wise thoughtful clay character resting one hand on their chin while pointing with the other at a gleaming golden hoop earring shaped like an engraved miniature scroll hanging prominently from their ear',
  },
  {
    id: 38,
    type: 'deyim',
    text: 'Göz boyamak',
    imagePath: 'sozler/38.jpg',
    meaning: 'Bir şeyi gerçekte olduğundan daha iyi gösterip insanları aldatmak.',
    sceneTr: 'Sinsi gülüşlü figürün elindeki geniş fırçayla çürük ve çatlak eski ahşap sandığın ön yüzünü pırıl pırıl altın sarısına boyayarak kusurunu gizlemesi.',
    sceneEn:
      'a sneaky grinning clay figure holding a paint palette and wide brush, painting glittering bright gold over the front of a rotten cracked old wooden chest while the unpainted back visibly crumbles',
  },
  {
    id: 39,
    type: 'atasozu', // TDK: atasözü (deyim değil)
    text: 'Balık baştan kokar',
    imagePath: 'sozler/39.jpg',
    meaning: 'Bir toplulukta veya işte bozulma varsa bunun kaynağı baştaki yöneticidedir.',
    sceneTr: 'Ahşap tepsideki büyük gümüş balığın kuyruğu tazeyken yalnızca baş kısmından yoğun yeşil koku bulutlarının yükselmesi (yanında burnunu kapatan minik kedi).',
    sceneEn:
      'a sculpted silver clay fish on a wooden platter whose tail looks fresh while thick green comic stink clouds rise dramatically only from its head end, as a tiny clay cat nearby pinches its nose',
  },
  {
    id: 40,
    type: 'deyim',
    text: 'El etek çekmek',
    imagePath: 'sozler/40.jpg',
    meaning: 'Artık o işle veya toplulukla ilgilenmeyi tamamen bırakıp köşeye çekilmek.',
    sceneTr: 'Yelekli yaşlı ustanın önlüğünü askıya asıp düzenli tezgâhından uzaklaşarak küçük bahçe kapısını huzurla arkadan kapatması.',
    sceneEn:
      'a serene elderly clay craftsman wearing a vest hanging his work apron neatly on a peg, stepping away from a tidy workbench and gently closing a small wooden garden gate behind him in peaceful retirement',
  },
  {
    id: 41,
    type: 'deyim',
    text: 'Ağız aramak',
    imagePath: 'sozler/41.jpg',
    meaning: 'Karşısındakinin düşüncesini ve sırrını dolaylı sorularla öğrenmeye çalışmak.',
    sceneTr: 'Trençkotlu ve şapkalı dedektif kil figürün elinde fener ve büyük büyüteçle dev heykel şeklindeki konuşan bir ağzın içine dikkatlice bakarak sır araması.',
    sceneEn:
      'a clay detective wearing a beige trench coat and checkered deerstalker cap holding a glowing lantern and large magnifying glass up to a giant sculpted talking clay mouth, peering closely inside for secrets',
  },
  {
    id: 42,
    type: 'deyim',
    text: 'Buzları eritmek',
    imagePath: 'sozler/42.jpg',
    meaning: 'Aralarındaki soğukluğu ve dargınlığı giderip samimi ortam kurmak.',
    sceneTr: 'Ahşap masanın iki yanındaki iki karakterin ortasında duran soğuk mavi buz duvarının sıcak çaydanlıktan çıkan buharla eriyip su birikintisine dönüşmesi.',
    sceneEn:
      'a cold translucent blue clay ice wall standing on a small wooden table between two smiling figures who pour warm steaming tea from ceramic teapots, visibly melting the ice block down into sparkling puddles',
  },
  {
    id: 43,
    type: 'deyim',
    text: 'Taş üstünde taş bırakmamak',
    imagePath: 'sozler/43.jpg',
    meaning: 'Bir yeri veya düzeni tamamen yıkıp bozmak, yerle bir etmek.',
    sceneTr: 'Eskiden bir kalenin durduğu yuvarlak ahşap zeminde hiçbir taş üst üste kalmamış, tüm gri kale taşlarının yere dümdüz dağılmış hali.',
    sceneEn:
      'the aftermath on the wooden base where a miniature stone castle tower used to stand: every single grey brick block lies completely scattered flat across the ground with not even two stones left stacked',
  },
  {
    id: 44,
    type: 'deyim',
    text: 'Yüreği ağzına gelmek',
    imagePath: 'sozler/44.jpg',
    meaning: 'Ani bir korku veya heyecanla çok şaşırmak ve ürkmek.',
    sceneTr: 'Korkudan saçları dikleşmiş ve gözleri fal taşı gibi açılmış şaşkın figürün göğsünden fırlayan mercan kalbin tam açık ağzının içine zıplaması.',
    sceneEn:
      'a terrified clay character jumping backward with hair standing up and wide shocked eyes, mouth wide open as a bright coral-red sculpted heart pops straight out of their chest right into their open mouth',
  },
  {
    id: 45,
    type: 'deyim',
    text: 'Kendi yağında kavrulmak',
    imagePath: 'sozler/45.jpg',
    meaning: 'Kimseye muhtaç olmadan, kendi imkânlarıyla geçinip gitmek.',
    sceneTr: 'Küçük ahşap mutfakta ev önlüklü mutlu kil karakterin küçük bakır tavada kendi yemeğini keyifle pişirmesi.',
    sceneEn:
      'a cheerful self-reliant clay character wearing a cozy home apron in a tiny rustic wooden kitchen, happily stirring sizzling golden food in their own small copper frying pan over a warm stove',
  },
  {
    id: 46,
    type: 'deyim',
    text: 'Dilinde tüy bitmek',
    imagePath: 'sozler/46.jpg',
    meaning: 'Aynı şeyi defalarca söylemekten bıkmak ve yorulmak.',
    sceneTr: 'Elinde megafonla yorgun düşmüş gözlüklü öğretmenin yanında dev konuşma balonu yığını ve dışarı çıkardığı dilinin üzerinde komik beyaz tüyler.',
    sceneEn:
      'an exhausted clay teacher wearing glasses and holding a wooden megaphone beside a towering pile of repeated speech bubbles, sticking out a tired tongue comically covered in tiny soft white feathers',
  },
  {
    id: 47,
    type: 'deyim',
    text: 'Ağzı sütten yanmak',
    imagePath: 'sozler/47.jpg',
    meaning: 'Bir işten zarar gördükten sonra benzer durumlarda aşırı temkinli davranmak.',
    sceneTr: 'Arkasında devrilmiş sıcak dumanı tüten süt kupası dururken önündeki soğuk beyaz yoğurt kaşığını bile dudaklarını büzüp korkuyla üfleyen temkinli figür.',
    sceneEn:
      'a cautious clay character wearing a cozy scarf nervously blowing hard with pursed lips on a spoonful of cool white yogurt in a ceramic bowl while an overturned steaming hot milk mug sits behind them',
  },
  {
    id: 48,
    type: 'deyim',
    text: 'Göz kulak olmak',
    imagePath: 'sozler/48.jpg',
    meaning: 'Bir şeyi veya birini özenle koruyup gözetmek.',
    sceneTr: 'Elinde çoban değneği olan dikkatli kil çobanın küçük ahşap çit içindeki pofuduk beyaz koyunları açık gözler ve dikkatli kulaklarla koruması.',
    sceneEn:
      'a vigilant clay shepherd wearing a rustic vest and holding a wooden crook, leaning gently over a tiny wooden fence with wide alert eyes watching safely over three fluffy white clay sheep',
  },
  {
    id: 49,
    type: 'deyim',
    text: 'Abayı yakmak',
    imagePath: 'sozler/49.jpg',
    meaning: 'Birine gönülden âşık olmak, çok beğenmek.',
    sceneTr: 'Gözleri kalp şeklini almış, yanakları pembeleşmiş figürün elinde parlayan kalp feneriyle ahşap köprünün karşısına hayranlıkla bakarken yün hırkasından hafifçe tatlı dumanlar tütmesi.',
    sceneEn:
      'a hopelessly smitten clay character with big heart-shaped eyes and rosy cheeks holding a glowing heart lantern, gazing dreamily across a flower-lined wooden bridge while tiny playful wisps of smoke rise softly from their wool cloak',
  },
  {
    id: 50,
    type: 'deyim',
    text: "Dimyat'a pirince giderken evdeki bulgurdan olmak",
    imagePath: 'sozler/50.jpg',
    meaning: 'Daha fazlasını elde etmeye çalışırken elindeki mevcut imkânı da kaybetmek.',
    sceneTr: 'Uzak adadaki dev beyaz pirinç çuvalına koşan açgözlü yolcunun arkasına bakmadan gerideki kendi dolu altın bulgur kâsesini devirip tamamen dökmesi.',
    sceneEn:
      'a greedy clay traveler sprinting away toward a distant island sack of white rice while tipping carelessly and spilling their own full wooden bowl of golden bulgur completely onto the ground behind them',
  },
]
