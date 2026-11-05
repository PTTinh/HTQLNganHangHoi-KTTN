<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class SystemSetting extends Model
{
    protected $primaryKey = 'key';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['key', 'value'];

    /**
     * Default values used when an administrator has not configured a setting yet.
     */
    public const DEFAULTS = [
        'max_upload_size_kb' => 15360,
        'grace_period_seconds' => 10,
        'default_max_cheat_warnings' => 3,
        'current_semester' => 'HK1 2026-2027',
        'school_name' => 'Hệ thống Thi trắc nghiệm trực tuyến',
        'student_practice_enabled' => true,
    ];

    private const CACHE_KEY = 'system_settings.all';

    public static function allSettings(): array
    {
        $stored = Cache::remember(self::CACHE_KEY, 300, function () {
            try {
                return static::query()->pluck('value', 'key')->all();
            } catch (\Throwable) {
                return [];
            }
        });

        $result = [];
        foreach (self::DEFAULTS as $key => $default) {
            $result[$key] = array_key_exists($key, $stored)
                ? self::castValue($stored[$key], $default)
                : $default;
        }

        return $result;
    }

    public static function getValue(string $key, mixed $fallback = null): mixed
    {
        $all = static::allSettings();

        return $all[$key] ?? $fallback;
    }

    public static function setMany(array $values): void
    {
        foreach ($values as $key => $value) {
            if (! array_key_exists($key, self::DEFAULTS)) {
                continue;
            }
            if (is_bool($value)) {
                $value = $value ? '1' : '0';
            }
            static::updateOrCreate(['key' => $key], ['value' => (string) $value]);
        }

        Cache::forget(self::CACHE_KEY);
    }

    private static function castValue(mixed $raw, mixed $default): mixed
    {
        return match (true) {
            is_bool($default) => in_array($raw, ['1', 'true', 1, true], true),
            is_int($default) => (int) $raw,
            is_float($default) => (float) $raw,
            default => (string) $raw,
        };
    }
}
