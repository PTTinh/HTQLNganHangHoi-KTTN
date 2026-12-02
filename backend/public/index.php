<?php

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

// Resolve Laravel from backend/public or the cPanel domain's document root.
$laravelBasePath = match (true) {
    is_dir(__DIR__.'/../vendor') && file_exists(__DIR__.'/../bootstrap/app.php') => dirname(__DIR__),
    is_dir(__DIR__.'/../exam_app/backend/vendor') => dirname(__DIR__).'/exam_app/backend',
    basename(dirname(__DIR__)) === 'public_html' && is_dir(__DIR__.'/../../exam_app/backend/vendor') => dirname(__DIR__, 2).'/exam_app/backend',
    is_dir(__DIR__.'/../backend/vendor') => dirname(__DIR__).'/backend',
    default => dirname(__DIR__),
};

// Determine if the application is in maintenance mode...
if (file_exists($maintenance = $laravelBasePath.'/storage/framework/maintenance.php')) {
    require $maintenance;
}

// Register the Composer autoloader...
require $laravelBasePath.'/vendor/autoload.php';

// Bootstrap Laravel and handle the request...
/** @var Application $app */
$app = require_once $laravelBasePath.'/bootstrap/app.php';

$app->usePublicPath(__DIR__);

$app->handleRequest(Request::capture());
