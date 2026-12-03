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

## Roller (JWT `role` alanı, Kişi 1)

| Rol | Kim | Erişir |
| --- | --- | --- |
| `USER` | Abone. Kayıt (`POST /api/v1/auth/register`) her zaman bu rolü verir | `/api/v1/me/**` |
| `KITCHEN` | Hub mutfağı; hesap bir hub'a bağlıdır (`hubId`) | `/api/v1/kitchen/**` |
| `ADMIN` | Operasyon | `/api/v1/admin/**` ve `/api/v1/kitchen/**` |

KITCHEN ve ADMIN hesaplarını yalnızca yönetim açar (demo modunda seed oluşturur).

## Kimlik doğrulama hata kodları (`application/problem+json` → `code`)

| HTTP | `code` | Anlamı |
| --- | --- | --- |
| 400 | `INVALID_EMAIL`, `WEAK_PASSWORD`, `VALIDATION` | Kayıt/giriş gövdesi geçersiz |
| 401 | `INVALID_CREDENTIALS` | E-posta veya şifre hatalı (hangisi olduğu söylenmez) |
| 401 | `UNAUTHENTICATED` | Belirteç yok, geçersiz ya da süresi dolmuş → yeniden giriş |
| 403 | `FORBIDDEN` | Giriş var ama rol yetmiyor |
| 409 | `EMAIL_TAKEN` | Bu e-posta ile hesap var |

## Kullanıcı verisi hata kodları (Hafta 2)

| HTTP | `code` | Anlamı |
| --- | --- | --- |
| 409 | `ADDRESS_REQUIRED` | Hesap henüz adres girmedi (`PUT /me/address`) |
| 400 | `CONSENT_REQUIRED` | Alerji gönderildi ama KVKK açık rızası yok |
| 409 | `CONSENT_OUTDATED` | Rıza metni değişti; `GET /consents/health-data` ile güncel sürüm alınıp yeniden onaylanmalı |
| 409 | `PREFERENCES_LOCKED` | Hafta DRAFT değil; tercih değiştirilemez |
| 409 | `SUBSCRIPTION_LOCKED` | Hafta DRAFT değil; abonelik günleri değiştirilemez |
| 400 | `UNKNOWN_ALLERGEN`, `UNKNOWN_DISH`, `INVALID_SCORE` | Katalogda olmayan kimlik veya 1–5 dışı puan |
| 400 | `INVALID_DAYS`, `MEALS_PER_DAY_UNSUPPORTED` | Günler MON–FRI, tekrarsız, en az bir; günde yalnızca 1 öğün |

## Rıza metni sürümleri

| `kind` | Güncel sürüm |
| --- | --- |
| `HEALTH_DATA` | `kvkk-saglik-v1` |

