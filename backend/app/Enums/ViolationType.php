<?php

namespace App\Enums;

enum ViolationType: string
{
    case TabSwitch = 'tab_switch';
    case WindowBlur = 'window_blur';
    case ExitFullscreen = 'exit_fullscreen';
    case CopyPaste = 'copy_paste';
}

