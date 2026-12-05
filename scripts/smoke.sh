#!/usr/bin/env bash
# Uçtan uca duman testi: docker compose up sonrası haftalık döngüyü API üzerinden koşturur.
#   ./scripts/smoke.sh [on|off]   (varsayılan API http://localhost:8080)
#     on  (varsayılan): cut-off yapılır → optimize → menü, değişim, mutfak, onay da test edilir
#     off: cut-off yapılmaz; hafta tercih döneminde (DRAFT) kalır, sadece kilit öncesi adımlar test edilir
set -euo pipefail
CUTOFF=${1:-${CUTOFF:-on}}
case "$CUTOFF" in
  on|off) ;;
  *) echo "kullanım: $0 [on|off]  (cut-off yapılsın mı; varsayılan on)" >&2; exit 2 ;;
esac
API=${API:-http://localhost:8080}
USER_ID=${USER_ID:-user-selen}
j() { python3 -c "import json,sys; d=json.load(sys.stdin); print(eval(sys.argv[1]))" "$1"; }
step() { printf '\n▶ %s\n' "$*"; }

step "Sağlık"
curl -fsS "$API/actuator/health" | j 'd["status"]'
curl -fsS "$API/api/ops/system" | j '"optimizer=" + str(d["optimizerUp"]) + " ext=" + str(d["dbExtensions"])'

step "Demo sıfırla + hafta"
curl -fsS -X POST "$API/api/demo/reset" >/dev/null
curl -fsS "$API/api/weeks/current" | j 'd["week"]["id"] + " " + d["week"]["status"]'

step "Kimlik doğrulama (/api/v1, JWT)"
PASS=${DEMO_PASSWORD:-demo12345}
login() { curl -fsS -X POST "$API/api/v1/auth/login" -H 'content-type: application/json' \
  -d "{\"email\":\"$1\",\"password\":\"$PASS\"}" | j 'd["accessToken"]'; }
code=$(curl -s -o /dev/null -w '%{http_code}' "$API/api/v1/auth/me")
echo "belirteçsiz /auth/me → HTTP $code"; [ "$code" = 401 ]
ADMIN_TOKEN=$(login admin@yemekkapimda.test)
curl -fsS "$API/api/v1/admin/accounts" -H "Authorization: Bearer $ADMIN_TOKEN" \
  | j 'str(len(d)) + " hesap, roller: " + ", ".join(sorted(set(x["role"] for x in d)))'
USER_TOKEN=$(login selen@yemekkapimda.test)
curl -fsS "$API/api/v1/auth/me" -H "Authorization: Bearer $USER_TOKEN" | j 'd["role"] + " " + str(d.get("userId"))'
code=$(curl -s -o /dev/null -w '%{http_code}' "$API/api/v1/admin/accounts" -H "Authorization: Bearer $USER_TOKEN")
echo "USER, admin ucunda → HTTP $code"; [ "$code" = 403 ]

step "Yeni kullanıcı: kayıt → adres → tercih (KVKK) → abonelik (/api/v1/me)"
EMAIL="smoke-$(date +%s)@yemekkapimda.test"
NEW_TOKEN=$(curl -fsS -X POST "$API/api/v1/auth/register" -H 'content-type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"smoke-sifre-1\",\"displayName\":\"Duman Testi\"}" | j 'd["accessToken"]')
AUTH="Authorization: Bearer $NEW_TOKEN"
code=$(curl -s -o /dev/null -w '%{http_code}' "$API/api/v1/me/preferences" -H "$AUTH")
echo "adres girmeden tercih → HTTP $code"; [ "$code" = 409 ]
curl -fsS -X PUT "$API/api/v1/me/address" -H "$AUTH" -H 'content-type: application/json' \
  -d '{"lat":40.9903,"lng":29.0290,"neighborhood":"Kadıköy"}' \
  | j 'd["source"] + " hub=" + str(d.get("hubId")) + " r8=" + d["h3R8"]'
CV=$(curl -fsS "$API/api/v1/consents/health-data" | j 'd["version"]')
code=$(curl -s -o /dev/null -w '%{http_code}' -X PUT "$API/api/v1/me/preferences" -H "$AUTH" -H 'content-type: application/json' \
  -d '{"allergens":["sut"],"severeAllergy":false,"consent":false}')
echo "alerji, rıza yok → HTTP $code"; [ "$code" = 400 ]
curl -fsS -X PUT "$API/api/v1/me/preferences" -H "$AUTH" -H 'content-type: application/json' \
  -d "{\"allergens\":[\"sut\"],\"severeAllergy\":false,\"consent\":true,\"consentVersion\":\"$CV\"}" \
  | j '"alerjiler=" + str(d["allergens"]) + " rıza=" + str(d["consent"]) + " sürüm=" + str(d.get("consentVersion"))'
curl -fsS -X PUT "$API/api/v1/me/subscription" -H "$AUTH" -H 'content-type: application/json' \
  -d '{"days":["MON","WED","FRI"],"mealsPerDay":1}' | j '"günler=" + ",".join(d["days"]) + " durum=" + d["status"]'
code=$(curl -s -o /dev/null -w '%{http_code}' -X PUT "$API/api/v1/me/subscription" -H "$AUTH" -H 'content-type: application/json' \
  -d '{"days":["SAT"],"mealsPerDay":1}')
echo "cumartesi → HTTP $code"; [ "$code" = 400 ]

step "Tercih güncelle (KVKK rızası olmadan → 400 beklenir)"
code=$(curl -s -o /dev/null -w '%{http_code}' -X PUT "$API/api/users/$USER_ID/preferences" -H 'content-type: application/json' \
  -d '{"allergies":["sut"],"severe":false,"likes":{},"consent":false}')
echo "HTTP $code"; [ "$code" = 400 ]

if [ "$CUTOFF" = off ]; then
  step "Cut-off atlandı (off) — hafta tercih döneminde kalıyor"
  curl -fsS "$API/api/weeks/current" | j 'd["week"]["id"] + " " + d["week"]["status"]'
  step "MCLP (k=1)"
  curl -fsS -X POST "$API/api/geo/mclp?k=1&ring=4" | j 'd["status"] + " seçilen=" + str([s["id"] for s in d["selected"]]) + " kapsanmayan " + str(d["uncoveredWeightBefore"]) + "→" + str(d["uncoveredWeightAfter"])'
  echo; echo "✓ duman testi tamam (cut-off yok)"
  exit 0
fi

step "Cut-off: kilitle → işler kuyrukta"
curl -fsS -X POST "$API/api/weeks/current/lock" | j 'd'

step "OPTIMIZED bekleniyor"
for i in $(seq 1 60); do
  s=$(curl -fsS "$API/api/weeks/current" | j 'd["week"]["status"]')
  [ "$s" = OPTIMIZED ] && break
  sleep 1
done
echo "durum: $s"; [ "$s" = OPTIMIZED ]
curl -fsS "$API/api/weeks/current" | j '"\n".join(x["hubId"] + ": " + x["status"] + "/" + str(x.get("resultStatus")) + " kalite=" + str(x.get("stats", {}).get("qualityPct")) + " güvenli=" + str(x.get("validation", {}).get("ok")) for x in d["jobs"])'

step "Kullanıcı menüsü"
MENU=$(curl -fsS "$API/api/weeks/current/menu?userId=$USER_ID")
echo "$MENU" | j '"\n".join(x["day"]["name"] + ": " + str((x.get("assigned") or {}).get("name")) for x in d["days"])'

step "Değişim (ilk güvenli alternatif)"
ALT=$(echo "$MENU" | j 'next((str(x["day"]["day"]) + " " + o["dishId"] for x in d["days"] if x.get("assigned") for o in x["options"] if o["safe"] and o["dishId"] != x["assigned"]["dishId"]), "")')
if [ -n "$ALT" ]; then
  set -- $ALT
  curl -s -X POST "$API/api/weeks/current/swap" -H 'content-type: application/json' -d "{\"userId\":\"$USER_ID\",\"day\":$1,\"dishId\":\"$2\"}" | head -c 300; echo
else echo "alternatif yok"; fi

step "Mutfak listesi"
curl -fsS "$API/api/weeks/current/kitchen" | j '"\n".join(h["name"] + ": " + ", ".join(str(x["total"]) for x in h["days"]) for h in d)'

step "MCLP (k=1)"
curl -fsS -X POST "$API/api/geo/mclp?k=1&ring=4" | j 'd["status"] + " seçilen=" + str([s["id"] for s in d["selected"]]) + " kapsanmayan " + str(d["uncoveredWeightBefore"]) + "→" + str(d["uncoveredWeightAfter"])'

step "Durum: mutfağa onay"
# Kişi 3'ün kapısı: minimum partinin altında yemek varsa önce admin onayı gerekir.
if [ "$(curl -fsS "$API/api/weeks/current" | j 'len(d.get("shortBatches") or [])')" != "0" ]; then
  curl -fsS -X POST "$API/api/weeks/current/batch-approval" >/dev/null && echo "kısa parti istisnası onaylandı"
fi
curl -fsS -X POST "$API/api/weeks/current/transition" -H 'content-type: application/json' -d '{"to":"CONFIRMED"}' | j 'd["week"]["status"]'
echo; echo "✓ duman testi tamam"
