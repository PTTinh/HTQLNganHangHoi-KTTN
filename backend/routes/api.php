<?php

use App\Http\Controllers\Api\Admin\DashboardController;
use App\Http\Controllers\Api\Admin\SubjectController;
use App\Http\Controllers\Api\Admin\UserController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\Student\ClassroomController as StudentClassroomController;
use App\Http\Controllers\Api\Teacher\ClassroomController as TeacherClassroomController;
use Illuminate\Support\Facades\Route;

// Public Auth routes
Route::prefix('auth')->group(function () {
    Route::post('/login', [AuthController::class, 'login']);
});

// Authenticated routes
Route::middleware('auth:sanctum')->group(function () {
    // Auth profile
    Route::prefix('auth')->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me']);
        Route::put('/profile', [AuthController::class, 'updateProfile']);
        Route::put('/password', [AuthController::class, 'changePassword']);
    });

    // Admin routes
    Route::prefix('admin')->middleware('role:admin')->group(function () {
        Route::get('/dashboard/stats', [DashboardController::class, 'stats']);

        Route::get('/users', [UserController::class, 'index']);
        Route::post('/users', [UserController::class, 'store']);
        Route::get('/users/{id}', [UserController::class, 'show']);
        Route::put('/users/{id}', [UserController::class, 'update']);
        Route::patch('/users/{id}/toggle-status', [UserController::class, 'toggleStatus']);
        Route::post('/users/import', [UserController::class, 'import']);

        Route::apiResource('subjects', SubjectController::class);
    });

    // Teacher routes (Admin can also access)
    Route::prefix('teacher')->middleware('role:teacher,admin')->group(function () {
        Route::get('/classrooms', [TeacherClassroomController::class, 'index']);
        Route::post('/classrooms', [TeacherClassroomController::class, 'store']);
        Route::get('/classrooms/{id}', [TeacherClassroomController::class, 'show']);
        Route::put('/classrooms/{id}', [TeacherClassroomController::class, 'update']);
        Route::delete('/classrooms/{id}', [TeacherClassroomController::class, 'destroy']);
        Route::patch('/classrooms/{id}/members/{memberId}', [TeacherClassroomController::class, 'updateMemberStatus']);
        Route::post('/classrooms/{id}/add-students', [TeacherClassroomController::class, 'addStudents']);

        // Question Categories
        Route::get('/categories', [\App\Http\Controllers\Api\Teacher\QuestionCategoryController::class, 'index']);
        Route::post('/categories', [\App\Http\Controllers\Api\Teacher\QuestionCategoryController::class, 'store']);
        Route::put('/categories/{id}', [\App\Http\Controllers\Api\Teacher\QuestionCategoryController::class, 'update']);
        Route::delete('/categories/{id}', [\App\Http\Controllers\Api\Teacher\QuestionCategoryController::class, 'destroy']);

        // Question Bank
        Route::get('/questions', [\App\Http\Controllers\Api\Teacher\QuestionController::class, 'index']);
        Route::post('/questions', [\App\Http\Controllers\Api\Teacher\QuestionController::class, 'store']);
        Route::get('/questions/{id}', [\App\Http\Controllers\Api\Teacher\QuestionController::class, 'show']);
        Route::put('/questions/{id}', [\App\Http\Controllers\Api\Teacher\QuestionController::class, 'update']);
        Route::delete('/questions/{id}', [\App\Http\Controllers\Api\Teacher\QuestionController::class, 'destroy']);
        Route::post('/questions/bulk-update', [\App\Http\Controllers\Api\Teacher\QuestionController::class, 'bulkUpdate']);

        // Word/PDF Imports
        Route::get('/imports', [\App\Http\Controllers\Api\Teacher\ImportController::class, 'index']);
        Route::post('/imports/parse', [\App\Http\Controllers\Api\Teacher\ImportController::class, 'parse']);
        Route::post('/imports/{id}/confirm', [\App\Http\Controllers\Api\Teacher\ImportController::class, 'confirm']);

        // Exams Management
        Route::get('/exams', [\App\Http\Controllers\Api\Teacher\ExamController::class, 'index']);
        Route::post('/exams', [\App\Http\Controllers\Api\Teacher\ExamController::class, 'store']);
        Route::get('/exams/{id}', [\App\Http\Controllers\Api\Teacher\ExamController::class, 'show']);
        Route::put('/exams/{id}', [\App\Http\Controllers\Api\Teacher\ExamController::class, 'update']);
        Route::delete('/exams/{id}', [\App\Http\Controllers\Api\Teacher\ExamController::class, 'destroy']);
        Route::put('/exams/{id}/questions', [\App\Http\Controllers\Api\Teacher\ExamController::class, 'updateFixedQuestions']);
        Route::post('/exams/matrix/check', [\App\Http\Controllers\Api\Teacher\ExamController::class, 'checkMatrix']);
        Route::put('/exams/{id}/matrix', [\App\Http\Controllers\Api\Teacher\ExamController::class, 'updateMatrix']);
        Route::post('/exams/{id}/publish', [\App\Http\Controllers\Api\Teacher\ExamController::class, 'publish']);
        Route::post('/exams/{id}/close', [\App\Http\Controllers\Api\Teacher\ExamController::class, 'close']);

        // Exam Analytics & Reports
        Route::get('/exams/{id}/report/overview', [\App\Http\Controllers\Api\Teacher\ExamReportController::class, 'overview']);
        Route::get('/exams/{id}/report/distribution', [\App\Http\Controllers\Api\Teacher\ExamReportController::class, 'distribution']);
        Route::get('/exams/{id}/report/items', [\App\Http\Controllers\Api\Teacher\ExamReportController::class, 'itemAnalysis']);
        Route::get('/exams/{id}/attempts', [\App\Http\Controllers\Api\Teacher\ExamReportController::class, 'attempts']);
        Route::get('/exams/{id}/attempts/{attemptId}', [\App\Http\Controllers\Api\Teacher\ExamReportController::class, 'attemptDetail']);
        Route::get('/exams/{id}/monitor', [\App\Http\Controllers\Api\Teacher\ExamReportController::class, 'monitor']);
        Route::get('/exams/{id}/export', [\App\Http\Controllers\Api\Teacher\ExamReportController::class, 'export']);
    });

    // Student routes
    Route::prefix('student')->middleware('role:student')->group(function () {
        Route::get('/classrooms', [StudentClassroomController::class, 'index']);
        Route::post('/classrooms/join', [StudentClassroomController::class, 'join']);
        Route::get('/classrooms/{id}/exams', [StudentClassroomController::class, 'exams']);

        // Exam Room & Attempts
        Route::post('/exams/{id}/start', [\App\Http\Controllers\Api\Student\AttemptController::class, 'start']);
        Route::get('/attempts/{id}', [\App\Http\Controllers\Api\Student\AttemptController::class, 'show']);
        Route::put('/attempts/{id}/sync-answers', [\App\Http\Controllers\Api\Student\AttemptController::class, 'syncAnswers']);
        Route::post('/attempts/{id}/cheat-log', [\App\Http\Controllers\Api\Student\AttemptController::class, 'cheatLog']);
        Route::post('/attempts/{id}/submit', [\App\Http\Controllers\Api\Student\AttemptController::class, 'submit']);
        Route::get('/attempts/{id}/result', [\App\Http\Controllers\Api\Student\AttemptController::class, 'result']);
    });
});
