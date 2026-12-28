#!/bin/bash
# Saves the Higgsfield key for dream pictures in Vercel, after checking that Higgsfield accepts it.
# The key is typed or pasted hidden, never printed and never written to a file. The check makes no picture and costs nothing.
cd "$(dirname "$0")/.." || exit 1
clean() { printf '%s' "$1" | tr -d '[:space:]"'"'"; }
printf 'Paste the key ID, then press Enter (nothing will show): '; read -rs id; echo
id=$(clean "$id")
if [[ "$id" == *:* ]]; then secret="${id#*:}"; id="${id%%:*}"
else printf 'Paste the secret, then press Enter (nothing will show): '; read -rs secret; echo; secret=$(clean "$secret"); fi
[[ -n "$id" && -n "$secret" ]] || { echo '✗ One of the two was empty. Nothing was saved. Run this again.'; exit 1; }
# The header goes in through stdin, so the key doesn't show in the list of running programs.
check() { printf 'header = "Authorization: Key %s:%s"\n' "$1" "$2" | curl -s -m 15 -o /dev/null -w '%{http_code}' -K - https://api.higgsfield.ai/requests/00000000-0000-0000-0000-000000000000/status; }
code=$(check "$id" "$secret")
if [[ "$code" == 401 ]]; then
  code=$(check "$secret" "$id")
  if [[ "$code" != 401 ]]; then t="$id"; id="$secret"; secret="$t"; echo 'The two were swapped. Fixed.'; fi
fi
case "$code" in
  404|400|422|200) ;;
  401) echo '✗ Higgsfield does not accept this key. Nothing was saved.'; exit 1 ;;
  *) echo "✗ Could not check the key (answer $code). Nothing was saved."; exit 1 ;;
esac
echo '✓ Higgsfield accepts the key. Saving it in Vercel...'
save() { printf '%s' "$2" | vercel env add "$1" production --sensitive --force --yes >/dev/null 2>&1 && echo "✓ Saved $1" || { echo "✗ Vercel did not save $1"; exit 1; }; }
save HF_API_KEY_ID "$id" && save HF_API_KEY_SECRET "$secret" && echo '✓ All done. Tell Claude: the picture key is saved.'
