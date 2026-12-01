/**
 * SiKlinik - Booking Portal Form Wizard and AJAX Filters
 * Controls step navigations, dynamically loads doctors, and populates booking summaries.
 */

document.addEventListener('DOMContentLoaded', () => {
    let currentStep = 1;
    const totalSteps = 4;

    // Elements
    const prevBtn = document.getElementById('prev-btn');
    const nextBtn = document.getElementById('next-btn');
    const submitBtn = document.getElementById('submit-btn');
    const complaintSelect = document.getElementById('complaint_id');
    const doctorIdInput = document.getElementById('doctor_id');
    const doctorContainer = document.getElementById('doctor-container');
    const doctorLoading = document.getElementById('doctor-loading');
    const doctorEmpty = document.getElementById('doctor-empty');

    const bookingDateInput = document.getElementById('booking_date');
    const bookingTimeInput = document.getElementById('booking_time');
    const step3ScheduleBox = document.getElementById('step3-schedule-box');
    const step3DoctorName = document.getElementById('step3-doctor-name');
    const step3DoctorSchedule = document.getElementById('step3-doctor-schedule');
    const step3ScheduleStatus = document.getElementById('step3-schedule-status');
    const step3ScheduleError = document.getElementById('step3-schedule-error');
    const step3ScheduleErrorText = document.getElementById('step3-schedule-error-text');

    // Custom Notification Modal Elements
    const alertModal = document.getElementById('booking-alert-modal');
    const alertTitle = document.getElementById('booking-alert-title');
    const alertMessage = document.getElementById('booking-alert-message');
    const alertScheduleBox = document.getElementById('booking-alert-schedule-box');
    const alertScheduleText = document.getElementById('booking-alert-schedule-text');
    const alertCloseBtn = document.getElementById('booking-alert-close-btn');
    let pendingFocusEl = null;

    function showBookingAlert({ title = 'Perhatian', message = '', scheduleHint = '', focusEl = null }) {
        if (!alertModal) {
            alert(message);
            return;
        }
        alertTitle.textContent = title;
        alertMessage.textContent = message;
        pendingFocusEl = focusEl;

        if (scheduleHint && alertScheduleBox && alertScheduleText) {
            alertScheduleText.textContent = scheduleHint;
            alertScheduleBox.classList.remove('hidden');
        } else if (alertScheduleBox) {
            alertScheduleBox.classList.add('hidden');
        }

        alertModal.classList.remove('hidden');
        if (alertCloseBtn) {
            alertCloseBtn.focus();
        }
    }

    function closeBookingAlert() {
        if (!alertModal) return;
        alertModal.classList.add('hidden');
        if (pendingFocusEl && typeof pendingFocusEl.focus === 'function') {
            pendingFocusEl.focus();
            pendingFocusEl = null;
        }
    }

    if (alertCloseBtn) {
        alertCloseBtn.addEventListener('click', closeBookingAlert);
    }
    if (alertModal) {
        alertModal.addEventListener('click', (e) => {
            if (e.target === alertModal) closeBookingAlert();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !alertModal.classList.contains('hidden')) {
                closeBookingAlert();
            }
        });
    }

    // Summary Elements
    const summaryComplaint = document.getElementById('summary-complaint');
    const summaryDoctorName = document.getElementById('summary-doctor-name');
    const summaryDoctorSpec = document.getElementById('summary-doctor-spec');
    const summaryDoctorSchedule = document.getElementById('summary-doctor-schedule');
    const summaryBookingDatetime = document.getElementById('summary-booking-datetime');

    // Object to hold active selections for the summary step
    let selectedDoctorData = {
        name: '',
        specialization: '',
        schedule: ''
    };

    // 1. AJAX FETCH: Fetch doctors list when complaint is chosen
    if (complaintSelect) {
        complaintSelect.addEventListener('change', () => {
            const complaintId = complaintSelect.value;
            
            // Reset selected doctor
            doctorIdInput.value = '';
            
            // Show Loader and Clear cards
            doctorContainer.innerHTML = '';
            doctorEmpty.classList.add('hidden');
            doctorLoading.classList.remove('hidden');

            // Execute fetch API
            fetch(`/patient/booking/doctors?complaint_id=${complaintId}`)
                .then(response => response.json())
                .then(data => {
                    doctorLoading.classList.add('hidden');
                    
                    if (data.doctors.length === 0) {
                        doctorEmpty.classList.remove('hidden');
                        return;
                    }

                    // Render doctor cards
                    data.doctors.forEach(doctor => {
                        const card = document.createElement('div');
                        card.className = 'doctor-select-card bg-white rounded-xl p-4 flex flex-col justify-between gap-3 border shadow-sm relative overflow-hidden';
                        card.setAttribute('data-id', doctor.id);
                        card.setAttribute('data-name', doctor.name);
                        card.setAttribute('data-spec', doctor.specialization);
                        card.setAttribute('data-schedule', doctor.schedule);

                        const topRow = document.createElement('div');
                        topRow.className = 'flex items-start justify-between';

                        const infoCol = document.createElement('div');
                        infoCol.className = 'flex flex-col gap-0.5';

                        const nameEl = document.createElement('h4');
                        nameEl.className = 'font-bold text-slate-800 text-sm';
                        nameEl.textContent = doctor.name;

                        const specEl = document.createElement('span');
                        specEl.className = 'text-xs font-semibold px-2 py-0.5 self-start rounded bg-blue-50 text-blue-700 mt-1';
                        specEl.textContent = doctor.specialization;

                        const feeEl = document.createElement('span');
                        feeEl.className = 'text-sm font-semibold text-slate-700 mt-2';
                        feeEl.textContent = doctor.consultation_fee_formatted;

                        infoCol.append(nameEl, specEl, feeEl);

                        const badgeCol = document.createElement('div');
                        badgeCol.className = 'flex flex-col items-end gap-2';

                        const selectBadge = document.createElement('span');
                        selectBadge.className = 'select-badge px-2.5 py-1 rounded-full text-xs font-bold border border-slate-200 text-slate-500 bg-slate-50 transition select-none';
                        selectBadge.textContent = 'Pilih Dokter';

                        const checkBadge = document.createElement('span');
                        checkBadge.className = 'check-badge opacity-0 scale-95 transition p-1 bg-blue-600 text-white rounded-full';
                        checkBadge.innerHTML = `<svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>`;

                        badgeCol.append(selectBadge, checkBadge);
                        topRow.append(infoCol, badgeCol);

                        const scheduleRow = document.createElement('div');
                        scheduleRow.className = 'border-t border-slate-100 pt-2 flex flex-col gap-0.5 text-xs text-slate-500';

                        const scheduleLabel = document.createElement('span');
                        scheduleLabel.className = 'font-bold uppercase tracking-wider text-[9px] text-slate-400';
                        scheduleLabel.textContent = 'Jadwal Praktek';

                        const scheduleVal = document.createElement('span');
                        scheduleVal.className = 'font-medium text-slate-700';
                        scheduleVal.textContent = doctor.schedule;

                        scheduleRow.append(scheduleLabel, scheduleVal);
                        card.append(topRow, scheduleRow);

                        // Add Select Click Handler
                        card.addEventListener('click', () => {
                            // Remove selection class from others
                            document.querySelectorAll('.doctor-select-card').forEach(c => {
                                c.classList.remove('selected');
                                const badge = c.querySelector('.select-badge');
                                if (badge) {
                                    badge.textContent = 'Pilih Dokter';
                                    badge.className = 'select-badge px-2.5 py-1 rounded-full text-xs font-bold border border-slate-200 text-slate-500 bg-slate-50 transition select-none';
                                }
                                const check = c.querySelector('.check-badge');
                                if (check) check.classList.add('opacity-0');
                            });

                            // Select current card
                            card.classList.add('selected');
                            const badge = card.querySelector('.select-badge');
                            if (badge) {
                                badge.textContent = '✓ Terpilih';
                                badge.className = 'select-badge px-2.5 py-1 rounded-full text-xs font-bold border border-blue-600 text-white bg-blue-600 transition select-none';
                            }
                            const check = card.querySelector('.check-badge');
                            if (check) check.classList.remove('opacity-0');
                            
                            // Bind value to input
                            doctorIdInput.value = doctor.id;

                            // Cache details for summary page & Step 3 schedule check
                            selectedDoctorData.name = doctor.name;
                            selectedDoctorData.specialization = doctor.specialization;
                            selectedDoctorData.schedule = doctor.schedule;
                            selectedDoctorData.consultation_fee = doctor.consultation_fee;
                            selectedDoctorData.consultation_fee_formatted = doctor.consultation_fee_formatted;

                            if (step3ScheduleBox && step3DoctorName && step3DoctorSchedule) {
                                step3DoctorName.textContent = doctor.name;
                                step3DoctorSchedule.textContent = doctor.schedule;
                                step3ScheduleBox.classList.remove('hidden');
                            }
                            if (step3ScheduleStatus) {
                                step3ScheduleStatus.classList.add('hidden');
                            }
                            if (step3ScheduleError) {
                                step3ScheduleError.classList.add('hidden');
                                if (step3ScheduleErrorText) step3ScheduleErrorText.textContent = '';
                            }
                            checkStep3Live();
                        });

                        doctorContainer.appendChild(card);
                    });
                })
                .catch(error => {
                    console.error('Error fetching doctors:', error);
                    doctorLoading.classList.add('hidden');
                    doctorEmpty.classList.remove('hidden');
                });
        });
    }

    // 2. WIZARD NAVIGATION: Next/Back step triggers
    if (nextBtn && prevBtn && submitBtn) {
        
        nextBtn.addEventListener('click', () => {
            if (validateStep(currentStep)) {
                // If transitioning to Step 4, populate summary card
                if (currentStep === 3) {
                    populateSummary();
                }

                // Update Step indicators
                document.getElementById(`ind-${currentStep}`).classList.remove('active');
                document.getElementById(`ind-${currentStep}`).classList.add('completed');
                
                // Hide current panel
                document.getElementById(`step-panel-${currentStep}`).classList.add('hidden');
                
                // Show next panel
                currentStep++;
                document.getElementById(`step-panel-${currentStep}`).classList.remove('hidden');
                document.getElementById(`ind-${currentStep}`).classList.add('active');

                updateWizardControls();
            }
        });

        prevBtn.addEventListener('click', () => {
            // Update Step indicators
            document.getElementById(`ind-${currentStep}`).classList.remove('active');
            
            // Hide current panel
            document.getElementById(`step-panel-${currentStep}`).classList.add('hidden');
            
            // Show prev panel
            currentStep--;
            document.getElementById(`step-panel-${currentStep}`).classList.remove('hidden');
            document.getElementById(`ind-${currentStep}`).classList.remove('completed');
            document.getElementById(`ind-${currentStep}`).classList.add('active');

            updateWizardControls();
        });
    }

    // Helper to toggle visible buttons based on steps
    function updateWizardControls() {
        // Prev button visibility
        if (currentStep === 1) {
            prevBtn.classList.add('hidden');
        } else {
            prevBtn.classList.remove('hidden');
        }

        // Next / Submit button visibility
        if (currentStep === totalSteps) {
            nextBtn.classList.add('hidden');
            submitBtn.classList.remove('hidden');
        } else {
            nextBtn.classList.remove('hidden');
            submitBtn.classList.add('hidden');
        }
    }

    // Live Step 3 schedule validation on input change
    function setInputState(inputEl, state) {
        if (!inputEl) return;
        inputEl.classList.remove('border-slate-300', 'border-red-400', 'bg-red-50/30', 'border-emerald-400', 'bg-emerald-50/20');
        if (state === 'error') {
            inputEl.classList.add('border-red-400', 'bg-red-50/30');
        } else if (state === 'valid') {
            inputEl.classList.add('border-emerald-400', 'bg-emerald-50/20');
        } else {
            inputEl.classList.add('border-slate-300');
        }
    }

    function showStep3Error(message, focusTarget = 'both') {
        if (!step3ScheduleError) return;
        if (message) {
            if (step3ScheduleErrorText) {
                step3ScheduleErrorText.textContent = message;
            } else {
                step3ScheduleError.textContent = message;
            }
            step3ScheduleError.classList.remove('hidden', 'booking-shake');
            void step3ScheduleError.offsetWidth;
            step3ScheduleError.classList.add('booking-shake');

            if (step3ScheduleStatus) {
                step3ScheduleStatus.textContent = '! Di luar jadwal';
                step3ScheduleStatus.className = 'self-start sm:self-center px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap bg-red-100 text-red-700 border border-red-200';
            }

            if (focusTarget === 'date') {
                setInputState(bookingDateInput, 'error');
                setInputState(bookingTimeInput, bookingTimeInput?.value ? 'neutral' : 'neutral');
            } else if (focusTarget === 'time') {
                setInputState(bookingTimeInput, 'error');
            } else {
                setInputState(bookingDateInput, 'error');
                setInputState(bookingTimeInput, 'error');
            }
        } else {
            if (step3ScheduleErrorText) {
                step3ScheduleErrorText.textContent = '';
            } else {
                step3ScheduleError.textContent = '';
            }
            step3ScheduleError.classList.add('hidden');
        }
    }

    function validateDoctorSchedule(scheduleStr, dateStr, timeStr) {
        if (!scheduleStr) return null;

        const dayMap = {
            minggu: 0,
            senin: 1,
            selasa: 2,
            rabu: 3,
            kamis: 4,
            jumat: 5,
            "jum'at": 5,
            sabtu: 6,
        };

        const lower = scheduleStr.toLowerCase();
        const allowedDays = new Set();

        if (lower.includes('setiap hari')) {
            [0, 1, 2, 3, 4, 5, 6].forEach((d) => allowedDays.add(d));
        } else {
            const rangeRegex = /\b(minggu|senin|selasa|rabu|kamis|jum'?at|sabtu)\s*(?:-|–|s\/d|s\.d\.?|sampai)\s*(minggu|senin|selasa|rabu|kamis|jum'?at|sabtu)\b/gi;
            let rangeMatch;
            while ((rangeMatch = rangeRegex.exec(lower)) !== null) {
                const start = dayMap[rangeMatch[1]];
                const end = dayMap[rangeMatch[2]];
                if (start !== undefined && end !== undefined) {
                    let day = start;
                    while (true) {
                        allowedDays.add(day);
                        if (day === end) break;
                        day = (day + 1) % 7;
                    }
                }
            }

            const singleRegex = /\b(minggu|senin|selasa|rabu|kamis|jum'?at|sabtu)\b/gi;
            let singleMatch;
            while ((singleMatch = singleRegex.exec(lower)) !== null) {
                if (dayMap[singleMatch[1]] !== undefined) {
                    allowedDays.add(dayMap[singleMatch[1]]);
                }
            }
        }

        if (dateStr) {
            const parts = dateStr.split('-');
            if (parts.length === 3) {
                const localDate = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
                if (allowedDays.size > 0 && !allowedDays.has(localDate.getDay())) {
                    return {
                        target: 'date',
                        title: 'Hari Praktek Tidak Sesuai',
                        message: `Dokter ${selectedDoctorData.name} tidak praktek pada hari yang Anda pilih.`,
                    };
                }
            }
        }

        if (timeStr) {
            const timeRangeMatch = lower.match(/(\d{1,2})[:.](\d{2})\s*(?:-|–|s\/d|s\.d\.?|sampai)\s*(\d{1,2})[:.](\d{2})/i);
            const selectedParts = timeStr.split(':');
            if (timeRangeMatch && selectedParts.length >= 2) {
                const startMin = parseInt(timeRangeMatch[1], 10) * 60 + parseInt(timeRangeMatch[2], 10);
                const endMin = parseInt(timeRangeMatch[3], 10) * 60 + parseInt(timeRangeMatch[4], 10);
                const selectedMin = parseInt(selectedParts[0], 10) * 60 + parseInt(selectedParts[1], 10);

                if (selectedMin < startMin || selectedMin > endMin) {
                    return {
                        target: 'time',
                        title: 'Jam Kunjungan Di Luar Jadwal',
                        message: `Jam ${timeStr} WIB berada di luar jam praktek ${selectedDoctorData.name}.`,
                    };
                }
            }
        }

        return null;
    }

    function checkStep3Live() {
        const dateVal = bookingDateInput ? bookingDateInput.value : '';
        const timeVal = bookingTimeInput ? bookingTimeInput.value : '';

        if (dateVal) {
            const parts = dateVal.split('-');
            const selectedDate = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            if (selectedDate < today) {
                const err = {
                    target: 'date',
                    title: 'Tanggal Sudah Berlalu',
                    message: 'Tanggal kunjungan tidak boleh di masa lalu. Silakan pilih tanggal hari ini atau mendatang.',
                };
                showStep3Error(err.message, 'date');
                return err;
            }

            if (timeVal) {
                const tParts = timeVal.split(':');
                const selectedDateTime = new Date(
                    parseInt(parts[0], 10),
                    parseInt(parts[1], 10) - 1,
                    parseInt(parts[2], 10),
                    parseInt(tParts[0], 10),
                    parseInt(tParts[1], 10)
                );
                if (selectedDateTime < new Date()) {
                    const err = {
                        target: 'time',
                        title: 'Jam Sudah Berlalu',
                        message: 'Jam kunjungan yang dipilih sudah lewat untuk hari ini. Silakan pilih jam yang masih akan datang.',
                    };
                    showStep3Error(err.message, 'time');
                    return err;
                }
            }
        }

        const scheduleErr = validateDoctorSchedule(selectedDoctorData.schedule, dateVal, timeVal);
        if (scheduleErr) {
            showStep3Error(`${scheduleErr.message} Jadwal praktek: ${selectedDoctorData.schedule}.`, scheduleErr.target);
            return scheduleErr;
        }

        showStep3Error('');
        setInputState(bookingDateInput, dateVal ? 'valid' : 'neutral');
        setInputState(bookingTimeInput, timeVal ? 'valid' : 'neutral');

        if (step3ScheduleStatus) {
            if (dateVal && timeVal) {
                step3ScheduleStatus.textContent = '✓ Jadwal sesuai';
                step3ScheduleStatus.className = 'self-start sm:self-center px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap bg-emerald-100 text-emerald-700 border border-emerald-200';
            } else {
                step3ScheduleStatus.classList.add('hidden');
            }
        }

        return null;
    }

    if (bookingDateInput) {
        bookingDateInput.addEventListener('change', checkStep3Live);
    }
    if (bookingTimeInput) {
        bookingTimeInput.addEventListener('change', checkStep3Live);
        bookingTimeInput.addEventListener('input', checkStep3Live);
    }

    // Input Validations per step
    function validateStep(step) {
        if (step === 1) {
            if (!complaintSelect.value) {
                showBookingAlert({
                    title: 'Keluhan Belum Dipilih',
                    message: 'Silakan pilih keluhan atau gejala utama Anda terlebih dahulu sebelum melanjutkan.',
                    focusEl: complaintSelect,
                });
                return false;
            }
        } else if (step === 2) {
            if (!doctorIdInput.value) {
                showBookingAlert({
                    title: 'Dokter Belum Dipilih',
                    message: 'Silakan pilih salah satu dokter spesialis yang tersedia pada daftar.',
                });
                return false;
            }
        } else if (step === 3) {
            if (!bookingDateInput.value) {
                showStep3Error('Silakan tentukan tanggal kunjungan terlebih dahulu.', 'date');
                showBookingAlert({
                    title: 'Tanggal Belum Diisi',
                    message: 'Silakan tentukan tanggal kunjungan sesuai jadwal praktek dokter.',
                    scheduleHint: selectedDoctorData.schedule,
                    focusEl: bookingDateInput,
                });
                return false;
            }
            if (!bookingTimeInput.value) {
                showStep3Error('Silakan tentukan jam kunjungan terlebih dahulu.', 'time');
                showBookingAlert({
                    title: 'Jam Belum Diisi',
                    message: 'Silakan tentukan jam kunjungan sesuai jam praktek dokter.',
                    scheduleHint: selectedDoctorData.schedule,
                    focusEl: bookingTimeInput,
                });
                return false;
            }

            const err = checkStep3Live();
            if (err) {
                showBookingAlert({
                    title: err.title,
                    message: err.message,
                    scheduleHint: selectedDoctorData.schedule,
                    focusEl: err.target === 'date' ? bookingDateInput : bookingTimeInput,
                });
                return false;
            }
        }
        return true;
    }

    // Helper to format date as Indonesian weekday, day Month year (e.g. Senin, 2 Jun 2025)
    function formatIndonesianDate(dateString) {
        const parts = dateString.split('-'); // [YYYY, MM, DD]
        if (parts.length !== 3) return dateString;
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1; // 0-based index
        const day = parseInt(parts[2], 10);
        
        const date = new Date(year, month, day);
        
        const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        
        const dayName = days[date.getDay()];
        const monthName = months[date.getMonth()];
        
        return `${dayName}, ${day} ${monthName} ${year}`;
    }

    // Helper to format numbers as Rupiah currency
    function formatRupiah(amount) {
        return new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0 }).format(amount);
    }

    // Bind values to final Confirmation step
    function populateSummary() {
        const selectedComplaintText = complaintSelect.options[complaintSelect.selectedIndex].text;
        summaryComplaint.textContent = selectedComplaintText;

        summaryDoctorName.textContent = selectedDoctorData.name;
        summaryDoctorSpec.textContent = selectedDoctorData.specialization;
        summaryDoctorSchedule.textContent = selectedDoctorData.schedule;

        // Formats date to Indonesian format (e.g. Senin, 2 Jun 2025)
        const formattedDate = formatIndonesianDate(bookingDateInput.value);
        const timeVal = bookingTimeInput.value;

        summaryBookingDatetime.textContent = `${formattedDate} pukul ${timeVal} WIB`;

        // Calculate and render price breakdown
        const consultationFee = parseFloat(selectedDoctorData.consultation_fee) || 0;
        const adminFee = 5000;
        const totalFee = consultationFee + adminFee;

        document.getElementById('summary-consultation-fee').textContent = 'Rp ' + formatRupiah(consultationFee);
        document.getElementById('summary-admin-fee').textContent = 'Rp ' + formatRupiah(adminFee);
        document.getElementById('summary-total-fee').textContent = 'Rp ' + formatRupiah(totalFee);
    }
});
