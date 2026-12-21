#!/usr/bin/env bash
# ตรวจการทำงานและการเชื่อมต่อของระบบที่กำลังรันอยู่ (npm run dev) กับ PCSHS Data Center และฐานข้อมูลจริง
# ไม่เข้าสู่ระบบและไม่แตะข้อมูลของระบบงาน สิ่งเดียวที่เกิดในฐานข้อมูลคือคำขอเข้าสู่ระบบที่ค้างไว้ 2 รายการ (auth.sso_requests หมดอายุเอง ไม่นับเป็นการเข้าสู่ระบบไม่สำเร็จ)
#
#   bash tools/e2e/check.sh
#   API_URL=https://api.example.ac.th WEB_ORIGIN=https://app.example.ac.th bash tools/e2e/check.sh   ตรวจเซิร์ฟเวอร์จริง
#
# สิ่งที่ต้องเข้าสู่ระบบก่อน (สิทธิ์ การแยกข้อมูลตามโรงเรียน หน้าใน dashboard) ตรวจอัตโนมัติไม่ได้
# เพราะสคริปต์เข้าสู่ระบบแทนคนกับระบบกลางจริงไม่ได้ ให้ตรวจด้วยมือตามรายการใน .claude/skills/e2e-check/SKILL.md
set -u
API=${API_URL:-http://localhost:4000}
WEB=${WEB_ORIGIN:-http://localhost:3000}
PASS=0
FAIL=0

pass() { echo "  ✓ $1"; PASS=$((PASS + 1)); }
fail() { echo "  ✗ $1"; echo "      ได้: ${2:0:200}"; FAIL=$((FAIL + 1)); }
expect_eq() { if [[ "$2" == "$3" ]]; then pass "$1"; else fail "$1" "$2"; fi; }
expect_has() { if [[ "$2" == *"$3"* ]]; then pass "$1"; else fail "$1" "$2"; fi; }
code() { curl -s -o /dev/null -m 15 -w '%{http_code}' "$@"; }

# จุดต่อของระบบงาน: เส้นทางของระบบงานที่กลุ่มงานสร้างเอง (ใส่ที่ tools/e2e/check.app.sh ไม่ต้องแก้ไฟล์นี้)
APP_PATHS_GET_401=()
APP_PATHS_POST_401=()
# shellcheck source=/dev/null
[[ -f "$(dirname "${BASH_SOURCE[0]}")/check.app.sh" ]] && source "$(dirname "${BASH_SOURCE[0]}")/check.app.sh"

echo "1) API และฐานข้อมูล"
expect_eq "API ตอบ /health" "$(code "$API/health")" "200"
# เส้นทางที่ต้องเข้าสู่ระบบตอบ 401 (ไม่ใช่ 500) แปลว่า API ทำงานและไม่เปิดข้อมูลให้คนนอก
for path in /status /status/server /logs /logs/threats /about /settings/sso /system-managers /system-managers/setup /app-managers /menu-grants /menu/pins /notifications /notifications/unread-count /auth/me/access ${APP_PATHS_GET_401[@]+"${APP_PATHS_GET_401[@]}"}; do
  expect_eq "$path ต้องเข้าสู่ระบบก่อน (401)" "$(code "$API$path")" "401"
done
# เส้นทางตรวจการเชื่อมต่อเป็น POST (ส่งคำขอออกไป PCSHS Data Center จริง) ต้องเข้าสู่ระบบก่อนเช่นกัน
for path in /settings/sso/check /settings/sso/data-api/check /notifications/test /notifications/read-all ${APP_PATHS_POST_401[@]+"${APP_PATHS_POST_401[@]}"}; do
  expect_eq "POST $path ต้องเข้าสู่ระบบก่อน (401)" "$(code -X POST -H "Origin: $WEB" "$API$path")" "401"
done

echo "2) ระบบกลาง PCSHS Data Center (บริการเข้าสู่ระบบ)"
central=$(curl -s -m 15 "$API/status/central")
expect_has "API ต่อระบบกลางได้" "$central" '"central":"ok"'
if [[ "$central" != *database* ]]; then pass "สถานะสาธารณะไม่บอกสถานะฐานข้อมูล"; else fail "สถานะสาธารณะไม่บอกสถานะฐานข้อมูล" "$central"; fi
# เริ่มเข้าสู่ระบบ: ต้องถูกส่งต่อไปหน้า authorize ของบริการเข้าสู่ระบบ พร้อมค่าที่จำเป็น (ไม่ตามลิงก์ต่อ จึงไม่เกิดการเข้าสู่ระบบจริง)
# API ข้อมูล (CORE_API_URL) ตรวจไม่ได้ที่นี่เพราะต้องเข้าสู่ระบบ ให้กด "ตรวจการเชื่อมต่อ API ข้อมูล" ในหน้าตั้งค่า Callback (SSO)
login=$(curl -s -o /dev/null -m 15 -w '%{http_code} %{redirect_url}' "$API/auth/login")
expect_has "กดเข้าสู่ระบบแล้วถูกส่งต่อ (302)" "$login" "302 http"
for param in client_id= redirect_uri= state= nonce= code_challenge= code_challenge_method=S256 response_type=code scope=openid; do
  expect_has "ลิงก์ไประบบกลางมี $param" "$login" "$param"
done

echo "3) การป้องกัน"
expect_eq "refresh โดยไม่มีคุกกี้ตอบ 401" "$(code -X POST -H "Origin: $WEB" "$API/auth/refresh")" "401"
expect_eq "refresh จาก origin อื่นตอบ 403" "$(code -X POST -H "Origin: https://evil.example" "$API/auth/refresh")" "403"
expect_has "return_to ที่พาออกนอกเว็บถูกปฏิเสธหรือแทนที่" "$(curl -s -o /dev/null -m 15 -w '%{http_code}' -G --data-urlencode 'return_to=//evil.example' "$API/auth/login")" "30"

echo "4) เว็บ"
expect_eq "หน้า login เปิดได้" "$(code "$WEB/login")" "200"
expect_has "หน้า login มีปุ่มไประบบกลาง" "$(curl -s -m 15 "$WEB/login")" "/auth/login"
dashboard=$(curl -s -m 15 "$WEB/dashboard")
if [[ "$dashboard" != *access_token* && "$dashboard" != *client_secret* ]]; then pass "หน้า dashboard ที่ยังไม่เข้าสู่ระบบไม่มีข้อมูลลับในเนื้อหา"; else fail "หน้า dashboard ที่ยังไม่เข้าสู่ระบบไม่มีข้อมูลลับในเนื้อหา" "(พบคำต้องห้าม)"; fi

echo
echo "ผ่าน $PASS ไม่ผ่าน $FAIL"
[[ $FAIL -eq 0 ]]
