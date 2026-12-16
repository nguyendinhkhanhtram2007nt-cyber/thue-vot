
import React, { useEffect, useState } from "react";
import { supabase, configReady } from "./supabase";

const slots = [
  "07:00-09:00",
  "09:00-11:00",
  "13:00-15:00",
  "15:00-17:00"
];

const money = (n) =>
  new Intl.NumberFormat("vi-VN").format(Number(n || 0)) + "đ";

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
  const [selectedRackets, setSelectedRackets] = useState([]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [message, setMessage] = useState("");
  const [agreed, setAgreed] = useState(false);

  const [paymentOrder, setPaymentOrder] = useState(null);
  const [paymentSubmitted, setPaymentSubmitted] = useState(false);

  const [view, setView] = useState("booking");

  const [session, setSession] = useState(null);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginMessage, setLoginMessage] = useState("");
  const [adminBusy, setAdminBusy] = useState(false);
  const [pendingOrders, setPendingOrders] = useState([]);
  const [adminMessage, setAdminMessage] = useState("");

  const [form, setForm] = useState({
    customer_name: "",
    phone: "",
    student_id: "",
    rental_type: "class",
    rental_plan: "single",
    session_count: "",
    date: today,
    class_slot: slots[0],
    start_time: "17:00",
    end_time: "19:00"
  });

  const isAdmin =
    session?.user?.app_metadata?.role === "admin";

  // Theo dõi đăng nhập Supabase
  useEffect(() => {
    if (!configReady) return;

    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (mounted) setSession(data.session);
    });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Tải danh sách vợt
  useEffect(() => {
    let mounted = true;

    async function loadRackets() {
      if (!configReady) {
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("rackets")
        .select("id,code,name,sport,image_url")
        .eq("is_active", true)
        .order("code");

      if (!mounted) return;

      if (error) {
        setMessage("Không tải được danh sách vợt: " + error.message);
      } else {
        setRackets(data || []);
      }

      setLoading(false);
    }

    loadRackets();

    return () => {
      mounted = false;
    };
  }, []);

  const choices = rackets.filter(
    (racket) => racket.sport === sport
  );

  useEffect(() => {
    setSelectedRackets((previous) => {
      const valid = previous.filter((id) =>
        choices.some((racket) => racket.id === id)
      );

      if (valid.length > 0) return valid;

      return choices.length > 0 ? [choices[0].id] : [];
    });
  }, [sport, rackets]);

  const set = (key, value) => {
    setForm((previous) => ({
      ...previous,
      [key]: value
    }));
  };

  function toggleRacket(id) {
    setSelectedRackets((previous) => {
      if (previous.includes(id)) {
        return previous.filter((item) => item !== id);
      }

      const max = sport === "pickleball" ? 4 : 3;

      if (previous.length >= max) {
        setMessage(
          `Bạn chỉ được chọn tối đa ${max} cây vợt trong một đơn.`
        );
        return previous;
      }

      setMessage("");
      return [...previous, id];
    });
  }

  const racketCount = selectedRackets.length;

  const outsideHours = (() => {
    if (!form.start_time || !form.end_time) return 0;

    const [startH, startM] = form.start_time.split(":").map(Number);
    const [endH, endM] = form.end_time.split(":").map(Number);

    const startMinutes = startH * 60 + startM;
    const endMinutes = endH * 60 + endM;

    if (endMinutes <= startMinutes) return 0;

    return Math.ceil((endMinutes - startMinutes) / 60);
  })();

  const feePerRacket =
    form.rental_type === "outside"
      ? outsideHours * 15000
      : form.rental_plan === "single"
        ? 15000
        : termPrices[Number(form.session_count)] || 0;

  const totalFee = feePerRacket * racketCount;

  // Tạo đơn thuê
  async function submit(e) {
    e.preventDefault();

    setMessage("");

    if (!configReady) {
      setMessage("Website chưa kết nối được Supabase.");
      return;
    }

    if (selectedRackets.length === 0) {
      setMessage("Vui lòng chọn ít nhất một cây vợt.");
      return;
    }

    const max = sport === "pickleball" ? 4 : 3;

    if (selectedRackets.length > max) {
      setMessage(`Bạn chỉ được chọn tối đa ${max} cây vợt.`);
      return;
    }

    if (!form.customer_name.trim()) {
      setMessage("Vui lòng nhập họ tên.");
      return;
    }

    if (!form.phone.trim()) {
      setMessage("Vui lòng nhập số điện thoại.");
      return;
    }

    if (!form.student_id.trim()) {
      setMessage("Vui lòng nhập mã số sinh viên.");
      return;
    }

    if (!form.date || form.date < today) {
      setMessage("Vui lòng chọn ngày thuê hợp lệ.");
      return;
    }

    if (!agreed) {
      setMessage("Bạn cần đọc và đồng ý với chính sách thuê vợt.");
      return;
    }

    if (
      form.rental_type === "class" &&
      form.rental_plan === "term" &&
      ![4, 5, 6].includes(Number(form.session_count))
    ) {
      setMessage("Vui lòng chọn gói thuê 4, 5 hoặc 6 buổi.");
      return;
    }

    if (form.rental_type === "outside") {
      if (
        form.start_time < "17:00" ||
        form.end_time <= form.start_time ||
        outsideHours <= 0
      ) {
        setMessage(
          "Thuê ngoài giờ phải bắt đầu từ 17:00 và giờ kết thúc phải sau giờ bắt đầu."
        );
        return;
      }
    }

    if (totalFee <= 0) {
      setMessage("Vui lòng kiểm tra lại thông tin và giá thuê.");
      return;
    }

    setBusy(true);

    try {
      const { data, error } = await supabase.rpc(
        "create_public_booking_multi_v3",
        {
          p_racket_ids: selectedRackets,
          p_customer_name: form.customer_name.trim(),
          p_phone: form.phone.trim(),
          p_student_id: form.student_id.trim(),
          p_rental_type: form.rental_type,
          p_rental_plan:
            form.rental_type === "class"
              ? form.rental_plan
              : "single",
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
            form.rental_type === "class" &&
            form.rental_plan === "term"
              ? Number(form.session_count)
              : null
        }
      );

      if (error) {
        const errorText = (error.message || "").toLowerCase();

        if (
          errorText.includes("overlap") ||
          errorText.includes("exclusion") ||
          errorText.includes("no_overlapping")
        ) {
          throw new Error(
            "Có vợt đã được người khác đặt trùng giờ. Vui lòng chọn vợt hoặc giờ khác."
          );
        }

        throw error;
      }

      const result = Array.isArray(data) ? data[0] : data;

      if (!result?.order_id || !result?.payment_token) {
        throw new Error(
          "Không nhận được mã đơn hoặc mã bảo mật. Vui lòng kiểm tra lại hệ thống."
        );
      }

      setPaymentOrder({
        id: result.order_id,
        token: result.payment_token,
        amount: totalFee
      });

      setPaymentSubmitted(false);

      setForm((previous) => ({
        ...previous,
        customer_name: "",
        phone: "",
        student_id: ""
      }));

      setAgreed(false);

      window.scrollTo({
        top: document.getElementById("booking")?.offsetTop || 0,
        behavior: "smooth"
      });
    } catch (error) {
      setMessage(
        error.message ||
        "Có lỗi xảy ra khi đặt thuê. Vui lòng thử lại."
      );
    } finally {
      setBusy(false);
    }
  }

  // Khách xác nhận đã chuyển khoản
  async function confirmTransfer() {
    if (!paymentOrder) return;

    setBusy(true);
    setMessage("");

    try {
      const { data, error } = await supabase.rpc(
        "submit_rental_payment",
        {
          p_order_id: paymentOrder.id,
          p_payment_token: paymentOrder.token
        }
      );

      if (error) throw error;

      if (data !== true) {
        throw new Error("Chưa gửi được xác nhận thanh toán.");
      }

      setPaymentSubmitted(true);
    } catch (error) {
      setMessage(error.message || "Có lỗi khi gửi xác nhận.");
    } finally {
      setBusy(false);
    }
  }

  // Đăng nhập quản trị
  async function adminLogin(e) {
    e.preventDefault();
    setLoginMessage("");
    setAdminBusy(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: loginEmail.trim(),
        password: loginPassword
      });

      if (error) throw error;

      if (data.user?.app_metadata?.role !== "admin") {
        await supabase.auth.signOut();
        throw new Error("Tài khoản này chưa được cấp quyền quản trị.");
      }

      setView("admin");
    } catch (error) {
      setLoginMessage(error.message || "Đăng nhập thất bại.");
    } finally {
      setAdminBusy(false);
    }
  }

  // Tải đơn chờ thanh toán
  async function loadPendingOrders() {
    setAdminBusy(true);
    setAdminMessage("");

    try {
      const { data, error } = await supabase.rpc(
        "admin_get_pending_payments"
      );

      if (error) throw error;

      setPendingOrders(data || []);
    } catch (error) {
      setAdminMessage(
        error.message || "Không tải được danh sách đơn."
      );
    } finally {
      setAdminBusy(false);
    }
  }

  useEffect(() => {
    if (view === "admin" && isAdmin) {
      loadPendingOrders();
    }
  }, [view, isAdmin]);

  // Chủ vợt xác nhận đã nhận tiền
  async function adminConfirm(orderId) {
    const accepted = window.confirm(
      "Bạn đã kiểm tra và chắc chắn đã nhận đủ tiền cho đơn này?"
    );

    if (!accepted) return;

    setAdminBusy(true);
    setAdminMessage("");

    try {
      const { error } = await supabase.rpc(
        "admin_confirm_rental_payment",
        {
          p_order_id: orderId
        }
      );

      if (error) throw error;

      setAdminMessage("Đã xác nhận thanh toán thành công.");
      await loadPendingOrders();
    } catch (error) {
      setAdminMessage(
        error.message || "Không thể xác nhận thanh toán."
      );
    } finally {
      setAdminBusy(false);
    }
  }

  async function logout() {
    await supabase.auth.signOut();
    setView("booking");
    setPendingOrders([]);
  }

  if (!configReady) {
    return (
      <div className="app">
        <header className="header">
          <a className="logo" href="#">THUÊ VỢT</a>
        </header>
        <main className="content">
          <p className="error">
            Website chưa được cấu hình kết nối Supabase.
          </p>
        </main>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="header">
        <a
          className="logo"
          href="#"
          onClick={() => setView("booking")}
        >
          THUÊ VỢT
        </a>

        <nav>
          <a
            href="#booking"
            onClick={() => setView("booking")}
          >
            Đặt thuê
          </a>

          <a
            href="https://zalo.me/0379776878"
            target="_blank"
            rel="noreferrer"
          >
            Liên hệ Zalo
          </a>

          <a
            href="#admin"
            onClick={() => {
              setView(isAdmin ? "admin" : "login");
              setLoginMessage("");
            }}
          >
            Quản trị
          </a>
        </nav>
      </header>

      {view === "login" && (
        <main className="content" id="admin">
          <div className="booking-form">
            <p className="eyebrow">ADMINISTRATION</p>
            <h2>Đăng nhập quản trị</h2>

            <form onSubmit={adminLogin}>
              <label>
                Email quản trị
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="Nhập email quản trị"
                />
              </label>

              <label>
                Mật khẩu
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                />
              </label>

              {loginMessage && (
                <p className="error">{loginMessage}</p>
              )}

              <button
                className="submit"
                type="submit"
                disabled={adminBusy}
              >
                {adminBusy ? "ĐANG ĐĂNG NHẬP..." : "ĐĂNG NHẬP"}
              </button>
            </form>

            <button
              type="button"
              className="main-button"
              onClick={() => setView("booking")}
            >
              QUAY LẠI ĐẶT VỢT
            </button>
          </div>
        </main>
      )}

      {view === "admin" && (
        <main className="content" id="admin">
          {!isAdmin ? (
            <div className="booking-form">
              <p className="error">
                Bạn cần đăng nhập bằng tài khoản quản trị.
              </p>
              <button
                className="submit"
                onClick={() => setView("login")}
              >
                ĐĂNG NHẬP
              </button>
            </div>
          ) : (
            <section className="booking-form">
              <p className="eyebrow">ADMINISTRATION</p>
              <h2>Quản lý thanh toán</h2>

              <p className="hint">
                Các đơn dưới đây là những đơn khách đã nhấn
                “Tôi đã chuyển khoản”. Hãy kiểm tra giao dịch
                MoMo trước khi xác nhận.
              </p>

              <button
                type="button"
                className="main-button"
                onClick={loadPendingOrders}
                disabled={adminBusy}
              >
                {adminBusy ? "ĐANG TẢI..." : "LÀM MỚI DANH SÁCH"}
              </button>

              {adminMessage && (
                <p className="hint">{adminMessage}</p>
              )}

              {pendingOrders.length === 0 ? (
                <p>Hiện không có đơn chờ xác nhận thanh toán.</p>
              ) : (
                <div className="admin-orders">
                  {pendingOrders.map((order) => (
                    <div
                      className="success"
                      key={order.order_id}
                      style={{ marginBottom: 16 }}
                    >
                      <h3>Đơn chờ xác nhận</h3>

                      <p>
                        Mã đơn: <b>{order.order_id}</b>
                      </p>

                      <p>
                        Khách hàng: <b>{order.customer_name}</b>
                      </p>

                      <p>
                        Điện thoại: <b>{order.phone}</b>
                      </p>

                      <p>
                        MSSV: <b>{order.student_id}</b>
                      </p>

                      <p>
                        Tổng tiền:{" "}
                        <b>{money(order.total_amount)}</b>
                      </p>

                      <p>
                        Trạng thái: <b>Chờ chủ xác nhận</b>
                      </p>

                      <button
                        type="button"
                        className="submit"
                        disabled={adminBusy}
                        onClick={() => adminConfirm(order.order_id)}
                      >
                        XÁC NHẬN ĐÃ NHẬN TIỀN
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                className="main-button"
                onClick={logout}
              >
                ĐĂNG XUẤT
              </button>
            </section>
          )}
        </main>
      )}

      {view === "booking" && (
        <>
          <section className="hero">
            <p className="eyebrow">
              PICKLEBALL · CẦU LÔNG
            </p>

            <h1>
              CHỌN VỢT.
              <br />
              <span>LÊN SÂN THÔI.</span>
            </h1>

            <p>Đặt thuê vợt nhanh chóng, tiện lợi.</p>

            <a className="main-button" href="#booking">
              ĐẶT VỢT NGAY ↓
            </a>
          </section>

          <main id="booking" className="content">
            <div className="section-title">
              <p className="eyebrow">DANH MỤC VỢT</p>
              <h2>Chọn cây vợt của bạn</h2>
              <p className="hint">
                Bạn có thể chọn nhiều cây vợt trong cùng một đơn.
              </p>
            </div>

            <div className="tabs">
              <button
                type="button"
                className={sport === "pickleball" ? "active" : ""}
                onClick={() => {
                  setSport("pickleball");
                  setMessage("");
                }}
              >
                Pickleball
              </button>

              <button
                type="button"
                className={sport === "badminton" ? "active" : ""}
                onClick={() => {
                  setSport("badminton");
                  setMessage("");
                }}
              >
                Cầu lông
              </button>
            </div>

            {loading ? (
              <p>Đang tải danh sách vợt...</p>
            ) : choices.length === 0 ? (
              <p>Hiện chưa có vợt trong danh mục này.</p>
            ) : (
              <>
                <div className="racket-grid">
                  {choices.map((racket) => {
                    const isSelected =
                      selectedRackets.includes(racket.id);

                    return (
                      <button
                        type="button"
                        key={racket.id}
                        className={
                          "racket-card " +
                          (isSelected ? "selected" : "")
                        }
                        onClick={() => toggleRacket(racket.id)}
                      >
                        <div className="racket-photo">
                          {racket.image_url ? (
                            <img
                              src={racket.image_url}
                              alt={racket.name}
                            />
                          ) : (
                            <span>VỢT {racket.code}</span>
                          )}
                        </div>

                        <b>{racket.name}</b>
                        <small>{racket.code}</small>

                        <span>
                          {isSelected ? "✓ Đã chọn" : "Chọn vợt"}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p className="hint">
                  Đang chọn: <b>{racketCount}</b> cây vợt.
                  {" "}
                  Tối đa {sport === "pickleball" ? 4 : 3} cây.
                </p>
              </>
            )}

            {paymentOrder ? (
              <div className="success">
                <h2>
                  {paymentSubmitted
                    ? "Đã gửi xác nhận chuyển khoản"
                    : "Đơn thuê đã được tạo"}
                </h2>

                <p>
                  Mã đơn đặt chung:
                </p>
                <p><b>{paymentOrder.id}</b></p>

                {paymentSubmitted ? (
                  <>
                    <h3>Trạng thái: Chờ chủ xác nhận</h3>
                    <p>
                      Bạn đã gửi thông báo chuyển khoản.
                      Chủ vợt sẽ kiểm tra giao dịch trước khi
                      xác nhận đơn.
                    </p>
                  </>
                ) : (
                  <>
                    <h3>Thanh toán qua MoMo</h3>

                    <p>Số tiền cần chuyển:</p>
                    <h2>{money(paymentOrder.amount)}</h2>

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
                      Nội dung chuyển tiền:
                      <b> THUEVOT {paymentOrder.id}</b>
                    </p>

                    <p className="hint">
                      Vui lòng chuyển đúng số tiền và ghi đúng
                      nội dung chuyển khoản. Sau khi chuyển tiền,
                      nhấn nút bên dưới.
                    </p>

                    <button
                      type="button"
                      className="submit"
                      disabled={busy}
                      onClick={confirmTransfer}
                    >
                      {busy
                        ? "ĐANG GỬI..."
                        : "TÔI ĐÃ CHUYỂN KHOẢN"}
                    </button>
                  </>
                )}

                <div className="delivery-note">
                  <h3>Hướng dẫn nhận vợt</h3>

                  <p>
                    Nhận vợt ở bàn bác bảo vệ cổng 17.
                    Nếu có thay đổi thời gian học, hay hôm nào
                    không học thì chọn ngày học bù hoặc không
                    trong web trước 1h sáng trước ngày học diễn ra.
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

                <p className="hint">
                  Hãy lưu lại mã đơn để tiện đối chiếu khi cần hỗ trợ.
                </p>
              </div>
            ) : (
              <form className="booking-form" onSubmit={submit}>
                <p className="eyebrow">THÔNG TIN ĐẶT THUÊ</p>
                <h2>Thông tin người thuê</h2>

                <label>
                  Họ và tên
                  <input
                    required
                    value={form.customer_name}
                    onChange={(e) => set("customer_name", e.target.value)}
                    placeholder="Nhập họ và tên"
                  />
                </label>

                <div className="two">
                  <label>
                    Số điện thoại
                    <input
                      required
                      value={form.phone}
                      onChange={(e) => set("phone", e.target.value)}
                      placeholder="Số điện thoại"
                    />
                  </label>

                  <label>
                    MSSV
                    <input
                      required
                      value={form.student_id}
                      onChange={(e) => set("student_id", e.target.value)}
                      placeholder="Mã số sinh viên"
                    />
                  </label>
                </div>

                <label>
                  Hình thức thuê
                  <select
                    value={form.rental_type}
                    onChange={(e) => set("rental_type", e.target.value)}
                  >
                    <option value="class">Thuê theo ca học</option>
                    <option value="outside">Thuê ngoài giờ</option>
                  </select>
                </label>

                <label>
                  Ngày thuê
                  <input
                    type="date"
                    min={today}
                    required
                    value={form.date}
                    onChange={(e) => set("date", e.target.value)}
                  />
                </label>

                {form.rental_type === "class" ? (
                  <>
                    <label>
                      Khung giờ
                      <select
                        value={form.class_slot}
                        onChange={(e) => set("class_slot", e.target.value)}
                      >
                        {slots.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Gói thuê
                      <select
                        value={form.rental_plan}
                        onChange={(e) => {
                          set("rental_plan", e.target.value);
                          set("session_count", "");
                        }}
                      >
                        <option value="single">Một ca</option>
                        <option value="term">Thuê theo 1 kỳ</option>
                      </select>
                    </label>

                    {form.rental_plan === "term" && (
                      <label>
                        Chọn gói thuê theo kỳ
                        <select
                          required
                          value={form.session_count}
                          onChange={(e) =>
                            set("session_count", e.target.value)
                          }
                        >
                          <option value="">-- Chọn gói --</option>
                          <option value="4">Theo 1 kỳ (còn 4 buổi)</option>
                          <option value="5">Theo 1 kỳ (còn 5 buổi)</option>
                          <option value="6">Theo 1 kỳ (6 buổi)</option>
                        </select>
                      </label>
                    )}
                  </>
                ) : (
                  <>
                    <div className="two">
                      <label>
                        Giờ bắt đầu
                        <input
                          type="time"
                          min="17:00"
                          required
                          value={form.start_time}
                          onChange={(e) => set("start_time", e.target.value)}
                        />
                      </label>

                      <label>
                        Giờ kết thúc
                        <input
                          type="time"
                          required
                          value={form.end_time}
                          onChange={(e) => set("end_time", e.target.value)}
                        />
                      </label>
                    </div>

                    <p className="hint">
                      Giá thuê ngoài giờ: <b>15.000đ/giờ/vợt</b>.
                      Thời gian lẻ được làm tròn lên giờ tiếp theo.
                    </p>

                    <p className="hint">
                      Số giờ tính tiền: <b>{outsideHours}</b> giờ.
                    </p>
                  </>
                )}

                <div className="price">
                  <div>
                    <span>Số lượng vợt</span>
                    <b>{racketCount} cây</b>
                  </div>

                  <div>
                    <span>Tiền thuê mỗi vợt</span>
                    <b>
                      {form.rental_type === "outside" && outsideHours === 0
                        ? "Chọn giờ hợp lệ"
                        : form.rental_plan === "term" && !form.session_count
                          ? "Chọn gói để xem giá"
                          : money(feePerRacket)}
                    </b>
                  </div>

                  <div>
                    <span>Tổng tiền thuê</span>
                    <b>
                      {form.rental_type === "outside" && outsideHours === 0
                        ? "Chọn giờ hợp lệ"
                        : form.rental_plan === "term" && !form.session_count
                          ? "Chọn gói để xem giá"
                          : money(totalFee)}
                    </b>
                  </div>
                </div>

                <p className="hint">
                  Thanh toán toàn bộ một lần: <b>{money(totalFee)}</b>
                </p>

                <div className="policy">
                  <h3>Chính sách thuê và hoàn tiền</h3>

                  <p>
                    <b>1.</b> Nếu người thuê tự ý nghỉ buổi học vì lý do
                    cá nhân, không phải do nhà trường hoặc giảng viên
                    hủy buổi học, tiền thuê của buổi đó sẽ không được
                    hoàn lại.
                  </p>

                  <p>
                    <b>2.</b> Các trường hợp được xem xét hoàn tiền gồm:
                    nhà trường hoặc giảng viên hủy buổi học; chủ vợt có
                    lỗi khiến người thuê không nhận được vợt; người thuê
                    muốn dừng thuê giữa kỳ và thông báo trước ngày diễn
                    ra buổi học.
                  </p>

                  <p>
                    <b>3.</b> Các trường hợp khác sẽ được hai bên trao đổi
                    và thương lượng.
                  </p>

                  <p>
                    <b>4.</b> Khi cần yêu cầu hoàn tiền, vui lòng nhắn
                    Zalo 0379776878. Chủ vợt sẽ hướng dẫn cung cấp minh
                    chứng nếu cần.
                  </p>

                  <label className="policy-agree">
                    <input
                      type="checkbox"
                      checked={agreed}
                      onChange={(e) => setAgreed(e.target.checked)}
                      required
                    />
                    Tôi đã đọc và đồng ý với chính sách thuê vợt
                    và hoàn tiền.
                  </label>
                </div>

                {message && (
                  <p className="error">{message}</p>
                )}

                <button
                  className="submit"
                  disabled={busy || loading}
                  type="submit"
                >
                  {busy ? "ĐANG GỬI..." : "XÁC NHẬN ĐẶT THUÊ"}
                </button>

                <p className="hint">
                  Đơn sẽ ở trạng thái chờ thanh toán cho đến khi
                  chủ vợt kiểm tra và xác nhận giao dịch.
                </p>
              </form>
            )}
          </main>
        </>
      )}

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
