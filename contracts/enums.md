# Sabit listeler

Sözleşme kuralı: var olan kodu silmek veya adını değiştirmek üç onay ister.

## Alerjenler

Kataloğun kullandığı 8 kod (yemek malzemelerinden türetilir):

`gluten`, `sut`, `yumurta`, `fistik`, `kabuklu_yemis`, `susam`, `balik`, `kabuklu_deniz`

Seed ayrıca TGK/AB 14'lüsünün kalanını listeler (yemeklerde henüz bağlanmamış olabilir):
`kereviz`, `hardal`, `soya`, `sulfit`, `aci_bakla`, `yumusakca`

## Günler

`MON` … `SUN`. Menü çözümü varsayılan 5 teslim günü (Pzt–Cum).

## Tercih puanı

1–5 tamsayı. Puanlanmamış malzeme/yemek = `neutralScore` (varsayılan 30, yani 3×10).

## Optimizer durumları (`POST /v1/menu/solve`)

`OK` | `DEGRADED` | `FAILED`

Günlük CP-SAT durumları: `OPTIMAL`, `FEASIBLE`, `INFEASIBLE`, `GREEDY`, ve yedek birleşimleri.

## MCLP durumları (`POST /v1/hubs/mclp`)

OR-Tools `StatusName`: `OPTIMAL`, `FEASIBLE`, `INFEASIBLE`, `UNKNOWN`, …

## Haftalık sipariş (backend, Kişi 1)

`DRAFT` → `LOCKED` → `OPTIMIZED` → `CONFIRMED` → `IN_PRODUCTION` → `DELIVERED`; ayrıca `CANCELLED`.
