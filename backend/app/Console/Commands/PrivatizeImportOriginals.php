<?php

namespace App\Console\Commands;

use App\Models\DocumentImport;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Throwable;

class PrivatizeImportOriginals extends Command
{
    protected $signature = 'imports:privatize-originals {--apply : Chuyển các tệp đã đối chiếu sang disk private}';

    protected $description = 'Kiểm kê và chuyển đề gốc cũ từ vùng công khai sang vùng riêng';

    public function handle(): int
    {
        $apply = (bool) $this->option('apply');
        $lock = null;
        if ($apply) {
            $lock = fopen(storage_path('framework/cache/import-originals.lock'), 'c');
            if (! $lock || ! flock($lock, LOCK_EX | LOCK_NB)) {
                $this->error('Không lấy được khóa chuyển tệp. Hãy kiểm tra quyền ghi hoặc thử lại sau.');

                return self::FAILURE;
            }
        }

        try {
            return $this->inspect($apply);
        } finally {
            if (is_resource($lock)) {
                fclose($lock);
            }
        }
    }

    private function inspect(bool $apply): int
    {
        $known = [];
        $failed = false;
        $counts = [];
        $this->info($apply ? 'Đang chuyển tệp sau khi đối chiếu.' : 'Chế độ kiểm kê (chỉ đọc).');
        foreach (DocumentImport::select(['id', 'file_path'])->lazyById() as $import) {
            $path = (string) $import->file_path;
            $known[$path] = true;
            try {
                $result = $this->inspectOriginal($path, $apply);
                if ($result !== 'Đã ở vùng riêng') {
                    $this->line("Bản nhập #{$import->id}: {$result}");
                }
                $counts[$result] = ($counts[$result] ?? 0) + 1;
            } catch (Throwable $e) {
                $failed = true;
                $this->error("Bản nhập #{$import->id}: ".$e->getMessage());
            }
        }

        $public = Storage::disk('public');
        if (is_link($public->path('imports'))) {
            $this->error('Thư mục imports công khai là liên kết. Cần đối chiếu thủ công.');

            return self::FAILURE;
        }
        foreach ($public->allFiles('imports') as $path) {
            if (! isset($known[$path])) {
                $failed = true;
                $this->warn('Tệp công khai không có bản ghi: '.json_encode($path, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
            }
        }
        foreach ($counts as $label => $count) {
            $this->line("{$label}: {$count}");
        }

        return $failed ? self::FAILURE : self::SUCCESS;
    }

    private function inspectOriginal(string $path, bool $apply): string
    {
        $parts = explode('/', $path);
        if (count($parts) < 2 || $parts[0] !== 'imports' || array_intersect(['', '.', '..'], $parts)
            || preg_match('/[\\\\:\x00-\x1f]/', $path)) {
            throw new RuntimeException('Đường dẫn không hợp lệ hoặc ngoài thư mục imports.');
        }
        $public = Storage::disk('public');
        $private = Storage::disk('local');
        foreach ([$public, $private] as $disk) {
            $prefix = '';
            foreach ($parts as $part) {
                if (rtrim($part, ' .') !== $part) {
                    throw new RuntimeException('Đường dẫn không an toàn để chuyển tự động.');
                }
                $prefix .= '/'.$part;
                if (is_link($disk->path(ltrim($prefix, '/')))) {
                    throw new RuntimeException('Đường dẫn chứa liên kết, cần kiểm tra thủ công.');
                }
            }
        }
        $source = $public->path($path);
        $target = $private->path($path);
        if (! is_file($source)) {
            if (file_exists($source) || ! is_file($target)) {
                throw new RuntimeException('Thiếu tệp gốc hoặc đường dẫn không trỏ đến tệp.');
            }

            return 'Đã ở vùng riêng';
        }

        $digest = $this->digest($source);
        if (file_exists($target)) {
            if (realpath($target) === realpath($source)) {
                throw new RuntimeException('Hai disk cùng trỏ tới một tệp. Kiểm tra cấu hình trước khi chuyển.');
            }
            if (! is_file($target) || $this->digest($target) !== $digest) {
                throw new RuntimeException('Bản public và private khác nhau, giữ cả hai để đối chiếu.');
            }
            if (! $apply) {
                return 'Hai bản trùng SHA-256';
            }
        } elseif (! $apply) {
            return 'Cần chuyển sang vùng riêng';
        } else {
            if (! $private->makeDirectory(dirname($path))) {
                throw new RuntimeException('Không chuẩn bị được thư mục đích.');
            }
            $temp = tempnam(dirname($target), '.import-');
            if ($temp === false) {
                throw new RuntimeException('Không tạo được tệp tạm.');
            }
            try {
                // Publish the verified file atomically without replacing a concurrent destination.
                if (! copy($source, $temp) || $this->digest($temp) !== $digest || ! link($temp, $target)) {
                    throw new RuntimeException('Không thể sao chép và xác minh tệp đích.');
                }
            } finally {
                if (is_file($temp)) {
                    unlink($temp);
                }
            }
        }
        if ($this->digest($target) !== $digest || $this->digest($source) !== $digest || ! $public->delete($path)) {
            throw new RuntimeException('Chưa thể xác nhận và dọn bản công khai, cần kiểm tra lại.');
        }

        return 'Đã xác minh và dọn bản công khai';
    }

    private function digest(string $file): string
    {
        $digest = hash_file('sha256', $file);
        if ($digest === false) {
            throw new RuntimeException('Không đọc được tệp để tính SHA-256.');
        }

        return $digest;
    }
}
