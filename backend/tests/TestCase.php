<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    public function createApplication()
    {
        $app = parent::createApplication();
        $connection = $app['config']->get('database.default');
        if ($connection !== 'mysql' || $app['config']->get('database.connections.mysql.database') !== 'doan2_exam_test') {
            throw new \RuntimeException('Tests require the dedicated doan2_exam_test database.');
        }
        if ($app['db']->connection()->selectOne('SELECT DATABASE() AS name')->name !== 'doan2_exam_test') {
            throw new \RuntimeException('Unexpected database connection; tests aborted before migrations.');
        }

        return $app;
    }
}
