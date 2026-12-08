#!/usr/bin/env bash
set -euo pipefail

# cPanel runs this script from the release checkout.
release_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
account_dir=$(cd -- "${1:-$HOME}" && pwd -P)
app_dir="$account_dir/exam_app/backend"
public_dir="$account_dir/tracnghiem.pttinh.io.vn"

if [[ ! -f "$app_dir/.env" || ! -d "$app_dir/storage/app" || ! -d "$public_dir" ]]; then
    echo 'Thiếu cấu hình, thư mục lưu trữ Laravel hoặc Document Root của website hiện tại.' >&2
    exit 1
fi

php -r 'exit(PHP_VERSION_ID >= 80200 ? 0 : 1);' || {
    echo 'cPanel cần PHP CLI 8.2 trở lên để triển khai Laravel.' >&2
    exit 1
}

stage_dir=$(mktemp -d "$account_dir/.cpanel-release.XXXXXXXX")
[[ "$stage_dir" == "$account_dir"/.cpanel-release.* ]]
trap 'rm -rf -- "$stage_dir"' EXIT
mkdir -- "$stage_dir/backend" "$stage_dir/web"
tar -xzf "$release_dir/backend.tar.gz" -C "$stage_dir/backend"
tar -xzf "$release_dir/web-root.tar.gz" -C "$stage_dir/web"

if [[ ! -s "$release_dir/source-commit.txt" || ! -f "$stage_dir/backend/artisan" ||
      ! -f "$stage_dir/backend/vendor/autoload.php" ||
      -e "$stage_dir/backend/.env" || -e "$stage_dir/backend/storage" ||
      ! -f "$stage_dir/web/index.php" || ! -f "$stage_dir/web/index.html" ||
      ! -f "$stage_dir/web/.htaccess" || ! -d "$stage_dir/web/assets" || -e "$stage_dir/web/storage" ]]; then
    echo 'Gói phát hành thiếu mã chạy hoặc chứa đường dẫn dành cho dữ liệu trên hosting.' >&2
    exit 1
fi
php -r 'require $argv[1];' "$stage_dir/backend/vendor/autoload.php"

# Keep any account-specific PHP overrides and publish the SPA entry point last.
if [[ -f "$public_dir/.user.ini" ]]; then
    rm -f -- "$stage_dir/web/.user.ini"
fi

cp -R -- "$stage_dir/backend/." "$app_dir/"
cd -- "$app_dir"
php artisan config:clear
php artisan migrate --force
php artisan optimize:clear

mv -- "$stage_dir/web/index.html" "$stage_dir/index.html"
cp -R -- "$stage_dir/web/." "$public_dir/"
mv -f -- "$stage_dir/index.html" "$public_dir/index.html"
cp -- "$release_dir/source-commit.txt" "$app_dir/storage/app/cpanel-release.txt"
echo "Đã triển khai commit nguồn $(cat "$release_dir/source-commit.txt")."
