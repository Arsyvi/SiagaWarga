<?php

namespace App\Support;

class Phone
{
    /**
     * Rapikan nomor HP Indonesia menjadi format 08xxxxxxxxxx.
     */
    public static function normalize(?string $value): string
    {
        $phone = preg_replace('/[^0-9+]/', '', (string) $value) ?? '';

        if (str_starts_with($phone, '+62')) {
            $phone = '0'.substr($phone, 3);
        } elseif (str_starts_with($phone, '62')) {
            $phone = '0'.substr($phone, 2);
        }

        return $phone;
    }

    public static function isValid(string $phone): bool
    {
        return (bool) preg_match('/^0[0-9]{8,14}$/', $phone);
    }
}
