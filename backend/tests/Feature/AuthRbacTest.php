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

    public function test_user_can_register_as_student(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'full_name' => 'Nguyễn Văn Đăng Ký',
            'email' => 'Student.New@demo.vn',
            'role' => 'student',
            'student_code' => 'SV2026999',
            'password' => 'secret123',
            'terms_accepted' => true,
            'password_confirmation' => 'secret123',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('email', 'student.new@demo.vn')
            ->assertJsonPath('email_verification_required', true)
            ->assertJsonMissingPath('access_token');

        $this->assertDatabaseHas('users', [
            'email' => 'student.new@demo.vn',
            'role' => 'student',
            'student_code' => 'SV2026999',
            'status' => 'active',
        ]);
    }

    public function test_public_registration_and_verification_reject_teacher_role(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'full_name' => 'ThS. Trần Văn Giảng Viên',
            'email' => 'teacher.new@demo.vn',
            'role' => 'teacher',
            'student_code' => 'SHOULD_BE_IGNORED',
            'password' => 'secret123',
            'terms_accepted' => true,
            'password_confirmation' => 'secret123',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['role']);

        $this->assertDatabaseMissing('users', [
            'email' => 'teacher.new@demo.vn',
        ]);

        $this->postJson('/api/auth/email/verification/confirm', [
            'email' => 'teacher.new@demo.vn',
            'code' => '123456',
            'role' => 'teacher',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['role']);
    }

    public function test_public_registration_requires_terms_acceptance(): void
    {
        $payload = [
            'full_name' => 'Nguyễn Văn Đăng Ký',
            'email' => 'no-consent@demo.vn',
            'role' => 'student',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
        ];

        $this->postJson('/api/auth/register', $payload)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['terms_accepted']);

        $this->postJson('/api/auth/register', array_merge($payload, [
            'terms_accepted' => false,
        ]))->assertUnprocessable()
            ->assertJsonValidationErrors(['terms_accepted']);

        $this->assertDatabaseMissing('users', ['email' => $payload['email']]);
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_public_registration_rejects_admin_role(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'full_name' => 'Fake Admin',
            'email' => 'fakeadmin@demo.vn',
            'role' => 'admin',
            'password' => 'secret123',
            'terms_accepted' => true,
            'password_confirmation' => 'secret123',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['role']);

        $this->assertDatabaseMissing('users', [
            'email' => 'fakeadmin@demo.vn',
        ]);
    }

    public function test_registration_validates_duplicates_confirmation_and_blank_student_code(): void
    {
        // First student with blank student_code
        $this->postJson('/api/auth/register', [
            'full_name' => 'Học sinh Một',
            'email' => 'hs1@demo.vn',
            'role' => 'student',
            'student_code' => '   ',
            'password' => 'secret123',
            'terms_accepted' => true,
            'password_confirmation' => 'secret123',
        ])->assertStatus(201);
        $this->assertDatabaseHas('users', ['email' => 'hs1@demo.vn', 'student_code' => null]);

        // Second student also with blank student_code should succeed without unique collision
        $this->postJson('/api/auth/register', [
            'full_name' => 'Học sinh Hai',
            'email' => 'hs2@demo.vn',
            'role' => 'student',
            'student_code' => '',
            'password' => 'secret123',
            'terms_accepted' => true,
            'password_confirmation' => 'secret123',
        ])->assertStatus(201);
        $this->assertDatabaseHas('users', ['email' => 'hs2@demo.vn', 'student_code' => null]);

        // Duplicate email rejected
        $this->postJson('/api/auth/register', [
            'full_name' => 'Trùng Email',
            'email' => 'hs1@demo.vn',
            'role' => 'student',
            'password' => 'secret123',
            'terms_accepted' => true,
            'password_confirmation' => 'secret123',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['email']);

        // Mismatched confirmation rejected
        $this->postJson('/api/auth/register', [
            'full_name' => 'Sai Mật Khẩu',
            'email' => 'hs3@demo.vn',
            'role' => 'student',
            'password' => 'secret123',
            'terms_accepted' => true,
            'password_confirmation' => 'khongkhop',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['password']);
    }
}
