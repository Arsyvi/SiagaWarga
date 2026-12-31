<?php

namespace Tests\Feature;

use App\Models\Emergency;
use App\Models\Perumahan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SiagaWargaTest extends TestCase
{
    use RefreshDatabase;

    private function makePerumahan(string $nama = 'Perumahan A'): Perumahan
    {
        return Perumahan::create([
            'nama' => $nama,
            'alamat' => 'Jl. Contoh No. 1',
            'kota' => 'Bandung',
        ]);
    }

    private function makeUser(Perumahan $perumahan, string $role = User::ROLE_USER, array $extra = []): User
    {
        static $counter = 0;
        $counter++;

        return User::create(array_merge([
            'name' => 'Warga '.$counter,
            'phone' => '08120000'.str_pad((string) $counter, 4, '0', STR_PAD_LEFT),
            'perumahan_id' => $perumahan->id,
            'alamat' => 'Blok A / No. '.$counter,
            'role' => $role,
            'password' => 'password',
        ], $extra));
    }

    public function test_warga_bisa_daftar_login_dan_melihat_profil(): void
    {
        $perumahan = $this->makePerumahan();

        $register = $this->postJson('/api/register', [
            'name' => 'Budi',
            'phone' => '+62 812-0000-0099',
            'perumahan_id' => $perumahan->id,
            'alamat' => 'Blok C / No. 3',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
        ]);

        $register->assertCreated()
            ->assertJsonPath('user.phone', '081200000099')
            ->assertJsonPath('user.role', 'user')
            ->assertJsonPath('user.perumahan.nama', 'Perumahan A');

        $login = $this->postJson('/api/login', [
            'identifier' => '081200000099',
            'password' => 'rahasia123',
        ]);
        $login->assertOk()->assertJsonStructure(['token', 'user']);

        $this->withToken($login->json('token'))
            ->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('name', 'Budi')
            ->assertJsonPath('emergencies_count', 0);

        $this->postJson('/api/login', [
            'identifier' => '081200000099',
            'password' => 'salah',
        ])->assertStatus(422);

        $this->withToken($login->json('token'))->postJson('/api/logout')->assertOk();
        $this->app['auth']->forgetGuards();
        $this->withToken($login->json('token'))->getJson('/api/me')->assertUnauthorized();
    }

    public function test_alur_panic_button_respond_dan_selesai(): void
    {
        $perumahan = $this->makePerumahan();
        $korban = $this->makeUser($perumahan, User::ROLE_USER, ['panic_message' => 'Tolong, pintu rumah saya didobrak!']);
        $tetangga = $this->makeUser($perumahan);
        $admin = $this->makeUser($perumahan, User::ROLE_ADMIN);
        $wargaLain = $this->makeUser($this->makePerumahan('Perumahan B'));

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

        Sanctum::actingAs($wargaLain);
        $this->getJson("/api/emergencies/{$emergencyId}")->assertForbidden();
        $this->getJson('/api/emergencies/active')->assertOk()->assertJsonCount(0);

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

        // Admin tidak boleh mensuspend owner atau sesama admin.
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

    public function test_admin_bisa_kelola_data_perumahan(): void
    {
        $perumahan = $this->makePerumahan();
        $admin = $this->makeUser($perumahan, User::ROLE_ADMIN);
        $warga = $this->makeUser($perumahan);

        Sanctum::actingAs($warga);
        $this->getJson('/api/admin/perumahan')->assertForbidden();
        $this->postJson('/api/admin/perumahan', ['nama' => 'X', 'alamat' => 'Y', 'kota' => 'Z'])->assertForbidden();

        Sanctum::actingAs($admin);
        $this->getJson('/api/perumahan')->assertOk()->assertJsonCount(1);

        $create = $this->postJson('/api/admin/perumahan', [
            'nama' => 'Perumahan Baru',
            'alamat' => 'Jl. Baru No. 2',
            'kota' => 'Depok',
        ]);
        $create->assertCreated()->assertJsonPath('nama', 'Perumahan Baru');
        $id = $create->json('id');

        $this->putJson("/api/admin/perumahan/{$id}", [
            'nama' => 'Perumahan Baru Sekali',
            'alamat' => 'Jl. Baru No. 3',
            'kota' => 'Depok',
        ])->assertOk()->assertJsonPath('nama', 'Perumahan Baru Sekali');

        $this->deleteJson("/api/admin/perumahan/{$id}")->assertOk();
        $this->assertDatabaseMissing('perumahan', ['id' => $id]);

        // Perumahan yang masih punya warga tidak boleh dihapus.
        $this->deleteJson("/api/admin/perumahan/{$perumahan->id}")->assertStatus(422);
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
        $this->putJson("/api/owner/users/{$warga->id}/role", ['role' => 'admin'])
            ->assertOk()
            ->assertJsonPath('user.role', 'admin');

        $this->putJson("/api/owner/users/{$warga->id}/role", ['role' => 'user'])
            ->assertOk()
            ->assertJsonPath('user.role', 'user');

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
