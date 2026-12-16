
import React, { useEffect, useState } from "react";
import { supabase, configReady } from "./supabase";

const slots = ["07:00-09:00", "09:00-11:00", "13:00-15:00", "15:00-17:00"];
const money = n => new Intl.NumberFormat("vi-VN").format(n) + "đ";
const today = new Date().toLocaleDateString("en-CA");

export default function App() {
  const [rackets, setRackets] = useState([]);
  const [sport, setSport] = useState("pickleball");
  const [racket, setRacket] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");
  const [form, setForm] = useState({
    customer_name: "",
    phone: "",
    student_id: "",
    rental_type: "class",
    rental_plan: "single",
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
  const set = (key, value) => setForm(old => ({ ...old, [key]: value }));

  useEffect(() => {
    setRacket(choices[0]?.id || "");
  }, [sport, rackets.length]);

  const fee = form.rental_type === "class"
    ? (form.rental_plan === "term" ? 60000 : 15000)
    : 0;

  const deposit = form.rental_type === "class"
    ? (form.rental_plan === "term" ? 30000 : 15000)
    : 0;

  async function submit(e) {
    e.preventDefault();
    setMessage("");
    setSuccess("");

    if (!racket) {
      setMessage("Vui lòng chọn một cây vợt.");
      return;
    }

    if (form.rental_type === "outside" &&
        (form.start_time < "17:00" || form.end_time <= form.start_time)) {
      setMessage("Thuê ngoài giờ phải bắt đầu từ 17:00 và giờ kết thúc phải sau giờ bắt đầu.");
      return;
    }

    setBusy(true);

    const { data, error } = await supabase.rpc("create_public_booking", {
      p_racket_id: racket,
      p_customer_name: form.customer_name.trim(),
      p_phone: form.phone.trim(),
      p_student_id: form.student_id.trim(),
      p_rental_type: form.rental_type,
      p_rental_plan: form.rental_type === "class" ? form.rental_plan : "single",
      p_payment_plan: form.rental_type === "class" ? form.payment_plan : "per_class",
      p_date: form.date,
      p_class_slot: form.rental_type === "class" ? form.class_slot : null,
      p_start_time: form.rental_type === "outside" ? form.start_time : null,
      p_end_time: form.rental_type === "outside" ? form.end_time : null
    });

    setBusy(false);

    if (error) {
      setMessage(error.message.includes("overlap") ||
        error.message.includes("exclusion")
        ? "Vợt đã có người đặt trùng giờ. Bạn hãy chọn vợt hoặc giờ khác."
        : error.message);
    } else {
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
    return <div className="notice">
      <h1>THUÊ VỢT</h1>
      <p>Website đang chờ cấu hình kết nối Supabase.</p>
    </div>;
  }

  return (
    <div className="app">
      <header className="header">
        <a className="logo" href="#">THUÊ VỢT</a>
        <nav>
          <a href="#booking">Đặt thuê</a>
          <a href="https://zalo.me/0379776878" target="_blank">Liên hệ Zalo</a>
        </nav>
      </header>

      <section className="hero">
        <p className="eyebrow">PICKLEBALL · CẦU LÔNG</p>
        <h1>CHỌN VỢT.<br /><span>LÊN SÂN THÔI.</span></h1>
        <p>Đặt thuê vợt nhanh chóng, tiện lợi.</p>
        <a className="main-button" href="#booking">ĐẶT VỢT NGAY ↓</a>
      </section>

      <main id="booking" className="content">
        <div className="section-title">
          <p className="eyebrow">DANH MỤC VỢT</p>
          <h2>Chọn cây vợt của bạn</h2>
        </div>

        <div className="tabs">
          <button className={sport === "pickleball" ? "active" : ""}
            onClick={() => setSport("pickleball")}>Pickleball</button>
          <button className={sport === "badminton" ? "active" : ""}
            onClick={() => setSport("badminton")}>Cầu lông</button>
        </div>

        {loading ? <p>Đang tải danh sách vợt...</p> :
          <div className="racket-grid">
            {choices.map(r => (
              <button key={r.id}
                className={"racket-card " + (racket === r.id ? "selected" : "")}
                onClick={() => setRacket(r.id)}>
                <div className="racket-photo">
                  {r.image_url
                    ? <img src={r.image_url} alt={r.name} />
                    : <span>ẢNH VỢT {r.code}</span>}
                </div>
                <b>{r.name}</b>
                <small>{r.code}</small>
                <span>{racket === r.id ? "✓ Đã chọn" : "Chọn vợt"}</span>
              </button>
            ))}
          </div>
        }

        <form className="booking-form" onSubmit={submit}>
          <p className="eyebrow">THÔNG TIN ĐẶT THUÊ</p>
          <h2>Thông tin người thuê</h2>

          <label>Họ và tên
            <input required value={form.customer_name}
              onChange={e => set("customer_name", e.target.value)}
              placeholder="Nhập họ và tên" />
          </label>

          <div className="two">
            <label>Số điện thoại
              <input required value={form.phone}
                onChange={e => set("phone", e.target.value)}
                placeholder="Số điện thoại" />
            </label>
            <label>MSSV
              <input required value={form.student_id}
                onChange={e => set("student_id", e.target.value)}
                placeholder="Mã số sinh viên" />
            </label>
          </div>

          <label>Hình thức thuê
            <select value={form.rental_type}
              onChange={e => set("rental_type", e.target.value)}>
              <option value="class">Thuê theo ca học</option>
              <option value="outside">Thuê ngoài giờ (từ 17:00)</option>
            </select>
          </label>

          <label>Ngày thuê
            <input type="date" min={today} required
              value={form.date}
              onChange={e => set("date", e.target.value)} />
          </label>

          {form.rental_type === "class" ? <>
            <label>Khung giờ
              <select value={form.class_slot}
                onChange={e => set("class_slot", e.target.value)}>
                {slots.map(s => <option key={s}>{s}</option>)}
              </select>
            </label>

            <label>Gói thuê
              <select value={form.rental_plan}
                onChange={e => set("rental_plan", e.target.value)}>
                <option value="single">Một ca – 15.000đ</option>
                <option value="term">Trọn kỳ 6 ca – 60.000đ</option>
              </select>
            </label>

            {form.rental_plan === "term" &&
              <label>Cách thanh toán
                <select value={form.payment_plan}
                  onChange={e => set("payment_plan", e.target.value)}>
                  <option value="upfront">Thanh toán đủ 60.000đ</option>
                  <option value="per_class">Thanh toán từng ca</option>
                  <option value="half">Chia 50/50 – cọc 30.000đ</option>
                </select>
              </label>}
          </> : <>
            <div className="two">
              <label>Giờ bắt đầu
                <input type="time" min="17:00" required
                  value={form.start_time}
                  onChange={e => set("start_time", e.target.value)} />
              </label>
              <label>Giờ kết thúc
                <input type="time" required
                  value={form.end_time}
                  onChange={e => set("end_time", e.target.value)} />
              </label>
            </div>
            <p className="hint">Giá thuê ngoài giờ sẽ được quản trị viên xác nhận.</p>
          </>}

          <div className="price">
            <div><span>Tiền thuê</span><b>{fee ? money(fee) : "Chờ xác nhận"}</b></div>
            <div><span>Tiền cọc</span><b>{deposit ? money(deposit) : "Chờ xác nhận"}</b></div>
          </div>

          {message && <p className="error">{message}</p>}
          {success && <div className="success">
            <h3>Đã gửi yêu cầu đặt thuê!</h3>
            <p>Mã yêu cầu: {success}</p>
            <p>Đơn đang chờ xác nhận. Vui lòng liên hệ Zalo để được hướng dẫn đặt cọc.</p>
            <a href="https://zalo.me/0379776878" target="_blank">Liên hệ Zalo</a>
          </div>}

          <button className="submit" disabled={busy}>
            {busy ? "ĐANG GỬI..." : "GỬI YÊU CẦU ĐẶT THUÊ"}
          </button>
          <p className="hint">Đơn chỉ được xác nhận sau khi quản trị viên kiểm tra lịch và tiền cọc.</p>
        </form>
      </main>

      <footer>
        <b>THUÊ VỢT</b>
        <p>Pickleball & Cầu lông</p>
        <a href="https://zalo.me/0379776878">Zalo: 0379776878</a>
      </footer>
    </div>
  );
}
