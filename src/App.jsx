
import React, { useEffect, useState } from "react";
import { supabase, configReady } from "./supabase";

const slots = ["07:00-09:00", "09:00-11:00", "13:00-15:00", "15:00-17:00"];
const money = n => new Intl.NumberFormat("vi-VN").format(n) + "đ";
const today = new Date().toLocaleDateString("en-CA");

const termPrices = {
  4: 45000,
  5: 55000,
  6: 60000
};

const momoQR =
  "https://ojuxbbtmvvkpeayltpkb.supabase.co/storage/v1/object/public/racket-images/momo-qr.png";

export default function App() {
  const [rackets, setRackets] = useState([]);
  const [sport, setSport] = useState("pickleball");
  const [racket, setRacket] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");
  const [paymentAmount, setPaymentAmount] = useState(0);

  const [form, setForm] = useState({
    customer_name: "",
    phone: "",
    student_id: "",
    rental_type: "class",
    rental_plan: "single",
    session_count: "",
    payment_plan: "per_class",
    date: today,
    class_slot: slots[0],
    start_time: "17:00",
    end_time: "19:00"
  });

  useEffect(() => {
    if (!configReady) return;

    supabase.from("rackets")
      .select("id,code,name,sport,image_url")
      .eq("is_active", true)
      .order("code")
      .then(({ data, error }) => {
        if (error) setMessage(error.message);
        else {
          setRackets(data || []);
          setRacket(data?.find(x => x.sport === sport)?.id || "");
        }
        setLoading(false);
      });
  }, []);

  const choices = rackets.filter(r => r.sport === sport);

  const set = (key, value) =>
    setForm(old => ({ ...old, [key]: value }));

  useEffect(() => {
    setRacket(choices[0]?.id || "");
  }, [sport, rackets.length]);

  const fee = form.rental_type === "class"
    ? form.rental_plan === "single"
      ? 15000
      : termPrices[Number(form.session_count)] || 0
    : 0;

  const deposit = form.rental_type === "class"
    ? form.rental_plan === "term" ? 30000 : 15000
    : 0;

  const firstClassFee = {
    4: 11250,
    5: 11000,
    6: 10000
  }[Number(form.session_count)] || 0;

  function getPaymentAmount() {
    if (form.rental_type === "outside") return 0;

    if (form.rental_plan === "single") {
      return 30000;
    }

    if (form.payment_plan === "upfront") {
      return fee + deposit;
    }

    if (form.payment_plan === "half") {
      return Math.ceil(fee / 2) + deposit;
    }

    return firstClassFee + deposit;
  }

  async function submit(e) {
    e.preventDefault();
    setMessage("");
    setSuccess("");

    if (!racket) {
      setMessage("Vui lòng chọn một cây vợt.");
      return;
    }

    if (
      form.rental_type === "class" &&
      form.rental_plan === "term" &&
      !form.session_count
    ) {
      setMessage("Vui lòng chọn gói thuê theo kỳ.");
      return;
    }

    if (
      form.rental_type === "outside" &&
      (form.start_time < "17:00" ||
        form.end_time <= form.start_time)
    ) {
      setMessage(
        "Thuê ngoài giờ phải bắt đầu từ 17:00 và giờ kết thúc phải sau giờ bắt đầu."
      );
      return;
    }

    setBusy(true);

    const { data, error } = await supabase.rpc(
      "create_public_booking",
      {
        p_racket_id: racket,
        p_customer_name: form.customer_name.trim(),
        p_phone: form.phone.trim(),
        p_student_id: form.student_id.trim(),
        p_rental_type: form.rental_type,
        p_rental_plan:
          form.rental_type === "class"
            ? form.rental_plan
            : "single",
        p_payment_plan:
          form.rental_type === "class" &&
          form.rental_plan === "term"
            ? form.payment_plan
            : "per_class",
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
            : 6
      }
    );

    setBusy(false);

    if (error) {
      setMessage(
        error.message.includes("overlap") ||
        error.message.includes("exclusion") ||
        error.message.includes("no_overlapping")
          ? "Vợt đã có người đặt trùng giờ. Bạn hãy chọn vợt hoặc giờ khác."
          : error.message
      );
    } else {
      setPaymentAmount(getPaymentAmount());
      setSuccess(String(data));
      setForm(old => ({
        ...old,
        customer_name: "",
        phone: "",
        student_id: ""
      }));
    }
  }

  if (!configReady) {
    return (
      <div className="notice">
        <h1>THUÊ VỢT</h1>
        <p>Website đang chờ cấu hình kết nối Supabase.</p>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="header">
        <a className="logo" href="#">THUÊ VỢT</a>
        <nav>
          <a href="#booking">Đặt thuê</a>
          <a
            href="https://zalo.me/0379776878"
            target="_blank"
            rel="noreferrer"
          >
            Liên hệ Zalo
          </a>
        </nav>
      </header>

      <section className="hero">
        <p className="eyebrow">PICKLEBALL · CẦU LÔNG</p>
        <h1>CHỌN VỢT.<br /><span>LÊN SÂN THÔI.</span></h1>
        <p>Đặt thuê vợt nhanh chóng, tiện lợi.</p>
        <a className="main-button" href="#booking">
          ĐẶT VỢT NGAY ↓
        </a>
      </section>

      <main id="booking" className="content">
        <div className="section-title">
          <p className="eyebrow">DANH MỤC VỢT</p>
          <h2>Chọn cây vợt của bạn</h2>
        </div>

        <div className="tabs">
          <button
            className={sport === "pickleball" ? "active" : ""}
            onClick={() => setSport("pickleball")}
          >
            Pickleball
          </button>
          <button
            className={sport === "badminton" ? "active" : ""}
            onClick={() => setSport("badminton")}
          >
            Cầu lông
          </button>
        </div>

        {loading ? (
          <p>Đang tải danh sách vợt...</p>
        ) : (
          <div className="racket-grid">
            {choices.map(r => (
              <button
                key={r.id}
                className={
                  "racket-card " +
                  (racket === r.id ? "selected" : "")
                }
                onClick={() => setRacket(r.id)}
              >
                <div className="racket-photo">
                  {r.image_url
                    ? <img src={r.image_url} alt={r.name} />
                    : <span>ẢNH VỢT {r.code}</span>}
                </div>
                <b>{r.name}</b>
                <small>{r.code}</small>
                <span>
                  {racket === r.id ? "✓ Đã chọn" : "Chọn vợt"}
                </span>
              </button>
            ))}
          </div>
        )}

        <form className="booking-form" onSubmit={submit}>
          <p className="eyebrow">THÔNG TIN ĐẶT THUÊ</p>
          <h2>Thông tin người thuê</h2>

          <label>Họ và tên
            <input
              required
              value={form.customer_name}
              onChange={e => set("customer_name", e.target.value)}
              placeholder="Nhập họ và tên"
            />
          </label>

          <div className="two">
            <label>Số điện thoại
              <input
                required
                value={form.phone}
                onChange={e => set("phone", e.target.value)}
                placeholder="Số điện thoại"
              />
            </label>
            <label>MSSV
              <input
                required
                value={form.student_id}
                onChange={e => set("student_id", e.target.value)}
                placeholder="Mã số sinh viên"
              />
            </label>
          </div>

          <label>Hình thức thuê
            <select
              value={form.rental_type}
              onChange={e => set("rental_type", e.target.value)}
            >
              <option value="class">Thuê theo ca học</option>
              <option value="outside">
                Thuê ngoài giờ (từ 17:00)
              </option>
            </select>
          </label>

          <label>Ngày thuê
            <input
              type="date"
              min={today}
              required
              value={form.date}
              onChange={e => set("date", e.target.value)}
            />
          </label>

          {form.rental_type === "class" ? (
            <>
              <label>Khung giờ
                <select
                  value={form.class_slot}
                  onChange={e => set("class_slot", e.target.value)}
                >
                  {slots.map(s => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>

              <label>Gói thuê
                <select
                  value={form.rental_plan}
                  onChange={e => {
                    set("rental_plan", e.target.value);
                    set("session_count", "");
                  }}
                >
                  <option value="single">Một ca – 15.000đ</option>
                  <option value="term">Thuê theo 1 kỳ</option>
                </select>
              </label>

              {form.rental_plan === "term" && (
                <>
                  <label>Chọn gói thuê theo kỳ
                    <select
                      required
                      value={form.session_count}
                      onChange={e =>
                        set("session_count", e.target.value)
                      }
                    >
                      <option value="">-- Chọn gói --</option>
                      <option value="4">
                        Theo 1 kỳ (còn 4 buổi)
                      </option>
                      <option value="5">
                        Theo 1 kỳ (còn 5 buổi)
                      </option>
                      <option value="6">
                        Theo 1 kỳ (6 buổi)
                      </option>
                    </select>
                  </label>

                  <label>Cách thanh toán
                    <select
                      value={form.payment_plan}
                      onChange={e =>
                        set("payment_plan", e.target.value)
                      }
                    >
                      <option value="upfront">
                        Thanh toán đủ một lần
                      </option>
                      <option value="per_class">
                        Thanh toán từng ca
                      </option>
                      <option value="half">
                        Chia 50/50
                      </option>
                    </select>
                  </label>
                </>
              )}
            </>
          ) : (
            <>
              <div className="two">
                <label>Giờ bắt đầu
                  <input
                    type="time"
                    min="17:00"
                    required
                    value={form.start_time}
                    onChange={e =>
                      set("start_time", e.target.value)
                    }
                  />
                </label>
                <label>Giờ kết thúc
                  <input
                    type="time"
                    required
                    value={form.end_time}
                    onChange={e =>
                      set("end_time", e.target.value)
                    }
                  />
                </label>
              </div>
              <p className="hint">
                Giá thuê ngoài giờ sẽ được quản trị viên xác nhận.
              </p>
            </>
          )}

          <div className="price">
            <div>
              <span>Tiền thuê</span>
              <b>
                {form.rental_type === "outside"
                  ? "Chờ xác nhận"
                  : form.rental_plan === "term" &&
                    !form.session_count
                    ? "Chọn gói để xem giá"
                    : money(fee)}
              </b>
            </div>
            <div>
              <span>Tiền cọc</span>
              <b>
                {form.rental_type === "outside"
                  ? "Chờ xác nhận"
                  : form.rental_plan === "term" &&
                    !form.session_count
                    ? "Chọn gói để xem giá"
                    : money(deposit)}
              </b>
            </div>
          </div>

          {form.rental_type === "class" &&
            (form.rental_plan === "single" ||
              form.session_count !== "") && (
              <p className="hint">
                Số tiền thanh toán theo lựa chọn:{" "}
                <b>{money(getPaymentAmount())}</b>
              </p>
            )}

          {message && <p className="error">{message}</p>}

          {success && (
            <div className="success">
              <h3>Đặt vợt thành công!</h3>
              <p>Mã đơn đặt: {success}</p>

              {paymentAmount > 0 ? (
                <>
                  <h3>Thanh toán qua MoMo</h3>
                  <p>Số tiền cần chuyển:</p>
                  <h2>{money(paymentAmount)}</h2>

                  <img
                    src={momoQR}
                    alt="QR nhận tiền MoMo"
                    style={{
                      display: "block",
                      width: "min(100%, 280px)",
                      margin: "16px auto",
                      objectFit: "contain"
                    }}
                  />

                  <p>Ví MoMo nhận tiền: 0379776878</p>
                  <p>
                    Nội dung chuyển tiền: THUEVOT {success}
                  </p>
                  <p className="hint">
                    Vui lòng chuyển đúng số tiền và giữ lại xác nhận.
                    Đơn chỉ được ghi nhận thanh toán sau khi kiểm tra
                    giao dịch.
                  </p>
                </>
              ) : (
                <p>
                  Đơn thuê ngoài giờ đã được ghi nhận.
                  Quản trị viên sẽ xác nhận giá thuê và tiền cọc.
                </p>
              )}

              <div className="delivery-note">
                <h3>Hướng dẫn nhận vợt</h3>
                <p>
                  Nhận vợt ở bàn bác bảo vệ cổng 17. Nếu có thay đổi
                  thời gian học, hay hôm nào không học thì chọn ngày
                  học bù hoặc không trong web trước 1h sáng trước
                  ngày học diễn ra.
                </p>
                <p>
                  Cần hỗ trợ?{" "}
                  <a
                    href="https://zalo.me/0379776878"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Liên hệ Zalo
                  </a>
                </p>
              </div>
            </div>
          )}

          <button className="submit" disabled={busy}>
            {busy ? "ĐANG GỬI..." : "XÁC NHẬN ĐẶT THUÊ"}
          </button>

          <p className="hint">
            Đơn đặt sẽ được ghi nhận sau khi bạn xác nhận.
            Thanh toán được đối chiếu riêng.
          </p>
        </form>
      </main>

      <footer>
        <b>THUÊ VỢT</b>
        <p>Pickleball & Cầu lông</p>
        <a href="https://zalo.me/0379776878">
          Zalo: 0379776878
        </a>
      </footer>
    </div>
  );
}
