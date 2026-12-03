#!/usr/bin/env bash
# Uçtan uca duman testi: docker compose up sonrası haftalık döngüyü API üzerinden koşturur.
#   ./scripts/smoke.sh            (varsayılan API http://localhost:8080)
set -euo pipefail
API=${API:-http://localhost:8080}
USER_ID=${USER_ID:-user-ayse}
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
USER_TOKEN=$(login ayse@yemekkapimda.test)
curl -fsS "$API/api/v1/auth/me" -H "Authorization: Bearer $USER_TOKEN" | j 'd["role"] + " " + str(d.get("userId"))'
code=$(curl -s -o /dev/null -w '%{http_code}' "$API/api/v1/admin/accounts" -H "Authorization: Bearer $USER_TOKEN")
echo "USER, admin ucunda → HTTP $code"; [ "$code" = 403 ]

step "Tercih güncelle (KVKK rızası olmadan → 400 beklenir)"
code=$(curl -s -o /dev/null -w '%{http_code}' -X PUT "$API/api/users/$USER_ID/preferences" -H 'content-type: application/json' \
  -d '{"allergies":["sut"],"severe":false,"likes":{},"consent":false}')
echo "HTTP $code"; [ "$code" = 400 ]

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
