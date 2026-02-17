#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3000}"
PROJECT_ID="${PROJECT_ID:-1}"
PERIOD_ID="${PERIOD_ID:-1}"

echo "1) Create or fetch draft submission"
CREATE_RESPONSE=$(curl -sS -X POST "$BASE_URL/api/projects/$PROJECT_ID/periods/$PERIOD_ID/submission")
echo "$CREATE_RESPONSE"
SUBMISSION_ID=$(echo "$CREATE_RESPONSE" | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>{const j=JSON.parse(d);process.stdout.write(String(j.data.id));});')

echo "2) Save parameter values"
SAVE_PAYLOAD='{
  "values": [
    {"projectParameterId": 1, "plannedValue": 120, "actualValue": 100, "executedQty": 90, "remainingQty": 30, "percentComplete": 75, "crewCount": 7, "isApplicable": true},
    {"projectParameterId": 2, "plannedValue": 200, "actualValue": 180, "executedQty": 160, "remainingQty": 40, "percentComplete": 80, "crewCount": 8, "isApplicable": true}
  ]
}'
curl -sS -X POST "$BASE_URL/api/submissions/$SUBMISSION_ID/save" \
  -H "Content-Type: application/json" \
  -d "$SAVE_PAYLOAD"

echo

echo "3) Submit"
curl -sS -X POST "$BASE_URL/api/submissions/$SUBMISSION_ID/submit"
echo

echo "4) Lock"
curl -sS -X POST "$BASE_URL/api/submissions/$SUBMISSION_ID/lock"
echo

echo "5) Fetch submission"
curl -sS "$BASE_URL/api/submissions/$SUBMISSION_ID"
echo
