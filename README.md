# YemekKapımda

Ankara için **haftalık ev yemeği aboneliği** prototipi. Klasik yemek siparişi değil: tercih topla → H3 ile huba bağla → az çeşitli menü üret → mutfağa porsiyon listesi ver.

## Çalıştırma

```bash
cd /Users/sanberk96/Desktop/food_delivery
npm install
npm run dev
```

Tarayıcı: [http://localhost:3000](http://localhost:3000)

Docker gerekmez. Veri `data/db.json` içinde SQLite’siz JSON olarak tutulur; ilk açılışta 2 hub ve sentetik Ankara talebi üretilir.

## Sunum akışı

1. **Özet** — modelin cümlesi
2. **H3 harita** — talep hücreleri, hub halkaları, Sincan’daki boşluk. Haritaya tıklayınca bekleme listesi pini
3. **Tercihler** — Ayşe Demir (süt alerjisi, ağır) / Mehmet Kaya (gluten)
4. Üstten **Haftalık optimizasyonu çalıştır**
5. **Mutfak** — her hub için çeşit + porsiyon
6. **Haftalık menü** — kullanıcı sadece o hub menüsünden değişir

## Docker ne zaman?

Şimdi değil. PDF’deki tam yığın (PostgreSQL + PostGIS + h3-pg, Spring, OR-Tools) için sonra Docker Compose eklenir. Bu parça sunum için kasıtlı olarak tek komutla ayağa kalkacak şekilde kesildi.
