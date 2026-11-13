<?php
use App\Models\{User, Subject, QuestionCategory, Question, Exam, ExamAttempt};
use App\Services\AttemptService;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Laravel\Sanctum\Sanctum;

class ReportReviewProbeTest extends Tests\TestCase
{
    use DatabaseMigrations;
    private $teacher;
    private $student;
    private $question;
    private $exam;
    public function createApplication()
    {
        $app = parent::createApplication();
        $connection = $app['config']->get('database.default');
        $configured = $app['config']->get('database.connections.'.$connection.'.database');
        if ($connection !== 'mysql' || $configured !== 'doan2_exam_test') {
            throw new \RuntimeException('Refusing to run probes outside doan2_exam_test.');
        }
        $actual = $app['db']->connection()->selectOne('SELECT DATABASE() AS name')->name;
        if ($actual !== 'doan2_exam_test') {
            throw new \RuntimeException('Unexpected database connection; probes aborted.');
        }
        return $app;
    }
    protected function setUp(): void
    {
        parent::setUp();
        $this->assertSame('doan2_exam_test', config('database.connections.mysql.database'));
        $this->teacher = User::create(['full_name'=>'Review Teacher','email'=>'teacher@review.invalid','password'=>'test-password','role'=>'teacher','status'=>'active']);
        $this->student = User::create(['full_name'=>'Review Student','email'=>'student@review.invalid','password'=>'test-password','role'=>'student','status'=>'active']);
        $subject = Subject::create(['code'=>'REVIEW','name'=>'Review']);
        $category = QuestionCategory::create(['subject_id'=>$subject->id,'created_by'=>$this->teacher->id,'name'=>'Review']);
        $this->question = Question::create(['category_id'=>$category->id,'created_by'=>$this->teacher->id,'content'=>'Review question','difficulty'=>'remember','visibility'=>'private']);
        $this->question->options()->createMany([['label'=>'A','content'=>'Correct','is_correct'=>true],['label'=>'B','content'=>'Incorrect','is_correct'=>false]]);
        $this->exam = Exam::create(['teacher_id'=>$this->teacher->id,'subject_id'=>$subject->id,'title'=>'Review','exam_code'=>'REVIEW','exam_type'=>'fixed','duration_minutes'=>30,'start_time'=>now()->subMinute(),'end_time'=>now()->addDay(),'review_mode'=>'full_review','status'=>'published']);
        $this->exam->examQuestions()->create(['question_id'=>$this->question->id,'score'=>10,'order_index'=>1]);
    }
    private function startAttempt()
    {
        $attempt=app(AttemptService::class)->start($this->exam,$this->student);
        Sanctum::actingAs($this->student);
        return $attempt;
    }
    public function test_probe_result_exposes_correct_options_during_active_attempt(): void
    {
        $attempt=$this->startAttempt();
        $response=$this->getJson('/api/student/attempts/'.$attempt->id.'/result')->assertOk();
        $response->assertJsonPath('status','in_progress')->assertJsonPath('can_view_details',true);
        $this->assertTrue(collect($response->json('questions.0.options'))->contains('is_correct',true));
    }
    public function test_probe_submit_accepts_correct_option_from_another_question(): void
    {
        $attempt=$this->startAttempt();
        $other=$this->question->replicate(); $other->save();
        $option=$other->options()->create(['label'=>'A','content'=>'Other correct','is_correct'=>true]);
        $payload=['answers'=>[['question_id'=>$this->question->id,'selected_option_id'=>$option->id]]];
        $this->putJson('/api/student/attempts/'.$attempt->id.'/sync-answers',$payload)->assertOk()->assertJsonPath('synced_count',0);
        $this->postJson('/api/student/attempts/'.$attempt->id.'/submit',$payload)->assertOk()->assertJsonPath('result.total_score',10);
    }
    public function test_probe_submit_accepts_new_answer_after_deadline(): void
    {
        $attempt=$this->startAttempt();
        $attempt->update(['expires_at'=>now()->subMinutes(5)]);
        $option=$this->question->options()->where('is_correct',true)->first();
        $this->postJson('/api/student/attempts/'.$attempt->id.'/submit',['answers'=>[['question_id'=>$this->question->id,'selected_option_id'=>$option->id]]])->assertOk()->assertJsonPath('result.total_score',10)->assertJsonPath('result.status','submitted');
    }
    public function test_probe_editing_question_loses_historic_option_reference(): void
    {
        $attempt=$this->startAttempt();
        $option=$this->question->options()->where('is_correct',true)->first();
        $this->postJson('/api/student/attempts/'.$attempt->id.'/submit',['answers'=>[['question_id'=>$this->question->id,'selected_option_id'=>$option->id]]])->assertOk();
        Sanctum::actingAs($this->teacher);
        $this->putJson('/api/teacher/questions/'.$this->question->id,['category_id'=>$this->question->category_id,'content'=>'Updated','difficulty'=>'remember','options'=>[['label'=>'A','content'=>'Correct','is_correct'=>true],['label'=>'B','content'=>'Wrong','is_correct'=>false]]])->assertOk();
        $answer=$attempt->answers()->first();
        $this->assertNull($answer->selected_option_id);
        $this->assertSame(0,$this->question->options()->whereIn('id',$answer->options_order)->count());
    }
}
