<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class QuestionCategory extends Model
{
    use HasFactory;

    protected $fillable = [
        'subject_id',
        'parent_id',
        'created_by',
        'name',
    ];

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class);
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(QuestionCategory::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(QuestionCategory::class, 'parent_id');
    }

    public function childrenRecursive(): HasMany
    {
        return $this->children()->withCount('questions')->with('childrenRecursive');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function questions(): HasMany
    {
        return $this->hasMany(Question::class, 'category_id');
    }

    /**
     * Get all descendant category IDs without N+1 queries.
     *
     * @return array<int>
     */
    public function getAllDescendantIds(): array
    {
        $allCategories = self::where('subject_id', $this->subject_id)
            ->get(['id', 'parent_id']);

        $childrenByParent = [];
        foreach ($allCategories as $cat) {
            $pId = $cat->parent_id ?? 0;
            $childrenByParent[$pId][] = $cat->id;
        }

        $ids = [];
        $visited = [];
        $queue = [$this->id];
        while (! empty($queue)) {
            $current = array_shift($queue);
            if (isset($visited[$current])) {
                continue;
            }
            $visited[$current] = true;
            $ids[] = $current;
            if (! empty($childrenByParent[$current])) {
                foreach ($childrenByParent[$current] as $childId) {
                    if (! isset($visited[$childId])) {
                        $queue[] = $childId;
                    }
                }
            }
        }

        return $ids;
    }
}

