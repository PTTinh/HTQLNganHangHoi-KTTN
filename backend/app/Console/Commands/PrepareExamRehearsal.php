<?php

namespace App\Console\Commands;

use App\Models\Exam;
use App\Models\Question;
use App\Models\QuestionCategory;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PrepareExamRehearsal extends Command
{
    protected $signature = 'exams:prepare-rehearsal {--confirm-staging}';

    protected $description = 'Create isolated synthetic 96-student / 2-teacher / 1-admin rehearsal fixtures';

    public function handle(): int
    {
        $name = DB::connection()->selectOne('SELECT DATABASE() AS name')->name;
        if (! $this->option('confirm-staging') || ! app()->environment('staging') || ! str_ends_with($name, '_loadtest')) {
            $this->error('Requires --confirm-staging, APP_ENV=staging and a dedicated database ending in _loadtest.');

            return self::FAILURE;
        }
        $tag = 'rehearsal_'.Str::lower(Str::random(10));
        $manifest = DB::transaction(function () use ($tag) {
            $account = function (string $role, int $index) use ($tag) {
                $password = Str::random(24);
                $user = User::create(['full_name' => "Diễn tập {$role} {$index}", 'email' => "{$tag}_{$role}_{$index}@example.test", 'password' => $password, 'role' => $role, 'status' => 'active']);
                $user->forceFill(['email_verified_at' => now()])->save();

                return [$user, ['email' => $user->email, 'password' => $password]];
            };
            $subject = Subject::create(['code' => $tag, 'name' => 'Môn diễn tập '.$tag]);
            $teachers = [];
            $examIds = [];
            for ($i = 0; $i < 2; $i++) {
                [$teacher, $credentials] = $account('teacher', $i);
                $category = QuestionCategory::create(['subject_id' => $subject->id, 'created_by' => $teacher->id, 'name' => $tag]);
                $exam = Exam::create(['teacher_id' => $teacher->id, 'subject_id' => $subject->id, 'title' => 'Diễn tập '.$tag, 'exam_code' => strtoupper(Str::random(10)), 'exam_type' => 'fixed', 'duration_minutes' => 90, 'start_time' => now()->subMinute(), 'end_time' => now()->addHours(4), 'max_attempts' => 1, 'total_score_scale' => 10, 'shuffle_questions' => true, 'shuffle_options' => true, 'review_mode' => 'after_closed', 'max_cheat_warnings' => 3, 'violation_policy' => 'proctor_review', 'single_writer' => true, 'status' => 'published']);
                for ($q = 0; $q < 50; $q++) {
                    $question = Question::create(['created_by' => $teacher->id, 'category_id' => $category->id, 'content' => 'Câu giả lập '.($q + 1).': 2 + 2 bằng bao nhiêu?', 'explanation' => '2 + 2 = 4.', 'difficulty' => 'remember']);
                    foreach ([4, 3, 2, 1] as $option => $value) {
                        $question->options()->create(['label' => chr(65 + $option), 'content' => (string) $value, 'is_correct' => $option === 0, 'sort_order' => $option + 1]);
                    }
                    $exam->examQuestions()->create(['question_id' => $question->id, 'order_index' => $q + 1, 'score' => 0.2]);
                }
                $examIds[] = $exam->id;
                $teachers[] = [...$credentials, 'exam_ids' => [$exam->id]];
            }
            $students = [];
            for ($i = 0; $i < 96; $i++) {
                [, $credentials] = $account('student', $i);
                $students[] = [...$credentials, 'exam_id' => $examIds[$i % 2]];
            }
            [, $admin] = $account('admin', 0);

            return ['tag' => $tag, 'base_url' => rtrim(config('app.url'), '/').'/api', 'students' => $students, 'teachers' => $teachers, 'admin' => $admin];
        });
        $path = 'rehearsal/'.$tag.'.json';
        if (! Storage::disk('local')->put($path, json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR))) {
            $this->error('Could not write the private rehearsal manifest. Check private storage permissions.');

            return self::FAILURE;
        }
        $this->info('Created synthetic fixtures. Private credential manifest: '.Storage::disk('local')->path($path));
        $this->warn('Do not commit or publish this manifest. Use fresh fixtures for each load stage.');

        return self::SUCCESS;
    }
}
