<?php

namespace App\Models\Concerns;

trait NormalizesAppTimezone
{
    /**
     * Normalize any DateTime/ISO-8601 value (including trailing "Z" UTC timestamps from the SPA)
     * into the configured application timezone before formatting for MySQL DATETIME columns.
     */
    protected function asDateTime($value)
    {
        return parent::asDateTime($value)->setTimezone(config('app.timezone', 'UTC'));
    }
}
