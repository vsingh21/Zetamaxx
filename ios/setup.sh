#!/bin/bash
# Points the app at the Supabase project in ../.env and generates the Xcode project.
set -euo pipefail
cd "$(dirname "$0")"

read_env() { sed -n "s/^$1=//p" ../.env | tail -1 | tr -d "\"'\r"; }
url=$(read_env VITE_SUPABASE_URL)
key=$(read_env VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY)
if [ -z "$url" ] || [ -z "$key" ]; then
  echo "Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY to .env first." >&2
  exit 1
fi

mkdir -p Config
# "//" starts a comment in an xcconfig file, so $() splits it.
printf 'SUPABASE_URL = %s\nSUPABASE_KEY = %s\n' "${url/:\/\//:/\$()/}" "$key" > Config/Supabase.xcconfig
xcodegen generate
