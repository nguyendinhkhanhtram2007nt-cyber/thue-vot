
import React, { useEffect, useState } from "react";
import { supabase } from "./supabase";

const QR_URL =
  "https://ojuxbbtmvvkpeayltpkb.supabase.co/storage/v1/object/public/racket-images/momo-qr.png";

const packages = {
  4: 45000,
  5: 55000,
  6: 60000,
};

const slots = [
  "07:00-09:00",
  "09:00-11:00",
  "13:00-15:00",
  "15:00-17:00",
];

const money = (n) => Number(n || 0).toLocaleString("vi-VN") + "đ";

function today() {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10);
}

export default function App() {
  const [rackets, setRackets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [bookingId, setBookingId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState(0);

  const [form, setForm] = useState({
    customer_name: "",
    phone: "",
    student_id: "",
    sport: "pickleball",
    racket_id: "",
    rental_type: "class",
    rental_plan: "single",
    session_count: "",
    payment_plan: "upfront",
    date: today(),
    class_slot: "07:00-09:00",
    start_time: "17:00",
    end_time: "19:00",
  });

  useEffect(() => {
    loadRackets();
  }, []);

  async function loadRackets() {
    setLoading(true);
    const { data, error } = await supabase
      .from("rackets")
      .select("*")
      .eq("is_active", true)
      .order("code");

    if (error) {
      setError("Không tải được danh sách vợt: " + error.message);
    } else {
      setRackets(data || []);
    }
    setLoading(false);
  }

  function update(key, value) {
    setForm((old) => ({ ...old, [key]: value }));
  }

  const selectedRacket = rackets.find(
    (r) => r.id === form.racket_id
  );

  const termFee =
    form.session_count !== ""
      ? packages[Number(form.session_count)]
      : 0;

  const firstClassFee =
    form.session_count === "4"
      ? 11250
      : form.session_count === "5"
      ? 11000
      : 10000;

  function calculatePayment() {
    if (form.rental_type === "outside") return 0;

    if (form.rental_plan === "single") {
      return 15000 + 15000;
    }

    if (form.payment_plan === "upfront") {
      return termFee + 30000;
    }

    if (form.payment_plan === "half") {
      return Math.ceil(termFee / 2) + 30000;
    }

    return firstClassFee + 30000;
  }

  async function submitBooking(e) {
    e.preventDefault();
    setError("");

    if (!form.racket_id) {
      setError("Vui lòng chọn một cây vợt.");
      return;
    }

    if (
      form.rental_type === "class" &&
      form.rental_plan === "term" &&
      !form.session_count
    ) {
      setError("Vui lòng chọn gói thuê theo kỳ.");
      return;
    }

    if (
      form.rental_type === "outside" &&
      form.end_time <= form.start_time
    ) {
      setError("Giờ kết thúc phải sau giờ bắt đầu.");
      return;
    }

    setSending(true);

    const args = {
      p_racket_id: form.racket_id,
      p_customer_name: form.customer_name.trim(),
      p_phone: form.phone.trim(),
      p_student_id: form.student_id.trim(),
      p_rental_type: form.rental_type,
      p_rental_plan:
        form.rental_type === "outside"
          ? "single"
          : form.rental_plan,
      p_payment_plan:
        form.rental_plan === "single" ||
        form.rental_type === "outside"
          ? "per_class"
          : form.payment_plan,
      p_date: form.date,
      p_class_slot:
        form.rental_type === "class"
          ? form.class_slot
          : null,
      p_start_time:
        form.rental_type === "outside"
          ? form.start_time
          : null,
      p_end_time:
        form.rental_type === "outside"
          ? form.end_time
          : null,
      p_session_count:
        form.rental_plan === "term"
          ? Number(form.session_count)
          : 6,
    };

    const { data, error } = await supabase.rpc(
      "create_public_booking",
      args
    );

    setSending(false);

    if (error) {
      setError(
        error.message.includes("no_overlapping")
          ? "Cây vợt đã có người đặt trong khung giờ này. Bạn hãy chọn lịch khác."
          : "Không thể đặt vợt: " + error.message
      );
      return;
    }

    setBookingId(data);
    setPaymentAmount(calculatePayment());
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const inputStyle = {
    width: "100%",
    padding: "12px",
    border: "1px solid #ddd",
    borderRadius: "9px",
    marginTop: "6px",
    boxSizing: "border-box",
    fontSize: "15px",
    background: "white",
  };

  const fieldStyle = { marginBottom: "17px" };

  if (loading) {
    return <main style={{ padding: 30 }}>Đang tải danh sách vợt...</main>;
  }

  if (bookingId) {
    return (
      <main style={{
        maxWidth: 560,
        margin: "30px auto",
        padding: 20,
        fontFamily: "Arial",
        color: "#222",
      }}>
        <div style={{
          textAlign: "center",
          padding: 22,
          borderRadius: 15,
          background: "#eaf8ef",
        }}>
          <h1 style={{ color: "#168345" }}>Đặt vợt thành công!</h1>
          <p>Đơn đặt vợt của bạn đã được ghi nhận.</p>
          <p style={{ fontSize: 13, overflowWrap: "anywhere" }}>
            Mã đặt: {bookingId}
          </p>
        </div>

        {paymentAmount > 0 && (
          <section style={{
            marginTop: 20,
            padding: 20,
            border: "1px solid #eee",
            borderRadius: 14,
            textAlign: "center",
          }}>
            <h2>Thanh toán qua MoMo</h2>
            <p>Số tiền cần thanh toán:</p>
            <h1 style={{ color: "#ae2070" }}>
              {money(paymentAmount)}
            </h1>
            <img
              src={QR_URL}
              alt="Mã QR nhận tiền MoMo"
              style={{
                width: "100%",
                maxWidth: 280,
                objectFit: "contain",
              }}
            />
            <p>Ví MoMo nhận tiền: 0379776878</p>
            <p>
              Nội dung chuyển tiền: THUEVOT {bookingId}
            </p>
            <p style={{ color: "#a35b00", fontSize: 13 }}>
              Vui lòng giữ lại xác nhận chuyển tiền. Thanh toán
              sẽ được đối chiếu trước khi xác nhận đã nhận tiền.
            </p>
          </section>
        )}

        <section style={{
          marginTop: 20,
          padding: 20,
          background: "#fff8e9",
          borderRadius: 14,
          lineHeight: 1.7,
        }}>
          <h3>Hướng dẫn nhận vợt</h3>
          <p>
            Nhận vợt ở bàn bác bảo vệ cổng 17. Nếu có thay đổi
            thời gian học, hay hôm nào không học thì chọn ngày
            học bù hoặc không trong web trước 1h sáng trước ngày
            học diễn ra.
          </p>
          <p>
            Nếu cần hỗ trợ, liên hệ Zalo:
            <a href="https://zalo.me/0379776878">
              {" "}0379776878
            </a>
          </p>
        </section>

        <button
          onClick={() => window.location.reload()}
          style={{
            width: "100%",
            padding: 14,
            marginTop: 20,
            background: "#222",
            color: "white",
            border: 0,
            borderRadius: 10,
            fontSize: 16,
          }}
        >
          Quay lại trang thuê vợt
        </button>
      </main>
    );
  }

  return (
    <main style={{
      maxWidth: 650,
      margin: "25px auto",
      padding: 18,
      fontFamily: "Arial, sans-serif",
      color: "#222",
    }}>
      <header style={{ textAlign: "center", marginBottom: 25 }}>
        <h1 style={{ fontSize: 32 }}>THUÊ VỢT</h1>
        <p>Đặt vợt Pickleball và Cầu lông</p>
      </header>

      <form onSubmit={submitBooking}>
        <h2>1. Thông tin người thuê</h2>

        <div style={fieldStyle}>
          <label>Họ và tên</label>
          <input
            style={inputStyle}
            required
            value={form.customer_name}
            onChange={(e) => update("customer_name", e.target.value)}
            placeholder="Nhập họ tên"
          />
        </div>

        <div style={fieldStyle}>
          <label>Số điện thoại</label>
          <input
            style={inputStyle}
            required
            type="tel"
            value={form.phone}
            onChange={(e) => update("phone", e.target.value)}
            placeholder="Nhập số điện thoại"
          />
        </div>

        <div style={fieldStyle}>
          <label>MSSV</label>
          <input
            style={inputStyle}
            required
            value={form.student_id}
            onChange={(e) => update("student_id", e.target.value)}
            placeholder="Nhập mã số sinh viên"
          />
        </div>

        <hr />

        <h2>2. Chọn môn và vợt</h2>

        <div style={fieldStyle}>
          <label>Môn thể thao</label>
          <select
            style={inputStyle}
            value={form.sport}
            onChange={(e) => {
              update("sport", e.target.value);
              update("racket_id", "");
            }}
          >
            <option value="pickleball">Pickleball</option>
            <option value="badminton">Cầu lông</option>
          </select>
        </div>

        <div style={fieldStyle}>
          <label>Chọn cây vợt</label>
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: 12,
            marginTop: 10,
          }}>
            {rackets
              .filter((r) => r.sport === form.sport)
              .map((r) => (
                <button
                  type="button"
                  key={r.id}
                  onClick={() => update("racket_id", r.id)}
                  style={{
                    padding: 10,
                    borderRadius: 12,
                    border: form.racket_id === r.id
                      ? "2px solid #168345"
                      : "1px solid #ddd",
                    background: form.racket_id === r.id
                      ? "#effaf2"
                      : "white",
                    textAlign: "center",
                  }}
                >
                  {r.image_url ? (
                    <img
                      src={r.image_url}
                      alt={r.name}
                      style={{
                        width: "100%",
                        height: 120,
                        objectFit: "contain",
                      }}
                    />
                  ) : (
                    <div style={{
                      height: 120,
                      display: "grid",
                      placeItems: "center",
                      color: "#999",
                    }}>
                      Chưa có ảnh
                    </div>
                  )}
                  <strong>{r.name || r.code}</strong>
                  <div style={{ fontSize: 12, marginTop: 5 }}>
                    {r.code}
                  </div>
                  {form.racket_id === r.id && (
                    <p style={{ color: "#168345" }}>Đã chọn</p>
                  )}
                </button>
              ))}
          </div>
        </div>

        <hr />

        <h2>3. Hình thức thuê</h2>

        <div style={fieldStyle}>
          <label>Hình thức</label>
          <select
            style={inputStyle}
            value={form.rental_type}
            onChange={(e) => update("rental_type", e.target.value)}
          >
            <option value="class">Thuê theo ca học</option>
            <option value="outside">Thuê ngoài giờ học (từ 17:00)</option>
          </select>
        </div>

        <div style={fieldStyle}>
          <label>Ngày bắt đầu</label>
          <input
            style={inputStyle}
            type="date"
            min={today()}
            required
            value={form.date}
            onChange={(e) => update("date", e.target.value)}
          />
        </div>

        {form.rental_type === "class" && (
          <>
            <div style={fieldStyle}>
              <label>Khung giờ học</label>
              <select
                style={inputStyle}
                value={form.class_slot}
                onChange={(e) => update("class_slot", e.target.value)}
              >
                {slots.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div style={fieldStyle}>
              <label>Gói thuê</label>
              <select
                style={inputStyle}
                value={form.rental_plan}
                onChange={(e) => {
                  update("rental_plan", e.target.value);
                  update("session_count", "");
                }}
              >
                <option value="single">Thuê 1 buổi</option>
                <option value="term">Thuê theo 1 kỳ</option>
              </select>
            </div>

            {form.rental_plan === "term" && (
              <>
                <div style={fieldStyle}>
                  <label>Chọn gói thuê theo kỳ</label>
                  <select
                    style={inputStyle}
                    value={form.session_count}
                    required
                    onChange={(e) => update("session_count", e.target.value)}
                  >
                    <option value="">-- Chọn gói --</option>
                    <option value="4">Theo 1 kỳ (còn 4 buổi)</option>
                    <option value="5">Theo 1 kỳ (còn 5 buổi)</option>
                    <option value="6">Theo 1 kỳ (6 buổi)</option>
                  </select>
                </div>

                {form.session_count !== "" && (
                  <div style={{
                    padding: 15,
                    background: "#f2f8f3",
                    borderRadius: 10,
                    marginBottom: 18,
                  }}>
                    <p>Giá thuê: <strong>{money(termFee)}</strong></p>
                    <p>Tiền cọc: <strong>30.000đ</strong></p>
                  </div>
                )}

                <div style={fieldStyle}>
                  <label>Kiểu thanh toán</label>
                  <select
                    style={inputStyle}
                    value={form.payment_plan}
                    onChange={(e) => update("payment_plan", e.target.value)}
                  >
                    <option value="upfront">Thanh toán toàn bộ</option>
                    <option value="per_class">Thanh toán từng buổi</option>
                    <option value="half">Thanh toán 50/50</option>
                  </select>
                </div>

                {form.session_count !== "" && (
                  <p>
                    Số tiền cần thanh toán ban đầu:{" "}
                    <strong>{money(calculatePayment())}</strong>
                  </p>
                )}
              </>
            )}

            {form.rental_plan === "single" && (
              <div style={{
                padding: 15,
                background: "#f2f8f3",
                borderRadius: 10,
              }}>
                <p>Giá thuê: <strong>15.000đ</strong></p>
                <p>Tiền cọc: <strong>15.000đ</strong></p>
                <p>Tổng cần thanh toán: <strong>30.000đ</strong></p>
              </div>
            )}
          </>
        )}

        {form.rental_type === "outside" && (
          <>
            <div style={fieldStyle}>
              <label>Giờ bắt đầu</label>
              <input
                style={inputStyle}
                type="time"
                min="17:00"
                value={form.start_time}
                onChange={(e) => update("start_time", e.target.value)}
              />
            </div>
            <div style={fieldStyle}>
              <label>Giờ kết thúc</label>
              <input
                style={inputStyle}
                type="time"
                value={form.end_time}
                onChange={(e) => update("end_time", e.target.value)}
              />
            </div>
            <p>
              Giá thuê và tiền cọc ngoài giờ sẽ được quản trị viên xác nhận.
            </p>
          </>
        )}

        {error && (
          <p style={{
            color: "#c62828",
            background: "#fff0f0",
            padding: 12,
            borderRadius: 8,
          }}>
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={sending}
          style={{
            width: "100%",
            padding: 16,
            background: "#168345",
            color: "white",
            border: 0,
            borderRadius: 10,
            fontSize: 17,
            fontWeight: "bold",
            cursor: "pointer",
            marginTop: 15,
          }}
        >
          {sending ? "Đang xử lý..." : "Xác nhận đặt vợt"}
        </button>
      </form>
    </main>
  );
}
