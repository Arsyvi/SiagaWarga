<?php

namespace Tests\Feature;

use App\Models\Emergency;
use App\Models\EmergencyResponse;
use App\Models\Perumahan;
use App\Models\User;
use App\Models\UserReport;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SiagaWargaTest extends TestCase
{
    use RefreshDatabase;

    private function makePerumahan(): Perumahan
    {
        return Perumahan::create([
            'nama' => 'Mutiara Gading Riviera',
            'alamat' => 'Mutiara Gading Riviera',
            'kota' => '',
        ]);
    }

    private function makeUser(Perumahan $perumahan, string $role = User::ROLE_USER, array $extra = []): User
    {
        static $counter = 0;
        $counter++;

        return User::create(array_merge([
            'name' => 'Warga '.$counter,
            'nik' => '327301'.'000000'.str_pad((string) $counter, 4, '0', STR_PAD_LEFT),
            'email' => 'warga'.$counter.'@example.test',
            'phone' => '08120000'.str_pad((string) $counter, 4, '0', STR_PAD_LEFT),
            'perumahan_id' => $perumahan->id,
            'alamat' => 'Blok A / No. '.$counter,
            'role' => $role,
            'password' => 'password',
        ], $extra));
    }

    public function test_warga_bisa_login_dengan_nik_dan_mengubah_profil_terbatas(): void
    {
        $perumahan = $this->makePerumahan();
        $nik = '3273019999990001';

        $user = $this->makeUser($perumahan, User::ROLE_USER, [
            'name' => 'Budi',
            'nik' => $nik,
            'phone' => '081200000099',
            'email' => 'budi.lama@example.test',
            'password' => $nik,
        ]);

        // Fitur daftar mandiri sudah dihapus: warga berasal dari data perumahan.
        $this->postJson('/api/register', [
            'name' => 'Budi',
            'phone' => '081200000098',
            'perumahan_id' => $perumahan->id,
            'alamat' => 'Blok C / No. 3',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
        ])->assertNotFound();

        // Login memakai NIK; kata sandi awal sama dengan NIK.
        $login = $this->postJson('/api/login', [
            'nik' => $nik,
            'password' => $nik,
        ]);
        $login->assertOk()
            ->assertJsonStructure(['token', 'user'])
            ->assertJsonPath('user.nik', $nik)
            ->assertJsonPath('user.name', 'Budi');

        $this->withToken($login->json('token'))
            ->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('name', 'Budi')
            ->assertJsonPath('nik', $nik)
            ->assertJsonPath('emergencies_count', 0);

        $this->postJson('/api/login', ['nik' => $nik, 'password' => 'salah'])->assertStatus(422);
        $this->postJson('/api/login', ['nik' => '3273019999990099', 'password' => $nik])->assertStatus(422);
        $this->postJson('/api/login', ['nik' => '123', 'password' => $nik])->assertStatus(422);

        // Warga hanya dapat mengubah nomor HP, email, dan alamat rumah.
        $this->withToken($login->json('token'))
            ->putJson('/api/profile', [
                'phone' => '+62 812-3456-7890',
                'email' => 'Budi.Baru@Example.com',
                'alamat' => 'Blok C / No. 3',
                'name' => 'Nama Diubah',
                'nik' => '3273018888880001',
                'perumahan_id' => 999999,
            ])
            ->assertOk()
            ->assertJsonPath('phone', '081234567890')
            ->assertJsonPath('email', 'budi.baru@example.com')
            ->assertJsonPath('alamat', 'Blok C / No. 3')
            ->assertJsonPath('name', 'Budi')
            ->assertJsonPath('nik', $nik)
            ->assertJsonPath('perumahan_id', $perumahan->id);

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'name' => 'Budi',
            'nik' => $nik,
            'perumahan_id' => $perumahan->id,
            'phone' => '081234567890',
            'email' => 'budi.baru@example.com',
        ]);

        // Nomor HP & email milik akun lain ditolak.
        $this->makeUser($perumahan, User::ROLE_USER, [
            'phone' => '081211112222',
            'email' => 'terpakai@example.test',
        ]);
        $this->withToken($login->json('token'))
            ->putJson('/api/profile', ['phone' => '081211112222'])
            ->assertStatus(422);
        $this->withToken($login->json('token'))
            ->putJson('/api/profile', ['email' => 'terpakai@example.test'])
            ->assertStatus(422);

        // Warga dapat mengganti kata sandi awal.
        $this->withToken($login->json('token'))
            ->putJson('/api/profile/password', [
                'current_password' => $nik,
                'password' => 'rahasia123',
                'password_confirmation' => 'rahasia123',
            ])
            ->assertOk();

        $this->postJson('/api/login', ['nik' => $nik, 'password' => $nik])->assertStatus(422);
        $loginBaru = $this->postJson('/api/login', ['nik' => $nik, 'password' => 'rahasia123']);
        $loginBaru->assertOk();

        $this->app['auth']->forgetGuards();
        $this->withToken($loginBaru->json('token'))->postJson('/api/logout')->assertOk();
        $this->app['auth']->forgetGuards();
        $this->withToken($loginBaru->json('token'))->getJson('/api/me')->assertUnauthorized();
    }

    public function test_admin_dan_owner_bisa_tambah_dan_edit_data_warga(): void
    {
        $perumahan = $this->makePerumahan();
        $owner = $this->makeUser($perumahan, User::ROLE_OWNER);
        $admin = $this->makeUser($perumahan, User::ROLE_ADMIN);
        $adminLain = $this->makeUser($perumahan, User::ROLE_ADMIN);
        $warga = $this->makeUser($perumahan);

        $payload = [
            'name' => 'Warga Baru',
            'nik' => '3273017777770001',
            'phone' => '081277778888',
            'email' => 'warga.baru@example.test',
            'alamat' => 'Blok D / No. 4',
        ];

        // Warga biasa tidak boleh menambah atau mengedit data warga.
        Sanctum::actingAs($warga);
        $this->postJson('/api/admin/residents', $payload)->assertForbidden();
        $this->putJson("/api/admin/residents/{$adminLain->id}", $payload)->assertForbidden();

        // Ketua RT (role admin) menambah warga; perumahan_id dari request diabaikan dan masuk ke satu perumahan.
        Sanctum::actingAs($admin);
        $create = $this->postJson('/api/admin/residents', $payload + ['perumahan_id' => 999999]);
        $create->assertCreated()
            ->assertJsonPath('user.name', 'Warga Baru')
            ->assertJsonPath('user.nik', '3273017777770001')
            ->assertJsonPath('user.role', 'user')
            ->assertJsonPath('user.perumahan_id', $perumahan->id)
            ->assertJsonPath('user.email', 'warga.baru@example.test');

        $baruId = $create->json('user.id');

        // Kata sandi awal = NIK.
        $this->postJson('/api/login', [
            'nik' => '3273017777770001',
            'password' => '3273017777770001',
        ])->assertOk()->assertJsonPath('user.id', $baruId);

        // NIK, telepon, dan email duplikat ditolak.
        $this->postJson('/api/admin/residents', $payload)->assertStatus(422)->assertJsonValidationErrors(['nik', 'phone', 'email']);
        $this->postJson('/api/admin/residents', array_merge($payload, [
            'nik' => '3273017777770002',
            'phone' => '0812',
            'email' => 'bukan-email',
        ]))->assertStatus(422)->assertJsonValidationErrors(['phone', 'email']);

        // Ketua RT dapat mengedit data warga biasa.
        $update = $this->putJson("/api/admin/residents/{$baruId}", [
            'name' => 'Warga Baru Diperbarui',
            'nik' => '3273017777770009',
            'phone' => '+62 812-7777-9999',
            'email' => 'warga.diperbarui@example.test',
            'alamat' => 'Blok E / No. 8',
        ]);
        $update->assertOk()
            ->assertJsonPath('user.name', 'Warga Baru Diperbarui')
            ->assertJsonPath('user.nik', '3273017777770009')
            ->assertJsonPath('user.phone', '081277779999')
            ->assertJsonPath('user.email', 'warga.diperbarui@example.test')
            ->assertJsonPath('user.alamat', 'Blok E / No. 8');

        // Ketua RT tidak dapat mengedit sesama Ketua RT, Owner, atau akun sendiri.
        $this->putJson("/api/admin/residents/{$adminLain->id}", $payload)->assertForbidden();
        $this->putJson("/api/admin/residents/{$owner->id}", $payload)->assertForbidden();
        $this->putJson('/api/admin/residents/'.$admin->id, $payload)->assertStatus(422);

        // Owner dapat menambah warga tanpa memilih perumahan; warga otomatis masuk ke satu perumahan.
        Sanctum::actingAs($owner);
        $ownerCreate = $this->postJson('/api/admin/residents', array_merge($payload, [
            'nik' => '3273017777770010',
            'phone' => '081277770010',
            'email' => 'warga.kedua@example.test',
        ]));
        $ownerCreate->assertCreated()
            ->assertJsonPath('user.perumahan_id', $perumahan->id);

        // Owner dapat mengedit data Ketua RT (bukan owner) dan warga biasa.
        $this->putJson("/api/admin/residents/{$adminLain->id}", array_merge($payload, [
            'nik' => '3273017777770012',
            'phone' => '081277770012',
            'email' => 'admin.diedit@example.test',
        ]))->assertOk()->assertJsonPath('user.name', 'Warga Baru');

        // Pencarian daftar warga mencakup NIK dan email.
        Sanctum::actingAs($admin);
        $this->getJson('/api/admin/residents?search=3273017777770009')
            ->assertOk()
            ->assertJsonPath('0.id', $baruId);
        $this->getJson('/api/admin/residents?search=warga.diperbarui@example.test')
            ->assertOk()
            ->assertJsonPath('0.id', $baruId);
    }

    public function test_ketua_rt_dan_owner_bisa_menghapus_data_warga(): void
    {
        $perumahan = $this->makePerumahan();
        $owner = $this->makeUser($perumahan, User::ROLE_OWNER);
        $admin = $this->makeUser($perumahan, User::ROLE_ADMIN);
        $adminLain = $this->makeUser($perumahan, User::ROLE_ADMIN);
        $warga = $this->makeUser($perumahan);
        $wargaKedua = $this->makeUser($perumahan);
        $penolong = $this->makeUser($perumahan);

        $emergency = Emergency::create([
            'user_id' => $warga->id,
            'perumahan_id' => $perumahan->id,
            'category' => 'keamanan',
            'message' => 'Darurat untuk diuji hapus.',
            'status' => Emergency::STATUS_ACTIVE,
            'triggered_at' => now(),
        ]);
        EmergencyResponse::create([
            'emergency_id' => $emergency->id,
            'user_id' => $penolong->id,
            'responded_at' => now(),
        ]);
        UserReport::create([
            'reporter_id' => $admin->id,
            'reported_user_id' => $warga->id,
            'reason' => 'Tes hapus data warga',
            'days' => 3,
            'suspended_until' => now()->addDays(3),
        ]);

        // Warga biasa tidak boleh menghapus data warga.
        Sanctum::actingAs($warga);
        $this->deleteJson("/api/admin/residents/{$wargaKedua->id}")->assertForbidden();

        // Ketua RT tidak boleh menghapus Owner, sesama Ketua RT, atau akun sendiri.
        Sanctum::actingAs($admin);
        $this->deleteJson("/api/admin/residents/{$owner->id}")->assertForbidden();
        $this->deleteJson("/api/admin/residents/{$adminLain->id}")->assertForbidden();
        $this->deleteJson("/api/admin/residents/{$admin->id}")->assertStatus(422);

        // Ketua RT dapat menghapus warga biasa beserta riwayat dan laporannya.
        $delete = $this->deleteJson("/api/admin/residents/{$warga->id}");
        $delete->assertOk();
        $this->assertStringContainsString('berhasil dihapus', (string) $delete->json('message'));
        $this->assertDatabaseMissing('users', ['id' => $warga->id]);
        $this->assertDatabaseMissing('emergencies', ['id' => $emergency->id]);
        $this->assertDatabaseMissing('emergency_responses', ['emergency_id' => $emergency->id]);
        $this->assertDatabaseMissing('user_reports', ['reported_user_id' => $warga->id]);

        // Owner dapat menghapus Ketua RT, tetapi bukan akun sendiri.
        Sanctum::actingAs($owner);
        $this->deleteJson("/api/admin/residents/{$owner->id}")->assertForbidden();
        $this->deleteJson("/api/admin/residents/{$adminLain->id}")
            ->assertOk()
            ->assertJsonPath('message', "Data {$adminLain->name} berhasil dihapus.");
        $this->assertDatabaseMissing('users', ['id' => $adminLain->id]);
    }

    public function test_alur_panic_button_respond_dan_selesai(): void
    {
        $perumahan = $this->makePerumahan();
        $korban = $this->makeUser($perumahan, User::ROLE_USER, ['panic_message' => 'Tolong, pintu rumah saya didobrak!']);
        $tetangga = $this->makeUser($perumahan);
        $admin = $this->makeUser($perumahan, User::ROLE_ADMIN);
        $wargaLain = $this->makeUser($perumahan);

        Sanctum::actingAs($korban);
        $create = $this->postJson('/api/emergencies', ['category' => 'keamanan']);
        $create->assertCreated()
            ->assertJsonPath('status', 'active')
            ->assertJsonPath('message', 'Tolong, pintu rumah saya didobrak!')
            ->assertJsonPath('is_mine', true);

        $emergencyId = $create->json('id');

        // Korban tidak bisa membuat panic aktif kedua.
        $this->postJson('/api/emergencies', ['category' => 'medis'])->assertStatus(409);

        Sanctum::actingAs($tetangga);
        $this->getJson('/api/emergencies/active')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.user.name', $korban->name)
            ->assertJsonPath('0.is_mine', false);

        $this->postJson("/api/emergencies/{$emergencyId}/respond")
            ->assertOk()
            ->assertJsonPath('responses_count', 1)
            ->assertJsonPath('responded_by_me', true)
            ->assertJsonPath('responders.0.user_id', $tetangga->id);

        // Warga biasa lain tidak boleh mengakhiri panggilan.
        $this->postJson("/api/emergencies/{$emergencyId}/resolve")->assertForbidden();

        // Semua warga berada di satu perumahan sehingga dapat melihat panggilan yang sama.
        Sanctum::actingAs($wargaLain);
        $this->getJson("/api/emergencies/{$emergencyId}")
            ->assertOk()
            ->assertJsonPath('id', $emergencyId);
        $this->getJson('/api/emergencies/active')->assertOk()->assertJsonCount(1);

        Sanctum::actingAs($admin);
        $this->postJson("/api/emergencies/{$emergencyId}/resolve")
            ->assertOk()
            ->assertJsonPath('status', 'resolved')
            ->assertJsonPath('resolved_by.id', $admin->id);

        Sanctum::actingAs($tetangga);
        $history = $this->getJson('/api/emergencies?scope=others');
        $history->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $emergencyId)
            ->assertJsonPath('data.0.resolved_by.name', $admin->name);

        $this->getJson('/api/emergencies?scope=mine')->assertOk()->assertJsonPath('meta.total', 0);
        $this->postJson('/api/emergencies', ['category' => 'tidak-ada'])->assertStatus(422);
    }

    public function test_akun_suspend_tidak_bisa_pakai_panic_button(): void
    {
        $perumahan = $this->makePerumahan();
        $owner = $this->makeUser($perumahan, User::ROLE_OWNER);
        $admin = $this->makeUser($perumahan, User::ROLE_ADMIN);
        $warga = $this->makeUser($perumahan);
        $adminLain = $this->makeUser($perumahan, User::ROLE_ADMIN);

        Sanctum::actingAs($admin);

        // Ketua RT tidak boleh mensuspend owner atau sesama Ketua RT.
        $this->postJson("/api/admin/residents/{$owner->id}/suspend", ['reason' => 'Tes', 'days' => 3])->assertForbidden();
        $this->postJson("/api/admin/residents/{$adminLain->id}/suspend", ['reason' => 'Tes', 'days' => 3])->assertForbidden();

        $suspend = $this->postJson("/api/admin/residents/{$warga->id}/suspend", [
            'reason' => 'Sering iseng menekan tombol',
            'days' => 5,
        ]);
        $suspend->assertOk()->assertJsonPath('user.is_suspended', true);

        $this->assertDatabaseHas('user_reports', [
            'reporter_id' => $admin->id,
            'reported_user_id' => $warga->id,
            'days' => 5,
        ]);

        Sanctum::actingAs($warga->refresh());
        $this->postJson('/api/emergencies', ['category' => 'lainnya'])
            ->assertForbidden()
            ->assertJsonPath('code', 'SUSPENDED');

        Sanctum::actingAs($admin);
        $this->deleteJson("/api/admin/residents/{$warga->id}/suspend")
            ->assertOk()
            ->assertJsonPath('user.is_suspended', false);

        Sanctum::actingAs($warga->refresh());
        $this->postJson('/api/emergencies', ['category' => 'lainnya'])->assertCreated();
    }

    public function test_endpoint_kelola_perumahan_sudah_tidak_tersedia(): void
    {
        $perumahan = $this->makePerumahan();
        $admin = $this->makeUser($perumahan, User::ROLE_ADMIN);
        $warga = $this->makeUser($perumahan);

        Sanctum::actingAs($warga);
        $this->getJson('/api/admin/perumahan')->assertNotFound();
        $this->postJson('/api/admin/perumahan', ['nama' => 'X', 'alamat' => 'Y', 'kota' => 'Z'])->assertNotFound();

        Sanctum::actingAs($admin);
        $this->getJson('/api/perumahan')->assertNotFound();
        $this->postJson('/api/admin/perumahan', ['nama' => 'X', 'alamat' => 'Y', 'kota' => 'Z'])->assertNotFound();
        $this->putJson("/api/admin/perumahan/{$perumahan->id}", ['nama' => 'X', 'alamat' => 'Y', 'kota' => 'Z'])->assertNotFound();
        $this->deleteJson("/api/admin/perumahan/{$perumahan->id}")->assertNotFound();
        $this->assertDatabaseCount('perumahan', 1);
    }

    public function test_owner_bisa_mengatur_peran_admin(): void
    {
        $perumahan = $this->makePerumahan();
        $owner = $this->makeUser($perumahan, User::ROLE_OWNER);
        $admin = $this->makeUser($perumahan, User::ROLE_ADMIN);
        $warga = $this->makeUser($perumahan);

        Sanctum::actingAs($admin);
        $this->putJson("/api/owner/users/{$warga->id}/role", ['role' => 'admin'])->assertForbidden();

        Sanctum::actingAs($owner);
        $promote = $this->putJson("/api/owner/users/{$warga->id}/role", ['role' => 'admin']);
        $promote->assertOk()
            ->assertJsonPath('user.role', 'admin');
        $this->assertStringContainsString('Ketua RT', (string) $promote->json('message'));

        $demote = $this->putJson("/api/owner/users/{$warga->id}/role", ['role' => 'user']);
        $demote->assertOk()
            ->assertJsonPath('user.role', 'user');
        $this->assertStringContainsString('Warga', (string) $demote->json('message'));

        $this->putJson("/api/owner/users/{$warga->id}/role", ['role' => 'owner'])->assertStatus(422);
        $this->putJson("/api/owner/users/{$owner->id}/role", ['role' => 'admin'])->assertForbidden();
    }

    public function test_statistik_warga_dan_pesan_darurat_kustom(): void
    {
        $perumahan = $this->makePerumahan();
        $admin = $this->makeUser($perumahan, User::ROLE_ADMIN);
        $warga = $this->makeUser($perumahan);

        Emergency::create([
            'user_id' => $warga->id,
            'perumahan_id' => $perumahan->id,
            'category' => 'medis',
            'message' => 'Darurat',
            'status' => Emergency::STATUS_RESOLVED,
            'triggered_at' => now()->subDay(),
            'resolved_at' => now()->subDay()->addMinutes(10),
        ]);

        Sanctum::actingAs($admin);
        $residents = $this->getJson('/api/admin/residents')->assertOk();
        $row = collect($residents->json())->firstWhere('id', $warga->id);
        $this->assertSame(1, $row['emergencies_count']);

        Sanctum::actingAs($warga);
        $this->putJson('/api/profile', ['panic_message' => 'Pesan darurat kustom saya'])
            ->assertOk()
            ->assertJsonPath('panic_message', 'Pesan darurat kustom saya');

        $this->postJson('/api/emergencies', ['category' => 'kebakaran'])
            ->assertCreated()
            ->assertJsonPath('message', 'Pesan darurat kustom saya');
    }

    public function test_permintaan_api_tanpa_token_selalu_mendapat_respons_json_401(): void
    {
        $this->withHeaders(['Accept' => 'text/html'])
            ->get('/api/emergencies/active')
            ->assertUnauthorized()
            ->assertJsonPath('message', 'Unauthenticated.');
    }
}
