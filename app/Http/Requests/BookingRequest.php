<?php

namespace App\Http\Requests;

use App\Models\Complaint;
use App\Models\Doctor;
use App\Models\Visit;
use Carbon\Carbon;
use Illuminate\Foundation\Http\FormRequest;

class BookingRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true; // handled by auth/role middleware
    }

    /**
     * Get the validation rules that apply to the request.
     */
    public function rules(): array
    {
        return [
            'complaint_id' => ['required', 'exists:complaints,id'],
            'doctor_id' => ['required', 'exists:doctors,id'],
            'booking_date' => ['required', 'date', 'after_or_equal:today'],
            'booking_time' => ['required', 'regex:/^\d{2}:\d{2}(:\d{2})?$/'],
        ];
    }

    /**
     * Custom validation logic to ensure integrity (anti-tamper & anti-conflict checks).
     */
    public function withValidator($validator)
    {
        $validator->after(function ($validator) {
            $complaintId = $this->input('complaint_id');
            $doctorId = $this->input('doctor_id');
            $bookingDate = $this->input('booking_date');
            $bookingTime = $this->input('booking_time');

            $complaint = $complaintId ? Complaint::find($complaintId) : null;
            $doctor = $doctorId ? Doctor::find($doctorId) : null;

            if ($complaint && $doctor) {
                // Check if doctor's specialization matches complaint's specialization
                if ($complaint->specialization_id !== $doctor->specialization_id) {
                    $validator->errors()->add(
                        'doctor_id',
                        'Dokter yang dipilih tidak memiliki spesialisasi yang sesuai dengan keluhan Anda (Penyimpangan data terdeteksi).'
                    );
                }
            }

            if ($bookingDate && $bookingTime && !$validator->errors()->has('booking_date') && !$validator->errors()->has('booking_time')) {
                $bookingDateTime = Carbon::parse($bookingDate . ' ' . $bookingTime);

                // Prevent booking a past time slot on the current date
                if ($bookingDateTime->isPast()) {
                    $validator->errors()->add(
                        'booking_time',
                        'Jam kunjungan yang dipilih sudah lewat. Silakan pilih waktu yang akan datang.'
                    );
                }

                // Enforce doctor's practice schedule (days & hours)
                if ($doctor) {
                    $scheduleError = $doctor->validateBookingSchedule($bookingDate, $bookingTime);
                    if ($scheduleError !== null) {
                        $field = str_contains($scheduleError, 'hari') ? 'booking_date' : 'booking_time';
                        $validator->errors()->add($field, $scheduleError);
                    }
                }

                // Prevent double-booking for the same doctor, date, and time
                if ($doctorId) {
                    $hasConflict = Visit::where('doctor_id', $doctorId)
                        ->whereDate('booking_date', $bookingDate)
                        ->whereTime('booking_time', $bookingDateTime->format('H:i:s'))
                        ->whereIn('status', ['menunggu', 'dikonfirmasi'])
                        ->exists();

                    if ($hasConflict) {
                        $validator->errors()->add(
                            'booking_time',
                            'Jadwal dokter pada tanggal dan jam tersebut sudah dibooking pasien lain. Silakan pilih jam lain.'
                        );
                    }
                }
            }
        });
    }

    /**
     * Custom validation error messages.
     */
    public function messages(): array
    {
        return [
            'complaint_id.required' => 'Keluhan wajib dipilih.',
            'complaint_id.exists' => 'Keluhan tidak terdaftar di sistem.',
            'doctor_id.required' => 'Dokter wajib dipilih.',
            'doctor_id.exists' => 'Dokter tidak terdaftar di sistem.',
            'booking_date.required' => 'Tanggal kunjungan wajib diisi.',
            'booking_date.date' => 'Format tanggal tidak valid.',
            'booking_date.after_or_equal' => 'Tanggal kunjungan tidak boleh di masa lalu.',
            'booking_time.required' => 'Waktu kunjungan wajib diisi.',
            'booking_time.regex' => 'Format waktu kunjungan tidak valid.',
        ];
    }
}
