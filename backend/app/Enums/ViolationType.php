<?php

namespace App\Enums;

enum ViolationType: string
{
    case TabSwitch = 'tab_switch';
    case WindowBlur = 'window_blur';
    case ExitFullscreen = 'exit_fullscreen';
    case CopyPaste = 'copy_paste';
    case ViewportReduced = 'viewport_reduced';

    public function countsTowardsThreshold(): bool
    {
        return ! in_array($this, [self::WindowBlur, self::ViewportReduced], true);
    }
}

