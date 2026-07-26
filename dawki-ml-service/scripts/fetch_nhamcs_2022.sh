#!/usr/bin/env sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
SERVICE_DIR=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
RAW_DIR="$SERVICE_DIR/data/raw"

mkdir -p "$RAW_DIR"
curl -fL "https://ftp.cdc.gov/pub/health_statistics/nchs/datasets/NHAMCS/ed2022.zip" -o "$RAW_DIR/ed2022.zip"
curl -fL "https://ftp.cdc.gov/pub/Health_Statistics/NCHS/Dataset_Documentation/NHAMCS/stata/eddict2022.dct" -o "$RAW_DIR/eddict2022.dct"

printf '%s  %s\n' \
  "a513693ed05b98bf94d2ff48b50de85afe48dd63cd7d43fb0930f914b18a9f25" \
  "$RAW_DIR/ed2022.zip" | shasum -a 256 -c -
printf '%s  %s\n' \
  "00f8bf6cf09bfa3f216ee560a68d4309573c6b7ea931fa022a5bbbcae260014f" \
  "$RAW_DIR/eddict2022.dct" | shasum -a 256 -c -
