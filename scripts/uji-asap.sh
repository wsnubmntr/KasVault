#!/usr/bin/env bash
# Uji asap produksi. Hanya membaca, tidak mengubah data.
# Pemakaian: bash scripts/uji-asap.sh https://nama-produk.onrender.com
set -u
URL="${1:?isi URL produksi, misalnya https://nama-produk.onrender.com}"
URL="${URL%/}"
HOST="${URL#https://}"
GAGAL=0

periksa() { # nama, hasil, pola yang diharapkan
  if grep -qiE "$3" <<<"$2"; then
    echo "LULUS  $1"
  else
    echo "GAGAL  $1 (diharapkan: $3)"
    GAGAL=1
  fi
  sed 's/^/       /' <<<"$2"
}

# Paket gratis dapat tidur; permintaan pertama menunggu sampai aktif.
KESEHATAN=$(curl -s -m 120 -w ' [%{http_code}]' "$URL/api/health")
PENGALIHAN=$(curl -sI -m 30 "http://$HOST" | tr -d '\r' | grep -iE '^HTTP|^location')
HEADER=$(curl -sI -m 30 "$URL/masuk" | tr -d '\r')

periksa "Health check" "$KESEHATAN" '"status":"ok".*\[200\]'
periksa "HTTP dialihkan ke HTTPS" "$(tr '\n' ' ' <<<"$PENGALIHAN")" ' 30[18] .*location: https://'
periksa "HTTPS berhasil" "$(head -1 <<<"$HEADER")" ' 200'
periksa "Header HSTS" "$(grep -i '^strict-transport-security' <<<"$HEADER")" 'max-age='
periksa "Header CSP" "$(grep -i '^content-security-policy' <<<"$HEADER")" "default-src 'self'"
periksa "API tanpa sesi ditolak" "$(curl -s -m 30 -o /dev/null -w '%{http_code}' "$URL/api/v1/kas")" '^401$'

exit "$GAGAL"
