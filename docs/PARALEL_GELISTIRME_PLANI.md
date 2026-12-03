# YemekKapımda — 3 Kişilik Paralel Geliştirme Planı

1 Aralık 2026 · Canlı sürüm: https://claude.ai/artifact/JPiqA5zTUe9q9amP3rN8gt

> Bu dosya, belgenin repodaki kopyasıdır. Çizimler (bileşen/sahiplik diyagramı ve 5 haftalık takvim) canlı sürümdedir.

## Amaç ve çalışma ilkesi

Projenin yazılım kısmı üç bağımsız parçaya ayrılır: **backend çekirdeği (Kişi 1)**, **arayüzler (Kişi 2)** ve **coğrafi katman + optimizasyon (Kişi 3)**. Üç kişi ilk haftadan itibaren aynı anda çalışabilir. Bunun için ilk hafta önce sözleşmeler (API, JSON şeması, veri modeli, sürümler) dondurulur; herkes diğerlerinin işini sahte veriyle (mock) taklit ederek ilerler.

- **Kapsam:** teknik yapılandırma dokümanındaki prototip minimumu. Bir şehir, 1–2 sahte hub, yaklaşık 200 sentetik kullanıcı, çalışan optimizasyon (menü + porsiyon listesi), haritada H3 hücreleri ve hub hizmet alanları.
- **Kapsam dışı (simüle edilecek):** iyzico ödeme, gerçek teslimat, push bildirimi. Arayüzde yerleri hazır tutulur, arkada sahte servis çalışır.
- **Endüstri Mühendisliği:** ILP formülasyonu, α/β, kapasite ve minimum parti parametrelerini verir. Bu değerler koda sabit yazılmaz; yapılandırma dosyasından okunur, böylece EM değiştirdiğinde kimsenin kodu değişmez.
- **Altın kural:** Sözleşmeler (`contracts/` klasörü) yalnızca üç kişinin onayıyla değişir. Diğer her şey sahibinin kararıdır.

## Mevcut demo ve plana etkisi

`Food-Delivery` reposundaki demo (`main`, tek commit: "first commit") planın başlangıç noktasıdır; sıfırdan başlanmaz. Demo sunum için tek komutla çalışacak şekilde kesilmiş bir Next.js uygulamasıdır; backend, veritabanı ve optimizer henüz ayrı servis değildir.

| Demoda olan | Plandaki karşılığı | Sahibi |
| --- | --- | --- |
| Next.js 16 + React 19 + Tailwind 4; sayfalar: özet, H3 harita, tercihler, mutfak, haftalık menü | Frontend olarak devam eder; `frontend/` klasörüne taşınır | Kişi 2 |
| `lib/actions.ts` (server actions) + `data/db.json` | Mock katmanı olarak kalır; adım adım Spring API çağrılarıyla değiştirilir | Kişi 2 → Kişi 1 |
| `lib/types.ts` (`WeekStatus`, `Hub`, `User`, `WeeklyPlan`) | `openapi.yaml` şemalarının ilk taslağı; durumlar zaten PDF ile aynı | Kişi 1 |
| `lib/h3.ts`, `lib/geo.ts` (h3-js 4; res 7/8/9; hizmet halkası `k=8`) | H3 hücresi veritabanına taşınır; harita çizimi frontend'de kalır | Kişi 3 + Kişi 2 |
| `lib/optimize.ts` (TypeScript, tüm kombinasyonları deneyen arama; α=8, β=1, min parti 3, en fazla 4 çeşit) | Python CP-SAT servisine taşınır; demo sonucu doğrulama için referans olur | Kişi 3 |
| `lib/seed.ts` (Ankara, 9 semt, 120 kullanıcı, 2 hub, ağır alerji + hub alerjen bayrağı) | Sentetik veri üreticinin temeli; 200 kullanıcıya çıkarılır | Kişi 3 |

- Demodaki arama yöntemi tüm yemek kombinasyonlarını dener; 4 çeşit sınırıyla sunumda çalışır ama yemek ve çeşit sayısı arttıkça hızla yavaşlar. CP-SAT'a geçişin sebebi budur.
- Demonun çalışır hâli sunuma kadar `main`'de korunur; yeni yapı ayrı klasörlerde büyür.

## İş bölümü özeti

Her parçanın tek bir sahibi var; parçalar yalnızca `contracts/` klasöründeki sözleşmeler üzerinden konuşur. Frontend sadece Spring API'yi görür, Python servisini hiç çağırmaz. Python servisi veritabanına hiç yazmaz; problemi JSON olarak alır, sonucu JSON olarak döner.

| | Kişi 1 — Backend çekirdeği | Kişi 2 — Arayüzler | Kişi 3 — Coğrafi katman + optimizasyon |
| --- | --- | --- | --- |
| Dil / çatı | Java 21, Spring Boot 4.0 | TypeScript, Next.js 16 + React 19 (mevcut demo) | Python 3.12, FastAPI, OR-Tools CP-SAT; SQL (h3-pg) |
| Sahip olduğu kod | `backend/` | `frontend/` | `optimizer/` ve `backend/.../db/migration/V2xx__geo_*.sql` |
| Sorumluluk | Veri modeli, kimlik doğrulama, abonelik, haftalık durum makinesi, zamanlanmış işler, Python'a çağrı | Kullanıcı uygulaması (tercih, menü, değişim), mutfak paneli, admin paneli + harita | Adres → H3 hücresi, hub hizmet alanı, ısı haritası SQL'leri, `/solve` servisi, sentetik veri üretici |
| Ürettiği sözleşme | `openapi.yaml` (birlikte, sahibi Kişi 1) | — (tüketici) | `solve.schema.json`, coğrafi view tanımları |
| Tükettiği sözleşme | `solve.schema.json` | `openapi.yaml` | Veri modeli tabloları (okuma) |
| İlk hafta mock'u | Python yerine sabit JSON dönen sahte `/solve` | Demodaki server action + db.json katmanı; gerekirse Prism ile `openapi.yaml`'dan sahte API | Örnek `solve-request.json` dosyaları ile tek başına test |

EM üyesi bu tablonun dışındadır; Kişi 3 ile birlikte model parametrelerini (`contracts/model-params.yaml`) yönetir.

Bileşenler arası bağlantı: **Frontend (Next.js) →** `openapi.yaml` (REST + JWT, `/api/v1`) **→ Backend (Spring Boot) →** `solve.schema.json` (`POST /solve`) **→ Optimizer (FastAPI)**. Backend veritabanına JDBC ile bağlanır ve Kişi 3'ün geo view'larını okur. Oklardaki iki dosya değişmediği sürece her kişi kendi kutusunun içini istediği gibi değiştirebilir; veritabanında iki kişi ayrı migration aralıklarında çalışır.

## Netleştirilen teknolojiler ve sürümler

PDF'teki "veya" seçenekleri tek seçeneğe indirildi ve sürümler sabitlendi; herkes aynı sürümü kullanır. Bu teknolojilerin kullanılması planlanmıştır; değişiklik gerekirse üç kişi birlikte karar verir.

| Katman | PDF'teki seçenekler | Karar (prototip) | Neden bu karar |
| --- | --- | --- | --- |
| Java + backend | Spring Boot REST | Java 21 LTS, Spring Boot 4.0.x, Maven | Spring Boot 3.5'in açık kaynak desteği 30 Haziran 2026'da bitti; 4.0 Java 17+ ister ([kaynak](https://www.herodevs.com/blog-posts/spring-boot-4-0-breaking-changes-migration-guide), [kaynak](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide/Antora)) |
| Zamanlayıcı | `@Scheduled` veya Quartz | Spring `@Scheduled` + ShedLock | Prototipte tek backend kopyası yeter; ShedLock ileride çok kopyada işin tek kez çalışmasını sağlar, Quartz'ın kurulum yükü olmadan |
| Veritabanı | PostgreSQL + PostGIS + h3-pg | PostgreSQL 17, PostGIS 3.5, h3-pg 4.x; migration için Flyway | Resmi postgis imajı PostgreSQL 14–18 ve PostGIS 3.5/3.6 sürümlerini destekler ([kaynak](https://github.com/postgis/docker-postgis)); h3-pg Debian paketi olarak gelir ([kaynak](https://packages.debian.org/en/sid/postgresql-18-h3)) |
| Optimizasyon | OR-Tools CP-SAT veya PuLP + HiGHS | Python 3.12, FastAPI, Pydantic v2, OR-Tools 9.15 (CP-SAT) | Ara raporda aynı sürümle test edildi; 2.000 kullanıcıda ilk uygun menü 4,1 s |
| Kullanıcı uygulaması | React PWA veya React Native | Next.js 16 + React 19 + Tailwind 4 + TypeScript (mevcut demo), PWA olarak | Demo zaten bu yapıda; mutfak ve admin panelleriyle tek kod tabanı, mağaza onayı gerekmez |
| Node.js | — | Node 24 LTS | Node 24'ün desteği Nisan 2028'e kadar sürüyor ([kaynak](https://cdn.jsdelivr.net/gh/nodejs/release@main/README.md)) |
| Harita | deck.gl veya Kepler.gl | MapLibre GL + h3-js ile GeoJSON altıgenler (demodaki yapı) | Demoda çalışıyor ve API anahtarı gerekmiyor; deck.gl yalnızca hücre sayısı binleri aşarsa eklenir |
| Geocoding | Google veya Nominatim | Prototipte geocoding yok: kullanıcı haritada pin bırakır, sentetik adresler zaten koordinatlı | PDF'in önerisiyle uyumlu; Google anahtarı ve kota sorunu yok |
| H3 kütüphaneleri | — | **Hepsi H3 v4**: h3-pg 4.x, `h3` Python 4.x, `h3-js` 4.x | v3 ve v4 fonksiyon adları farklı (`geoToH3` → `latLngToCell`); karışırsa kod derlenir ama hücreler uyuşmaz |
| Ortam | — | Docker Compose (db, backend, optimizer, frontend) | Herkes tek komutla aynı ortamı kurar |

**Uyumluluk için iki kritik not:**

- **H3 hücre ID'si JSON'da daima metindir** (15 karakterlik hex, örn. `"891ec8a4a93ffff"`). H3 ID'si 64 bitlik sayıdır; JavaScript bunu sayı olarak tutarsa son haneleri bozar ve frontend yanlış hücreyi çizer.
- **H3 hücresini tek yerde hesapla:** adres eklendiğinde hücreyi veritabanı üretir (`h3_lat_lng_to_cell`, res 9, üretilmiş sütun). Java'ya H3 kütüphanesi eklenmez, böylece iki farklı hesap çıkmaz.

## Repo yapısı ve ortak ortam

Tek bir GitHub reposu (monorepo) kullanılır; her kişi kendi klasöründe çalışır, `contracts/` ortak alandır.

```
Food-Delivery/
├─ contracts/                  # ORTAK — değişiklik 3 onayla
│  ├─ openapi.yaml             # Frontend ↔ Backend
│  ├─ solve.schema.json        # Backend ↔ Optimizer
│  ├─ enums.md                 # alerjen kodları, durumlar, roller
│  ├─ model-params.yaml        # α, β, min parti, çeşit sınırı (EM)
│  └─ examples/                # örnek istek/yanıt JSON'ları (testlerde kullanılır)
├─ backend/                    # Kişi 1 (Spring Boot)
│  └─ src/main/resources/db/migration/
│     ├─ V1xx__core_*.sql      # Kişi 1
│     ├─ V2xx__geo_*.sql       # Kişi 3
│     └─ R__seed_dev.sql       # sentetik veri (Kişi 3 üretir)
├─ frontend/                   # Kişi 2 (mevcut Next.js demo buraya taşınır)
├─ optimizer/                  # Kişi 3 (FastAPI + OR-Tools)
│  └─ tests/                   # contracts/examples ile çalışır
├─ tools/synthetic/            # Kişi 3 — 200 sentetik kullanıcı üretici
├─ docs/                       # bu plan
└─ docker-compose.yml
```

- **Portlar:** db `5432`, backend `8080`, optimizer `8000` (yalnızca Docker ağı içinde), frontend `3000`. Frontend yalnızca `http://localhost:8080/api` adresini bilir.
- **Branch düzeni:** `main` korumalıdır. Herkes `k1/...`, `k2/...`, `k3/...` dallarında çalışır; birleştirme pull request ile ve bir başka kişinin onayıyla yapılır.
- **Migration numaraları:** Kişi 1 `V100–V199`, Kişi 3 `V200–V299` aralığını kullanır. Aynı numarayı iki kişi alamaz, çakışma olmaz.
- **CI (GitHub Actions):** her PR'da üç klasörün testleri ve bir sözleşme testi çalışır. Sözleşme testi `contracts/examples/` içindeki örnekleri `openapi.yaml` ve `solve.schema.json`'a karşı doğrular.
- **Ortam değişkenleri:** `.env.example` repoda durur, gerçek `.env` repoya girmez. Şifreleme anahtarı (alerji alanı için) yalnızca `.env` içindedir.

## Ortak sözleşmeler

Bu bölümdeki her şey 1. haftanın sonunda dondurulur; üç kişi de bunlara göre kod yazar. Bir alan eklemek serbesttir, var olan alanı silmek veya adını değiştirmek üç onay ister.

### Yazım kuralları

| Konu | Kural | Örnek |
| --- | --- | --- |
| JSON alan adları | camelCase | `userId`, `weekId` |
| ID'ler | UUID metin | `"3f2a9c1e-..."` |
| H3 hücresi | 15 karakter hex metin, asla sayı | `"891ec8a4a93ffff"` |
| Tarih | ISO 8601 gün | `"2026-12-07"` |
| Zaman | ISO 8601 + saat dilimi; DB'de UTC, iş kuralları `Europe/Istanbul` | `"2026-12-03T23:59:00+03:00"` |
| Hafta | ISO hafta kodu | `"2026-W50"` |
| Para | Kuruş cinsinden tamsayı | `35000` = 350 TL |
| Hata yanıtı | RFC 9457 `application/problem+json` | `{"type","title","status","detail"}` |
| API yolu | `/api/v1/...` | `/api/v1/me/preferences` |
| Kimlik | JWT `Authorization: Bearer`, roller `USER`, `KITCHEN`, `ADMIN` | — |

### Sabit listeler (`contracts/enums.md`)

- **Alerjenler (8, demodaki kodlar):** `gluten, sut, yumurta, fistik, kabuklu_yemis, susam, balik, kabuklu_deniz`. Malzeme bu kodlarla etiketlenir; yemeğin alerjenleri malzemelerinden SQL ile türetilir, elle girilmez.
- **Günler:** `MON` … `SUN`. **Tercih puanı:** 1–5 tamsayı; puanlanmamış malzeme 3 sayılır.

### Veri modeli (tablo sahibi Kişi 1)

PDF'teki modelle aynıdır: `app_user`, `address(lat, lng, h3_r9)`, `allergen`, `ingredient`, `ingredient_allergen`, `dish`, `dish_ingredient`, `user_allergen`, `user_ingredient_score`, `hub(h3_cell, capacity_portions, max_dishes, allergen_flags)`, `service_area(hub_id, h3_cell)`, `subscription`, `weekly_menu`, `menu_item`, `order`, `order_item`, `production_order`, `feedback`, `optimization_run`.

- `address.h3_r9` veritabanında üretilir; `user_allergen` sütunu pgcrypto ile şifreli tutulur.
- `optimization_run`: her `/solve` çağrısının isteği, yanıtı ve süresi saklanır. Hata ayıklama ve rapordaki benchmark tablosu buradan beslenir.

### Haftalık sipariş durum makinesi

Durum `order` (kullanıcı × hafta) kaydında tutulur; geçişleri yalnızca backend yapar.

| Durum | Anlam | Sonraki duruma geçiş | Tetikleyen |
| --- | --- | --- | --- |
| `DRAFT` | Kullanıcı tercihlerini güncelleyebilir | Cut-off (Perşembe 23:59) → `LOCKED` | Zamanlanmış iş |
| `LOCKED` | Tercihler donmuş | Hub × gün optimizasyonu başarılı → `OPTIMIZED`; başarısızsa `LOCKED` kalır, admin uyarılır | Zamanlanmış iş → `/solve` |
| `OPTIMIZED` | Taslak menü atandı; değişim penceresi açık | Değişim penceresi kapanışı → `CONFIRMED`, üretim emirleri oluşur | Zamanlanmış iş |
| `CONFIRMED` | Porsiyonlar kesin | Teslim günü üretim başladı → `IN_PRODUCTION` | Mutfak paneli butonu |
| `IN_PRODUCTION` | Hazırlanıyor | Teslim edildi → `DELIVERED` | Mutfak paneli (teslimat simüle) |
| `DELIVERED` | Tamamlandı; puan verilebilir | — | — |
| `CANCELLED` | `DRAFT` veya `LOCKED` iken iptal | — | Kullanıcı / admin |

**Demo saati:** Sunumda Perşembe gecesini beklememek için backend'deki tüm zaman kuralları tek bir `Clock` nesnesinden okunur. Admin'e özel `POST /api/v1/admin/demo/advance` uç noktası bir sonraki durumu hemen tetikler.

### Frontend ↔ Backend API (`openapi.yaml`, sahibi Kişi 1)

| Rol | Uç nokta | Amaç |
| --- | --- | --- |
| Herkes | `POST /auth/register`, `POST /auth/login` | Kayıt, JWT alma |
| USER | `PUT /me/address` `{lat, lng}` → `{h3R9, hubId \| null}` | Haritada pin; hizmet alanı dışındaysa `hubId` boş döner |
| USER | `GET /allergens`, `GET /ingredients` | Seçim listeleri |
| USER | `GET`/`PUT /me/preferences` `{allergens[], ingredientScores[]}` | Alerji ve beğeniler (yalnızca `DRAFT`'ta yazılır) |
| USER | `GET`/`PUT /me/subscription` `{days[], mealsPerDay}` | Sabit abonelik günleri |
| USER | `GET /me/weeks/{weekId}/order` | Durum + günlük atanmış yemekler |
| USER | `GET /me/weeks/{weekId}/alternatives?date=` | Değişimde seçilebilecek, kullanıcıya uygun menü yemekleri |
| USER | `PUT /me/weeks/{weekId}/order/items/{date}` `{dishId}` | Yemek değişimi (yalnızca `OPTIMIZED`'da) |
| USER | `POST /me/feedback` `{orderItemId, score}` | Teslim sonrası puan |
| KITCHEN | `GET /kitchen/hubs/{hubId}/production?date=` | Üretim listesi: yemek, porsiyon, alerjenler |
| KITCHEN | `POST /kitchen/hubs/{hubId}/production/{date}/start`, `/deliver` | Durum ilerletme |
| ADMIN | `GET /admin/heatmap?res=7\|8&weekId=` → `[{cell, count}]` | Talep ısı haritası |
| ADMIN | `GET /admin/hubs` → `[{hubId, cell, serviceCells[]}]` | Hub ve hizmet alanı hücreleri |
| ADMIN | `GET /admin/optimization-runs?weekId=` | Çözüm süreleri, durumlar |
| ADMIN | `POST /admin/demo/advance` | Demo saatini ilerlet |

### Backend ↔ Optimizer (`solve.schema.json`, sahibi Kişi 3)

Tek uç nokta: `POST http://optimizer:8000/solve`. Her çağrı **bir hub × bir teslim günü** problemidir; servis durumsuzdur ve veritabanına erişmez. Alerjen filtresini optimizer yapar, backend gelen sonucu kaydetmeden önce ikinci kez kontrol eder.

```json
{
  "requestId": "uuid",
  "hubId": "uuid",
  "date": "2026-12-07",
  "params": { "alpha": 10, "beta": 1, "minBatch": 3, "maxDishes": 8,
              "capacityPortions": 250, "hubAllergenFlags": ["sut", "yumurta"], "maxRepeatPerWeek": 1, "timeLimitSec": 60 },
  "dishes": [ { "dishId": "uuid", "ingredientIds": ["uuid"], "allergens": ["gluten", "sut"] } ],
  "users":  [ { "userId": "uuid", "allergens": ["sut"], "severeAllergy": true,
                "ingredientScores": { "<ingredientId>": 4 },
                "recentDishIds": ["uuid"] } ]
}
```

```json
{
  "requestId": "uuid",
  "status": "OPTIMAL | FEASIBLE | INFEASIBLE | ERROR",
  "solveTimeMs": 4140, "gapPct": 1.4,
  "menu": [ { "dishId": "uuid", "portions": 42 } ],
  "assignments": [ { "userId": "uuid", "dishId": "uuid", "score": 4.2 } ],
  "unassignedUserIds": [],
  "messages": ["capacity below demand by 12 portions"]
}
```

- `params` değerlerinin tek kaynağı `contracts/model-params.yaml` dosyasıdır (EM günceller). Backend bu dosyayı okuyup hub kapasitesiyle birleştirerek gönderir; optimizer kendi testlerinde aynı dosyayı kullanır.
- `INFEASIBLE` dönerse güvenlik kısıtları asla gevşetilmez; backend admin'e uyarı üretir.
- `GET /health` → `{"status":"ok","ortools":"9.15"}`; backend açılışta kontrol eder.

## Kişi 1 — Backend çekirdeği

Kişi 1 sistemin omurgasını kurar: veri, kimlik, haftalık döngü ve optimizer'ı çağıran zamanlanmış işler. Diğerlerini en çok o bekletebileceği için ilk iki haftadaki API iskeleti önceliklidir.

**Hafta 1 — Temel ve sözleşme**

- [x] `openapi.yaml` ilk sürümü (Kişi 2 ile birlikte; demodaki `lib/types.ts` başlangıç), `enums.md` — `contracts/openapi.yaml` taslak; Kişi 2'nin gözden geçirmesi bekleniyor
- [x] `docker-compose.yml`: db (postgis + h3-pg imajı), backend, optimizer, frontend — gizli değerler `.env` / `.env.example`
- [x] Spring Boot iskeleti, Flyway, `V100__core_*.sql` tabloları — `V100__core_auth.sql` (`user_account`); Boot hâlâ 3.3.x, 4.0 geçişi açık
- [x] JWT ile kayıt/giriş, üç rol — `/api/v1/auth/*`, `@Access(Role...)`
- [x] Sahte `/solve` istemcisi — `OPTIMIZER_MODE=mock` (`MockOptimizer`, isteğe göre geçerli yanıt üretir); örnek yanıt `contracts/examples/menu-solve-response-small.json`

**Hafta 2 — Kullanıcı verisi**

- [x] Adres, tercih, abonelik uç noktaları — `/api/v1/me/{address,preferences,subscription}`, açık katalog `/api/v1/{allergens,ingredients,dishes}`
- [x] Yemeğin alerjenlerini malzemelerden türeten view; alerji alanının şifrelenmesi — view V1'de vardı (`dish_allergen`); şifreleme **pgcrypto yerine Java AES-256-GCM** (karar önerisi aşağıda)
- [x] KVKK açık rıza kaydı (onay tarihi ve metin sürümü); rıza yoksa alerji kaydedilemez — `consent` tablosu (V101), `GET /api/v1/consents/health-data`

> Hafta 2 kararları (ekipçe onaylandı, 3 Aralık):
> - **Şifreleme Java'da kalır.** pgcrypto'da anahtar her sorguda veritabanına gönderilir ve DB loglarına/`pg_stat_statements`'a düşebilir; Java tarafında anahtar veritabanına hiç ulaşmaz. `key_version` sütunu anahtar değişimine hazır.
> - **Beğeni yemek başına** (`dishScores`, 1–5). Malzeme puanı (plandaki `ingredientScores`) sözleşmeden çıkarıldı; optimizer zaten yemek puanı alıyor.
> - **Abonelik MON–FRI, günde 1 öğün.** Optimizer 5 günlük, tek öğünlük model çözüyor; hafta sonu/2 öğün model değişikliği ister (Kişi 3). Günler Hafta 3'te sipariş oluşturulurken uygulanacak.
> - **Rıza geri çekilince sağlık verisi silinir**, geri çekme de kayda geçer (KVKK m.7).

**Hafta 3 — Haftalık döngü**

- [ ] Durum makinesi ve geçiş kuralları (izin verilmeyen geçiş = 409 hatası)
- [ ] `Clock` soyutlaması + cut-off, optimizasyon ve final kilit işleri (`@Scheduled` + ShedLock)
- [ ] Optimizasyon işi: hub × gün başına istek oluştur, paralel çağır (en fazla 4 eşzamanlı), sonucu alerjen açısından tekrar kontrol et, `menu_item` ve `order_item`'a yaz, `optimization_run`'a kaydet

**Hafta 4 — Mutfak, admin ve değişim**

- [ ] Değişim penceresi: alternatif listesi ve yemek değişimi (porsiyonlar güncellenir, çeşit sayısı değişmez)
- [ ] Mutfak üretim listesi ve durum butonları; `production_order`
- [ ] Admin uç noktaları: Kişi 3'ün coğrafi view'larını JSON olarak sunar; `demo/advance`

**Hafta 5 — Sağlamlık**

- [ ] Testcontainers ile entegrasyon testi: 200 kullanıcıyla bir haftanın tamamı `DRAFT`'tan `DELIVERED`'a
- [ ] Hata düzeltmeleri; demo verisini sıfırlamak için `POST /admin/demo/reset`

**Teslimleri:** çalışan API (Swagger UI'de görünür), migration'lar, döngüyü uçtan uca çalıştıran test.

## Kişi 2 — Arayüzler

Kişi 2 üç rolün ekranlarını tek bir React (Next.js) uygulamasında yapar ve ilk üç hafta backend'i hiç beklemez: mevcut demonun server action + `db.json` katmanı mock olarak çalışmaya devam eder, API tipleri `openapi.yaml`'dan üretilir. 4. haftada yalnızca veri katmanı gerçek backend'e çevrilir.

**Hafta 1 — İskelet**

- [x] Demoyu `frontend/` klasörüne taşı; rol bazlı yönlendirme (`/app`, `/kitchen`, `/admin`) — klasör adı **`web/`** olarak kaldı (compose, Dockerfile ve README zaten bu adı kullanıyor); eski demo ekranları `(demo)` route grubunda aynı adreslerde duruyor; rol yönlendirmesi `src/proxy.ts`
- [x] `openapi-typescript` ile tip üretimi; `npm run mock` = Prism sahte sunucu — `npm run gen:api` → `src/lib/v1/schema.d.ts` (repoya girer, Docker derlemesi `contracts/`'a erişmez); `npm run mock` + `npm run dev:mock`
- [x] Ekranların kaba tel çerçevesi (wireframe) — `/app/abonelik`, `/app/hafta`, `/kitchen`, `/admin` "Taslak" sayfaları; **ekiple 15 dakikalık gözden geçirme bekliyor**

**Hafta 2 — Kullanıcı girişi**

- [x] Kayıt / giriş, JWT saklama — `/giris`, `/kayit`; JWT httpOnly çerezde, yalnızca Next.js sunucusu API'ye gönderir; süresi dolan oturum `/cikis?expired=1`
- [x] Adres sayfası: MapLibre haritasında pin → `PUT /me/address`; hizmet alanı dışındaysa açık uyarı — `/app/adres`, mutfak alanları haritada çerçeveli, pin sürüklenebilir
- [x] Tercih sayfası: alerjen onay kutuları + ayrı KVKK açık rıza onayı; ~~malzeme~~ **yemek** puanı 1–5 (Hafta 2 kararı) — `/app/tercihler`

**Hafta 3 — Haftalık deneyim**

- [ ] Abonelik günleri sayfası
- [ ] Haftalık sipariş ekranı: duruma göre görünüm (`DRAFT`'ta "cut-off'a kalan süre", `OPTIMIZED`'da "değiştir" butonu, `DELIVERED`'da puan ver)
- [ ] Değişim ekranı: alternatif yemekler, alerjen etiketleriyle

**Hafta 4 — Paneller ve gerçek API**

- [ ] Mutfak paneli: günlük üretim listesi (yemek, porsiyon, alerjenler), başlat / teslim edildi butonları
- [ ] Admin paneli: demodaki `HexMap` bileşeni (MapLibre + h3-js) ile talep ısı haritası (res 7/8 seçilebilir), hub hizmet alanı hücrelerinin çerçevesi, optimizasyon çalışmaları tablosu, "demo saatini ilerlet" butonu
- [ ] Mock'tan gerçek backend'e geçiş; uyumsuzlukları `openapi.yaml` üzerinden çöz

**Hafta 5 — Cila**

- [ ] PWA manifest, mobil düzen, yükleniyor/hata durumları
- [ ] Demo senaryosu ve rapor için ekran görüntüleri

**Dikkat:** H3 hücre ID'lerini daima metin olarak kullan; `h3-js` 4.x ile `cellToBoundary` çağrısı metin ID alır. Alınan ID'yi `Number()` ile asla çevirme.

**Teslimleri:** üç rolün ekranları, haritalı admin paneli, telefonda çalışan PWA.

## Kişi 3 — Coğrafi katman + optimizasyon

Kişi 3 "nerede" ve "ne pişecek" sorularının sahibidir: H3 SQL'leri ve durumsuz `/solve` servisi. Ara raporda çalışan benchmark modeli ve demodaki `optimize.ts` başlangıç noktasıdır; ilk hafta servis haline getirilir. EM ile en çok çalışan kişidir.

**Hafta 1 — Sözleşme ve iskelet**

- [ ] `solve.schema.json` ve `contracts/examples/` (küçük, orta, `INFEASIBLE` örnekleri)
- [ ] FastAPI iskeleti: `/health`, örnek yanıt dönen `/solve`
- [ ] postgis + h3-pg Docker imajının Dockerfile'ı; `CREATE EXTENSION h3` çalıştığını doğrula

**Hafta 2 — Coğrafi katman ve veri**

- [ ] `V200__geo_*.sql`: `address.h3_r9` üretilmiş sütunu, hub hücresi (res 8) etrafında `h3_grid_disk(k = serviceRing; demo: 8)` ile `service_area`
- [ ] View'lar: `v_demand_r7` / `v_demand_r8` (`h3_cell_to_parent` ile toplama), `v_uncovered_demand` (yoğun ama hiçbir hub alanına düşmeyen hücreler; EM'nin hub yeri seçimi modeline girdi)
- [x] Sentetik veri üretici: İstanbul'da 2 hub (Kadıköy, Şişli) çevresinde 200 kullanıcı, 30 yemek, malzeme ve alerjenler → `api/src/main/resources/seed/istanbul.json` (`scripts/seed-source/`). SQL seed (`R__seed_dev.sql`) kullanılmıyor; API bu JSON'u yüklüyor.

**Hafta 3 — Tam model**

- [ ] Alerjen ön filtresi + ağır alerji/hub bayrağı kuralı, malzeme puanlarından kullanıcı–yemek puanı (demodaki `optimize.ts` ile aynı kurallar; küçük veride iki sonuç karşılaştırılır)
- [ ] Kısıtlar: tek atama, `y ≤ x`, kapasite, en fazla çeşit, minimum parti, `recentDishIds` ile haftalık tekrar sınırı; amacın α/β dengesi
- [ ] Süre sınırı ve durum eşleme (`OPTIMAL`, `FEASIBLE`, `INFEASIBLE`)
- [ ] Testler: her çözümde alerjen ihlali = 0, `menu` porsiyon toplamı = atama sayısı

**Hafta 4 — Entegrasyon ve ölçüm**

- [ ] Backend'in gerçek çağrılarıyla uçtan uca çalışma; hataları Kişi 1 ile kapat
- [ ] 200 / 1.000 / 2.000 kullanıcıyla süre ölçümü, `optimization_run` kayıtlarından
- [ ] Kişi 2'ye ısı haritası veri biçimi için destek

**Hafta 5 — Rapor girdisi**

- [ ] Benchmark tablosu ve şekilleri güncelle; EM için α/β duyarlılık denemesi (3–4 değer)

**Teslimleri:** `/solve` servisi ve testleri, coğrafi migration ve view'lar, sentetik veri, benchmark sonuçları.

## Takvim ve entegrasyon noktaları

Plan 1 Aralık haftasından başlayan beş haftadır; final tarihi farklıysa haftalar kaydırılır, sıra değişmez.

| Hafta | Kişi 1 — Backend | Kişi 2 — Arayüzler | Kişi 3 — H3 + optimizasyon | Kapı |
| --- | --- | --- | --- | --- |
| 1 (1–7 Ara) | Şema + JWT, mock /solve | İskelet + tipler, mock | solve şeması, FastAPI iskelet | **G1:** sözleşmeler donduruldu |
| 2 (8–14 Ara) | Adres, tercih, abonelik API | Giriş + pin, tercih ekranı | H3 SQL, view, sentetik veri | — |
| 3 (15–21 Ara) | Durum makinesi + zamanlı işler | Abonelik, hafta, değişim ekranı | Tam ILP modeli + testler | **G2:** backend ↔ optimizer çalışır |
| 4 (22–28 Ara) | Değişim, mutfak, admin uçları | Mutfak, admin, H3 ısı haritası | Entegrasyon, süre ölçümü | **G3:** frontend gerçek API'de |
| 5 (29 Ara–4 Oca) | Uçtan uca test, demo reset | PWA, mobil, demo akışı | Benchmark, α/β denemesi | **G4:** demo hazır |

Kapılar birleştirme anlarıdır: G1'de `contracts/` donar; G2'de backend gerçek `/solve`'u çağırıp 200 kullanıcının menüsünü üretir; G3'te frontend mock'u bırakır ve tam haftalık döngü ekrandan oynanır; G4'te demo senaryosu baştan sona sorunsuz çalışır.

## Ortak kurallar ve riskler

Bir iş "bitti" sayılırsa: `main`'e birleşmiştir, CI yeşildir, testi vardır ve `docker compose up` ile başkasının bilgisayarında çalışır.

- **Toplantı:** haftada iki kez 15 dakika (Pazartesi plan, Perşembe engeller). Sözleşme değişikliği yalnızca bu toplantılarda konuşulur.
- **Sözleşme değişikliği:** önce `contracts/` PR'ı, üç onay; sonra kod. Örnek JSON'lar aynı PR'da güncellenir.
- **Gerçek kişisel veri yok:** prototipte yalnızca sentetik kullanıcı ve alerji verisi kullanılır.

| Risk | Erken belirti | Önlem |
| --- | --- | --- |
| h3-pg Docker imajına kurulmaz | 1. hafta `CREATE EXTENSION h3` hata verir | Kişi 3 ilk gün dener; olmazsa H3 hücresi Python'da hesaplanıp `address` tablosuna yazılır |
| Frontend gerçek API'ye geçerken kırılır | Mock ile gerçek yanıt farklı | CI'da sözleşme testi; backend `springdoc` çıktısı `openapi.yaml` ile karşılaştırılır |
| Optimizasyon döngüsü demoda yavaş | 200 kullanıcıda tek hub × gün 10 s'yi aşar | `timeLimitSec` 10'a düşürülür; `FEASIBLE` sonuç kabul edilir |
| EM parametreleri geç gelir | 3. haftada `model-params.yaml` hâlâ varsayılan | Varsayılanlar (demodaki α=8, β=1, min parti 3) ile devam; dosya değişince kod değişmez |
| Bir kişi geride kalır | Kilometre taşında mock hâlâ kullanılıyor | Mock'lar sunuma kadar çalışır durumda tutulur; demo parça parça da gösterilebilir |

**Açık sorular:** final teslim tarihi; değişim penceresinin kapanış saati (öneri: Cumartesi 12:00); EM'nin kesin α/β değerleri.
