#!/data/data/com.termux/files/usr/bin/bash
set -e
cd ~/sopar
echo "1) login (buka link, tempel kode):"
npx -y firebase-tools@13 login --no-localhost
echo "2) deploy rules:"
npx -y firebase-tools@13 deploy --only database --project sopar-3c373 --non-interactive
echo "3) verifikasi:"
npx -y firebase-tools@13 database:get /sopar/meta --project sopar-3c373 >/dev/null && echo OK
