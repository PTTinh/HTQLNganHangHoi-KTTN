<?php

namespace App\Services;

use App\Models\Exam;
use App\Models\ExamAttempt;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AttemptSessionService
{
    // All callers hold the exam lock before the attempt lock.
    public function check(ExamAttempt $attempt, Request $request, bool $claim = false): void
    {
        if (! $attempt->exam->single_writer || ! $attempt->isInProgress()) {
            return;
        }
        $input = $request->validate(['write_session_id' => 'required|uuid']);
        $hash = hash('sha256', $input['write_session_id']);
        if ($claim && $attempt->write_session_hash === null) {
            $attempt->update(['write_session_hash' => $hash]);
        }
        if (! hash_equals($attempt->write_session_hash ?? '', $hash)) {
            throw new HttpResponseException(response()->json([
                'message' => 'Lượt thi đang được ghi trên thiết bị khác. Hãy yêu cầu giám thị xác nhận chuyển máy.',
                'code' => 'WRITE_SESSION_CONFLICT',
                'attempt_id' => $attempt->id,
            ], 409));
        }
    }

    public function claim(ExamAttempt $attempt, Request $request): ExamAttempt
    {
        return DB::transaction(function () use ($attempt, $request) {
            $exam = Exam::whereKey($attempt->exam_id)->sharedLock()->firstOrFail();
            $attempt = ExamAttempt::whereKey($attempt->id)->lockForUpdate()->firstOrFail()->setRelation('exam', $exam);
            if ($attempt->isCancelled()) {
                return $attempt;
            }
            $this->check($attempt, $request, true);
            $attempt->update(['last_seen_at' => now()]);

            return $attempt;
        });
    }
}
