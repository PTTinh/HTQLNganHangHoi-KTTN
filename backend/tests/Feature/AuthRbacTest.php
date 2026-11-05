<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\Classroom;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Tests\TestCase;

class AuthRbacTest extends TestCase
{
    use DatabaseMigrations;

    public function test_user_can_login_with_valid_credentials(): void
    {
        $user = User::create([
            'full_name' => 'Nguyễn Văn Test',
            'email' => 'test@demo.vn',
            'password' => 'password',
            'role' => Role::Teacher,
            'status' => 'active',
        ]);

        $response = $this->postJson('/api/auth/login', [
            'email' => 'test@demo.vn',
            'password' => 'password',
        ]);

        $response->assertStatus(200)
            ->assertJsonStructure(['access_token', 'user' => ['id', 'email', 'role']]);
    }

    public function test_locked_user_cannot_login(): void
    {
        User::create([
            'full_name' => 'Người bị khóa',
            'email' => 'locked@demo.vn',
            'password' => 'password',
            'role' => Role::Student,
            'status' => 'locked',
        ]);

        $response = $this->postJson('/api/auth/login', [
            'email' => 'locked@demo.vn',
            'password' => 'password',
        ]);

        $response->assertStatus(403);
    }

    public function test_student_cannot_access_admin_dashboard(): void
    {
        $student = User::create([
            'full_name' => 'Học sinh A',
            'email' => 'hs@demo.vn',
            'password' => 'password',
            'role' => Role::Student,
            'status' => 'active',
        ]);

        $token = $student->createToken('token')->plainTextToken;

        $response = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/admin/dashboard/stats');

        $response->assertStatus(403);
    }

    public function test_admin_can_access_admin_dashboard(): void
    {
        $admin = User::create([
            'full_name' => 'Admin Boss',
            'email' => 'adminboss@demo.vn',
            'password' => 'password',
            'role' => Role::Admin,
            'status' => 'active',
        ]);

        $token = $admin->createToken('token')->plainTextToken;

        $response = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/admin/dashboard/stats');

        $response->assertStatus(200)
            ->assertJsonStructure(['users', 'stats']);
    }

    public function test_student_can_join_classroom_with_code(): void
    {
        $teacher = User::create([
            'full_name' => 'Thầy Giáo',
            'email' => 'thay@demo.vn',
            'password' => 'password',
            'role' => Role::Teacher,
            'status' => 'active',
        ]);

        $subject = Subject::create([
            'code' => 'TEST101',
            'name' => 'Môn Test',
        ]);

        $classroom = Classroom::create([
            'teacher_id' => $teacher->id,
            'subject_id' => $subject->id,
            'name' => 'Lớp Test',
            'class_code' => 'ABC999',
            'is_active' => true,
        ]);

        $student = User::create([
            'full_name' => 'Học sinh B',
            'email' => 'hsb@demo.vn',
            'password' => 'password',
            'role' => Role::Student,
            'status' => 'active',
        ]);

        $token = $student->createToken('token')->plainTextToken;

        $response = $this->withHeader('Authorization', "Bearer {$token}")
            ->postJson('/api/student/classrooms/join', [
                'class_code' => 'ABC999',
            ]);

        $response->assertStatus(201)
            ->assertJsonPath('classroom.id', $classroom->id);
    }
}

