<?php

namespace App\Enums;

enum Difficulty: string
{
    case Remember = 'remember';
    case Understand = 'understand';
    case Apply = 'apply';
    case HighApply = 'high_apply';
}

