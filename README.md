# YemekKapımda — tam yığın prototip
 
İstanbul için **haftalık Anadolu ev yemeği aboneliği**. Akış: tercih topla → H3 ile hub'a bağla → hub başına az çeşitli, alerjen-güvenli 5 günlük menü üret → mutfağa porsiyon listesi ver.
 
Bu sürüm, teknik yapılandırma belgesindeki (`docs/YemekKapimda_teknik_yapilandirma.pdf`) mimarinin çalışan prototipidir. Önceki tek-süreçli Next.js demosunun eski README'si `docs/README.old.md` içindedir.
 
## Çalıştırma
 
```bash
docker compose up --build
```
 
| Servis | Adres | Ne yapar |
|---|---|---|
| web | http://localhost:3000 | Next.js 16 (React 19) arayüzü, PWA manifest |
| api | http://localhost:8080 | Spring Boot 3.3 / Java 21 — iş kuralları, durum makinesi, iş kuyruğu |
| optimizer | http://localhost:8000/docs | FastAPI + Google OR-Tools CP-SAT — menü ve hub yeri (MCLP) |
| db | localhost:5432 (yk/yk) | PostgreSQL 16 + PostGIS + h3-pg |
 
İlk açılışta API, Flyway ile şemayı kurar ve `api/src/main/resources/seed/istanbul.json`'dan 2 hub (Kadıköy, Şişli), 5 aday mutfak, 30 yemek, 14 alerjen ve 200 sentetik İstanbul kullanıcısı yükler.
 
Uçtan uca duman testi (compose ayaktayken):
 
```bash
./scripts/smoke.sh
```
 
### Sunum akışı
 
1. **Özet** — sayılar ve yemek kataloğu (alerjenler malzemeden türetilir).
2. **H3 harita** — res 8 talep hücreleri, hub halkaları (`gridDisk`), kapsanmayan talep. **MCLP** ile Pendik/Kartal gibi adaylardan en iyisini CP-SAT seçer. Haritaya tıklamak bekleme listesine pin düşer.
3. **Tercihler** — Ayşe Demir (süt, ağır alerji) / Mehmet Kaya (gluten). 14 alerjen, KVKK açık rıza kutusu.
4. Üst çubuk: **Cut-off: kilitle ve optimize et** → hafta `LOCKED`, hub başına iş kuyruğa girer; sayfa kendini yeniler.
5. **Operasyon** — işler, çözücü istatistikleri (profil sayısı, kalite %, süre), bağımsız güvenlik doğrulaması, durum geçiş kaydı.
6. **Haftalık menü** — 5 gün; değişim penceresinde yalnızca o günün hub menüsündeki güvenli yemeklere geçiş.
7. **Mutfak** — hub × gün porsiyon listesi ve kapasite doluluğu. Üst çubuktan `CONFIRMED → IN_PRODUCTION → DELIVERED`.
 
## Kimlik doğrulama ve API v1 (Kişi 1 · Hafta 1)
 
Sözleşme: `contracts/openapi.yaml` (`x-status: implemented | planned`). Yeni uçlar `/api/v1` altında ve JWT ister;
eski `/api/...` demo uçları yalnızca `YK_DEMO_MODE=true` iken açık kalır. Compose varsayılanı yerel demo modudur; portlar yalnızca localhost üzerinde yayınlanır.
 
| Uç nokta | Kim |
|---|---|
| `POST /api/v1/auth/register` · `POST /api/v1/auth/login` | herkes → `accessToken` |
| `GET /api/v1/auth/me` | giriş yapmış herkes |
| `GET /api/v1/admin/accounts` | ADMIN |
| `GET /api/v1/{allergens,ingredients,dishes}` · `GET /api/v1/consents/health-data` | herkes (giriş gerekmez) |
| `GET/PUT /api/v1/me/address` · `/me/preferences` · `/me/subscription` | USER |
 
Kullanıcı akışı: kayıt → `PUT /me/address` (ilk adres kullanıcı kaydını açar; hizmet alanındaysa abone, değilse bekleme
listesi) → `PUT /me/preferences` (alerji varsa `consent: true` + `consentVersion` zorunlu; onay tarih ve metin sürümüyle
`consent` tablosuna yazılır, geri çekilirse alerji verisi silinir) → `PUT /me/subscription` (MON–FRI).
 
Demo modunda (`YK_DEMO_MODE=true`) şu hesaplar otomatik açılır, şifre `demo12345` (`YK_DEMO_PASSWORD`):
`admin@yemekkapimda.test` (ADMIN), `mutfak.kadikoy@…`, `mutfak.sisli@…` (KITCHEN), `selen@…`, `mehmet@…`, `elif@…` (USER); liste `YK_DEMO_USERS` ile değiştirilir.
 
```bash
TOKEN=$(curl -s -X POST localhost:8080/api/v1/auth/login -H 'content-type: application/json' \
  -d '{"email":"admin@yemekkapimda.test","password":"demo12345"}' | python3 -c 'import json,sys;print(json.load(sys.stdin)["accessToken"])')
curl -s localhost:8080/api/v1/admin/accounts -H "Authorization: Bearer $TOKEN"
```
 
- Yetki kuralı uç noktanın üstündeki `@Access(Role...)` ek açıklamasıyla verilir; `/api/v1` altında kuralı olmayan uç nokta
  kapalıdır (403 `MISSING_ACCESS_RULE`), yani yeni bir uç nokta yanlışlıkla açık kalmaz.
- Şifreler PBKDF2-HMAC-SHA256 (600.000 iterasyon, kullanıcı başına tuz); JWT HS256. İkisi de JDK ile, ek kütüphane yok.
- Gizli değerler `.env` dosyasından okunur: `cp .env.example .env` ve anahtarları `openssl rand -base64 48` ile üretin.
 
**Python olmadan backend geliştirme:** `OPTIMIZER_MODE=mock docker compose up db api` — API, Python servisine gitmeden
`MockOptimizer` ile kurallara uyan (alerjen, ağır alerji/hub, günde tek yemek) basit bir menü üretir. Gerçek çözümün örneği:
`contracts/examples/menu-solve-response-small.json`.
 
## Rol ekranları (Kişi 2 · Hafta 1–2)
 
| Adres | Kim | Durum |
|---|---|---|
| `/giris`, `/kayit` | herkes | hazır |
| `/app` (özet), `/app/adres`, `/app/tercihler` | USER | hazır — gerçek `/api/v1` |
| `/app/abonelik`, `/app/hafta` | USER | hazır — abonelik, menü, değişim, teslim puanı |
| `/kitchen` | KITCHEN, ADMIN | hazır — günlük üretim, başlat / teslim |
| `/admin` | ADMIN | hazır — işler, H3 res 7/8, demo ilerletme ve sıfırlama |
 
`/` girişsiz, bilgi amaçlı tanıtım sayfasıdır (nasıl çalışır, alerji güvenliği, yemekler, bölgeler; giriş yapmışsa "Hesabıma git"). Eski demo ekranları — sunumda tüm
sistemi giriş yapmadan oynatmak için — `/demo` (özet), `/harita`, `/tercihler`, `/menu`, `/mutfak`, `/operasyon` adreslerinde.
 
- **Tipler sözleşmeden üretilir:** `contracts/openapi.yaml` değişince `cd web && npm run gen:api` (çıktı `src/lib/v1/schema.d.ts`, repoya girer).
- **Backend olmadan geliştirme:** bir terminalde `npm run mock` (Prism, port 4010), diğerinde `npm run dev:mock`.
- Oturum: JWT httpOnly çerezde; tarayıcıdaki JavaScript okuyamaz, API'ye yalnızca Next.js sunucusu gönderir. https arkasında
  `COOKIE_SECURE=true` verin.
 
## Mimari
 
```
Tarayıcı ──► web (Next.js, Server Components + Server Actions)
                │  API_URL (yalnızca sunucu tarafı; tarayıcı API'ye doğrudan gitmez)
                ▼
             api (Spring Boot) ──► db (PostgreSQL + PostGIS + h3-pg)
                │   • hafta durum makinesi (iyimser kilit + denetim kaydı)
                │   • DB tabanlı iş kuyruğu (FOR UPDATE SKIP LOCKED, yeniden deneme, geri çekilme)
                │   • ShedLock'lu cut-off zamanlayıcısı (Perşembe 23:59, Europe/Istanbul)
                │   • SafetyValidator: optimizer çıktısını bağımsız denetler
                ▼
             optimizer (FastAPI + OR-Tools CP-SAT, durumsuz → yatay ölçeklenir)
```
 
| Klasör | İçerik |
|---|---|
| `web/` | Arayüz. `src/lib/api.ts` sunucu tarafı istemci, `src/lib/actions.ts` Server Actions |
| `api/` | Spring Boot. Şema: `src/main/resources/db/migration/` |
| `optimizer/` | `app/menu.py` (menü CP-SAT + açgözlü yedek + doğrulayıcı), `app/mclp.py` (hub yeri) |
| `db/` | PostGIS imajı + h3-pg eklentisi |
| `scripts/` | `smoke.sh`, `export-seed.ts` (eski demo verisini API seed JSON'una çevirir) |
 
### Optimizasyon modeli (hub × gün)
 
- **Kısıtlar (sert):** alerjen güvenliği; ağır alerjide hub'ın işlediği alerjen de yasak; günlük kapasite; günlük en fazla 4 çeşit; haftalık menü en fazla 8 çeşit; bir yemek açıldıysa en az 3 porsiyon (min-batch); aynı yemek kullanıcıya haftada en fazla 2 kez.
- **Amaç:** Σ beğeni puanı − çeşit cezası.
- **Ölçek:** aynı alerji + puan vektörüne sahip kullanıcılar **profil** olarak birleştirilir; değişken sayısı kullanıcıyla değil profille büyür. Hafta günlere ayrıştırılır, her gün ayrı CP-SAT modeli.
- **Dayanıklılık:** açgözlü çözüm CP-SAT'a ipucu olarak verilir ve süre dolarsa yedek olarak kullanılır; model INFEASIBLE ise min-batch gevşetilir. Sonuç `OK | DEGRADED | FAILED`.
- **Derinlemesine savunma:** hem optimizer hem API (Java `SafetyValidator`) atamayı bağımsız doğrular; güvenlik ihlali varsa sonuç yazılmaz.
 
### KVKK
 
Alerji = sağlık verisi (özel nitelikli kişisel veri). Ayrı `user_health` tablosunda AES-256-GCM ile şifreli saklanır, açık rıza zaman damgası tutulur; rıza yoksa API `400 CONSENT_REQUIRED` döner. Optimizer'a kullanıcı kimliği değil takma ad (`p0`, `p1`…) gider. Demo anahtarı compose dosyasındadır — üretimde gizli yönetiminden gelmelidir.
 
## Belgeyle prototip arasında çözülen çelişkiler
 
| Konu | Belgede / eski kodda | Prototipte | Neden |
|---|---|---|---|
| Hub halkası | belge k=2–3, kod `SERVICE_RING=8` | varsayılan **k=4** (≈3,7 km), hub başına ayarlanır | Seed verisinde ölçüldü: kapsanmayan kullanıcı k=2→83, 3→69, **4→57**, 5→49, 8→36. k=8 (~7 km) ev yemeği teslim süresi için fazla geniş; k=2–3 talebin çoğunu dışarıda bırakıyordu. |
| Menü birimi | eski kod: kullanıcı başına haftada 1 yemek | 5 gün × kullanıcı | İş modeli haftalık abonelik. |
| Kapasite | eski kod: kapasite aşılırsa yine de atıyordu | sert kısıt; taşan kullanıcı `KAPASITE_DOLU` | Mutfak fiziksel kapasitesi pazarlık konusu değil. |
| Alerjen listesi | katalogda 8 alerjen | TGK/AB'nin **14** alerjeni | Yasal zorunluluk. |
| Çözücü | eski kod: kaba kuvvet kombinasyon | CP-SAT + profil birleştirme + açgözlü yedek | Kaba kuvvet çeşit sayısıyla üstel büyür. |
| h3-pg / PostGIS | belgede zorunlu | **opsiyonel** | Çekirdek şema eklentisiz çalışır; H3 Java'da (`com.uber:h3`) hesaplanır. Eklentiler varsa `R__geo_analytics.sql` ek görünümleri kurar. Yönetilen PostgreSQL'lerde h3-pg her zaman bulunmayabilir. |
| Haftalık atama tablosu | — | `meal_assignment` hafta bazlı LIST bölümleme | Eski haftalar tek komutla arşivlenir/silinir; sorgular tek bölüme iner. |
| Harita worker'ı | eski kod | MapLibre worker'ı `public/` altına kopyalanıp `setWorkerUrl` ile verilir | MapLibre v6 worker'ı `import.meta.url`'e göre arar; Turbopack dosya adını hash'lediği için üretim derlemesinde harita boş kalıyordu. |
| Fontlar | `next/font/google` | `@fontsource-variable/*` (self-host) | Derleme sırasında Google Fonts erişimi gerekmez; Docker derlemesi ağ kısıtlı ortamda da çalışır. |
 
## Geliştirme (servisleri tek tek)
 
```bash
# db
docker compose up db
# optimizer
cd optimizer && pip install -r requirements.txt -r requirements-dev.txt && pytest -q && uvicorn app.main:app --reload
# api
cd api && mvn spring-boot:run
# web
cd web && npm install && API_URL=http://localhost:8080 npm run dev
```
 
## Ölçekleme notları
 
- **optimizer** durumsuzdur; `docker compose up --scale optimizer=N` ile çoğaltılır (port eşlemesi kaldırılıp önüne yük dengeleyici konur). İşler hub başına bağımsız olduğundan paralellik `JOB_CONCURRENCY` ile artar.
- **api** birden çok kopya çalışabilir: iş kuyruğu `SKIP LOCKED` ile, cut-off ShedLock ile tek seferlik.
- Darboğaz menü çözümü değil, cut-off anındaki toplu iş: hub sayısı × gün başına süre sınırı (`OPTIMIZER_TIME_LIMIT_SEC`).
 

### Yerel demo doğrulaması

- Abone olarak iki gün seçin, admin panelinden haftayı kilitleyin, yalnızca seçilen günlere yemek atandığını kontrol edin.
- Uygun alternatif varsa yemeği değiştirin, ardından menüyü mutfağa gönderin.
- İlgili mutfakta bir günü üretime alıp teslim edin; diğer mutfak ve günler değişmemeli.
- Abone yalnızca teslim edilen öğünü 1–5 arasında puanlayabilir. Puan yenilemede korunmalı, aynı öğünün puanı güncellenebilmelidir.
- Demo modu kapalıyken eski demo API uçları 403 vermelidir. Bu ayar demo ekranlarını devre dışı bırakır; mevcut demo hesaplarını silmez. Gerçek dağıtım için ayrı gizli anahtarlar, hesaplar ve güvenlik incelemesi gerekir.
