-- Seed data for E-CASE
-- System-level lookup codes (shared across tenants, tenant_id = NULL)

-- Courts
INSERT INTO lookup_codes (tenant_id, category, code, name_en, name_ar, sort_order) VALUES
(NULL, 'court', 'civil_first', 'Civil Court of First Instance', 'محكمة أول درجة المدنية', 1),
(NULL, 'court', 'civil_appeal', 'Civil Court of Appeal', 'محكمة الاستئناف المدنية', 2),
(NULL, 'court', 'cassation', 'Court of Cassation', 'محكمة التمييز', 3),
(NULL, 'court', 'labor', 'Labor Court', 'محكمة العمل', 4),
(NULL, 'court', 'commercial', 'Commercial Court', 'المحكمة التجارية', 5),
(NULL, 'court', 'real_estate', 'Real Estate Court', 'محكمة العقارات', 6),
(NULL, 'court', 'family', 'Family Court', 'محكمة الأسرة', 7),
(NULL, 'court', 'criminal_first', 'Criminal Court of First Instance', 'محكمة أول درجة الجزائية', 8),
(NULL, 'court', 'criminal_appeal', 'Criminal Court of Appeal', 'محكمة الاستئناف الجزائية', 9),
(NULL, 'court', 'execution', 'Execution Court', 'محكمة التنفيذ', 10);

-- Case Types
INSERT INTO lookup_codes (tenant_id, category, code, name_en, name_ar, sort_order) VALUES
(NULL, 'case_type', 'civil', 'Civil', 'مدني', 1),
(NULL, 'case_type', 'commercial', 'Commercial', 'تجاري', 2),
(NULL, 'case_type', 'labor', 'Labor', 'عمالي', 3),
(NULL, 'case_type', 'real_estate', 'Real Estate', 'عقاري', 4),
(NULL, 'case_type', 'criminal', 'Criminal', 'جزائي', 5),
(NULL, 'case_type', 'family', 'Family/Personal Status', 'أحوال شخصية', 6),
(NULL, 'case_type', 'administrative', 'Administrative', 'إداري', 7),
(NULL, 'case_type', 'execution', 'Execution', 'تنفيذ', 8);

-- Case Statuses
INSERT INTO lookup_codes (tenant_id, category, code, name_en, name_ar, sort_order) VALUES
(NULL, 'case_status', 'open', 'Open', 'مفتوحة', 1),
(NULL, 'case_status', 'in_progress', 'In Progress', 'قيد التنفيذ', 2),
(NULL, 'case_status', 'pending_hearing', 'Pending Hearing', 'بانتظار جلسة', 3),
(NULL, 'case_status', 'pending_judgment', 'Pending Judgment', 'بانتظار حكم', 4),
(NULL, 'case_status', 'appealed', 'Appealed', 'مستأنفة', 5),
(NULL, 'case_status', 'closed_won', 'Closed - Won', 'مغلقة - ربح', 6),
(NULL, 'case_status', 'closed_lost', 'Closed - Lost', 'مغلقة - خسارة', 7),
(NULL, 'case_status', 'closed_settled', 'Closed - Settled', 'مغلقة - تسوية', 8),
(NULL, 'case_status', 'archived', 'Archived', 'مؤرشفة', 9);

-- Hearing Types
INSERT INTO lookup_codes (tenant_id, category, code, name_en, name_ar, sort_order) VALUES
(NULL, 'hearing_type', 'first', 'First Hearing', 'جلسة أولى', 1),
(NULL, 'hearing_type', 'follow_up', 'Follow-up', 'جلسة متابعة', 2),
(NULL, 'hearing_type', 'plea', 'Plea', 'مرافعة', 3),
(NULL, 'hearing_type', 'judgment', 'Judgment', 'حكم', 4),
(NULL, 'hearing_type', 'expert', 'Expert Session', 'جلسة خبير', 5),
(NULL, 'hearing_type', 'mediation', 'Mediation', 'وساطة', 6);

-- Emirates
INSERT INTO lookup_codes (tenant_id, category, code, name_en, name_ar, sort_order) VALUES
(NULL, 'emirate', 'dubai', 'Dubai', 'دبي', 1),
(NULL, 'emirate', 'abu_dhabi', 'Abu Dhabi', 'أبوظبي', 2),
(NULL, 'emirate', 'sharjah', 'Sharjah', 'الشارقة', 3),
(NULL, 'emirate', 'ajman', 'Ajman', 'عجمان', 4),
(NULL, 'emirate', 'ras_al_khaimah', 'Ras Al Khaimah', 'رأس الخيمة', 5),
(NULL, 'emirate', 'fujairah', 'Fujairah', 'الفجيرة', 6),
(NULL, 'emirate', 'umm_al_quwain', 'Umm Al Quwain', 'أم القيوين', 7);

-- Task Types
INSERT INTO lookup_codes (tenant_id, category, code, name_en, name_ar, sort_order) VALUES
(NULL, 'task_type', 'court_attendance', 'Court Attendance', 'حضور جلسة', 1),
(NULL, 'task_type', 'document_prep', 'Document Preparation', 'إعداد مستندات', 2),
(NULL, 'task_type', 'research', 'Legal Research', 'بحث قانوني', 3),
(NULL, 'task_type', 'client_meeting', 'Client Meeting', 'اجتماع موكل', 4),
(NULL, 'task_type', 'filing', 'Court Filing', 'تقديم للمحكمة', 5),
(NULL, 'task_type', 'follow_up', 'Follow Up', 'متابعة', 6),
(NULL, 'task_type', 'correspondence', 'Correspondence', 'مراسلات', 7),
(NULL, 'task_type', 'administrative', 'Administrative', 'إداري', 8);

-- Unit Types
INSERT INTO lookup_codes (tenant_id, category, code, name_en, name_ar, sort_order) VALUES
(NULL, 'unit_type', 'apartment', 'Apartment', 'شقة', 1),
(NULL, 'unit_type', 'villa', 'Villa', 'فيلا', 2),
(NULL, 'unit_type', 'office', 'Office', 'مكتب', 3),
(NULL, 'unit_type', 'shop', 'Shop', 'محل', 4),
(NULL, 'unit_type', 'warehouse', 'Warehouse', 'مستودع', 5),
(NULL, 'unit_type', 'land', 'Land', 'أرض', 6);

-- Payment Methods
INSERT INTO lookup_codes (tenant_id, category, code, name_en, name_ar, sort_order) VALUES
(NULL, 'payment_method', 'bank_transfer', 'Bank Transfer', 'تحويل بنكي', 1),
(NULL, 'payment_method', 'cash', 'Cash', 'نقداً', 2),
(NULL, 'payment_method', 'cheque', 'Cheque', 'شيك', 3),
(NULL, 'payment_method', 'card', 'Credit/Debit Card', 'بطاقة ائتمان', 4);
