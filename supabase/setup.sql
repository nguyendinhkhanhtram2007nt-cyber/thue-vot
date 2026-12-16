
-- THUE VOT: tao du lieu phuc vu dat vợt

-- Them ma nhom va so thu tu buoi cho goi 6 ca
ALTER TABLE public.bookings
ADD COLUMN IF NOT EXISTS series_id uuid;

ALTER TABLE public.bookings
ADD COLUMN IF NOT EXISTS week_number integer;

-- Ham tao don dat thue cong khai
CREATE OR REPLACE FUNCTION public.create_public_booking(
  p_racket_id uuid,
  p_customer_name text,
  p_phone text,
  p_student_id text,
  p_rental_type text,
  p_rental_plan text,
  p_payment_plan text,
  p_date date,
  p_class_slot text DEFAULT NULL,
  p_start_time time DEFAULT NULL,
  p_end_time time DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_series_id uuid := gen_random_uuid();
  v_start timestamptz;
  v_end timestamptz;
  v_slot_start time;
  v_slot_end time;
  v_i integer;
  v_fee integer;
  v_deposit integer;
BEGIN
  -- Kiem tra thong tin nguoi thue
  IF length(trim(coalesce(p_customer_name, ''))) < 2
     OR length(trim(coalesce(p_phone, ''))) < 9
     OR length(trim(coalesce(p_student_id, ''))) < 3 THEN
    RAISE EXCEPTION 'Vui long kiem tra ho ten, so dien thoai va MSSV.';
  END IF;

  IF p_date IS NULL OR p_date <
     (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date THEN
    RAISE EXCEPTION 'Ngay thue khong hop le.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.rackets
    WHERE id = p_racket_id AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Vot khong ton tai hoac da ngung cho thue.';
  END IF;

  IF p_rental_type NOT IN ('class', 'outside') THEN
    RAISE EXCEPTION 'Hinh thuc thue khong hop le.';
  END IF;

  -- Thue theo ca hoc
  IF p_rental_type = 'class' THEN
    IF p_class_slot NOT IN (
      '07:00-09:00',
      '09:00-11:00',
      '13:00-15:00',
      '15:00-17:00'
    ) THEN
      RAISE EXCEPTION 'Khung gio khong hop le.';
    END IF;

    IF p_rental_plan NOT IN ('single', 'term') THEN
      RAISE EXCEPTION 'Goi thue khong hop le.';
    END IF;

    IF p_payment_plan NOT IN ('upfront', 'per_class', 'half') THEN
      RAISE EXCEPTION 'Phuong an thanh toan khong hop le.';
    END IF;

    v_slot_start := split_part(p_class_slot, '-', 1)::time;
    v_slot_end := split_part(p_class_slot, '-', 2)::time;

    IF p_rental_plan = 'single' THEN
      v_start := (p_date + v_slot_start)
        AT TIME ZONE 'Asia/Ho_Chi_Minh';
      v_end := (p_date + v_slot_end)
        AT TIME ZONE 'Asia/Ho_Chi_Minh';

      INSERT INTO public.bookings (
        racket_id, customer_name, phone, student_id,
        rental_type, class_slot, start_at, end_at,
        rental_plan, payment_plan, rental_fee,
        deposit_amount, payment_status, deposit_status,
        status, series_id, week_number
      ) VALUES (
        p_racket_id, trim(p_customer_name), trim(p_phone),
        trim(p_student_id), 'class', p_class_slot,
        v_start, v_end, 'single', 'per_class',
        15000, 15000, 'unpaid', 'unpaid',
        'pending', v_series_id, 1
      );

    ELSE
      -- Goi 6 ca: moi ca 10.000 dong
      -- Tong tien thue 60.000 dong
      -- Tien coc 30.000 dong, ghi o ca dau tien
      FOR v_i IN 0..5 LOOP
        v_start := ((p_date + (v_i * 7)) + v_slot_start)
          AT TIME ZONE 'Asia/Ho_Chi_Minh';
        v_end := ((p_date + (v_i * 7)) + v_slot_end)
          AT TIME ZONE 'Asia/Ho_Chi_Minh';

        INSERT INTO public.bookings (
          racket_id, customer_name, phone, student_id,
          rental_type, class_slot, start_at, end_at,
          rental_plan, payment_plan, rental_fee,
          deposit_amount, payment_status, deposit_status,
          status, series_id, week_number
        ) VALUES (
          p_racket_id, trim(p_customer_name), trim(p_phone),
          trim(p_student_id), 'class', p_class_slot,
          v_start, v_end, 'term', p_payment_plan,
          10000,
          CASE WHEN v_i = 0 THEN 30000 ELSE 0 END,
          'unpaid', 'unpaid', 'pending',
          v_series_id, v_i + 1
        );
      END LOOP;
    END IF;

  ELSE
    -- Thue ngoai gio: gia va coc do quan tri vien xac nhan
    IF p_start_time IS NULL OR p_end_time IS NULL
       OR p_start_time < time '17:00'
       OR p_end_time <= p_start_time THEN
      RAISE EXCEPTION 'Gio thue ngoai gio khong hop le.';
    END IF;

    v_start := (p_date + p_start_time)
      AT TIME ZONE 'Asia/Ho_Chi_Minh';
    v_end := (p_date + p_end_time)
      AT TIME ZONE 'Asia/Ho_Chi_Minh';

    INSERT INTO public.bookings (
      racket_id, customer_name, phone, student_id,
      rental_type, class_slot, start_at, end_at,
      rental_plan, payment_plan, rental_fee,
      deposit_amount, payment_status, deposit_status,
      status, series_id, week_number
    ) VALUES (
      p_racket_id, trim(p_customer_name), trim(p_phone),
      trim(p_student_id), 'outside', NULL,
      v_start, v_end, 'single', 'per_class',
      0, 0, 'unpaid', 'unpaid',
      'pending', v_series_id, 1
    );
  END IF;

  RETURN v_series_id;
END;
$$;

-- Chi cho phep khach va nguoi dung da dang nhap goi ham
REVOKE ALL ON FUNCTION public.create_public_booking(
  uuid, text, text, text, text, text, text, date,
  text, time, time
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_public_booking(
  uuid, text, text, text, text, text, text, date,
  text, time, time
) TO anon, authenticated;
