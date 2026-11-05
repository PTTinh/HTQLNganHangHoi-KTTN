<?php

namespace App\Enums;

enum ReviewMode: string
{
    case NoReview = 'no_review';
    case ScoreOnly = 'score_only';
    case FullReview = 'full_review';
    case AfterClosed = 'after_closed';
}

