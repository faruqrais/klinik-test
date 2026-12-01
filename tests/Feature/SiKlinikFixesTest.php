<?php

namespace Tests\Feature;

use App\Models\Complaint;
use App\Models\Doctor;
use App\Models\Patient;
use App\Models\Specialization;
use App\Models\User;
use App\Models\Visit;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SiKlinikFixesTest extends TestCase
{
    use RefreshDatabase;

    private function createAdmin(): User
    {
        return User::create([
            'name' => 'Admin Test',
            'email' => 'admin@test.local',
            'password' => Hash::make('password123'),
            'role' => 'admin',
        ]);
    }

    private function createPatientUser(string $email = 'patient@test.local', string $nik = '1234567890123456'): array
    {
        $user = User::create([
            'name' => 'Pasien Test',
            'email' => $email,
            'password' => Hash::make('password123'),
            'role' => 'patient',
        ]);

        $patient = Patient::create([
            'user_id' => $user->id,
            'name' => 'Pasien Test',
            'nik' => $nik,
            'birth_date' => '2000-01-01',
            'phone' => '081234567890',
            'address' => 'Jl. Test No. 1',
        ]);

        return [$user, $patient];
    }

    public function test_admin_can_create_doctor_with_specialization_id_and_fee_for_booking(): void
    {
        $admin = $this->createAdmin();
        $spec = Specialization::create(['name' => 'Dokter Umum']);
        $complaint = Complaint::create(['name' => 'Demam', 'specialization_id' => $spec->id]);

        $response = $this->actingAs($admin)->post(route('doctors.store'), [
            'name' => 'dr. Baru, Sp.PD',
            'specialization_id' => $spec->id,
            'specialization' => 'Dokter Umum',
            'consultation_fee' => 85000,
            'schedule' => 'Senin - Jumat, 08:00 - 12:00',
            'phone' => '08123456789',
        ]);

        $response->assertRedirect(route('doctors.index'));
        $this->assertDatabaseHas('doctors', [
            'name' => 'dr. Baru, Sp.PD',
            'specialization_id' => $spec->id,
            'consultation_fee' => 85000,
        ]);

        [$patientUser] = $this->createPatientUser();
        $ajaxResponse = $this->actingAs($patientUser)->getJson(route('patient.booking.doctors', ['complaint_id' => $complaint->id]));
        $ajaxResponse->assertOk()->assertJsonFragment([
            'name' => 'dr. Baru, Sp.PD',
            'consultation_fee_formatted' => 'Rp 85.000',
        ]);
    }

    public function test_booking_rejects_past_time_and_double_booking(): void
    {
        $spec = Specialization::create(['name' => 'Dokter Umum']);
        $complaint = Complaint::create(['name' => 'Demam', 'specialization_id' => $spec->id]);
        $doctor = Doctor::create([
            'name' => 'dr. Test',
            'specialization' => 'Dokter Umum',
            'specialization_id' => $spec->id,
            'schedule' => 'Setiap Hari, 08:00 - 17:00',
            'phone' => '08111111111',
            'consultation_fee' => 75000,
        ]);

        [$user1] = $this->createPatientUser('p1@test.local', '1111111111111111');
        [$user2] = $this->createPatientUser('p2@test.local', '2222222222222222');

        // Past time today
        Carbon::setTestNow(Carbon::today()->setTime(14, 0));
        $pastResp = $this->actingAs($user1)->post(route('patient.booking.store'), [
            'complaint_id' => $complaint->id,
            'doctor_id' => $doctor->id,
            'booking_date' => Carbon::today()->toDateString(),
            'booking_time' => '10:00',
        ]);
        $pastResp->assertSessionHasErrors('booking_time');

        // Valid future booking
        $tomorrow = Carbon::tomorrow()->toDateString();
        $okResp = $this->actingAs($user1)->post(route('patient.booking.store'), [
            'complaint_id' => $complaint->id,
            'doctor_id' => $doctor->id,
            'booking_date' => $tomorrow,
            'booking_time' => '10:00',
        ]);
        $okResp->assertRedirect();

        // Double booking on same doctor/date/time
        $conflictResp = $this->actingAs($user2)->post(route('patient.booking.store'), [
            'complaint_id' => $complaint->id,
            'doctor_id' => $doctor->id,
            'booking_date' => $tomorrow,
            'booking_time' => '10:00',
        ]);
        $conflictResp->assertSessionHasErrors('booking_time');
        Carbon::setTestNow();
    }

    public function test_admin_cannot_pay_or_change_cancelled_booking(): void
    {
        $admin = $this->createAdmin();
        $spec = Specialization::create(['name' => 'Dokter Umum']);
        $doctor = Doctor::create([
            'name' => 'dr. Test',
            'specialization' => 'Dokter Umum',
            'specialization_id' => $spec->id,
            'schedule' => 'Senin',
            'phone' => '08111111111',
            'consultation_fee' => 75000,
        ]);
        [, $patient] = $this->createPatientUser();

        $booking = Visit::create([
            'patient_id' => $patient->id,
            'doctor_id' => $doctor->id,
            'visit_date' => Carbon::tomorrow()->toDateString(),
            'complaint' => 'Demam',
            'diagnosis' => 'Menunggu diagnosa dokter.',
            'status' => 'dibatalkan',
            'booking_date' => Carbon::tomorrow()->toDateString(),
            'booking_time' => '09:00',
            'booking_code' => 'SKL-TEST-0001',
            'consultation_fee' => 75000,
            'admin_fee' => 5000,
            'total_fee' => 80000,
            'payment_status' => 'belum_bayar',
        ]);

        $this->actingAs($admin)
            ->patch(route('admin.bookings.update_status', $booking->id), ['status' => 'dikonfirmasi'])
            ->assertSessionHas('error');

        $this->actingAs($admin)
            ->patch(route('admin.bookings.update_payment', $booking->id))
            ->assertSessionHas('error');

        $this->assertEquals('dibatalkan', $booking->fresh()->status);
        $this->assertEquals('belum_bayar', $booking->fresh()->payment_status);
    }

    public function test_soft_deleted_patient_cannot_login_and_logout_requires_post(): void
    {
        [$user, $patient] = $this->createPatientUser();
        $patient->delete();

        $loginResp = $this->post('/login', [
            'email' => $user->email,
            'password' => 'password123',
        ]);
        $loginResp->assertSessionHasErrors('email');
        $this->assertGuest();

        $this->get('/logout')->assertStatus(405);
    }

    public function test_booking_enforces_doctor_schedule_days_and_hours(): void
    {
        Carbon::setTestNow(Carbon::create(2026, 12, 1, 8, 0));

        $spec = Specialization::create(['name' => 'Dokter Mata']);
        $complaint = Complaint::create(['name' => 'Penglihatan Kabur', 'specialization_id' => $spec->id]);
        $doctor = Doctor::create([
            'name' => 'dr. Hendra Wijaya, Sp.M',
            'specialization' => 'Dokter Mata',
            'specialization_id' => $spec->id,
            'schedule' => 'Rabu - Jumat, 09:00 - 13:00',
            'phone' => '08777111222',
            'consultation_fee' => 150000,
        ]);

        [$user] = $this->createPatientUser('schedule@test.local', '3333333333333333');

        // Saturday 2026-12-05 should be rejected
        $saturdayResp = $this->actingAs($user)->post(route('patient.booking.store'), [
            'complaint_id' => $complaint->id,
            'doctor_id' => $doctor->id,
            'booking_date' => '2026-12-05',
            'booking_time' => '10:00',
        ]);
        $saturdayResp->assertSessionHasErrors('booking_date');

        // Thursday 2026-12-03 at 19:32 (outside 09:00 - 13:00) should be rejected
        $lateResp = $this->actingAs($user)->post(route('patient.booking.store'), [
            'complaint_id' => $complaint->id,
            'doctor_id' => $doctor->id,
            'booking_date' => '2026-12-03',
            'booking_time' => '19:32',
        ]);
        $lateResp->assertSessionHasErrors('booking_time');

        // Thursday 2026-12-03 at 10:30 should succeed
        $validResp = $this->actingAs($user)->post(route('patient.booking.store'), [
            'complaint_id' => $complaint->id,
            'doctor_id' => $doctor->id,
            'booking_date' => '2026-12-03',
            'booking_time' => '10:30',
        ]);
        $validResp->assertSessionHasNoErrors()->assertRedirect();

        Carbon::setTestNow();
    }
}
