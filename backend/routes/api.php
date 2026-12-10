<?php

use App\Http\Controllers\Api\AccountSecurityController;
use App\Http\Controllers\Api\Admin\DashboardController as AdminDashboardController;
use App\Http\Controllers\Api\Admin\SubjectController as AdminSubjectController;
use App\Http\Controllers\Api\Admin\SystemManageController as AdminSystemManageController;
use App\Http\Controllers\Api\Admin\UserController as AdminUserController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\Student\AttemptController as StudentAttemptController;
use App\Http\Controllers\Api\Student\ClassroomController as StudentClassroomController;
use App\Http\Controllers\Api\Student\PracticeController as StudentPracticeController;
use App\Http\Controllers\Api\Student\StudentDashboardController;
use App\Http\Controllers\Api\Teacher\AiQuestionReviewController;
use App\Http\Controllers\Api\Teacher\ClassroomController as TeacherClassroomController;
use App\Http\Controllers\Api\Teacher\ExamController as TeacherExamController;
use App\Http\Controllers\Api\Teacher\ExamReportController as TeacherExamReportController;
use App\Http\Controllers\Api\Teacher\ImportController as TeacherImportController;
use App\Http\Controllers\Api\Teacher\QuestionCategoryController as TeacherQuestionCategoryController;
use App\Http\Controllers\Api\Teacher\QuestionController as TeacherQuestionController;
use App\Http\Controllers\Api\Teacher\TeacherDashboardController;
use Illuminate\Support\Facades\Route;

// Public Auth routes
Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:exam-login');
    Route::post('/email/verification/resend', [AccountSecurityController::class, 'resendVerification'])->middleware('throttle:account-mail');
    Route::post('/email/verification/confirm', [AccountSecurityController::class, 'confirmVerification'])->middleware('throttle:account-confirm');
    Route::post('/forgot-password', [AccountSecurityController::class, 'forgotPassword'])->middleware('throttle:account-mail');
    Route::post('/reset-password', [AccountSecurityController::class, 'resetPassword'])->middleware('throttle:account-confirm');
});

// Authenticated routes
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/auth/logout', [AuthController::class, 'logout']);

    Route::middleware('role:admin,teacher,student')->group(function () {
        // Auth profile
        Route::prefix('auth')->group(function () {
            Route::get('/me', [AuthController::class, 'me']);
            Route::put('/profile', [AuthController::class, 'updateProfile']);
            Route::put('/password', [AuthController::class, 'changePassword'])->middleware('throttle:account-confirm');
            Route::post('/email/verification/send', [AccountSecurityController::class, 'sendVerification'])->middleware('throttle:account-mail');
            Route::post('/email/change/request', [AccountSecurityController::class, 'requestEmailChange'])->middleware('throttle:account-mail');
            Route::post('/email/change/confirm', [AccountSecurityController::class, 'confirmEmailChange'])->middleware('throttle:account-confirm');
            Route::post('/sessions/revoke-others', [AccountSecurityController::class, 'revokeOtherSessions'])->middleware('throttle:account-confirm');
        });

        // Shared read-only metadata for all active authenticated roles
        Route::get('/subjects', [AdminSubjectController::class, 'index']);
    });

    // Admin routes
    Route::prefix('admin')->middleware('role:admin')->group(function () {
        Route::get('/dashboard/stats', [AdminDashboardController::class, 'stats']);

        // User Management
        Route::get('/users-template', [AdminUserController::class, 'downloadTemplate']);
        Route::get('/users', [AdminUserController::class, 'index']);
        Route::post('/users', [AdminUserController::class, 'store']);
        Route::get('/users/{id}', [AdminUserController::class, 'show']);
        Route::put('/users/{id}', [AdminUserController::class, 'update']);
        Route::patch('/users/{id}/toggle-status', [AdminUserController::class, 'toggleStatus']);
        Route::patch('/users/{id}/approve-teacher-registration', [AdminUserController::class, 'approveTeacherRegistration']);
        Route::post('/users/bulk-status', [AdminUserController::class, 'bulkStatus']);
        Route::post('/users/{id}/reset-password', [AdminUserController::class, 'resetPassword']);
        Route::post('/users/import', [AdminUserController::class, 'import']);

        // Subjects CRUD
        Route::apiResource('subjects', AdminSubjectController::class);

        // System Governance & Operations
        Route::prefix('system')->group(function () {
            Route::get('/classrooms', [AdminSystemManageController::class, 'classrooms']);
            Route::post('/classrooms/{id}/assign-teacher', [AdminSystemManageController::class, 'assignTeacher']);
            Route::post('/exams/{id}/emergency-close', [AdminSystemManageController::class, 'closeExamEmergency']);

            Route::get('/questions/pending', [AdminSystemManageController::class, 'pendingQuestions']);
            Route::post('/questions/{id}/approve', [AdminSystemManageController::class, 'approveQuestion']);
            Route::post('/questions/{id}/reject', [AdminSystemManageController::class, 'rejectQuestion']);

            Route::get('/audit-logs', [AdminSystemManageController::class, 'auditLogs']);
            Route::get('/settings', [AdminSystemManageController::class, 'getSettings']);
            Route::put('/settings', [AdminSystemManageController::class, 'updateSettings']);
        });
    });

    // Teacher routes (Admin can also access)
    Route::prefix('teacher')->middleware('role:teacher,admin')->group(function () {
        Route::get('/ai-reviews/config', [AiQuestionReviewController::class, 'config']);
        Route::post('/ai-reviews', [AiQuestionReviewController::class, 'store'])->middleware('throttle:6,1');
        Route::get('/ai-reviews/{id}', [AiQuestionReviewController::class, 'show']);
        Route::post('/ai-reviews/{id}/feedback', [AiQuestionReviewController::class, 'feedback']);
        // Teacher Dashboard
        Route::get('/dashboard', [TeacherDashboardController::class, 'index']);

        // Classrooms & Gradebook
        Route::get('/classrooms', [TeacherClassroomController::class, 'index']);
        Route::post('/classrooms', [TeacherClassroomController::class, 'store']);
        Route::get('/classrooms/{id}', [TeacherClassroomController::class, 'show']);
        Route::put('/classrooms/{id}', [TeacherClassroomController::class, 'update']);
        Route::delete('/classrooms/{id}', [TeacherClassroomController::class, 'destroy']);
        Route::patch('/classrooms/{id}/members/{memberId}', [TeacherClassroomController::class, 'updateMemberStatus']);
        Route::post('/classrooms/{id}/add-students', [TeacherClassroomController::class, 'addStudents']);
        Route::get('/classrooms/{id}/gradebook', [TeacherClassroomController::class, 'gradebook']);
        Route::get('/classrooms/{id}/gradebook/export', [TeacherClassroomController::class, 'exportGradebook']);

        // Question Categories
        Route::get('/categories', [TeacherQuestionCategoryController::class, 'index']);
        Route::post('/categories', [TeacherQuestionCategoryController::class, 'store']);
        Route::put('/categories/{id}', [TeacherQuestionCategoryController::class, 'update']);
        Route::delete('/categories/{id}', [TeacherQuestionCategoryController::class, 'destroy']);

        // Question Bank
        Route::get('/questions', [TeacherQuestionController::class, 'index']);
        Route::post('/questions', [TeacherQuestionController::class, 'store']);
        Route::get('/questions/{id}', [TeacherQuestionController::class, 'show']);
        Route::put('/questions/{id}', [TeacherQuestionController::class, 'update']);
        Route::delete('/questions/{id}', [TeacherQuestionController::class, 'destroy']);
        Route::post('/questions/{id}/duplicate', [TeacherQuestionController::class, 'duplicate']);
        Route::post('/questions/{id}/request-public', [TeacherQuestionController::class, 'requestPublic']);
        Route::post('/questions/bulk-update', [TeacherQuestionController::class, 'bulkUpdate']);
        Route::post('/questions/bulk-delete', [TeacherQuestionController::class, 'bulkDelete']);

        // Student Question Feedbacks
        Route::get('/question-feedbacks', [TeacherQuestionController::class, 'feedbacks']);
        Route::put('/question-feedbacks/{id}/reply', [TeacherQuestionController::class, 'replyFeedback']);

        // Word/PDF Imports & Drafts
        Route::get('/imports', [TeacherImportController::class, 'index']);
        Route::get('/imports/{id}', [TeacherImportController::class, 'show']);
        Route::get('/imports/{id}/file', [TeacherImportController::class, 'downloadFile']);
        Route::put('/imports/{id}/draft', [TeacherImportController::class, 'saveDraft']);
        Route::post('/imports/parse', [TeacherImportController::class, 'parse'])->middleware('throttle:20,1');
        Route::post('/imports/{id}/confirm', [TeacherImportController::class, 'confirm']);
        Route::delete('/imports/{id}', [TeacherImportController::class, 'destroy']);

        // Exams Management
        Route::get('/exams', [TeacherExamController::class, 'index']);
        Route::post('/exams', [TeacherExamController::class, 'store']);
        Route::get('/exams/{id}', [TeacherExamController::class, 'show']);
        Route::get('/exams/{id}/preview', [TeacherExamController::class, 'preview']);
        Route::put('/exams/{id}', [TeacherExamController::class, 'update']);
        Route::delete('/exams/{id}', [TeacherExamController::class, 'destroy']);
        Route::post('/exams/{id}/duplicate', [TeacherExamController::class, 'duplicate']);
        Route::put('/exams/{id}/questions', [TeacherExamController::class, 'updateFixedQuestions']);
        Route::post('/exams/matrix/check', [TeacherExamController::class, 'checkMatrix']);
        Route::put('/exams/{id}/matrix', [TeacherExamController::class, 'updateMatrix']);
        Route::post('/exams/{id}/publish', [TeacherExamController::class, 'publish']);
        Route::post('/exams/{id}/close', [TeacherExamController::class, 'close']);

        // Exam Analytics & Proctoring
        Route::get('/exams/{id}/report/overview', [TeacherExamReportController::class, 'overview']);
        Route::get('/exams/{id}/report/distribution', [TeacherExamReportController::class, 'distribution']);
        Route::get('/exams/{id}/report/items', [TeacherExamReportController::class, 'itemAnalysis']);
        Route::post('/exams/{id}/sync-difficulty', [TeacherExamReportController::class, 'syncDifficulty']);
        Route::get('/exams/{id}/attempts', [TeacherExamReportController::class, 'attempts']);
        Route::get('/exams/{id}/attempts/{attemptId}', [TeacherExamReportController::class, 'attemptDetail']);
        Route::delete('/exams/{id}/attempts/{attemptId}/reset', [TeacherExamReportController::class, 'resetAttempt']);
        Route::post('/exams/{id}/attempts/{attemptId}/add-time', [TeacherExamReportController::class, 'addTime']);
        Route::post('/exams/{id}/attempts/{attemptId}/force-submit', [TeacherExamReportController::class, 'forceSubmit']);
        Route::post('/exams/{id}/attempts/{attemptId}/proctor-decision', [TeacherExamReportController::class, 'proctorDecision']);
        Route::get('/exams/{id}/monitor', [TeacherExamReportController::class, 'monitor']);
        Route::get('/exams/{id}/export', [TeacherExamReportController::class, 'export']);
    });

    // Student routes
    Route::prefix('student')->middleware('role:student')->group(function () {
        // Student Dashboard
        Route::get('/dashboard', [StudentDashboardController::class, 'index']);

        // Classrooms & Exams
        Route::get('/classrooms', [StudentClassroomController::class, 'index']);
        Route::post('/classrooms/join', [StudentClassroomController::class, 'join']);
        Route::get('/classrooms/{id}/exams', [StudentClassroomController::class, 'exams']);
        Route::get('/exams', [StudentClassroomController::class, 'allExams']);
        Route::post('/exams/find-by-code', [StudentClassroomController::class, 'findByCode'])->middleware('throttle:20,1');

        // Exam Room & Attempts
        Route::get('/exams/{id}/rules', [StudentAttemptController::class, 'rules']);
        Route::post('/exams/{id}/start', [StudentAttemptController::class, 'start'])->middleware('throttle:20,1');
        Route::get('/attempts/{id}', [StudentAttemptController::class, 'show']);
        Route::post('/attempts/{id}/notices/{eventId}/read', [StudentAttemptController::class, 'acknowledgeNotice']);
        Route::post('/attempts/{id}/heartbeat', [StudentAttemptController::class, 'heartbeat']);
        Route::post('/attempts/{id}/request-transfer', [StudentAttemptController::class, 'requestTransfer'])->middleware('throttle:6,1');
        Route::post('/attempts/{id}/explanation', [StudentAttemptController::class, 'explanation'])->middleware('throttle:6,1');
        Route::put('/attempts/{id}/sync-answers', [StudentAttemptController::class, 'syncAnswers']);
        Route::post('/attempts/{id}/cheat-log', [StudentAttemptController::class, 'cheatLog']);
        Route::post('/attempts/{id}/submit', [StudentAttemptController::class, 'submit']);
        Route::get('/attempts/{id}/result', [StudentAttemptController::class, 'result']);
        Route::post('/attempts/{id}/report-question', [StudentAttemptController::class, 'reportQuestion'])->middleware('throttle:15,1');

        // Mistake Notebook & Self-study Practice
        Route::prefix('practice')->group(function () {
            Route::get('/mistakes', [StudentPracticeController::class, 'mistakes']);
            Route::post('/parse-file', [StudentPracticeController::class, 'parseFile'])->middleware('throttle:15,1');
            Route::get('/decks', [StudentPracticeController::class, 'indexDecks']);
            Route::post('/decks', [StudentPracticeController::class, 'storeDeck']);
            Route::get('/decks/{id}', [StudentPracticeController::class, 'showDeck']);
            Route::put('/decks/{id}', [StudentPracticeController::class, 'updateDeck']);
            Route::post('/decks/{id}/submit', [StudentPracticeController::class, 'submitDeck']);
            Route::delete('/decks/{id}', [StudentPracticeController::class, 'destroyDeck']);
        });
    });
});
