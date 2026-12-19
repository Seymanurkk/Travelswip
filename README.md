# TravelSwipe — Türkiye 81 İl Akıllı Gezi, Etkinlik ve Rota Planlayıcı

**TravelSwipe**, Türkiye'nin **81 ilinin tamamını (%100 kapsama)** içeren, kart kaydırma (swipe) deneyimiyle mekân ve etkinlik keşfetmenizi, kişiselleştirilmiş günlük gezi rotaları oluşturmanızı ve harita üzerinde takip etmenizi sağlayan tam yığın (Full-Stack) bir seyahat planlama uygulamasıdır.

---

## Öne Çıkan Özellikler

- **Türkiye 81 İl %100 Kapsama:** 81 il, Kapadokya bölgesi ve 2 özel tur rotası boyunca toplam **699 doğrulanmış gezilecek yer** ve **409 etkinlik**.
- **Kart Kaydırma (Swipe) ile Keşif:** Dokunmatik ve fare destekli `PremiumCard` deneyimi; sağa kaydırarak beğeni, sola kaydırarak geçme, geri alma (undo) ve ilgi alanı bazlı önceliklendirme.
- **Akıllı Rota Optimizasyonu:** Beğenilen mekânlar için mesafe (Haversine), kategori dengesi, açılış saatleri ve gün bazlı zaman çizelgesine göre otomatik rota oluşturma ve Leaflet harita görünümü.
- **Zenginleştirilmiş Gerçek Mekân Verileri:**
  - **OpenStreetMap API v0.6** ve **Wikidata** bağlantılı koordinatlar, adresler, telefon numaraları, web siteleri ve çalışma saatleri (`215` OSM bağlantılı kayıt).
  - **Türkçe Wikipedia REST API** kaynaklı doğrulanmış **Tarihi Bilgi** özetleri (`351` mekân) ve gerçek Wikimedia Commons fotoğrafları (`445` gerçek görselli mekân).
  - **T.C. Kültür ve Turizm Bakanlığı (`muze.gov.tr`) 2026** tarifesine göre güncellenmiş MüzeKart (300 TL/yıl), ücretsiz giriş ve yabancı ziyaretçi (€) ücret bilgileri.
- **Etkinlikler & Bubilet 2026 Ortalama Fiyat Referansları:** 8 etkinlik kategorisinde (konser, tiyatro/gösteri, stand-up, atölye, festival, sergi, spor, sinema) ve 3 şehir katmanında (`İstanbul`, `Büyükşehirler`, `Anadolu İlleri`) ortalama bilet fiyat aralıkları (`min / avg / max` TL) ve `GET /api/events/price-benchmarks` API desteği.
- **Google Gemini Yapay Zekâ & Görsel Üretimi:**
  - **Seyahat Kişiliği Analizi:** Swipe davranışlarından `gemini-2.5-flash` ile yapısal JSON profil üretimi (`POST /api/ai/profile`).
  - **Eksik Görsel Üretimi (`@google/genai` + `gemini-3.1-flash-image`):**
    - Katı öncelik sırası: **1) Gerçek mekân fotoğrafı → 2) Mekân ID bazlı önbellekli Gemini görseli → 3) Mevcut fallback görseli**.
    - Base64 çıktıyı sunucuda PNG/WebP dosyası olarak saklar (`/generated-places/place-<id>.png`).
    - UI'da yalnızca AI üretimi görseller için **`✨ AI Temsili Görsel`** rozeti gösterilir; gerçek fotoğraflardan sistem ve arayüz düzeyinde ayrılır.
    - Admin korumalı + yerel geliştirme kısıtlı (`requireLocalDev` + `requireAdmin`), kalıcı günlük kota/bütçe defterli ve API'nin gerçek `usageMetadata` token verisine dayalı maliyet hesaplayıcılıdır.
- **Kullanıcı Oturumu, Favoriler, Kayıtlı Rotalar ve Arama:** Hesap kayıt/giriş (`scrypt` + HMAC imzalı Bearer token), favori mekânlar, kayıtlı rotalar ve Türkiye geneli akıllı arama.
- **Yönetim Paneli (`AdminPanelPage`):** Şehir, mekân ve etkinlik CRUD yönetimi, 81 il veri kapsama raporu ve süresi geçen etkinlik temizliği.

---

## Katalog & Veri Özeti

| Metrik | Değer |
|---|---|
| Kapsanan il sayısı | **81 / 81 (%100)** + Kapadokya + 2 Tur Rotası |
| Toplam mekân (`server/data/places.json`) | **699** |
| Gerçek fotoğrafı bulunan mekân | **445** |
| OpenStreetMap bağlantılı mekân (`osmId`) | **215** |
| Doğrulanmış tarihi bilgili mekân (`historicalInfo`) | **351** |
| Toplam etkinlik (`server/data/events.json`) | **409** (Bubilet 2026 fiyat referanslı) |

---

## Teknoloji Yığını

- **Frontend:** React 18, Vite 5, Tailwind CSS 3, React Router 6, Leaflet + React-Leaflet, Axios
- **Backend:** Node.js (v18+), Express 4, CORS, dotenv
- **Yapay Zekâ:** `@google/genai` (`gemini-3.1-flash-image`), `@google/generative-ai` (`gemini-2.5-flash`, `gemini-embedding-001`)
- **Harita & Veri Kaynakları:** OpenStreetMap API v0.6, Wikidata, Türkçe Wikipedia API, `muze.gov.tr` (2026), Bubilet (2026 kategori fiyat ortalamaları)
- **Veri Depolama:** Atomik yazım destekli yerel JSON veri katmanı (`server/data/`) ve disk tabanlı görsel önbelleği (`server/storage/generated-places/`)

---

## Klasör Yapısı

```text
ratasyon uygulaması/
├── client/                              # React + Vite Frontend
│   ├── public/                          # Yerel şehir/kategori/İstanbul fotoğrafları
│   ├── src/
│   │   ├── components/
│   │   │   ├── BottomNav.jsx            # Mobil alt gezinme çubuğu
│   │   │   ├── FilterPanel.jsx          # Kategori / bütçe filtre paneli
│   │   │   ├── Modal.jsx                # Genel modal bileşeni
│   │   │   ├── PremiumCard.jsx          # Swipe kartı + AI görsel rozeti
│   │   │   ├── RangeCalendarModal.jsx   # Gezi tarih aralığı seçici
│   │   │   └── Sidebar.jsx              # Masaüstü yan menü
│   │   ├── hooks/
│   │   │   ├── useInView.js             # Görünürlük animasyon hook'u
│   │   │   └── useSwipe.js              # Dokunmatik/fare swipe jest yöneticisi
│   │   ├── lib/
│   │   │   ├── enrichPlaces.js          # Görsel öncelik ve zenginleştirme katmanı
│   │   │   ├── getPlaceImage.js         # Görsel çözümleme ve fallback yardımcısı
│   │   │   ├── maps.js                  # Google Maps bağlantı yardımcıları
│   │   │   └── storage.js               # Favoriler, rotalar ve yerel durum
│   │   ├── pages/
│   │   │   ├── AdminPanelPage.jsx       # Yönetici CRUD & kapsama paneli
│   │   │   ├── CityDetailPage.jsx       # Şehir detay sayfası
│   │   │   ├── CitySelector.jsx         # Şehir seçimi
│   │   │   ├── DateRangeScreen.jsx      # Tarih aralığı ekranı
│   │   │   ├── DiscoverPage.jsx         # Keşfet ana sayfası
│   │   │   ├── EventsPage.jsx           # Etkinlik listesi ve filtreler
│   │   │   ├── FavoritesPage.jsx        # Favori mekânlar/şehirler/etkinlikler
│   │   │   ├── IntentScreen.jsx         # Gezi amacı seçimi
│   │   │   ├── OnboardingCarousel.jsx   # İlk açılış tanıtımı
│   │   │   ├── PlaceDetailPage.jsx      # Mekân/etkinlik detayı (tel, tarihçe, fiyat)
│   │   │   ├── ProfilePage.jsx          # Kullanıcı profili & giriş/kayıt
│   │   │   ├── RouteView.jsx            # Optimize rota & Leaflet haritası
│   │   │   ├── SavedRoutesPage.jsx      # Kaydedilen rotalar
│   │   │   ├── SearchPage.jsx           # Genel arama sayfası
│   │   │   ├── SplashScreen.jsx         # Açılış ekranı
│   │   │   ├── SwipeView.jsx            # Kart kaydırma ekranı
│   │   │   └── WelcomeScreen.jsx        # Karşılama ekranı
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── vite.config.js                   # /api ve /generated-places dev proxy
│   └── package.json
├── server/                              # Express Backend
│   ├── ai/
│   │   ├── embeddings.js                # Mekân vektör gömme önbelleği
│   │   ├── features.js                  # Swipe davranış öznitelik çıkarımı
│   │   ├── gemini.js                    # Gemini yapısal JSON & embedding istemcisi
│   │   ├── imageGenerator.js            # @google/genai tekil görsel üretim servisi
│   │   ├── pricing.js                   # Google Gemini API gerçek token maliyet hesabı
│   │   └── prompts.js                   # Seyahat kişiliği sistem prompt'ları
│   ├── data/
│   │   ├── cities.json                  # 81 il + Kapadokya + 2 tur rotası
│   │   ├── places.json                  # 699 mekân (OSM/Wikipedia/muze.gov.tr zenginleştirilmiş)
│   │   ├── events.json                  # 409 etkinlik (Bubilet 2026 referanslı)
│   │   ├── event-price-benchmarks.json  # Kategori & şehir katmanı ortalama bilet fiyatları
│   │   ├── generated-images.json        # Mekân ID bazlı AI görsel önbellek indeksi
│   │   ├── image-cache.json             # Wikimedia görsel önbelleği
│   │   └── image-queries.json           # Görsel arama sorguları
│   ├── lib/
│   │   ├── auth.js                      # scrypt parola hash + HMAC Bearer token doğrulama
│   │   ├── dataStore.js                 # Veri normalizasyonu, görsel önceliği, kapsama raporu
│   │   └── imageCache.js                # Kalıcı günlük kota, bütçe ve hız sınırı yönetimi
│   ├── routes/
│   │   ├── admin.js                     # Yönetici girişi ve CRUD uç noktaları
│   │   ├── ai.js                        # AI kişilik profili (/api/ai/profile)
│   │   ├── coverage.js                  # 81 il veri kapsama raporu (/api/coverage)
│   │   ├── events.js                    # Etkinlikler ve fiyat referansları
│   │   ├── images.js                    # Görsel çözümleme, üretim ve istatistikler
│   │   ├── places.js                    # Şehir, mekân, detay ve yakın yerler
│   │   ├── route.js                     # Rota optimizasyonu
│   │   ├── search.js                    # Genel arama
│   │   └── user.js                      # Kullanıcı kayıt/giriş/profil
│   ├── scripts/
│   │   ├── enrich-osm-and-events.js     # OpenStreetMap + Wikipedia + muze.gov.tr zenginleştirici
│   │   └── enrich-events-benchmarks.js  # Bubilet 2026 ortalama fiyat eşleştirici
│   ├── storage/generated-places/        # Üretilen PNG/WebP dosyaları (yerel)
│   ├── .env.example                     # Ortam değişkeni şablonu
│   ├── server.js                        # Express sunucu giriş noktası
│   └── package.json
├── package.json                         # Kök komutlar (client + server birlikte)
└── README.md
```

---

## Kurulum ve Çalıştırma

### Gereksinimler
- **Node.js** `v18+` (önerilen: `v20+` veya `v22+`)
- **npm**

### 1. Bağımlılıkları Kurun
Proje kök dizininde tek komutla kök, frontend ve backend paketlerini kurun:

```bash
npm run install:all
```

### 2. Ortam Değişkenlerini Yapılandırın (`server/.env`)
[server/.env.example](server/.env.example) dosyasını `server/.env` olarak kopyalayıp kendi değerlerinizi girin:

```env
PORT=3001
AUTH_SECRET=uzun-rastgele-oturum-imzalama-anahtari
ADMIN_PASSWORD=guclu-yonetici-sifresi

# Opsiyonel: AI kişilik analizi ve Gemini görsel üretimi (yalnızca backend'de okunur)
GEMINI_API_KEY=your_gemini_api_key

# Opsiyonel: Gemini görsel üretimi hız ve maliyet kontrolleri
GEMINI_IMAGE_MODEL=gemini-3.1-flash-image
GEMINI_IMAGE_ASPECT_RATIO=3:4
GEMINI_IMAGE_SIZE=1K
GEMINI_IMAGE_DAILY_LIMIT=10
GEMINI_IMAGE_MAX_DAILY_USD=1.00
GEMINI_IMAGE_RATE_PER_MIN=5
GEMINI_IMAGE_RATE_PER_HOUR=20
```

> **Güvenlik Notu:** `server/.env` dosyası `.gitignore` içindedir ve kesinlikle GitHub'a gönderilmez. `GEMINI_API_KEY` yalnızca sunucu tarafında kullanılır, frontend'e taşınmaz.

### 3. Geliştirme Sunucularını Başlatın

```bash
npm run dev
```

- **Frontend (Vite):** http://localhost:5173
- **Backend API (Express):** http://localhost:3001
- **Sağlık Kontrolü:** http://localhost:3001/api/health

### 4. Production Derlemesi

```bash
npm --prefix client run build
npm --prefix server start
```

`client/dist` mevcut olduğunda Express sunucusu hem API'yi hem de derlenmiş arayüzü tek porttan (`3001`) servis eder.

---

## API Referansı

### Mekânlar & Kapsama
| Metot | Uç Nokta | Açıklama |
|---|---|---|
| `GET` | `/api/places/cities` | 81 il, bölgeler ve tur rotaları (`?region`, `?hasPlaces`, `?lat`, `?lng`) |
| `GET` | `/api/places/all` | Tüm Türkiye mekânlarında filtreli/yakınlık sıralı arama |
| `GET` | `/api/places/detail/:id` | Tekil mekân detayı + aynı şehirdeki en yakın 6 yer |
| `GET` | `/api/places/:cityId` | Şehir veya tur rotasına ait mekânlar (`?category`, `?maxPrice`, `?free`, `?tags`, `?q`) |
| `GET` | `/api/places/:cityId/categories` | İlgili şehirdeki mevcut kategoriler |
| `GET` | `/api/coverage` (ve `/api/places/coverage`) | 81 il veri kapsama ve kalite raporu |
| `GET` | `/api/search` | Şehir, mekân ve etkinlik genel araması |

### Rota & Etkinlikler
| Metot | Uç Nokta | Açıklama |
|---|---|---|
| `POST` | `/api/route/generate` | Beğenilen mekân ID'lerinden optimize gezi rotası üretir |
| `GET` | `/api/events` | Tüm etkinlikler (`?cityId`, `?category`, `?from`, `?to`, `?free`, `?weekend`, `?includePast`) |
| `GET` | `/api/events/price-benchmarks` | Bubilet 2026 kategori ve şehir bazlı ortalama bilet fiyatları (`?cityId`, `?category`) |
| `GET` | `/api/events/status` | Aktif/geçmiş etkinlik kapsam özeti |
| `GET` | `/api/events/:cityId` | Şehir/tur bazlı etkinlikler |
| `GET` | `/api/events/:cityId/today` | Bugünkü etkinlikler |

### Yapay Zekâ & Görsel Üretimi
| Metot | Uç Nokta | Yetki | Açıklama |
|---|---|---|---|
| `POST` | `/api/ai/profile` | Genel | Swipe davranışlarından Gemini ile seyahat kişiliği JSON profili |
| `GET` | `/api/images/place/:placeId` | Genel (salt-okunur) | Öncelik sırasına göre (`real → gemini → fallback`) mekân görsel durumu |
| `POST` | `/api/images/generate/:placeId` | Admin + Localhost | Eksik görselli tek mekân için `gemini-3.1-flash-image` ile görsel üretir ve önbelleğe alır |
| `GET` | `/api/images/stats` | Admin + Localhost | Kalıcı günlük kota, önbellek sayısı ve gerçek token maliyet raporu |

### Kullanıcı & Yönetim
| Metot | Uç Nokta | Açıklama |
|---|---|---|
| `POST` | `/api/user/register` / `/api/user/login` | Kullanıcı kaydı ve oturum açma |
| `GET` / `PUT` | `/api/user/me` / `/api/user/profile` | Kullanıcı profili görüntüleme ve güncelleme |
| `GET` / `POST` | `/api/admin/status` / `/api/admin/login` | Yönetici durumu ve Bearer token girişi |
| `GET` / `POST` / `PUT` / `DELETE` | `/api/admin/places`, `/api/admin/events`, `/api/admin/cities` | Yönetici katalog CRUD işlemleri |

---

## Veri Zenginleştirme Scriptleri

Mekân ve etkinlik verilerini yeniden güncellemek için aşağıdaki yardımcı scriptler kullanılabilir:

```bash
# OpenStreetMap API v0.6 + Wikidata + Türkçe Wikipedia + muze.gov.tr 2026 zenginleştirmesi
node server/scripts/enrich-osm-and-events.js

# Bubilet 2026 kategori & şehir bazlı ortalama fiyat referanslarını events.json'a uygular
node server/scripts/enrich-events-benchmarks.js
```

---

## Maliyet ve Kota Notları (Gemini Görsel Üretimi)

- `gemini-3.1-flash-image` modeli Google AI Studio **Paid Tier (Faturalandırma aktif)** hesap gerektirir (Free Tier'da kota `0` döner).
- Gerçek API token kullanımına (`usageMetadata`) dayalı maliyet hesabı `server/ai/pricing.js` içinde tanımlıdır (1K görsel ~1.120 çıktı tokenı ≈ ~$0.067 / görsel).
- Gerçek fotoğrafı bulunan mekânlar ve önbellekteki mekânlar için tekrar API çağrısı yapılmaz.
- Günlük adet/bütçe limitleri ve loglar `server/data/image-generation-log.json` üzerinde diskte kalıcı tutulur; sunucu yeniden başlatıldığında sıfırlanmaz.
