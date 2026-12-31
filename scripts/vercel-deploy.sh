#!/usr/bin/env bash
# Vercel'e sağlıklı yayın: önce kimsenin görmediği adrese kur, yokla, sonra canlıya al; canlıda sorun varsa geri dön.
# Kullanım: vercel-deploy.sh <klasör> <yoklama yolu> <cevapta aranan metin> <canlı adres>
# Ortam: VERCEL_TOKEN, VERCEL_ORG_ID, VERCEL_PROJECT_ID. Token komut satırına yazılmaz, loglarda görünmesin.
set -euo pipefail

klasor=$1 yol=$2 beklenen=$3 canli=${4%/}
: "${VERCEL_TOKEN:?}" "${VERCEL_ORG_ID:?}" "${VERCEL_PROJECT_ID:?}"
cd "$klasor"
vercel() { npx --yes vercel@69.12.0 "$@"; }

# Komut verilen metni döndürene kadar birkaç kez dener (ilk istekte işlev ve veritabanı uyanır).
bekle() {
  local i cevap
  for i in $(seq 1 "${DENEME:-10}"); do
    cevap=$("$@" 2>/dev/null) && [[ $cevap == *"$beklenen"* ]] && return 0
    sleep "${ARA:-5}"
  done
  return 1
}

echo "1/3 Kuruluyor (ziyaretçiler hâlâ eski sürümü görüyor)"
adres=$(vercel deploy --prod --skip-domain --yes)
echo "    $adres"

echo "2/3 Yeni sürüm yoklanıyor"
if ! bekle vercel curl "$adres$yol" --silent --fail; then
  echo "::error::Yeni sürüm yoklamayı geçemedi, canlıya alınmadı. Eski sürüm yayında."
  exit 1
fi

echo "3/3 Canlıya alınıyor: $canli"
vercel promote "$adres" --yes
if ! bekle curl --silent --fail --max-time 20 "$canli$yol"; then
  echo "::error::Canlı adres cevap vermedi, önceki sürüme dönülüyor."
  vercel rollback --yes || echo "::error::Geri dönülemedi (ilk yayın olabilir). Vercel panelinden bak."
  exit 1
fi
echo "Yayında."
